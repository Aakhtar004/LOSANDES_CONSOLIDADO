import { Module } from '@nestjs/common';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';
import { IntegracionesIaController } from './presentacion/integraciones-ia.controller';
import { IntegracionesIaService } from './infraestructura/integraciones-ia.service';
import { CatalogoAdaptadoresIaService } from './infraestructura/proveedores-ia.adaptadores';
import { OrquestadorProveedoresIaService } from './infraestructura/orquestador-proveedores-ia.service';

@Module({
  imports: [AutenticacionModule],
  controllers: [IntegracionesIaController],
  providers: [
    CatalogoAdaptadoresIaService,
    IntegracionesIaService,
    OrquestadorProveedoresIaService,
  ],
  exports: [
    CatalogoAdaptadoresIaService,
    IntegracionesIaService,
    OrquestadorProveedoresIaService,
  ],
})
export class IntegracionesIaModule {}
