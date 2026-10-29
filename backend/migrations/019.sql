-- A content match is explicitly selected from an already stored observation.
-- No user-controlled content hash, no raw packet storage, no automatic decrypt.
ALTER TABLE observer_health_checks
 ADD COLUMN packet_content_hash BINARY(32) NULL AFTER packet_fingerprint,
 ADD COLUMN match_mode VARCHAR(12) NOT NULL DEFAULT 'frame' AFTER packet_content_hash;
