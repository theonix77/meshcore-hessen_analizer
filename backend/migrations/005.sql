CREATE TABLE IF NOT EXISTS admin_email_changes (
 id CHAR(64) NOT NULL PRIMARY KEY,
 session_hash CHAR(64) NOT NULL,
 admin_id BIGINT UNSIGNED NOT NULL,
 old_email VARCHAR(254) NOT NULL,
 new_email VARCHAR(254) NOT NULL,
 code_mac CHAR(64) NOT NULL,
 attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
 expires_at DATETIME(6) NOT NULL,
 CONSTRAINT fk_admin_email_change_session FOREIGN KEY(session_hash) REFERENCES admin_sessions(token_hash) ON DELETE CASCADE,
 CONSTRAINT fk_admin_email_change_account FOREIGN KEY(admin_id) REFERENCES admin_accounts(id) ON DELETE CASCADE,
 INDEX idx_admin_email_change_expiry(expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
