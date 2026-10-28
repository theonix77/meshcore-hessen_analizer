CREATE TABLE IF NOT EXISTS observer_observations (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 observer_id VARCHAR(128) NOT NULL,
 region_code VARCHAR(32) NOT NULL DEFAULT '',
 topic VARCHAR(512) NOT NULL,
 received_at DATETIME(6) NOT NULL,
 reported_at DATETIME(6) NULL,
 packet_fingerprint BINARY(32) NOT NULL,
 packet_type SMALLINT UNSIGNED NULL,
 route_type SMALLINT UNSIGNED NULL,
 rssi DECIMAL(7,2) NULL,
 snr DECIMAL(7,2) NULL,
 raw_bytes INT UNSIGNED NOT NULL DEFAULT 0,
 INDEX idx_observer_observations_received(received_at),
 INDEX idx_observer_observations_observer(observer_id,received_at),
 INDEX idx_observer_observations_fingerprint(packet_fingerprint,received_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
