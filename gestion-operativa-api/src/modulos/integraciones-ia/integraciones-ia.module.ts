import { Module } from '@nestjs/common';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';
import { CatalogoAdaptadoresIaService } from './infraestructura/proveedores-ia.adaptadores';
import { IntegracionesIaService } from './infraestructura/integraciones-ia.service';
import { IntegracionesIaController } from './presentacion/integraciones-ia.controller';

@Module({
  imports: [AutenticacionModule],
  controllers: [IntegracionesIaController],
  providers: [CatalogoAdaptadoresIaService, IntegracionesIaService],
  exports: [CatalogoAdaptadoresIaService, IntegracionesIaService],
})
export class IntegracionesIaModule {}

