package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"sync"
	"syscall"
	"time"

	"github.com/coder/websocket"
)

type server struct {
	smtpSender   func(string, string) error
	store        Store
	integrations *integrationManager
	origin       string
	started      time.Time
	slots        chan struct{}
	guardOnce sync.Once
	guard *requestGuard
}

func (s *server) status(ctx context.Context) (map[string]any, error) {
	n, e := s.store.Starts(ctx)
	return map[string]any{"status": "ok", "source": "backend", "time": time.Now().UTC().Format(time.RFC3339), "uptime_seconds": int(time.Since(s.started).Seconds()), "recorded_starts": n}, e
}
func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	json.NewEncoder(w).Encode(v)
}
func (s *server) handler() http.Handler {
	mux := http.NewServeMux()
	s.adminRoutes(mux)
	s.registerObserverStream(mux)
	s.registerObserverSummary(mux)
	s.registerObserverTraces(mux)
	s.registerObserverReceipts(mux)
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		if err := s.store.Ping(r.Context()); err != nil {
			http.Error(w, "Dienst nicht bereit", 503)
			return
		}
		writeJSON(w, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /api/status", func(w http.ResponseWriter, r *http.Request) {
		v, e := s.status(r.Context())
		if e != nil {
			http.Error(w, "Speicher nicht verfügbar", 503)
			return
		}
		writeJSON(w, v)
	})
	mux.HandleFunc("GET /ws/status", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Origin") != s.origin {
			http.Error(w, "Origin nicht erlaubt", 403)
			return
		}

		c, e := websocket.Accept(w, r, &websocket.AcceptOptions{InsecureSkipVerify: true})
		if e != nil {
			return
		}
		defer c.CloseNow()
		c.SetReadLimit(1024)
		ctx := c.CloseRead(r.Context())
		ticker := time.NewTicker(15 * time.Second)
		defer ticker.Stop()
		for {
			v, e := s.status(ctx)
			if e != nil {
				return
			}
			b, _ := json.Marshal(v)
			writeCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
			e = c.Write(writeCtx, websocket.MessageText, b)
			cancel()
			if e != nil {
				return
			}
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
			}
		}
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		if o := r.Header.Get("Origin"); o != "" && o != s.origin {
			http.Error(w, "Origin nicht erlaubt", 403)
			return
		}
		s.guardOnce.Do(func() { s.guard = newRequestGuard() })
		lane := requestLane(r.URL.Path)
		release, status := s.guard.acquire(lane, clientIP(r), time.Now())
		if status != 0 {
			w.Header().Set("Retry-After", "60")
			http.Error(w, "Anfragelimit erreicht", status)
			return
		}
		defer release()
		mux.ServeHTTP(w, r)
	})
}
func validOrigin(value string) bool {
	u, err := url.Parse(value)
	if err != nil || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Path != "" || u.Opaque != "" || u.Host == "" {
		return false
	}
	if u.Scheme == "https" {
		return u.Hostname() != ""
	}
	if u.Scheme != "http" {
		return false
	}
	if u.Hostname() == "localhost" {
		return true
	}
	ip := net.ParseIP(u.Hostname())
	return ip != nil && ip.IsLoopback()
}

