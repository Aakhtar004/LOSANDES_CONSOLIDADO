-- Sistema de gestion operativa v0.6. Identificadores en espanol ASCII.

CREATE INDEX periodo_financiero ON operacion.movimientos_financieros(organizacion_id,fecha_movimiento,estado);
CREATE INDEX periodo_asistencia ON operacion.jornadas_asistencia(organizacion_id,usuario_id,fecha_laboral);
CREATE INDEX periodo_archivo ON operacion.movimientos_archivo(organizacion_id,fecha_operacion);
CREATE INDEX plazos_expedientes_pendientes ON operacion.plazos_expedientes(organizacion_id,fecha_limite) WHERE fecha_cumplimiento IS NULL;
