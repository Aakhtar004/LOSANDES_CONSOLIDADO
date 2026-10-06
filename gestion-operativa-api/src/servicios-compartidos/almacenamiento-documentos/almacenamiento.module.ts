import { Module } from '@nestjs/common';
import { AlmacenamientoLocalService } from './almacenamiento-local.service';
import { DocumentosController } from './documentos.controller';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';

@Module({
  imports: [AutenticacionModule],
  controllers: [DocumentosController],
  providers: [AlmacenamientoLocalService],
  exports: [AlmacenamientoLocalService],
})
export class AlmacenamientoModule {}
