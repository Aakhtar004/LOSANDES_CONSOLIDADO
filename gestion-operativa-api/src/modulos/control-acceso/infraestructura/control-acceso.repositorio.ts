import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ContextoUsuario, UUID } from '@compartido/tipos/comunes';
import {
  CrearPersonaAccesoDto,
  CrearVehiculoDto,
  CrearAutorizacionAccesoDto,
  RegistrarIngresoVisitaDto,
  RegistrarSalidaVisitaDto,
} from '../presentacion/dtos/control-acceso.dtos';

export interface PersonaAcceso {
  id: string;
  organizacionId: string;
  nombreCompleto: string;
  tipoDocumento: string;
  numeroDocumento: string;
  empresa: string | null;
  fechaCreacion: string;
  usuarioCreacionId: string;
  versionFila: number;
}

export interface VehiculoAcceso {
  id: string;
  organizacionId: string;
  placa: string;
  tipoVehiculo: string;
  fechaCreacion: string;
  usuarioCreacionId: string;
  versionFila: number;
}

export interface AutorizacionAcceso {
  id: string;
  organizacionId: string;
  almacenId: string;
  almacenNombre?: string;
  personaId: string | null;
  personaNombre?: string;
  personaDocumento?: string;
  vehiculoId: string | null;
  vehiculoPlaca?: string;
  vigenteDesde: string;
  vigenteHasta: string;
  finalidad: string;
  estado: 'aprobado' | 'revocado';
  usuarioAprobacionId: string;
  aprobadorNombre?: string;
  fechaCreacion: string;
  usuarioCreacionId: string;
  versionFila: number;
}

export interface VisitaDeposito {
  id: string;
  organizacionId: string;
  almacenId: string;
  almacenNombre?: string;
  autorizacionId: string;
  personaId: string | null;
  personaNombre?: string;
  personaDocumento?: string;
  personaEmpresa?: string;
  vehiculoId: string | null;
  vehiculoPlaca?: string;
  vehiculoTipo?: string;
  fechaEntrada: string;
  fechaSalida: string | null;
  usuarioRegistroSalidaId: string | null;
  observaciones: string | null;
  fechaCreacion: string;
  usuarioCreacionId: string;
  versionFila: number;
}

@Injectable()
export class ControlAccesoRepositorio {
  constructor(private readonly db: ContextoTransaccionalService) {}

