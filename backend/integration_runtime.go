package main

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"database/sql"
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
	mu     sync.Mutex
	db     *sql.DB
	client mqtt.Client
	status integrationRuntimeStatus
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
	m.mu.Lock()
	old := m.client
	m.client = nil
	m.mu.Unlock()
	if old != nil && old.IsConnected() {
		old.Disconnect(1000)
	}
}
func (m *integrationManager) reload(ctx context.Context) error {
	cfg, e := readRuntimeServiceConfig(ctx, m.db, os.Getenv("ANALYZER_CONFIG_KEY"))
	if e != nil {
		m.set("fehler", e.Error(), false)
		return e
	}
	m.stop()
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
	options := mqtt.NewClientOptions().AddBroker(cfg.BrokerURL).SetClientID(cfg.ClientID).SetAutoReconnect(true).SetConnectRetry(true).SetConnectRetryInterval(10 * time.Second).SetKeepAlive(30 * time.Second).SetPingTimeout(10 * time.Second).SetOrderMatters(false).SetAutoAckDisabled(true)
	options.SetTLSConfig(&tls.Config{MinVersion: tls.VersionTLS12, RootCAs: roots, ServerName: u.Hostname()})
	if cfg.Username != "" {
		options.SetUsername(cfg.Username)
	}
	if cfg.Password != "" {
		options.SetPassword(cfg.Password)
	}
	options.SetConnectionLostHandler(func(_ mqtt.Client, err error) { m.set("getrennt", safeIntegrationError(err), false) })
	options.SetOnConnectHandler(func(client mqtt.Client) {
		token := client.Subscribe(cfg.TopicFilter, 1, func(_ mqtt.Client, msg mqtt.Message) {
			if len(msg.Payload()) > 262144 {
				// Permanently invalid payload: acknowledge to avoid a poison loop.
				msg.Ack()
				return
			}
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			err := m.ingestObservation(ctx, msg.Topic(), msg.Payload(), cfg.ObserverID)
			cancel()
			m.mu.Lock()
			if err == nil {
				m.status.Received++
			} else if permanentObserverPayloadError(err) {
				m.status.LastError = "MQTT-Nachricht verworfen: ungültiges oder nicht freigegebenes Beobachtungsformat"
			} else {
				m.status.LastError = "MQTT-Empfang konnte nicht in MariaDB gespeichert werden"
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
			m.set("fehler", "MQTT-Abonnement fehlgeschlagen", false)
			return
		}
		m.set("verbunden", "", true)
	})
	client := mqtt.NewClient(options)
	m.mu.Lock()
	m.client = client
	m.mu.Unlock()
	m.set("verbindet", "", false)
	token := client.Connect()
	if !token.WaitTimeout(15 * time.Second) {
		e = errors.New("MQTT-Verbindungsaufbau hat das Zeitlimit überschritten")
		m.set("fehler", e.Error(), false)
		return e
	}
	if e = token.Error(); e != nil {
		m.set("fehler", safeIntegrationError(e), false)
		return e
	}
	return nil
}
func safeIntegrationError(err error) string {
	if err == nil {
		return ""
	}
	return fmt.Sprintf("MQTT/TLS-Verbindung fehlgeschlagen (%T)", err)
}
