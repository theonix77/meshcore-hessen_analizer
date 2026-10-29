CREATE TABLE IF NOT EXISTS observer_mhc_sessions (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 public_id CHAR(32) NOT NULL UNIQUE,
 label VARCHAR(120) NOT NULL,
 expected_observers JSON NOT NULL,
 starts_at DATETIME(6) NOT NULL,
 ends_at DATETIME(6) NOT NULL,
 created_by BIGINT UNSIGNED NOT NULL,
 created_at DATETIME(6) NOT NULL,
 INDEX idx_mhc_sessions_owner(created_by,created_at),
 CONSTRAINT fk_mhc_sessions_admin FOREIGN KEY(created_by) REFERENCES admin_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS observer_mhc_receipts (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 session_id BIGINT UNSIGNED NOT NULL,
 observation_id BIGINT UNSIGNED NOT NULL,
 packet_content_hash BINARY(32) NOT NULL,
 matched_at DATETIME(6) NOT NULL,
 UNIQUE KEY uq_mhc_session_observation(session_id,observation_id),
 INDEX idx_mhc_receipts_session(session_id,matched_at),
 CONSTRAINT fk_mhc_receipts_session FOREIGN KEY(session_id) REFERENCES observer_mhc_sessions(id) ON DELETE CASCADE,
 CONSTRAINT fk_mhc_receipts_observation FOREIGN KEY(observation_id) REFERENCES observer_observations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
