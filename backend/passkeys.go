package main

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"
	"unicode"

	"github.com/go-webauthn/webauthn/protocol"
	"github.com/go-webauthn/webauthn/webauthn"
)

const maxPasskeys = 10

type passkeyUser struct {
	id uint64
	name, rp string
	credentials []webauthn.Credential
}
func (u passkeyUser) WebAuthnID() []byte {
	// Stable, RP-specific opaque user handle; no email or private information.
	sum := sha256.Sum256([]byte(fmt.Sprintf("meshcore-admin:%s:%d",u.rp,u.id)))
	return sum[:]
}
func (u passkeyUser) WebAuthnName() string { return u.name }
func (u passkeyUser) WebAuthnDisplayName() string { return u.name }
func (u passkeyUser) WebAuthnCredentials() []webauthn.Credential { return u.credentials }

func passkeyProvider(origin string) (*webauthn.WebAuthn, string, error) {
	u,err:=url.Parse(origin)
	if err!=nil || !validOrigin(origin) || u.Hostname()=="" || net.ParseIP(u.Hostname())!=nil {
		return nil,"",errors.New("Passkeys benötigen HTTPS mit DNS-Hostname oder localhost")
	}
	rp:=strings.ToLower(u.Hostname())
	w,err:=webauthn.New(&webauthn.Config{
		RPID:rp,RPDisplayName:"MeshCore Hessen Analyzer",RPOrigins:[]string{origin},
		AuthenticatorSelection:protocol.AuthenticatorSelection{
			ResidentKey:protocol.ResidentKeyRequirementRequired,
			UserVerification:protocol.VerificationRequired,
		},
		AttestationPreference:protocol.PreferNoAttestation,
		Timeouts:webauthn.TimeoutsConfig{
			Login:webauthn.TimeoutConfig{Enforce:true,Timeout:3*time.Minute},
			Registration:webauthn.TimeoutConfig{Enforce:true,Timeout:3*time.Minute},
		},
	})
	return w,rp,err
}

