import { Injectable } from '@nestjs/common';
import { AlmacenesRepositorio, AlmacenItem, PisoItem } from '../infraestructura/almacenes.repositorio';
import {
  CrearAlmacenDto,
  ActualizarAlmacenDto,
  CrearPisoDto,
  ActualizarPisoDto,
  GuardarCuadrantesCadDto,
} from '../presentacion/dtos/almacen.dtos';
import { UUID, ContextoUsuario } from '@compartido/tipos/comunes';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ErrorDominio } from '@compartido/errores/errores';
import { InteligenciaEspacialService } from './inteligencia-espacial.service';

@Injectable()
export class ListarAlmacenesCasoUso {
  constructor(private readonly repositorio: AlmacenesRepositorio) {}

  async ejecutar(contexto: ContextoUsuario): Promise<AlmacenItem[]> {
    return await this.repositorio.listarAlmacenes(contexto);
  }
}

@Injectable()
export class CrearAlmacenCasoUso {
  constructor(
    private readonly repositorio: AlmacenesRepositorio,
    private readonly transaccional: ContextoTransaccionalService,
  ) {}

  async ejecutar(contexto: ContextoUsuario, dto: CrearAlmacenDto): Promise<AlmacenItem> {
    const codigoSanitizado = (dto.codigo || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '_')
      .trim()
      .slice(0, 20);

    const codigoFinal =
      codigoSanitizado.length >= 2
        ? codigoSanitizado
        : `ALM-${Math.floor(1000 + Math.random() * 90000)}`;

    const existe = await this.repositorio.buscarPorCodigo(contexto, codigoFinal);
    if (existe) {
      throw new ErrorDominio(`Ya existe un almacén registrado con el código ${codigoFinal}`);
    }

    const forma = dto.forma || 'rectangular';
    const ancho = Number(dto.anchoMetros || 20);
    const largo = Number(dto.largoMetros || 13);
    const cantidadPisos = Math.min(10, Math.max(1, Number(dto.cantidadPisos || 1)));
    const vertices = Array.isArray(dto.vertices) ? dto.vertices : [];

    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.almacenes (
          organizacion_id, usuario_creacion_id, codigo, nombre, direccion,
          forma, ancho_m, largo_m, cantidad_pisos, vertices
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id, organizacion_id AS "organizacionId", codigo, nombre, direccion,
                  forma, ancho_m::float AS "anchoMetros", largo_m::float AS "largoMetros",
                  cantidad_pisos::int AS "cantidadPisos", vertices,
                  esta_activo AS "estaActivo", fecha_creacion AS "fechaCreacion",
                  version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        contexto.usuarioId,
        codigoFinal,
        dto.nombre.trim(),
        dto.direccion ? dto.direccion.trim() : null,
        forma,
        ancho,
        largo,
        cantidadPisos,
        JSON.stringify(vertices),
      ]);

      const nuevoAlmacen = res.rows[0];

      // 1. Crear los niveles/pisos correspondientes (según cantidadPisos)
      for (let p = 1; p <= cantidadPisos; p++) {
        const codigoNivel = p === 1 ? 'PB' : `P${p}`;
        const nombreNivel = p === 1 ? 'Planta Baja' : `Piso ${p}`;
        await cliente.query(
          `INSERT INTO operacion.niveles_edificio (
             organizacion_id, almacen_id, codigo, nombre, piso_numero, retiro_m, usuario_creacion_id
           )
           VALUES ($1, $2, $3, $4, $5, 0.0, $6)`,
          [contexto.organizacionId, nuevoAlmacen.id, codigoNivel, nombreNivel, p, contexto.usuarioId],
        );
      }

      // 2. Crear Versión de Plano #1 (Borrador inicial)
      const resPlano = await cliente.query(
        `INSERT INTO operacion.versiones_planos (
           organizacion_id, almacen_id, numero_revision, estado,
           observaciones, usuario_creacion_id, datos_malla
         )
         VALUES ($1, $2, 1, 'borrador', 'Revisión inicial generada automáticamente', $3, '{"groups":{}}'::jsonb)
         RETURNING id`,
        [contexto.organizacionId, nuevoAlmacen.id, contexto.usuarioId],
      );
      const versionPlanoId = resPlano.rows[0].id;

