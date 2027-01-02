package main

import (
	"context"
	"database/sql"
	_ "embed"
	"errors"
	"fmt"
	"net"
	"os"
	"time"

	mysql "github.com/go-sql-driver/mysql"
)

//go:embed migrations/001.sql
var migration string

//go:embed migrations/002.sql
var migration2 string

//go:embed migrations/003.sql
var migration3 string

//go:embed migrations/004.sql
var migration4 string

//go:embed migrations/005.sql
var migration5 string

//go:embed migrations/006.sql
var migration6 string

//go:embed migrations/007.sql
var migration7 string

//go:embed migrations/008.sql
var migration8 string

//go:embed migrations/009.sql
var migration9 string

//go:embed migrations/010.sql
var migration10 string

//go:embed migrations/011.sql
var migration11 string

//go:embed migrations/012.sql
var migration12 string

//go:embed migrations/013.sql
var migration13 string

//go:embed migrations/014.sql
var migration14 string

//go:embed migrations/015.sql
var migration15 string

//go:embed migrations/016.sql
var migration16 string

//go:embed migrations/017.sql
var migration17 string

//go:embed migrations/018.sql
var migration18 string

//go:embed migrations/019.sql
var migration19 string

//go:embed migrations/020.sql
var migration20 string

//go:embed migrations/021.sql
var migration21 string

//go:embed migrations/022.sql
var migration22 string

//go:embed migrations/023.sql
var migration23 string

//go:embed migrations/024.sql
var migration24 string

//go:embed migrations/025.sql
var migration25 string

//go:embed migrations/026.sql
var migration26 string

//go:embed migrations/027.sql
var migration27 string

//go:embed migrations/028.sql
var migration28 string

// Store exposes only backend metadata. Private companion data remains browser-local.
type Store interface {
	Ping(context.Context) error
	Starts(context.Context) (int, error)
}
type MariaDB struct{ db *sql.DB }

func mysqlConfig() (*mysql.Config, error) {
	name, user := os.Getenv("DB_NAME"), os.Getenv("DB_USER")
	if name == "" || user == "" {
		return nil, errors.New("DB_NAME und DB_USER müssen gesetzt sein")
	}
	host := os.Getenv("DB_HOST")
	if host == "" {
		host = "127.0.0.1"
	}
	port := os.Getenv("DB_PORT")
	if port == "" {
		port = "3306"
	}
	mode := os.Getenv("DB_TLS_MODE")
	if mode == "" {
		mode = "required"
	}
	if mode != "required" && mode != "disabled" {
		return nil, errors.New("DB_TLS_MODE muss required oder disabled sein")
	}
	if mode == "disabled" && !unencryptedDatabaseHostAllowed(host) {
		return nil, errors.New("unverschlüsselte DB-Verbindung nur über lokalen Host zugelassen")
	}
	cfg := mysql.NewConfig()
	cfg.User = user
	cfg.Passwd = os.Getenv("DB_PASSWORD")
	cfg.DBName = name
	cfg.Net = "tcp"
	cfg.Addr = net.JoinHostPort(host, port)
	cfg.ParseTime = true
	cfg.Loc = time.UTC
	cfg.Timeout = 5 * time.Second
	cfg.ReadTimeout = 10 * time.Second
	cfg.WriteTimeout = 10 * time.Second
	cfg.TLSConfig = "true"
	if mode == "disabled" {
		if os.Getenv("DB_TLS_CA_FILE") != "" {
			return nil, errors.New("DB_TLS_CA_FILE erfordert DB_TLS_MODE=required")
		}
		cfg.TLSConfig = "false"
	} else if caFile := os.Getenv("DB_TLS_CA_FILE"); caFile != "" {
		verified, err := verifiedMariaDBTLS(host, caFile)
		if err != nil {
			return nil, err
		}
		cfg.TLS = verified
	}
	return cfg, nil
}
func openStore() (*MariaDB, error) {
	cfg, err := mysqlConfig()
	if err != nil {
		return nil, err
	}
	connector, err := mysql.NewConnector(cfg)
	if err != nil {
		return nil, err
	}
	db := sql.OpenDB(connector)
	db.SetMaxOpenConns(8)
	db.SetMaxIdleConns(4)
	db.SetConnMaxLifetime(3 * time.Minute)
	fail := func(e error) (*MariaDB, error) { db.Close(); return nil, e }
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if err = db.PingContext(ctx); err != nil {
		return fail(fmt.Errorf("MariaDB-Verbindung: %w", err))
	}
	if err = migrate(ctx, db); err != nil {
		return fail(err)
	}
	return &MariaDB{db: db}, nil
}

