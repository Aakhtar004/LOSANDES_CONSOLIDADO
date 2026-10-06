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
    const existe = await this.repositorio.buscarPorCodigo(contexto.organizacionId, dto.codigo);
    if (existe) {
      throw new ErrorDominio(`Ya existe un almacén registrado con el código ${dto.codigo}`);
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
        dto.codigo.toUpperCase().trim(),
        dto.nombre.trim(),
        dto.direccion ? dto.direccion.trim() : null,
      ]);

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
          `Se configuró el almacén ${dto.codigo} - ${dto.nombre}`,
          JSON.stringify({ id: res.rows[0].id, codigo: dto.codigo }),
        ],
      );

      return res.rows[0];
    });
  }
}
