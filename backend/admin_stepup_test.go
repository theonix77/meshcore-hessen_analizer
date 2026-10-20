package main

import (
 "encoding/json"
 "net/http"
 "strings"
 "testing"
)

func TestAdminStepUpAndSessionRevocation(t *testing.T){
 t.Setenv("ADMIN_OTP_SECRET",strings.Repeat("s",48))
 db,s:=fixture(t)
 id,_:=randomHex(7)
 email:="stepup-"+id+"@example.invalid"
 if e:=bootstrapAdmin(db.db,email,"correct horse battery staple");e!=nil{t.Fatal(e)}
 var mailed string
 s.smtpSender=func(to,code string)error{
  if to!=email{t.Fatal("wrong mail destination")}
  mailed=code
  return nil
 }
 login:=func()(*http.Cookie,string){
  start:=authCall(s,"POST","/api/admin/login",credentials{Email:email,Password:"correct horse battery staple"},nil,"")
  if start.Code!=200{t.Fatalf("login rejected: %d",start.Code)}
  var x struct{ Challenge string }
  if e:=json.Unmarshal(start.Body.Bytes(),&x);e!=nil{t.Fatal(e)}
  valid:=authCall(s,"POST","/api/admin/verify",codeInput{Challenge:x.Challenge,Code:mailed},nil,"")
  if valid.Code!=200{t.Fatalf("login code rejected: %d",valid.Code)}
  var v struct{ Csrf string }
  if e:=json.Unmarshal(valid.Body.Bytes(),&v);e!=nil{t.Fatal(e)}
  cookies:=valid.Result().Cookies()
  if len(cookies)!=1||len(v.Csrf)!=64{t.Fatal("missing session or CSRF")}
  return cookies[0],v.Csrf
 }
 one,csrf:=login()
 two,_:=login()
 unauth:=authCall(s,"GET","/api/admin/sessions",nil,nil,"")
 if unauth.Code!=401{t.Fatal("session list exposed to public")}
 before:=authCall(s,"GET","/api/admin/sessions",nil,one,"")
 if before.Code!=200||!strings.Contains(before.Body.String(),"\"current\":true"){t.Fatal("current session not identified")}
 denied:=authCall(s,"POST","/api/admin/sessions/revoke-other",map[string]string{},one,csrf)
 if denied.Code!=403{t.Fatalf("session revocation without step-up accepted: %d",denied.Code)}
 wrong:=authCall(s,"POST","/api/admin/step-up/request",stepUpRequest{Password:"bad"},one,csrf)
 if wrong.Code!=401{t.Fatalf("wrong password accepted: %d",wrong.Code)}
 csrfError:=authCall(s,"POST","/api/admin/step-up/request",stepUpRequest{Password:"correct horse battery staple"},one,"not-valid")
 if csrfError.Code!=403{t.Fatalf("step-up without CSRF: %d",csrfError.Code)}
 req:=authCall(s,"POST","/api/admin/step-up/request",stepUpRequest{Password:"correct horse battery staple"},one,csrf)
 if req.Code!=200{t.Fatalf("step-up challenge unavailable %d %s",req.Code,req.Body.String())}
 var ch struct{Challenge string}
 if e:=json.Unmarshal(req.Body.Bytes(),&ch);e!=nil||len(ch.Challenge)!=64{t.Fatal("step-up challenge malformed")}
 realCode:=mailed
 badCode:="11111111"
 if badCode==realCode{badCode="22222222"}
 if v:=authCall(s,"POST","/api/admin/step-up/verify",stepUpConfirm{Challenge:ch.Challenge,Code:badCode},one,csrf);v.Code!=401{t.Fatalf("wrong stepup accepted: %d",v.Code)}
 if v:=authCall(s,"POST","/api/admin/step-up/verify",stepUpConfirm{Challenge:ch.Challenge,Code:realCode},two,csrf);v.Code!=403{t.Fatalf("cross-session CSRF bypass: %d",v.Code)}
 ok:=authCall(s,"POST","/api/admin/step-up/verify",stepUpConfirm{Challenge:ch.Challenge,Code:realCode},one,csrf)
 if ok.Code!=200{t.Fatalf("step-up code rejected: %d %s",ok.Code,ok.Body.String())}
 replay:=authCall(s,"POST","/api/admin/step-up/verify",stepUpConfirm{Challenge:ch.Challenge,Code:realCode},one,csrf)
 if replay.Code!=401{t.Fatalf("step-up code replay accepted: %d",replay.Code)}
 revoked:=authCall(s,"POST","/api/admin/sessions/revoke-other",map[string]string{},one,csrf)
 if revoked.Code!=200{t.Fatalf("revocation failed: %d %s",revoked.Code,revoked.Body.String())}
 if !strings.Contains(revoked.Body.String(),"\"other_sessions\":1"){t.Fatal("expected one other session revoked")}
 if strings.HasPrefix(mailed,"NOTICE-")==false{t.Fatal("security notice not sent")}
 if result:=authCall(s,"GET","/api/admin/system",nil,two,"");result.Code!=401{t.Fatal("revoked session remains valid")}
 if result:=authCall(s,"GET","/api/admin/system",nil,one,"");result.Code!=200{t.Fatal("own session incorrectly revoked")}
 if result:=authCall(s,"POST","/api/admin/sessions/revoke-other",map[string]string{},one,csrf);result.Code!=403{t.Fatal("consumed step-up grant reused")}
 var count int
 if e:=db.db.QueryRow("SELECT COUNT(*) FROM admin_stepup_grants WHERE session_hash=?",digest(one.Value)).Scan(&count);e!=nil||count!=0{t.Fatal("step-up grants remain after use")}
}
