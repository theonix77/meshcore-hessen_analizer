package servicepolicy

import (
	"strings"
	"testing"
)

func TestBrokerEndpointRequiresTLSAndCanonicalizesHostPort(t *testing.T) {
	tests := []struct {
		input, expected string
	}{
		{"mqtts://broker.example.org:8883", "mqtts://broker.example.org:8883"},
		{"mqtts://BROKER.Example.org", "mqtts://broker.example.org:8883"},
		{"mqtts://localhost:8884", "mqtts://localhost:8884"},
		{"mqtts://192.168.1.1", "mqtts://192.168.1.1:8883"},
		{"mqtts://[2001:db8::1]:8883", "mqtts://[2001:db8::1]:8883"},
	}
	for _, tc := range tests {
		t.Run(tc.input, func(t *testing.T) {
			got, err := BrokerEndpoint(tc.input)
			if err != nil || got != tc.expected {
				t.Fatalf("BrokerEndpoint(%q) = %q, %v; want %q", tc.input, got, err, tc.expected)
			}
		})
	}
}

func TestBrokerEndpointRejectsNonTLSUserInfoAndURLComponents(t *testing.T) {
	bad := []string{
		"", "mqtt://broker.example.org:1883",
		"http://broker.example.org", "ws://broker.example.org",
		"mqtts://user:SECRET@broker.example.org:8883",
		"mqtts://broker.example.org:8883/extra",
		"mqtts://broker.example.org:8883/",
		"mqtts://broker.example.org:8883?password=SECRET",
		"mqtts://broker.example.org:8883#fragment",
		"mqtts://broker.example.org:8883#",
		"mqtts://broker.example.org:0",
		"mqtts://broker.example.org:65536",
		"mqtts://broker.example.org:",
		"mqtts://bad_host",
		"mqtts://-broken.example.org",
		"mqtts://broken-.example.org",
		"mqtts://broken..example.org",
		"mqtts://broker.example.org.",
		"mqtts://[fe80::1%25eth0]:8883",
		"mqtts://broker.example.org\n",
		" mqtts://broker.example.org",
		"mqtts://bücher.example.org",
	}
	for _, input := range bad {
		t.Run(strings.ReplaceAll(input, "\n", "(newline)"), func(t *testing.T) {
			got, err := BrokerEndpoint(input)
			if err == nil {
				t.Fatalf("insecure or malformed broker %q accepted: %q", input, got)
			}
			if strings.Contains(strings.ToLower(err.Error()), "secret") {
				t.Fatalf("credentials leaked into an error: %s", err)
			}
		})
	}
}

func TestObserverIdentityDoesNotAcceptControlCharactersOrMQTTWildcards(t *testing.T) {
	for _, id := range []string{"DE-HE-GI_01", "hessen.observer-01", "X"} {
		if err := ObserverID(id); err != nil { t.Fatalf("%q: %v", id, err) }
	}
	for _, id := range []string{
		"", "-starts-hyphen", "name/child", "name+#", "a b", "a\n",
		strings.Repeat("a", 65),
	} {
		if err := ObserverID(id); err == nil { t.Errorf("invalid identity %q accepted", id) }
	}
}

func TestCertificatePathMustBeAbsoluteAndTraversalFree(t *testing.T) {
	for _, path := range []string{"", "/etc/meshcore-analyzer/mqtt-ca.pem", `C:\ProgramData\meshcore\ca.pem`} {
		if err := CertificatePath(path); err != nil { t.Errorf("%q: %v", path, err) }
	}
	for _, path := range []string{
		"ca.pem", "../ca.pem", "/etc/../secrets", "/etc/./ca.pem",
		`C:\etc\..\other\ca.pem`, "/etc/ca.pem\n", strings.Repeat("a", 1025),
	} {
		if err := CertificatePath(path); err == nil { t.Errorf("unsafe CA path %q accepted", path) }
	}
}

func TestCredentialsRequireMatchingOptionalPairWithoutSecretReflection(t *testing.T) {
	if err := Credentials("", ""); err != nil { t.Fatal(err) }
	if err := Credentials("meshcore", "long-password@123"); err != nil { t.Fatal(err) }
	for _, pair := range [][2]string{
		{"user", ""}, {"", "password"}, {"user", "pw\nSECRET"},
		{strings.Repeat("u", 129), "pw"}, {"user", strings.Repeat("p", 2049)},
	} {
		err := Credentials(pair[0], pair[1])
		if err == nil { t.Errorf("invalid credential pair accepted") }
		if err != nil && strings.Contains(err.Error(), "SECRET") { t.Fatal("secret reflected in error") }
	}
}

func TestActivationRequiresExplicitMQTTAndObserverPrerequisites(t *testing.T) {
	if err := Activation(false, false, "", ""); err != nil { t.Fatal(err) }
	if err := Activation(false, false, "mqtts://broker.example.org:8883", "hessen-01"); err != nil { t.Fatal(err) }
	if err := Activation(true, false, "mqtts://broker.example.org:8883", ""); err != nil { t.Fatal(err) }
	if err := Activation(true, true, "mqtts://broker.example.org:8883", "hessen-01"); err != nil { t.Fatal(err) }
	for _, x := range []struct{ mqtt, observer bool; broker, id string }{
		{false, true, "mqtts://broker.example.org", "hessen-01"},
		{true, false, "", ""},
		{true, true, "mqtts://broker.example.org", ""},
		{false, false, "mqtt://insecure.example.org", ""},
		{false, false, "", "observer/#"},
	} {
		if err := Activation(x.mqtt, x.observer, x.broker, x.id); err == nil {
			t.Errorf("incomplete or unsafe state accepted: %+v", x)
		}
	}
}
