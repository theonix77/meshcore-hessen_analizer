-- Beacon-compatible clock drift evidence from Ed25519-verified public ADVERTs.
-- The timestamp is device-reported; drift is relative to server receipt time and
-- is not an online, location or delivery proof.
ALTER TABLE observer_observations
 ADD COLUMN advert_timestamp BIGINT UNSIGNED NULL AFTER advert_lon,
 ADD COLUMN advert_clock_drift_seconds BIGINT NULL AFTER advert_timestamp;
