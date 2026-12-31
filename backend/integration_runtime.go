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
 RFStatusReceived uint64 `json:"rf_status_received"`
 RFStatusError string `json:"rf_status_error,omitempty"`
 ScopeReportsReceived uint64 `json:"scope_reports_received"`
 ScopeReportsError string `json:"scope_reports_error,omitempty"`
	UpdatedAt string `json:"updated_at"`
}
type integrationManager struct {
	reloadMu   sync.Mutex // serializes reload and shutdown; no competing MQTT clients
	mu         sync.Mutex
	db         *sql.DB
	clients    []mqtt.Client
	subscriptionReady []bool // one confirmed QoS1 subscription per configured broker
	generation uint64 // stale callbacks cannot change the new client's status
	status     integrationRuntimeStatus
 mhc        *mhcMatcher
}

func newIntegrationManager(db *sql.DB) *integrationManager {
	matcher:=&mhcMatcher{}
 if db!=nil{
  matcher.onComplete=func(id uint64){
   // The process and the MariaDB server may have slightly different clocks,
   // or the DB can transiently reject a write at expiry. Retry a bounded
   // number of times. Any interrupted/stopped session is excluded by SQL,
   // and an unconfirmed marker is NEVER treated as completed by the UI.
   for attempt:=0;attempt<8;attempt++{
    ctx,cancel:=context.WithTimeout(context.Background(),2*time.Second)
    result,err:=db.ExecContext(ctx,`UPDATE observer_mhc_sessions
      SET completed_at=COALESCE(completed_at,UTC_TIMESTAMP(6))
      WHERE id=? AND stopped_at IS NULL AND interrupted_at IS NULL
        AND ends_at<=UTC_TIMESTAMP(6)`,id)
    cancel()
    if err==nil{
     changed,rowsErr:=result.RowsAffected()
     if rowsErr==nil&&changed>0{return}
    }
    if attempt<7{time.Sleep(400*time.Millisecond)}
   }
  }
 }
 return &integrationManager{db: db, mhc: matcher, status: integrationRuntimeStatus{State: "deaktiviert", UpdatedAt: time.Now().UTC().Format(time.RFC3339)}}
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
	m.stopClients()
	m.set("deaktiviert", "", false)
}
// The caller must hold reloadMu. A single lost broker or a failed
// resubscription invalidates complete-window measurements, even if other
// configured MQTT brokers remain connected.
func (m *integrationManager) interruptActiveMHC(){
 if m.mhc==nil{return}
 ids:=m.mhc.clear()
 if m.db==nil{return}
 for _,id:=range ids{
  ctx,cancel:=context.WithTimeout(context.Background(),3*time.Second)
  _,_ = m.db.ExecContext(ctx,`UPDATE observer_mhc_sessions
      SET interrupted_at=COALESCE(interrupted_at,UTC_TIMESTAMP(6)),
          ends_at=LEAST(ends_at,UTC_TIMESTAMP(6))
      WHERE id=? AND stopped_at IS NULL AND completed_at IS NULL`,id)
  cancel()
 }
}
func (m *integrationManager) interruptMHCIfCurrent(generation uint64){
 m.reloadMu.Lock()
 defer m.reloadMu.Unlock()
 if m.isCurrent(generation){m.interruptActiveMHC()}
}
func (m *integrationManager) stopClients() uint64 {
 m.interruptActiveMHC()
	m.mu.Lock()
	old := m.clients
	m.clients = nil
	m.subscriptionReady = nil
	m.generation++
	current := m.generation
	m.mu.Unlock()
	for _, client := range old {
		if client != nil && client.IsConnected() {
			client.Disconnect(1000)
		}
	}
	return current
}
func (m *integrationManager) isCurrent(generation uint64) bool {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.generation == generation && len(m.clients) > 0
}
func (m *integrationManager) anyConnected() bool {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, client := range m.clients {
		if client.IsConnected() {
			return true
		}
	}
	return false
}
// Empty or partially subscribed broker sets are NEVER sufficient for a
// negative MHC reception measurement. MQTT Connect() success is insufficient:
// its QoS1 SUBACK must also have been received on every configured broker.
func allSubscriptionFlagsReady(flags []bool) bool {
 if len(flags) == 0 { return false }
 for _, ok := range flags { if !ok { return false } }
 return true
}

func (m *integrationManager) allObserverSubscriptionsReady() bool {
 m.mu.Lock()
 defer m.mu.Unlock()
 if len(m.subscriptionReady) != len(m.clients) || !allSubscriptionFlagsReady(m.subscriptionReady) { return false }
 for _, client := range m.clients {
  if client == nil || !client.IsConnected() { return false }
 }
 return true
}

