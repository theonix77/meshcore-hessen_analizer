ALTER TABLE integration_settings
 ADD COLUMN gateway_enabled BOOLEAN NOT NULL DEFAULT FALSE,
 ADD COLUMN gateway_region VARCHAR(32) NOT NULL DEFAULT '',
 ADD COLUMN gateway_observer_id VARCHAR(128) NOT NULL DEFAULT '',
 ADD COLUMN gateway_token_hash CHAR(64) NULL,
 ADD COLUMN gateway_lease_hash CHAR(64) NULL,
 ADD COLUMN gateway_seen_at DATETIME(6) NULL;
