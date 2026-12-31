package main

import (
 "context"
 "crypto/subtle"
 "database/sql"
 "encoding/json"
 "errors"
 "io"
 "net"
 "net/http"
 "regexp"
 "strings"
 "time"
)

var gatewayIdentity = regexp.MustCompile(`^[A-Za-z0-9_.:-]+$`)
var gatewaySecret = regexp.MustCompile(`^[0-9a-f]{64}$`)

type gatewayConfig struct {
 Enabled bool `json:"enabled"`
 Region string `json:"region"`
 ObserverID string `json:"observer_id"`
 Token string `json:"token,omitempty"`
}
type gatewayStatus struct {
 Enabled bool `json:"enabled"`
 ObserverReady bool `json:"observer_ready"`
 Region string `json:"region"`
 ObserverID string `json:"observer_id"`
 SourceID string `json:"source_id"`
 LeaseActive bool `json:"lease_active"`
 LastSeen *time.Time `json:"last_seen"`
}
func gatewaySource(region,id string) string {return brokerSourceID("https-gateway:"+region+"/"+id)}
func (s *server) gatewayStatus(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"{http.Error(w,"Nicht berechtigt",403);return}
 var out gatewayStatus
 var seen sql.NullTime
 err:=s.adminDB().QueryRowContext(r.Context(),`SELECT gateway_enabled,observer_enabled,gateway_region,gateway_observer_id,
 COALESCE(gateway_lease_hash IS NOT NULL AND gateway_seen_at>=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 30 SECOND),0),gateway_seen_at
 FROM integration_settings WHERE id=1`).Scan(&out.Enabled,&out.ObserverReady,&out.Region,&out.ObserverID,&out.LeaseActive,&seen)
 if err!=nil&&!errors.Is(err,sql.ErrNoRows){http.Error(w,"Gateway-Status nicht verfügbar",503);return}
 if seen.Valid{out.LastSeen=&seen.Time}
 if out.Region!=""&&out.ObserverID!=""{out.SourceID=gatewaySource(out.Region,out.ObserverID)}
 writeJSON(w,out)
}
func (s *server) saveGateway(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"{http.Error(w,"Nicht berechtigt",403);return}
 var input gatewayConfig
 r.Body=http.MaxBytesReader(w,r.Body,2048)
 if json.NewDecoder(r.Body).Decode(&input)!=nil{http.Error(w,"Ungültige Gateway-Konfiguration",400);return}
 if input.Enabled && (!gatewayIdentity.MatchString(input.Region)||len(input.Region)>32||!gatewayIdentity.MatchString(input.ObserverID)||len(input.ObserverID)>128||!gatewaySecret.MatchString(input.Token)){
  http.Error(w,"Region, Observer-Kennung und 64-stelliges Hex-Token erforderlich",400);return
 }
 cookie,err:=r.Cookie(adminCookie)
 if err!=nil{http.Error(w,"Nicht angemeldet",401);return}
 ctx:=r.Context()
 tx,err:=s.adminDB().BeginTx(ctx,nil)
 if err!=nil{http.Error(w,"Gateway nicht verfügbar",503);return}
 defer tx.Rollback()
 var expiry time.Time
 sessionHash:=digest(cookie.Value)
 err=tx.QueryRowContext(ctx,"SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",sessionHash).Scan(&expiry)
 if errors.Is(err,sql.ErrNoRows){http.Error(w,"Erneute Passwort- und E-Mail-Bestätigung erforderlich",403);return}
 if err!=nil{http.Error(w,"Gateway nicht verfügbar",503);return}
 var observerEnabled bool
 var allowlist,filter string
 err=tx.QueryRowContext(ctx,"SELECT observer_enabled,observer_id,topic_filter FROM integration_settings WHERE id=1 FOR UPDATE").Scan(&observerEnabled,&allowlist,&filter)
 if errors.Is(err,sql.ErrNoRows){http.Error(w,"Zuerst Observer-Konfiguration speichern",409);return}
 if err!=nil{http.Error(w,"Gateway nicht verfügbar",503);return}
 var hash any
 if input.Enabled{
  _,_,ok:=topicIdentity("meshcore/"+input.Region+"/"+input.ObserverID+"/packets",allowlist,filter)
  if !observerEnabled||!ok{http.Error(w,"Observer muss aktiviert und die Topic-Identität freigegeben sein",409);return}
  hash=digest(input.Token)
 }else{input.Region="";input.ObserverID=""}
 if _,err=tx.ExecContext(ctx,`UPDATE integration_settings SET gateway_enabled=?,gateway_region=?,gateway_observer_id=?,gateway_token_hash=?,gateway_lease_hash=NULL,gateway_seen_at=NULL WHERE id=1`,input.Enabled,input.Region,input.ObserverID,hash);err!=nil{http.Error(w,"Gateway nicht verfügbar",503);return}
 if _,err=tx.ExecContext(ctx,"DELETE FROM admin_stepup_grants WHERE session_hash=?",sessionHash);err!=nil{http.Error(w,"Gateway nicht verfügbar",503);return}
 if err=auditTx(ctx,tx,sess.id,"gateway_config_changed");err!=nil{http.Error(w,"Gateway nicht verfügbar",503);return}
 if err=tx.Commit();err!=nil{http.Error(w,"Gateway nicht verfügbar",503);return}
 s.gatewayStatus(w,r,sess)
}
func gatewayHTTPS(r *http.Request) bool{
 if r.TLS!=nil{return true}
 host,_,err:=net.SplitHostPort(r.RemoteAddr)
 return err==nil&&trustedProxy(host)&&r.Header.Get("X-Forwarded-Proto")=="https"
}
func (s *server) registerGatewayRoutes(mux *http.ServeMux){
 mux.HandleFunc("GET /api/admin/config/gateway",s.protected(s.gatewayStatus,false))
 mux.HandleFunc("PUT /api/admin/config/gateway",s.protected(s.saveGateway,true))
 for _,op:=range []string{"lease","heartbeat","observations","release"}{
  operation:=op
  mux.HandleFunc("POST /api/gateway/"+operation,func(w http.ResponseWriter,r *http.Request){s.gatewayDevice(w,r,operation)})
 }
}
func (s *server) gatewayDevice(w http.ResponseWriter,r *http.Request,op string){
 w.Header().Set("Cache-Control","no-store")
 deny:=func(){http.Error(w,"Gateway nicht autorisiert",403)}
 unavailable:=func(){http.Error(w,"Gateway nicht verfügbar",503)}
 auth:=r.Header.Get("Authorization")
 token:=strings.TrimPrefix(auth,"Bearer ")
 if !gatewayHTTPS(r)||!strings.HasPrefix(auth,"Bearer ")||!gatewaySecret.MatchString(token){deny();return}
 if s.integrations==nil{unavailable();return}
 ctx,cancel:=context.WithTimeout(r.Context(),5*time.Second);defer cancel()
 tx,err:=s.adminDB().BeginTx(ctx,nil)
 if err!=nil{unavailable();return};defer tx.Rollback()
 var enabled,observerEnabled,active bool
 var region,id,allowlist,filter string
 var tokenHash,leaseHash sql.NullString
 err=tx.QueryRowContext(ctx,`SELECT gateway_enabled,observer_enabled,gateway_region,gateway_observer_id,observer_id,topic_filter,
 gateway_token_hash,gateway_lease_hash,COALESCE(gateway_lease_hash IS NOT NULL AND gateway_seen_at>=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 30 SECOND),0)
 FROM integration_settings WHERE id=1 FOR UPDATE`).Scan(&enabled,&observerEnabled,&region,&id,&allowlist,&filter,&tokenHash,&leaseHash,&active)
 if errors.Is(err,sql.ErrNoRows){deny();return}
 if err!=nil{unavailable();return}
 topic:="meshcore/"+region+"/"+id+"/packets"
 _,_,allowed:=topicIdentity(topic,allowlist,filter)
 if !enabled||!observerEnabled||!allowed||!tokenHash.Valid||subtle.ConstantTimeCompare([]byte(tokenHash.String),[]byte(digest(token)))!=1{deny();return}
 if op=="lease"{
  if active{http.Error(w,"Gateway-Sitzung bereits aktiv",409);return}
  lease,err:=randomHex(32);if err!=nil{unavailable();return}
  if _,err=tx.ExecContext(ctx,"UPDATE integration_settings SET gateway_lease_hash=?,gateway_seen_at=UTC_TIMESTAMP(6) WHERE id=1",digest(lease));err!=nil{unavailable();return}
  if err=tx.Commit();err!=nil{unavailable();return}
  writeJSON(w,map[string]any{"lease":lease,"region":region,"observer_id":id,"expires_in":30});return
 }
 lease:=r.Header.Get("X-Gateway-Lease")
 if !active||!leaseHash.Valid||!gatewaySecret.MatchString(lease)||subtle.ConstantTimeCompare([]byte(leaseHash.String),[]byte(digest(lease)))!=1{deny();return}
 if op=="observations"{
  r.Body=http.MaxBytesReader(w,r.Body,2048)
  payload,err:=io.ReadAll(r.Body)
  if err!=nil{http.Error(w,"Ungültige Beobachtung",400);return}
  sourceCtx:=context.WithValue(ctx,observerSourceContextKey{},gatewaySource(region,id))
  if err=s.integrations.ingestObservationTx(sourceCtx,topic,payload,allowlist,filter,tx);err!=nil{
   if permanentObserverPayloadError(err){http.Error(w,"Ungültige Beobachtung",400)}else{unavailable()};return
  }
 }
 if op=="release"{
  _,err=tx.ExecContext(ctx,"UPDATE integration_settings SET gateway_lease_hash=NULL WHERE id=1")
 }else{
  _,err=tx.ExecContext(ctx,"UPDATE integration_settings SET gateway_seen_at=UTC_TIMESTAMP(6) WHERE id=1")
 }
 if err!=nil{unavailable();return}
 if err=tx.Commit();err!=nil{unavailable();return}
 w.WriteHeader(http.StatusNoContent)
}
