import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import {
  CatalogoAdaptadoresIaService,
  CodigoProveedorIa,
  MensajeChatIa,
  TipoErrorProveedorIa,
} from './proveedores-ia.adaptadores';
import {
  IntegracionesIaService,
  ConfiguracionCredencialIaDto,
  EstadoSaludCredencialIa,
  FuncionalidadIa,
} from './integraciones-ia.service';

export interface PasoTrazaFailoverIa {
  configuracionId: string;
  alias: string;
  proveedor: CodigoProveedorIa;
  modelo: string | null;
  prioridad: number;
  resultado: 'exitoso' | 'recuperado' | 'failover' | 'omitido' | 'error_solicitud';
  motivo: string;
  latenciaMs?: number;
}

export interface ResultadoOrquestacionChatIa {
  ok: boolean;
  usarModoDeterministico: boolean;
  proveedor?: CodigoProveedorIa;
  nombreProveedor?: string;
  configuracionId?: string;
  aliasConfiguracion?: string;
  modeloUtilizado?: string;
  prioridadUtilizada?: number;
  prioridadInicialIntentada?: number;
  texto?: string;
  tokensEntrada: number;
  tokensSalida: number;
  costoEstimadoUsd: number;
  latenciaMs: number;
  huboFailover: boolean;
  huboRecuperacion: boolean;
  trazaFailover: PasoTrazaFailoverIa[];
  motivoFallback?: string;
  motivoFallbackSanitizado?: string;
}

interface EstadoCircuitBreakerCred {
  estado: 'cerrado' | 'abierto' | 'semiabierto';
  fallosConsecutivos: number;
  abiertoHastaMs: number;
}

@Injectable()
export class OrquestadorProveedoresIaService {
  // Mutex liviano por organización para evaluar presupuestos/límites y concurrencia atómicamente antes de invocar red externa
  private readonly mutexPorOrganizacion = new Map<string, Promise<void>>();
  private readonly reservasEnVueloPorCred = new Map<string, number>();
  private readonly circuitBreakerPorCred = new Map<string, EstadoCircuitBreakerCred>();

  constructor(
    private readonly integracionesIa: IntegracionesIaService,
    private readonly catalogo: CatalogoAdaptadoresIaService,
  ) {}

  private actualizarCircuitBreaker(credencialId: string, exito: boolean, esTransitorio = false) {
    const prev = this.circuitBreakerPorCred.get(credencialId) || {
      estado: 'cerrado' as const,
      fallosConsecutivos: 0,
      abiertoHastaMs: 0,
    };
    if (exito) {
      this.circuitBreakerPorCred.set(credencialId, {
        estado: 'cerrado',
        fallosConsecutivos: 0,
        abiertoHastaMs: 0,
      });
      return;
    }
    const fallos = esTransitorio ? prev.fallosConsecutivos + 1 : prev.fallosConsecutivos;
    if (fallos >= 3) {
      this.circuitBreakerPorCred.set(credencialId, {
        estado: 'abierto',
        fallosConsecutivos: fallos,
        abiertoHastaMs: Date.now() + 30000,
      });
    } else {
      this.circuitBreakerPorCred.set(credencialId, {
        estado: 'cerrado',
        fallosConsecutivos: fallos,
        abiertoHastaMs: 0,
      });
    }
  }

  private async ejecutarEnMutexOrganizacion<T>(
    organizacionId: string,
    fn: () => Promise<T>,
  ): Promise<T> {
    const anterior = this.mutexPorOrganizacion.get(organizacionId) || Promise.resolve();
    let liberar!: () => void;
    const turnoActual = new Promise<void>((res) => {
      liberar = res;
    });
    this.mutexPorOrganizacion.set(organizacionId, anterior.then(() => turnoActual));

    await anterior;
    try {
      return await fn();
    } finally {
      liberar();
    }
  }

