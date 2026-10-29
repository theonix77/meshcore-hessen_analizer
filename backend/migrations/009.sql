CREATE TABLE IF NOT EXISTS observer_health_checks (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 public_id CHAR(32) NOT NULL UNIQUE,
 label VARCHAR(120) NOT NULL,
 packet_fingerprint BINARY(32) NOT NULL,
 starts_at DATETIME(6) NOT NULL,
 ends_at DATETIME(6) NOT NULL,
 expected_observers JSON NOT NULL,
 created_by BIGINT UNSIGNED NOT NULL,
 created_at DATETIME(6) NOT NULL,
 INDEX idx_observer_health_checks_window(starts_at,ends_at),
 CONSTRAINT fk_observer_health_checks_admin FOREIGN KEY(created_by) REFERENCES admin_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
