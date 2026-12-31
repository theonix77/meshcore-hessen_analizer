package main

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"database/sql"
	"encoding/base64"
	"errors"
	"io"
	"strings"

	"github.com/theonix77/meshcore-hessen_analizer/backend/internal/servicepolicy"
)

// preparedServiceConfig exposes editable non-secret connection metadata and
// presence flags. CA material and credentials are never returned.
type preparedServiceConfig struct {
	MQTTEnabled                bool   `json:"mqtt_enabled"`
	MQTTBrokerConfigured       bool   `json:"mqtt_broker_configured"`
	MQTTTLSConfigured          bool   `json:"mqtt_tls_configured"`
	ObserverEnabled            bool   `json:"observer_enabled"`
	ObserverIdentityConfigured bool   `json:"observer_identity_configured"`
	ManagedVia                 string `json:"managed_via"`
	BrokerURL                  string `json:"broker_url"`
	ClientID                   string `json:"client_id"`
	ObserverID                 string `json:"observer_id"`
	TopicFilter                string `json:"topic_filter"`
	ObserverRetentionDays      int    `json:"observer_retention_days"`
	UsernameConfigured         bool   `json:"username_configured"`
	PasswordConfigured         bool   `json:"password_configured"`
}

type serviceConfigInput struct {
	ObserverGatewayOnly bool   `json:"observer_gateway_only"` // explicit acknowledgement of the non-MQTT path
	MQTTEnabled           bool   `json:"mqtt_enabled"`
	ObserverEnabled       bool   `json:"observer_enabled"`
	BrokerURL             string `json:"broker_url"`
	ClientID              string `json:"client_id"`
	ObserverID            string `json:"observer_id"`
	TopicFilter           string `json:"topic_filter"`
	ObserverRetentionDays int    `json:"observer_retention_days"`
	TLScaPEM              string `json:"tls_ca_pem"`
	KeepTLSCA             bool   `json:"keep_tls_ca"`
	Username              string `json:"username"`
	Password              string `json:"password"`
	ClearCredentials      bool   `json:"clear_credentials"`
}

func validateServiceConfig(v serviceConfigInput) error {
	if v.ObserverRetentionDays == 0 {
		v.ObserverRetentionDays = 30
	}
	if v.ObserverRetentionDays < 1 || v.ObserverRetentionDays > 365 {
		return errors.New("Observer-Aufbewahrung muss zwischen 1 und 365 Tagen liegen")
	}
	if len(v.BrokerURL) > 4096 || len(v.ClientID) > 128 || len(v.ObserverID) > 1024 || len(v.TopicFilter) > 512 || len(v.TLScaPEM) > 262144 || len(v.Username) > 256 || len(v.Password) > 1024 {
		return errors.New("Konfigurationswert ist zu lang")
	}
	if _,_,err:=splitObserverFilters(v.TopicFilter);err!=nil{return err}
	if strings.ContainsAny(v.ClientID, "\r\n\x00") {
		return errors.New("Kennung enthält unzulässige Zeichen")
	}
	observers, err := observerAllowlist(v.ObserverID)
	if err != nil {
		return err
	}
	if err := servicepolicy.Credentials(v.Username, v.Password); err != nil {
		return err
	}
	brokers, err := brokerEndpoints(v.BrokerURL)
	if err != nil {
		return err
	}
	firstBroker, firstObserver := "", ""
	if len(brokers) > 0 {
		firstBroker = brokers[0]
	}
	for id := range observers {
		firstObserver = id
		break
	}
	if v.ObserverGatewayOnly {
		if v.MQTTEnabled || !v.ObserverEnabled || firstObserver=="" {
			return errors.New("Nur-Gateway-Betrieb erfordert Observer ohne MQTT und eine freigegebene Kennung")
		}
		packet,status,neighbors,err:=splitObserverFiltersAll(v.TopicFilter)
		if err!=nil||packet==""||status!=""||neighbors!="" {
			return errors.New("Nur-Gateway-Betrieb benötigt genau einen freigegebenen Paketfilter; MQTT-Statusfilter sind nicht verfügbar")
		}
	} else if err := servicepolicy.Activation(v.MQTTEnabled, v.ObserverEnabled, firstBroker, firstObserver); err != nil {
		return err
	}
	if v.MQTTEnabled {
		if strings.TrimSpace(v.ClientID) == "" || strings.TrimSpace(v.TopicFilter) == "" {
			return errors.New("Aktivierung erfordert Client-ID und Topic-Filter")
		}
		if strings.TrimSpace(v.TLScaPEM) == "" && !v.KeepTLSCA {
			return errors.New("Aktivierung erfordert ein TLS-CA-Zertifikat")
		}
	}
	return nil
}

