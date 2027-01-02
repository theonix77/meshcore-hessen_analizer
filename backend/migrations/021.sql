-- Distinguish user-aborted MHC tests from complete negative measurements.
ALTER TABLE observer_mhc_sessions ADD COLUMN stopped_at DATETIME(6) NULL AFTER ends_at;