func validatePasskeyTables(ctx context.Context,db *sql.DB) error {
	expected:=map[string][]string{
		"admin_passkeys":{"credential_hash","admin_id","rp_id","label","credential_json","created_at","last_used_at"},
		"admin_passkey_ceremonies":{"token_hash","admin_id","kind","session_hash","rp_id","label","state_json","expires_at"},
	}
	for table,columns:=range expected {
		// InnoDB, exact columns, primary key and account FK are non-negotiable.
		var engine string
		if err:=db.QueryRowContext(ctx,"SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?",table).Scan(&engine);err!=nil||!strings.EqualFold(engine,"InnoDB"){return errors.New("Passkey-Tabelle fehlt oder ist nicht InnoDB")}
		var count int
		if err:=db.QueryRowContext(ctx,"SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?",table).Scan(&count);err!=nil||count!=len(columns){return errors.New("Passkey-Tabellenschema unvollständig")}
		for _,col:=range columns {
			if err:=db.QueryRowContext(ctx,"SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?",table,col).Scan(&count);err!=nil||count!=1{return errors.New("Passkey-Spalte fehlt")}
		}
		if err:=db.QueryRowContext(ctx,"SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND CONSTRAINT_NAME='PRIMARY' AND COLUMN_NAME=?",table,columns[0]).Scan(&count);err!=nil||count!=1{return errors.New("Passkey-Primärschlüssel fehlt")}
		if err:=db.QueryRowContext(ctx,"SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME='admin_id' AND REFERENCED_TABLE_NAME='admin_accounts' AND REFERENCED_COLUMN_NAME='id'",table).Scan(&count);err!=nil||count!=1{return errors.New("Passkey-Kontoverknüpfung fehlt")}
	}
	return nil
}
func loadPasskeyUser(ctx context.Context,tx *sql.Tx,id uint64,email,rp string)(passkeyUser,error) {
	user:=passkeyUser{id:id,name:email,rp:rp}
	rows,err:=tx.QueryContext(ctx,"SELECT credential_hash,credential_json FROM admin_passkeys WHERE admin_id=? AND rp_id=? ORDER BY created_at LIMIT 11",id,rp)
	if err!=nil{return user,err};defer rows.Close()
	for rows.Next(){
		var raw []byte;var hash string;var c webauthn.Credential
		if err=rows.Scan(&hash,&raw);err!=nil{return user,err}
		if len(raw)>256*1024 || json.Unmarshal(raw,&c)!=nil || len(c.ID)==0 || len(c.ID)>1023 || len(c.PublicKey)==0 || digest(string(c.ID))!=hash {return user,errors.New("ungültiger Passkey-Datensatz")}
		user.credentials=append(user.credentials,c)
	}
	if err=rows.Err();err!=nil{return user,err}
	if len(user.credentials)>maxPasskeys{return user,errors.New("Passkey-Obergrenze überschritten")}
	return user,nil
}
type passkeyStart struct {
	Status string `json:"status"`
	Ceremony string `json:"ceremony"`
	Options any `json:"options"`
}
func savePasskeyCeremony(ctx context.Context,tx *sql.Tx,id uint64,kind,sessionHash,rp,label string,state *webauthn.SessionData)(string,error){
	token,err:=randomHex(32);if err!=nil{return "",err}
	raw,err:=json.Marshal(state);if err!=nil{return "",err}
	// Bound persistent storage to one active ceremony per account and kind.
	if _,err=tx.ExecContext(ctx,"DELETE FROM admin_passkey_ceremonies WHERE admin_id=? AND kind=?",id,kind);err!=nil{return "",err}
	_,err=tx.ExecContext(ctx,"INSERT INTO admin_passkey_ceremonies(token_hash,admin_id,kind,session_hash,rp_id,label,state_json,expires_at) VALUES (?,?,?,?,?,?,?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 3 MINUTE))",digest(token),id,kind,sessionHash,rp,label,raw)
	return token,err
}
func (s *server) preparePasskeyLogin(ctx context.Context,tx *sql.Tx,id uint64)(*passkeyStart,error){
	var count int
	if err:=tx.QueryRowContext(ctx,"SELECT COUNT(*) FROM admin_passkeys WHERE admin_id=?",id).Scan(&count);err!=nil{return nil,err}
	if count==0{return nil,nil}
	// A changed origin or a corrupted key must never silently fall back.
	provider,rp,err:=passkeyProvider(s.origin);if err!=nil{return nil,err}
	var email string
	if err=tx.QueryRowContext(ctx,"SELECT email FROM admin_accounts WHERE id=?",id).Scan(&email);err!=nil{return nil,err}
	user,err:=loadPasskeyUser(ctx,tx,id,email,rp);if err!=nil{return nil,err}
	if len(user.credentials)==0{return nil,errors.New("kein Passkey für konfigurierte Origin")}
	options,state,err:=provider.BeginLogin(user,webauthn.WithUserVerification(protocol.VerificationRequired));if err!=nil{return nil,err}
	token,err:=savePasskeyCeremony(ctx,tx,id,"login","",rp,"",state);if err!=nil{return nil,err}
	return &passkeyStart{Status:"passkey_required",Ceremony:token,Options:options},nil
}

