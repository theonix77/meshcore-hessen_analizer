package main

import (
 "context"
 "os"
 "runtime"
 "path/filepath"
 "strings"
 "testing"
)

func TestBackupManifestDetectsTamperingAndCarriesSchemaVersion(t *testing.T){
 db,_:=fixture(t)
 _=db
 dir:=t.TempDir()
 file:=filepath.Join(dir,"analyzer_20261020.sql")
 data:=[]byte(strings.Repeat("-- synthetische Backupdaten (kein echtes SQL)\n",12))
 if e:=os.WriteFile(file,data,0600);e!=nil{t.Fatal(e)}
 if e:=createBackupManifest(context.Background(),file);e!=nil{t.Fatal(e)}
 root,e:=os.OpenRoot(dir);if e!=nil{t.Fatal(e)}
 defer root.Close()
 info,e:=root.Stat(filepath.Base(file));if e!=nil{t.Fatal(e)}
 manifest,e:=parseBackupManifest(root,filepath.Base(file),info)
 if e!=nil{t.Fatal(e)}
 if manifest.SchemaVersion<1 || manifest.Size!=int64(len(data)) || manifest.Filename!="analyzer_20261020.sql"{
  t.Fatalf("incorrect manifest: %+v",manifest)
 }
 // Regression: decoding only one value silently accepted injected trailing
 // JSON/garbage in a private sidecar, even while advertising it as valid.
 manifestFile:=file+".meta.json"
 originalManifest,e:=os.ReadFile(manifestFile)
 if e!=nil{t.Fatal(e)}
 for _,suffix:=range []string{"\n{\"version\":999}\n","\n# injected trailing data"}{
  if e=os.WriteFile(manifestFile,append(append([]byte(nil),originalManifest...),[]byte(suffix)...),0600);e!=nil{t.Fatal(e)}
  if _,e=parseBackupManifest(root,filepath.Base(file),info);e==nil{
   t.Fatalf("manifest with trailing data was accepted: %q",suffix)
  }
 }
 if e=os.WriteFile(manifestFile,originalManifest,0600);e!=nil{t.Fatal(e)}
 if _,e=parseBackupManifest(root,filepath.Base(file),info);e!=nil{t.Fatalf("original valid manifest rejected: %v",e)}
 _,okay,e:=verifyBackupChecksum(root,manifest.Filename)
 if e!=nil||!okay{t.Fatalf("intact backup considered corrupt: %v",e)}
 if runtime.GOOS!="windows" {
  sidecar:=file+".meta.json"
  if e=os.Chmod(sidecar,0644);e!=nil{t.Fatal(e)}
  if _,e=parseBackupManifest(root,manifest.Filename,info);e==nil{t.Fatal("world-readable manifest accepted")}
  if e=os.Chmod(sidecar,0600);e!=nil{t.Fatal(e)}
  genuine:=sidecar+".original"
  if e=os.Rename(sidecar,genuine);e!=nil{t.Fatal(e)}
  if e=os.Symlink(filepath.Base(genuine),sidecar);e!=nil{t.Fatal(e)}
  if _,e=parseBackupManifest(root,manifest.Filename,info);e==nil{t.Fatal("symlink manifest accepted")}
  if e=os.Remove(sidecar);e!=nil{t.Fatal(e)}
  if e=os.Rename(genuine,sidecar);e!=nil{t.Fatal(e)}
 }
 tampered:=[]byte(strings.Replace(string(data),"synthetische","veraenderte_",1))
 if len(tampered)!=len(data){t.Fatal("test requires same-length tampering")}
 if e=os.WriteFile(file,tampered,0600);e!=nil{t.Fatal(e)}
 _,okay,e=verifyBackupChecksum(root,manifest.Filename)
 if e!=nil||okay{t.Fatalf("damaged backup accepted: %v",e)}
 if _,_,e=verifyBackupChecksum(root,"../outside.sql");e==nil{t.Fatal("traversal accepted")}
}

func TestBackupManifestRequiresStrongMetadata(t *testing.T){
 dir:=t.TempDir()
 sqlFile:=filepath.Join(dir,"backup.sql")
 if e:=os.WriteFile(sqlFile,[]byte("test"),0600);e!=nil{t.Fatal(e)}
 root,e:=os.OpenRoot(dir);if e!=nil{t.Fatal(e)}
 defer root.Close()
 info,e:=root.Stat("backup.sql");if e!=nil{t.Fatal(e)}
 if _,e=parseBackupManifest(root,"backup.sql",info);e==nil{t.Fatal("missing manifest accepted")}
 if e:=os.WriteFile(sqlFile+".meta.json",[]byte(`{"version":1,"filename":"../wrong.sql"}`),0600);e!=nil{t.Fatal(e)}
 if _,e=parseBackupManifest(root,"backup.sql",info);e==nil{t.Fatal("foreign manifest accepted")}
}
