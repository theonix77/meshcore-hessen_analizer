package main

import (
 "context"
 "encoding/json"
 "errors"
 "net/http"
 "strings"
 "testing"
)

func TestSecurityAlertRateLimitDedupeAndAdminAccess(t *testing.T) {
 t.Setenv("ADMIN_OTP_SECRET",strings.Repeat("a",48))
 db,s:=fixture(t)
 suffix,_:=randomHex(8)
 email:="alert-admin-"+suffix+"@example.invalid"
 if err:=bootstrapAdmin(db.db,email,"correct horse battery staple");err!=nil{t.Fatal(err)}
 var code string
 sent:=0
 s.smtpSender=func(to,body string)error{
  if body=="ALERT-LOGIN"{
   // There may be older verified admin accounts in the shared CI schema.
   if to==""{t.Fatal("alert has no recipient")}
   sent++
  }else{
   if to!=email{t.Fatalf("login OTP sent to unexpected recipient: %q",to)}
   code=body
  }
  return nil
 }
 start:=authCall(s,"POST","/api/admin/login",credentials{Email:email,Password:"correct horse battery staple"},nil,"")
 if start.Code!=200{t.Fatalf("initial login: %d",start.Code)}
 var ch struct{Challenge string}
 if err:=json.Unmarshal(start.Body.Bytes(),&ch);err!=nil{t.Fatal(err)}
 valid:=authCall(s,"POST","/api/admin/verify",codeInput{Challenge:ch.Challenge,Code:code},nil,"")
 if valid.Code!=200{t.Fatalf("mailbox not verified: %d",valid.Code)}
 cookie:=valid.Result().Cookies()[0]
 if res:=authCall(s,"GET","/api/admin/security-alerts",nil,nil,"");res.Code!=http.StatusUnauthorized{
  t.Fatalf("public alert access: %d",res.Code)
 }
 if _,err:=db.db.Exec(
  "INSERT INTO login_limits(bucket,failures,reset_at) VALUES (?,12,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 15 MINUTE))",
  digest("ip:192.0.2.1"));err!=nil{t.Fatal(err)}
 for i:=0;i<4;i++{
  response:=authCall(s,"POST","/api/admin/login",credentials{Email:email,Password:"wrong password"},nil,"")
  if response.Code!=http.StatusTooManyRequests{t.Fatalf("rate-limited attempt %d: %d",i,response.Code)}
 }
 if sent!=1{t.Fatalf("expected exactly one security email, received %d",sent)}
 var count int
 var status string
 if err:=db.db.QueryRow("SELECT COUNT(*),MAX(status) FROM security_alert_delivery").Scan(&count,&status);err!=nil{t.Fatal(err)}
 if count!=1||status!="sent"{t.Fatalf("throttle invalid: count=%d status=%s",count,status)}
 listed:=authCall(s,"GET","/api/admin/security-alerts",nil,cookie,"")
 if listed.Code!=200||!strings.Contains(listed.Body.String(),"\"status\":\"sent\""){
  t.Fatalf("protected alert list invalid: %d %s",listed.Code,listed.Body.String())
 }
 if _,err:=db.db.Exec("DELETE FROM security_alert_delivery");err!=nil{t.Fatal(err)}
 s.smtpSender=func(to,body string)error{return errors.New("synthetic SMTP outage")}
 s.notifyLoginRateLimit(context.Background())
 if err:=db.db.QueryRow("SELECT status FROM security_alert_delivery LIMIT 1").Scan(&status);err!=nil||status!="failed"{
  t.Fatalf("SMTP error not captured: %q %v",status,err)
 }
}
