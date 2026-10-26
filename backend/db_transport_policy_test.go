package main

import "testing"

func TestUnencryptedDatabaseHostAllowed(t *testing.T) {
	cases := []struct {
		host  string
		allow bool
	}{
		{"localhost", true}, {"127.0.0.1", true}, {"127.0.0.2", true},
		{"::1", true}, {"[::1]", false},
		{"mariadb", false}, {"database.internal", false},
		{"192.168.1.3", false}, {"10.0.0.2", false},
		{"8.8.8.8", false}, {"0.0.0.0", false}, {"", false},
		{"localhost.example.com", false}, {"127.0.0.1.attacker.invalid", false},
	}
	for _, tc := range cases {
		t.Run(tc.host, func(t *testing.T) {
			if got := unencryptedDatabaseHostAllowed(tc.host); got != tc.allow {
				t.Errorf("unencryptedDatabaseHostAllowed(%q)=%v, want %v", tc.host, got, tc.allow)
			}
		})
	}
}
