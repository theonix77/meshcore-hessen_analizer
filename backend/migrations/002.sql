CREATE TABLE IF NOT EXISTS admin_stepup_challenges (
 id CHAR(64) NOT NULL PRIMARY KEY,
 session_hash CHAR(64) NOT NULL,
 code_mac CHAR(64) NOT NULL,
 attempts INT NOT NULL DEFAULT 0,
 expires_at DATETIME(6) NOT NULL,
 CONSTRAINT fk_stepup_challenge_session FOREIGN KEY (session_hash) REFERENCES admin_sessions(token_hash) ON DELETE CASCADE,
 INDEX idx_stepup_challenge_expiry(expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS admin_stepup_grants (
 session_hash CHAR(64) NOT NULL PRIMARY KEY,
 expires_at DATETIME(6) NOT NULL,
 CONSTRAINT fk_stepup_grant_session FOREIGN KEY (session_hash) REFERENCES admin_sessions(token_hash) ON DELETE CASCADE,
 INDEX idx_stepup_grant_expiry(expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
