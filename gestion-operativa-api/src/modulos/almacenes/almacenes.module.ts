import { Module } from '@nestjs/common';
import { AlmacenesController } from './presentacion/almacenes.controller';
import { PlanoController } from './presentacion/plano.controller';
import { AlmacenesRepositorio } from './infraestructura/almacenes.repositorio';
import { PlanoRepositorio } from './infraestructura/plano.repositorio';
import {
  ListarAlmacenesCasoUso,
  CrearAlmacenCasoUso,
  ActualizarAlmacenCasoUso,
  EliminarAlmacenCasoUso,
  GestionarPisosCasoUso,
  GestionarCuadrantesCadCasoUso,
} from './aplicacion/listar-almacenes.caso-uso';
import {
  ObtenerPlanoCompletoCasoUso,
  ListarVersionesPlanoCasoUso,
  CrearNuevaRevisionPlanoCasoUso,
  SincronizarPlanoCasoUso,
  ValidarPlanoCasoUso,
  PublicarPlanoCasoUso,
  GestionarEntidadesEspacialesCasoUso,
} from './aplicacion/gestionar-plano.caso-uso';
import { ValidadorEspacialService } from './dominio/validador-espacial.service';
import { InteligenciaEspacialService } from './aplicacion/inteligencia-espacial.service';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';

@Module({
  imports: [AutenticacionModule],
  controllers: [AlmacenesController, PlanoController],
  providers: [
    AlmacenesRepositorio,
    PlanoRepositorio,
    ValidadorEspacialService,
    InteligenciaEspacialService,
    ListarAlmacenesCasoUso,
    CrearAlmacenCasoUso,
    ActualizarAlmacenCasoUso,
    EliminarAlmacenCasoUso,
    GestionarPisosCasoUso,
    GestionarCuadrantesCadCasoUso,
    ObtenerPlanoCompletoCasoUso,
    ListarVersionesPlanoCasoUso,
    CrearNuevaRevisionPlanoCasoUso,
    SincronizarPlanoCasoUso,
    ValidarPlanoCasoUso,
    PublicarPlanoCasoUso,
    GestionarEntidadesEspacialesCasoUso,
  ],
  exports: [
    AlmacenesRepositorio,
    PlanoRepositorio,
    ValidadorEspacialService,
    InteligenciaEspacialService,
    ListarAlmacenesCasoUso,
    ObtenerPlanoCompletoCasoUso,
  ],
})
export class AlmacenesModule {}