func main() {

	addr := flag.String("listen", "127.0.0.1:8081", "Loopback-Adresse")
	origin := flag.String("origin", "http://localhost:5173", "Exakte öffentliche Origin")
	bootstrapEmail := flag.String("bootstrap-admin", "", "Erstes Admin-Konto einmalig anlegen; Passwort aus ADMIN_BOOTSTRAP_PASSWORD")
	backupFile := flag.String("backup-db", "", "MariaDB-SQL-Backup in eine neue private Datei schreiben")
	restoreFile := flag.String("restore-db", "", "SQL-Datei nur in eine separate *_test / *_restore DB einspielen")
	confirmTestRestore := flag.Bool("confirm-test-restore", false, "Nur Test-DB-Restore explizit erlauben")
	recoverEmail := flag.String("recover-admin", "", "Nur offline: bestehendes Adminpasswort zuruecksetzen")
	resetPasskeys := flag.Bool("reset-admin-passkeys", false, "Nur bei bestaetigter Offline-Passwort-Recovery alle Passkeys widerrufen")
	confirmRecovery := flag.Bool("confirm-admin-recovery", false, "Offline-Wiederherstellung ausdruecklich bestaetigen")
	flag.Parse()
	host, _, e := net.SplitHostPort(*addr)
	if e != nil || net.ParseIP(host) == nil || (!net.ParseIP(host).IsLoopback() && !(os.Getenv("ANALYZER_CONTAINER_BIND") == "1" && host == "0.0.0.0")) {
		log.Fatal("Backend darf nur an Loopback binden")
	}
	if !validOrigin(*origin) {
		log.Fatal("HTTPS-Origin erforderlich (localhost für Entwicklung)")
	}
	if *bootstrapEmail != "" && (*backupFile != "" || *restoreFile != "" || *confirmTestRestore || *recoverEmail != "" || *confirmRecovery) {
		log.Fatal("Erstanlage nicht mit anderen Verwaltungsaktionen kombinieren")
	}
	if *backupFile != "" && *restoreFile != "" {
		log.Fatal("Backup und Restore dürfen nicht gleichzeitig verwendet werden")
	}
	if *resetPasskeys && (*recoverEmail == "" || !*confirmRecovery) { log.Fatal("Passkey-Reset erfordert bestaetigte Offline-Recovery") }
	if *confirmRecovery && *recoverEmail == "" {
		log.Fatal("Bestaetigung ohne -recover-admin ist ungueltig")
	}
	if *recoverEmail != "" && (*bootstrapEmail != "" || *backupFile != "" || *restoreFile != "" || *confirmTestRestore) {
		log.Fatal("Offline-Recovery nicht mit anderen Verwaltungsaktionen kombinieren")
	}
	if *backupFile != "" || *restoreFile != "" {
		action, path := "backup", *backupFile
		if *restoreFile != "" {
			action, path = "restore", *restoreFile
		}
		if e = databaseTool(action, path, *confirmTestRestore); e != nil {
			log.Fatal(e)
		}
		log.Printf("MariaDB %s abgeschlossen.", action)
		return
	}
	store, e := openStore()
	if e != nil {
		log.Fatal(e)
	}
	defer store.db.Close()
	if *bootstrapEmail != "" {
		if e = bootstrapFirstAdmin(store.db, *bootstrapEmail, os.Getenv("ADMIN_BOOTSTRAP_PASSWORD")); e != nil {
			log.Fatal(e)
		}
		log.Println("Admin-Konto angelegt; Passwort wurde nicht ausgegeben.")
		return
	}
	if *recoverEmail != "" {
		ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		if e = recoverAdminAccountWithPasskeys(ctx, store.db, *recoverEmail, os.Getenv("ADMIN_RECOVERY_NEW_PASSWORD"), *confirmRecovery, *resetPasskeys); e != nil {
			log.Fatal(e)
		}
		log.Println("Offline-Recovery abgeschlossen; bisherige Sitzungen und Einmalcodes sind widerrufen. E-Mail-Code bleibt fuer die Anmeldung erforderlich.")
		if *resetPasskeys { log.Println("Passkeys explizit widerrufen; neue Registrierung erforderlich.") }
		return
	}
	if e = store.start(); e != nil {
		log.Fatal(e)
	}
	integrations := newIntegrationManager(store.db)
	s := &server{store: store, integrations: integrations, origin: *origin, started: time.Now(), slots: make(chan struct{}, 32)}
	if e = integrations.reload(context.Background()); e != nil {
		log.Printf("MQTT/Observer bleibt nicht verbunden: %s", safeIntegrationError(e))
	}
	httpServer := &http.Server{Addr: *addr, Handler: s.handler(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 10 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 8192}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
    go runEvidenceCatalogExpiry(ctx, store.db)
	go func() {
		<-ctx.Done()
		integrations.stop()
		shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		httpServer.Shutdown(shutdown)
	}()
	log.Printf("Analyzer API auf %s", *addr)
	if e = httpServer.ListenAndServe(); e != nil && !errors.Is(e, http.ErrServerClosed) {
		log.Fatal(e)
	}
}
