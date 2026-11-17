import { Injectable } from '@nestjs/common';
import { DatabaseProvider } from '@infraestructura/base-datos/database.provider';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { UUID, ContextoUsuario } from '@compartido/tipos/comunes';

export interface ResumenModulo {
  codigo: string;
  nombre: string;
  etapa: string;
  disponible: boolean;
  ruta: string;
  metricas: {
    etiquetaPrincipal: string;
    valorPrincipal: string;
    detalleSecundario?: string;
    estadoVacio: boolean;
  };
}

@Injectable()
export class ObtenerResumenInicioCasoUso {
  constructor(
    private readonly db: DatabaseProvider,
    private readonly transaccional: ContextoTransaccionalService,
  ) {}

  async ejecutar(contexto: ContextoUsuario): Promise<ResumenModulo[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const orgId = contexto.organizacionId;

      // Consolidado en una única consulta SQL escalar para eliminar 7 round-trips secuenciales
      const resConteos = await cliente.query(
        `SELECT
          (SELECT count(*)::int FROM operacion.almacenes WHERE organizacion_id = $1 AND esta_activo = true) AS total_almacenes,
          (SELECT count(*)::int FROM operacion.cuentas_financieras WHERE organizacion_id = $1 AND esta_activo = true) AS total_cuentas,
          (SELECT count(*)::int FROM operacion.gastos_usuarios WHERE organizacion_id = $1 AND estado = 'enviado') AS gastos_pendientes,
          (SELECT count(*)::int FROM operacion.jornadas_asistencia WHERE organizacion_id = $1 AND fecha_laboral = CURRENT_DATE) AS marcas_hoy,
          (SELECT count(*)::int FROM operacion.visitas_deposito WHERE organizacion_id = $1 AND fecha_salida IS NULL) AS presentes,
          (SELECT count(*)::int FROM operacion.expedientes_aduaneros WHERE organizacion_id = $1 AND estado IN ('abierto', 'en_revision')) AS expedientes_activos,
          (SELECT count(*)::int FROM operacion.registros_archivo WHERE organizacion_id = $1 AND estado IN ('disponible', 'en_prestamo')) AS docs_archivo`,
        [orgId],
      );
      const filaConteos = resConteos.rows[0] || {};
      const totalAlmacenes = Number(filaConteos.total_almacenes || 0);
      const totalCuentas = Number(filaConteos.total_cuentas || 0);
      const gastosPendientes = Number(filaConteos.gastos_pendientes || 0);
      const marcasHoy = Number(filaConteos.marcas_hoy || 0);
      const presentes = Number(filaConteos.presentes || 0);
      const expedientesActivos = Number(filaConteos.expedientes_activos || 0);
      const docsArchivo = Number(filaConteos.docs_archivo || 0);

    return [
      {
        codigo: 'M00',
        nombre: 'Ingresos y Egresos',
        etapa: 'Operativo',
        disponible: true,
        ruta: '/ingresos-egresos',
        metricas: {
          etiquetaPrincipal: 'Cuentas financieras',
          valorPrincipal: totalCuentas > 0 ? `${totalCuentas} cuenta(s)` : 'Sin registros',
          detalleSecundario: 'Finanzas operativas',
          estadoVacio: totalCuentas === 0,
        },
      },
      {
        codigo: 'M01',
        nombre: 'Gastos de Usuarios',
        etapa: 'Operativo',
        disponible: true,
        ruta: '/gastos-usuarios',
        metricas: {
          etiquetaPrincipal: 'Rendiciones pendientes',
          valorPrincipal: gastosPendientes > 0 ? `${gastosPendientes} por aprobar` : 'Al día',
          detalleSecundario: 'Flujo de aprobación',
          estadoVacio: gastosPendientes === 0,
        },
      },
      {
        codigo: 'M02',
        nombre: 'Asistencia Laboral',
        etapa: 'Operativo',
        disponible: true,
        ruta: '/asistencia',
        metricas: {
          etiquetaPrincipal: 'Marcas registradas hoy',
          valorPrincipal: marcasHoy > 0 ? `${marcasHoy} jornada(s)` : 'Sin marcas',
          detalleSecundario: 'Marcación manual web',
          estadoVacio: marcasHoy === 0,
        },
      },
      {
        codigo: 'M03',
        nombre: 'Depósito e Inventario',
        etapa: 'Operativo',
        disponible: true,
        ruta: '/inventario-deposito',
        metricas: {
          etiquetaPrincipal: 'Almacenes activos',
          valorPrincipal: totalAlmacenes > 0 ? `${totalAlmacenes} configurado(s)` : 'Sin configurar',
          detalleSecundario: totalAlmacenes > 0 ? 'Módulo activo' : 'Requiere configuración inicial',
          estadoVacio: totalAlmacenes === 0,
        },
      },
      {
        codigo: 'M04',
        nombre: 'Acceso al Depósito',
        etapa: 'Operativo',
        disponible: true,
        ruta: '/acceso-deposito',
        metricas: {
          etiquetaPrincipal: 'Visitas presentes en planta',
          valorPrincipal: presentes > 0 ? `${presentes} persona(s)/vehículo(s)` : 'Sin presentes',
          detalleSecundario: 'Bitácora de seguridad',
          estadoVacio: presentes === 0,
        },
      },
      {
        codigo: 'M05',
        nombre: 'Expedientes SUNAT',
        etapa: 'Siguiente sprint',
        disponible: true,
        ruta: '/expedientes-sunat',
        metricas: {
          etiquetaPrincipal: 'Expedientes en trámite',
          valorPrincipal: expedientesActivos > 0 ? `${expedientesActivos} activo(s)` : 'Sin expedientes',
          detalleSecundario: 'Mercancía inmovilizada',
          estadoVacio: expedientesActivos === 0,
        },
      },
      {
        codigo: 'M06',
        nombre: 'Archivo Documental',
        etapa: 'Siguiente sprint',
        disponible: true,
        ruta: '/archivo-documental',
        metricas: {
          etiquetaPrincipal: 'Documentos custodiados',
          valorPrincipal: docsArchivo > 0 ? `${docsArchivo} registro(s)` : 'Sin custodias',
          detalleSecundario: 'Custodia física y digital',
          estadoVacio: docsArchivo === 0,
        },
      },
      {
        codigo: 'M07',
        nombre: 'Clave SOL',
        etapa: 'Pendiente',
        disponible: false,
        ruta: '/pendientes/clave-sol',
        metricas: {
          etiquetaPrincipal: 'Estado del módulo',
          valorPrincipal: 'Pendiente de implementación',
          detalleSecundario: 'Integración SUNAT diferida',
          estadoVacio: true,
        },
      },
      {
        codigo: 'M08',
        nombre: 'Simplificadas',
        etapa: 'Pendiente',
        disponible: false,
        ruta: '/pendientes/simplificadas',
        metricas: {
          etiquetaPrincipal: 'Estado del módulo',
          valorPrincipal: 'Pendiente de implementación',
          detalleSecundario: 'Trámites DSI diferidos',
          estadoVacio: true,
        },
      },
    ];
    });
  }
}
