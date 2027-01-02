-- New records only. Historical raw packets are deliberately not retained, so
-- old rows cannot be backfilled with a path-independent payload hash.
-- BINARY(32) is nullable for unknown/future on-wire packet versions.
ALTER TABLE observer_observations
 ADD COLUMN packet_content_hash BINARY(32) NULL AFTER packet_fingerprint,
 ADD INDEX idx_observer_observations_content_time(packet_content_hash,received_at);
