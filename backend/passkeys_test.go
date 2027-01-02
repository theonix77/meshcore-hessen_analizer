package main

import (
 "bytes"
 "context"
 "crypto/ecdsa"
 "crypto/elliptic"
 "crypto/rand"
 "crypto/sha256"
 "encoding/base64"
 "encoding/binary"
 "encoding/json"
 "net/http"
 "net/http/httptest"
 "strings"
 "testing"

 "github.com/fxamacker/cbor/v2"
)

func passkeyCall(s *server,method,path string,payload any,cookie *http.Cookie,csrf string)*httptest.ResponseRecorder{
 b,_:=json.Marshal(payload)
 req:=httptest.NewRequest(method,path,bytes.NewReader(b))
 req.Header.Set("Origin",s.origin)
 if cookie!=nil{req.AddCookie(cookie)}
 if csrf!=""{req.Header.Set("X-CSRF-Token",csrf)}
 w:=httptest.NewRecorder();s.handler().ServeHTTP(w,req);return w
}
type virtualPasskey struct{key *ecdsa.PrivateKey;id []byte}
func newVirtualPasskey(t *testing.T)virtualPasskey{
 t.Helper();key,err:=ecdsa.GenerateKey(elliptic.P256(),rand.Reader);if err!=nil{t.Fatal(err)}
 id:=make([]byte,32);if _,err=rand.Read(id);err!=nil{t.Fatal(err)};return virtualPasskey{key,id}
}
func pkB64(b []byte)string{return base64.RawURLEncoding.EncodeToString(b)}
func pkClientData(t *testing.T,typ,challenge,origin string)[]byte{
 t.Helper();raw,err:=json.Marshal(map[string]any{"type":typ,"challenge":challenge,"origin":origin,"crossOrigin":false});if err!=nil{t.Fatal(err)};return raw
}
func pkAuthenticatorData(rp string,flags byte,count uint32)[]byte{
 hash:=sha256.Sum256([]byte(rp));b:=append([]byte{},hash[:]...);b=append(b,flags);return binary.BigEndian.AppendUint32(b,count)
}
func (v virtualPasskey) registration(t *testing.T,challenge,origin,rp string)map[string]any{
 t.Helper()
 cose,err:=cbor.Marshal(map[int]any{1:2,3:-7,-1:1,-2:v.key.X.FillBytes(make([]byte,32)),-3:v.key.Y.FillBytes(make([]byte,32))});if err!=nil{t.Fatal(err)}
 data:=pkAuthenticatorData(rp,0x45,0);data=append(data,make([]byte,16)...);data=binary.BigEndian.AppendUint16(data,uint16(len(v.id)));data=append(data,v.id...);data=append(data,cose...)
 att,err:=cbor.Marshal(map[string]any{"fmt":"none","attStmt":map[string]any{},"authData":data});if err!=nil{t.Fatal(err)}
 return map[string]any{"id":pkB64(v.id),"rawId":pkB64(v.id),"type":"public-key","response":map[string]any{"clientDataJSON":pkB64(pkClientData(t,"webauthn.create",challenge,origin)),"attestationObject":pkB64(att)},"clientExtensionResults":map[string]any{}}
}
func (v virtualPasskey) assertion(t *testing.T,challenge,origin,rp string,flags byte,count uint32)map[string]any{
 t.Helper();client:=pkClientData(t,"webauthn.get",challenge,origin);ch:=sha256.Sum256(client);data:=pkAuthenticatorData(rp,flags,count)
 msg:=sha256.Sum256(append(append([]byte{},data...),ch[:]...));sig,err:=ecdsa.SignASN1(rand.Reader,v.key,msg[:]);if err!=nil{t.Fatal(err)}
 return map[string]any{"id":pkB64(v.id),"rawId":pkB64(v.id),"type":"public-key","response":map[string]any{"clientDataJSON":pkB64(client),"authenticatorData":pkB64(data),"signature":pkB64(sig)},"clientExtensionResults":map[string]any{}}
}
type pkReply struct{Status,Challenge,Ceremony,CSRF string;Options struct{PublicKey struct{Challenge string `json:"challenge"`}`json:"publicKey"`}}
func pkRead(t *testing.T,w *httptest.ResponseRecorder,code int)pkReply{
 t.Helper();if w.Code!=code{t.Fatalf("HTTP %d, want %d: %s",w.Code,code,w.Body.String())}
 var reply pkReply;if code==200{if err:=json.Unmarshal(w.Body.Bytes(),&reply);err!=nil{t.Fatal(err)}};return reply
}
func TestPasskeyEnrolmentLoginReplayAndRecovery(t *testing.T){
 t.Setenv("ADMIN_OTP_SECRET",strings.Repeat("q",40))
 db,s:=fixture(t);s.origin="https://analyzer.example.com"
 suffix,_:=randomHex(6);email:="passkey-"+suffix+"@example.invalid"
 password:="synthetic account password for test"
 if err:=bootstrapAdmin(db.db,email,password);err!=nil{t.Fatal(err)}
 var mailed string
 s.smtpSender=func(_ string,code string)error{mailed=code;return nil}
 login:=func()(*httptest.ResponseRecorder,pkReply){
  p:=pkRead(t,passkeyCall(s,"POST","/api/admin/login",credentials{Email:email,Password:password},nil,""),200)
  w:=passkeyCall(s,"POST","/api/admin/verify",codeInput{Challenge:p.Challenge,Code:mailed},nil,"")
  return w,pkRead(t,w,200)
 }
 stepup:=func(cookie *http.Cookie,csrf string){
  p:=pkRead(t,passkeyCall(s,"POST","/api/admin/step-up/request",map[string]string{"password":password},cookie,csrf),200)
  pkRead(t,passkeyCall(s,"POST","/api/admin/step-up/verify",map[string]string{"challenge":p.Challenge,"code":mailed},cookie,csrf),200)
 }
 w,first:=login();cookies:=w.Result().Cookies();if len(cookies)!=1||first.CSRF==""{t.Fatal("initial account not authenticated")}
 cookie:=cookies[0]
 pkRead(t,passkeyCall(s,"POST","/api/admin/passkeys/register/begin",map[string]string{"label":"Testgerät"},cookie,first.CSRF),403)
 stepup(cookie,first.CSRF)
 begin:=pkRead(t,passkeyCall(s,"POST","/api/admin/passkeys/register/begin",map[string]string{"label":"Testgerät"},cookie,first.CSRF),200)
 key:=newVirtualPasskey(t)
 registration:=map[string]any{"ceremony":begin.Ceremony,"response":key.registration(t,begin.Options.PublicKey.Challenge,s.origin,"analyzer.example.com")}
 pkRead(t,passkeyCall(s,"POST","/api/admin/passkeys/register/finish",registration,cookie,first.CSRF),200)
 pkRead(t,passkeyCall(s,"GET","/api/admin/system",nil,cookie,""),401)
 w,proof:=login()
 if proof.Status!="passkey_required"||proof.CSRF!=""||len(w.Result().Cookies())!=0{t.Fatal("OTP bypassed passkey")}
 wrong:=map[string]any{"ceremony":proof.Ceremony,"response":key.assertion(t,proof.Options.PublicKey.Challenge,s.origin,"analyzer.example.com",0x01,1)}
 pkRead(t,passkeyCall(s,"POST","/api/admin/passkeys/login",wrong,nil,""),401)
 goodAfterFailure:=map[string]any{"ceremony":proof.Ceremony,"response":key.assertion(t,proof.Options.PublicKey.Challenge,s.origin,"analyzer.example.com",0x05,1)}
 pkRead(t,passkeyCall(s,"POST","/api/admin/passkeys/login",goodAfterFailure,nil,""),401)
 // A different signing key with the legitimate credential ID is not a valid assertion.
 w,proof=login()
 other:=newVirtualPasskey(t);other.id=key.id
 forged:=map[string]any{"ceremony":proof.Ceremony,"response":other.assertion(t,proof.Options.PublicKey.Challenge,s.origin,"analyzer.example.com",0x05,1)}
 pkRead(t,passkeyCall(s,"POST","/api/admin/passkeys/login",forged,nil,""),401)
 // The valid signature cannot authenticate a different RP/Origin.
 w,proof=login()
 wrongRP:=map[string]any{"ceremony":proof.Ceremony,"response":key.assertion(t,proof.Options.PublicKey.Challenge,"https://other.example.com","other.example.com",0x05,1)}
 pkRead(t,passkeyCall(s,"POST","/api/admin/passkeys/login",wrongRP,nil,""),401)
 w,proof=login()
 valid:=map[string]any{"ceremony":proof.Ceremony,"response":key.assertion(t,proof.Options.PublicKey.Challenge,s.origin,"analyzer.example.com",0x05,1)}
 w=passkeyCall(s,"POST","/api/admin/passkeys/login",valid,nil,"")
 result:=pkRead(t,w,200);cookies=w.Result().Cookies();if len(cookies)!=1||result.CSRF==""{t.Fatal("no session after valid proof")}
 pkRead(t,passkeyCall(s,"POST","/api/admin/passkeys/login",valid,nil,""),401)
 pkRead(t,passkeyCall(s,"GET","/api/admin/system",nil,cookies[0],""),200)
 stepup(cookies[0],result.CSRF)
 pkRead(t,passkeyCall(s,"POST","/api/admin/passkeys/revoke",map[string]string{"id":digest(string(key.id))},cookies[0],result.CSRF),409)
 var n int
 if err:=db.db.QueryRow("SELECT COUNT(*) FROM admin_passkeys WHERE credential_hash=?",digest(string(key.id))).Scan(&n);err!=nil||n!=1{t.Fatal("last key unexpectedly removed",err)}
 if err:=recoverAdminAccount(context.Background(),db.db,email,"new synthetic recovery password",true);err!=nil{t.Fatal(err)}
 if err:=db.db.QueryRow("SELECT COUNT(*) FROM admin_passkeys WHERE credential_hash=?",digest(string(key.id))).Scan(&n);err!=nil||n!=1{t.Fatal("ordinary recovery bypassed passkey",err)}
 if err:=recoverAdminAccountWithPasskeys(context.Background(),db.db,email,"another synthetic recovery password",true,true);err!=nil{t.Fatal(err)}
 if err:=db.db.QueryRow("SELECT COUNT(*) FROM admin_passkeys WHERE credential_hash=?",digest(string(key.id))).Scan(&n);err!=nil||n!=0{t.Fatal("offline reset not applied",err)}
}
func TestPasskeyOriginBinding(t *testing.T){
 if _,_,err:=passkeyProvider("http://192.0.2.1:8080");err==nil{t.Fatal("insecure origin accepted")}
 if _,rp,err:=passkeyProvider("https://analyzer.example.com:8443");err!=nil||rp!="analyzer.example.com"{t.Fatal(rp,err)}
}
