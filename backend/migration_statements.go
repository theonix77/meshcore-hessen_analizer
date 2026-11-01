package main

import (
 "fmt"
 "strings"
)

// splitMigrationStatements separates checked-in SQL migration scripts.
// Delimiters inside SQL strings, quoted identifiers or -- line comments are
// not statement boundaries. Incomplete quoted SQL fails closed.
func splitMigrationStatements(script string)([]string,error){
 var statements []string
 var current strings.Builder
 var quote byte
 lineComment:=false
 for i:=0;i<len(script);i++{
  ch:=script[i]
  if lineComment{
   if ch=='\n'{lineComment=false;current.WriteByte('\n')}
   continue
  }
  if quote!=0{
   current.WriteByte(ch)
   if ch=='\\' && i+1<len(script){
    i++;current.WriteByte(script[i]);continue
   }
   if ch==quote{
    if i+1<len(script)&&script[i+1]==quote{
     i++;current.WriteByte(script[i]);continue
    }
    quote=0
   }
   continue
  }
  if ch=='\''||ch=='"'||ch=='`'{
   quote=ch;current.WriteByte(ch);continue
  }
  // MariaDB line comments require whitespace after the second hyphen.
  if ch=='-'&&i+1<len(script)&&script[i+1]=='-'&&
   (i+2==len(script)||script[i+2]==' '||script[i+2]=='\t'||script[i+2]=='\r'||script[i+2]=='\n'){
   lineComment=true;i++;continue
  }
  if ch==';'{
   if statement:=strings.TrimSpace(current.String());statement!=""{
    statements=append(statements,statement)
   }
   current.Reset()
   continue
  }
  current.WriteByte(ch)
 }
 if quote!=0{return nil,fmt.Errorf("unvollständiger SQL-String oder Bezeichner im Migrationsskript")}
 if statement:=strings.TrimSpace(current.String());statement!=""{
  statements=append(statements,statement)
 }
 return statements,nil
}