  // 1. PERSONAS
  async crearPersona(
    contexto: ContextoUsuario,
    dto: CrearPersonaAccesoDto,
  ): Promise<PersonaAcceso> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.personas_acceso (
          organizacion_id,
          nombre_completo,
          tipo_documento,
          numero_documento,
          empresa,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          nombre_completo AS "nombreCompleto",
          tipo_documento AS "tipoDocumento",
          numero_documento AS "numeroDocumento",
          empresa,
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.nombreCompleto.trim(),
        dto.tipoDocumento.toUpperCase().trim(),
        dto.numeroDocumento.trim(),
        dto.empresa ? dto.empresa.trim() : null,
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  async listarPersonas(
    contexto: ContextoUsuario,
    busqueda?: string,
  ): Promise<PersonaAcceso[]> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      let sql = `
        SELECT
          id,
          organizacion_id AS "organizacionId",
          nombre_completo AS "nombreCompleto",
          tipo_documento AS "tipoDocumento",
          numero_documento AS "numeroDocumento",
          empresa,
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"
        FROM operacion.personas_acceso
        WHERE organizacion_id = $1
      `;
      const params: any[] = [contexto.organizacionId];

      if (busqueda) {
        sql += ` AND (nombre_completo ILIKE $2 OR numero_documento ILIKE $2 OR empresa ILIKE $2)`;
        params.push(`%${busqueda}%`);
      }

      sql += ` ORDER BY nombre_completo ASC`;
      const res = await cliente.query(sql, params);
      return res.rows;
    });
  }

  // 2. VEHICULOS
  async crearVehiculo(
    contexto: ContextoUsuario,
    dto: CrearVehiculoDto,
  ): Promise<VehiculoAcceso> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.vehiculos (
          organizacion_id,
          placa,
          tipo_vehiculo,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          placa,
          tipo_vehiculo AS "tipoVehiculo",
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.placa.toUpperCase().trim(),
        dto.tipoVehiculo.toUpperCase().trim(),
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  async listarVehiculos(
    contexto: ContextoUsuario,
    busqueda?: string,
  ): Promise<VehiculoAcceso[]> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      let sql = `
        SELECT
          id,
          organizacion_id AS "organizacionId",
          placa,
          tipo_vehiculo AS "tipoVehiculo",
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"
        FROM operacion.vehiculos
        WHERE organizacion_id = $1
      `;
      const params: any[] = [contexto.organizacionId];

      if (busqueda) {
        sql += ` AND (placa ILIKE $2 OR tipo_vehiculo ILIKE $2)`;
        params.push(`%${busqueda}%`);
      }

      sql += ` ORDER BY placa ASC`;
      const res = await cliente.query(sql, params);
      return res.rows;
    });
  }

  // 3. AUTORIZACIONES
  async crearAutorizacion(
    contexto: ContextoUsuario,
    dto: CrearAutorizacionAccesoDto,
  ): Promise<AutorizacionAcceso> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.autorizaciones_acceso (
          organizacion_id,
          almacen_id,
          persona_id,
          vehiculo_id,
          vigente_desde,
          vigente_hasta,
          finalidad,
          estado,
          usuario_aprobacion_id,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'aprobado', $8, $8)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          almacen_id AS "almacenId",
          persona_id AS "personaId",
          vehiculo_id AS "vehiculoId",
          vigente_desde AS "vigenteDesde",
          vigente_hasta AS "vigenteHasta",
          finalidad,
          estado,
          usuario_aprobacion_id AS "usuarioAprobacionId",
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.almacenId,
        dto.personaId || null,
        dto.vehiculoId || null,
        dto.vigenteDesde,
        dto.vigenteHasta,
        dto.finalidad.trim(),
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  async revocarAutorizacion(
    contexto: ContextoUsuario,
    autorizacionId: string,
  ): Promise<AutorizacionAcceso> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        UPDATE operacion.autorizaciones_acceso
        SET estado = 'revocado'
        WHERE organizacion_id = $1 AND id = $2
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          almacen_id AS "almacenId",
          persona_id AS "personaId",
          vehiculo_id AS "vehiculoId",
          vigente_desde AS "vigenteDesde",
          vigente_hasta AS "vigenteHasta",
          finalidad,
          estado,
          usuario_aprobacion_id AS "usuarioAprobacionId",
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, autorizacionId]);
      if (res.rows.length === 0) {
        throw new NotFoundException('Autorización no encontrada');
      }
      return res.rows[0];
    });
  }

  async listarAutorizaciones(
    contexto: ContextoUsuario,
    filtros?: {
      almacenId?: string;
      estado?: string;
      soloVigentes?: boolean;
    },
  ): Promise<AutorizacionAcceso[]> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      let sql = `
        SELECT
          a.id,
          a.organizacion_id AS "organizacionId",
          a.almacen_id AS "almacenId",
          alm.nombre AS "almacenNombre",
          a.persona_id AS "personaId",
          p.nombre_completo AS "personaNombre",
          p.numero_documento AS "personaDocumento",
          a.vehiculo_id AS "vehiculoId",
          v.placa AS "vehiculoPlaca",
          a.vigente_desde AS "vigenteDesde",
          a.vigente_hasta AS "vigenteHasta",
          a.finalidad,
          a.estado,
          a.usuario_aprobacion_id AS "usuarioAprobacionId",
          u.nombre_completo AS "aprobadorNombre",
          a.fecha_creacion AS "fechaCreacion",
          a.usuario_creacion_id AS "usuarioCreacionId",
          a.version_fila AS "versionFila"
        FROM operacion.autorizaciones_acceso a
        JOIN operacion.almacenes alm ON alm.id = a.almacen_id AND alm.organizacion_id = a.organizacion_id
        LEFT JOIN operacion.personas_acceso p ON p.id = a.persona_id AND p.organizacion_id = a.organizacion_id
        LEFT JOIN operacion.vehiculos v ON v.id = a.vehiculo_id AND v.organizacion_id = a.organizacion_id
        LEFT JOIN seguridad.usuarios u ON u.id = a.usuario_aprobacion_id
        WHERE a.organizacion_id = $1
      `;
      const params: any[] = [contexto.organizacionId];
      let paramIdx = 2;

      if (filtros?.almacenId) {
        sql += ` AND a.almacen_id = $${paramIdx++}`;
        params.push(filtros.almacenId);
      }

      if (filtros?.estado) {
        sql += ` AND a.estado = $${paramIdx++}`;
        params.push(filtros.estado);
      }

      if (filtros?.soloVigentes) {
        sql += ` AND a.estado = 'aprobado' AND now() BETWEEN a.vigente_desde AND a.vigente_hasta`;
      }

      sql += ` ORDER BY a.fecha_creacion DESC`;
      const res = await cliente.query(sql, params);
      return res.rows;
    });
  }

  // 4. VISITAS / GARITA
  async registrarIngreso(
    contexto: ContextoUsuario,
    dto: RegistrarIngresoVisitaDto,
  ): Promise<VisitaDeposito> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.visitas_deposito (
          organizacion_id,
          almacen_id,
          autorizacion_id,
          persona_id,
          vehiculo_id,
          fecha_entrada,
          observaciones,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, now(), $6, $7)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          almacen_id AS "almacenId",
          autorizacion_id AS "autorizacionId",
          persona_id AS "personaId",
          vehiculo_id AS "vehiculoId",
          fecha_entrada AS "fechaEntrada",
          fecha_salida AS "fechaSalida",
          usuario_registro_salida_id AS "usuarioRegistroSalidaId",
          observaciones,
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.almacenId,
        dto.autorizacionId,
        dto.personaId || null,
        dto.vehiculoId || null,
        dto.observaciones ? dto.observaciones.trim() : null,
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  async registrarSalida(
    contexto: ContextoUsuario,
    visitaId: string,
    dto?: RegistrarSalidaVisitaDto,
  ): Promise<VisitaDeposito> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        UPDATE operacion.visitas_deposito
        SET
          fecha_salida = now(),
          usuario_registro_salida_id = $3,
          observaciones = COALESCE($4, observaciones)
        WHERE organizacion_id = $1 AND id = $2 AND fecha_salida IS NULL
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          almacen_id AS "almacenId",
          autorizacion_id AS "autorizacionId",
          persona_id AS "personaId",
          vehiculo_id AS "vehiculoId",
          fecha_entrada AS "fechaEntrada",
          fecha_salida AS "fechaSalida",
          usuario_registro_salida_id AS "usuarioRegistroSalidaId",
          observaciones,
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        visitaId,
        contexto.usuarioId,
        dto?.observaciones ? dto.observaciones.trim() : null,
      ]);
      if (res.rows.length === 0) {
        throw new BadRequestException('Visita no encontrada o ya se encuentra cerrada');
      }
      return res.rows[0];
    });
  }

  async listarVisitas(
    contexto: ContextoUsuario,
    filtros?: {
      almacenId?: string;
      soloActivas?: boolean;
      fechaInicio?: string;
      fechaFin?: string;
      busqueda?: string;
    },
  ): Promise<VisitaDeposito[]> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      let sql = `
        SELECT
          v.id,
          v.organizacion_id AS "organizacionId",
          v.almacen_id AS "almacenId",
          alm.nombre AS "almacenNombre",
          v.autorizacion_id AS "autorizacionId",
          v.persona_id AS "personaId",
          p.nombre_completo AS "personaNombre",
          p.numero_documento AS "personaDocumento",
          p.empresa AS "personaEmpresa",
          v.vehiculo_id AS "vehiculoId",
          veh.placa AS "vehiculoPlaca",
          veh.tipo_vehiculo AS "vehiculoTipo",
          v.fecha_entrada AS "fechaEntrada",
          v.fecha_salida AS "fechaSalida",
          v.usuario_registro_salida_id AS "usuarioRegistroSalidaId",
          v.observaciones,
          v.fecha_creacion AS "fechaCreacion",
          v.usuario_creacion_id AS "usuarioCreacionId",
          v.version_fila AS "versionFila"
        FROM operacion.visitas_deposito v
        JOIN operacion.almacenes alm ON alm.id = v.almacen_id AND alm.organizacion_id = v.organizacion_id
        LEFT JOIN operacion.personas_acceso p ON p.id = v.persona_id AND p.organizacion_id = v.organizacion_id
        LEFT JOIN operacion.vehiculos veh ON veh.id = v.vehiculo_id AND veh.organizacion_id = v.organizacion_id
        WHERE v.organizacion_id = $1
      `;
      const params: any[] = [contexto.organizacionId];
      let paramIdx = 2;

      if (filtros?.almacenId) {
        sql += ` AND v.almacen_id = $${paramIdx++}`;
        params.push(filtros.almacenId);
      }

      if (filtros?.soloActivas) {
        sql += ` AND v.fecha_salida IS NULL`;
      }

      if (filtros?.fechaInicio) {
        sql += ` AND v.fecha_entrada >= $${paramIdx++}`;
        params.push(filtros.fechaInicio);
      }

      if (filtros?.fechaFin) {
        sql += ` AND v.fecha_entrada <= $${paramIdx++}`;
        params.push(filtros.fechaFin);
      }

      if (filtros?.busqueda) {
        sql += ` AND (p.nombre_completo ILIKE $${paramIdx} OR p.numero_documento ILIKE $${paramIdx} OR veh.placa ILIKE $${paramIdx} OR v.observaciones ILIKE $${paramIdx})`;
        params.push(`%${filtros.busqueda}%`);
        paramIdx++;
      }

      sql += ` ORDER BY v.fecha_entrada DESC`;
      const res = await cliente.query(sql, params);
      return res.rows;
    });
  }

  async obtenerResumen(
    contexto: ContextoUsuario,
    almacenId?: string,
  ): Promise<{
    personasPresentes: number;
    vehiculosPresentes: number;
    autorizacionesVigentes: number;
    totalPersonasRegistradas: number;
    totalVehiculosRegistrados: number;
  }> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const params: any[] = [contexto.organizacionId];
      let almacenFilter = '';
      if (almacenId) {
        almacenFilter = ` AND almacen_id = $2`;
        params.push(almacenId);
      }

      const sql = `
        SELECT
          (SELECT COUNT(*) FROM operacion.visitas_deposito WHERE organizacion_id = $1 AND fecha_salida IS NULL AND persona_id IS NOT NULL ${almacenFilter})::int AS "personasPresentes",
          (SELECT COUNT(*) FROM operacion.visitas_deposito WHERE organizacion_id = $1 AND fecha_salida IS NULL AND vehiculo_id IS NOT NULL ${almacenFilter})::int AS "vehiculosPresentes",
          (SELECT COUNT(*) FROM operacion.autorizaciones_acceso WHERE organizacion_id = $1 AND estado = 'aprobado' AND now() BETWEEN vigente_desde AND vigente_hasta ${almacenFilter})::int AS "autorizacionesVigentes",
          (SELECT COUNT(*) FROM operacion.personas_acceso WHERE organizacion_id = $1)::int AS "totalPersonasRegistradas",
          (SELECT COUNT(*) FROM operacion.vehiculos WHERE organizacion_id = $1)::int AS "totalVehiculosRegistrados"
      `;
      const res = await cliente.query(sql, params);
      return res.rows[0];
    });
  }
}
