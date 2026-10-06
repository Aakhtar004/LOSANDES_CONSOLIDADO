import { Injectable } from '@nestjs/common';
import { DatabaseProvider } from '@infraestructura/base-datos/database.provider';
import { UUID } from '@compartido/tipos/comunes';

export interface UsuarioAuthFila {
  id: UUID;
  correo: string;
  nombreCompleto: string;
  estaActivo: boolean;
  hashContrasena: string;
  requiereCambio: boolean;
  intentosFallidos: number;
  fechaBloqueoHasta: Date | null;
}

export interface SesionFila {
  id: UUID;
  usuarioId: UUID;
  hashToken: string;
  canal: string;
  fechaCreacion: Date;
  fechaUltimaActividad: Date;
  fechaExpiracion: Date;
  fechaRevocacion: Date | null;
  correo: string;
  nombreCompleto: string;
  estaActivo: boolean;
}

export interface PerfilOrganizacionFila {
  organizacionId: UUID;
  razonSocial: string;
  ruc: string;
  nombreVisible: string;
  roles: string[];
  permisos: Array<{ modulo: string; accion: string; alcance: 'propios' | 'todos' }>;
}

@Injectable()
export class AutenticacionRepositorio {
  constructor(private readonly db: DatabaseProvider) {}

  async buscarUsuarioPorCorreo(correo: string): Promise<UsuarioAuthFila | null> {
    const filas = await this.db.ejecutarAutenticacion<any>(
      `SELECT u.id, u.correo, u.nombre_completo AS "nombreCompleto", u.esta_activo AS "estaActivo",
              c.hash_contrasena AS "hashContrasena", c.requiere_cambio AS "requiereCambio",
              c.intentos_fallidos AS "intentosFallidos", c.fecha_bloqueo_hasta AS "fechaBloqueoHasta"
       FROM seguridad.usuarios u
       JOIN seguridad.credenciales_locales c ON c.usuario_id = u.id
       WHERE u.correo = lower(trim($1))`,
      [correo],
    );
    return filas[0] || null;
  }

  async registrarIntentoFallido(usuarioId: UUID, intentosActuales: number): Promise<void> {
    const nuevosIntentos = intentosActuales + 1;
    let fechaBloqueo: Date | null = null;

    if (nuevosIntentos >= 5) {
      // Bloqueo temporal por 15 minutos
      fechaBloqueo = new Date(Date.now() + 15 * 60 * 1000);
    }

    await this.db.ejecutarAutenticacion(
      `UPDATE seguridad.credenciales_locales
       SET intentos_fallidos = $1, fecha_bloqueo_hasta = $2, fecha_actualizacion = now()
       WHERE usuario_id = $3`,
      [nuevosIntentos, fechaBloqueo, usuarioId],
    );
  }

  async reiniciarIntentosFallidos(usuarioId: UUID): Promise<void> {
    await this.db.ejecutarAutenticacion(
      `UPDATE seguridad.credenciales_locales
       SET intentos_fallidos = 0, fecha_bloqueo_hasta = NULL, fecha_actualizacion = now()
       WHERE usuario_id = $1`,
      [usuarioId],
    );
  }

  async crearSesion(
    usuarioId: UUID,
    hashToken: string,
    canal: 'web' | 'movil',
    duracionHoras: number = 24,
  ): Promise<UUID> {
    const filas = await this.db.ejecutarAutenticacion<{ id: UUID }>(
      `INSERT INTO seguridad.sesiones_usuarios (
         usuario_id, hash_token, canal, fecha_expiracion
       )
       VALUES ($1, $2, $3, now() + ($4 || ' hours')::interval)
       RETURNING id`,
      [usuarioId, hashToken, canal, duracionHoras.toString()],
    );
    return filas[0].id;
  }

  async buscarSesionPorHashToken(hashToken: string): Promise<SesionFila | null> {
    const filas = await this.db.ejecutarAutenticacion<any>(
      `SELECT s.id, s.usuario_id AS "usuarioId", s.hash_token AS "hashToken", s.canal,
              s.fecha_creacion AS "fechaCreacion", s.fecha_ultima_actividad AS "fechaUltimaActividad",
              s.fecha_expiracion AS "fechaExpiracion", s.fecha_revocacion AS "fechaRevocacion",
              u.correo, u.nombre_completo AS "nombreCompleto", u.esta_activo AS "estaActivo"
       FROM seguridad.sesiones_usuarios s
       JOIN seguridad.usuarios u ON u.id = s.usuario_id
       WHERE s.hash_token = $1
         AND s.fecha_revocacion IS NULL
         AND s.fecha_expiracion > now()
         AND u.esta_activo = true`,
      [hashToken],
    );

    if (filas[0]) {
      // Actualizar última actividad de forma asíncrona
      this.db.ejecutarAutenticacion(
        `UPDATE seguridad.sesiones_usuarios SET fecha_ultima_actividad = now() WHERE id = $1`,
        [filas[0].id],
      ).catch(() => {});
    }

    return filas[0] || null;
  }

  async revocarSesion(hashToken: string): Promise<void> {
    await this.db.ejecutarAutenticacion(
      `UPDATE seguridad.sesiones_usuarios
       SET fecha_revocacion = now()
       WHERE hash_token = $1 AND fecha_revocacion IS NULL`,
      [hashToken],
    );
  }

  async revocarTodasLasSesionesUsuario(usuarioId: UUID): Promise<void> {
    await this.db.ejecutarAutenticacion(
      `UPDATE seguridad.sesiones_usuarios
       SET fecha_revocacion = now()
       WHERE usuario_id = $1 AND fecha_revocacion IS NULL`,
      [usuarioId],
    );
  }

