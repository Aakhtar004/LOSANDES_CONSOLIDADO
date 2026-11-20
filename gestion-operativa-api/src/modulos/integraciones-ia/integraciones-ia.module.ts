import { Module } from '@nestjs/common';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';
import { IntegracionesIaController } from './presentacion/integraciones-ia.controller';
import { IntegracionesIaService } from './infraestructura/integraciones-ia.service';
import { CatalogoAdaptadoresIaService } from './infraestructura/proveedores-ia.adaptadores';
import { OrquestadorProveedoresIaService } from './infraestructura/orquestador-proveedores-ia.service';
import { AIProviderRegistry } from './infraestructura/ai-provider-registry';
import { CatalogoModelosIA } from './infraestructura/catalogo-modelos-ia.service';

@Module({
  imports: [AutenticacionModule],
  controllers: [IntegracionesIaController],
  providers: [
    AIProviderRegistry,
    CatalogoModelosIA,
    CatalogoAdaptadoresIaService,
    IntegracionesIaService,
    OrquestadorProveedoresIaService,
  ],
  exports: [
    AIProviderRegistry,
    CatalogoModelosIA,
    CatalogoAdaptadoresIaService,
    IntegracionesIaService,
    OrquestadorProveedoresIaService,
  ],
})
export class IntegracionesIaModule {}
