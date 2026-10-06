import { Module } from '@nestjs/common';
import { InicioController } from './presentacion/inicio.controller';
import { ObtenerResumenInicioCasoUso } from './aplicacion/obtener-resumen.caso-uso';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';

@Module({
  imports: [AutenticacionModule],
  controllers: [InicioController],
  providers: [ObtenerResumenInicioCasoUso],
  exports: [ObtenerResumenInicioCasoUso],
})
export class InicioModule {}
