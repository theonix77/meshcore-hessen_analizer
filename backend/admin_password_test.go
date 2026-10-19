package main

import (
 "encoding/json"
 "net/http"
 "strings"
 "testing"
)

func TestPasswordRotationRequiresStepUpAndInvalidatesSessions(t *testing.T) {
 t.Setenv("ADMIN_OTP_SECRET",strings.Repeat("a",40))
 db,s:=fixture(t)
 id,_:=randomHex(8)
 email:="password-change-"+id+"@example.invalid"
 old:="a correct and suitably long starting password"
 next:="a separate and suitably long replacement password"
 if e:=bootstrapAdmin(db.db,email,old);e!=nil{t.Fatal(e)}
 var mail string
 s.smtpSender=func(to,code string)error{ if to!=email{t.Fatal("wrong recipient")};mail=code;return nil }
 start:=authCall(s,"POST","/api/admin/login",credentials{Email:email,Password:old},nil,"")
 if start.Code!=200{t.Fatalf("start login: %d",start.Code)}
 var loginChallenge struct{Challenge string}
 if e:=json.Unmarshal(start.Body.Bytes(),&loginChallenge);e!=nil{t.Fatal(e)}
 login:=authCall(s,"POST","/api/admin/verify",codeInput{Challenge:loginChallenge.Challenge,Code:mail},nil,"")
 if login.Code!=200{t.Fatalf("valid login OTP refused: %d",login.Code)}
 cookies:=login.Result().Cookies()
 if len(cookies)!=1{t.Fatal("missing cookie")}
 cookie:=cookies[0]
 var keys struct{Csrf string}
 if e:=json.Unmarshal(login.Body.Bytes(),&keys);e!=nil{t.Fatal(e)}
 noGrant:=authCall(s,"POST","/api/admin/password/change",passwordChange{Password:next},cookie,keys.Csrf)
 if noGrant.Code!=403{t.Fatalf("password changed without recent verification: %d",noGrant.Code)}
 request:=authCall(s,"POST","/api/admin/step-up/request",stepUpRequest{Password:old},cookie,keys.Csrf)
 if request.Code!=200{t.Fatalf("step-up not issued: %d",request.Code)}
 var challenge struct{Challenge string}
 if e:=json.Unmarshal(request.Body.Bytes(),&challenge);e!=nil{t.Fatal(e)}
 confirm:=authCall(s,"POST","/api/admin/step-up/verify",stepUpConfirm{Challenge:challenge.Challenge,Code:mail},cookie,keys.Csrf)
 if confirm.Code!=200{t.Fatalf("step-up not confirmed: %d",confirm.Code)}
 reuse:=authCall(s,"POST","/api/admin/password/change",passwordChange{Password:old},cookie,keys.Csrf)
 if reuse.Code!=400{t.Fatalf("old password accepted as replacement: %d",reuse.Code)}
 wrongCsrf:=authCall(s,"POST","/api/admin/password/change",passwordChange{Password:next},cookie,"bad")
 if wrongCsrf.Code!=403{t.Fatal("password change bypassed CSRF")}
 changed:=authCall(s,"POST","/api/admin/password/change",passwordChange{Password:next},cookie,keys.Csrf)
 if changed.Code!=200{t.Fatalf("password change failed: %d %s",changed.Code,changed.Body.String())}
 if !strings.HasPrefix(mail,"NOTICE-PASSWORD"){t.Fatal("security email not sent")}
 if ok:=authCall(s,"GET","/api/admin/system",nil,cookie,"");ok.Code!=401{t.Fatal("old authenticated session remained valid")}
 var hash string
 if e:=db.db.QueryRow("SELECT password_hash FROM admin_accounts WHERE email=?",email).Scan(&hash);e!=nil{t.Fatal(e)}
 if validPassword(hash,old)||!validPassword(hash,next){t.Fatal("new Argon2id hash not persisted correctly")}
 var active int
 if e:=db.db.QueryRow("SELECT COUNT(*) FROM admin_sessions s JOIN admin_accounts a ON a.id=s.admin_id WHERE a.email=?",email).Scan(&active);e!=nil||active!=0{t.Fatalf("sessions remain: %d %v",active,e)}
 oldLogin:=authCall(s,"POST","/api/admin/login",credentials{Email:email,Password:old},nil,"")
 if oldLogin.Code!=401{t.Fatalf("old password accepted: %d",oldLogin.Code)}
 newLogin:=authCall(s,"POST","/api/admin/login",credentials{Email:email,Password:next},nil,"")
 if newLogin.Code!=200{t.Fatalf("new password login failed: %d",newLogin.Code)}
 var events int
 if e:=db.db.QueryRow("SELECT COUNT(*) FROM security_audit WHERE event_type='admin_password_changed' AND admin_id=(SELECT id FROM admin_accounts WHERE email=?)",email).Scan(&events);e!=nil||events!=1{t.Fatalf("missing audit event %d %v",events,e)}
}
var _ *http.Cookie
