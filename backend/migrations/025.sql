-- Preserve only a test-receipt's public scope-match state and candidate names.
-- Legacy receipts stay NULL: no historical packet-dependent match was made.
ALTER TABLE observer_mhc_receipts ADD COLUMN scope_evidence JSON NULL;
