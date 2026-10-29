ALTER TABLE integration_settings
 ADD COLUMN observer_retention_days SMALLINT UNSIGNED NOT NULL DEFAULT 30 AFTER topic_filter;
