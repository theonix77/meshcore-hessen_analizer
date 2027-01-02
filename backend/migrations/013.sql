ALTER TABLE observer_observations
 ADD COLUMN advert_name VARCHAR(96) NULL AFTER advert_verified,
 ADD COLUMN advert_lat DECIMAL(9,6) NULL AFTER advert_name,
 ADD COLUMN advert_lon DECIMAL(9,6) NULL AFTER advert_lat,
 ADD INDEX idx_observer_observations_advert_location(advert_lat,advert_lon,received_at);
