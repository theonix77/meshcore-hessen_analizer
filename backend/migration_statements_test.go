package main

import (
 "strings"
 "testing"
)

func TestSplitMigrationStatementsIgnoresCommentSemicolonsAndPreservesQuotedSQL(t *testing.T){
 script:="-- public ADVERT timestamp; relative to server time\n"+
  "ALTER TABLE observer_observations ADD COLUMN probe_clock BIGINT NULL;\n"+
  "-- comment with a second semicolon; no SQL here\n"+
  "UPDATE observer_observations SET scope_state='semi;colon' WHERE scope_state='it''s old';"
 stmts,err:=splitMigrationStatements(script)
 if err!=nil{t.Fatal(err)}
 if len(stmts)!=2{t.Fatalf("wanted two SQL statements, got %d: %#v",len(stmts),stmts)}
 if strings.Contains(stmts[0],"--")||strings.Contains(stmts[1],"--"){
  t.Fatalf("a line comment leaked into a migration SQL statement: %#v",stmts)
 }
 if !strings.Contains(stmts[1],"'semi;colon'")||!strings.Contains(stmts[1],"'it''s old'"){
  t.Fatalf("quoted SQL was split or altered: %q",stmts[1])
 }
}
func TestSplitMigrationStatementsFailsClosedOnUnclosedQuotes(t *testing.T){
 for _,script:=range []string{"SELECT 'unterminated;", "SELECT `unterminated;"} {
  if got,err:=splitMigrationStatements(script);err==nil{
   t.Fatalf("invalid SQL quote accepted: %#v",got)
  }
 }
}
func TestMigration023CommentDoesNotCreateExtraStatement(t *testing.T){
 statements,err:=splitMigrationStatements(migration23)
 if err!=nil{t.Fatal(err)}
 if len(statements)!=1||!strings.HasPrefix(statements[0],"ALTER TABLE observer_observations"){
  t.Fatalf("expected one safe ALTER statement, got %#v",statements)
 }
}
