import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './infraestructura/base-datos/database.module';
import { AutenticacionModule } from './modulos/autenticacion/autenticacion.module';
import { AuditoriaModule } from './modulos/auditoria/auditoria.module';
import { NotificacionesModule } from './modulos/notificaciones/notificaciones.module';
import { AlmacenesModule } from './modulos/almacenes/almacenes.module';
import { InicioModule } from './modulos/inicio/inicio.module';
import { InventariosModule } from './modulos/inventarios/inventarios.module';
import { FinanzasModule } from './modulos/finanzas/finanzas.module';
import { GastosModule } from './modulos/gastos/gastos.module';
import { AsistenciaModule } from './modulos/asistencia/asistencia.module';
import { ControlAccesoModule } from './modulos/control-acceso/control-acceso.module';
import { ExpedientesModule } from './modulos/expedientes/expedientes.module';
import { ArchivoModule } from './modulos/archivo/archivo.module';
import { AlmacenamientoModule } from './servicios-compartidos/almacenamiento-documentos/almacenamiento.module';
import { IntegracionesIaModule } from './modulos/integraciones-ia/integraciones-ia.module';
import { AsistenteLogisticoModule } from './modulos/asistente-logistico/asistente-logistico.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    AutenticacionModule,
    AuditoriaModule,
    NotificacionesModule,
    AlmacenesModule,
    InventariosModule,
    FinanzasModule,
    GastosModule,
    AsistenciaModule,
    ControlAccesoModule,
    ExpedientesModule,
    ArchivoModule,
    InicioModule,
    AlmacenamientoModule,
    IntegracionesIaModule,
    AsistenteLogisticoModule,
  ],
})
export class AppModule {}
