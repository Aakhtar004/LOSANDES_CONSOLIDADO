import { Module, Global } from '@nestjs/common';
import { DatabaseProvider } from './database.provider';
import { ContextoTransaccionalService } from './contexto-transaccional.service';

@Global()
@Module({
  providers: [DatabaseProvider, ContextoTransaccionalService],
  exports: [DatabaseProvider, ContextoTransaccionalService],
})
export class DatabaseModule {}
