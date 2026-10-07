import { Module } from '@nestjs/common';
import { FinanzasController } from './presentacion/finanzas.controller';
import { FinanzasRepositorio } from './infraestructura/finanzas.repositorio';
import {
  GestionarCategoriasFinancierasCasoUso,
  GestionarCuentasFinancierasCasoUso,
  GestionarMovimientosFinancierosCasoUso,
  ConsultarBalanceFinancieroCasoUso,
} from './aplicacion/gestionar-finanzas.caso-uso';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';

@Module({
  imports: [AutenticacionModule],
  controllers: [FinanzasController],
  providers: [
    FinanzasRepositorio,
    GestionarCategoriasFinancierasCasoUso,
    GestionarCuentasFinancierasCasoUso,
    GestionarMovimientosFinancierosCasoUso,
    ConsultarBalanceFinancieroCasoUso,
  ],
  exports: [
    FinanzasRepositorio,
    GestionarCategoriasFinancierasCasoUso,
    GestionarCuentasFinancierasCasoUso,
    GestionarMovimientosFinancierosCasoUso,
    ConsultarBalanceFinancieroCasoUso,
  ],
})
export class FinanzasModule {}
