package main

import (
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

// Independent bounded budgets protect unrelated classes from exhausting each
// other's capacity. This is application-layer defence, not upstream DDoS mitigation.
type guardPolicy struct {
	perIP, total, concurrent, perIPConcurrent int
}

var guardPolicies = [...]guardPolicy{
	{120, 600, 4, 2},       // public HTTP
	{60, 240, 4, 2},        // authentication, in addition to persistent DB limits
	{600, 1800, 12, 6},     // administrative HTTP
	{2400, 12000, 8, 4},    // gateway; independent of public traffic
	{30, 180, 24, 2},      // public status WebSocket
	{30, 120, 8, 4},       // protected observer WebSocket
}

const guardMaxClients = 4096

type guardBucket struct {
	window time.Time
	total, active int
	counts, running map[string]int
}
type requestGuard struct {
	mu sync.Mutex
	buckets [len(guardPolicies)]guardBucket
}
func newRequestGuard() *requestGuard { return &requestGuard{} }

func requestLane(path string) int {
	switch {
	case path == "/ws/status":
		return 4
	case path == "/api/admin/observer/stream":
		return 5
	case strings.HasPrefix(path, "/api/gateway/"):
		return 3
	case path == "/api/admin/login" || path == "/api/admin/verify" || path == "/api/admin/passkeys/login" ||
		path == "/api/admin/accounts/activate" ||
		strings.HasPrefix(path, "/api/admin/step-up/"):
		return 1
	case strings.HasPrefix(path, "/api/admin/"):
		return 2
	default:
		return 0
	}
}

func guardIP(raw string) string {
	ip := net.ParseIP(raw)
	if ip == nil { return "unknown" }
	if v4 := ip.To4(); v4 != nil { return v4.String() }
	// Group rotating IPv6 addresses within the same /64.
	return ip.Mask(net.CIDRMask(64, 128)).String()
}

// Returns a release function on admission; callers must defer it even for
// WebSockets. The counter map is bounded and reset every minute. Active
// connection counts survive that reset and are removed on release.
func (g *requestGuard) acquire(lane int, ip string, now time.Time) (func(), int) {
	ip = guardIP(ip)
	g.mu.Lock()
	defer g.mu.Unlock()
	b, p := &g.buckets[lane], guardPolicies[lane]
	if b.window.IsZero() || now.Sub(b.window) >= time.Minute {
		b.window, b.total = now, 0
		b.counts = make(map[string]int)
	}
	if b.running == nil { b.running = make(map[string]int) }
	if b.total >= p.total || b.counts[ip] >= p.perIP {
		return nil, http.StatusTooManyRequests
	}
	if _, exists := b.counts[ip]; !exists && len(b.counts) >= guardMaxClients {
		return nil, http.StatusTooManyRequests
	}
	if b.active >= p.concurrent || b.running[ip] >= p.perIPConcurrent {
		return nil, http.StatusServiceUnavailable
	}
	b.total++
	b.counts[ip]++
	b.active++
	b.running[ip]++
	var once sync.Once
	return func() {
		once.Do(func() {
			g.mu.Lock()
			defer g.mu.Unlock()
			b.active--
			b.running[ip]--
			if b.running[ip] == 0 { delete(b.running, ip) }
		})
	}, 0
}
