package main

import "net/http"

// Only coarse operational counters; never expose credentials or radio content.
func (s *server) registerAdminMetrics(mux *http.ServeMux) {
 mux.HandleFunc("GET /api/admin/metrics",s.protected(func(w http.ResponseWriter,r *http.Request,_ adminSession){
  queries:=map[string]string{
   "active_sessions":"SELECT COUNT(*) FROM admin_sessions WHERE expires_at>UTC_TIMESTAMP(6) AND seen_at>DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 30 MINUTE)",
   "audit_events":"SELECT COUNT(*) FROM security_audit",
   "service_starts":"SELECT COUNT(*) FROM service_events",
   "pending_login_codes":"SELECT COUNT(*) FROM otp_challenges WHERE expires_at>UTC_TIMESTAMP(6)",
   "schema_version":"SELECT COALESCE(MAX(version),0) FROM schema_version",
  }
  values:=make(map[string]int,len(queries))
  for name,query:=range queries {
   var count int
   if e:=s.adminDB().QueryRowContext(r.Context(),query).Scan(&count);e!=nil{http.Error(w,"Betriebsstatistik nicht verfügbar",503);return}
   values[name]=count
  }
  writeJSON(w,values)
 },false))
}
