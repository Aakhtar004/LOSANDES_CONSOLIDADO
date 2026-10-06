import { Module } from '@nestjs/common';
import { AlmacenesController } from './presentacion/almacenes.controller';
import { AlmacenesRepositorio } from './infraestructura/almacenes.repositorio';
import { ListarAlmacenesCasoUso, CrearAlmacenCasoUso } from './aplicacion/listar-almacenes.caso-uso';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';

@Module({
  imports: [AutenticacionModule],
  controllers: [AlmacenesController],
  providers: [AlmacenesRepositorio, ListarAlmacenesCasoUso, CrearAlmacenCasoUso],
  exports: [AlmacenesRepositorio, ListarAlmacenesCasoUso],
})
export class AlmacenesModule {}
