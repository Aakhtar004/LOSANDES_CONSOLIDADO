import { Module } from '@nestjs/common';
import { GastosController } from './presentacion/gastos.controller';
import { GastosRepositorio } from './infraestructura/gastos.repositorio';
import { GestionarGastosCasoUso } from './aplicacion/gestionar-gastos.caso-uso';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';

@Module({
  imports: [AutenticacionModule],
  controllers: [GastosController],
  providers: [GastosRepositorio, GestionarGastosCasoUso],
  exports: [GastosRepositorio, GestionarGastosCasoUso],
})
export class GastosModule {}