      // 3. Crear Nivel Plano para Planta Baja
      const pbRes = await cliente.query(
        `SELECT id FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND piso_numero = 1 LIMIT 1`,
        [contexto.organizacionId, nuevoAlmacen.id],
      );
      if (pbRes.rows.length > 0) {
        const contornoBase =
          vertices.length >= 3
            ? vertices
            : [
                { x: 0, y: 0 },
                { x: ancho, y: 0 },
                { x: ancho, y: largo },
                { x: 0, y: largo },
              ];

        await cliente.query(
          `INSERT INTO operacion.niveles_planos (
             organizacion_id, version_plano_id, nivel_edificio_id,
             elevacion_m, altura_libre_m, contorno, usuario_creacion_id
           )
           VALUES ($1, $2, $3, 0.0, $4, $5, $6)`,
          [
            contexto.organizacionId,
            versionPlanoId,
            pbRes.rows[0].id,
            Number(dto.alturaMetros || 6.0),
            JSON.stringify(contornoBase),
            contexto.usuarioId,
          ],
        );
        nuevoAlmacen.contorno = contornoBase;
      }

      // 4. Emitir evento outbox para notificar nuevo almacén
      await cliente.query(
        `INSERT INTO operacion.eventos_pendientes_notificacion (
           organizacion_id, tipo_evento, modulo, severidad, titulo, mensaje,
           entidad_tipo, entidad_clave, ruta_destino
         )
         VALUES ($1, 'almacen_creado', 'M03', 'informativa', 'Nuevo Almacén Configurado',
                 $2, 'almacenes', $3, '/inventario-deposito')`,
        [
          contexto.organizacionId,
          `Se configuró el almacén ${codigoFinal} - ${dto.nombre} (${forma}, ${ancho}x${largo}m, ${cantidadPisos} piso(s))`,
          JSON.stringify({ id: nuevoAlmacen.id, codigo: codigoFinal }),
        ],
      );

      return nuevoAlmacen;
    });
  }
}

@Injectable()
export class ActualizarAlmacenCasoUso {
  constructor(private readonly repositorio: AlmacenesRepositorio) {}

  async ejecutar(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: ActualizarAlmacenDto,
  ): Promise<AlmacenItem> {
    return await this.repositorio.actualizarAlmacen(contexto, almacenId, dto);
  }
}

@Injectable()
export class EliminarAlmacenCasoUso {
  constructor(private readonly repositorio: AlmacenesRepositorio) {}

  async ejecutar(
    contexto: ContextoUsuario,
    almacenId: UUID,
  ): Promise<{ id: UUID; mensaje: string }> {
    return await this.repositorio.eliminarAlmacen(contexto, almacenId);
  }
}

@Injectable()
export class GestionarPisosCasoUso {
  constructor(
    private readonly repositorio: AlmacenesRepositorio,
    private readonly inteligenciaEspacial: InteligenciaEspacialService,
  ) {}

  async listar(contexto: ContextoUsuario, almacenId: UUID): Promise<PisoItem[]> {
    return await this.repositorio.listarPisos(contexto, almacenId);
  }

  async crear(contexto: ContextoUsuario, almacenId: UUID, dto: CrearPisoDto): Promise<PisoItem> {
    const res = await this.repositorio.crearPiso(contexto, almacenId, dto);
    this.inteligenciaEspacial.invalidarCacheAlmacen(contexto.organizacionId, almacenId);
    return res;
  }

  async actualizar(
    contexto: ContextoUsuario,
    almacenId: UUID,
    pisoId: UUID,
    dto: ActualizarPisoDto,
  ): Promise<PisoItem> {
    const res = await this.repositorio.actualizarPiso(contexto, almacenId, pisoId, dto);
    this.inteligenciaEspacial.invalidarCacheAlmacen(contexto.organizacionId, almacenId);
    return res;
  }

  async eliminar(
    contexto: ContextoUsuario,
    almacenId: UUID,
    pisoId: UUID,
  ): Promise<{ id: UUID; mensaje: string }> {
    const res = await this.repositorio.eliminarPiso(contexto, almacenId, pisoId);
    this.inteligenciaEspacial.invalidarCacheAlmacen(contexto.organizacionId, almacenId);
    return res;
  }
}

@Injectable()
export class GestionarCuadrantesCadCasoUso {
  constructor(
    private readonly repositorio: AlmacenesRepositorio,
    private readonly inteligenciaEspacial: InteligenciaEspacialService,
  ) {}

  async obtener(contexto: ContextoUsuario, almacenId: UUID): Promise<any> {
    return await this.repositorio.obtenerCuadrantesCad(contexto, almacenId);
  }

  async guardar(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: GuardarCuadrantesCadDto,
  ): Promise<any> {
    const res = await this.repositorio.guardarCuadrantesCad(contexto, almacenId, dto.datosMalla);
    this.inteligenciaEspacial.invalidarCacheAlmacen(contexto.organizacionId, almacenId);
    return res;
  }
}
