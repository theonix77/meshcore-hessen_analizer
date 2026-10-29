ALTER TABLE observer_observations
 ADD COLUMN packet_version SMALLINT UNSIGNED NULL AFTER packet_fingerprint,
 ADD COLUMN hash_size SMALLINT UNSIGNED NULL AFTER route_type,
 ADD COLUMN hop_count SMALLINT UNSIGNED NULL AFTER hash_size,
 ADD INDEX idx_observer_observations_filters(received_at,observer_id,region_code,packet_type,route_type);
