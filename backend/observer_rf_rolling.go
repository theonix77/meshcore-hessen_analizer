package main

import (
 "math"
 "time"
)

// Functional reference: CoreScope observer_airtime.go at 660cbbf5 (GPL).
// Independent implementation: retain compact samples only along an uninterrupted,
// plausibility-checked counter chain of the same authorized source/profile.
// This is a reported TX share, never a measured regulatory duty cycle.
const rfRollingWindow = time.Hour
const rfRollingMin = 30*time.Minute
const rfRollingMaxGap = 15*time.Minute
const rfRollingAnchorSpacing = 5*time.Minute
const rfRollingMaxAnchors = 13

func rfAnchor(s rfStatusSample) rfCounterAnchor {
 return rfCounterAnchor{At:s.At.UnixMilli(),Uptime:*s.Uptime,TX:*s.TX}
}
func nextRFCounterAnchors(old,next rfStatusRecord) []rfCounterAnchor {
 // Missing counters, reset, change of profile, or unobserved gap breaks continuity.
 if statusView(next).TXPercent==nil||next.Latest.At.Sub(old.Latest.At)>rfRollingMaxGap{return nil}
 cutoff:=next.Latest.At.Add(-rfRollingWindow).UnixMilli()
 previous:=rfAnchor(old.Latest)
 points:=make([]rfCounterAnchor,0,rfRollingMaxAnchors)
 for _,p:=range old.Rolling{
  if p.At>=cutoff&&p.At<previous.At{points=append(points,p)}
 }
 if len(points)==0||previous.At-points[len(points)-1].At>=rfRollingAnchorSpacing.Milliseconds(){
  points=append(points,previous)
 }
 if len(points)>rfRollingMaxAnchors{points=points[len(points)-rfRollingMaxAnchors:]}
 return points
}

func rollingRFStatusView(record rfStatusRecord, now time.Time) rfStatusView {
 view:=statusView(record)
 last:=record.Latest
 if view.TXPercent==nil||last.At.After(now)||now.Sub(last.At)>rfRollingMaxGap||last.Uptime==nil||last.TX==nil{return view}
 cutoff:=now.Add(-rfRollingWindow).UnixMilli()
 // Unlike a fixed-hour extrapolation, use the actual observed span.
 for _,p:=range record.Rolling {
  start:=time.UnixMilli(p.At).UTC()
  span:=last.At.Sub(start)
  if p.At<cutoff||span<rfRollingMin||span>rfRollingWindow||p.Uptime>=*last.Uptime||p.TX>*last.TX||p.TX>p.Uptime{continue}
  elapsed,tx:=*last.Uptime-p.Uptime,*last.TX-p.TX
  wall:=span.Seconds()
  if tx>elapsed||math.Abs(float64(elapsed)-wall)>math.Max(5,wall*.05){continue}
  pct:=float64(tx)*100/float64(elapsed)
  view.RollingStart=&start;view.RollingSeconds=&elapsed;view.RollingTXSeconds=&tx;view.RollingTXPercent=&pct
  break
 }
 return view
}
