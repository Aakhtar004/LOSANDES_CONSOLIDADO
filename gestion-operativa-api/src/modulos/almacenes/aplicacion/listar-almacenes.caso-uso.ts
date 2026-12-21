import { Injectable, BadRequestException, ConflictException } from '@nestjs/common';
import {
  AlmacenesRepositorio,
  AlmacenItem,
  DetalleAlmacenCompleto,
  DependenciasAlmacen,
  PisoItem,
} from '../infraestructura/almacenes.repositorio';
import {
  CrearAlmacenDto,
  ActualizarAlmacenDto,
  CambiarEstadoAlmacenDto,
  CrearPisoDto,
  ActualizarPisoDto,
  GuardarCuadrantesCadDto,
} from '../presentacion/dtos/almacen.dtos';
import { UUID, ContextoUsuario } from '@compartido/tipos/comunes';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { InteligenciaEspacialService } from './inteligencia-espacial.service';
import {
  areaPoligonoShoelace,
  construirPoligonoAlmacen,
  normalizarFormaAlmacen,
  redondearM,
  validarPoligonoSimple,
} from '../dominio/geometria-almacen-10cm.util';

@Injectable()
export class ListarAlmacenesCasoUso {
  constructor(private readonly repositorio: AlmacenesRepositorio) {}

  async ejecutar(contexto: ContextoUsuario, incluirInactivos = false): Promise<AlmacenItem[]> {
    return await this.repositorio.listarAlmacenes(contexto, incluirInactivos);
  }

  async obtenerDetalle(contexto: ContextoUsuario, almacenId: UUID): Promise<DetalleAlmacenCompleto> {
    return await this.repositorio.obtenerDetalleAlmacen(contexto, almacenId);
  }
}

@Injectable()
export class CrearAlmacenCasoUso {
  constructor(
    private readonly repositorio: AlmacenesRepositorio,
    private readonly transaccional: ContextoTransaccionalService,
  ) {}

