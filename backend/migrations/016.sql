ALTER TABLE observer_observations
 ADD COLUMN source_id CHAR(32) NOT NULL DEFAULT '' AFTER observer_id,
 ADD INDEX idx_observer_observations_source(source_id,received_at);
