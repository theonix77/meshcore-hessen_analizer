ALTER TABLE observer_observations
 ADD COLUMN advert_verified BOOLEAN NULL AFTER advert_role,
 ADD INDEX idx_observer_observations_advert_verified(advert_verified,received_at);
