-- A missing receipt is a negative observation only after a complete test window.
-- Crashes, MQTT reloads and manual stops cannot be treated as full measurements.
ALTER TABLE observer_mhc_sessions
 ADD COLUMN completed_at DATETIME(6) NULL AFTER stopped_at,
 ADD COLUMN interrupted_at DATETIME(6) NULL AFTER completed_at;
