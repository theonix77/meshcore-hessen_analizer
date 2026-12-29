package main

// Automatic identity reconciliation uses only the stored verified ADVERT
// pseudonym and the exact full public key configured as an Observer ID.
// It does not interpret routing prefixes, region codes or names as identities.
import (
 "context"
 "crypto/sha256"
 "database/sql"
 "encoding/hex"
 "errors"
 "net/http"
 "sort"
 "strconv"
 "time"
)

func observerIDPublicHash(id string)([]byte,bool){
 if len(id)!=64{return nil,false}
 bytes,e:=hex.DecodeString(id);if e!=nil||len(bytes)!=32{return nil,false}
 sum:=sha256.Sum256(bytes);return sum[:],true
}

func loadSignedObserverLocations(ctx context.Context,db *sql.DB,now time.Time,allow map[string]bool)([]catalogGeoRow,error){
 rows:=[]catalogGeoRow{}
 ids:=make([]string,0,len(allow))
 for id,enabled:=range allow{if enabled{ids=append(ids,id)}}
 sort.Strings(ids)
 earliest:=now.Add(-30*24*time.Hour)
 for _,id:=range ids{
  if len(rows)>=200{break}
  hash,ok:=observerIDPublicHash(id);if !ok{continue}
  var lat,lon sql.NullFloat64;var at time.Time;var signed sql.NullInt64
  // Inspect the newest signed ADVERT even if it omits coordinates.
  // Never silently fall back to an older position after a newer report.
  e:=db.QueryRowContext(ctx,`SELECT advert_lat,advert_lon,advert_timestamp,received_at FROM observer_observations
   WHERE advert_node_hash=? AND advert_verified=TRUE AND received_at>=? AND received_at<=?
   ORDER BY received_at DESC,id DESC LIMIT 1`,hash,earliest,now).Scan(&lat,&lon,&signed,&at)
  if errors.Is(e,sql.ErrNoRows){continue};if e!=nil{return nil,e}
  if !lat.Valid||!lon.Valid||!signed.Valid||signed.Int64<=0||!evidenceFloat(&lat.Float64,-90,90)||!evidenceFloat(&lon.Float64,-180,180){continue}
  signedAt:=time.Unix(signed.Int64,0).UTC()
  if signedAt.Before(earliest)||signedAt.After(now)||signedAt.After(at.Add(5*time.Minute)){continue}
  source:="Signaturgeprüftes ADVERT, eigene Standortangabe; signiert "+signedAt.Format("2006-01-02")
  latitude,longitude:=lat.Float64,lon.Float64
  rows=append(rows,catalogGeoRow{ObserverID:id,Lat:&latitude,Lon:&longitude,Source:source,VerifiedOn:at.UTC().Format("2006-01-02")})
 }
 return rows,nil
}

func(s *server) observerSignedGeo(w http.ResponseWriter,r *http.Request,sess adminSession){
 if sess.role!="admin"||!secureMHCRequest(r){http.Error(w,"Nicht berechtigt",403);return}
 allowed,e:=s.limit(r.Context(),"signed-geo:"+strconv.FormatUint(uint64(sess.id),10),30,true)
 if adminRateLimitRejected(w,e,allowed,"Standortabfragelimit erreicht"){return}
 ctx,cancel:=context.WithTimeout(r.Context(),5*time.Second);defer cancel()
 allow,e:=readEvidenceAllowlist(ctx,s.adminDB());if e!=nil{http.Error(w,"Standortdaten nicht verfügbar",503);return}
 rows,e:=loadSignedObserverLocations(ctx,s.adminDB(),time.Now().UTC(),allow)
 if e!=nil{http.Error(w,"Standortdaten nicht verfügbar",503);return}
 if _,e=s.adminDB().ExecContext(ctx,"INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,?,UTC_TIMESTAMP(6))",sess.id,"observer_signed_geo_read");e!=nil{http.Error(w,"Standortdaten nicht verfügbar",503);return}
 writeJSON(w,map[string]any{"source":"signed_advert_exact_observer_key","rows":rows})
}
