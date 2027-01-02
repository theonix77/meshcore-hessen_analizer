package main

import (
	"encoding/base64"
	"strings"
	"testing"
)

func validIntegrationInput() serviceConfigInput {
	return serviceConfigInput{
		MQTTEnabled: true, ObserverEnabled: true, BrokerURL: "mqtts://broker.example:8883",
		ClientID: "meshcore-hessen", ObserverID: "observer-hessen-01", TopicFilter: "meshcore/+/packets",
		TLScaPEM: "-----BEGIN CERTIFICATE-----\ntest\n-----END CERTIFICATE-----",
	}
}

func TestIntegrationConfigRejectsUnsafeOrIncompleteActivation(t *testing.T) {
	cases := []serviceConfigInput{
		{MQTTEnabled: true, BrokerURL: "mqtt://broker.example", ClientID: "x", TopicFilter: "#", TLScaPEM: "ca"},
		{MQTTEnabled: true, BrokerURL: "mqtts://user:pass@broker.example", ClientID: "x", TopicFilter: "#", TLScaPEM: "ca"},
		{ObserverEnabled: true, BrokerURL: "mqtts://broker.example", ClientID: "x", TopicFilter: "#", TLScaPEM: "ca"},
	}
	for i, v := range cases {
		if validateServiceConfig(v) == nil {
			t.Fatalf("unsafe case %d accepted", i)
		}
	}
}

func TestIntegrationConfigAcceptsDisabledEmptyAndTLSActivation(t *testing.T) {
	if e := validateServiceConfig(serviceConfigInput{}); e != nil {
		t.Fatal(e)
	}
	if e := validateServiceConfig(validIntegrationInput()); e != nil {
		t.Fatal(e)
	}
}

func TestIntegrationCredentialsUseRandomAuthenticatedEncryption(t *testing.T) {
	key := base64.StdEncoding.EncodeToString([]byte("0123456789abcdef0123456789abcdef"))
	aead, e := configAEAD(key)
	if e != nil {
		t.Fatal(e)
	}
	one, e := sealConfig(aead, "secret")
	if e != nil {
		t.Fatal(e)
	}
	two, e := sealConfig(aead, "secret")
	if e != nil {
		t.Fatal(e)
	}
	if one == two || strings.Contains(one, "secret") || strings.Contains(two, "secret") {
		t.Fatal("credential encryption is deterministic or exposes plaintext")
	}
	if _, e = configAEAD(base64.StdEncoding.EncodeToString([]byte("too short"))); e == nil {
		t.Fatal("short key accepted")
	}
}

func TestExplicitGatewayOnlyMode(t *testing.T) {
 input:=serviceConfigInput{ObserverEnabled:true,ObserverGatewayOnly:true,ObserverID:"gateway",TopicFilter:"meshcore/+/gateway/packets"}
 if err:=validateServiceConfig(input);err!=nil{t.Fatal(err)}
 input.ObserverGatewayOnly=false
 if validateServiceConfig(input)==nil{t.Fatal("missing explicit HTTPS acknowledgement accepted")}
 input.ObserverGatewayOnly=true
 for _,bad:=range []serviceConfigInput{
  {ObserverEnabled:true,ObserverGatewayOnly:true,TopicFilter:"meshcore/+/packets"},
  {ObserverEnabled:true,ObserverGatewayOnly:true,ObserverID:"gateway"},
  {ObserverEnabled:true,ObserverGatewayOnly:true,ObserverID:"gateway",TopicFilter:"meshcore/+/gateway/packets;meshcore/+/gateway/status"},
  {MQTTEnabled:true,ObserverEnabled:true,ObserverGatewayOnly:true,ObserverID:"gateway",TopicFilter:"meshcore/+/gateway/packets"},
 }{if validateServiceConfig(bad)==nil{t.Fatalf("invalid mode accepted: %+v",bad)}}
}
