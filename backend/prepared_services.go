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
	"net/url"
	"strings"
)

// preparedServiceConfig exposes only presence/status information. Connection
// targets, credentials and file paths stay in the server environment and are
// never returned to the browser.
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
	UsernameConfigured         bool   `json:"username_configured"`
	PasswordConfigured         bool   `json:"password_configured"`
}

type serviceConfigInput struct {
	MQTTEnabled      bool   `json:"mqtt_enabled"`
	ObserverEnabled  bool   `json:"observer_enabled"`
	BrokerURL        string `json:"broker_url"`
	ClientID         string `json:"client_id"`
	ObserverID       string `json:"observer_id"`
	TopicFilter      string `json:"topic_filter"`
	TLScaPEM         string `json:"tls_ca_pem"`
	Username         string `json:"username"`
	Password         string `json:"password"`
	ClearCredentials bool   `json:"clear_credentials"`
}

func validateServiceConfig(v serviceConfigInput) error {
	if len(v.BrokerURL) > 512 || len(v.ClientID) > 128 || len(v.ObserverID) > 128 || len(v.TopicFilter) > 512 || len(v.TLScaPEM) > 262144 || len(v.Username) > 256 || len(v.Password) > 1024 {
		return errors.New("Konfigurationswert ist zu lang")
	}
	if strings.ContainsAny(v.ClientID+v.ObserverID, "\r\n\x00") {
		return errors.New("Kennung enthält unzulässige Zeichen")
	}
	if v.MQTTEnabled || v.ObserverEnabled {
		u, e := url.Parse(strings.TrimSpace(v.BrokerURL))
		if e != nil || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Hostname() == "" || (u.Scheme != "mqtts" && u.Scheme != "wss") {
			return errors.New("Aktivierung erfordert eine mqtts://- oder wss://-Brokeradresse ohne Zugangsdaten")
		}
		if strings.TrimSpace(v.ClientID) == "" || strings.TrimSpace(v.TopicFilter) == "" {
			return errors.New("Aktivierung erfordert Client-ID und Topic-Filter")
		}
		if v.ObserverEnabled && strings.TrimSpace(v.ObserverID) == "" {
			return errors.New("Observer-Aktivierung erfordert eine Observer-Kennung")
		}
		if strings.TrimSpace(v.TLScaPEM) == "" {
			return errors.New("Aktivierung erfordert ein TLS-CA-Zertifikat")
		}
	}
	return nil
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
	e := db.QueryRowContext(ctx, "SELECT mqtt_enabled,observer_enabled,broker_url,client_id,observer_id,topic_filter,tls_ca_pem,username_cipher,password_cipher FROM integration_settings WHERE id=1").Scan(&v.MQTTEnabled, &v.ObserverEnabled, &v.BrokerURL, &v.ClientID, &v.ObserverID, &v.TopicFilter, &v.TLScaPEM, &userCipher, &passCipher)
	if errors.Is(e, sql.ErrNoRows) {
		return v, nil
	}
	if e != nil {
		return v, e
	}
	if !v.MQTTEnabled && !v.ObserverEnabled {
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
	e := db.QueryRowContext(ctx, "SELECT mqtt_enabled,observer_enabled,broker_url,client_id,observer_id,topic_filter,tls_ca_pem,username_cipher,password_cipher FROM integration_settings WHERE id=1").Scan(&v.MQTTEnabled, &v.ObserverEnabled, &v.BrokerURL, &v.ClientID, &v.ObserverID, &v.TopicFilter, &ca, &user, &pass)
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
