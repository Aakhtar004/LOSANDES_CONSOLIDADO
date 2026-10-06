import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { NotificacionesRepositorio } from '../infraestructura/notificaciones.repositorio';

@Injectable()
export class ProcesadorOutboxService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ProcesadorOutboxService.name);
  private intervaloId: NodeJS.Timeout | null = null;
  private estaEjecutando: boolean = false;

  constructor(private readonly repositorio: NotificacionesRepositorio) {}

  onModuleInit() {
    // Iniciar sondeo local cada 5 segundos
    this.intervaloId = setInterval(() => this.procesarLoteOutbox(), 5000);
    this.logger.log('Procesador Outbox de notificaciones iniciado (intervalo: 5s)');
  }

  onModuleDestroy() {
    if (this.intervaloId) {
      clearInterval(this.intervaloId);
    }
  }

  async procesarLoteOutbox() {
    if (this.estaEjecutando) return;
    this.estaEjecutando = true;

    try {
      const eventos = await this.repositorio.obtenerEventosOutboxPendientes(15);
      for (const ev of eventos) {
        try {
          const destinatarios = await this.repositorio.obtenerUsuariosDestinatariosModulo(
            ev.organizacionId,
            ev.modulo,
          );
          await this.repositorio.despacharEventoOutbox(ev, destinatarios);
          this.logger.log(`Evento outbox despachado: [${ev.modulo}] ${ev.titulo} a ${destinatarios.length} destinatarios`);
        } catch (err: any) {
          this.logger.error(`Error despachando evento outbox ${ev.id}: ${err.message}`);
        }
      }
    } catch (err: any) {
      this.logger.error(`Error consultando eventos outbox pendientes: ${err.message}`);
    } finally {
      this.estaEjecutando = false;
    }
  }
}
