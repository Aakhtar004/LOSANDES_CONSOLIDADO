import { Module } from '@nestjs/common';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';
import { AlmacenesModule } from '@modulos/almacenes/almacenes.module';
import { IntegracionesIaModule } from '@modulos/integraciones-ia/integraciones-ia.module';
import { HerramientasAsistenteService } from './herramientas-asistente.service';
import { AsistenteLogisticoService } from './asistente-logistico.service';
import { AsistenteLogisticoController } from './asistente-logistico.controller';

@Module({
  imports: [AutenticacionModule, AlmacenesModule, IntegracionesIaModule],
  controllers: [AsistenteLogisticoController],
  providers: [HerramientasAsistenteService, AsistenteLogisticoService],
  exports: [HerramientasAsistenteService, AsistenteLogisticoService],
})
export class AsistenteLogisticoModule {}