  async ejecutar(contexto: ContextoUsuario, dto: CrearAlmacenDto): Promise<AlmacenItem> {
    const forma = normalizarFormaAlmacen(dto.forma);
    const ancho = redondearM(Number(dto.anchoMetros ?? 20), 2);
    const largo = redondearM(Number(dto.largoMetros ?? 13), 2);
    const altura = redondearM(Number(dto.alturaMetros ?? 3.0), 2);
    const cantidadPisos = Number(dto.cantidadPisos ?? 1);

    if (!Number.isFinite(ancho) || ancho < 1 || ancho > 150) {
      throw new BadRequestException('El ancho del almacén debe estar entre 1 y 150 metros.');
    }
    if (!Number.isFinite(largo) || largo < 1 || largo > 150) {
      throw new BadRequestException('El largo del almacén debe estar entre 1 y 150 metros.');
    }
    if (!Number.isInteger(cantidadPisos) || cantidadPisos < 1 || cantidadPisos > 10) {
      throw new BadRequestException('La cantidad de pisos debe ser un número entero entre 1 y 10.');
    }

    const verticesInput =
      Array.isArray(dto.vertices) && dto.vertices.length >= 3
        ? dto.vertices
        : Array.isArray(dto.contorno) && dto.contorno.length >= 3
        ? dto.contorno
        : undefined;

    if (forma === 'poligono' && !verticesInput) {
      throw new BadRequestException('Los perímetros personalizados requieren al menos 3 vértices (X, Y) válidos.');
    }

    const poligonoConstruido = construirPoligonoAlmacen(
      forma,
      ancho,
      largo,
      verticesInput,
      dto.parametrosForma,
    );
    const valPoly = validarPoligonoSimple(poligonoConstruido, {
      longitudMinSegmentoM: 0.1,
      anchoMaxM: ancho,
      largoMaxM: largo,
    });
    if (!valPoly.valido) {
      throw new BadRequestException(`Geometría de almacén inválida: ${valPoly.error}`);
    }
    const verticesFinal = valPoly.vertices;
    const superficieGeom = redondearM(areaPoligonoShoelace(verticesFinal), 2);

    const codigoSanitizado = (dto.codigo || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '_')
      .trim()
      .slice(0, 24);

    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      // Serializar asignación/validación de códigos ALM-* por organización dentro de la transacción
      await cliente.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
        `${contexto.organizacionId}:almacenes_codigo`,
      ]);

      let codigoFinal = codigoSanitizado;
      if (codigoFinal.length < 2) {
        const seqRes = await cliente.query(
          `SELECT COALESCE(MAX(
             CASE WHEN codigo ~ '^ALM-[0-9]{1,6}$'
                  THEN substring(codigo FROM '^ALM-([0-9]+)$')::int
                  ELSE 0 END
           ), 0)::int AS max_num
           FROM operacion.almacenes
           WHERE organizacion_id = $1`,
          [contexto.organizacionId],
        );
        let siguiente = Number(seqRes.rows[0]?.max_num || 0) + 1;
        codigoFinal = `ALM-${String(siguiente).padStart(3, '0')}`;
        while (true) {
          const dup = await cliente.query(
            `SELECT 1 FROM operacion.almacenes WHERE organizacion_id = $1 AND codigo = $2 LIMIT 1`,
            [contexto.organizacionId, codigoFinal],
          );
          if (dup.rows.length === 0) break;
          siguiente++;
          codigoFinal = `ALM-${String(siguiente).padStart(3, '0')}`;
        }
      } else {
        const dup = await cliente.query(
          `SELECT codigo, esta_activo FROM operacion.almacenes WHERE organizacion_id = $1 AND codigo = $2 LIMIT 1`,
          [contexto.organizacionId, codigoFinal],
        );
        if (dup.rows.length > 0) {
          const estadoTxt = dup.rows[0].esta_activo ? 'activo' : 'inactivo/archivado';
          throw new ConflictException(
            `Ya existe un almacén ${estadoTxt} con el código ${codigoFinal}. Use otro código o gestione el existente desde «Gestionar almacenes».`,
          );
        }
      }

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
        dto.direccion && dto.direccion.trim() !== '' ? dto.direccion.trim() : null,
        forma,
        ancho,
        largo,
        cantidadPisos,
        JSON.stringify(verticesFinal),
      ]);

      const nuevoAlmacen = res.rows[0];

      // 1. Crear TODOS los niveles/pisos con su altura y polígono real
      const nivelesIds: Array<{ id: UUID; pisoNumero: number }> = [];
      for (let p = 1; p <= cantidadPisos; p++) {
        const codigoNivel = p === 1 ? 'PB' : `P${p}`;
        const nombreNivel = p === 1 ? 'Planta Baja' : `Piso ${p}`;
        const nRes = await cliente.query(
          `INSERT INTO operacion.niveles_edificio (
             organizacion_id, almacen_id, codigo, nombre, piso_numero, retiro_m, altura_metros, poligono, usuario_creacion_id
           )
           VALUES ($1, $2, $3, $4, $5, 0.0, $6, $7, $8)
           RETURNING id`,
          [
            contexto.organizacionId,
            nuevoAlmacen.id,
            codigoNivel,
            nombreNivel,
            p,
            altura,
            JSON.stringify(verticesFinal),
            contexto.usuarioId,
          ],
        );
        nivelesIds.push({ id: nRes.rows[0].id, pisoNumero: p });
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

      // 3. Crear niveles_planos para TODOS los pisos creados
      for (const nv of nivelesIds) {
        await cliente.query(
          `INSERT INTO operacion.niveles_planos (
             organizacion_id, version_plano_id, nivel_edificio_id,
             elevacion_m, altura_libre_m, contorno, usuario_creacion_id
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            contexto.organizacionId,
            versionPlanoId,
            nv.id,
            (nv.pisoNumero - 1) * altura,
            altura,
            JSON.stringify(verticesFinal),
            contexto.usuarioId,
          ],
        );
      }

      nuevoAlmacen.alturaMetros = altura;
      nuevoAlmacen.vertices = verticesFinal;
      nuevoAlmacen.contorno = verticesFinal;
      nuevoAlmacen.superficieGeometricaM2 = superficieGeom;
      nuevoAlmacen.pisosActivosCount = cantidadPisos;

      // 4. Evento outbox
      await cliente.query(
        `INSERT INTO operacion.eventos_pendientes_notificacion (
           organizacion_id, tipo_evento, modulo, severidad, titulo, mensaje,
           entidad_tipo, entidad_clave, ruta_destino
         )
         VALUES ($1, 'almacen_creado', 'M03', 'informativa', 'Nuevo Almacén Configurado',
                 $2, 'almacenes', $3, '/inventario-deposito')`,
        [
          contexto.organizacionId,
          `Se configuró el almacén ${codigoFinal} - ${dto.nombre.trim()} (${forma}, ${ancho}×${largo} m, ${superficieGeom} m², ${cantidadPisos} piso(s))`,
          JSON.stringify({ id: nuevoAlmacen.id, codigo: codigoFinal }),
        ],
      );

      return nuevoAlmacen;
    });
  }
}

@Injectable()
export class ActualizarAlmacenCasoUso {
  constructor(
    private readonly repositorio: AlmacenesRepositorio,
    private readonly inteligenciaEspacial: InteligenciaEspacialService,
  ) {}

  async ejecutar(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: ActualizarAlmacenDto,
  ): Promise<AlmacenItem> {
    const res = await this.repositorio.actualizarAlmacen(contexto, almacenId, dto);
    this.inteligenciaEspacial.invalidarCacheAlmacen(contexto.organizacionId, almacenId);
    return res;
  }

  async cambiarEstado(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: CambiarEstadoAlmacenDto,
  ): Promise<{ id: UUID; estaActivo: boolean; mensaje: string; dependencias: DependenciasAlmacen }> {
    const res = await this.repositorio.cambiarEstadoAlmacen(contexto, almacenId, dto);
    this.inteligenciaEspacial.invalidarCacheAlmacen(contexto.organizacionId, almacenId);
    return res;
  }
}

@Injectable()
export class EliminarAlmacenCasoUso {
  constructor(
    private readonly repositorio: AlmacenesRepositorio,
    private readonly inteligenciaEspacial: InteligenciaEspacialService,
  ) {}

  async ejecutar(
    contexto: ContextoUsuario,
    almacenId: UUID,
  ): Promise<{ id: UUID; mensaje: string }> {
    const res = await this.repositorio.eliminarAlmacen(contexto, almacenId);
    this.inteligenciaEspacial.invalidarCacheAlmacen(contexto.organizacionId, almacenId);
    return res;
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
