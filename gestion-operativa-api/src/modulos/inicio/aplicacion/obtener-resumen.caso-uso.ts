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

      // 1. M03 Depósito - Contar almacenes y ocupación
      const resAlm = await cliente.query(
        `SELECT count(*) AS total_almacenes FROM operacion.almacenes WHERE organizacion_id = $1 AND esta_activo = true`,
        [orgId],
      );
      const totalAlmacenes = parseInt(resAlm.rows[0]?.total_almacenes || '0', 10);

      // 2. M00 Finanzas - Saldo total
      const resFin = await cliente.query(
        `SELECT count(*) AS total_cuentas FROM operacion.cuentas_financieras WHERE organizacion_id = $1 AND esta_activo = true`,
        [orgId],
      );
      const totalCuentas = parseInt(resFin.rows[0]?.total_cuentas || '0', 10);

      // 3. M01 Gastos - Gastos pendientes
      const resGastos = await cliente.query(
        `SELECT count(*) AS pendientes FROM operacion.gastos_usuarios WHERE organizacion_id = $1 AND estado = 'enviado'`,
        [orgId],
      );
      const gastosPendientes = parseInt(resGastos.rows[0]?.pendientes || '0', 10);

      // 4. M02 Asistencia - Marcas de hoy
      const resAsis = await cliente.query(
        `SELECT count(*) AS marcas_hoy FROM operacion.jornadas_asistencia WHERE organizacion_id = $1 AND fecha_laboral = CURRENT_DATE`,
        [orgId],
      );
      const marcasHoy = parseInt(resAsis.rows[0]?.marcas_hoy || '0', 10);

      // 5. M04 Accesos - Presentes ahora
      const resAcc = await cliente.query(
        `SELECT count(*) AS presentes FROM operacion.visitas_deposito WHERE organizacion_id = $1 AND fecha_salida IS NULL`,
        [orgId],
      );
      const presentes = parseInt(resAcc.rows[0]?.presentes || '0', 10);

      // 6. M05 Expedientes - Activos
      const resExp = await cliente.query(
        `SELECT count(*) AS activos FROM operacion.expedientes_aduaneros WHERE organizacion_id = $1 AND estado IN ('abierto', 'en_revision')`,
        [orgId],
      );
      const expedientesActivos = parseInt(resExp.rows[0]?.activos || '0', 10);

      // 7. M06 Archivo - Documentos custodiados
      const resArch = await cliente.query(
        `SELECT count(*) AS total_docs FROM operacion.registros_archivo WHERE organizacion_id = $1 AND estado IN ('disponible', 'en_prestamo')`,
        [orgId],
      );
      const docsArchivo = parseInt(resArch.rows[0]?.total_docs || '0', 10);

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
