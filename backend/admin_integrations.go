package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"strings"
	"time"
)

func (s *server) updateIntegrationSettings(w http.ResponseWriter, r *http.Request, sess adminSession) {
	var input serviceConfigInput
	r.Body = http.MaxBytesReader(w, r.Body, 300<<10)
	if e := json.NewDecoder(r.Body).Decode(&input); e != nil {
		http.Error(w, "Ungültige Konfiguration", 400)
		return
	}
	input.BrokerURL = strings.TrimSpace(input.BrokerURL)
	input.ClientID = strings.TrimSpace(input.ClientID)
	input.ObserverID = strings.TrimSpace(input.ObserverID)
	input.TopicFilter = strings.TrimSpace(input.TopicFilter)
	if input.ObserverRetentionDays == 0 {
		input.ObserverRetentionDays = 30
	}
	if e := validateServiceConfig(input); e != nil {
		http.Error(w, e.Error(), 400)
		return
	}
	if brokers, brokerErr := brokerEndpoints(input.BrokerURL); brokerErr == nil {
		input.BrokerURL = strings.Join(brokers, "\n")
	}
	cookie, e := r.Cookie(adminCookie)
	if e != nil {
		http.Error(w, "Nicht angemeldet", 401)
		return
	}
	sessionHash := digest(cookie.Value)
	tx, e := s.adminDB().BeginTx(r.Context(), nil)
	if e != nil {
		http.Error(w, "Dienst nicht verfügbar", 503)
		return
	}
	defer tx.Rollback()
	var expiry time.Time
	if e = tx.QueryRowContext(r.Context(), "SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE", sessionHash).Scan(&expiry); e != nil {
		if errors.Is(e, sql.ErrNoRows) {
			http.Error(w, "Erneute Passwort- und E-Mail-Bestätigung erforderlich", 403)
		} else {
			http.Error(w, "Dienst nicht verfügbar", 503)
		}
		return
	}
	var oldCA, oldUser, oldPass string
	e = tx.QueryRowContext(r.Context(), "SELECT tls_ca_pem,username_cipher,password_cipher FROM integration_settings WHERE id=1 FOR UPDATE").Scan(&oldCA, &oldUser, &oldPass)
	if e != nil && !errors.Is(e, sql.ErrNoRows) {
		http.Error(w, "Dienst nicht verfügbar", 503)
		return
	}
	userCipher, passCipher := oldUser, oldPass
	caPEM := input.TLScaPEM
	if input.KeepTLSCA && strings.TrimSpace(caPEM) == "" {
		caPEM = oldCA
	}
	if (input.MQTTEnabled || input.ObserverEnabled) && strings.TrimSpace(caPEM) == "" {
		http.Error(w, "Aktivierung erfordert ein TLS-CA-Zertifikat", 400)
		return
	}
	if input.ClearCredentials {
		userCipher = ""
		passCipher = ""
	}
	if input.Username != "" || input.Password != "" {
		aead, keyErr := configAEAD(os.Getenv("ANALYZER_CONFIG_KEY"))
		if keyErr != nil {
			http.Error(w, "Serverseitiger Konfigurationsschlüssel fehlt oder ist ungültig", 503)
			return
		}
		if input.Username != "" {
			userCipher, e = sealConfig(aead, input.Username)
			if e != nil {
				http.Error(w, "Verschlüsselung fehlgeschlagen", 503)
				return
			}
		}
		if input.Password != "" {
			passCipher, e = sealConfig(aead, input.Password)
			if e != nil {
				http.Error(w, "Verschlüsselung fehlgeschlagen", 503)
				return
			}
		}
	}
	_, e = tx.ExecContext(r.Context(), `INSERT INTO integration_settings(id,mqtt_enabled,observer_enabled,broker_url,client_id,observer_id,topic_filter,observer_retention_days,tls_ca_pem,username_cipher,password_cipher,updated_at,updated_by)
 VALUES(1,?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(6),?) ON DUPLICATE KEY UPDATE mqtt_enabled=VALUES(mqtt_enabled),observer_enabled=VALUES(observer_enabled),broker_url=VALUES(broker_url),client_id=VALUES(client_id),observer_id=VALUES(observer_id),topic_filter=VALUES(topic_filter),observer_retention_days=VALUES(observer_retention_days),tls_ca_pem=VALUES(tls_ca_pem),username_cipher=VALUES(username_cipher),password_cipher=VALUES(password_cipher),updated_at=VALUES(updated_at),updated_by=VALUES(updated_by)`, input.MQTTEnabled, input.ObserverEnabled, input.BrokerURL, input.ClientID, input.ObserverID, input.TopicFilter, input.ObserverRetentionDays, caPEM, userCipher, passCipher, sess.id)
	if e != nil {
		http.Error(w, "Konfiguration konnte nicht gespeichert werden", 503)
		return
	}
	// Changing the central observer policy revokes all gateway credentials.
 if _,e=tx.ExecContext(r.Context(),"UPDATE integration_settings SET gateway_enabled=0,gateway_token_hash=NULL,gateway_lease_hash=NULL,gateway_seen_at=NULL WHERE id=1");e!=nil{
  http.Error(w,"Gateway-Freigabe konnte nicht widerrufen werden",503);return
 }
 if _, e = tx.ExecContext(r.Context(), "DELETE FROM admin_stepup_grants WHERE session_hash=?", sessionHash); e != nil {
		http.Error(w, "Dienst nicht verfügbar", 503)
		return
	}
	// Audit is part of the same transaction as the settings and one-time
	// step-up consumption. Failure must roll back the entire mutation.
	if e = auditTx(r.Context(), tx, sess.id, "integration_config_changed"); e != nil {
		http.Error(w, "Konfiguration konnte nicht revisionssicher gespeichert werden", 503)
		return
	}
	if e = tx.Commit(); e != nil {
		http.Error(w, "Konfiguration konnte nicht gespeichert werden", 503)
		return
	}
	if s.integrations != nil {
		go func() { _ = s.integrations.reload(context.Background()) }()
	}
	status, e := readPreparedServices(r.Context(), s.adminDB())
	if e != nil {
		http.Error(w, "Status nicht verfügbar", 503)
		return
	}
	writeJSON(w, status)
}
