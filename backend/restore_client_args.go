package main

// MariaDB interprets client-side commands in stdin SQL scripts by default.
// In non-interactive mode, --binary-mode disables client commands such as
// source and system (but retains DELIMITER and charset directives needed for
// normal SQL dumps). Keep --defaults-file as the first CLI option.
func restoreMariaDBArgs(defaultsFile, database string) []string {
 return []string{
  "--defaults-file="+defaultsFile,
  "--binary-mode",
  "--default-character-set=utf8mb4",
  database,
 }
}
