package main

import (
 "context"
 "database/sql"
 "strconv"
 "strings"
 "time"
)

// Read at most one actual historical location receipt per unique, fully
// matched identity. No coordinates for ambiguous or incomplete resolutions.
func attachHistoricalPathLocations(ctx context.Context,db *sql.DB,anchor time.Time,resolutions []pathHashResolution) error {
 ids:=map[string]bool{}
 var args []any
 var placeholders []string
 for _,row:=range resolutions {
  if row.State=="unique"&&len(row.Matches)==1&&row.Matches[0].PrefixEvidence=="full_prefix_match" {
   id:=row.Matches[0].ID
   if !ids[id] {ids[id]=true;args=append(args,id);placeholders=append(placeholders,"UNHEX(?)")}
  }
 }
 if len(args)==0{return nil}
 args=append(args,anchor,anchor)
 rows,err:=db.QueryContext(ctx,`SELECT node_id,receipt_id,received_at,advert_lat,advert_lon,advert_role,prefix FROM (
  SELECT LOWER(HEX(advert_node_hash)) AS node_id,id AS receipt_id,received_at,advert_lat,advert_lon,advert_role,LOWER(HEX(advert_prefix)) AS prefix,
    ROW_NUMBER() OVER(PARTITION BY advert_node_hash ORDER BY received_at DESC,id DESC) AS position_rank
  FROM observer_observations WHERE advert_node_hash IN (`+strings.Join(placeholders,",")+`)
    AND advert_verified=TRUE AND advert_lat BETWEEN -90 AND 90 AND advert_lon BETWEEN -180 AND 180
    AND advert_prefix IS NOT NULL AND received_at BETWEEN DATE_SUB(?,INTERVAL 30 DAY) AND ?
 ) AS located WHERE position_rank=1`,args...)
 if err!=nil{return err};defer rows.Close()
 locations:=map[string]*pathLocationEvidence{}
 for rows.Next(){
  var nodeID string;var receiptID uint64;var at time.Time;var role sql.NullInt64;var loc pathLocationEvidence
  if err=rows.Scan(&nodeID,&receiptID,&at,&loc.Latitude,&loc.Longitude,&role,&loc.Prefix);err!=nil{return err}
  loc.ReceiptID=strconv.FormatUint(receiptID,10);loc.ReceivedAt=at.UTC().Format(time.RFC3339Nano);loc.Role=sqlByteOrNil(role)
  locations[nodeID]=&loc
 }
 if err=rows.Err();err!=nil{return err}
 for i:=range resolutions{
  row:=&resolutions[i]
  if row.State=="unique"&&len(row.Matches)==1&&row.Matches[0].PrefixEvidence=="full_prefix_match"{
   row.Matches[0].Location=locations[row.Matches[0].ID]
  }
 }
 return nil
}
