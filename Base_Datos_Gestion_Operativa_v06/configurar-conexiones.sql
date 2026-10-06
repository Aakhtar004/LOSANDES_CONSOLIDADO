-- Ejecutar interactivamente como administrador, despues de la etapa 01.
\set ON_ERROR_STOP on
BEGIN;
CREATE ROLE conexion_operativa LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE ROLE conexion_autenticacion LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
GRANT ejecucion_operativa TO conexion_operativa;
GRANT ejecucion_autenticacion TO conexion_autenticacion;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
COMMIT;
\password conexion_operativa
\password conexion_autenticacion
-- Claves individuales, reales, sin valores predeterminados. No repetir si los roles ya existen.