type passkeyFinish struct {
	Ceremony string `json:"ceremony"`
	Response json.RawMessage `json:"response"`
}
func decodePasskeyFinish(w http.ResponseWriter,r *http.Request)(passkeyFinish,error){
	var input passkeyFinish
	r.Body=http.MaxBytesReader(w,r.Body,256<<10);defer r.Body.Close()
	dec:=json.NewDecoder(r.Body);dec.DisallowUnknownFields()
	if err:=dec.Decode(&input);err!=nil{return input,err}
	var extra any;if dec.Decode(&extra)!=io.EOF{return input,errors.New("zusätzliche Daten")}
	if len(input.Ceremony)!=64||len(input.Response)==0{return input,errors.New("ungültige Passkey-Anfrage")}
	if _,err:=hex.DecodeString(input.Ceremony);err!=nil{return input,err}
	return input,nil
}
func loadAndConsumePasskey(ctx context.Context,tx *sql.Tx,id uint64,kind,sessionHash,rp,token string)(webauthn.SessionData,string,error){
	var state webauthn.SessionData;var label string;var raw []byte
	err:=tx.QueryRowContext(ctx,"SELECT state_json,label FROM admin_passkey_ceremonies WHERE token_hash=? AND admin_id=? AND kind=? AND session_hash=? AND rp_id=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",digest(token),id,kind,sessionHash,rp).Scan(&raw,&label)
	if err!=nil{return state,"",err}
	if len(raw)>256*1024||json.Unmarshal(raw,&state)!=nil{return state,"",errors.New("ungültiger Passkey-Zustand")}
	if _,err=tx.ExecContext(ctx,"DELETE FROM admin_passkey_ceremonies WHERE token_hash=?",digest(token));err!=nil{return state,"",err}
	return state,label,nil
}
func passkeyUnavailable(w http.ResponseWriter){http.Error(w,"Passkey-Dienst nicht verfügbar",http.StatusServiceUnavailable)}
func passkeyRejected(w http.ResponseWriter){http.Error(w,"Passkey-Nachweis ungültig oder abgelaufen",http.StatusUnauthorized)}
func (s *server) passkeyOrigin(w http.ResponseWriter,r *http.Request) bool{
	if r.Header.Get("Origin")!=s.origin {http.Error(w,"Origin nicht erlaubt",403);return false}
	return true
}
func commitRejectedPasskey(ctx context.Context,w http.ResponseWriter,tx *sql.Tx,id uint64){
	if auditTx(ctx,tx,id,"passkey_proof_rejected")!=nil||tx.Commit()!=nil{passkeyUnavailable(w);return}
	passkeyRejected(w)
}
func (s *server) passkeyLogin(w http.ResponseWriter,r *http.Request){
	if !s.passkeyOrigin(w,r){return}
	input,err:=decodePasskeyFinish(w,r);if err!=nil{http.Error(w,"Ungültige Anfrage",400);return}
	allowed,err:=s.limit(r.Context(),"passkey-login-ip:"+clientIP(r),20,true);if adminRateLimitRejected(w,err,allowed,"Zu viele Versuche"){return}
	provider,rp,err:=passkeyProvider(s.origin);if err!=nil{passkeyUnavailable(w);return}
	ctx:=r.Context()
	tx,err:=s.adminDB().BeginTx(ctx,nil);if err!=nil{passkeyUnavailable(w);return};defer tx.Rollback()
	var id uint64
	err=tx.QueryRowContext(ctx,"SELECT admin_id FROM admin_passkey_ceremonies WHERE token_hash=? AND kind='login'",digest(input.Ceremony)).Scan(&id)
	if errors.Is(err,sql.ErrNoRows){passkeyRejected(w);return};if err!=nil{passkeyUnavailable(w);return}
	var email,role string
	err=tx.QueryRowContext(ctx,"SELECT email,role FROM admin_accounts WHERE id=? AND active=TRUE FOR UPDATE",id).Scan(&email,&role)
	if errors.Is(err,sql.ErrNoRows){passkeyRejected(w);return};if err!=nil{passkeyUnavailable(w);return}
	if !changeableRole(role){passkeyRejected(w);return}
	state,_,err:=loadAndConsumePasskey(ctx,tx,id,"login","",rp,input.Ceremony)
	if errors.Is(err,sql.ErrNoRows){passkeyRejected(w);return};if err!=nil{passkeyUnavailable(w);return}
	user,err:=loadPasskeyUser(ctx,tx,id,email,rp);if err!=nil{passkeyUnavailable(w);return}
	parsed,err:=protocol.ParseCredentialRequestResponseBytes(input.Response)
	if err!=nil{commitRejectedPasskey(ctx,w,tx,id);return}
	credential,err:=provider.ValidateLogin(user,state,parsed)
	if err!=nil || credential==nil || credential.Authenticator.CloneWarning || !credential.Flags.UserVerified {
		commitRejectedPasskey(ctx,w,tx,id);return
	}
	raw,err:=json.Marshal(credential);if err!=nil{passkeyUnavailable(w);return}
	result,err:=tx.ExecContext(ctx,"UPDATE admin_passkeys SET credential_json=?,last_used_at=UTC_TIMESTAMP(6) WHERE credential_hash=? AND admin_id=? AND rp_id=?",raw,digest(string(credential.ID)),id,rp)
	if err!=nil{passkeyUnavailable(w);return}
	if n,e:=result.RowsAffected();e!=nil||n!=1{passkeyUnavailable(w);return}
	token,err:=randomHex(32);if err!=nil{passkeyUnavailable(w);return}
	csrf,err:=randomHex(32);if err!=nil{passkeyUnavailable(w);return}
	if _,err=tx.ExecContext(ctx,"INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 8 HOUR))",digest(token),id,digest(csrf));err!=nil{passkeyUnavailable(w);return}
	if auditTx(ctx,tx,id,"login_success_passkey")!=nil||tx.Commit()!=nil{passkeyUnavailable(w);return}
	http.SetCookie(w,&http.Cookie{Name:adminCookie,Value:token,Path:"/",Secure:true,HttpOnly:true,SameSite:http.SameSiteStrictMode,MaxAge:8*3600})
	writeJSON(w,map[string]string{"status":"authenticated","csrf":csrf,"role":role})
}

