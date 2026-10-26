package main

import (
 "errors"
 "net/http"
 "net/http/httptest"
 "strings"
 "testing"
)

func TestAdminRateLimitRejectsOutagesAndTrueLimits(t *testing.T){
 cases:=[]struct{name string;err error;allowed bool;wantStatus int;stop bool}{
  {"within-limit",nil,true,http.StatusOK,false},
  {"limit-exceeded",nil,false,http.StatusTooManyRequests,true},
  {"db-unavailable",errors.New("MariaDB disconnected"),false,http.StatusServiceUnavailable,true},
  {"db-error-even-if-allowed",errors.New("driver failure"),true,http.StatusServiceUnavailable,true},
 }
 for _,tc:=range cases{
  t.Run(tc.name,func(t *testing.T){
   response:=httptest.NewRecorder()
   stopped:=adminRateLimitRejected(response,tc.err,tc.allowed,"Anfragelimit erreicht")
   if stopped!=tc.stop||response.Code!=tc.wantStatus {
    t.Fatalf("got stopped=%v/status=%d, want stopped=%v/status=%d",stopped,response.Code,tc.stop,tc.wantStatus)
   }
   if tc.err!=nil && strings.Contains(response.Body.String(),"Anfragelimit erreicht"){
    t.Fatal("DB outage mislabeled as rate-limit breach")
   }
  })
 }
}
