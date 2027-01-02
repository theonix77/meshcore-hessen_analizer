package main

import (
    "encoding/json"
    "testing"
)

func TestHealthCheckAnchorAcceptsExactUint64DecimalString(t *testing.T) {
    for _, tc := range []struct{
        raw string
        expected uint64
    }{
        {`{"packet_anchor_id_text":"9007199254740993"}`,9007199254740993},
        {`{"packet_anchor_id_text":"18446744073709551615"}`,18446744073709551615},
        {`{"packet_anchor_id":42}`,42},
        {`{"packet_anchor_id":0,"packet_anchor_id_text":"42"}`,42},
        {`{}`,0},
    }{
        var input healthCheckInput
        if err:=json.Unmarshal([]byte(tc.raw),&input);err!=nil {
            t.Fatalf("decode %s: %v",tc.raw,err)
        }
        if err:=resolveHealthCheckAnchor(&input);err!=nil {
            t.Fatalf("valid anchor %s: %v",tc.raw,err)
        }
        if input.PacketAnchorID!=tc.expected {
            t.Fatalf("%s: received %d, expected %d",tc.raw,input.PacketAnchorID,tc.expected)
        }
    }
}

func TestHealthCheckAnchorRejectsInvalidOrConflictingIDs(t *testing.T) {
    for _,raw:=range []string{
        `{"packet_anchor_id_text":"0"}`,
        `{"packet_anchor_id_text":"01"}`,
        `{"packet_anchor_id_text":"-1"}`,
        `{"packet_anchor_id_text":"1.5"}`,
        `{"packet_anchor_id_text":"18446744073709551616"}`,
        `{"packet_anchor_id_text":"123x"}`,
        `{"packet_anchor_id":42,"packet_anchor_id_text":"43"}`,
    }{
        var input healthCheckInput
        if err:=json.Unmarshal([]byte(raw),&input);err!=nil {
            t.Fatalf("failed to construct negative test %s: %v",raw,err)
        }
        if err:=resolveHealthCheckAnchor(&input);err==nil {
            t.Fatalf("invalid anchor accepted: %s",raw)
        }
    }
}