// A session proven by the existing middleware is rechecked while the account
// is locked. Registration/deletion also consume an existing fresh step-up.
func lockPasskeyAdmin(ctx context.Context,tx *sql.Tx,r *http.Request,sess adminSession,grant bool)(string,string,error){
	cookie,err:=r.Cookie(adminCookie);if err!=nil{return "","",sql.ErrNoRows};key:=digest(cookie.Value)
	var email string
	if err=tx.QueryRowContext(ctx,"SELECT email FROM admin_accounts WHERE id=? AND role='admin' AND active=TRUE FOR UPDATE",sess.id).Scan(&email);err!=nil{return "","",err}
	var current string
	if err=tx.QueryRowContext(ctx,"SELECT csrf_hash FROM admin_sessions WHERE token_hash=? AND admin_id=? AND expires_at>UTC_TIMESTAMP(6) AND seen_at>DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 30 MINUTE) FOR UPDATE",key,sess.id).Scan(&current);err!=nil{return "","",err}
	if current!=sess.csrfHash{return "","",sql.ErrNoRows}
	if grant {
		var until time.Time
		if err=tx.QueryRowContext(ctx,"SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",key).Scan(&until);err!=nil{return "","",err}
		if _,err=tx.ExecContext(ctx,"DELETE FROM admin_stepup_grants WHERE session_hash=?",key);err!=nil{return "","",err}
	}
	return email,key,nil
}
func passkeyAdminError(w http.ResponseWriter,err error){
	if errors.Is(err,sql.ErrNoRows){http.Error(w,"Erneute Passwort- und E-Mail-Bestätigung erforderlich",403);return};passkeyUnavailable(w)
}
func cleanPasskeyLabel(raw string)(string,bool){
	label:=strings.TrimSpace(raw)
	if len(label)<1||len(label)>80{return "",false}
	for _,c:=range label{if unicode.IsControl(c){return "",false}}
	return label,true
}
func (s *server) passkeyList(w http.ResponseWriter,r *http.Request,sess adminSession){
	_,rp,err:=passkeyProvider(s.origin)
	if err!=nil{writeJSON(w,map[string]any{"available":false,"keys":[]any{}});return}
	rows,err:=s.adminDB().QueryContext(r.Context(),"SELECT credential_hash,label,created_at,last_used_at FROM admin_passkeys WHERE admin_id=? AND rp_id=? ORDER BY created_at",sess.id,rp)
	if err!=nil{passkeyUnavailable(w);return};defer rows.Close()
	type info struct{ID string `json:"id"`;Label string `json:"label"`;Created time.Time `json:"created"`;LastUsed *time.Time `json:"last_used,omitempty"`}
	keys:=[]info{}
	for rows.Next(){var item info;var used sql.NullTime;if err=rows.Scan(&item.ID,&item.Label,&item.Created,&used);err!=nil{passkeyUnavailable(w);return};if used.Valid{item.LastUsed=&used.Time};keys=append(keys,item)}
	if rows.Err()!=nil{passkeyUnavailable(w);return}
	writeJSON(w,map[string]any{"available":true,"keys":keys})
}
func (s *server) passkeyRegisterBegin(w http.ResponseWriter,r *http.Request,sess adminSession){
	if !s.passkeyOrigin(w,r){return}
	var input struct{Label string `json:"label"`}
	if readBody(r,&input)!=nil{http.Error(w,"Ungültige Anfrage",400);return}
	label,ok:=cleanPasskeyLabel(input.Label);if !ok{http.Error(w,"Ungültige Bezeichnung",400);return}
	provider,rp,err:=passkeyProvider(s.origin);if err!=nil{passkeyUnavailable(w);return}
	ctx:=r.Context();tx,err:=s.adminDB().BeginTx(ctx,nil);if err!=nil{passkeyUnavailable(w);return};defer tx.Rollback()
	email,key,err:=lockPasskeyAdmin(ctx,tx,r,sess,true);if err!=nil{passkeyAdminError(w,err);return}
	var count int;if err=tx.QueryRowContext(ctx,"SELECT COUNT(*) FROM admin_passkeys WHERE admin_id=?",sess.id).Scan(&count);err!=nil{passkeyUnavailable(w);return}
	if count>=maxPasskeys{http.Error(w,"Passkey-Obergrenze erreicht",409);return}
	user,err:=loadPasskeyUser(ctx,tx,sess.id,email,rp);if err!=nil{passkeyUnavailable(w);return}
	options,state,err:=provider.BeginRegistration(user,webauthn.WithExclusions(webauthn.Credentials(user.credentials).CredentialDescriptors()))
	if err!=nil{passkeyUnavailable(w);return}
	token,err:=savePasskeyCeremony(ctx,tx,sess.id,"register",key,rp,label,state)
	if err!=nil||tx.Commit()!=nil{passkeyUnavailable(w);return}
	writeJSON(w,passkeyStart{Status:"register",Ceremony:token,Options:options})
}
func revokePasskeySessions(ctx context.Context,tx *sql.Tx,id uint64)error{
	for _,q:=range []string{"DELETE FROM admin_passkey_ceremonies WHERE admin_id=?","DELETE FROM otp_challenges WHERE admin_id=?","DELETE FROM admin_sessions WHERE admin_id=?"}{
		if _,err:=tx.ExecContext(ctx,q,id);err!=nil{return err}
	}
	return nil
}
func passkeyClearCookie(w http.ResponseWriter){
	http.SetCookie(w,&http.Cookie{Name:adminCookie,Value:"",Path:"/",Secure:true,HttpOnly:true,SameSite:http.SameSiteStrictMode,MaxAge:-1})
}
func (s *server) passkeyRegisterFinish(w http.ResponseWriter,r *http.Request,sess adminSession){
	if !s.passkeyOrigin(w,r){return}
	input,err:=decodePasskeyFinish(w,r);if err!=nil{http.Error(w,"Ungültige Anfrage",400);return}
	provider,rp,err:=passkeyProvider(s.origin);if err!=nil{passkeyUnavailable(w);return}
	ctx:=r.Context();tx,err:=s.adminDB().BeginTx(ctx,nil);if err!=nil{passkeyUnavailable(w);return};defer tx.Rollback()
	email,key,err:=lockPasskeyAdmin(ctx,tx,r,sess,false);if err!=nil{passkeyAdminError(w,err);return}
	state,label,err:=loadAndConsumePasskey(ctx,tx,sess.id,"register",key,rp,input.Ceremony)
	if errors.Is(err,sql.ErrNoRows){passkeyRejected(w);return};if err!=nil{passkeyUnavailable(w);return}
	user,err:=loadPasskeyUser(ctx,tx,sess.id,email,rp);if err!=nil{passkeyUnavailable(w);return}
	parsed,err:=protocol.ParseCredentialCreationResponseBytes(input.Response);if err!=nil{commitRejectedPasskey(ctx,w,tx,sess.id);return}
	credential,err:=provider.CreateCredential(user,state,parsed)
	if err!=nil||credential==nil||!credential.Flags.UserVerified||len(credential.ID)==0||len(credential.ID)>1023{commitRejectedPasskey(ctx,w,tx,sess.id);return}
	var count int
	if err=tx.QueryRowContext(ctx,"SELECT COUNT(*) FROM admin_passkeys WHERE admin_id=?",sess.id).Scan(&count);err!=nil{passkeyUnavailable(w);return}
	if count>=maxPasskeys{commitRejectedPasskey(ctx,w,tx,sess.id);return}
	raw,err:=json.Marshal(credential);if err!=nil{passkeyUnavailable(w);return}
	if _,err=tx.ExecContext(ctx,"INSERT INTO admin_passkeys(credential_hash,admin_id,rp_id,label,credential_json) VALUES (?,?,?,?,?)",digest(string(credential.ID)),sess.id,rp,label,raw);err!=nil{commitRejectedPasskey(ctx,w,tx,sess.id);return}
	if revokePasskeySessions(ctx,tx,sess.id)!=nil||auditTx(ctx,tx,sess.id,"passkey_registered")!=nil||tx.Commit()!=nil{passkeyUnavailable(w);return}
	passkeyClearCookie(w)
	writeJSON(w,map[string]string{"status":"relogin_required"})
}
func (s *server) passkeyRevoke(w http.ResponseWriter,r *http.Request,sess adminSession){
	if !s.passkeyOrigin(w,r){return}
	var input struct{ID string `json:"id"`}
	if readBody(r,&input)!=nil||len(input.ID)!=64{http.Error(w,"Ungültige Anfrage",400);return}
	_,rp,err:=passkeyProvider(s.origin);if err!=nil{passkeyUnavailable(w);return}
	ctx:=r.Context();tx,err:=s.adminDB().BeginTx(ctx,nil);if err!=nil{passkeyUnavailable(w);return};defer tx.Rollback()
	_,_,err=lockPasskeyAdmin(ctx,tx,r,sess,true);if err!=nil{passkeyAdminError(w,err);return}
	var count int
	if err=tx.QueryRowContext(ctx,"SELECT COUNT(*) FROM admin_passkeys WHERE admin_id=? AND rp_id=?",sess.id,rp).Scan(&count);err!=nil{passkeyUnavailable(w);return}
	if count<2{http.Error(w,"Letzter Passkey darf nur per Offline-Recovery zurückgesetzt werden",409);return}
	result,err:=tx.ExecContext(ctx,"DELETE FROM admin_passkeys WHERE credential_hash=? AND admin_id=? AND rp_id=?",input.ID,sess.id,rp)
	if err!=nil{passkeyUnavailable(w);return}
	n,err:=result.RowsAffected();if err!=nil{passkeyUnavailable(w);return};if n!=1{http.Error(w,"Passkey nicht gefunden",404);return}
	if revokePasskeySessions(ctx,tx,sess.id)!=nil||auditTx(ctx,tx,sess.id,"passkey_revoked")!=nil||tx.Commit()!=nil{passkeyUnavailable(w);return}
	passkeyClearCookie(w)
	writeJSON(w,map[string]string{"status":"relogin_required"})
}
func(s *server) registerPasskeyRoutes(mux *http.ServeMux){
	mux.HandleFunc("POST /api/admin/passkeys/login",s.passkeyLogin)
	mux.HandleFunc("GET /api/admin/passkeys",s.protected(s.passkeyList,false))
	mux.HandleFunc("POST /api/admin/passkeys/register/begin",s.protected(s.passkeyRegisterBegin,true))
	mux.HandleFunc("POST /api/admin/passkeys/register/finish",s.protected(s.passkeyRegisterFinish,true))
	mux.HandleFunc("POST /api/admin/passkeys/revoke",s.protected(s.passkeyRevoke,true))
}
