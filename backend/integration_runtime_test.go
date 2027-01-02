package main

import (
	"bufio"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
 "crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base64"
	"encoding/binary"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"math/big"
	"net"
	"testing"
	"sync"
 "strings"
	"time"
)

func mqttTestCertificate(t *testing.T) (string, tls.Certificate) {
	t.Helper()
	now := time.Now()
	caKey, e := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if e != nil {
		t.Fatal(e)
	}
	caTpl := &x509.Certificate{SerialNumber: big.NewInt(91), Subject: pkix.Name{CommonName: "MQTT test CA"}, NotBefore: now.Add(-time.Hour), NotAfter: now.Add(time.Hour), IsCA: true, BasicConstraintsValid: true, KeyUsage: x509.KeyUsageCertSign}
	caDER, e := x509.CreateCertificate(rand.Reader, caTpl, caTpl, &caKey.PublicKey, caKey)
	if e != nil {
		t.Fatal(e)
	}
	caCert, e := x509.ParseCertificate(caDER)
	if e != nil {
		t.Fatal(e)
	}
	key, e := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if e != nil {
		t.Fatal(e)
	}
	tpl := &x509.Certificate{SerialNumber: big.NewInt(92), Subject: pkix.Name{CommonName: "127.0.0.1"}, NotBefore: now.Add(-time.Hour), NotAfter: now.Add(time.Hour), IPAddresses: []net.IP{net.ParseIP("127.0.0.1")}, KeyUsage: x509.KeyUsageDigitalSignature, ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}}
	der, e := x509.CreateCertificate(rand.Reader, tpl, caCert, &key.PublicKey, caKey)
	if e != nil {
		t.Fatal(e)
	}
	keyDER, e := x509.MarshalPKCS8PrivateKey(key)
	if e != nil {
		t.Fatal(e)
	}
	cert, e := tls.X509KeyPair(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: keyDER}))
	if e != nil {
		t.Fatal(e)
	}
	return string(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: caDER})), cert
}

func readMQTTPacket(r *bufio.Reader) (byte, []byte, error) {
	first, e := r.ReadByte()
	if e != nil {
		return 0, nil, e
	}
	mult, total := 1, 0
	for i := 0; i < 4; i++ {
		b, e := r.ReadByte()
		if e != nil {
			return 0, nil, e
		}
		total += int(b&127) * mult
		if b&128 == 0 {
			body := make([]byte, total)
			_, e = io.ReadFull(r, body)
			return first, body, e
		}
		mult *= 128
	}
	return 0, nil, io.ErrUnexpectedEOF
}
func mqttPublish(topic string, payload []byte) []byte {
	body := make([]byte, 2+len(topic)+len(payload))
	binary.BigEndian.PutUint16(body, uint16(len(topic)))
	copy(body[2:], topic)
	copy(body[2+len(topic):], payload)
	return append([]byte{0x30, byte(len(body))}, body...)
}

