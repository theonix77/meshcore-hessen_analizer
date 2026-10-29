package main

import (
	"context"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"database/sql"
	"encoding/hex"
	"errors"
	"fmt"
	"net/url"
	"os"
	"sync"
	"time"

	mqtt "github.com/eclipse/paho.mqtt.golang"
)

type integrationRuntimeStatus struct {
	State     string `json:"state"`
	Connected bool   `json:"connected"`
	LastError string `json:"last_error,omitempty"`
	Received  uint64 `json:"received"`
	UpdatedAt string `json:"updated_at"`
}
type integrationManager struct {
	reloadMu   sync.Mutex // serializes reload and shutdown; no competing MQTT clients
	mu         sync.Mutex
	db         *sql.DB
	client     mqtt.Client
	generation uint64 // stale callbacks cannot change the new client's status
	status     integrationRuntimeStatus
}

func newIntegrationManager(db *sql.DB) *integrationManager {
	return &integrationManager{db: db, status: integrationRuntimeStatus{State: "deaktiviert", UpdatedAt: time.Now().UTC().Format(time.RFC3339)}}
}
func (s *server) integrationStatus() integrationRuntimeStatus {
	if s.integrations == nil {
		return integrationRuntimeStatus{State: "deaktiviert", UpdatedAt: time.Now().UTC().Format(time.RFC3339)}
	}
	return s.integrations.snapshot()
}
func (m *integrationManager) snapshot() integrationRuntimeStatus {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.status
}
func (m *integrationManager) set(state, problem string, connected bool) {
	m.mu.Lock()
	m.status.State = state
	m.status.LastError = problem
	m.status.Connected = connected
	m.status.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	m.mu.Unlock()
}
func (m *integrationManager) stop() {
	m.reloadMu.Lock()
	defer m.reloadMu.Unlock()
	m.stopClient()
	m.set("deaktiviert", "", false)
}
func (m *integrationManager) stopClient() uint64 {
	m.mu.Lock()
	old := m.client
	m.client = nil
	m.generation++
	current := m.generation
	m.mu.Unlock()
	if old != nil && old.IsConnected() {
		old.Disconnect(1000)
	}
	return current
}
func (m *integrationManager) isCurrent(generation uint64) bool {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.generation == generation && m.client != nil
}
func (m *integrationManager) setIfCurrent(generation uint64, state, problem string, connected bool) {
	m.mu.Lock()
	if m.generation == generation {
		m.status.State = state
		m.status.LastError = problem
		m.status.Connected = connected
		m.status.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	}
	m.mu.Unlock()
}
func (m *integrationManager) reload(ctx context.Context) error {
	m.reloadMu.Lock()
	defer m.reloadMu.Unlock()
	// Fail closed: stop the previous connection BEFORE reading settings.
	// A broken DB/key must not leave the old subscriber running.
	generation := m.stopClient()
	cfg, e := readRuntimeServiceConfig(ctx, m.db, os.Getenv("ANALYZER_CONFIG_KEY"))
	if e != nil {
		m.set("fehler", safeIntegrationError(e), false)
		return e
	}
	if !cfg.MQTTEnabled && !cfg.ObserverEnabled {
		m.set("deaktiviert", "", false)
		return nil
	}
	if e = validateServiceConfig(cfg.serviceConfigInput); e != nil {
		m.set("fehler", e.Error(), false)
		return e
	}
	roots := x509.NewCertPool()
	if !roots.AppendCertsFromPEM([]byte(cfg.TLScaPEM)) {
		e = errors.New("TLS-CA-Zertifikat ist ungültig")
		m.set("fehler", e.Error(), false)
		return e
	}
	u, _ := url.Parse(cfg.BrokerURL)
	options := mqtt.NewClientOptions().AddBroker(cfg.BrokerURL).SetClientID(cfg.ClientID).SetAutoReconnect(true).SetConnectRetry(false).SetKeepAlive(30 * time.Second).SetPingTimeout(10 * time.Second).SetOrderMatters(false).SetAutoAckDisabled(true)
	options.SetTLSConfig(&tls.Config{MinVersion: tls.VersionTLS12, RootCAs: roots, ServerName: u.Hostname()})
	if cfg.Username != "" {
		options.SetUsername(cfg.Username)
	}
	if cfg.Password != "" {
		options.SetPassword(cfg.Password)
	}
	options.SetConnectionLostHandler(func(_ mqtt.Client, err error) {
		m.setIfCurrent(generation, "getrennt", safeIntegrationError(err), false)
	})
	options.SetOnConnectHandler(func(client mqtt.Client) {
		if !m.isCurrent(generation) {
			return
		}
		token := client.Subscribe(cfg.TopicFilter, 1, func(_ mqtt.Client, msg mqtt.Message) {
			if !m.isCurrent(generation) {
				return
			}
			if len(msg.Payload()) > 262144 {
				// Permanently invalid payload: acknowledge to avoid a poison loop.
				msg.Ack()
				return
			}
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			ctx = context.WithValue(ctx, observerSourceContextKey{}, brokerSourceID(cfg.BrokerURL))
			err := m.ingestObservationDelivery(ctx, msg.Topic(), msg.Payload(), cfg.ObserverID, cfg.TopicFilter, msg.Duplicate())
			cancel()
			m.mu.Lock()
			if m.generation != generation {
				m.mu.Unlock()
				return
			}
			if err == nil {
				m.status.Received++
			} else if permanentObserverPayloadError(err) {
				m.status.LastError = "MQTT-Nachricht verworfen: ungültiges oder nicht freigegebenes Beobachtungsformat"
			} else {
				m.status.LastError = "MQTT-Beobachtung konnte nicht gespeichert werden; Broker-Zustellung bleibt unbestätigt"
			}
			m.status.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
			m.mu.Unlock()
			// A QoS 1 packet is acknowledged only after durable DB insert,
			// or when its content was permanently rejected by validation.
			// Transient DB failures must not silently count as processed.
			if err == nil || permanentObserverPayloadError(err) {
				msg.Ack()
			}
		})
		if !token.WaitTimeout(10*time.Second) || token.Error() != nil {
			m.setIfCurrent(generation, "fehler", "MQTT-Abonnement fehlgeschlagen", false)
			return
		}
		m.setIfCurrent(generation, "verbunden", "", true)
	})
	client := mqtt.NewClient(options)
	m.mu.Lock()
	m.client = client
	m.mu.Unlock()
	m.setIfCurrent(generation, "verbindet", "", false)
	token := client.Connect()
	if !token.WaitTimeout(15 * time.Second) {
		e = errors.New("MQTT-Verbindungsaufbau hat das Zeitlimit überschritten")
		m.stopClient()
		m.set("fehler", e.Error(), false)
		return e
	}
	if e = token.Error(); e != nil {
		m.stopClient()
		m.set("fehler", safeIntegrationError(e), false)
		return e
	}
	return nil
}
func brokerSourceID(brokerURL string) string {
	sum := sha256.Sum256([]byte(brokerURL))
	return hex.EncodeToString(sum[:16])
}
func safeIntegrationError(err error) string {
	if err == nil {
		return ""
	}
	return fmt.Sprintf("MQTT/TLS-Verbindung fehlgeschlagen (%T)", err)
}
