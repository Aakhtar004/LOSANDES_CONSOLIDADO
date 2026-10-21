import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ContextoUsuario, UUID } from '@compartido/tipos/comunes';
import { PoolClient } from 'pg';
import {
  CrearHorarioDto,
  AsignarHorarioDto,
  CrearExcepcionDto,
  RegistrarEntradaDto,
  RegistrarSalidaDto,
  CorregirJornadaDto,
  FiltroJornadasDto,
} from '../presentacion/dtos/asistencia.dtos';

export interface HorarioAsistenciaResponseDto {
  id: string;
  organizacionId: string;
  nombre: string;
  zonaHoraria: string;
  horaInicio: string;
  horaFin: string;
  terminaDiaSiguiente: boolean;
  toleranciaMinutos: number;
  diasSemana: number[];
  fechaCreacion: string;
  versionFila: number;
}

export interface ExcepcionAsistenciaResponseDto {
  id: string;
  organizacionId: string;
  usuarioId?: string;
  usuarioNombre?: string;
  fechaAplicacion: string;
  tipo: 'feriado' | 'permiso' | 'justificado' | 'dia_laborable';
  motivo: string;
  fechaCreacion: string;
  versionFila: number;
}

export interface JornadaAsistenciaResponseDto {
  id: string;
  organizacionId: string;
  usuarioId: string;
  usuarioNombre?: string;
  usuarioCorreo?: string;
  fechaLaboral: string;
  fechaEntrada: string;
  fechaSalida?: string;
  metodoEntrada: string;
  metodoSalida?: string;
  minutosTrabajados?: number;
  estado: 'abierta' | 'cerrada';
  fechaCreacion: string;
  versionFila: number;
}

export interface ResumenAsistenciaResponseDto {
  totalJornadasHoy: number;
  jornadasAbiertasHoy: number;
  jornadasCerradasHoy: number;
  totalExcepcionesMes: number;
  totalHorariosActivos: number;
}

@Injectable()
export class AsistenciaRepositorio {
  constructor(private readonly transaccional: ContextoTransaccionalService) {}

