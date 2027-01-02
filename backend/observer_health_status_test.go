package main

import (
 "testing"
 "time"
)

func TestHealthCheckOnlyTargetObserversDetermineResult(t *testing.T) {
 now:=time.Now().UTC()
 seen:=map[string]bool{"unselected":true}
 if got:=healthTargetStatus([]string{"selected"},seen,now.Add(time.Minute),now);got!="nicht bestimmbar" {
  t.Fatalf("foreign observer incorrectly completes pending target check: %s",got)
 }
 if got:=healthTargetStatus([]string{"selected"},seen,now.Add(-time.Minute),now);got!="nicht beobachtet" {
  t.Fatalf("foreign observer incorrectly completes missing target check: %s",got)
 }
 seen["selected"]=true
 if got:=healthTargetStatus([]string{"selected"},seen,now.Add(-time.Minute),now);got!="beobachtet"{
  t.Fatalf("target observer receipt not counted: %s",got)
 }
 if got:=healthTargetStatus(nil,map[string]bool{"unselected":true},now.Add(-time.Minute),now);got!="beobachtet"{
  t.Fatalf("observation-only check unexpectedly hidden: %s",got)
 }
}
