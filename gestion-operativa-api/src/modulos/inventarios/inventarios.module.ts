import { Module } from '@nestjs/common';
import { InventariosController } from './presentacion/inventarios.controller';
import { InventariosRepositorio } from './infraestructura/inventarios.repositorio';
import {
  GestionarMaestrosInventarioCasoUso,
  GestionarMovimientosInventarioCasoUso,
  GestionarBloqueosInventarioCasoUso,
  ConsultarExistenciasCasoUso,
} from './aplicacion/gestionar-inventarios.caso-uso';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';
import { AlmacenesModule } from '@modulos/almacenes/almacenes.module';

@Module({
  imports: [AutenticacionModule, AlmacenesModule],
  controllers: [InventariosController],
  providers: [
    InventariosRepositorio,
    GestionarMaestrosInventarioCasoUso,
    GestionarMovimientosInventarioCasoUso,
    GestionarBloqueosInventarioCasoUso,
    ConsultarExistenciasCasoUso,
  ],
  exports: [
    InventariosRepositorio,
    GestionarMaestrosInventarioCasoUso,
    GestionarMovimientosInventarioCasoUso,
    GestionarBloqueosInventarioCasoUso,
    ConsultarExistenciasCasoUso,
  ],
})
export class InventariosModule {}
