ALTER TABLE observer_observations
 ADD COLUMN trace_tag BIGINT UNSIGNED NULL AFTER hop_count,
 ADD COLUMN path_hashes JSON NULL AFTER trace_tag,
 ADD COLUMN advert_node_hash BINARY(32) NULL AFTER path_hashes,
 ADD COLUMN advert_prefix VARBINARY(3) NULL AFTER advert_node_hash,
 ADD COLUMN advert_role SMALLINT UNSIGNED NULL AFTER advert_prefix,
 ADD INDEX idx_observer_observations_trace(trace_tag,received_at),
 ADD INDEX idx_observer_observations_advert(advert_node_hash,received_at);

ALTER TABLE observer_health_checks
 MODIFY COLUMN packet_fingerprint BINARY(32) NULL,
 ADD COLUMN trace_tag BIGINT UNSIGNED NULL AFTER packet_fingerprint,
 ADD INDEX idx_observer_health_checks_trace(trace_tag,starts_at,ends_at);
