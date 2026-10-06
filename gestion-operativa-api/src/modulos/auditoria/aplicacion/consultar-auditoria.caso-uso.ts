import { Injectable } from '@nestjs/common';
import { AuditoriaRepositorio, EventoAuditoriaItem } from '../infraestructura/auditoria.repositorio';
import { ConsultarAuditoriaDto, ExportarAuditoriaDto } from '../presentacion/dtos/consultar-auditoria.dto';
import { UUID, ResultadoPaginado } from '@compartido/tipos/comunes';
import { ErrorEntidadNoEncontrada } from '@compartido/errores/errores';
import { UtilSanitizador } from '@compartido/seguridad/sanitizador.util';

@Injectable()
export class ConsultarAuditoriaCasoUso {
  constructor(private readonly repositorio: AuditoriaRepositorio) {}

  async ejecutar(
    organizacionId: UUID,
    filtros: ConsultarAuditoriaDto,
  ): Promise<ResultadoPaginado<EventoAuditoriaItem>> {
    return await this.repositorio.listarEventos(organizacionId, filtros);
  }

  async obtenerPorId(organizacionId: UUID, id: string): Promise<EventoAuditoriaItem> {
    const evento = await this.repositorio.obtenerEventoPorId(organizacionId, id);
    if (!evento) {
      throw new ErrorEntidadNoEncontrada('Evento de auditoría no encontrado');
    }
    return evento;
  }
}

@Injectable()
export class ExportarAuditoriaCasoUso {
  constructor(private readonly repositorio: AuditoriaRepositorio) {}

  async ejecutar(
    organizacionId: UUID,
    filtros: ExportarAuditoriaDto,
  ): Promise<{ contenido: string; tipoMime: string; nombreArchivo: string }> {
    // Exportar con límite de 5000 registros
    const filtrosExport = { ...filtros, pagina: 1, limite: 5000 };
    const resultado = await this.repositorio.listarEventos(organizacionId, filtrosExport);

    const cabeceras = [
      'ID',
      'Fecha (UTC)',
      'Modulo',
      'Tabla / Entidad',
      'Operacion',
      'Resultado',
      'Actor Nombre',
      'Actor Correo',
      'Actor Tipo',
      'Campos Modificados',
      'ID Solicitud',
    ];

    const lineas = [cabeceras.join(',')];

    for (const ev of resultado.elementos) {
      const fila = [
        UtilSanitizador.neutralizarCsv(ev.id),
        UtilSanitizador.neutralizarCsv(new Date(ev.fechaCambio).toISOString()),
        UtilSanitizador.neutralizarCsv(ev.modulo),
        UtilSanitizador.neutralizarCsv(ev.nombreTabla),
        UtilSanitizador.neutralizarCsv(ev.operacion),
        UtilSanitizador.neutralizarCsv(ev.resultado),
        UtilSanitizador.neutralizarCsv(ev.actorNombre || 'Sistema'),
        UtilSanitizador.neutralizarCsv(ev.actorCorreo || ''),
        UtilSanitizador.neutralizarCsv(ev.actorTipo),
        UtilSanitizador.neutralizarCsv((ev.camposModificados || []).join('; ')),
        UtilSanitizador.neutralizarCsv(ev.solicitudId || ''),
      ];
      lineas.push(fila.map((val) => `"${val}"`).join(','));
    }

    const contenido = lineas.join('\r\n');
    const fechaStr = new Date().toISOString().split('T')[0];

    return {
      contenido,
      tipoMime: 'text/csv; charset=utf-8',
      nombreArchivo: `auditoria-exportacion-${fechaStr}.csv`,
    };
  }
}
