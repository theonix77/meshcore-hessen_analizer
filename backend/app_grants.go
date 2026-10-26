package main

import (
	"errors"
	"strings"
)

// validateApplicationGrants ensures SHOW GRANTS describes exactly the
// application schema's required DML/migration rights, without any extra power.
// A passing result does not replace an actual MariaDB CRUD/migration test.
func validateApplicationGrants(grants []string) error {
	required := map[string]bool{
		"SELECT": false, "INSERT": false, "UPDATE": false, "DELETE": false,
		"CREATE": false, "ALTER": false, "INDEX": false, "REFERENCES": false,
	}
	const scope = " ON `analyzer`.* TO "
	for _, raw := range grants {
		g := strings.ToUpper(strings.TrimSpace(raw))
		if strings.Contains(g, "WITH GRANT OPTION") || strings.Contains(g, "WITH ADMIN OPTION") {
			return errors.New("MariaDB application account has grant/admin options")
		}
		if strings.HasPrefix(g, "GRANT USAGE ON *.* TO ") {
			continue
		}
		if !strings.HasPrefix(g, "GRANT ") {
			return errors.New("unexpected MariaDB grant format")
		}
		idx := strings.Index(raw, scope)
		if idx <= len("GRANT ") || !strings.EqualFold(raw[:len("GRANT ")], "GRANT ") {
			return errors.New("MariaDB grant is not limited to analyzer schema")
		}
		for _, privilege := range strings.Split(raw[len("GRANT "):idx], ",") {
			name := strings.Join(strings.Fields(strings.ToUpper(privilege)), " ")
			if _, allowed := required[name]; !allowed {
				return errors.New("MariaDB application account has unexpected privilege")
			}
			required[name] = true
		}
	}
	for _, present := range required {
		if !present {
			return errors.New("MariaDB application account lacks a required privilege")
		}
	}
	return nil
}