func TestIntegrationRuntimeConnectsSubscribesAndReceivesOverTLS(t *testing.T) {
	db, _ := fixture(t)
	if _, e := db.db.Exec("DELETE FROM observer_observations WHERE observer_id='observer-test'"); e != nil {
		t.Fatal(e)
	}
	caPEM, cert := mqttTestCertificate(t)
	listener, e := tls.Listen("tcp", "127.0.0.1:0", &tls.Config{Certificates: []tls.Certificate{cert}, MinVersion: tls.VersionTLS12})
	if e != nil {
		t.Fatal(e)
	}
	defer listener.Close()
	brokerDone := make(chan error, 1)
	releaseBroker := make(chan struct{})
	go func() {
		conn, e := listener.Accept()
		if e != nil {
			brokerDone <- e
			return
		}
		defer conn.Close()
		_ = conn.SetDeadline(time.Now().Add(10 * time.Second))
		r := bufio.NewReader(conn)
		kind, _, e := readMQTTPacket(r)
		if e != nil || kind != 0x10 {
			brokerDone <- io.ErrUnexpectedEOF
			return
		}
		if _, e = conn.Write([]byte{0x20, 0x02, 0x00, 0x00}); e != nil {
			brokerDone <- e
			return
		}
		kind, body, e := readMQTTPacket(r)
		if e != nil || kind != 0x82 || len(body) < 2 {
			brokerDone <- io.ErrUnexpectedEOF
			return
		}
		if _, e = conn.Write([]byte{0x90, 0x03, body[0], body[1], 0x01}); e != nil {
			brokerDone <- e
			return
		}
		_, e = conn.Write(mqttPublish("meshcore/test/packets", []byte(`{"raw":"0200aa","RSSI":-108,"SNR":"4.5"}`)))
		if e == nil {
			<-releaseBroker
		}
		brokerDone <- e
	}()
	key := base64.StdEncoding.EncodeToString([]byte("0123456789abcdef0123456789abcdef"))
	t.Setenv("ANALYZER_CONFIG_KEY", key)
	_, e = db.db.Exec(`INSERT INTO integration_settings(id,mqtt_enabled,observer_enabled,broker_url,client_id,observer_id,topic_filter,tls_ca_pem,username_cipher,password_cipher,updated_at) VALUES(1,TRUE,TRUE,?,?,?,?,?,'','',UTC_TIMESTAMP(6)) ON DUPLICATE KEY UPDATE mqtt_enabled=TRUE,observer_enabled=TRUE,broker_url=VALUES(broker_url),client_id=VALUES(client_id),observer_id=VALUES(observer_id),topic_filter=VALUES(topic_filter),tls_ca_pem=VALUES(tls_ca_pem),username_cipher='',password_cipher=''`, "mqtts://"+listener.Addr().String(), "runtime-test", "observer-test", "meshcore/+/packets", caPEM)
	if e != nil {
		t.Fatal(e)
	}
	manager := newIntegrationManager(db.db)
	defer manager.stop()
	ctx, cancel := context.WithTimeout(context.Background(), 12*time.Second)
	defer cancel()
	if e = manager.reload(ctx); e != nil {
		t.Fatal(e)
	}
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		status := manager.snapshot()
		if status.Connected && manager.allObserverSubscriptionsReady() && status.Received == 1 {
			var stored int
			if e = db.db.QueryRow("SELECT COUNT(*) FROM observer_observations WHERE observer_id='observer-test' AND raw_bytes=3").Scan(&stored); e != nil || stored != 1 {
				t.Fatalf("Observer-Empfang nicht datensparsam gespeichert: count=%d err=%v", stored, e)
			}
			close(releaseBroker)
			if e = <-brokerDone; e != nil {
				t.Fatal(e)
			}
			return
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatalf("MQTT-Nachricht nicht verarbeitet: %+v", manager.snapshot())
}

func TestIntegrationManagerConcurrentDisabledReloadAndStop(t *testing.T) {
	db, _ := fixture(t)
	_, err := db.db.Exec("UPDATE integration_settings SET mqtt_enabled=FALSE,observer_enabled=FALSE WHERE id=1")
	if err != nil { t.Fatal(err) }
	manager := newIntegrationManager(db.db)
	var wg sync.WaitGroup
	errs := make(chan error, 12)
	for i:=0;i<12;i++ {
		wg.Add(1)
		go func(){
			defer wg.Done()
			if err:=manager.reload(context.Background());err!=nil{errs<-err}
		}()
	}
	wg.Wait()
	close(errs)
	for err := range errs { t.Fatalf("concurrent reload: %v",err) }
	manager.stop()
	if state:=manager.snapshot();state.Connected || state.State!="deaktiviert" {
		t.Fatalf("disabled MQTT unexpectedly active: %+v",state)
	}
}


func TestMQTTSubscriptionReadinessIsAllOrNothing(t *testing.T) {
 for _, sample := range []struct {
  name string
  flags []bool
  ready bool
 } {
  {"none", nil, false},
  {"only_one", []bool{true}, true},
  {"two_confirmed", []bool{true, true}, true},
  {"one_missing", []bool{true, false}, false},
  {"four_with_one_missing", []bool{true, true, false, true}, false},
 } {
  t.Run(sample.name, func(t *testing.T) {
   if actual := allSubscriptionFlagsReady(sample.flags); actual != sample.ready {
    t.Fatalf("subscription flags %v: ready %v, want %v", sample.flags, actual, sample.ready)
   }
  })
 }
 // Even all-true flags are insufficient if the corresponding live clients
 // are not attached and connected; no synthetic MQTT completion evidence.
 manager := newIntegrationManager(nil)
 manager.mu.Lock()
 manager.generation = 9
 manager.subscriptionReady = []bool{true, true}
 manager.mu.Unlock()
 if manager.allObserverSubscriptionsReady() {
  t.Fatal("missing live brokers accepted as confirmed MHC receivers")
 }
 manager.setSubscriptionReady(9, 1, false)
 if manager.allObserverSubscriptionsReady() {
  t.Fatal("partially subscribed brokers accepted as complete")
 }
 manager.setSubscriptionReady(8, 1, true) // old generation must be ignored
 manager.mu.Lock()
 staleChanged := manager.subscriptionReady[1]
 manager.mu.Unlock()
 if staleChanged { t.Fatal("stale MQTT connection changed current subscription state") }
 manager.setSubscriptionReady(9, 1, true)
 if manager.allObserverSubscriptionsReady() {
  t.Fatal("confirmed flags without broker clients accepted as live")
 }
}

func TestMHCInterruptedOnTransientStorageFailure(t *testing.T) {
 tests := []struct {
  label string
  err error
  interrupt bool
 } {
  {"success", nil, false},
  {"poison_json", errors.New("ungültiges MQTT-JSON"), false},
  {"database_unavailable", errors.New("SQL connection reset"), true},
  {"deadline", context.DeadlineExceeded, true},
 }
 for _, sample := range tests {
  t.Run(sample.label, func(t *testing.T) {
   if got := shouldInterruptMHCOnIngestError(sample.err); got != sample.interrupt {
    t.Fatalf("interruption decision %v, want %v", got, sample.interrupt)
   }
  })
 }
}

func TestMHCRequiresSUBACKFromEveryBroker(t *testing.T) {
 db, _ := fixture(t)
 caPEM, cert := mqttTestCertificate(t)
 allowLowQoS := make(chan struct{})
 var releaseLowQoS sync.Once
 defer releaseLowQoS.Do(func(){close(allowLowQoS)})
 type localBroker struct {
  address string
  shutdown func()
 }
 startBroker := func(granted byte) localBroker {
  t.Helper()
  listener, err := tls.Listen("tcp", "127.0.0.1:0",
   &tls.Config{Certificates: []tls.Certificate{cert}, MinVersion: tls.VersionTLS12})
  if err != nil { t.Fatal(err) }
  done := make(chan struct{})
  go func() {
   conn, err := listener.Accept()
   if err != nil { return }
   defer conn.Close()
   _ = conn.SetDeadline(time.Now().Add(8*time.Second))
   reader := bufio.NewReader(conn)
   kind, _, err := readMQTTPacket(reader)
   if err != nil || kind != 0x10 { return }
   if _, err = conn.Write([]byte{0x20, 0x02, 0x00, 0x00}); err != nil { return }
   kind, body, err := readMQTTPacket(reader)
   if err != nil || kind != 0x82 || len(body) < 2 { return }
   if granted == 0x00 { <-allowLowQoS } // wait until the first broker is confirmed
   _, _ = conn.Write([]byte{0x90, 0x03, body[0], body[1], granted})
   <-done
  }()
  return localBroker{
   address: "mqtts://" + listener.Addr().String(),
   shutdown: func() { close(done); _ = listener.Close() },
  }
 }
 good := startBroker(0x01)
 lowQoS := startBroker(0x00) // SUBACK success, but QoS 0 is not requested QoS 1
 defer good.shutdown()
 defer lowQoS.shutdown()
 key := base64.StdEncoding.EncodeToString([]byte("0123456789abcdef0123456789abcdef"))
 t.Setenv("ANALYZER_CONFIG_KEY", key)
 _, err := db.db.Exec(`INSERT INTO integration_settings
 (id,mqtt_enabled,observer_enabled,broker_url,client_id,observer_id,topic_filter,tls_ca_pem,username_cipher,password_cipher,updated_at)
 VALUES(1,TRUE,TRUE,?,?,?,?,?,'','',UTC_TIMESTAMP(6))
 ON DUPLICATE KEY UPDATE mqtt_enabled=TRUE,observer_enabled=TRUE,
 broker_url=VALUES(broker_url),client_id=VALUES(client_id),
 observer_id=VALUES(observer_id),topic_filter=VALUES(topic_filter),
 tls_ca_pem=VALUES(tls_ca_pem),username_cipher='',password_cipher=''`,
  good.address+"\n"+lowQoS.address, "multi-suback", "observer-test", "meshcore/+/packets", caPEM)
 if err != nil { t.Fatal(err) }
 manager := newIntegrationManager(db.db)
 defer manager.stop()
 ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
 defer cancel()
 if err := manager.reload(ctx); err != nil { t.Fatal(err) }
 deadline := time.Now().Add(3*time.Second)
 firstConfirmed := false
 for time.Now().Before(deadline) {
  manager.mu.Lock()
  firstConfirmed = len(manager.subscriptionReady) == 2 && manager.subscriptionReady[0]
  manager.mu.Unlock()
  if firstConfirmed { break }
  time.Sleep(20*time.Millisecond)
 }
 if !firstConfirmed { t.Fatal("first broker did not confirm QoS 1 subscription") }
 // Now the second broker replies with QoS 0. This ordering avoids races
 // between the two OnConnect callbacks overwriting their status strings.
 releaseLowQoS.Do(func(){close(allowLowQoS)})
 deadline = time.Now().Add(3*time.Second)
 for time.Now().Before(deadline) {
  manager.mu.Lock()
  secondConfirmed := len(manager.subscriptionReady) == 2 && manager.subscriptionReady[1]
  manager.mu.Unlock()
  if manager.allObserverSubscriptionsReady() || secondConfirmed {
   t.Fatal("a QoS 0 broker was accepted as complete MHC reception coverage")
  }
  if manager.snapshot().State == "fehler" { return }
  time.Sleep(20*time.Millisecond)
 }
 t.Fatalf("QoS 0 SUBACK not rejected: %+v", manager.snapshot())
}

func TestMQTTOnlyNeverSubscribesToObserverPackets(t *testing.T) {
 db, _ := fixture(t)
 caPEM, cert := mqttTestCertificate(t)
 listener, err := tls.Listen("tcp", "127.0.0.1:0",
  &tls.Config{Certificates: []tls.Certificate{cert}, MinVersion: tls.VersionTLS12})
 if err != nil { t.Fatal(err) }
 defer listener.Close()
 done := make(chan error, 1)
 go func() {
  conn, err := listener.Accept()
  if err != nil { done <- err; return }
  defer conn.Close()
  reader := bufio.NewReader(conn)
  kind, _, err := readMQTTPacket(reader)
  if err != nil || kind != 0x10 { done <- fmt.Errorf("CONNECT missing: kind=%02x err=%v", kind, err); return }
  if _, err = conn.Write([]byte{0x20, 0x02, 0x00, 0x00}); err != nil { done <- err; return }
  _ = conn.SetReadDeadline(time.Now().Add(900*time.Millisecond))
  kind, _, err = readMQTTPacket(reader)
  if err == nil {
   done <- fmt.Errorf("MQTT-only mode unexpectedly sent packet type %02x", kind)
   return
  }
  var networkError net.Error
  if !errors.As(err, &networkError) || !networkError.Timeout() {
   done <- fmt.Errorf("unexpected MQTT transport read error: %w", err)
   return
  }
  done <- nil
 }()
 key := base64.StdEncoding.EncodeToString([]byte("0123456789abcdef0123456789abcdef"))
 t.Setenv("ANALYZER_CONFIG_KEY", key)
 _, err = db.db.Exec(`INSERT INTO integration_settings
 (id,mqtt_enabled,observer_enabled,broker_url,client_id,observer_id,topic_filter,tls_ca_pem,username_cipher,password_cipher,updated_at)
 VALUES(1,TRUE,FALSE,?,?,?,?,?,'','',UTC_TIMESTAMP(6))
 ON DUPLICATE KEY UPDATE mqtt_enabled=TRUE,observer_enabled=FALSE,
 broker_url=VALUES(broker_url),client_id=VALUES(client_id),observer_id=VALUES(observer_id),
 topic_filter=VALUES(topic_filter),tls_ca_pem=VALUES(tls_ca_pem),username_cipher='',password_cipher=''`,
  "mqtts://"+listener.Addr().String(),"mqtt-only-client","observer-test","meshcore/+/packets",caPEM)
 if err != nil { t.Fatal(err) }
 manager := newIntegrationManager(db.db)
 defer manager.stop()
 ctx, cancel := context.WithTimeout(context.Background(),4*time.Second)
 defer cancel()
 if err := manager.reload(ctx); err != nil { t.Fatal(err) }
 if err := <-done; err != nil { t.Fatal(err) }
 if manager.allObserverSubscriptionsReady() {
  t.Fatal("MQTT-only connection falsely marked Observer capture as ready")
 }
 if status := manager.snapshot(); status.State != "mqtt_verbunden_observer_aus" {
  t.Fatalf("MQTT-only transport status was not distinguished: %+v", status)
 }
}

// Exercise actual independent subscriptions and durable acknowledgements on a
// disposable local TLS broker. No deployed MQTT instance or device is used.
func TestIntegrationRuntimeReceivesAuxiliaryReportsOverTLS(t *testing.T) {
 db,_:=fixture(t)
 var schema string
 if e:=db.db.QueryRow("SELECT DATABASE()").Scan(&schema);e!=nil||schema!="analyzer_test"{t.Skip("requires isolated CI schema")}
 id,e:=randomHex(32);if e!=nil{t.Fatal(e)}
 hash,ok:=observerIDPublicHash(id);if !ok{t.Fatal("invalid fixture identity")}
 fp:=sha256.Sum256([]byte(id))
 now:=time.Now().UTC().Truncate(time.Second)
 t.Setenv("ANALYZER_CONFIG_KEY",base64.StdEncoding.EncodeToString(make([]byte,32)))
 if _,e=db.db.Exec("DELETE FROM observer_evidence_catalog WHERE kind IN (?,?)",rfStatusKind,scopeReportKind);e!=nil{t.Fatal(e)}
 t.Cleanup(func(){
  _,_=db.db.Exec("DELETE FROM observer_evidence_catalog WHERE kind IN (?,?)",rfStatusKind,scopeReportKind)
  _,_=db.db.Exec("DELETE FROM observer_observations WHERE packet_fingerprint=?",fp[:])
  _,_=db.db.Exec("UPDATE integration_settings SET mqtt_enabled=FALSE,observer_enabled=FALSE WHERE id=1")
 })
 if _,e=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_verified,advert_role) VALUES('tls-aux-fixture','HE','internal',?,?,4,101,?,TRUE,2)`,now.Add(-time.Minute),fp[:],hash);e!=nil{t.Fatal(e)}
 ca,cert:=mqttTestCertificate(t)
 l,e:=tls.Listen("tcp","127.0.0.1:0",&tls.Config{Certificates:[]tls.Certificate{cert},MinVersion:tls.VersionTLS12});if e!=nil{t.Fatal(e)}
 defer l.Close()
 done:=make(chan error,1)
 release:=make(chan struct{})
 defer close(release)
 filters:=[]string{"meshcore/+/+/packets","meshcore/+/+/status","meshcore/+/+/neighbors"}
 go func(){
  result:=func()error{
   c,e:=l.Accept();if e!=nil{return e};defer c.Close()
   _=c.SetDeadline(time.Now().Add(20*time.Second))
   r:=bufio.NewReader(c)
   kind,_,e:=readMQTTPacket(r);if e!=nil||kind!=0x10{return fmt.Errorf("CONNECT: %x %v",kind,e)}
   if _,e=c.Write([]byte{0x20,0x02,0,0});e!=nil{return e}
   for _,filter:=range filters{
    kind,body,e:=readMQTTPacket(r)
    if e!=nil||kind!=0x82||len(body)!=5+len(filter)||int(binary.BigEndian.Uint16(body[2:4]))!=len(filter)||string(body[4:4+len(filter)])!=filter||body[len(body)-1]!=1{return fmt.Errorf("expected subscription %s: %x %v",filter,kind,e)}
    if _,e=c.Write([]byte{0x90,0x03,body[0],body[1],1});e!=nil{return e}
   }
   send:=func(topic string,payload []byte,packetID uint16)error{
    body:=make([]byte,4+len(topic)+len(payload))
    binary.BigEndian.PutUint16(body,uint16(len(topic)));copy(body[2:],topic)
    binary.BigEndian.PutUint16(body[2+len(topic):],packetID);copy(body[4+len(topic):],payload)
    header:=[]byte{0x32};n:=len(body)
    for {digit:=byte(n%128);n/=128;if n>0{digit|=128};header=append(header,digit);if n==0{break}}
    if _,e:=c.Write(append(header,body...));e!=nil{return e}
    kind,ack,e:=readMQTTPacket(r)
    if e!=nil||kind!=0x40||len(ack)!=2||binary.BigEndian.Uint16(ack)!=packetID{return fmt.Errorf("PUBACK %d: %x %v",packetID,kind,e)}
    return nil
   }
   topic:="meshcore/HE/"+id
   status:=func(at time.Time,up,tx int)[]byte{return []byte(fmt.Sprintf(`{"timestamp":"%s","radio":"869.618,62.5,8,8","stats":{"uptime_secs":%d,"tx_air_secs":%d}}`,at.Format(time.RFC3339),up,tx))}
   if e=send(topic+"/status",status(now.Add(-time.Minute),100,1),11);e!=nil{return e}
   if e=send(topic+"/status",status(now,160,4),12);e!=nil{return e}
   if e=send(topic+"/neighbors",scopeBody(now,id,"#he,*"),13);e!=nil{return e}
   done<-nil
   <-release
   return nil
  }()
  if result!=nil{done<-result}
 }()
 _,e=db.db.Exec(`INSERT INTO integration_settings(id,mqtt_enabled,observer_enabled,broker_url,client_id,observer_id,topic_filter,tls_ca_pem,username_cipher,password_cipher,updated_at) VALUES(1,TRUE,TRUE,?,?,?,?,?,'','',UTC_TIMESTAMP(6)) ON DUPLICATE KEY UPDATE mqtt_enabled=TRUE,observer_enabled=TRUE,broker_url=VALUES(broker_url),client_id=VALUES(client_id),observer_id=VALUES(observer_id),topic_filter=VALUES(topic_filter),tls_ca_pem=VALUES(tls_ca_pem),username_cipher='',password_cipher=''`,"mqtts://"+l.Addr().String(),"runtime-aux-test",id,strings.Join(filters,";"),ca)
 if e!=nil{t.Fatal(e)}
 m:=newIntegrationManager(db.db);defer m.stop()
 ctx,cancel:=context.WithTimeout(context.Background(),20*time.Second);defer cancel()
 if e=m.reload(ctx);e!=nil{t.Fatal(e)}
 select{case e=<-done:if e!=nil{t.Fatal(e)};case <-ctx.Done():t.Fatal("auxiliary MQTT subscriptions timed out",m.snapshot())}
 rows,e:=decodeRFStatus(ctx,db.db,time.Now());if e!=nil||len(rows)!=1{t.Fatalf("RF rows: %#v %v",rows,e)}
 view:=statusView(rows[0]);if view.TXPercent==nil||*view.TXPercent!=5{t.Fatalf("RF airtime: %#v",view)}
 scopes,e:=decodeScopeReports(ctx,db.db,time.Now());if e!=nil||len(scopes)!=1||!scopes[0].Wildcard||strings.Join(scopes[0].Names,",")!="he"{t.Fatalf("scope rows: %#v %v",scopes,e)}
 live:=m.snapshot();if live.RFStatusReceived!=2||live.ScopeReportsReceived!=1{t.Fatalf("auxiliary counters: %+v",live)}
}
