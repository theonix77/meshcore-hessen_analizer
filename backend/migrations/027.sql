-- Public, decoded forwarding SNRs only; legacy records remain NULL.
ALTER TABLE observer_observations ADD COLUMN trace_forwarded_snrs JSON NULL AFTER path_hashes;
