-- Only installed by MariaDB entrypoint when initializing an EMPTY local volume.
-- The official image first creates analyzer@% with broader schema privileges.
-- Replace those grants with the smallest set needed for migrations and R1 CRUD.
REVOKE ALL PRIVILEGES ON `analyzer`.* FROM 'analyzer'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
  ON `analyzer`.* TO 'analyzer'@'%';
