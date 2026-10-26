package main

import "testing"

func TestValidateApplicationGrants(t *testing.T) {
	const baseline = "GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON `analyzer`.* TO 'analyzer'@'%'"
	for _, tc := range []struct {
		name   string
		grants []string
		valid  bool
	}{
		{"required", []string{baseline}, true},
		{"global-usage", []string{"GRANT USAGE ON *.* TO 'analyzer'@'%' REQUIRE SSL", baseline}, true},
		{"split-grants", []string{"GRANT SELECT, INSERT, UPDATE, DELETE ON `analyzer`.* TO 'analyzer'@'%'", "GRANT CREATE, ALTER, INDEX, REFERENCES ON `analyzer`.* TO 'analyzer'@'%'"}, true},
		{"no-schema", []string{"GRANT USAGE ON *.* TO 'analyzer'@'%'"}, false},
		{"missing-index", []string{"GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, REFERENCES ON `analyzer`.* TO 'analyzer'@'%'"}, false},
		{"all-privileges", []string{"GRANT ALL PRIVILEGES ON `analyzer`.* TO 'analyzer'@'%'"}, false},
		{"execute", []string{baseline, "GRANT EXECUTE ON `analyzer`.* TO 'analyzer'@'%'"}, false},
		{"trigger", []string{baseline, "GRANT TRIGGER ON `analyzer`.* TO 'analyzer'@'%'"}, false},
		{"file", []string{baseline, "GRANT FILE ON *.* TO 'analyzer'@'%'"}, false},
		{"drop", []string{baseline, "GRANT DROP ON `analyzer`.* TO 'analyzer'@'%'"}, false},
		{"grant-option", []string{baseline + " WITH GRANT OPTION"}, false},
		{"foreign-schema", []string{baseline, "GRANT SELECT ON `other`.* TO 'analyzer'@'%'"}, false},
		{"global-select", []string{baseline, "GRANT SELECT ON *.* TO 'analyzer'@'%'"}, false},
		{"role", []string{baseline, "GRANT 'role'@'%' TO 'analyzer'@'%'"}, false},
		{"table-override", []string{baseline, "GRANT UPDATE ON `analyzer`.`admin_accounts` TO 'analyzer'@'%'"}, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			err := validateApplicationGrants(tc.grants)
			if (err == nil) != tc.valid {
				t.Fatalf("valid=%v expected=%v error=%v", err == nil, tc.valid, err)
			}
		})
	}
}