  private evaluarLimitesLocales(cfg: ConfiguracionCredencialIaDto): {
    permitido: boolean;
    motivo?: string;
    alertaUmbral?: string;
  } {
    const ahoraIso = new Date().toISOString();
    const hoyStr = ahoraIso.slice(0, 10);
    const mesStr = ahoraIso.slice(0, 7);

    const enVuelo = this.reservasEnVueloPorCred.get(cfg.id) || 0;
    const solHoy =
      (cfg.consumo.fechaUltimaSolicitudDia === hoyStr ? cfg.consumo.solicitudesHoy : 0) + enVuelo;
    const solMes =
      (cfg.consumo.fechaUltimoMes === mesStr ? cfg.consumo.solicitudesMes : 0) + enVuelo;
    const solTotal = cfg.consumo.solicitudesRealizadas + enVuelo;
    const tokensTotal = cfg.consumo.tokensEntrada + cfg.consumo.tokensSalida;
    const costoActual = cfg.consumo.costoEstimadoAcumuladoUsd;

    const lim = cfg.limites;
    const parada = lim.paradaEstrictaPresupuesto !== false;
    const umbralPct = Number(lim.umbralAdvertenciaPorcentaje ?? 80);

    if (lim.limiteDiarioSolicitudes && solHoy >= lim.limiteDiarioSolicitudes) {
      if (parada) {
        return {
          permitido: false,
          motivo: `Límite diario local alcanzado (${solHoy}/${lim.limiteDiarioSolicitudes} solicitudes).`,
        };
      }
    }

    if (lim.limiteMensualSolicitudes && solMes >= lim.limiteMensualSolicitudes) {
      if (parada) {
        return {
          permitido: false,
          motivo: `Límite mensual local alcanzado (${solMes}/${lim.limiteMensualSolicitudes} solicitudes).`,
        };
      }
    }

    if (lim.solicitudesMaximasTotal && solTotal >= lim.solicitudesMaximasTotal) {
      if (parada) {
        return {
          permitido: false,
          motivo: `Límite máximo total de solicitudes alcanzado (${solTotal}/${lim.solicitudesMaximasTotal}).`,
        };
      }
    }

    if (lim.tokensMaximosTotal && tokensTotal >= lim.tokensMaximosTotal) {
      if (parada) {
        return {
          permitido: false,
          motivo: `Límite local de tokens alcanzado (${tokensTotal}/${lim.tokensMaximosTotal}).`,
        };
      }
    }

    if (lim.presupuestoMaximoUsd && lim.presupuestoMaximoUsd > 0) {
      const pctUsd = (costoActual / lim.presupuestoMaximoUsd) * 100;
      if (costoActual >= lim.presupuestoMaximoUsd && parada) {
        return {
          permitido: false,
          motivo: `Presupuesto estimado local agotado ($${costoActual.toFixed(4)} / $${lim.presupuestoMaximoUsd.toFixed(2)} USD).`,
        };
      }
      if (pctUsd >= umbralPct) {
        return {
          permitido: true,
          alertaUmbral: `Consumo estimado al ${pctUsd.toFixed(1)}% del presupuesto local ($${costoActual.toFixed(4)} de $${lim.presupuestoMaximoUsd.toFixed(2)} USD).`,
        };
      }
    }

    if (lim.limiteDiarioSolicitudes && solHoy / lim.limiteDiarioSolicitudes >= umbralPct / 100) {
      return {
        permitido: true,
        alertaUmbral: `Consumo diario al ${Math.round((solHoy / lim.limiteDiarioSolicitudes) * 100)}% (${solHoy}/${lim.limiteDiarioSolicitudes}).`,
      };
    }

    return { permitido: true };
  }

  private calcularCostoEstimadoUsd(
    cfg: ConfiguracionCredencialIaDto,
    modeloId: string,
    tokensEntrada: number,
    tokensSalida: number,
  ): number {
    const info = cfg.modelosDisponibles.find((m) => m.id === modeloId);
    const precioIn = info?.costoEntradaPorMillonUsd ?? 0.5;
    const precioOut = info?.costoSalidaPorMillonUsd ?? 1.5;
    const costo = (tokensEntrada / 1_000_000) * precioIn + (tokensSalida / 1_000_000) * precioOut;
    return Number(costo.toFixed(6));
  }

