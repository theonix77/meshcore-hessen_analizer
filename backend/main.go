package main

import (
	"context"
	"database/sql"
	_ "embed"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/coder/websocket"
	_ "modernc.org/sqlite"
)

//go:embed migrations/001.sql
var migration string

// Store deliberately contains only service metadata in R1. A PostgreSQL adapter
// can implement this boundary without changing HTTP handlers.
type Store interface {
	Ping(context.Context) error
	Starts(context.Context) (int, error)
}
type SQLite struct{ db *sql.DB }

func openStore(path string) (*SQLite, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return nil, err
	}
	db, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	fail := func(e error) (*SQLite, error) { db.Close(); return nil, e }
	if _, err = db.Exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;"); err != nil {
		return fail(err)
	}
	tx, err := db.Begin()
	if err != nil {
		return fail(err)
	}
	if _, err = tx.Exec(migration); err != nil {
		tx.Rollback()
		return fail(err)
	}
	if err = tx.Commit(); err != nil {
		return fail(err)
	}
	if err = os.Chmod(path, 0600); err != nil {
		return fail(err)
	}
	return &SQLite{db}, nil
}
func (s *SQLite) Ping(ctx context.Context) error { return s.db.PingContext(ctx) }
func (s *SQLite) Starts(ctx context.Context) (int, error) {
	var n int
	err := s.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM service_events").Scan(&n)
	return n, err
}
func (s *SQLite) start() error {
	_, err := s.db.Exec("INSERT INTO service_events(occurred_at,kind) VALUES (?, 'started'); DELETE FROM service_events WHERE id NOT IN (SELECT id FROM service_events ORDER BY id DESC LIMIT 1000)", time.Now().UTC().Format(time.RFC3339))
	return err
}
func (s *SQLite) backup(path string) error {
	if _, err := os.Stat(path); !errors.Is(err, os.ErrNotExist) {
		return fmt.Errorf("backup target must not exist")
	}
	// SQLite produces a consistent snapshot including committed WAL contents.
	_, err := s.db.Exec("VACUUM INTO ?", path)
	if err != nil {
		return err
	}
	return os.Chmod(path, 0600)
}

type server struct {
	store    Store
	origin   string
	started  time.Time
	slots    chan struct{}
	mu       sync.Mutex
	requests int
	window   time.Time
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
		select {
		case s.slots <- struct{}{}:
			defer func() { <-s.slots }()
		default:
			http.Error(w, "Zu viele Verbindungen", 429)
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
		w.Header().Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		if o := r.Header.Get("Origin"); o != "" && o != s.origin {
			http.Error(w, "Origin nicht erlaubt", 403)
			return
		}
		s.mu.Lock()
		if time.Since(s.window) > time.Minute {
			s.window = time.Now()
			s.requests = 0
		}
		s.requests++
		allowed := s.requests <= 600
		s.mu.Unlock()
		if !allowed {
			w.Header().Set("Retry-After", "60")
			http.Error(w, "Anfragelimit erreicht", 429)
			return
		}
		mux.ServeHTTP(w, r)
	})
}
func main() {
	dbPath := flag.String("db", "data/analyzer.db", "SQLite-Datei außerhalb des Webroots")
	addr := flag.String("listen", "127.0.0.1:8081", "Loopback-Adresse")
	origin := flag.String("origin", "http://localhost:5173", "Exakte öffentliche Origin")
	backup := flag.String("backup", "", "Konsistente Sicherung erstellen und beenden")
	flag.Parse()
	host, _, e := net.SplitHostPort(*addr)
	if e != nil || net.ParseIP(host) == nil || !net.ParseIP(host).IsLoopback() {
		log.Fatal("Backend darf nur an Loopback binden")
	}
	if !strings.HasPrefix(*origin, "https://") && !strings.HasPrefix(*origin, "http://localhost:") {
		log.Fatal("HTTPS-Origin erforderlich (localhost für Entwicklung)")
	}
	store, e := openStore(*dbPath)
	if e != nil {
		log.Fatal(e)
	}
	defer store.db.Close()
	if *backup != "" {
		if e = store.backup(*backup); e != nil {
			log.Fatal(e)
		}
		return
	}
	if e = store.start(); e != nil {
		log.Fatal(e)
	}
	s := &server{store: store, origin: *origin, started: time.Now(), slots: make(chan struct{}, 32)}
	httpServer := &http.Server{Addr: *addr, Handler: s.handler(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 10 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 8192}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		httpServer.Shutdown(shutdown)
	}()
	log.Printf("Analyzer API auf %s", *addr)
	if e = httpServer.ListenAndServe(); e != nil && !errors.Is(e, http.ErrServerClosed) {
		log.Fatal(e)
	}
}
