ALTER TABLE observer_observations
 ADD COLUMN transport_code1 VARBINARY(2) NULL AFTER route_type,
 ADD COLUMN transport_code2 VARBINARY(2) NULL AFTER transport_code1,
 ADD COLUMN scope_state VARCHAR(16) NOT NULL DEFAULT 'unscoped' AFTER transport_code2,
 ADD INDEX idx_observer_observations_scope(scope_state,received_at),
 ADD INDEX idx_observer_observations_transport_code(transport_code1,received_at);

UPDATE observer_observations SET scope_state='unresolved' WHERE route_type IN (0,3);