  private mapearTipoErrorASalud(
    tipo: TipoErrorProveedorIa,
    limites: ConfiguracionCredencialIaDto['limites'],
  ): {
    estadoSalud: EstadoSaludCredencialIa;
    enfriamientoSegundos: number | null;
    tipoAlertaOutbox?: string;
    severidadOutbox?: 'advertencia' | 'error' | 'critica';
  } {
    switch (tipo) {
      case 'credencial_invalida':
      case 'sin_permisos':
        return {
          estadoSalud: 'credencial_invalida',
          enfriamientoSegundos: null,
          tipoAlertaOutbox: 'ia_credencial_invalida',
          severidadOutbox: 'error',
        };
      case 'cuota_agotada':
        return {
          estadoSalud: 'cuota_agotada_confirmada',
          enfriamientoSegundos: 3600,
          tipoAlertaOutbox: 'ia_cuota_agotada',
          severidadOutbox: 'critica',
        };
      case 'limite_temporal':
        return {
          estadoSalud: 'limite_temporal_alcanzado',
          enfriamientoSegundos: limites.enfriamientoSegundosRateLimit ?? 30,
          tipoAlertaOutbox: 'ia_limite_temporal',
          severidadOutbox: 'advertencia',
        };
      case 'modelo_incompatible':
        return {
          estadoSalud: 'modelo_incompatible',
          enfriamientoSegundos: null,
          tipoAlertaOutbox: 'ia_modelo_incompatible',
          severidadOutbox: 'advertencia',
        };
      case 'servicio_indisponible':
      case 'timeout_red':
        return {
          estadoSalud: 'en_recuperacion',
          enfriamientoSegundos: 45,
          tipoAlertaOutbox: 'ia_servicio_indisponible',
          severidadOutbox: 'advertencia',
        };
      default:
        return {
          estadoSalud: 'disponible',
          enfriamientoSegundos: null,
        };
    }
  }

