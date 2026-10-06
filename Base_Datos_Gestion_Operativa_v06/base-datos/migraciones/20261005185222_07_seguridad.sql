-- Sistema de gestion operativa v0.6. Identificadores en espanol ASCII.

GRANT SELECT ON operacion.saldos_inventario,operacion.disponibilidad_inventario TO ejecucion_operativa;

REVOKE ALL ON ALL TABLES IN SCHEMA operacion FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operacion FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA operacion REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA operacion REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA seguridad REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

REVOKE INSERT,UPDATE,DELETE ON operacion.movimientos_inventario,operacion.asientos_inventario,operacion.bloqueos_inventario FROM ejecucion_operativa;
REVOKE DELETE ON operacion.movimientos_financieros,operacion.gastos_usuarios,operacion.jornadas_asistencia,operacion.visitas_deposito,operacion.registros_archivo FROM ejecucion_operativa;