  async actualizarContrasena(usuarioId: UUID, nuevoHash: string): Promise<void> {
    await this.db.ejecutarAutenticacion(
      `UPDATE seguridad.credenciales_locales
       SET hash_contrasena = $1, requiere_cambio = false, intentos_fallidos = 0,
           fecha_bloqueo_hasta = NULL, fecha_actualizacion = now()
       WHERE usuario_id = $2`,
      [nuevoHash, usuarioId],
    );
  }

  async obtenerOrganizacionesYRoles(usuarioId: UUID): Promise<PerfilOrganizacionFila[]> {
    const filas = await this.db.ejecutarAutenticacion<any>(
      `SELECT o.id AS "organizacionId", o.razon_social AS "razonSocial", o.ruc, m.nombre_visible AS "nombreVisible",
              coalesce(array_agg(DISTINCT r.nombre) FILTER (WHERE r.nombre IS NOT NULL), '{}') AS roles,
              coalesce(
                jsonb_agg(
                  DISTINCT jsonb_build_object('modulo', p.modulo, 'accion', p.accion, 'alcance', p.alcance)
                ) FILTER (WHERE p.modulo IS NOT NULL),
                '[]'::jsonb
              ) AS permisos
       FROM seguridad.membresias m
       JOIN operacion.organizaciones o ON o.id = m.organizacion_id
       LEFT JOIN seguridad.roles_membresias rm ON rm.organizacion_id = m.organizacion_id AND rm.usuario_id = m.usuario_id
       LEFT JOIN seguridad.roles r ON r.id = rm.rol_id AND r.organizacion_id = rm.organizacion_id
       LEFT JOIN seguridad.permisos_roles p ON p.rol_id = r.id AND p.organizacion_id = r.organizacion_id
       WHERE m.usuario_id = $1 AND m.esta_activo = true
       GROUP BY o.id, o.razon_social, o.ruc, m.nombre_visible`,
      [usuarioId],
    );
    return filas;
  }

  async registrarEventoSeguridad(
    tipo: string,
    resultado: 'exitoso' | 'fallido' | 'bloqueado',
    correoProtegido?: string,
    usuarioId?: UUID,
    ipOrigen?: string,
    solicitudId?: string,
    codigoError?: string,
    metadatos?: any,
  ): Promise<void> {
    try {
      await this.db.ejecutarAutenticacion(
        `INSERT INTO seguridad.eventos_seguridad (
           tipo, resultado, actor_correo_protegido, actor_usuario_id, ip_origen, solicitud_id, codigo_error, metadatos_sanitizados
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          tipo,
          resultado,
          correoProtegido || null,
          usuarioId || null,
          ipOrigen || null,
          solicitudId || null,
          codigoError || null,
          JSON.stringify(metadatos || {}),
        ],
      );
    } catch {
      // No interrumpir el flujo principal si el log de seguridad falla
    }
  }

  async verificarSiHayUsuarios(): Promise<boolean> {
    const filas = await this.db.ejecutarAutenticacion<{ existe: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM seguridad.usuarios) AS existe`,
    );
    return filas[0]?.existe || false;
  }

  async inicializarAdmin(
    usuarioId: UUID,
    correo: string,
    nombreCompleto: string,
    hashContrasena: string,
    organizacionId: UUID,
    razonSocial: string,
    ruc: string,
    rolId: UUID,
  ): Promise<void> {
    const cliente = await this.db.obtenerClienteAutenticacion();
    try {
      await cliente.query('BEGIN');
      await cliente.query(`SELECT pg_advisory_xact_lock(hashtextextended('alta_inicial_administracion',0))`);

      const res = await cliente.query(`SELECT 1 FROM seguridad.usuarios LIMIT 1`);
      if (res.rowCount && res.rowCount > 0) {
        throw new Error('La administración inicial ya existe');
      }

      await cliente.query(
        `INSERT INTO seguridad.usuarios(id, correo, nombre_completo) VALUES($1, $2, $3)`,
        [usuarioId, correo.toLowerCase().trim(), nombreCompleto.trim()],
      );
      await cliente.query(
        `INSERT INTO seguridad.credenciales_locales(usuario_id, hash_contrasena) VALUES($1, $2)`,
        [usuarioId, hashContrasena],
      );
      await cliente.query(
        `INSERT INTO operacion.organizaciones(id, razon_social, ruc) VALUES($1, $2, $3)`,
        [organizacionId, razonSocial.trim(), ruc.trim()],
      );
      await cliente.query(
        `INSERT INTO seguridad.membresias(organizacion_id, usuario_id, nombre_visible) VALUES($1, $2, $3)`,
        [organizacionId, usuarioId, nombreCompleto.trim()],
      );
      await cliente.query(
        `INSERT INTO seguridad.roles(id, organizacion_id, nombre) VALUES($1, $2, 'Administracion')`,
        [rolId, organizacionId],
      );
      await cliente.query(
        `INSERT INTO seguridad.roles_membresias(organizacion_id, usuario_id, rol_id) VALUES($1, $2, $3)`,
        [organizacionId, usuarioId, rolId],
      );
      await cliente.query(
        `INSERT INTO seguridad.permisos_roles(organizacion_id, rol_id, modulo, accion, alcance)
         SELECT $1, $2, m, a, 'todos'
         FROM unnest(ARRAY['transversal','M00','M01','M02','M03','M04','M05','M06']) m
         CROSS JOIN unnest(ARRAY['consultar','escribir','aprobar','contabilizar','publicar','configurar','exportar']) a`,
        [organizacionId, rolId],
      );

      await cliente.query('COMMIT');
    } catch (e) {
      await cliente.query('ROLLBACK');
      throw e;
    } finally {
      cliente.release();
    }
  }
}