  /**
   * Ejecuta una consulta conversacional del Asistente Logístico en estricto orden de prioridad (1..N),
   * con reserva atómica de cuota/presupuesto, failover por modelos alternos y credenciales secundarias,
   * recuperación automática tras expirar enfriamiento, y degradación controlada a Modo A determinístico.
   */
  async ejecutarChatConFailover(
    contexto: ContextoUsuario,
    params: {
      mensajes: MensajeChatIa[];
      funcionalidad?: FuncionalidadIa;
      temperatura?: number;
      maxTokens?: number;
      credencialIdPreferida?: string;
    },
  ): Promise<ResultadoOrquestacionChatIa> {
    const funcionalidad: FuncionalidadIa = params.funcionalidad || 'chatbot';
    const candidatasBase = await this.integracionesIa.obtenerCredencialesElegiblesOrdenadas(
      contexto,
      funcionalidad,
    );

    if (candidatasBase.length === 0) {
      return {
        ok: false,
        usarModoDeterministico: true,
        tokensEntrada: 0,
        tokensSalida: 0,
        costoEstimadoUsd: 0,
        latenciaMs: 0,
        huboFailover: false,
        huboRecuperacion: false,
        trazaFailover: [],
        motivoFallback:
          'No existen credenciales de IA activas autorizadas para el asistente; se respondió con el motor estructurado local.',
        motivoFallbackSanitizado:
          'Sin proveedores de IA externos activos autorizados para el asistente.',
      };
    }

    const ordenadas = [...candidatasBase];
    if (params.credencialIdPreferida) {
      ordenadas.sort((a, b) => {
        if (a.config.id === params.credencialIdPreferida) return -1;
        if (b.config.id === params.credencialIdPreferida) return 1;
        return a.config.prioridad - b.config.prioridad;
      });
    }

    const traza: PasoTrazaFailoverIa[] = [];
    let huboFailover = false;
    let politicaBloqueoOtroProveedor: string | null = null;
    let failoverBloqueadoPorPolitica = false;
    const prioridadInicialIntentada = ordenadas[0]?.config.prioridad ?? 1;
    let ultimoTipoErrorSanitizado: TipoErrorProveedorIa | 'cooldown' | 'presupuesto' | null = null;
    const ahoraMs = Date.now();

    for (let idx = 0; idx < ordenadas.length; idx++) {
      const { config: cfg, apiKeyPlana } = ordenadas[idx];

      if (politicaBloqueoOtroProveedor && cfg.proveedor !== politicaBloqueoOtroProveedor) {
        traza.push({
          configuracionId: cfg.id,
          alias: cfg.alias,
          proveedor: cfg.proveedor,
          modelo: cfg.modeloPrincipal,
          prioridad: cfg.prioridad,
          resultado: 'omitido',
          motivo: `Omitida porque la prioridad principal restringió el failover únicamente a «${politicaBloqueoOtroProveedor}».`,
        });
        continue;
      }

      let estabaEnRecuperacion = false;

      // 0) Circuit Breaker transitorio
      const cb = this.circuitBreakerPorCred.get(cfg.id);
      if (cb?.estado === 'abierto') {
        if (cb.abiertoHastaMs > ahoraMs) {
          ultimoTipoErrorSanitizado = ultimoTipoErrorSanitizado || 'servicio_indisponible';
          traza.push({
            configuracionId: cfg.id,
            alias: cfg.alias,
            proveedor: cfg.proveedor,
            modelo: cfg.modeloPrincipal,
            prioridad: cfg.prioridad,
            resultado: 'omitido',
            motivo: `Circuit Breaker abierto (${cb.fallosConsecutivos} fallos transitorios consecutivos).`,
          });
          if (cfg.permitirFailoverHaciaOtrosProveedores === false) {
            politicaBloqueoOtroProveedor = cfg.proveedor;
            failoverBloqueadoPorPolitica = true;
          } else {
            huboFailover = true;
          }
          continue;
        }
        cb.estado = 'semiabierto';
        estabaEnRecuperacion = true;
      }

      // 1) Evaluar estado de salud y ventana de enfriamiento
      if (cfg.estadoSalud === 'credencial_invalida' || cfg.estadoSalud === 'deshabilitado') {
        ultimoTipoErrorSanitizado = ultimoTipoErrorSanitizado || 'credencial_invalida';
        traza.push({
          configuracionId: cfg.id,
          alias: cfg.alias,
          proveedor: cfg.proveedor,
          modelo: cfg.modeloPrincipal,
          prioridad: cfg.prioridad,
          resultado: 'omitido',
          motivo: `Omitida por estado «${cfg.estadoSalud}».`,
        });
        if (cfg.permitirFailoverHaciaOtrosProveedores === false) {
          politicaBloqueoOtroProveedor = cfg.proveedor;
          failoverBloqueadoPorPolitica = true;
        } else {
          huboFailover = true;
        }
        continue;
      }

      if (
        cfg.estadoSalud === 'limite_temporal_alcanzado' ||
        cfg.estadoSalud === 'en_recuperacion' ||
        cfg.estadoSalud === 'cuota_agotada_confirmada' ||
        cfg.estadoSalud === 'servicio_indisponible' ||
        cfg.estadoSalud === 'error_conexion'
      ) {
        const expiraMs = cfg.enfriamientoHastaIso ? new Date(cfg.enfriamientoHastaIso).getTime() : 0;
        if (expiraMs > ahoraMs) {
          const restSeg = Math.ceil((expiraMs - ahoraMs) / 1000);
          ultimoTipoErrorSanitizado =
            ultimoTipoErrorSanitizado ||
            (cfg.estadoSalud === 'cuota_agotada_confirmada' ? 'cuota_agotada' : 'cooldown');
          traza.push({
            configuracionId: cfg.id,
            alias: cfg.alias,
            proveedor: cfg.proveedor,
            modelo: cfg.modeloPrincipal,
            prioridad: cfg.prioridad,
            resultado: 'omitido',
            motivo: `En enfriamiento (${cfg.estadoSalud}) durante ${restSeg}s restantes.`,
          });
          if (cfg.permitirFailoverHaciaOtrosProveedores === false) {
            politicaBloqueoOtroProveedor = cfg.proveedor;
            failoverBloqueadoPorPolitica = true;
          } else {
            huboFailover = true;
          }
          continue;
        }
        // Ventana de enfriamiento vencida -> intentar recuperación automática respetando la prioridad
        estabaEnRecuperacion = true;
        this.integracionesIa.actualizarRuntimeConfig(contexto.organizacionId, cfg.id, {
          estadoSalud: 'en_recuperacion',
        });
      }

      // 2) Reserva atómica bajo mutex por organización (presupuesto + concurrencia)
      const reserva = await this.ejecutarEnMutexOrganizacion(contexto.organizacionId, async () => {
        const maxConcurrencia = Math.max(1, Number(cfg.limites.limiteConcurrencia ?? 5));
        const prev = this.reservasEnVueloPorCred.get(cfg.id) || 0;
        if (prev >= maxConcurrencia) {
          return {
            reservado: false,
            motivo: `Límite de concurrencia alcanzado en «${cfg.alias}» (${prev}/${maxConcurrencia} solicitudes en vuelo).`,
          };
        }
        const evalLim = this.evaluarLimitesLocales(cfg);
        if (!evalLim.permitido) {
          return { reservado: false, motivo: evalLim.motivo || 'Límite local alcanzado.' };
        }
        this.reservasEnVueloPorCred.set(cfg.id, prev + 1);
        return { reservado: true, alertaUmbral: evalLim.alertaUmbral };
      });

      if (!reserva.reservado) {
        ultimoTipoErrorSanitizado = ultimoTipoErrorSanitizado || 'presupuesto';
        this.integracionesIa.actualizarRuntimeConfig(contexto.organizacionId, cfg.id, {
          estadoSalud: 'presupuesto_local_alcanzado',
          ultimoError: reserva.motivo,
        });
        this.integracionesIa.registrarEventoRuntime(contexto.organizacionId, {
          id: crypto.randomUUID(),
          fechaIso: new Date().toISOString(),
          categoria: 'operativo',
          tipoEvento: 'LIMITE_LOCAL_ALCANZADO',
          configuracionId: cfg.id,
          aliasConfiguracion: cfg.alias,
          proveedor: cfg.proveedor,
          modelo: cfg.modeloPrincipal || undefined,
          actorId: contexto.usuarioId,
          actorNombre: contexto.nombreCompleto || contexto.correo,
          resultado: 'bloqueado',
          detalle: reserva.motivo || 'Límite local alcanzado.',
        });
        await this.integracionesIa.emitirAlertaOutboxIa(contexto.organizacionId, {
          tipoEvento: 'ia_presupuesto_local_alcanzado',
          severidad: 'advertencia',
          titulo: `Límite local alcanzado en «${cfg.alias}»`,
          mensaje: reserva.motivo || 'Se alcanzó el límite configurado.',
          claveDeduplicacion: `limite-local-${cfg.id}`,
          entidadClave: { configuracionId: cfg.id, proveedor: cfg.proveedor },
        });
        traza.push({
          configuracionId: cfg.id,
          alias: cfg.alias,
          proveedor: cfg.proveedor,
          modelo: cfg.modeloPrincipal,
          prioridad: cfg.prioridad,
          resultado: 'failover',
          motivo: reserva.motivo || 'Presupuesto local alcanzado.',
        });
        huboFailover = true;
        continue;
      }

      if (reserva.alertaUmbral) {
        await this.integracionesIa.emitirAlertaOutboxIa(contexto.organizacionId, {
          tipoEvento: 'ia_umbral_presupuesto',
          severidad: 'informativa',
          titulo: `Umbral preventivo de consumo en «${cfg.alias}»`,
          mensaje: reserva.alertaUmbral,
          claveDeduplicacion: `umbral-${cfg.id}`,
          ventanaMinutos: 60,
          entidadClave: { configuracionId: cfg.id, proveedor: cfg.proveedor },
        });
      }

      // 3) Construir lista de modelos de texto/chat a probar en esta credencial (principal + alternos no deshabilitados)
      const deshabilitados = new Set(cfg.modelosDeshabilitados || []);
      const candidatosModelos = [
        cfg.modeloPrincipal,
        ...(cfg.modelosAlternativos || []),
      ]
        .filter(
          (m): m is string =>
            Boolean(m && m.trim() && !deshabilitados.has(m) && !m.toLowerCase().includes('-tts')),
        )
        .filter((m, pos, arr) => arr.indexOf(m) === pos);

      if (candidatosModelos.length === 0 && cfg.modelosDisponibles.length > 0) {
        const altCatalogo = cfg.modelosDisponibles.find(
          (m) => m.soportaTexto !== false && !deshabilitados.has(m.id) && !m.id.toLowerCase().includes('-tts'),
        );
        if (altCatalogo) candidatosModelos.push(altCatalogo.id);
      }

      if (candidatosModelos.length === 0) {
        const cur = this.reservasEnVueloPorCred.get(cfg.id) || 1;
        this.reservasEnVueloPorCred.set(cfg.id, Math.max(0, cur - 1));
        traza.push({
          configuracionId: cfg.id,
          alias: cfg.alias,
          proveedor: cfg.proveedor,
          modelo: null,
          prioridad: cfg.prioridad,
          resultado: 'omitido',
          motivo: 'Sin modelos activos habilitados en la credencial.',
        });
        huboFailover = true;
        continue;
      }

      // 4) Invocar adaptador del proveedor sobre modelo principal / alternos
      try {
        const adaptador = this.catalogo.obtenerAdaptador(cfg.proveedor);
        const opcionesConexion = this.integracionesIa.extraerOpcionesConexion(cfg);
        let falloCredencialParaContinuar = false;

        for (const modeloId of candidatosModelos) {
          let resChat = await adaptador.generarRespuestaAsistente(
            apiKeyPlana,
            modeloId,
            params.mensajes,
            { temperatura: params.temperatura, maxTokens: params.maxTokens, conexion: opcionesConexion },
          );

          if (
            !resChat.ok &&
            (resChat.errorClasificado?.tipoError === 'timeout_red' ||
              resChat.errorClasificado?.tipoError === 'servicio_indisponible')
          ) {
            await new Promise((r) => setTimeout(r, 200));
            resChat = await adaptador.generarRespuestaAsistente(
              apiKeyPlana,
              modeloId,
              params.mensajes,
              { temperatura: params.temperatura, maxTokens: params.maxTokens, conexion: opcionesConexion },
            );
          }

          if (resChat.ok) {
            this.actualizarCircuitBreaker(cfg.id, true);
            const costo = this.calcularCostoEstimadoUsd(
              cfg,
              resChat.modeloUtilizado,
              resChat.tokensEntrada,
              resChat.tokensSalida,
            );
            await this.integracionesIa.registrarResultadoRuntime(contexto, cfg.id, {
              exito: true,
              latenciaMs: resChat.latenciaMs,
              tokensEntrada: resChat.tokensEntrada,
              tokensSalida: resChat.tokensSalida,
              modelo: resChat.modeloUtilizado,
              funcionalidad,
              costoEstimadoUsd: costo,
              nuevoEstadoSalud: 'disponible',
              enfriamientoHastaIso: null,
              esRecuperacion: estabaEnRecuperacion,
            });
            traza.push({
              configuracionId: cfg.id,
              alias: cfg.alias,
              proveedor: cfg.proveedor,
              modelo: resChat.modeloUtilizado,
              prioridad: cfg.prioridad,
              resultado: estabaEnRecuperacion ? 'recuperado' : 'exitoso',
              motivo: estabaEnRecuperacion
                ? `Recuperación automática de prioridad #${cfg.prioridad} exitosa.`
                : `Respondido correctamente en prioridad #${cfg.prioridad}.`,
              latenciaMs: resChat.latenciaMs,
            });
            return {
              ok: true,
              usarModoDeterministico: false,
              proveedor: cfg.proveedor,
              nombreProveedor: adaptador.nombreMostrar,
              configuracionId: cfg.id,
              aliasConfiguracion: cfg.alias,
              modeloUtilizado: resChat.modeloUtilizado,
              prioridadUtilizada: cfg.prioridad,
              prioridadInicialIntentada,
              texto: resChat.texto,
              tokensEntrada: resChat.tokensEntrada,
              tokensSalida: resChat.tokensSalida,
              costoEstimadoUsd: costo,
              latenciaMs: resChat.latenciaMs,
              huboFailover,
              huboRecuperacion: estabaEnRecuperacion,
              trazaFailover: traza,
            };
          }

          const errInfo = resChat.errorClasificado || {
            tipoError: 'servicio_indisponible' as TipoErrorProveedorIa,
            mensaje: 'Error no especificado del proveedor.',
          };
          ultimoTipoErrorSanitizado = errInfo.tipoError;

          // 4a) Error lógico de la petición (HTTP 400 genérico): registrar fallo real sin falsificar estado "disponible" y permitir failover si hay otro proveedor
          if (errInfo.tipoError === 'solicitud_invalida') {
            await this.integracionesIa.registrarResultadoRuntime(contexto, cfg.id, {
              exito: false,
              latenciaMs: resChat.latenciaMs,
              tokensEntrada: 0,
              tokensSalida: 0,
              modelo: modeloId,
              funcionalidad,
              nuevoEstadoSalud: 'error_conexion',
              mensajeError: errInfo.mensaje,
              esFailover: idx < ordenadas.length - 1,
            });
            traza.push({
              configuracionId: cfg.id,
              alias: cfg.alias,
              proveedor: cfg.proveedor,
              modelo: modeloId,
              prioridad: cfg.prioridad,
              resultado: idx < ordenadas.length - 1 ? 'failover' : 'error_solicitud',
              motivo: `Error de solicitud en proveedor (${errInfo.mensaje})`,
              latenciaMs: resChat.latenciaMs,
            });
            if (idx < ordenadas.length - 1) {
              huboFailover = true;
              falloCredencialParaContinuar = true;
              break;
            }
            return {
              ok: false,
              usarModoDeterministico: true,
              tokensEntrada: 0,
              tokensSalida: 0,
              costoEstimadoUsd: 0,
              latenciaMs: resChat.latenciaMs,
              huboFailover,
              huboRecuperacion: false,
              trazaFailover: traza,
              motivoFallback: errInfo.mensaje,
              motivoFallbackSanitizado:
                'El proveedor IA configurado rechazó la solicitud; se respondió mediante consulta local.',
            };
          }

          // 4b) Modelo no disponible/obsoleto (HTTP 404): intentar siguiente modelo alterno en la MISMA credencial
          if (
            errInfo.tipoError === 'modelo_incompatible' &&
            modeloId !== candidatosModelos[candidatosModelos.length - 1]
          ) {
            traza.push({
              configuracionId: cfg.id,
              alias: cfg.alias,
              proveedor: cfg.proveedor,
              modelo: modeloId,
              prioridad: cfg.prioridad,
              resultado: 'failover',
              motivo: `Modelo «${modeloId}» no disponible; conmutando a modelo alterno en misma credencial.`,
              latenciaMs: resChat.latenciaMs,
            });
            huboFailover = true;
            continue;
          }

          // 4c) Fallo de credencial, cuota, rate limit, timeout o 5xx -> marcar estado, alertar Outbox y evaluar failover
          const esTransitorio =
            errInfo.tipoError === 'timeout_red' || errInfo.tipoError === 'servicio_indisponible';
          this.actualizarCircuitBreaker(cfg.id, false, esTransitorio);

          const mapeo = this.mapearTipoErrorASalud(errInfo.tipoError, cfg.limites);
          const segundosCooldown = errInfo.retryAfterSegundos ?? mapeo.enfriamientoSegundos;
          const enfriamientoIso =
            segundosCooldown && segundosCooldown > 0
              ? new Date(Date.now() + segundosCooldown * 1000).toISOString()
              : null;

          const bloqueadoCruzado = cfg.permitirFailoverHaciaOtrosProveedores === false;
          if (bloqueadoCruzado) {
            politicaBloqueoOtroProveedor = cfg.proveedor;
            const tieneOtraMismoProveedor = ordenadas
              .slice(idx + 1)
              .some((x) => x.config.proveedor === cfg.proveedor);
            if (!tieneOtraMismoProveedor) {
              failoverBloqueadoPorPolitica = true;
            }
          }

          await this.integracionesIa.registrarResultadoRuntime(contexto, cfg.id, {
            exito: false,
            latenciaMs: resChat.latenciaMs,
            tokensEntrada: 0,
            tokensSalida: 0,
            modelo: modeloId,
            funcionalidad,
            nuevoEstadoSalud: mapeo.estadoSalud,
            enfriamientoHastaIso: enfriamientoIso,
            mensajeError: errInfo.mensaje,
            esFailover: !bloqueadoCruzado,
          });

          if (mapeo.tipoAlertaOutbox) {
            await this.integracionesIa.emitirAlertaOutboxIa(contexto.organizacionId, {
              tipoEvento: mapeo.tipoAlertaOutbox,
              severidad: mapeo.severidadOutbox || 'advertencia',
              titulo: `${adaptador.nombreMostrar} (${cfg.alias}): ${errInfo.tipoError.replace(/_/g, ' ')}`,
              mensaje: errInfo.mensaje,
              claveDeduplicacion: `${mapeo.tipoAlertaOutbox}-${cfg.id}`,
              entidadClave: {
                configuracionId: cfg.id,
                proveedor: cfg.proveedor,
                estadoSalud: mapeo.estadoSalud,
              },
            });
          }

          if (bloqueadoCruzado) {
            this.integracionesIa.registrarEventoRuntime(contexto.organizacionId, {
              id: crypto.randomUUID(),
              fechaIso: new Date().toISOString(),
              categoria: 'operativo',
              tipoEvento: 'FAILOVER_BLOQUEADO_POLITICA',
              configuracionId: cfg.id,
              aliasConfiguracion: cfg.alias,
              proveedor: cfg.proveedor,
              modelo: modeloId,
              actorId: contexto.usuarioId,
              actorNombre: contexto.nombreCompleto || contexto.correo,
              resultado: 'bloqueado',
              detalle: `Failover hacia otros proveedores deshabilitado por política de «${cfg.alias}» (${adaptador.nombreMostrar}).`,
            });
          }

          traza.push({
            configuracionId: cfg.id,
            alias: cfg.alias,
            proveedor: cfg.proveedor,
            modelo: modeloId,
            prioridad: cfg.prioridad,
            resultado: bloqueadoCruzado ? 'omitido' : 'failover',
            motivo: bloqueadoCruzado
              ? `${errInfo.mensaje} (Failover hacia otros proveedores deshabilitado)`
              : errInfo.mensaje,
            latenciaMs: resChat.latenciaMs,
          });
          if (!bloqueadoCruzado) {
            huboFailover = true;
          }
          falloCredencialParaContinuar = true;
          break;
        }

        if (falloCredencialParaContinuar) {
          continue;
        }
      } finally {
        const cur = this.reservasEnVueloPorCred.get(cfg.id) || 1;
        this.reservasEnVueloPorCred.set(cfg.id, Math.max(0, cur - 1));
      }
    }

    // Todos los proveedores/credenciales elegibles fallaron o están bloqueados -> Modo A determinístico
    await this.integracionesIa.emitirAlertaOutboxIa(contexto.organizacionId, {
      tipoEvento: 'ia_todos_proveedores_fallaron',
      severidad: 'critica',
      titulo: 'Asistente IA conmutado a modo estructurado local',
      mensaje:
        'Ninguna de las credenciales configuradas respondió satisfactoriamente. El asistente mantiene continuidad operativa mediante consultas estructuradas locales.',
      claveDeduplicacion: 'all-providers-down',
      ventanaMinutos: 15,
      entidadClave: { intentos: traza.length },
    });

    const motivoFallbackSanitizado =
      failoverBloqueadoPorPolitica
        ? 'Failover entre proveedores bloqueado por política de la credencial; se respondió mediante consulta local.'
        : ultimoTipoErrorSanitizado === 'cuota_agotada'
        ? 'Proveedor IA con cuota o créditos agotados; se respondió mediante consulta local.'
        : ultimoTipoErrorSanitizado === 'credencial_invalida'
          ? 'Credencial IA inválida o rechazada; se respondió mediante consulta local.'
          : ultimoTipoErrorSanitizado === 'limite_temporal' || ultimoTipoErrorSanitizado === 'cooldown'
            ? 'Proveedor IA en enfriamiento por límite temporal; se respondió mediante consulta local.'
            : ultimoTipoErrorSanitizado === 'presupuesto'
              ? 'Límite operativo local alcanzado; se respondió mediante consulta local.'
              : 'Proveedores IA temporalmente no disponibles; se respondió mediante consulta local.';

    return {
      ok: false,
      usarModoDeterministico: true,
      tokensEntrada: 0,
      tokensSalida: 0,
      costoEstimadoUsd: 0,
      latenciaMs: 0,
      huboFailover,
      huboRecuperacion: false,
      trazaFailover: traza,
      motivoFallback:
        'Todas las credenciales habilitadas presentaron indisponibilidad, cuota agotada o límite temporal; se usó el motor estructurado local.',
      motivoFallbackSanitizado,
    };
  }
}