func brokerEndpoints(value string) ([]string, error) {
	parts := strings.FieldsFunc(value, func(r rune) bool { return r == ',' || r == ';' || r == '\n' })
	if len(parts) > 4 {
		return nil, errors.New("höchstens vier MQTT-Broker erlaubt")
	}
	seen := map[string]bool{}
	result := make([]string, 0, len(parts))
	for _, raw := range parts {
		endpoint, err := servicepolicy.BrokerEndpoint(strings.TrimSpace(raw))
		if err != nil {
			return nil, err
		}
		if !seen[endpoint] {
			seen[endpoint] = true
			result = append(result, endpoint)
		}
	}
	return result, nil
}

func configAEAD(encoded string) (cipher.AEAD, error) {
	key, e := base64.StdEncoding.DecodeString(strings.TrimSpace(encoded))
	if e != nil || len(key) != 32 {
		return nil, errors.New("ANALYZER_CONFIG_KEY muss Base64 für genau 32 Byte enthalten")
	}
	block, e := aes.NewCipher(key)
	if e != nil {
		return nil, e
	}
	return cipher.NewGCM(block)
}
func sealConfig(aead cipher.AEAD, plain string) (string, error) {
	if plain == "" {
		return "", nil
	}
	nonce := make([]byte, aead.NonceSize())
	if _, e := io.ReadFull(rand.Reader, nonce); e != nil {
		return "", e
	}
	return base64.StdEncoding.EncodeToString(aead.Seal(nonce, nonce, []byte(plain), []byte("meshcore-integration-v1"))), nil
}

func openConfig(aead cipher.AEAD, encoded string) (string, error) {
	if encoded == "" {
		return "", nil
	}
	raw, e := base64.StdEncoding.DecodeString(encoded)
	if e != nil || len(raw) < aead.NonceSize() {
		return "", errors.New("verschlüsselte Konfiguration ist ungültig")
	}
	nonce, body := raw[:aead.NonceSize()], raw[aead.NonceSize():]
	plain, e := aead.Open(nil, nonce, body, []byte("meshcore-integration-v1"))
	if e != nil {
		return "", errors.New("verschlüsselte Konfiguration konnte nicht geöffnet werden")
	}
	return string(plain), nil
}

type runtimeServiceConfig struct {
	serviceConfigInput
	Username string
	Password string
}

func readRuntimeServiceConfig(ctx context.Context, db *sql.DB, key string) (runtimeServiceConfig, error) {
	var v runtimeServiceConfig
	var userCipher, passCipher string
	e := db.QueryRowContext(ctx, "SELECT mqtt_enabled,observer_enabled,broker_url,client_id,observer_id,topic_filter,observer_retention_days,tls_ca_pem,username_cipher,password_cipher FROM integration_settings WHERE id=1").Scan(&v.MQTTEnabled, &v.ObserverEnabled, &v.BrokerURL, &v.ClientID, &v.ObserverID, &v.TopicFilter, &v.ObserverRetentionDays, &v.TLScaPEM, &userCipher, &passCipher)
	if errors.Is(e, sql.ErrNoRows) {
		return v, nil
	}
	if e != nil {
		return v, e
	}
	if !v.MQTTEnabled {
		// No broker connection or secret decoding in gateway-only mode.
		return v, nil
	}
	aead, e := configAEAD(key)
	if e != nil {
		return v, e
	}
	if v.Username, e = openConfig(aead, userCipher); e != nil {
		return v, e
	}
	if v.Password, e = openConfig(aead, passCipher); e != nil {
		return v, e
	}
	return v, nil
}

func readPreparedServices(ctx context.Context, db *sql.DB) (preparedServiceConfig, error) {
	var v preparedServiceConfig
	var ca, user, pass string
	e := db.QueryRowContext(ctx, "SELECT mqtt_enabled,observer_enabled,broker_url,client_id,observer_id,topic_filter,observer_retention_days,tls_ca_pem,username_cipher,password_cipher FROM integration_settings WHERE id=1").Scan(&v.MQTTEnabled, &v.ObserverEnabled, &v.BrokerURL, &v.ClientID, &v.ObserverID, &v.TopicFilter, &v.ObserverRetentionDays, &ca, &user, &pass)
	if errors.Is(e, sql.ErrNoRows) {
		v.ManagedVia = "admin_gui_2fa"
		return v, nil
	}
	if e != nil {
		return v, e
	}
	v.MQTTBrokerConfigured = v.BrokerURL != ""
	v.MQTTTLSConfigured = ca != ""
	v.ObserverIdentityConfigured = v.ObserverID != ""
	v.UsernameConfigured = user != ""
	v.PasswordConfigured = pass != ""
	v.ManagedVia = "admin_gui_2fa"
	return v, nil
}
