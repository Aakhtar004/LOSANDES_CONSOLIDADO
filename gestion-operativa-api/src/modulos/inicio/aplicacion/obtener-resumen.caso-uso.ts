import { Injectable } from '@nestjs/common';
import { DatabaseProvider } from '@infraestructura/base-datos/database.provider';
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
  constructor(private readonly db: DatabaseProvider) {}

  async ejecutar(contexto: ContextoUsuario): Promise<ResumenModulo[]> {
    const orgId = contexto.organizacionId;

    // 1. M03 Depósito - Contar almacenes y ocupación
    const sqlAlmacenes = `
      SELECT count(*) AS total_almacenes
      FROM operacion.almacenes
      WHERE organizacion_id = $1 AND esta_activo = true
    `;
    const resAlm = await this.db.ejecutarOperativo<{ total_almacenes: string }>(sqlAlmacenes, [orgId]);
    const totalAlmacenes = parseInt(resAlm[0]?.total_almacenes || '0', 10);

    // 2. M00 Finanzas - Saldo total
    const sqlFinanzas = `
      SELECT count(*) AS total_cuentas
      FROM operacion.cuentas_financieras
      WHERE organizacion_id = $1 AND esta_activo = true
    `;
    const resFin = await this.db.ejecutarOperativo<{ total_cuentas: string }>(sqlFinanzas, [orgId]);
    const totalCuentas = parseInt(resFin[0]?.total_cuentas || '0', 10);

    // 3. M01 Gastos - Gastos pendientes
    const sqlGastos = `
      SELECT count(*) AS pendientes
      FROM operacion.gastos_usuarios
      WHERE organizacion_id = $1 AND estado = 'enviado'
    `;
    const resGastos = await this.db.ejecutarOperativo<{ pendientes: string }>(sqlGastos, [orgId]);
    const gastosPendientes = parseInt(resGastos[0]?.pendientes || '0', 10);

    // 4. M02 Asistencia - Marcas de hoy
    const sqlAsistencia = `
      SELECT count(*) AS marcas_hoy
      FROM operacion.jornadas_asistencia
      WHERE organizacion_id = $1 AND fecha_laboral = CURRENT_DATE
    `;
    const resAsis = await this.db.ejecutarOperativo<{ marcas_hoy: string }>(sqlAsistencia, [orgId]);
    const marcasHoy = parseInt(resAsis[0]?.marcas_hoy || '0', 10);

    // 5. M04 Accesos - Presentes ahora
    const sqlAccesos = `
      SELECT count(*) AS presentes
      FROM operacion.visitas_deposito
      WHERE organizacion_id = $1 AND fecha_salida IS NULL
    `;
    const resAcc = await this.db.ejecutarOperativo<{ presentes: string }>(sqlAccesos, [orgId]);
    const presentes = parseInt(resAcc[0]?.presentes || '0', 10);

    // 6. M05 Expedientes - Activos
    const sqlExp = `
      SELECT count(*) AS activos
      FROM operacion.expedientes_aduaneros
      WHERE organizacion_id = $1 AND estado IN ('abierto', 'en_revision')
    `;
    const resExp = await this.db.ejecutarOperativo<{ activos: string }>(sqlExp, [orgId]);
    const expedientesActivos = parseInt(resExp[0]?.activos || '0', 10);

    // 7. M06 Archivo - Documentos custodiados
    const sqlArch = `
      SELECT count(*) AS total_docs
      FROM operacion.registros_archivo
      WHERE organizacion_id = $1 AND estado IN ('disponible', 'en_prestamo')
    `;
    const resArch = await this.db.ejecutarOperativo<{ total_docs: string }>(sqlArch, [orgId]);
    const docsArchivo = parseInt(resArch[0]?.total_docs || '0', 10);

    return [
      {
        codigo: 'M03',
        nombre: 'Depósito e Inventario',
        etapa: 'Sprint 1',
        disponible: true,
        ruta: '/inventario-deposito',
        metricas: {
          etiquetaPrincipal: 'Almacenes activos',
          valorPrincipal: totalAlmacenes > 0 ? `${totalAlmacenes} configurado(s)` : 'Sin configurar',
          detalleSecundario: totalAlmacenes > 0 ? 'Módulo prioritario activo' : 'Requiere configuración inicial',
          estadoVacio: totalAlmacenes === 0,
        },
      },
      {
        codigo: 'M00',
        nombre: 'Ingresos y Egresos',
        etapa: 'Sprint 1',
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
        etapa: 'Sprint 1',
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
        etapa: 'Sprint 1',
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
        codigo: 'M04',
        nombre: 'Acceso al Depósito',
        etapa: 'Sprint 1',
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
  }
}
