-- Public WebAuthn credential records only; no authenticator private keys.
CREATE TABLE IF NOT EXISTS admin_passkeys (
 credential_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 admin_id BIGINT UNSIGNED NOT NULL,
 rp_id VARCHAR(253) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 label VARCHAR(80) NOT NULL,
 credential_json JSON NOT NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 last_used_at DATETIME(6) NULL,
 INDEX idx_passkeys_admin(admin_id,rp_id),
 CONSTRAINT fk_passkeys_admin FOREIGN KEY(admin_id) REFERENCES admin_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS admin_passkey_ceremonies (
 token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 admin_id BIGINT UNSIGNED NOT NULL,
 kind VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 session_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 rp_id VARCHAR(253) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 label VARCHAR(80) NOT NULL,
 state_json JSON NOT NULL,
 expires_at DATETIME(6) NOT NULL,
 INDEX idx_passkey_ceremonies_admin(admin_id,kind),
 INDEX idx_passkey_ceremonies_expiry(expires_at),
 CONSTRAINT fk_passkey_ceremonies_admin FOREIGN KEY(admin_id) REFERENCES admin_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
