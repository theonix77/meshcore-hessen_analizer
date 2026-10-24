package main

import "net/http"

// Fail closed when the MariaDB-backed limiter cannot be evaluated.
// 429 must mean an actual limit breach, not a database outage.
func adminRateLimitRejected(w http.ResponseWriter,err error,allowed bool,limitMessage string)bool{
 if err!=nil{
  http.Error(w,"Sicherheitslimit derzeit nicht prüfbar",http.StatusServiceUnavailable)
  return true
 }
 if !allowed{
  http.Error(w,limitMessage,http.StatusTooManyRequests)
  return true
 }
 return false
}
