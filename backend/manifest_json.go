package main

import (
 "encoding/json"
 "errors"
 "fmt"
 "io"
)

// A private backup sidecar consists of exactly ONE complete JSON document.
// json.Decoder.Decode by itself silently ignores trailing values or garbage.
func decodeSingleJSON(reader io.Reader, value any) error {
 decoder:=json.NewDecoder(reader)
 if err:=decoder.Decode(value);err!=nil{return err}
 var extra json.RawMessage
 err:=decoder.Decode(&extra)
 if err==io.EOF{return nil}
 if err!=nil{return fmt.Errorf("ungueltige Daten nach dem Backup-Manifest: %w",err)}
 return errors.New("mehrere JSON-Dokumente im Backup-Manifest")
}