  // ==========================================
  // 1. HORARIOS Y ASIGNACIONES
  // ==========================================
  async crearHorario(
    contexto: Partial<ContextoUsuario>,
    dto: CrearHorarioDto,
  ): Promise<HorarioAsistenciaResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.horarios_asistencia (
          organizacion_id, nombre, zona_horaria, hora_inicio, hora_fin,
          termina_dia_siguiente, tolerancia_minutos, dias_semana, usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.nombre.trim(),
        dto.zonaHoraria || 'America/Lima',
        dto.horaInicio,
        dto.horaFin,
        dto.terminaDiaSiguiente || false,
        dto.toleranciaMinutos,
        dto.diasSemana,
        contexto.usuarioId,
      ]);
      const r = res.rows[0];
      return {
        id: r.id,
        organizacionId: r.organizacion_id,
        nombre: r.nombre,
        zonaHoraria: r.zona_horaria,
        horaInicio: r.hora_inicio,
        horaFin: r.hora_fin,
        terminaDiaSiguiente: r.termina_dia_siguiente,
        toleranciaMinutos: Number(r.tolerancia_minutos),
        diasSemana: r.dias_semana,
        fechaCreacion: r.fecha_creacion,
        versionFila: Number(r.version_fila),
      };
    });
  }

  async listarHorarios(contexto: Partial<ContextoUsuario>): Promise<HorarioAsistenciaResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT *
        FROM operacion.horarios_asistencia
        WHERE organizacion_id = $1
        ORDER BY nombre ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows.map((r) => ({
        id: r.id,
        organizacionId: r.organizacion_id,
        nombre: r.nombre,
        zonaHoraria: r.zona_horaria,
        horaInicio: r.hora_inicio,
        horaFin: r.hora_fin,
        terminaDiaSiguiente: r.termina_dia_siguiente,
        toleranciaMinutos: Number(r.tolerancia_minutos),
        diasSemana: r.dias_semana,
        fechaCreacion: r.fecha_creacion,
        versionFila: Number(r.version_fila),
      }));
    });
  }

  async asignarHorario(
    contexto: Partial<ContextoUsuario>,
    dto: AsignarHorarioDto,
  ): Promise<any> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.asignaciones_horarios (
          organizacion_id, usuario_id, horario_id, fecha_inicio, fecha_fin, usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.usuarioId,
        dto.horarioId,
        dto.fechaInicio,
        dto.fechaFin || null,
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  // ==========================================
  // 2. EXCEPCIONES Y PERMISOS
  // ==========================================
  async crearExcepcion(
    contexto: Partial<ContextoUsuario>,
    dto: CrearExcepcionDto,
  ): Promise<ExcepcionAsistenciaResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.excepciones_asistencia (
          organizacion_id, usuario_id, fecha_aplicacion, tipo, motivo, usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.usuarioId || null,
        dto.fechaAplicacion,
        dto.tipo,
        dto.motivo.trim(),
        contexto.usuarioId,
      ]);
      const r = res.rows[0];
      return {
        id: r.id,
        organizacionId: r.organizacion_id,
        usuarioId: r.usuario_id,
        fechaAplicacion: r.fecha_aplicacion ? new Date(r.fecha_aplicacion).toISOString().split('T')[0] : r.fecha_aplicacion,
        tipo: r.tipo,
        motivo: r.motivo,
        fechaCreacion: r.fecha_creacion,
        versionFila: Number(r.version_fila),
      };
    });
  }

  async listarExcepciones(contexto: Partial<ContextoUsuario>): Promise<ExcepcionAsistenciaResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT ea.*, u.nombre_completo AS usuario_nombre
        FROM operacion.excepciones_asistencia ea
        LEFT JOIN seguridad.usuarios u ON u.id = ea.usuario_id
        WHERE ea.organizacion_id = $1
        ORDER BY ea.fecha_aplicacion DESC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows.map((r) => ({
        id: r.id,
        organizacionId: r.organizacion_id,
        usuarioId: r.usuario_id,
        usuarioNombre: r.usuario_nombre,
        fechaAplicacion: r.fecha_aplicacion ? new Date(r.fecha_aplicacion).toISOString().split('T')[0] : r.fecha_aplicacion,
        tipo: r.tipo,
        motivo: r.motivo,
        fechaCreacion: r.fecha_creacion,
        versionFila: Number(r.version_fila),
      }));
    });
  }

  // ==========================================
  // 3. MARCACIÓN DE ENTRADA Y SALIDA
  // ==========================================
  async registrarEntrada(
    contexto: Partial<ContextoUsuario>,
    dto: RegistrarEntradaDto,
  ): Promise<JornadaAsistenciaResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const targetUsuarioId = dto.usuarioId || contexto.usuarioId!;
      const fechaLaboral = dto.fechaLaboral || new Date().toISOString().split('T')[0];
      const ahora = new Date();

      // Verificar si ya tiene una jornada abierta
      const resAbierta = await cliente.query(
        `SELECT id FROM operacion.jornadas_asistencia
         WHERE organizacion_id = $1 AND usuario_id = $2 AND fecha_salida IS NULL`,
        [contexto.organizacionId, targetUsuarioId],
      );
      if (resAbierta.rows.length > 0) {
        throw new ConflictException('El colaborador ya cuenta con una jornada laboral abierta pendiente de cierre');
      }

      const claveIdempotencia = dto.claveIdempotencia || (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : undefined);

      const sql = `
        INSERT INTO operacion.jornadas_asistencia (
          organizacion_id, usuario_id, fecha_laboral, fecha_entrada,
          metodo_entrada, clave_idempotencia_entrada, usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, coalesce($6::uuid, gen_random_uuid()), $7)
        RETURNING *
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        targetUsuarioId,
        fechaLaboral,
        ahora,
        dto.metodo || 'manual',
        claveIdempotencia || null,
        contexto.usuarioId,
      ]);

      const r = res.rows[0];

      // Emitir evento Outbox
      const sqlOutbox = `
        INSERT INTO operacion.eventos_pendientes_notificacion (
          organizacion_id, tipo_evento, modulo, severidad, titulo, mensaje, entidad_tipo, entidad_clave, ruta_destino
        ) VALUES ($1, 'jornada_iniciada', 'M02', 'informativa', $2, $3, 'jornada_asistencia', $4, '/asistencia')
      `;
      await cliente.query(sqlOutbox, [
        contexto.organizacionId,
        `Marcación de Entrada registrada`,
        `Colaborador ID ${targetUsuarioId} inició jornada a las ${ahora.toLocaleTimeString()}`,
        JSON.stringify({ jornadaId: r.id, usuarioId: targetUsuarioId, fechaEntrada: ahora.toISOString() }),
      ]);

      return this.mapearJornada(r);
    });
  }

  async registrarSalida(
    contexto: Partial<ContextoUsuario>,
    dto: RegistrarSalidaDto,
  ): Promise<JornadaAsistenciaResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const targetUsuarioId = dto.usuarioId || contexto.usuarioId!;
      const ahora = new Date();

      // Buscar jornada abierta
      const resAbierta = await cliente.query(
        `SELECT * FROM operacion.jornadas_asistencia
         WHERE organizacion_id = $1 AND usuario_id = $2 AND fecha_salida IS NULL
         ORDER BY fecha_entrada DESC LIMIT 1`,
        [contexto.organizacionId, targetUsuarioId],
      );
      if (resAbierta.rows.length === 0) {
        throw new NotFoundException('No se encontró una jornada laboral abierta para registrar salida');
      }
      const jornadaAbierta = resAbierta.rows[0];

      const claveIdempotencia = dto.claveIdempotencia || (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : undefined);

      const sql = `
        UPDATE operacion.jornadas_asistencia
        SET fecha_salida = $1,
            metodo_salida = $2,
            clave_idempotencia_salida = coalesce($3::uuid, gen_random_uuid())
        WHERE organizacion_id = $4 AND id = $5
        RETURNING *
      `;
      const res = await cliente.query(sql, [
        ahora,
        dto.metodo || 'manual',
        claveIdempotencia || null,
        contexto.organizacionId,
        jornadaAbierta.id,
      ]);

      const r = res.rows[0];

      // Emitir evento Outbox
      const sqlOutbox = `
        INSERT INTO operacion.eventos_pendientes_notificacion (
          organizacion_id, tipo_evento, modulo, severidad, titulo, mensaje, entidad_tipo, entidad_clave, ruta_destino
        ) VALUES ($1, 'jornada_finalizada', 'M02', 'informativa', $2, $3, 'jornada_asistencia', $4, '/asistencia')
      `;
      await cliente.query(sqlOutbox, [
        contexto.organizacionId,
        `Marcación de Salida registrada`,
        `Colaborador ID ${targetUsuarioId} finalizó jornada a las ${ahora.toLocaleTimeString()}`,
        JSON.stringify({ jornadaId: r.id, usuarioId: targetUsuarioId, fechaSalida: ahora.toISOString() }),
      ]);

      return this.mapearJornada(r);
    });
  }

  async corregirJornada(
    contexto: Partial<ContextoUsuario>,
    jornadaId: string,
    dto: CorregirJornadaDto,
  ): Promise<JornadaAsistenciaResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const resPrev = await cliente.query(
        `SELECT * FROM operacion.jornadas_asistencia WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, jornadaId],
      );
      if (resPrev.rows.length === 0) {
        throw new NotFoundException(`Jornada ${jornadaId} no encontrada`);
      }
      const prev = resPrev.rows[0];

      const campos: string[] = [];
      const valores: any[] = [contexto.organizacionId, jornadaId];
      let idx = 3;

      if (dto.nuevaFechaEntrada) {
        campos.push(`fecha_entrada = $${idx++}`);
        valores.push(dto.nuevaFechaEntrada);
      }
      if (dto.nuevaFechaSalida) {
        campos.push(`fecha_salida = $${idx++}`);
        valores.push(dto.nuevaFechaSalida);
      }

      if (campos.length === 0) {
        throw new BadRequestException('Debe proporcionar al menos una fecha a corregir (nuevaFechaEntrada o nuevaFechaSalida)');
      }

      const sqlUpdate = `
        UPDATE operacion.jornadas_asistencia
        SET ${campos.join(', ')}
        WHERE organizacion_id = $1 AND id = $2
        RETURNING *
      `;
      const resUpdate = await cliente.query(sqlUpdate, valores);
      const corregida = resUpdate.rows[0];

      // Registrar auditoría en operacion.correcciones_asistencia
      const sqlCorr = `
        INSERT INTO operacion.correcciones_asistencia (
          organizacion_id, jornada_asistencia_id, motivo,
          valores_anteriores, valores_corregidos, usuario_aprobacion_id, usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `;
      await cliente.query(sqlCorr, [
        contexto.organizacionId,
        jornadaId,
        dto.motivo.trim(),
        JSON.stringify({ fechaEntrada: prev.fecha_entrada, fechaSalida: prev.fecha_salida }),
        JSON.stringify({ fechaEntrada: corregida.fecha_entrada, fechaSalida: corregida.fecha_salida }),
        contexto.usuarioId,
        contexto.usuarioId,
      ]);

      return this.mapearJornada(corregida);
    });
  }

  // ==========================================
  // 4. CONSULTAS Y RESÚMENES
  // ==========================================
  async listarJornadas(
    contexto: Partial<ContextoUsuario>,
    filtros: FiltroJornadasDto,
  ): Promise<JornadaAsistenciaResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const condiciones: string[] = ['ja.organizacion_id = $1'];
      const params: any[] = [contexto.organizacionId];
      let idx = 2;

      if (filtros.usuarioId) {
        condiciones.push(`ja.usuario_id = $${idx++}`);
        params.push(filtros.usuarioId);
      }
      if (filtros.fechaInicio) {
        condiciones.push(`ja.fecha_laboral >= $${idx++}`);
        params.push(filtros.fechaInicio);
      }
      if (filtros.fechaFin) {
        condiciones.push(`ja.fecha_laboral <= $${idx++}`);
        params.push(filtros.fechaFin);
      }
      if (filtros.soloAbiertas) {
        condiciones.push(`ja.fecha_salida IS NULL`);
      }

      const limite = Math.min(filtros.limite || 50, 100);
      const offset = filtros.desplazamiento || 0;

      const sql = `
        SELECT ja.*,
               u.nombre_completo AS usuario_nombre,
               u.correo AS usuario_correo
        FROM operacion.jornadas_asistencia ja
        LEFT JOIN seguridad.usuarios u ON u.id = ja.usuario_id
        WHERE ${condiciones.join(' AND ')}
        ORDER BY ja.fecha_entrada DESC
        LIMIT $${idx++} OFFSET $${idx++}
      `;
      params.push(limite, offset);

      const res = await cliente.query(sql, params);
      return res.rows.map((r) => this.mapearJornada(r));
    });
  }

  async obtenerResumen(contexto: Partial<ContextoUsuario>): Promise<ResumenAsistenciaResponseDto> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const hoy = new Date().toISOString().split('T')[0];
      const sql = `
        SELECT
          COUNT(*) FILTER (WHERE fecha_laboral = $2) AS total_hoy,
          COUNT(*) FILTER (WHERE fecha_laboral = $2 AND fecha_salida IS NULL) AS abiertas_hoy,
          COUNT(*) FILTER (WHERE fecha_laboral = $2 AND fecha_salida IS NOT NULL) AS cerradas_hoy
        FROM operacion.jornadas_asistencia
        WHERE organizacion_id = $1
      `;
      const resJornadas = await cliente.query(sql, [contexto.organizacionId, hoy]);
      const rJ = resJornadas.rows[0];

      const resExcep = await cliente.query(
        `SELECT COUNT(*) AS total FROM operacion.excepciones_asistencia WHERE organizacion_id = $1`,
        [contexto.organizacionId],
      );

      const resHorarios = await cliente.query(
        `SELECT COUNT(*) AS total FROM operacion.horarios_asistencia WHERE organizacion_id = $1`,
        [contexto.organizacionId],
      );

      return {
        totalJornadasHoy: Number(rJ.total_hoy || 0),
        jornadasAbiertasHoy: Number(rJ.abiertas_hoy || 0),
        jornadasCerradasHoy: Number(rJ.cerradas_hoy || 0),
        totalExcepcionesMes: Number(resExcep.rows[0]?.total || 0),
        totalHorariosActivos: Number(resHorarios.rows[0]?.total || 0),
      };
    });
  }

  private mapearJornada(r: any): JornadaAsistenciaResponseDto {
    let minutosTrabajados = 0;
    if (r.fecha_entrada && r.fecha_salida) {
      const ms = new Date(r.fecha_salida).getTime() - new Date(r.fecha_entrada).getTime();
      minutosTrabajados = Math.max(0, Math.round(ms / 60000));
    }

    return {
      id: r.id,
      organizacionId: r.organizacion_id,
      usuarioId: r.usuario_id,
      usuarioNombre: r.usuario_nombre,
      usuarioCorreo: r.usuario_correo,
      fechaLaboral: r.fecha_laboral ? new Date(r.fecha_laboral).toISOString().split('T')[0] : r.fecha_laboral,
      fechaEntrada: r.fecha_entrada,
      fechaSalida: r.fecha_salida,
      metodoEntrada: r.metodo_entrada,
      metodoSalida: r.metodo_salida,
      minutosTrabajados,
      estado: r.fecha_salida ? 'cerrada' : 'abierta',
      fechaCreacion: r.fecha_creacion,
      versionFila: Number(r.version_fila),
    };
  }
}