// MySQL DDL implicitly commits. CREATE IF NOT EXISTS is idempotent; the version
// marker is stored only after every DDL statement succeeded.
func migrate(ctx context.Context, db *sql.DB) error {
	if _, err := db.ExecContext(ctx, "CREATE TABLE IF NOT EXISTS schema_version (version INT NOT NULL PRIMARY KEY, installed_at DATETIME(6) NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"); err != nil {
		return err
	}
	var current, installed int
	err := db.QueryRowContext(ctx, "SELECT COALESCE(MAX(version),0),COUNT(*) FROM schema_version").Scan(&current,&installed)
	if err != nil {
		return err
	}
	// A later marker must not hide a missing earlier migration. Stop rather
	// than incorrectly reporting an incomplete or manually damaged schema
	// as up-to-date simply because MAX(version) is high enough.
	if err:=verifySchemaVersionContinuity(current,installed);err!=nil{
		return err
	}
	for _, step := range []struct {
		version int
		sql     string
	}{{1, migration}, {2, migration2}, {3, migration3}, {4, migration4}, {5, migration5}, {6, migration6}, {7, migration7}, {8, migration8}, {9, migration9}, {10, migration10}, {11, migration11}, {12, migration12}, {13, migration13}, {14, migration14}, {15, migration15}, {16, migration16}, {17, migration17}, {18, migration18}, {19, migration19}, {20, migration20}, {21, migration21}, {22, migration22}, {23, migration23}, {24, migration24}, {25, migration25}, {26, migration26}, {27, migration27}, {28, migration28}} {
		if current >= step.version {
			continue
		}
		// MariaDB DDL may commit before schema_version is recorded.
		// Resume only if every expected column and index matches exactly.
		alreadyApplied, verifyErr := observerMigrationAlreadyApplied(ctx, db, step.version)
		if verifyErr != nil {
			return fmt.Errorf("MariaDB-Migration %03d: %w", step.version, verifyErr)
		}
		if !alreadyApplied {
			statements, splitErr:=splitMigrationStatements(step.sql)
			if splitErr!=nil{return fmt.Errorf("MariaDB-Migration %03d: %w",step.version,splitErr)}
			for _,query:=range statements{
				if _,err:=db.ExecContext(ctx,query);err!=nil{
					return fmt.Errorf("MariaDB-Migration %03d: %w",step.version,err)
				}
			}
		}
		// Migration 011 contains a DML backfill AFTER the implicit-commit
		// ALTER TABLE. A crash between the ALTER and UPDATE leaves correct
		// columns but old transport packets marked 'unscoped'. The DDL
		// structural check alone cannot prove that the UPDATE ran.
		// Replay the idempotent UPDATE before writing schema_version.
		if alreadyApplied && step.version==11 {
			if _, err:=db.ExecContext(ctx,observerScopeMigrationBackfill());err!=nil {
				return fmt.Errorf("MariaDB-Migration 011: fehlender Scope-Backfill: %w",err)
			}
		}
		// CREATE TABLE IF NOT EXISTS silently accepts a pre-existing table
		// even when critical fields/FKs are missing. Verify both base MHC
		// tables before recording migration 020 as successfully installed.
		if step.version==20 {
			if err:=validateMHCBaseTables(ctx,db);err!=nil{
				return fmt.Errorf("MariaDB-Migration 020: %w",err)
			}
		}
        if step.version==24 {
            if err:=validateEvidenceCatalogTable(ctx,db);err!=nil{
                return fmt.Errorf("MariaDB-Migration 024: %w",err)
            }
        }
		if step.version==28 {
            if err:=validatePasskeyTables(ctx,db);err!=nil{return fmt.Errorf("MariaDB-Migration 028: %w",err)}
        }
		if _, err := db.ExecContext(ctx, "INSERT INTO schema_version(version,installed_at) VALUES (?,UTC_TIMESTAMP(6))", step.version); err != nil {
			return err
		}
	}
	return validatePasskeyTables(ctx,db)
}
func (s *MariaDB) Ping(ctx context.Context) error { return s.db.PingContext(ctx) }
func (s *MariaDB) Starts(ctx context.Context) (int, error) {
	var n int
	err := s.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM service_events").Scan(&n)
	return n, err
}
func (s *MariaDB) start() error {
	if _, err := s.db.Exec("INSERT INTO service_events(occurred_at,kind) VALUES (UTC_TIMESTAMP(6),?)", "started"); err != nil {
		return err
	}
	// Limit server-side metadata retention; private node content is not stored.
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	for _, stmt := range []string{
		"DELETE FROM admin_sessions WHERE expires_at<UTC_TIMESTAMP(6)",
		"DELETE FROM otp_challenges WHERE expires_at<UTC_TIMESTAMP(6)",
		"DELETE FROM admin_passkey_ceremonies WHERE expires_at<UTC_TIMESTAMP(6)",
		"DELETE FROM admin_stepup_challenges WHERE expires_at<UTC_TIMESTAMP(6)",
		"DELETE FROM admin_stepup_grants WHERE expires_at<UTC_TIMESTAMP(6)",
		"DELETE FROM admin_invitations WHERE expires_at<UTC_TIMESTAMP(6)",
		"DELETE FROM admin_email_changes WHERE expires_at<UTC_TIMESTAMP(6)",
		"DELETE FROM login_limits WHERE reset_at<DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 DAY)",
		"DELETE FROM security_audit WHERE at<DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 90 DAY)",
		"DELETE FROM security_alert_delivery WHERE created_at<DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 7 DAY)",
		"DELETE FROM service_events WHERE occurred_at<DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 180 DAY)",
	} {
		if _, err := s.db.ExecContext(ctx, stmt); err != nil {
			return fmt.Errorf("metadata maintenance: %w", err)
		}
	}
	retention := 30
	if err := s.db.QueryRowContext(ctx, "SELECT observer_retention_days FROM integration_settings WHERE id=1").Scan(&retention); err != nil && !errors.Is(err, sql.ErrNoRows) {
		return fmt.Errorf("metadata maintenance retention: %w", err)
	}
	if retention < 1 || retention > 365 {
		retention = 30
	}
	// The same operator-defined retention applies to opt-in MHC metadata.
 // Receipt rows are ON DELETE CASCADE, so no orphan correlations remain.
 if _, err := s.db.ExecContext(ctx, "DELETE FROM observer_mhc_sessions WHERE ends_at<DATE_SUB(UTC_TIMESTAMP(6),INTERVAL ? DAY)", retention); err != nil {
  return fmt.Errorf("metadata maintenance MHC retention: %w", err)
 }
 if _, err := s.db.ExecContext(ctx, "DELETE FROM observer_observations WHERE received_at<DATE_SUB(UTC_TIMESTAMP(6),INTERVAL ? DAY)", retention); err != nil {
		return fmt.Errorf("metadata maintenance observer retention: %w", err)
	}
	return nil
}
