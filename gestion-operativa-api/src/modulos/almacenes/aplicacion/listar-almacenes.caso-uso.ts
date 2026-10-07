import { Injectable } from '@nestjs/common';
import { AlmacenesRepositorio, AlmacenItem } from '../infraestructura/almacenes.repositorio';
import { CrearAlmacenDto } from '../presentacion/dtos/almacen.dtos';
import { UUID, ContextoUsuario } from '@compartido/tipos/comunes';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ErrorDominio } from '@compartido/errores/errores';

@Injectable()
export class ListarAlmacenesCasoUso {
  constructor(private readonly repositorio: AlmacenesRepositorio) {}

  async ejecutar(organizacionId: UUID): Promise<AlmacenItem[]> {
    return await this.repositorio.listarAlmacenes(organizacionId);
  }
}

@Injectable()
export class CrearAlmacenCasoUso {
  constructor(
    private readonly repositorio: AlmacenesRepositorio,
    private readonly transaccional: ContextoTransaccionalService,
  ) {}

  async ejecutar(contexto: ContextoUsuario, dto: CrearAlmacenDto): Promise<AlmacenItem> {
    const codigoFinal = dto.codigo
      ? dto.codigo.toUpperCase().trim()
      : `ALM-${Math.floor(1000 + Math.random() * 90000)}`;

    const existe = await this.repositorio.buscarPorCodigo(contexto.organizacionId, codigoFinal);
    if (existe) {
      throw new ErrorDominio(`Ya existe un almacén registrado con el código ${codigoFinal}`);
    }

    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.almacenes (
          organizacion_id, usuario_creacion_id, codigo, nombre, direccion
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, organizacion_id AS "organizacionId", codigo, nombre, direccion,
                  esta_activo AS "estaActivo", fecha_creacion AS "fechaCreacion",
                  version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        contexto.usuarioId,
        codigoFinal,
        dto.nombre.trim(),
        dto.direccion ? dto.direccion.trim() : null,
      ]);

      const nuevoAlmacen = res.rows[0];

      // Si se proporcionaron dimensiones de plano inicial, crear nivel PB y primer borrador de plano
      if (dto.largoMetros && dto.anchoMetros && dto.largoMetros > 0 && dto.anchoMetros > 0) {
        // 1. Crear Nivel Edificio (Planta Baja)
        const sqlNivel = `
          INSERT INTO operacion.niveles_edificio (
            organizacion_id, almacen_id, codigo, nombre, usuario_creacion_id
          )
          VALUES ($1, $2, 'PB', 'Planta Baja', $3)
          RETURNING id
        `;
        const resNivel = await cliente.query(sqlNivel, [
          contexto.organizacionId,
          nuevoAlmacen.id,
          contexto.usuarioId,
        ]);
        const nivelId = resNivel.rows[0].id;

        // 2. Crear Versión de Plano #1 (Borrador)
        const sqlPlano = `
          INSERT INTO operacion.versiones_planos (
            organizacion_id, almacen_id, numero_revision, estado,
            observaciones, usuario_creacion_id
          )
          VALUES ($1, $2, 1, 'borrador', 'Revisión inicial con dimensiones base', $3)
          RETURNING id
        `;
        const resPlano = await cliente.query(sqlPlano, [
          contexto.organizacionId,
          nuevoAlmacen.id,
          contexto.usuarioId,
        ]);
        const versionPlanoId = resPlano.rows[0].id;

        // 3. Crear Nivel Plano con contorno rectangular
        const contorno = [
          { x: 0, y: 0 },
          { x: Number(dto.largoMetros), y: 0 },
          { x: Number(dto.largoMetros), y: Number(dto.anchoMetros) },
          { x: 0, y: Number(dto.anchoMetros) },
        ];

        const sqlNivelPlano = `
          INSERT INTO operacion.niveles_planos (
            organizacion_id, version_plano_id, nivel_edificio_id,
            elevacion_m, altura_libre_m, contorno
          )
          VALUES ($1, $2, $3, 0.0, $4, $5)
        `;
        await cliente.query(sqlNivelPlano, [
          contexto.organizacionId,
          versionPlanoId,
          nivelId,
          Number(dto.alturaMetros || 6.0),
          JSON.stringify(contorno),
        ]);
      }

      // Emitir evento outbox para notificar nuevo almacén
      await cliente.query(
        `INSERT INTO operacion.eventos_pendientes_notificacion (
           organizacion_id, tipo_evento, modulo, severidad, titulo, mensaje,
           entidad_tipo, entidad_clave, ruta_destino
         )
         VALUES ($1, 'almacen_creado', 'M03', 'informativa', 'Nuevo Almacén Configurado',
                 $2, 'almacenes', $3, '/inventario-deposito')`,
        [
          contexto.organizacionId,
          `Se configuró el almacén ${codigoFinal} - ${dto.nombre}`,
          JSON.stringify({ id: nuevoAlmacen.id, codigo: codigoFinal }),
        ],
      );

      return nuevoAlmacen;
    });
  }
}