// Applied only by a handler for the current MQTT generation. No other
// broker's successful SUBACK can conceal an unconfirmed subscription.
func (m *integrationManager) setSubscriptionReady(generation uint64, index int, ready bool) bool {
 m.mu.Lock()
 defer m.mu.Unlock()
 if m.generation != generation || index < 0 || index >= len(m.subscriptionReady) { return false }
 wasReady := m.subscriptionReady[index]
 m.subscriptionReady[index] = ready
 fullyReady := len(m.clients) == len(m.subscriptionReady) && allSubscriptionFlagsReady(m.subscriptionReady)
 anyConnected := false
 for _, client := range m.clients {
  if client != nil && client.IsConnected() { anyConnected = true } else { fullyReady = false }
 }
 m.status.Connected = anyConnected
 if fullyReady {
  m.status.State = "verbunden"
  m.status.LastError = ""
 } else {
  m.status.State = "teilweise_verbunden"
  m.status.LastError = "Nicht alle konfigurierten MQTT-Broker haben ein bestätigtes Abonnement"
 }
 m.status.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
 return wasReady && !ready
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
	generation := m.stopClients()
	cfg, e := readRuntimeServiceConfig(ctx, m.db, os.Getenv("ANALYZER_CONFIG_KEY"))
	if e != nil {
		m.set("fehler", safeIntegrationError(e), false)
		return e
	}
	if !cfg.MQTTEnabled {
		// The separate HTTPS gateway is authorized transactionally by
		// gatewayDevice. Never open a broker connection in this mode.
		if cfg.ObserverEnabled {m.set("observer_https_bereit", "", false)} else {m.set("deaktiviert", "", false)}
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
	brokers, e := brokerEndpoints(cfg.BrokerURL)
	if e != nil || len(brokers) == 0 {
		m.set("fehler", "Keine gültige MQTT-Brokeradresse", false)
		return errors.New("keine gültige MQTT-Brokeradresse")
	}
	m.setIfCurrent(generation, "verbindet", "", false)
	m.mu.Lock()
	if m.generation == generation { m.subscriptionReady = make([]bool, len(brokers)) }
	m.mu.Unlock()
	connected := 0
	for index, broker := range brokers {
		broker, index := broker, index
		u, _ := url.Parse(broker)
		clientID := cfg.ClientID
		if len(brokers) > 1 {
			if len(clientID) > 118 {
				clientID = clientID[:118]
			}
			clientID = fmt.Sprintf("%s-%d", clientID, index+1)
		}
		options := mqtt.NewClientOptions().AddBroker(broker).SetClientID(clientID).SetAutoReconnect(true).SetConnectRetry(false).SetKeepAlive(30 * time.Second).SetPingTimeout(10 * time.Second).SetOrderMatters(false).SetAutoAckDisabled(true)
		options.SetTLSConfig(&tls.Config{MinVersion: tls.VersionTLS12, RootCAs: roots, ServerName: u.Hostname()})
		if cfg.Username != "" {
			options.SetUsername(cfg.Username)
		}
		if cfg.Password != "" {
			options.SetPassword(cfg.Password)
		}
		options.SetConnectionLostHandler(func(_ mqtt.Client, err error) {
			m.setSubscriptionReady(generation, index, false)
			m.setIfCurrent(generation, "teilweise_getrennt", safeIntegrationError(err), m.anyConnected())
            // Do not block the MQTT callback on a database transaction.
            // Once any configured broker drops, a complete MHC test is no
            // longer a defensible negative-reception measurement.
            go m.interruptMHCIfCurrent(generation)
		})
		options.SetOnConnectHandler(func(client mqtt.Client) {
			if m.setSubscriptionReady(generation, index, false) {
				go m.interruptMHCIfCurrent(generation)
			}
			if !m.isCurrent(generation) {
				return
			}
			// The MQTT transport may be enabled independently for connection
			// health. Passive RF collection requires separate, deliberate
			// observer_enabled authorization. No SUBSCRIBE, no ingest in
			// MQTT-only mode; only server-side admin can enable it.
			if !cfg.ObserverEnabled {
				m.setIfCurrent(generation, "mqtt_verbunden_observer_aus", "", m.anyConnected())
				return
			}
			packetFilter,statusFilter,neighborsFilter,filterErr:=splitObserverFiltersAll(cfg.TopicFilter)
   if filterErr!=nil {m.setIfCurrent(generation,"fehler","Ungültige MQTT-Filterkonfiguration",false);return}
   token := client.Subscribe(packetFilter, 1, func(_ mqtt.Client, msg mqtt.Message) {
				if !m.isCurrent(generation) {
					return
				}
				if len(msg.Payload()) > 262144 {
					// Permanently invalid payload: acknowledge to avoid a poison loop.
					msg.Ack()
					return
				}
				ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
				ctx = context.WithValue(ctx, observerSourceContextKey{}, brokerSourceID(broker))
				err := m.ingestObservationDelivery(ctx, msg.Topic(), msg.Payload(), cfg.ObserverID, packetFilter, msg.Duplicate())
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
				// A failed database write means an owned MHC test may have lost
				// its reception evidence. Invalidate its complete-window result;
				// leave the MQTT delivery unacknowledged for redelivery.
				if shouldInterruptMHCOnIngestError(err) {
					go m.interruptMHCIfCurrent(generation)
				}
				// A QoS 1 packet is acknowledged only after durable DB insert,
				// or when its content was permanently rejected by validation.
				// Transient DB failures must not silently count as processed.
				if err == nil || permanentObserverPayloadError(err) {
					msg.Ack()
				}
			})
			// SUBACK can grant QoS 0 or reject with 0x80 even when a
			// SubscribeToken completes. For this observer path, require the
			// requested QoS 1; a mere TCP connection/returning token is not
			// evidence of an operational subscription.
			completed := token.WaitTimeout(10*time.Second)
			subscription, isSubscribe := token.(*mqtt.SubscribeToken)
			if !completed || token.Error() != nil || !isSubscribe || subscription.Result()[packetFilter] != 1 {
				m.setIfCurrent(generation, "fehler", "MQTT-Abonnement mit QoS 1 nicht bestätigt", false)
				go m.interruptMHCIfCurrent(generation)
				return
			}
			m.setSubscriptionReady(generation, index, true)
   // Opt-in via the existing admin step-up configuration. Packet health
   // remains independent of the status subscription.
   if statusFilter!="" {
    statusToken:=client.Subscribe(statusFilter,1,func(_ mqtt.Client,msg mqtt.Message){
     if !m.isCurrent(generation){return}
     if len(msg.Payload())>16384||msg.Retained(){msg.Ack();return}
     ctx,cancel:=context.WithTimeout(context.Background(),5*time.Second)
     err:=m.ingestRFStatus(ctx,msg.Topic(),msg.Payload(),brokerSourceID(broker),msg.Retained())
     cancel()
     m.mu.Lock()
     if m.generation==generation {
      if err==nil{m.status.RFStatusReceived++;m.status.RFStatusError=""}else if !permanentObserverPayloadError(err){m.status.RFStatusError="RF-Status konnte nicht gespeichert werden"}
     }
     m.mu.Unlock()
     if err==nil||permanentObserverPayloadError(err){msg.Ack()}
    })
    complete:=statusToken.WaitTimeout(10*time.Second)
    sub,ok:=statusToken.(*mqtt.SubscribeToken)
    if !complete||statusToken.Error()!=nil||!ok||sub.Result()[statusFilter]!=1{
     m.mu.Lock();if m.generation==generation{m.status.RFStatusError="RF-Statusabonnement nicht mit QoS 1 bestätigt"};m.mu.Unlock()
    }
   }
   if neighborsFilter!="" {
    reportToken:=client.Subscribe(neighborsFilter,1,func(_ mqtt.Client,msg mqtt.Message){
     if !m.isCurrent(generation){return}
     if len(msg.Payload())>32768||msg.Retained(){msg.Ack();return}
     ctx,cancel:=context.WithTimeout(context.Background(),5*time.Second)
     err:=m.ingestScopeReport(ctx,msg.Topic(),msg.Payload(),brokerSourceID(broker),msg.Retained())
     cancel()
     m.mu.Lock()
     if m.generation==generation {
      if err==nil{m.status.ScopeReportsReceived++;m.status.ScopeReportsError=""}else if !permanentObserverPayloadError(err){m.status.ScopeReportsError="Scope-Bericht konnte nicht gespeichert werden"}
     }
     m.mu.Unlock()
     if err==nil||permanentObserverPayloadError(err){msg.Ack()}
    })
    complete:=reportToken.WaitTimeout(10*time.Second)
    sub,ok:=reportToken.(*mqtt.SubscribeToken)
    if !complete||reportToken.Error()!=nil||!ok||sub.Result()[neighborsFilter]!=1{
     m.mu.Lock();if m.generation==generation{m.status.ScopeReportsError="Scope-Berichtsabonnement nicht mit QoS 1 bestätigt"};m.mu.Unlock()
    }
   }
		})
		client := mqtt.NewClient(options)
		m.mu.Lock()
		m.clients = append(m.clients, client)
		m.mu.Unlock()
		token := client.Connect()
		if token.WaitTimeout(15*time.Second) && token.Error() == nil {
			connected++
			continue
		}
		if client.IsConnected() {
			client.Disconnect(1000)
		}
	}
	if connected == 0 {
		m.stopClients()
		e = errors.New("kein MQTT-Broker erreichbar")
		m.set("fehler", safeIntegrationError(e), false)
		return e
	}
	if connected < len(brokers) {
		m.setIfCurrent(generation, "teilweise_verbunden", "Mindestens ein konfigurierter Broker ist nicht verbunden", true)
	}
	return nil
}
// Keep MHC results conservative on transient storage failures. Poison
// payloads are rejected deliberately and do not imply a failed SQL write.
func shouldInterruptMHCOnIngestError(err error) bool {
 return err != nil && !permanentObserverPayloadError(err)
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
