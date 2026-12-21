import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { FiltroExcepcionesGlobal } from './compartido/errores/filtro-excepciones';
import * as cookieParser from 'cookie-parser';
import * as express from 'express';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
  });

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));
  app.use(cookieParser());

  // Habilitar CORS para frontend web Next.js local o múltiples orígenes configurados
  const origenesRaw = process.env.WEB_ORIGEN || 'http://localhost:3000';
  const origenesPermitidos = origenesRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.enableCors({
    origin: origenesPermitidos.length <= 1 ? origenesPermitidos[0] || 'http://localhost:3000' : origenesPermitidos,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-organizacion-id', 'x-solicitud-id', 'Idempotency-Key', 'If-Match'],
  });

  // Prefijo global /api/v1
  app.setGlobalPrefix('api/v1');

  // Filtro global de excepciones
  app.useGlobalFilters(new FiltroExcepcionesGlobal());

  // Validación de DTOs global
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Habilitar ganchos de apagado ordenado del sistema operativo (SIGINT, SIGTERM)
  app.enableShutdownHooks();

  const puerto = process.env.PUERTO_API || 4000;
  await app.listen(puerto);
  logger.log(`API Gestión Operativa iniciada en http://127.0.0.1:${puerto}/api/v1`);
}
bootstrap();
