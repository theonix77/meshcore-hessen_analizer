package main

// A deliberately closed role matrix for the routes that accept a session.
// Routes not listed here are restricted to administrator accounts only.
// Public login, OTP verification and invitations activation use separate handlers.
var auditorReadOnly = map[string]bool{
	"GET /api/admin/session":                true,
	"GET /api/admin/profile":                true,
	"GET /api/admin/system":                 true,
	"GET /api/admin/metrics":                true,
	"GET /api/admin/audit":                  true,
	"GET /api/admin/security-alerts":        true,
	"GET /api/admin/config":                 true,
	"GET /api/admin/sessions":               true,
	"GET /api/admin/observer/observations":  true,
	"GET /api/admin/observer/health-checks": true,
	"GET /api/admin/observer/network":       true,
	"GET /api/admin/observer/node":          true,
	"GET /api/admin/observer/detail":        true,
	"GET /api/admin/observer/compare":       true,
	"POST /api/admin/logout":                true,
}

func roleMayAccess(role, method, path string) bool {
	switch role {
	case "admin":
		return true // Only called from the protected admin API.
	case "auditor":
		return auditorReadOnly[method+" "+path]
	default:
		return false
	}
}
func changeableRole(role string) bool {
	return role == "admin" || role == "auditor"
}
