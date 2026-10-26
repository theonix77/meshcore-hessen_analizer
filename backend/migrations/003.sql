CREATE TABLE IF NOT EXISTS security_alert_delivery (
 alert_key VARCHAR(32) NOT NULL PRIMARY KEY,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 status VARCHAR(16) NOT NULL DEFAULT 'pending',
 INDEX idx_security_alert_created(created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
