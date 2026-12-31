package main

import (
 "testing"
 "time"
)

func TestRFRollingReportedAirtime(t *testing.T){
 start:=time.Date(2026,1,1,12,0,0,0,time.UTC)
 allow:=map[string]bool{"HE-A":true}
 sample:=func(minute int,uptime,tx uint64)rfStatusSample{
  return rfStatusSample{ObserverID:"HE-A",Region:"HE",Broker:"one",At:start.Add(time.Duration(minute)*time.Minute),Profile:rfStatusProfile{869.618,62.5,8,8},Uptime:&uptime,TX:&tx}
 }
 var rows []rfStatusRecord
 for i:=0;i<=65;i+=5{
  s:=sample(i,1000+uint64(i*60),50+uint64(i*6))
  rows=updateRFStatus(rows,s,s.At,allow)
  v:=rollingRFStatusView(rows[0],s.At)
  if i<30&&v.RollingTXPercent!=nil{t.Fatal("insufficient window",i)}
  if i>=30&&(v.RollingTXPercent==nil||*v.RollingTXPercent!=10||*v.RollingSeconds>3600){t.Fatalf("window at %d: %#v",i,v)}
  if len(rows[0].Rolling)>rfRollingMaxAnchors{t.Fatal("unbounded anchors")}
 }
 latest:=rows[0].Latest
 if rollingRFStatusView(rows[0],latest.At.Add(16*time.Minute)).RollingTXPercent!=nil{t.Fatal("stale window")}
 changed:=sample(70,5200,470);changed.Profile.SF=9
 rows=updateRFStatus(rows,changed,changed.At,allow)
 if len(rows[0].Rolling)!=0||rollingRFStatusView(rows[0],changed.At).RollingTXPercent!=nil{t.Fatal("profile break")}
 reset:=sample(75,10,1);reset.Profile=changed.Profile
 rows=updateRFStatus(rows,reset,reset.At,allow)
 if len(rows[0].Rolling)!=0{t.Fatal("reboot break")}
 gap:=sample(95,1210,121);gap.Profile=changed.Profile
 rows=updateRFStatus(rows,gap,gap.At,allow)
 if len(rows[0].Rolling)!=0{t.Fatal("unobserved gap")}
 miss:=sample(100,1510,151);miss.Profile=changed.Profile;miss.TX=nil
 rows=updateRFStatus(rows,miss,miss.At,allow)
 if len(rows[0].Rolling)!=0{t.Fatal("missing counters")}
}

func TestRFRollingDoesNotMergeSources(t *testing.T){
 at:=time.Now().UTC()
 u,tx:=uint64(1000),uint64(100)
 a:=rfStatusSample{ObserverID:"A",Region:"HE",Broker:"one",At:at,Profile:rfStatusProfile{869.618,62.5,8,8},Uptime:&u,TX:&tx}
 b:=a;b.Broker="two";b.At=at.Add(time.Minute)
 rows:=updateRFStatus(nil,a,at,map[string]bool{"A":true})
 rows=updateRFStatus(rows,b,b.At,map[string]bool{"A":true})
 if len(rows)!=2||len(rows[0].Rolling)!=0||len(rows[1].Rolling)!=0{t.Fatal("sources mixed")}
}
