import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { DatabaseProvider } from '@infraestructura/base-datos/database.provider';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import { CifradoCredencialesUtil, ResultadoCifradoCredencial } from '@compartido/seguridad/cifrado-credenciales.util';
import {
  CatalogoAdaptadoresIaService,
  CodigoProveedorIa,
  ModeloIaDisponible,
  ClasificacionValidacionIa,
  DeteccionFormatoApiKeyDto,
  OpcionesConexionProveedorIa,
} from './proveedores-ia.adaptadores';
import { AIProviderRegistry, DefinicionProveedorIa } from './ai-provider-registry';
import { CatalogoModelosIA } from './catalogo-modelos-ia.service';
import { SeguridadEndpointIaUtil } from './seguridad-endpoint-ia.util';
import { DatosGeneralesIngresoExtraidos } from '@modulos/archivo/infraestructura/extractor-pdf-declaracion.service';

export type FuncionalidadIa = 'chatbot' | 'extraccion_m06';

export type EstadoSaludCredencialIa =
  | 'disponible'
  | 'en_uso'
  | 'validacion_pendiente'
  | 'deshabilitado'
  | 'credencial_invalida'
  | 'modelo_incompatible'
  | 'limite_temporal_alcanzado'
  | 'cuota_agotada_confirmada'
  | 'presupuesto_local_alcanzado'
  | 'servicio_indisponible'
  | 'error_conexion'
  | 'en_recuperacion';

export interface LimitesCredencialIaDto {
  presupuestoMaximoUsd?: number | null;
  limiteDiarioSolicitudes?: number | null;
  limiteMensualSolicitudes?: number | null;
  solicitudesMaximasTotal?: number | null;
  tokensMaximosTotal?: number | null;
  umbralAdvertenciaPorcentaje?: number | null;
  paradaEstrictaPresupuesto?: boolean;
  enfriamientoSegundosRateLimit?: number;
  limiteConcurrencia?: number | null;
}

export interface ConsumoCredencialIaDto {
  solicitudesRealizadas: number;
  solicitudesCorrectas: number;
  solicitudesFallidas: number;
  solicitudesHoy: number;
  fechaUltimaSolicitudDia: string | null;
  solicitudesMes: number;
  fechaUltimoMes: string | null;
  tokensEntrada: number;
  tokensSalida: number;
  costoEstimadoAcumuladoUsd: number;
  latenciaPromedioMs: number;
  ultimaLlamadaIso: string | null;
  ultimoErrorIso: string | null;
  numeroFailovers: number;
}

export interface ConfiguracionCredencialIaDto {
  id: string;
  organizacionId: string;
  alias: string;
  proveedor: CodigoProveedorIa;
  nombreProveedor: string;
  mascaraVisible: string;
  tieneCredencial: boolean;
  modeloPrincipal: string | null;
  modelosAlternativos: string[];
  modelosDeshabilitados: string[];
  modelosDisponibles: ModeloIaDisponible[];
  fechaCatalogoModelos: string | null;
  prioridad: number;
  habilitado: boolean;
  autorizadoDatosEmpresariales: boolean;
  funcionesAutorizadas: FuncionalidadIa[];
  estadoConexion: 'sin_configurar' | 'configurado' | 'validado' | 'error';
  estadoSalud: EstadoSaludCredencialIa;
  ultimoMensajeValidacion: string | null;
  ultimoError: string | null;
  fechaUltimaValidacion: string | null;
  enfriamientoHastaIso: string | null;
  limites: LimitesCredencialIaDto;
  consumo: ConsumoCredencialIaDto;
  saldoExternoDisponible: false;
  notaSaldoExterno: string;
  administradorResponsableId: string;
  administradorResponsableNombre: string;
  fechaCreacion: string;
  fechaModificacion: string;
  versionFila: number;
  endpointPersonalizado?: string | null;
  headersPersonalizados?: Record<string, string> | null;
  parametrosEspecificos?: Record<string, string> | null;
  permitirHostLocal?: boolean;
  protocoloPersonalizado?: string | null;
  metodoAutenticacionPersonalizado?: string | null;
  permitirFailoverHaciaOtrosProveedores?: boolean;
  modelosManuales?: ModeloIaDisponible[];
  estadoCatalogo?: 'completo' | 'vacio_remoto' | 'no_soportado_manual';
  notaCatalogo?: string | null;
}

export interface EventoAuditoriaIaDto {
  id: string;
  fechaIso: string;
  categoria: 'administrativo' | 'operativo';
  tipoEvento: string;
  configuracionId?: string;
  aliasConfiguracion?: string;
  proveedor?: CodigoProveedorIa;
  modelo?: string;
  actorId?: string;
  actorNombre?: string;
  resultado: 'exitoso' | 'fallido' | 'failover' | 'recuperado' | 'bloqueado';
  latenciaMs?: number;
  tokensEntrada?: number;
  tokensSalida?: number;
  costoEstimadoUsd?: number;
  detalle: string;
}

export interface EstadoConfiguracionProveedorIaDto {
  proveedor: CodigoProveedorIa;
  nombreProveedor: string;
  habilitado: boolean;
  tieneCredencial: boolean;
  mascaraVisible: string | null;
  modeloSeleccionado: string | null;
  modelosDisponibles: ModeloIaDisponible[];
  estadoConexion: 'sin_configurar' | 'configurado' | 'validado' | 'error';
  estadoSalud?: EstadoSaludCredencialIa;
  prioridadPrincipal?: number | null;
  funcionesAutorizadas?: FuncionalidadIa[];
  ultimoMensajeValidacion: string | null;
  fechaUltimaValidacion: string | null;
  versionFila: number;
}

export interface BovedaCredencialesProveedor {
  v: 2;
  boveda: Record<string, ResultadoCifradoCredencial>;
}

export interface MetadatosModelosIaV2 {
  _v: 2;
  modelosCatalogo: ModeloIaDisponible[];
  configuraciones: ConfiguracionCredencialIaDto[];
  configuracionesUniversales?: ConfiguracionCredencialIaDto[];
  eventosAuditoria: EventoAuditoriaIaDto[];
}

export interface CredencialListaParaUso {
  config: ConfiguracionCredencialIaDto;
  apiKeyPlana: string;
}

const NOTA_SALDO_NO_DISPONIBLE = 'Saldo externo no disponible para consulta automática';

@Injectable()
export class IntegracionesIaService {
  // Overlay runtime en memoria para reflejar métricas/salud cuando quien invoca el chatbot es un Operador sin RLS de escritura en configuraciones_ia_organizacion
  private readonly runtimeConfigPorOrg = new Map<string, Map<string, Partial<ConfiguracionCredencialIaDto>>>();
  private readonly runtimeEventosPorOrg = new Map<string, EventoAuditoriaIaDto[]>();
  private readonly runtimeDirtyOrg = new Set<string>();
  private readonly alertasEmitidasTs = new Map<string, number>();

  constructor(
    private readonly db: ContextoTransaccionalService,
    private readonly dbRaw: DatabaseProvider,
    private readonly catalogo: CatalogoAdaptadoresIaService,
    private readonly registry: AIProviderRegistry,
    private readonly catalogoModelos: CatalogoModelosIA,
  ) { }

  private esProveedorLegacy(proveedor: string): boolean {
    return proveedor === 'google' || proveedor === 'openai' || proveedor === 'anthropic';
  }

  private resolverFilaAlmacenamientoProveedor(proveedor: string): 'google' | 'openai' | 'anthropic' {
    if (proveedor === 'google') return 'google';
    if (proveedor === 'anthropic') return 'anthropic';
    return 'openai';
  }

  private obtenerTodasConfiguracionesMeta(meta: MetadatosModelosIaV2): ConfiguracionCredencialIaDto[] {
    return [...meta.configuraciones, ...(meta.configuracionesUniversales || [])];
  }

  extraerOpcionesConexion(cfg: ConfiguracionCredencialIaDto): OpcionesConexionProveedorIa {
    return {
      endpointPersonalizado: cfg.endpointPersonalizado,
      headersPersonalizados: cfg.headersPersonalizados,
      parametrosEspecificos: cfg.parametrosEspecificos,
      permitirHostLocal: Boolean(cfg.permitirHostLocal),
      protocoloPersonalizado: cfg.protocoloPersonalizado,
      metodoAutenticacionPersonalizado: cfg.metodoAutenticacionPersonalizado,
    };
  }

  private detectarParametrosIncompletosProveedor(
    proveedor: string,
    opts?: OpcionesConexionProveedorIa,
  ): string | null {
    const endpoint = opts?.endpointPersonalizado?.trim() || '';
    const params = opts?.parametrosEspecificos || {};
    if (proveedor === 'azure-openai') {
      const deployment = (params.deployment || params.azureDeployment || '').trim();
      if (!endpoint || !deployment) {
        return 'Azure OpenAI requiere el Endpoint del recurso (https://<recurso>.openai.azure.com) y el parámetro «deployment».';
      }
    }
    if (proveedor === 'cloudflare-workers-ai') {
      const accountId = (params.accountId || params.cloudflareAccountId || '').trim();
      if (!endpoint && !accountId) {
        return 'Cloudflare Workers AI requiere el parámetro «accountId» o un endpoint de cuenta.';
      }
    }
    const def = this.registry.obtener(proveedor);
    if (def?.requiereEndpointPersonalizado && !endpoint) {
      return `El proveedor «${def.nombre}» requiere especificar un endpoint personalizado válido.`;
    }
    return null;
  }

  private async validarYPrepararOpcionesConexion(
    proveedor: string,
    opts?: OpcionesConexionProveedorIa,
    omitirDnsSiIncompleto = false,
  ): Promise<{ opciones: OpcionesConexionProveedorIa; mensajeParametrosIncompletos: string | null }> {
    const def = this.registry.obtener(proveedor);
    const permitirHostLocal = Boolean(opts?.permitirHostLocal);
    if (permitirHostLocal && def && !def.permiteHostLocal) {
      throw new BadRequestException(
        `El proveedor «${def.nombre}» no autoriza conexiones locales ni localhost por seguridad.`,
      );
    }

    const endpointRaw = opts?.endpointPersonalizado?.trim() || null;
    if (endpointRaw) {
      if (def && !def.endpointEditable && !def.requiereEndpointPersonalizado) {
        const defBase = (def.endpointBasePorDefecto || '').replace(/\/+$/, '');
        if (endpointRaw.replace(/\/+$/, '') !== defBase) {
          throw new BadRequestException(
            `El endpoint de «${def.nombre}» es fijo y no puede redirigirse a URLs arbitrarias.`,
          );
        }
      }
      // Validación estructural SSRF síncrona obligatoria SIEMPRE (incluso antes de verificar parámetros faltantes)
      SeguridadEndpointIaUtil.validarEstructuraEndpointSeguroIa(endpointRaw, { permitirHostLocal });
    }

    const headersLimpios = SeguridadEndpointIaUtil.sanitizarHeadersPersonalizados(
      opts?.headersPersonalizados,
    );

    const paramsLimpios: Record<string, string> | null =
      opts?.parametrosEspecificos && typeof opts.parametrosEspecificos === 'object'
        ? Object.fromEntries(
            Object.entries(opts.parametrosEspecificos)
              .map(([k, v]) => [String(k).trim(), String(v ?? '').trim()])
              .filter(([k, v]) => Boolean(k && v)),
          )
        : null;

    const opcionesPreparadas: OpcionesConexionProveedorIa = {
      endpointPersonalizado: endpointRaw,
      headersPersonalizados: Object.keys(headersLimpios).length > 0 ? headersLimpios : null,
      parametrosEspecificos: paramsLimpios && Object.keys(paramsLimpios).length > 0 ? paramsLimpios : null,
      permitirHostLocal,
      protocoloPersonalizado: opts?.protocoloPersonalizado?.trim() || null,
      metodoAutenticacionPersonalizado: opts?.metodoAutenticacionPersonalizado?.trim() || null,
    };

    const mensajeParametrosIncompletos = this.detectarParametrosIncompletosProveedor(
      proveedor,
      opcionesPreparadas,
    );

    if (endpointRaw && !(omitirDnsSiIncompleto && mensajeParametrosIncompletos)) {
      await SeguridadEndpointIaUtil.validarEndpointSeguroIa(endpointRaw, { permitirHostLocal });
    }

    return { opciones: opcionesPreparadas, mensajeParametrosIncompletos };
  }

  esAdministradorIa(contexto: ContextoUsuario): boolean {
    const roles = (contexto.roles || []).map((r) => r.toLowerCase());
    const porRol =
      roles.includes('administracion') ||
      roles.includes('administrador');
    const porPermiso = (contexto.permisos || []).some(
      (p) => p.modulo === 'transversal' && p.accion === 'configurar',
    );
    return porRol || porPermiso;
  }

  verificarPermisoAdministracion(contexto: ContextoUsuario) {
    if (!this.esAdministradorIa(contexto)) {
      throw new ForbiddenException(
        'Acceso restringido: únicamente un usuario con rol de Administración autorizado puede gestionar API keys, modelos, prioridades o presupuestos de IA.',
      );
    }
  }

  private crearConsumoInicial(): ConsumoCredencialIaDto {
    return {
      solicitudesRealizadas: 0,
      solicitudesCorrectas: 0,
      solicitudesFallidas: 0,
      solicitudesHoy: 0,
      fechaUltimaSolicitudDia: null,
      solicitudesMes: 0,
      fechaUltimoMes: null,
      tokensEntrada: 0,
      tokensSalida: 0,
      costoEstimadoAcumuladoUsd: 0,
      latenciaPromedioMs: 0,
      ultimaLlamadaIso: null,
      ultimoErrorIso: null,
      numeroFailovers: 0,
    };
  }

  private leerBoveda(credencialCifradaRaw: string | null, ivLegacy: string | null, tagLegacy: string | null, legacyId: string): BovedaCredencialesProveedor {
    if (!credencialCifradaRaw) {
      return { v: 2, boveda: {} };
    }
    const trim = credencialCifradaRaw.trim();
    if (trim.startsWith('{')) {
      try {
        const parsed = JSON.parse(trim);
        if (parsed && parsed.boveda && typeof parsed.boveda === 'object') {
          return { v: 2, boveda: parsed.boveda };
        }
      } catch {
        // fallback a legacy
      }
    }
    if (ivLegacy && tagLegacy) {
      return {
        v: 2,
        boveda: {
          [legacyId]: {
            credencialCifrada: trim,
            vectorInicializacion: ivLegacy,
            etiquetaAutenticacion: tagLegacy,
            mascaraVisible: '',
          },
        },
      };
    }
    return { v: 2, boveda: {} };
  }

  private extraerMetadatosFila(row: any): MetadatosModelosIaV2 {
    const raw = row?.modelos_disponibles ?? row?.modelosDisponibles;
    if (raw && !Array.isArray(raw) && typeof raw === 'object' && raw._v === 2) {
      return {
        _v: 2,
        modelosCatalogo: Array.isArray(raw.modelosCatalogo) ? raw.modelosCatalogo : [],
        configuraciones: Array.isArray(raw.configuraciones) ? raw.configuraciones : [],
        configuracionesUniversales: Array.isArray(raw.configuracionesUniversales)
          ? raw.configuracionesUniversales
          : [],
        eventosAuditoria: Array.isArray(raw.eventosAuditoria) ? raw.eventosAuditoria : [],
      };
    }

    const modelosCatalogo: ModeloIaDisponible[] = Array.isArray(raw) ? raw : [];
    const tieneCredencial = Boolean(row?.credencial_cifrada);
    if (!tieneCredencial) {
      return {
        _v: 2,
        modelosCatalogo,
        configuraciones: [],
        configuracionesUniversales: [],
        eventosAuditoria: [],
      };
    }

    // Migración lógica al vuelo desde registro V08 (una fila por proveedor) sin perder configuración M06
    const proveedor = row.proveedor as CodigoProveedorIa;
    const fechaIso = row.fecha_creacion
      ? new Date(row.fecha_creacion).toISOString()
      : new Date().toISOString();
    const legacyCfg: ConfiguracionCredencialIaDto = {
      id: row.id,
      organizacionId: row.organizacion_id,
      alias: `${row.nombre_proveedor || proveedor} (Principal)`,
      proveedor,
      nombreProveedor: row.nombre_proveedor || this.catalogo.obtenerAdaptador(proveedor).nombreMostrar,
      mascaraVisible: row.mascara_visible || '••••••••',
      tieneCredencial: true,
      modeloPrincipal: row.modelo_seleccionado || null,
      modelosAlternativos: [],
      modelosDeshabilitados: [],
      modelosDisponibles: modelosCatalogo,
      fechaCatalogoModelos: row.fecha_ultima_validacion ? new Date(row.fecha_ultima_validacion).toISOString() : null,
      prioridad: proveedor === 'google' ? 1 : proveedor === 'openai' ? 2 : 3,
      habilitado: Boolean(row.habilitado),
      autorizadoDatosEmpresariales: Boolean(row.habilitado),
      funcionesAutorizadas: ['chatbot', 'extraccion_m06'],
      estadoConexion: row.estado_conexion || 'configurado',
      estadoSalud:
        !row.habilitado
          ? 'deshabilitado'
          : row.estado_conexion === 'error'
            ? 'error_conexion'
            : row.estado_conexion === 'validado'
              ? 'disponible'
              : 'validacion_pendiente',
      ultimoMensajeValidacion: row.ultimo_mensaje_validacion || null,
      ultimoError: row.estado_conexion === 'error' ? row.ultimo_mensaje_validacion || 'Error de conexión' : null,
      fechaUltimaValidacion: row.fecha_ultima_validacion ? new Date(row.fecha_ultima_validacion).toISOString() : null,
      enfriamientoHastaIso: null,
      limites: { paradaEstrictaPresupuesto: true, enfriamientoSegundosRateLimit: 30 },
      consumo: this.crearConsumoInicial(),
      saldoExternoDisponible: false,
      notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      administradorResponsableId: row.usuario_modificacion_id || row.usuario_creacion_id || '',
      administradorResponsableNombre: 'Administrador',
      fechaCreacion: fechaIso,
      fechaModificacion: row.fecha_modificacion ? new Date(row.fecha_modificacion).toISOString() : fechaIso,
      versionFila: Number(row.version_fila || 1),
    };

    return {
      _v: 2,
      modelosCatalogo,
      configuraciones: [legacyCfg],
      eventosAuditoria: [],
    };
  }

  private fusionarConRuntime(
    organizacionId: string,
    cfg: ConfiguracionCredencialIaDto,
  ): ConfiguracionCredencialIaDto {
    const mapOrg = this.runtimeConfigPorOrg.get(organizacionId);
    const patch = mapOrg?.get(cfg.id);
    if (!patch) return cfg;
    return {
      ...cfg,
      ...patch,
      consumo: patch.consumo ? { ...cfg.consumo, ...patch.consumo } : cfg.consumo,
      limites: patch.limites ? { ...cfg.limites, ...patch.limites } : cfg.limites,
    };
  }

  private normalizarPrioridadesLista(lista: ConfiguracionCredencialIaDto[]): ConfiguracionCredencialIaDto[] {
    const ordenados = [...lista].sort((a, b) => a.prioridad - b.prioridad || a.fechaCreacion.localeCompare(b.fechaCreacion));
    return ordenados.map((item, idx) => ({
      ...item,
      prioridad: idx + 1,
    }));
  }

  /**
   * Emite una notificación Outbox deduplicada para administradores sin repetir alertas en ráfaga.
   */
  async emitirAlertaOutboxIa(
    organizacionId: string,
    params: {
      tipoEvento: string;
      severidad: 'informativa' | 'advertencia' | 'error' | 'critica';
      titulo: string;
      mensaje: string;
      claveDeduplicacion: string;
      ventanaMinutos?: number;
      entidadClave?: Record<string, any>;
    },
  ) {
    const ventanaMs = (params.ventanaMinutos ?? 10) * 60 * 1000;
    const cacheKey = `${organizacionId}:${params.claveDeduplicacion}`;
    const ahora = Date.now();
    const ultimo = this.alertasEmitidasTs.get(cacheKey) || 0;
    if (ahora - ultimo < ventanaMs) {
      return;
    }
    this.alertasEmitidasTs.set(cacheKey, ahora);

    try {
      await this.dbRaw.ejecutarOperativo(
        `INSERT INTO operacion.eventos_pendientes_notificacion (
           organizacion_id, tipo_evento, modulo, severidad, titulo, mensaje,
           entidad_tipo, entidad_clave, ruta_destino, codigo_deduplicacion
         ) VALUES ($1, $2, 'transversal', $3, $4, $5, 'configuraciones_ia_organizacion', $6::jsonb, '/configuracion/integraciones-ia', $7)`,
        [
          organizacionId,
          params.tipoEvento,
          params.severidad,
          params.titulo.slice(0, 140),
          params.mensaje.slice(0, 500),
          JSON.stringify(params.entidadClave || {}),
          `${params.claveDeduplicacion}-${Math.floor(ahora / ventanaMs)}`,
        ],
      );
    } catch {
      // No interrumpir flujo operativo por fallo secundario en outbox
    }
  }

  // ============================================================================
  // COMPATIBILIDAD LEGACY M06 + LECTURA SEGURA POR ROL
  // ============================================================================

  async listarConfiguracionesOrganizacion(
    contexto: ContextoUsuario,
  ): Promise<EstadoConfiguracionProveedorIaDto[]> {
    const esAdmin = this.esAdministradorIa(contexto);
    return this.db.ejecutarConsultaSegura(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion WHERE organizacion_id = $1`,
        [contexto.organizacionId],
      );

      const mapa = new Map<string, any>();
      for (const row of res.rows) {
        mapa.set(row.proveedor, row);
      }

      const proveedoresBase = this.catalogo.listarProveedoresSoportados();
      return proveedoresBase.map((p) => {
        const row = mapa.get(p.codigo);
        if (row) {
          const meta = this.extraerMetadatosFila(row);
          const cfgs = meta.configuraciones.map((c) => this.fusionarConRuntime(contexto.organizacionId, c));
          const principalM06 =
            cfgs.find((c) => c.habilitado && c.funcionesAutorizadas.includes('extraccion_m06')) ||
            cfgs.find((c) => c.habilitado) ||
            cfgs[0] ||
            null;

          const tieneCredencial = Boolean(row.credencial_cifrada && cfgs.length > 0);
          return {
            proveedor: p.codigo,
            nombreProveedor: row.nombre_proveedor || p.nombre,
            habilitado: principalM06 ? principalM06.habilitado : Boolean(row.habilitado),
            tieneCredencial,
            // RBAC estricto: usuarios no administradores no reciben máscara de credencial
            mascaraVisible: esAdmin ? (principalM06?.mascaraVisible || row.mascara_visible || null) : null,
            modeloSeleccionado: principalM06?.modeloPrincipal || row.modelo_seleccionado || null,
            modelosDisponibles: meta.modelosCatalogo,
            estadoConexion: principalM06?.estadoConexion || row.estado_conexion || 'sin_configurar',
            estadoSalud: principalM06?.estadoSalud || (Boolean(row.habilitado) ? 'disponible' : 'deshabilitado'),
            prioridadPrincipal: principalM06?.prioridad ?? null,
            funcionesAutorizadas: principalM06?.funcionesAutorizadas || ['chatbot', 'extraccion_m06'],
            ultimoMensajeValidacion: esAdmin
              ? principalM06?.ultimoMensajeValidacion || row.ultimo_mensaje_validacion || null
              : null,
            fechaUltimaValidacion: principalM06?.fechaUltimaValidacion || row.fecha_ultima_validacion || null,
            versionFila: Number(row.version_fila || 1),
          };
        }

        return {
          proveedor: p.codigo,
          nombreProveedor: p.nombre,
          habilitado: false,
          tieneCredencial: false,
          mascaraVisible: null,
          modeloSeleccionado: null,
          modelosDisponibles: [],
          estadoConexion: 'sin_configurar',
          ultimoMensajeValidacion: null,
          fechaUltimaValidacion: null,
          versionFila: 1,
        };
      });
    });
  }

  // ============================================================================
  // CENTRO ADMINISTRATIVO MULTI-IA (EXCLUSIVO ADMINISTRADOR)
  // ============================================================================

  private async sincronizarRuntimePendienteAdmin(contexto: ContextoUsuario) {
    if (!this.runtimeDirtyOrg.has(contexto.organizacionId)) return;
    const mapOrg = this.runtimeConfigPorOrg.get(contexto.organizacionId);
    const runtimeEv = this.runtimeEventosPorOrg.get(contexto.organizacionId) || [];
    if ((!mapOrg || mapOrg.size === 0) && runtimeEv.length === 0) {
      this.runtimeDirtyOrg.delete(contexto.organizacionId);
      return;
    }

    try {
      await this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
        const res = await cliente.query(
          `SELECT * FROM operacion.configuraciones_ia_organizacion WHERE organizacion_id = $1 FOR UPDATE`,
          [contexto.organizacionId],
        );
        for (const row of res.rows) {
          const meta = this.extraerMetadatosFila(row);
          let huboCambio = false;
          for (let i = 0; i < meta.configuraciones.length; i++) {
            const c = meta.configuraciones[i];
            const patch = mapOrg?.get(c.id);
            if (patch) {
              meta.configuraciones[i] = {
                ...c,
                ...patch,
                consumo: patch.consumo ? { ...c.consumo, ...patch.consumo } : c.consumo,
              };
              huboCambio = true;
            }
          }
          const univs = meta.configuracionesUniversales || [];
          for (let i = 0; i < univs.length; i++) {
            const c = univs[i];
            const patch = mapOrg?.get(c.id);
            if (patch) {
              univs[i] = {
                ...c,
                ...patch,
                consumo: patch.consumo ? { ...c.consumo, ...patch.consumo } : c.consumo,
              };
              huboCambio = true;
            }
          }
          const evProv = runtimeEv.filter(
            (e) =>
              !e.proveedor ||
              this.resolverFilaAlmacenamientoProveedor(e.proveedor) === row.proveedor,
          );
          if (evProv.length > 0) {
            huboCambio = true;
          }
          if (huboCambio) {
            await this.persistirCambioEnProveedor(
              cliente,
              contexto,
              row.proveedor as CodigoProveedorIa,
              row,
              (m) => {
                m.configuraciones = meta.configuraciones;
                m.configuracionesUniversales = univs;
                if (evProv.length > 0) {
                  const mapa = new Map<string, EventoAuditoriaIaDto>();
                  for (const ev of [...evProv, ...m.eventosAuditoria]) mapa.set(ev.id, ev);
                  m.eventosAuditoria = Array.from(mapa.values())
                    .sort((a, b) => b.fechaIso.localeCompare(a.fechaIso))
                    .slice(0, 120);
                }
              },
            );
          }
        }
      });
      this.runtimeDirtyOrg.delete(contexto.organizacionId);
    } catch {
      // Conservar runtime hasta siguiente intento
    }
  }

  async listarCredencialesAdministrativas(
    contexto: ContextoUsuario,
  ): Promise<{
    configuraciones: ConfiguracionCredencialIaDto[];
    eventosAuditoria: EventoAuditoriaIaDto[];
  }> {
    this.verificarPermisoAdministracion(contexto);
    await this.sincronizarRuntimePendienteAdmin(contexto);
    return this.db.ejecutarConsultaSegura(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion WHERE organizacion_id = $1`,
        [contexto.organizacionId],
      );

      const todas: ConfiguracionCredencialIaDto[] = [];
      let eventosDb: EventoAuditoriaIaDto[] = [];

      for (const row of res.rows) {
        const meta = this.extraerMetadatosFila(row);
        for (const c of this.obtenerTodasConfiguracionesMeta(meta)) {
          todas.push(this.fusionarConRuntime(contexto.organizacionId, c));
        }
        if (meta.eventosAuditoria.length > 0) {
          eventosDb = eventosDb.concat(meta.eventosAuditoria);
        }
      }

      const runtimeEv = this.runtimeEventosPorOrg.get(contexto.organizacionId) || [];
      const mapaEv = new Map<string, EventoAuditoriaIaDto>();
      for (const ev of [...eventosDb, ...runtimeEv]) {
        mapaEv.set(ev.id, ev);
      }
      const eventosOrdenados = Array.from(mapaEv.values())
        .sort((a, b) => b.fechaIso.localeCompare(a.fechaIso))
        .slice(0, 150);

      return {
        configuraciones: this.normalizarPrioridadesLista(todas),
        eventosAuditoria: eventosOrdenados,
      };
    });
  }

  listarProveedoresCatalogo(contexto: ContextoUsuario): DefinicionProveedorIa[] {
    this.verificarPermisoAdministracion(contexto);
    return this.registry.listarTodos();
  }

  async listarCatalogoModelos(
    contexto: ContextoUsuario,
    filtros?: { proveedor?: string; credencialId?: string; capacidad?: string },
  ) {
    this.verificarPermisoAdministracion(contexto);
    const adminData = await this.listarCredencialesAdministrativas(contexto);
    const items: Array<{
      credencialId: string;
      alias: string;
      proveedor: string;
      nombreProveedor: string;
      estadoCatalogo: string;
      notaCatalogo?: string | null;
      modelos: ModeloIaDisponible[];
    }> = [];

    for (const c of adminData.configuraciones) {
      if (filtros?.proveedor && c.proveedor !== filtros.proveedor) continue;
      if (filtros?.credencialId && c.id !== filtros.credencialId) continue;

      const combinados = this.catalogoModelos.combinarConModelosManuales(
        (c.modelosDisponibles || []) as any[],
        (c.modelosManuales || []) as any[],
      );
      const filtrados = filtros?.capacidad
        ? combinados.filter((m) => (m.capacidadesLista || []).includes(filtros.capacidad as any))
        : combinados;

      items.push({
        credencialId: c.id,
        alias: c.alias,
        proveedor: c.proveedor,
        nombreProveedor: c.nombreProveedor,
        estadoCatalogo: c.estadoCatalogo || (filtrados.length > 0 ? 'completo' : 'vacio_remoto'),
        notaCatalogo: c.notaCatalogo || null,
        modelos: filtrados as any[],
      });
    }
    return { items };
  }

  detectarFormatoApiKey(
    contexto: ContextoUsuario,
    apiKey: string,
    alias?: string,
    proveedorSeleccionado?: string,
  ): DeteccionFormatoApiKeyDto {
    this.verificarPermisoAdministracion(contexto);
    return this.catalogo.detectarFormatoLocalApiKey(apiKey, alias, proveedorSeleccionado);
  }

  async validarPreviaCredencial(
    contexto: ContextoUsuario,
    dto: {
      apiKey: string;
      proveedorPropuesto: CodigoProveedorIa;
      autorizacionValidacionExterna: boolean;
      alias?: string;
      endpointPersonalizado?: string;
      headersPersonalizados?: Record<string, string>;
      parametrosEspecificos?: Record<string, string>;
      permitirHostLocal?: boolean;
      protocoloPersonalizado?: string;
      metodoAutenticacionPersonalizado?: string;
      confirmarDesajusteProveedor?: boolean;
    },
  ) {
    this.verificarPermisoAdministracion(contexto);
    const def = this.registry.obtener(dto.proveedorPropuesto);
    const apiKeyLimpia = (dto.apiKey || '').trim() || (def && !def.requiereApiKey ? 'LOCAL' : '');
    if (!apiKeyLimpia) {
      throw new BadRequestException('Debe ingresar una API key para validar.');
    }
    if (!dto.autorizacionValidacionExterna) {
      throw new BadRequestException(
        'Por seguridad, autorice explícitamente el envío de la credencial al proveedor seleccionado antes de validarla.',
      );
    }

    const adaptador = this.catalogo.obtenerAdaptador(dto.proveedorPropuesto);
    const { opciones: opcionesConexion, mensajeParametrosIncompletos } =
      await this.validarYPrepararOpcionesConexion(
        dto.proveedorPropuesto,
        {
          endpointPersonalizado: dto.endpointPersonalizado,
          headersPersonalizados: dto.headersPersonalizados,
          parametrosEspecificos: dto.parametrosEspecificos,
          permitirHostLocal: dto.permitirHostLocal,
          protocoloPersonalizado: dto.protocoloPersonalizado,
          metodoAutenticacionPersonalizado: dto.metodoAutenticacionPersonalizado,
        },
        true,
      );

    if (apiKeyLimpia !== 'LOCAL' && !dto.confirmarDesajusteProveedor) {
      const deteccion = this.catalogo.detectarFormatoLocalApiKey(
        apiKeyLimpia,
        dto.alias,
        dto.proveedorPropuesto,
      );
      if (deteccion.advertenciaDesajuste?.hayDesajuste) {
        return {
          proveedorValidado: dto.proveedorPropuesto,
          nombreProveedor: adaptador.nombreMostrar,
          mascaraSugerida: CifradoCredencialesUtil.generarMascaraVisible(apiKeyLimpia),
          valido: false,
          estadoConexion: 'error' as const,
          clasificacionValidacion: 'no_concluyente' as ClasificacionValidacionIa,
          codigoError: 'DESAJUSTE_PROVEEDOR_NO_CONFIRMADO',
          advertenciaDesajuste: deteccion.advertenciaDesajuste,
          mensaje: deteccion.advertenciaDesajuste.mensaje,
          modelosDisponibles: [],
          modeloRecomendado: null,
          saldoExternoDisponible: false as const,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        };
      }
    }

    if (mensajeParametrosIncompletos) {
      return {
        proveedorValidado: dto.proveedorPropuesto,
        nombreProveedor: adaptador.nombreMostrar,
        mascaraSugerida: CifradoCredencialesUtil.generarMascaraVisible(apiKeyLimpia),
        valido: false,
        estadoConexion: 'error' as const,
        clasificacionValidacion: 'error_conexion' as ClasificacionValidacionIa,
        codigoError: 'PARAMETROS_INCOMPLETOS',
        mensaje: mensajeParametrosIncompletos,
        modelosDisponibles: [],
        modeloRecomendado: null,
        saldoExternoDisponible: false as const,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    }

    const val = await adaptador.validarCredencialYListarModelos(apiKeyLimpia, opcionesConexion);
    return {
      proveedorValidado: dto.proveedorPropuesto,
      nombreProveedor: adaptador.nombreMostrar,
      mascaraSugerida: CifradoCredencialesUtil.generarMascaraVisible(apiKeyLimpia),
      ...val,
      mensaje: SeguridadEndpointIaUtil.redactarSecretosTexto(val.mensaje),
    };
  }

  async agregarCredencial(
    contexto: ContextoUsuario,
    dto: {
      alias: string;
      apiKey: string;
      proveedor: CodigoProveedorIa;
      modeloPrincipal?: string | null;
      modelosAlternativos?: string[];
      habilitado?: boolean;
      autorizadoDatosEmpresariales?: boolean;
      funcionesAutorizadas?: FuncionalidadIa[];
      limites?: LimitesCredencialIaDto;
      validarAlGuardar?: boolean;
      autorizacionValidacionExterna?: boolean;
      endpointPersonalizado?: string | null;
      headersPersonalizados?: Record<string, string> | null;
      parametrosEspecificos?: Record<string, string> | null;
      permitirHostLocal?: boolean;
      protocoloPersonalizado?: string | null;
      metodoAutenticacionPersonalizado?: string | null;
      permitirFailoverHaciaOtrosProveedores?: boolean;
      confirmarDesajusteProveedor?: boolean;
    },
  ): Promise<ConfiguracionCredencialIaDto> {
    this.verificarPermisoAdministracion(contexto);
    const def = this.registry.obtener(dto.proveedor);
    const apiKeyLimpia = (dto.apiKey || '').trim() || (def && !def.requiereApiKey ? 'LOCAL' : '');
    if (!apiKeyLimpia) {
      throw new BadRequestException('La API key es obligatoria.');
    }
    if (!dto.alias || !dto.alias.trim()) {
      throw new BadRequestException('El alias administrativo identificador es obligatorio.');
    }

    const adaptador = this.catalogo.obtenerAdaptador(dto.proveedor);
    const { opciones: opcionesConexion } = await this.validarYPrepararOpcionesConexion(dto.proveedor, {
      endpointPersonalizado: dto.endpointPersonalizado,
      headersPersonalizados: dto.headersPersonalizados,
      parametrosEspecificos: dto.parametrosEspecificos,
      permitirHostLocal: dto.permitirHostLocal,
      protocoloPersonalizado: dto.protocoloPersonalizado,
      metodoAutenticacionPersonalizado: dto.metodoAutenticacionPersonalizado,
    });

    if (apiKeyLimpia !== 'LOCAL' && !dto.confirmarDesajusteProveedor) {
      const deteccion = this.catalogo.detectarFormatoLocalApiKey(
        apiKeyLimpia,
        dto.alias,
        dto.proveedor,
      );
      if (deteccion.advertenciaDesajuste?.hayDesajuste) {
        throw new BadRequestException(deteccion.advertenciaDesajuste.mensaje);
      }
    }

    const cifrado = CifradoCredencialesUtil.cifrarCredencial(apiKeyLimpia);
    const idNuevo = crypto.randomUUID();

    let modelosDisponibles: ModeloIaDisponible[] = [];
    let modeloPrincipal = dto.modeloPrincipal || null;
    let estadoConexion: 'sin_configurar' | 'configurado' | 'validado' | 'error' = 'configurado';
    let estadoSalud: EstadoSaludCredencialIa = 'validacion_pendiente';
    let ultimoMensajeValidacion: string | null = 'Credencial guardada pendiente de validación.';
    let ultimoError: string | null = null;
    let fechaUltimaValidacion: string | null = null;
    let estadoCatalogo: 'completo' | 'vacio_remoto' | 'no_soportado_manual' | undefined;
    let notaCatalogo: string | null = null;

    if (dto.validarAlGuardar !== false) {
      if (dto.autorizacionValidacionExterna === false) {
        throw new BadRequestException(
          'Marque la autorización de validación o desmarque la validación automática.',
        );
      }
      const val = await adaptador.validarCredencialYListarModelos(apiKeyLimpia, opcionesConexion);
      estadoConexion = val.estadoConexion;
      ultimoMensajeValidacion = SeguridadEndpointIaUtil.redactarSecretosTexto(val.mensaje);
      fechaUltimaValidacion = new Date().toISOString();
      estadoCatalogo = val.estadoCatalogo;
      notaCatalogo = val.notaCatalogo || null;
      if (val.valido) {
        modelosDisponibles = val.modelosDisponibles;
        estadoSalud = 'disponible';
        if (
          !modeloPrincipal ||
          (modelosDisponibles.length > 0 &&
            estadoCatalogo === 'completo' &&
            !modelosDisponibles.some((m) => m.id === modeloPrincipal))
        ) {
          modeloPrincipal = val.modeloRecomendado || modelosDisponibles[0]?.id || modeloPrincipal;
        }
      } else {
        ultimoError = ultimoMensajeValidacion;
        estadoSalud =
          val.clasificacionValidacion === 'credencial_invalida' || val.clasificacionValidacion === 'sin_permisos'
            ? 'credencial_invalida'
            : val.clasificacionValidacion === 'cuota_agotada'
              ? 'cuota_agotada_confirmada'
              : val.clasificacionValidacion === 'limite_temporal'
                ? 'limite_temporal_alcanzado'
                : 'error_conexion';
      }
    }

    if (
      modeloPrincipal &&
      estadoCatalogo === 'completo' &&
      modelosDisponibles.length > 0 &&
      !modelosDisponibles.some((m) => m.id === modeloPrincipal)
    ) {
      throw new BadRequestException(
        `El modelo «${modeloPrincipal}» no es compatible con la cuenta en ${adaptador.nombreMostrar}.`,
      );
    }

    const habilitadoFinal =
      dto.habilitado !== undefined
        ? Boolean(dto.habilitado)
        : estadoConexion === 'validado';

    if (!habilitadoFinal) {
      estadoSalud = 'deshabilitado';
    }

    const funciones: FuncionalidadIa[] =
      Array.isArray(dto.funcionesAutorizadas) && dto.funcionesAutorizadas.length > 0
        ? dto.funcionesAutorizadas
        : ['chatbot', 'extraccion_m06'];

    const ahoraIso = new Date().toISOString();
    const filaDb = this.resolverFilaAlmacenamientoProveedor(dto.proveedor);
    const esLegacy = this.esProveedorLegacy(dto.proveedor);

    const creada = await this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      // Bloquear filas existentes de la organización para calcular la siguiente prioridad de forma atómica
      const todasRes = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1 FOR UPDATE`,
        [contexto.organizacionId],
      );

      let maxPrioridad = 0;
      let rowProveedor: any = null;
      for (const r of todasRes.rows) {
        if (r.proveedor === filaDb) rowProveedor = r;
        const m = this.extraerMetadatosFila(r);
        for (const c of this.obtenerTodasConfiguracionesMeta(m)) {
          if (c.prioridad > maxPrioridad) maxPrioridad = c.prioridad;
        }
      }

      const nuevaCfg: ConfiguracionCredencialIaDto = {
        id: idNuevo,
        organizacionId: contexto.organizacionId,
        alias: dto.alias.trim(),
        proveedor: dto.proveedor,
        nombreProveedor: adaptador.nombreMostrar,
        mascaraVisible: apiKeyLimpia === 'LOCAL' ? 'SIN-CLAVE-LOCAL' : cifrado.mascaraVisible,
        tieneCredencial: true,
        modeloPrincipal,
        modelosAlternativos: Array.isArray(dto.modelosAlternativos) ? dto.modelosAlternativos : [],
        modelosDeshabilitados: [],
        modelosDisponibles,
        fechaCatalogoModelos: fechaUltimaValidacion,
        prioridad: maxPrioridad + 1,
        habilitado: habilitadoFinal,
        autorizadoDatosEmpresariales:
          dto.autorizadoDatosEmpresariales !== undefined
            ? Boolean(dto.autorizadoDatosEmpresariales)
            : habilitadoFinal,
        funcionesAutorizadas: funciones,
        estadoConexion,
        estadoSalud,
        ultimoMensajeValidacion,
        ultimoError,
        fechaUltimaValidacion,
        enfriamientoHastaIso: null,
        limites: {
          presupuestoMaximoUsd: dto.limites?.presupuestoMaximoUsd ?? null,
          limiteDiarioSolicitudes: dto.limites?.limiteDiarioSolicitudes ?? null,
          limiteMensualSolicitudes: dto.limites?.limiteMensualSolicitudes ?? null,
          solicitudesMaximasTotal: dto.limites?.solicitudesMaximasTotal ?? null,
          tokensMaximosTotal: dto.limites?.tokensMaximosTotal ?? null,
          umbralAdvertenciaPorcentaje: dto.limites?.umbralAdvertenciaPorcentaje ?? 80,
          paradaEstrictaPresupuesto: dto.limites?.paradaEstrictaPresupuesto ?? true,
          enfriamientoSegundosRateLimit: dto.limites?.enfriamientoSegundosRateLimit ?? 30,
          limiteConcurrencia: dto.limites?.limiteConcurrencia ?? null,
        },
        consumo: this.crearConsumoInicial(),
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        administradorResponsableId: contexto.usuarioId,
        administradorResponsableNombre: contexto.nombreCompleto || contexto.correo,
        fechaCreacion: ahoraIso,
        fechaModificacion: ahoraIso,
        versionFila: 1,
        endpointPersonalizado: opcionesConexion.endpointPersonalizado || null,
        headersPersonalizados: opcionesConexion.headersPersonalizados || null,
        parametrosEspecificos: opcionesConexion.parametrosEspecificos || null,
        permitirHostLocal: Boolean(opcionesConexion.permitirHostLocal),
        protocoloPersonalizado: opcionesConexion.protocoloPersonalizado || null,
        metodoAutenticacionPersonalizado: opcionesConexion.metodoAutenticacionPersonalizado || null,
        permitirFailoverHaciaOtrosProveedores: dto.permitirFailoverHaciaOtrosProveedores !== false,
        modelosManuales: [],
        estadoCatalogo: estadoCatalogo || (modelosDisponibles.length > 0 ? 'completo' : 'vacio_remoto'),
        notaCatalogo,
      };

      const evento: EventoAuditoriaIaDto = {
        id: crypto.randomUUID(),
        fechaIso: ahoraIso,
        categoria: 'administrativo',
        tipoEvento: 'ALTA_CREDENCIAL',
        configuracionId: nuevaCfg.id,
        aliasConfiguracion: nuevaCfg.alias,
        proveedor: dto.proveedor,
        modelo: modeloPrincipal || undefined,
        actorId: contexto.usuarioId,
        actorNombre: contexto.nombreCompleto || contexto.correo,
        resultado: estadoConexion === 'error' ? 'fallido' : 'exitoso',
        detalle: `Registro de credencial «${nuevaCfg.alias}» (${adaptador.nombreMostrar} · ${nuevaCfg.mascaraVisible}) en prioridad ${nuevaCfg.prioridad}.`,
      };

      await this.persistirCambioEnProveedor(
        cliente,
        contexto,
        filaDb,
        rowProveedor,
        (meta, boveda) => {
          boveda.boveda[nuevaCfg.id] = cifrado;
          if (esLegacy) {
            meta.configuraciones.push(nuevaCfg);
            if (modelosDisponibles.length > 0) {
              meta.modelosCatalogo = modelosDisponibles;
            }
          } else {
            meta.configuracionesUniversales = meta.configuracionesUniversales || [];
            meta.configuracionesUniversales.push(nuevaCfg);
          }
          meta.eventosAuditoria = [evento, ...meta.eventosAuditoria].slice(0, 120);
        },
      );

      return nuevaCfg;
    });

    if (estadoSalud === 'credencial_invalida') {
      await this.emitirAlertaOutboxIa(contexto.organizacionId, {
        tipoEvento: 'ia_api_key_invalida',
        severidad: 'advertencia',
        titulo: `API Key inválida en ${adaptador.nombreMostrar}`,
        mensaje: `La credencial «${creada.alias}» fue rechazada durante el registro.`,
        claveDeduplicacion: `invalid-${creada.id}`,
        entidadClave: { configuracionId: creada.id, proveedor: dto.proveedor },
      });
    }

    return creada;
  }

  async actualizarCredencial(
    contexto: ContextoUsuario,
    credencialId: string,
    dto: {
      alias?: string;
      apiKey?: string;
      modeloPrincipal?: string | null;
      modelosAlternativos?: string[];
      modelosDeshabilitados?: string[];
      habilitado?: boolean;
      autorizadoDatosEmpresariales?: boolean;
      funcionesAutorizadas?: FuncionalidadIa[];
      limites?: LimitesCredencialIaDto;
      validarAlGuardar?: boolean;
      endpointPersonalizado?: string | null;
      headersPersonalizados?: Record<string, string> | null;
      parametrosEspecificos?: Record<string, string> | null;
      permitirHostLocal?: boolean;
      protocoloPersonalizado?: string | null;
      metodoAutenticacionPersonalizado?: string | null;
      permitirFailoverHaciaOtrosProveedores?: boolean;
    },
  ): Promise<ConfiguracionCredencialIaDto> {
    this.verificarPermisoAdministracion(contexto);
    const ahoraIso = new Date().toISOString();

    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const todasRes = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1 FOR UPDATE`,
        [contexto.organizacionId],
      );

      let filaObjetivo: any = null;
      let esUniversal = false;
      let indice = -1;
      for (const r of todasRes.rows) {
        const m = this.extraerMetadatosFila(r);
        const idxLeg = m.configuraciones.findIndex((c) => c.id === credencialId);
        if (idxLeg !== -1) {
          filaObjetivo = r;
          indice = idxLeg;
          esUniversal = false;
          break;
        }
        const univs = m.configuracionesUniversales || [];
        const idxUniv = univs.findIndex((c) => c.id === credencialId);
        if (idxUniv !== -1) {
          filaObjetivo = r;
          indice = idxUniv;
          esUniversal = true;
          break;
        }
      }

      if (!filaObjetivo || indice === -1) {
        throw new NotFoundException('Configuración de credencial IA no encontrada.');
      }

      const meta = this.extraerMetadatosFila(filaObjetivo);
      const boveda = this.leerBoveda(
        filaObjetivo.credencial_cifrada,
        filaObjetivo.vector_inicializacion,
        filaObjetivo.etiqueta_autenticacion,
        filaObjetivo.id,
      );
      const listaObjetivo = esUniversal
        ? meta.configuracionesUniversales || []
        : meta.configuraciones;
      const actual = this.fusionarConRuntime(contexto.organizacionId, listaObjetivo[indice]);
      const adaptador = this.catalogo.obtenerAdaptador(actual.proveedor);

      const { opciones: opcionesConexion } = await this.validarYPrepararOpcionesConexion(actual.proveedor, {
        endpointPersonalizado:
          dto.endpointPersonalizado !== undefined
            ? dto.endpointPersonalizado
            : actual.endpointPersonalizado,
        headersPersonalizados:
          dto.headersPersonalizados !== undefined
            ? dto.headersPersonalizados
            : actual.headersPersonalizados,
        parametrosEspecificos:
          dto.parametrosEspecificos !== undefined
            ? dto.parametrosEspecificos
            : actual.parametrosEspecificos,
        permitirHostLocal:
          dto.permitirHostLocal !== undefined
            ? dto.permitirHostLocal
            : actual.permitirHostLocal,
        protocoloPersonalizado:
          dto.protocoloPersonalizado !== undefined
            ? dto.protocoloPersonalizado
            : actual.protocoloPersonalizado,
        metodoAutenticacionPersonalizado:
          dto.metodoAutenticacionPersonalizado !== undefined
            ? dto.metodoAutenticacionPersonalizado
            : actual.metodoAutenticacionPersonalizado,
      });

      let apiKeyPlanaParaValidar: string | null = null;
      let nuevoCifrado: ResultadoCifradoCredencial | null = null;
      if (dto.apiKey && dto.apiKey.trim()) {
        apiKeyPlanaParaValidar = dto.apiKey.trim();
        nuevoCifrado = CifradoCredencialesUtil.cifrarCredencial(apiKeyPlanaParaValidar);
      } else if (dto.validarAlGuardar) {
        const enc = boveda.boveda[actual.id];
        if (enc) {
          try {
            apiKeyPlanaParaValidar = CifradoCredencialesUtil.descifrarCredencial(
              enc.credencialCifrada,
              enc.vectorInicializacion,
              enc.etiquetaAutenticacion,
            );
          } catch {
            throw new BadRequestException(
              'No fue posible descifrar la clave almacenada con la llave maestra vigente. Reemplácela ingresando la API key.',
            );
          }
        }
      }

      let modelosDisponibles = actual.modelosDisponibles;
      let fechaCatalogoModelos = actual.fechaCatalogoModelos;
      let estadoConexion = actual.estadoConexion;
      let estadoSalud = actual.estadoSalud;
      let ultimoMensajeValidacion = actual.ultimoMensajeValidacion;
      let ultimoError = actual.ultimoError;
      let fechaUltimaValidacion = actual.fechaUltimaValidacion;
      let estadoCatalogo = actual.estadoCatalogo;
      let notaCatalogo = actual.notaCatalogo;
      let modeloPrincipal = dto.modeloPrincipal !== undefined ? dto.modeloPrincipal : actual.modeloPrincipal;

      if (apiKeyPlanaParaValidar && dto.validarAlGuardar) {
        const val = await adaptador.validarCredencialYListarModelos(
          apiKeyPlanaParaValidar,
          opcionesConexion,
        );
        estadoConexion = val.estadoConexion;
        ultimoMensajeValidacion = SeguridadEndpointIaUtil.redactarSecretosTexto(val.mensaje);
        fechaUltimaValidacion = ahoraIso;
        estadoCatalogo = val.estadoCatalogo ?? estadoCatalogo;
        notaCatalogo = val.notaCatalogo ?? notaCatalogo;
        if (val.valido) {
          modelosDisponibles = this.catalogoModelos.combinarConModelosManuales(
            val.modelosDisponibles as any[],
            (actual.modelosManuales || []) as any[],
          ) as any[];
          fechaCatalogoModelos = ahoraIso;
          estadoSalud = 'disponible';
          ultimoError = null;
          if (
            !modeloPrincipal ||
            (estadoCatalogo === 'completo' &&
              modelosDisponibles.length > 0 &&
              !modelosDisponibles.some((m) => m.id === modeloPrincipal))
          ) {
            modeloPrincipal = val.modeloRecomendado || modelosDisponibles[0]?.id || modeloPrincipal;
          }
        } else {
          ultimoError = ultimoMensajeValidacion;
          estadoSalud =
            val.clasificacionValidacion === 'credencial_invalida'
              ? 'credencial_invalida'
              : val.clasificacionValidacion === 'cuota_agotada'
                ? 'cuota_agotada_confirmada'
                : val.clasificacionValidacion === 'limite_temporal'
                  ? 'limite_temporal_alcanzado'
                  : 'error_conexion';
        }
      }

      const habilitadoFinal =
        dto.habilitado !== undefined ? Boolean(dto.habilitado) : actual.habilitado;
      if (!habilitadoFinal) {
        estadoSalud = 'deshabilitado';
      } else if (estadoSalud === 'deshabilitado') {
        estadoSalud = estadoConexion === 'validado' ? 'disponible' : 'validacion_pendiente';
      }

      const actualizado: ConfiguracionCredencialIaDto = {
        ...actual,
        alias: dto.alias?.trim() || actual.alias,
        mascaraVisible: nuevoCifrado ? nuevoCifrado.mascaraVisible : actual.mascaraVisible,
        modeloPrincipal,
        modelosAlternativos: dto.modelosAlternativos ?? actual.modelosAlternativos,
        modelosDeshabilitados: dto.modelosDeshabilitados ?? actual.modelosDeshabilitados,
        modelosDisponibles,
        fechaCatalogoModelos,
        habilitado: habilitadoFinal,
        autorizadoDatosEmpresariales:
          dto.autorizadoDatosEmpresariales !== undefined
            ? Boolean(dto.autorizadoDatosEmpresariales)
            : actual.autorizadoDatosEmpresariales,
        funcionesAutorizadas:
          dto.funcionesAutorizadas && dto.funcionesAutorizadas.length > 0
            ? dto.funcionesAutorizadas
            : actual.funcionesAutorizadas,
        estadoConexion,
        estadoSalud,
        ultimoMensajeValidacion,
        ultimoError,
        fechaUltimaValidacion,
        enfriamientoHastaIso: estadoSalud === 'disponible' ? null : actual.enfriamientoHastaIso,
        limites: dto.limites ? { ...actual.limites, ...dto.limites } : actual.limites,
        endpointPersonalizado: opcionesConexion.endpointPersonalizado ?? actual.endpointPersonalizado,
        headersPersonalizados: opcionesConexion.headersPersonalizados ?? actual.headersPersonalizados,
        parametrosEspecificos: opcionesConexion.parametrosEspecificos ?? actual.parametrosEspecificos,
        permitirHostLocal: Boolean(opcionesConexion.permitirHostLocal),
        protocoloPersonalizado: opcionesConexion.protocoloPersonalizado ?? actual.protocoloPersonalizado,
        metodoAutenticacionPersonalizado:
          opcionesConexion.metodoAutenticacionPersonalizado ?? actual.metodoAutenticacionPersonalizado,
        permitirFailoverHaciaOtrosProveedores:
          dto.permitirFailoverHaciaOtrosProveedores !== undefined
            ? Boolean(dto.permitirFailoverHaciaOtrosProveedores)
            : actual.permitirFailoverHaciaOtrosProveedores ?? true,
        estadoCatalogo,
        notaCatalogo,
        administradorResponsableId: contexto.usuarioId,
        administradorResponsableNombre: contexto.nombreCompleto || contexto.correo,
        fechaModificacion: ahoraIso,
        versionFila: actual.versionFila + 1,
      };

      const tipoEv =
        dto.apiKey
          ? 'ACTUALIZACION_CREDENCIAL'
          : dto.habilitado !== undefined && dto.habilitado !== actual.habilitado
            ? dto.habilitado
              ? 'ACTIVACION_CREDENCIAL'
              : 'DESACTIVACION_CREDENCIAL'
            : dto.limites
              ? 'CAMBIO_LIMITE'
              : 'CAMBIO_MODELO';

      const evento: EventoAuditoriaIaDto = {
        id: crypto.randomUUID(),
        fechaIso: ahoraIso,
        categoria: 'administrativo',
        tipoEvento: tipoEv,
        configuracionId: actualizado.id,
        aliasConfiguracion: actualizado.alias,
        proveedor: actualizado.proveedor,
        modelo: actualizado.modeloPrincipal || undefined,
        actorId: contexto.usuarioId,
        actorNombre: contexto.nombreCompleto || contexto.correo,
        resultado: 'exitoso',
        detalle: `Actualización (${tipoEv}) sobre «${actualizado.alias}». Estado: ${actualizado.estadoSalud}.`,
      };

      await this.persistirCambioEnProveedor(
        cliente,
        contexto,
        this.resolverFilaAlmacenamientoProveedor(actualizado.proveedor),
        filaObjetivo,
        (m, b) => {
          if (nuevoCifrado) {
            b.boveda[actualizado.id] = nuevoCifrado;
          }
          if (esUniversal) {
            m.configuracionesUniversales = m.configuracionesUniversales || [];
            m.configuracionesUniversales[indice] = actualizado;
          } else {
            m.configuraciones[indice] = actualizado;
            if (modelosDisponibles.length > 0) {
              m.modelosCatalogo = modelosDisponibles;
            }
          }
          m.eventosAuditoria = [evento, ...m.eventosAuditoria].slice(0, 120);
        },
      );

      this.limpiarRuntimeConfig(contexto.organizacionId, actualizado.id);
      return actualizado;
    });
  }

  async agregarModeloPersonalizado(
    contexto: ContextoUsuario,
    credencialId: string,
    dto: { id: string; nombre?: string; limiteContextoTokens?: number | null; capacidades?: string[] },
  ): Promise<ConfiguracionCredencialIaDto> {
    this.verificarPermisoAdministracion(contexto);
    const idLimpio = (dto.id || '').trim();
    if (!idLimpio) {
      throw new BadRequestException('El identificador del modelo manual es obligatorio.');
    }
    const ahoraIso = new Date().toISOString();

    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const todasRes = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1 FOR UPDATE`,
        [contexto.organizacionId],
      );

      let filaObjetivo: any = null;
      let esUniversal = false;
      let indice = -1;
      for (const r of todasRes.rows) {
        const m = this.extraerMetadatosFila(r);
        const iLeg = m.configuraciones.findIndex((c) => c.id === credencialId);
        if (iLeg !== -1) {
          filaObjetivo = r;
          indice = iLeg;
          esUniversal = false;
          break;
        }
        const iUniv = (m.configuracionesUniversales || []).findIndex((c) => c.id === credencialId);
        if (iUniv !== -1) {
          filaObjetivo = r;
          indice = iUniv;
          esUniversal = true;
          break;
        }
      }

      if (!filaObjetivo || indice === -1) {
        throw new NotFoundException('Credencial IA no encontrada.');
      }

      const meta = this.extraerMetadatosFila(filaObjetivo);
      const actual = esUniversal ? (meta.configuracionesUniversales || [])[indice] : meta.configuraciones[indice];
      const def = this.registry.obtener(actual.proveedor);
      const capsPistas = Array.isArray(dto.capacidades)
        ? {
            chat: dto.capacidades.includes('chat'),
            vision: dto.capacidades.includes('vision'),
            razonamiento: dto.capacidades.includes('razonamiento'),
            toolCalling: dto.capacidades.includes('tool_calling'),
          }
        : undefined;

      const modeloNorm = this.catalogoModelos.normalizarModelo(
        {
          id: idLimpio,
          nombre: (dto.nombre || idLimpio).trim(),
          proveedor: actual.proveedor,
          limiteContextoTokens: dto.limiteContextoTokens ?? null,
          esManual: true,
          origenCatalogo: 'manual',
          fechaUltimaComprobacion: ahoraIso,
          pistasCapacidades: capsPistas,
        },
        def,
      );

      const manualesPrev = (actual.modelosManuales || []).filter((m) => m.id !== idLimpio);
      const nuevosManuales = [...manualesPrev, modeloNorm as any];
      const modelosDisponibles = this.catalogoModelos.combinarConModelosManuales(
        actual.modelosDisponibles as any[],
        nuevosManuales as any[],
      ) as any[];

      const actualizado: ConfiguracionCredencialIaDto = {
        ...actual,
        modelosManuales: nuevosManuales,
        modelosDisponibles,
        modeloPrincipal: actual.modeloPrincipal || idLimpio,
        fechaCatalogoModelos: ahoraIso,
        fechaModificacion: ahoraIso,
      };

      const ev: EventoAuditoriaIaDto = {
        id: crypto.randomUUID(),
        fechaIso: ahoraIso,
        categoria: 'administrativo',
        tipoEvento: 'REGISTRO_MODELO_MANUAL',
        configuracionId: actual.id,
        aliasConfiguracion: actual.alias,
        proveedor: actual.proveedor,
        modelo: idLimpio,
        actorId: contexto.usuarioId,
        actorNombre: contexto.nombreCompleto || contexto.correo,
        resultado: 'exitoso',
        detalle: `Modelo manual «${idLimpio}» agregado a credencial «${actual.alias}».`,
      };

      await this.persistirCambioEnProveedor(
        cliente,
        contexto,
        this.resolverFilaAlmacenamientoProveedor(actual.proveedor),
        filaObjetivo,
        (m) => {
          if (esUniversal) {
            m.configuracionesUniversales = m.configuracionesUniversales || [];
            m.configuracionesUniversales[indice] = actualizado;
          } else {
            m.configuraciones[indice] = actualizado;
          }
          m.eventosAuditoria = [ev, ...m.eventosAuditoria].slice(0, 120);
        },
      );

      return actualizado;
    });
  }

  async reordenarPrioridades(
    contexto: ContextoUsuario,
    ordenIds: string[],
  ): Promise<ConfiguracionCredencialIaDto[]> {
    this.verificarPermisoAdministracion(contexto);
    if (!Array.isArray(ordenIds) || ordenIds.length === 0) {
      throw new BadRequestException('Debe enviar el arreglo ordenado de identificadores de credenciales.');
    }
    const unicos = Array.from(new Set(ordenIds));
    if (unicos.length !== ordenIds.length) {
      throw new BadRequestException('No se permiten prioridades ni identificadores duplicados.');
    }

    const ahoraIso = new Date().toISOString();

    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1 FOR UPDATE`,
        [contexto.organizacionId],
      );

      const mapaPrioridad = new Map<string, number>();
      unicos.forEach((id, idx) => mapaPrioridad.set(id, idx + 1));

      let siguienteExtra = unicos.length + 1;
      const todasActualizadas: ConfiguracionCredencialIaDto[] = [];

      for (const row of res.rows) {
        const meta = this.extraerMetadatosFila(row);
        const univs = meta.configuracionesUniversales || [];
        if (meta.configuraciones.length === 0 && univs.length === 0) continue;

        let tocada = false;
        const mapearLista = (arr: ConfiguracionCredencialIaDto[]) =>
          arr.map((c) => {
            const nuevaPrio = mapaPrioridad.has(c.id) ? mapaPrioridad.get(c.id)! : siguienteExtra++;
            if (c.prioridad !== nuevaPrio) {
              tocada = true;
            }
            const updated = {
              ...this.fusionarConRuntime(contexto.organizacionId, c),
              prioridad: nuevaPrio,
              fechaModificacion: ahoraIso,
              administradorResponsableId: contexto.usuarioId,
              administradorResponsableNombre: contexto.nombreCompleto || contexto.correo,
            };
            todasActualizadas.push(updated);
            return updated;
          });

        const nuevasCfgs = mapearLista(meta.configuraciones);
        const nuevasUnivs = mapearLista(univs);

        if (tocada) {
          const ev: EventoAuditoriaIaDto = {
            id: crypto.randomUUID(),
            fechaIso: ahoraIso,
            categoria: 'administrativo',
            tipoEvento: 'CAMBIO_PRIORIDAD',
            proveedor: row.proveedor,
            actorId: contexto.usuarioId,
            actorNombre: contexto.nombreCompleto || contexto.correo,
            resultado: 'exitoso',
            detalle: `Reordenamiento transaccional de prioridades (${[...nuevasCfgs, ...nuevasUnivs].map((x) => `${x.alias}=#${x.prioridad}`).join(', ')}).`,
          };

          await this.persistirCambioEnProveedor(
            cliente,
            contexto,
            row.proveedor as CodigoProveedorIa,
            row,
            (m) => {
              m.configuraciones = nuevasCfgs;
              m.configuracionesUniversales = nuevasUnivs;
              m.eventosAuditoria = [ev, ...m.eventosAuditoria].slice(0, 120);
            },
          );
        }
      }

      return this.normalizarPrioridadesLista(todasActualizadas);
    });
  }

  async probarYRecuperarCredencialPorId(
    contexto: ContextoUsuario,
    credencialId: string,
    modeloOpcional?: string,
  ): Promise<{
    disponible: boolean;
    configuracion: ConfiguracionCredencialIaDto;
    mensaje: string;
  }> {
    this.verificarPermisoAdministracion(contexto);
    const ahoraIso = new Date().toISOString();

    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1 FOR UPDATE`,
        [contexto.organizacionId],
      );

      let filaObj: any = null;
      let idxObj = -1;
      let esUniversal = false;
      for (const r of res.rows) {
        const m = this.extraerMetadatosFila(r);
        const i = m.configuraciones.findIndex((c) => c.id === credencialId);
        if (i !== -1) {
          filaObj = r;
          idxObj = i;
          esUniversal = false;
          break;
        }
        const iu = (m.configuracionesUniversales || []).findIndex((c) => c.id === credencialId);
        if (iu !== -1) {
          filaObj = r;
          idxObj = iu;
          esUniversal = true;
          break;
        }
      }
      if (!filaObj || idxObj === -1) {
        throw new NotFoundException('Credencial IA no encontrada.');
      }

      const meta = this.extraerMetadatosFila(filaObj);
      const boveda = this.leerBoveda(
        filaObj.credencial_cifrada,
        filaObj.vector_inicializacion,
        filaObj.etiqueta_autenticacion,
        filaObj.id,
      );
      const cfgRaw = esUniversal
        ? (meta.configuracionesUniversales || [])[idxObj]
        : meta.configuraciones[idxObj];
      const cfg = this.fusionarConRuntime(contexto.organizacionId, cfgRaw);
      const enc = boveda.boveda[cfg.id];
      if (!enc) {
        throw new BadRequestException('No existe secreto cifrado asociado a esta configuración.');
      }

      const apiKey = CifradoCredencialesUtil.descifrarCredencial(
        enc.credencialCifrada,
        enc.vectorInicializacion,
        enc.etiquetaAutenticacion,
      );

      const adaptador = this.catalogo.obtenerAdaptador(cfg.proveedor);
      const opcionesCon = this.extraerOpcionesConexion(cfg);
      const modeloEvaluar = modeloOpcional || cfg.modeloPrincipal;
      let disponible = false;
      let mensaje = '';
      let modelosActualizados = cfg.modelosDisponibles;
      let estadoSalud: EstadoSaludCredencialIa = cfg.estadoSalud;
      let estadoCatalogo = cfg.estadoCatalogo;
      let notaCatalogo = cfg.notaCatalogo;

      if (modeloEvaluar) {
        const check = await adaptador.verificarDisponibilidadModelo(
          apiKey,
          modeloEvaluar,
          false,
          opcionesCon,
        );
        disponible = check.disponible;
        mensaje = SeguridadEndpointIaUtil.redactarSecretosTexto(check.mensaje);
        if (disponible) {
          const val = await adaptador.validarCredencialYListarModelos(apiKey, opcionesCon);
          if (val.valido) {
            modelosActualizados = this.catalogoModelos.combinarConModelosManuales(
              val.modelosDisponibles as any[],
              (cfg.modelosManuales || []) as any[],
            ) as any[];
            estadoCatalogo = val.estadoCatalogo ?? estadoCatalogo;
            notaCatalogo = val.notaCatalogo ?? notaCatalogo;
          }
          estadoSalud = cfg.habilitado ? 'disponible' : 'deshabilitado';
        } else {
          estadoSalud =
            check.tipoError === 'credencial_invalida'
              ? 'credencial_invalida'
              : check.tipoError === 'cuota_agotada'
                ? 'cuota_agotada_confirmada'
                : check.tipoError === 'limite_temporal'
                  ? 'limite_temporal_alcanzado'
                  : check.tipoError === 'modelo_incompatible'
                    ? 'modelo_incompatible'
                    : 'error_conexion';
        }
      } else {
        const val = await adaptador.validarCredencialYListarModelos(apiKey, opcionesCon);
        disponible = val.valido;
        mensaje = SeguridadEndpointIaUtil.redactarSecretosTexto(val.mensaje);
        estadoCatalogo = val.estadoCatalogo ?? estadoCatalogo;
        notaCatalogo = val.notaCatalogo ?? notaCatalogo;
        if (val.valido) {
          modelosActualizados = this.catalogoModelos.combinarConModelosManuales(
            val.modelosDisponibles as any[],
            (cfg.modelosManuales || []) as any[],
          ) as any[];
          estadoSalud = cfg.habilitado ? 'disponible' : 'deshabilitado';
        } else {
          estadoSalud =
            val.clasificacionValidacion === 'credencial_invalida'
              ? 'credencial_invalida'
              : val.clasificacionValidacion === 'cuota_agotada'
                ? 'cuota_agotada_confirmada'
                : val.clasificacionValidacion === 'limite_temporal'
                  ? 'limite_temporal_alcanzado'
                  : 'error_conexion';
        }
      }

      const actualizada: ConfiguracionCredencialIaDto = {
        ...cfg,
        modeloPrincipal: modeloEvaluar || cfg.modeloPrincipal || modelosActualizados[0]?.id || null,
        modelosDisponibles: modelosActualizados,
        fechaCatalogoModelos: disponible ? ahoraIso : cfg.fechaCatalogoModelos,
        estadoConexion: disponible ? 'validado' : 'error',
        estadoSalud,
        estadoCatalogo,
        notaCatalogo,
        ultimoMensajeValidacion: mensaje,
        ultimoError: disponible ? null : mensaje,
        fechaUltimaValidacion: ahoraIso,
        enfriamientoHastaIso: disponible ? null : cfg.enfriamientoHastaIso,
        fechaModificacion: ahoraIso,
      };

      const ev: EventoAuditoriaIaDto = {
        id: crypto.randomUUID(),
        fechaIso: ahoraIso,
        categoria: 'administrativo',
        tipoEvento: disponible ? 'RECUPERACION_PROVEEDOR' : 'ERROR_VALIDACION_CREDENCIAL',
        configuracionId: actualizada.id,
        aliasConfiguracion: actualizada.alias,
        proveedor: actualizada.proveedor,
        modelo: actualizada.modeloPrincipal || undefined,
        actorId: contexto.usuarioId,
        actorNombre: contexto.nombreCompleto || contexto.correo,
        resultado: disponible ? 'recuperado' : 'fallido',
        detalle: mensaje,
      };

      await this.persistirCambioEnProveedor(
        cliente,
        contexto,
        this.resolverFilaAlmacenamientoProveedor(actualizada.proveedor),
        filaObj,
        (m) => {
          if (esUniversal) {
            m.configuracionesUniversales = m.configuracionesUniversales || [];
            m.configuracionesUniversales[idxObj] = actualizada;
          } else {
            m.configuraciones[idxObj] = actualizada;
            if (modelosActualizados.length > 0) m.modelosCatalogo = modelosActualizados;
          }
          m.eventosAuditoria = [ev, ...m.eventosAuditoria].slice(0, 120);
        },
      );
      this.limpiarRuntimeConfig(contexto.organizacionId, actualizada.id);

      return {
        disponible,
        configuracion: actualizada,
        mensaje,
      };
    });
  }

  async revocarCredencialPorId(
    contexto: ContextoUsuario,
    credencialId: string,
  ): Promise<{ revocada: true; id: string; configuracionesRestantes: ConfiguracionCredencialIaDto[] }> {
    this.verificarPermisoAdministracion(contexto);
    const ahoraIso = new Date().toISOString();

    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1 FOR UPDATE`,
        [contexto.organizacionId],
      );

      let filaObj: any = null;
      let objetivo: ConfiguracionCredencialIaDto | null = null;
      let esUniversal = false;
      for (const r of res.rows) {
        const m = this.extraerMetadatosFila(r);
        const found = m.configuraciones.find((c) => c.id === credencialId);
        if (found) {
          filaObj = r;
          objetivo = found;
          esUniversal = false;
          break;
        }
        const foundUniv = (m.configuracionesUniversales || []).find((c) => c.id === credencialId);
        if (foundUniv) {
          filaObj = r;
          objetivo = foundUniv;
          esUniversal = true;
          break;
        }
      }

      if (!filaObj || !objetivo) {
        throw new NotFoundException('No se encontró la credencial a revocar.');
      }

      const ev: EventoAuditoriaIaDto = {
        id: crypto.randomUUID(),
        fechaIso: ahoraIso,
        categoria: 'administrativo',
        tipoEvento: 'REVOCACION_CREDENCIAL',
        configuracionId: objetivo.id,
        aliasConfiguracion: objetivo.alias,
        proveedor: objetivo.proveedor,
        actorId: contexto.usuarioId,
        actorNombre: contexto.nombreCompleto || contexto.correo,
        resultado: 'exitoso',
        detalle: `Credencial «${objetivo.alias}» (${objetivo.mascaraVisible}) revocada permanentemente por el administrador.`,
      };

      await this.persistirCambioEnProveedor(
        cliente,
        contexto,
        this.resolverFilaAlmacenamientoProveedor(objetivo.proveedor),
        filaObj,
        (m, b) => {
          delete b.boveda[credencialId];
          if (esUniversal) {
            m.configuracionesUniversales = (m.configuracionesUniversales || []).filter(
              (c) => c.id !== credencialId,
            );
          } else {
            m.configuraciones = m.configuraciones.filter((c) => c.id !== credencialId);
          }
          m.eventosAuditoria = [ev, ...m.eventosAuditoria].slice(0, 120);
        },
      );
      this.limpiarRuntimeConfig(contexto.organizacionId, credencialId);

      // Re-normalizar prioridades restantes
      const lista = await this.listarCredencialesAdministrativas(contexto);
      return {
        revocada: true as const,
        id: credencialId,
        configuracionesRestantes: lista.configuraciones,
      };
    });
  }

  // ============================================================================
  // MÉTODOS LEGACY COMPATIBLES PARA M06 / PANEL RÁPIDO
  // ============================================================================

  async guardarConfiguracionProveedor(
    contexto: ContextoUsuario,
    proveedor: CodigoProveedorIa,
    dto: {
      apiKey?: string;
      habilitado?: boolean;
      modeloSeleccionado?: string | null;
      validarAlGuardar?: boolean;
    },
  ): Promise<EstadoConfiguracionProveedorIaDto> {
    this.verificarPermisoAdministracion(contexto);
    const adaptador = this.catalogo.obtenerAdaptador(proveedor);
    const ahoraIso = new Date().toISOString();

    await this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const actualRes = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1 FOR UPDATE`,
        [contexto.organizacionId],
      );
      const rowProv = actualRes.rows.find((r: any) => r.proveedor === proveedor) || null;
      const meta = this.extraerMetadatosFila(rowProv || { proveedor, nombre_proveedor: adaptador.nombreMostrar });
      const boveda = this.leerBoveda(
        rowProv?.credencial_cifrada || null,
        rowProv?.vector_inicializacion || null,
        rowProv?.etiqueta_autenticacion || null,
        rowProv?.id || proveedor,
      );

      let principal = meta.configuraciones[0] ? this.fusionarConRuntime(contexto.organizacionId, meta.configuraciones[0]) : null;

      let apiKeyPlanaParaValidar: string | null = null;
      let nuevoCifrado: ResultadoCifradoCredencial | null = null;

      if (dto.apiKey && dto.apiKey.trim()) {
        apiKeyPlanaParaValidar = dto.apiKey.trim();
        nuevoCifrado = CifradoCredencialesUtil.cifrarCredencial(apiKeyPlanaParaValidar);
      } else if (principal && boveda.boveda[principal.id] && dto.validarAlGuardar) {
        const enc = boveda.boveda[principal.id];
        try {
          apiKeyPlanaParaValidar = CifradoCredencialesUtil.descifrarCredencial(
            enc.credencialCifrada,
            enc.vectorInicializacion,
            enc.etiquetaAutenticacion,
          );
        } catch {
          throw new BadRequestException(
            `No fue posible descifrar la clave almacenada de ${adaptador.nombreMostrar}. Ingrese nuevamente su API key.`,
          );
        }
      }

      const tieneCredencial = Boolean(nuevoCifrado || (principal && boveda.boveda[principal.id]));
      if (!tieneCredencial && dto.habilitado === true) {
        throw new BadRequestException(
          `No se puede habilitar el proveedor ${adaptador.nombreMostrar} sin registrar una API key válida.`,
        );
      }

      let modelosDisponibles = principal?.modelosDisponibles || meta.modelosCatalogo || [];
      let estadoConexion: 'sin_configurar' | 'configurado' | 'validado' | 'error' =
        tieneCredencial ? principal?.estadoConexion || 'configurado' : 'sin_configurar';
      let ultimoMensajeValidacion = principal?.ultimoMensajeValidacion || null;
      let fechaUltimaValidacion = principal?.fechaUltimaValidacion || null;
      let modeloSeleccionado =
        dto.modeloSeleccionado !== undefined
          ? dto.modeloSeleccionado
          : principal?.modeloPrincipal || null;
      let estadoSalud: EstadoSaludCredencialIa = principal?.estadoSalud || 'validacion_pendiente';

      if (apiKeyPlanaParaValidar && dto.validarAlGuardar !== false) {
        const val = await adaptador.validarCredencialYListarModelos(apiKeyPlanaParaValidar);
        estadoConexion = val.estadoConexion;
        ultimoMensajeValidacion = val.mensaje;
        fechaUltimaValidacion = ahoraIso;
        if (val.valido) {
          modelosDisponibles = val.modelosDisponibles;
          estadoSalud = 'disponible';
          if (!modeloSeleccionado || !modelosDisponibles.some((m) => m.id === modeloSeleccionado)) {
            modeloSeleccionado = val.modeloRecomendado;
          }
        } else {
          modelosDisponibles = [];
          modeloSeleccionado = null;
          estadoSalud =
            val.clasificacionValidacion === 'credencial_invalida' || val.clasificacionValidacion === 'sin_permisos'
              ? 'credencial_invalida'
              : val.clasificacionValidacion === 'cuota_agotada'
                ? 'cuota_agotada_confirmada'
                : val.clasificacionValidacion === 'limite_temporal'
                  ? 'limite_temporal_alcanzado'
                  : 'error_conexion';
        }
      }

      if (
        modeloSeleccionado &&
        modelosDisponibles.length > 0 &&
        !modelosDisponibles.some((m) => m.id === modeloSeleccionado)
      ) {
        throw new BadRequestException(
          `El modelo «${modeloSeleccionado}» no es compatible o no está disponible para la credencial configurada en ${adaptador.nombreMostrar}.`,
        );
      }

      const habilitadoFinal =
        dto.habilitado !== undefined
          ? Boolean(dto.habilitado)
          : Boolean(dto.apiKey?.trim() && estadoConexion === 'validado')
            ? true
            : principal
              ? Boolean(principal.habilitado)
              : Boolean(tieneCredencial && estadoConexion === 'validado');

      if (!habilitadoFinal) {
        estadoSalud = 'deshabilitado';
      }

      // Calcular siguiente prioridad si es nueva
      let maxPrio = 0;
      for (const r of actualRes.rows) {
        const m = this.extraerMetadatosFila(r);
        for (const c of m.configuraciones) {
          if (c.prioridad > maxPrio) maxPrio = c.prioridad;
        }
      }

      if (!principal && tieneCredencial) {
        const idCred = crypto.randomUUID();
        principal = {
          id: idCred,
          organizacionId: contexto.organizacionId,
          alias: `${adaptador.nombreMostrar} — Principal`,
          proveedor,
          nombreProveedor: adaptador.nombreMostrar,
          mascaraVisible: nuevoCifrado!.mascaraVisible,
          tieneCredencial: true,
          modeloPrincipal: modeloSeleccionado,
          modelosAlternativos: [],
          modelosDeshabilitados: [],
          modelosDisponibles,
          fechaCatalogoModelos: fechaUltimaValidacion,
          prioridad: maxPrio + 1,
          habilitado: habilitadoFinal,
          autorizadoDatosEmpresariales: habilitadoFinal,
          funcionesAutorizadas: ['chatbot', 'extraccion_m06'],
          estadoConexion,
          estadoSalud,
          ultimoMensajeValidacion,
          ultimoError: estadoConexion === 'error' ? ultimoMensajeValidacion : null,
          fechaUltimaValidacion,
          enfriamientoHastaIso: null,
          limites: { paradaEstrictaPresupuesto: true, enfriamientoSegundosRateLimit: 30 },
          consumo: this.crearConsumoInicial(),
          saldoExternoDisponible: false,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
          administradorResponsableId: contexto.usuarioId,
          administradorResponsableNombre: contexto.nombreCompleto || contexto.correo,
          fechaCreacion: ahoraIso,
          fechaModificacion: ahoraIso,
          versionFila: 1,
        };
      } else if (principal) {
        const funcionesUnificadas: FuncionalidadIa[] = Array.from(
          new Set<FuncionalidadIa>([...(principal.funcionesAutorizadas || []), 'extraccion_m06', 'chatbot']),
        );
        principal = {
          ...principal,
          mascaraVisible: nuevoCifrado ? nuevoCifrado.mascaraVisible : principal.mascaraVisible,
          modeloPrincipal: modeloSeleccionado,
          modelosDisponibles,
          fechaCatalogoModelos: fechaUltimaValidacion || principal.fechaCatalogoModelos,
          habilitado: habilitadoFinal,
          autorizadoDatosEmpresariales: habilitadoFinal ? true : principal.autorizadoDatosEmpresariales,
          funcionesAutorizadas: funcionesUnificadas,
          estadoConexion,
          estadoSalud,
          ultimoMensajeValidacion,
          ultimoError: estadoConexion === 'error' ? ultimoMensajeValidacion : null,
          fechaUltimaValidacion,
          enfriamientoHastaIso: estadoSalud === 'disponible' ? null : principal.enfriamientoHastaIso,
          fechaModificacion: ahoraIso,
          administradorResponsableId: contexto.usuarioId,
          administradorResponsableNombre: contexto.nombreCompleto || contexto.correo,
        };
      }

      const evConfig: EventoAuditoriaIaDto = {
        id: crypto.randomUUID(),
        fechaIso: ahoraIso,
        categoria: 'administrativo',
        tipoEvento: dto.validarAlGuardar ? 'VALIDACION_CREDENCIAL' : 'CONFIGURACION_PROVEEDOR',
        configuracionId: principal?.id,
        aliasConfiguracion: principal?.alias,
        proveedor,
        modelo: modeloSeleccionado || undefined,
        actorId: contexto.usuarioId,
        actorNombre: contexto.nombreCompleto || contexto.correo,
        resultado: estadoConexion === 'error' ? 'fallido' : 'exitoso',
        detalle:
          ultimoMensajeValidacion ||
          `Configuración rápida de ${adaptador.nombreMostrar} actualizada (habilitado=${habilitadoFinal}).`,
      };

      await this.persistirCambioEnProveedor(
        cliente,
        contexto,
        proveedor,
        rowProv,
        (m, b) => {
          if (principal) {
            if (nuevoCifrado) b.boveda[principal.id] = nuevoCifrado;
            if (m.configuraciones.length === 0) {
              m.configuraciones.push(principal);
            } else {
              m.configuraciones[0] = principal;
            }
          }
          if (modelosDisponibles.length > 0) {
            m.modelosCatalogo = modelosDisponibles;
          }
          m.eventosAuditoria = [evConfig, ...m.eventosAuditoria].slice(0, 120);
        },
      );
      if (principal) this.limpiarRuntimeConfig(contexto.organizacionId, principal.id);
    });

    const lista = await this.listarConfiguracionesOrganizacion(contexto);
    return lista.find((x) => x.proveedor === proveedor)!;
  }

  async validarCredencialAlmacenada(
    contexto: ContextoUsuario,
    proveedor: CodigoProveedorIa,
  ): Promise<EstadoConfiguracionProveedorIaDto> {
    this.verificarPermisoAdministracion(contexto);
    return this.guardarConfiguracionProveedor(contexto, proveedor, {
      validarAlGuardar: true,
    });
  }

  async probarModeloSeleccionado(
    contexto: ContextoUsuario,
    proveedor: CodigoProveedorIa,
    modeloOpcional?: string,
  ): Promise<{
    disponible: boolean;
    proveedor: CodigoProveedorIa;
    modelo: string;
    mensaje: string;
  }> {
    this.verificarPermisoAdministracion(contexto);
    const adaptador = this.catalogo.obtenerAdaptador(proveedor);

    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1 AND proveedor = $2 LIMIT 1 FOR UPDATE`,
        [contexto.organizacionId, proveedor],
      );
      if (res.rows.length === 0 || !res.rows[0].credencial_cifrada) {
        throw new BadRequestException(
          `El proveedor ${adaptador.nombreMostrar} no tiene una API key configurada.`,
        );
      }

      const row = res.rows[0];
      const meta = this.extraerMetadatosFila(row);
      const boveda = this.leerBoveda(row.credencial_cifrada, row.vector_inicializacion, row.etiqueta_autenticacion, row.id);
      const cfg = meta.configuraciones[0];
      const enc = cfg ? boveda.boveda[cfg.id] : null;
      if (!cfg || !enc) {
        throw new BadRequestException(
          `El proveedor ${adaptador.nombreMostrar} no tiene una API key configurada.`,
        );
      }

      const modeloEvaluar = modeloOpcional || cfg.modeloPrincipal || row.modelo_seleccionado;
      if (!modeloEvaluar) {
        throw new BadRequestException(
          `Seleccione primero un modelo para el proveedor ${adaptador.nombreMostrar}.`,
        );
      }

      const apiKey = CifradoCredencialesUtil.descifrarCredencial(
        enc.credencialCifrada,
        enc.vectorInicializacion,
        enc.etiquetaAutenticacion,
      );

      const resultado = await adaptador.verificarDisponibilidadModelo(apiKey, modeloEvaluar);
      const saludProbe: EstadoSaludCredencialIa = resultado.disponible
        ? cfg.habilitado
          ? 'disponible'
          : 'deshabilitado'
        : resultado.tipoError === 'credencial_invalida'
          ? 'credencial_invalida'
          : resultado.tipoError === 'cuota_agotada'
            ? 'cuota_agotada_confirmada'
            : resultado.tipoError === 'limite_temporal'
              ? 'limite_temporal_alcanzado'
              : resultado.tipoError === 'modelo_incompatible'
                ? 'modelo_incompatible'
                : 'error_conexion';
      const evProbe: EventoAuditoriaIaDto = {
        id: crypto.randomUUID(),
        fechaIso: new Date().toISOString(),
        categoria: 'administrativo',
        tipoEvento: 'PRUEBA_CONEXION',
        configuracionId: cfg.id,
        aliasConfiguracion: cfg.alias,
        proveedor,
        modelo: modeloEvaluar,
        actorId: contexto.usuarioId,
        actorNombre: contexto.nombreCompleto || contexto.correo,
        resultado: resultado.disponible ? 'exitoso' : 'fallido',
        detalle: resultado.mensaje,
      };
      await this.persistirCambioEnProveedor(cliente, contexto, proveedor, row, (m) => {
        if (m.configuraciones[0]) {
          m.configuraciones[0] = {
            ...m.configuraciones[0],
            estadoConexion: resultado.disponible ? 'validado' : 'error',
            estadoSalud: saludProbe,
            ultimoMensajeValidacion: resultado.mensaje,
            ultimoError: resultado.disponible ? null : resultado.mensaje,
            fechaUltimaValidacion: new Date().toISOString(),
          };
        }
        m.eventosAuditoria = [evProbe, ...m.eventosAuditoria].slice(0, 120);
      });
      this.limpiarRuntimeConfig(contexto.organizacionId, cfg.id);

      return {
        disponible: resultado.disponible,
        proveedor,
        modelo: modeloEvaluar,
        mensaje: resultado.mensaje,
      };
    });
  }

  async eliminarCredencialProveedor(
    contexto: ContextoUsuario,
    proveedor: CodigoProveedorIa,
  ): Promise<EstadoConfiguracionProveedorIaDto> {
    this.verificarPermisoAdministracion(contexto);
    const adaptador = this.catalogo.obtenerAdaptador(proveedor);
    const ahoraIso = new Date().toISOString();

    await this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const rowRes = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1 AND proveedor = $2 LIMIT 1 FOR UPDATE`,
        [contexto.organizacionId, proveedor],
      );
      if (rowRes.rows.length > 0) {
        const fila = rowRes.rows[0];
        const meta = this.extraerMetadatosFila(fila);
        const boveda = this.leerBoveda(
          fila.credencial_cifrada,
          fila.vector_inicializacion,
          fila.etiqueta_autenticacion,
          fila.id,
        );
        for (const c of meta.configuraciones) {
          delete boveda.boveda[c.id];
        }
        const hayUniv = Object.keys(boveda.boveda).length > 0;
        const ev: EventoAuditoriaIaDto = {
          id: crypto.randomUUID(),
          fechaIso: ahoraIso,
          categoria: 'administrativo',
          tipoEvento: 'REVOCACION_PROVEEDOR',
          proveedor,
          actorId: contexto.usuarioId,
          actorNombre: contexto.nombreCompleto || contexto.correo,
          resultado: 'exitoso',
          detalle: `Revocación completa de credenciales de ${adaptador.nombreMostrar}.`,
        };
        await cliente.query(
          `UPDATE operacion.configuraciones_ia_organizacion
           SET habilitado = false,
               credencial_cifrada = $3,
               vector_inicializacion = NULL,
               etiqueta_autenticacion = NULL,
               mascara_visible = NULL,
               modelo_seleccionado = NULL,
               modelos_disponibles = $4::jsonb,
               estado_conexion = 'sin_configurar',
               ultimo_mensaje_validacion = 'Credencial revocada por el administrador.',
               fecha_ultima_validacion = now(),
               usuario_modificacion_id = $5,
               fecha_modificacion = now()
           WHERE organizacion_id = $1 AND proveedor = $2`,
          [
            contexto.organizacionId,
            proveedor,
            hayUniv ? JSON.stringify(boveda) : null,
            JSON.stringify({
              _v: 2,
              modelosCatalogo: [],
              configuraciones: [],
              configuracionesUniversales: meta.configuracionesUniversales || [],
              eventosAuditoria: [ev, ...meta.eventosAuditoria].slice(0, 120),
            }),
            contexto.usuarioId,
          ],
        );
      }
    });

    const lista = await this.listarConfiguracionesOrganizacion(contexto);
    return lista.find((x) => x.proveedor === proveedor)!;
  }

  /**
   * Mantiene compatibilidad total con extracción documental en M06, respetando habilitación y autorización.
   */
  async ejecutarExtraccionGeneralConIa(
    contexto: ContextoUsuario,
    opciones: {
      proveedorPreferido?: CodigoProveedorIa;
      modeloPreferido?: string;
      consentimientoExpreso: boolean;
      textoCabeceraResumen: string;
      datosBaseLocales: DatosGeneralesIngresoExtraidos;
    },
  ) {
    if (!opciones.consentimientoExpreso) {
      throw new BadRequestException(
        'Para procesar el documento con un proveedor externo de IA, debe marcar la autorización explícita de envío de datos.',
      );
    }

    const candidatas = await this.obtenerCredencialesElegiblesOrdenadas(
      contexto,
      'extraccion_m06',
      opciones.proveedorPreferido,
    );
    if (candidatas.length === 0) {
      throw new NotFoundException(
        opciones.proveedorPreferido
          ? `El proveedor de IA «${opciones.proveedorPreferido}» no está habilitado o no tiene credencial configurada para M06.`
          : 'No hay ningún proveedor de IA habilitado en Configuración → Integraciones IA. Puede continuar con extracción estructurada local o registro manual.',
      );
    }

    let ultimoError: any = null;
    for (const item of candidatas) {
      const { config, apiKeyPlana } = item;
      const adaptador = this.catalogo.obtenerAdaptador(config.proveedor);
      const modelo = opciones.modeloPreferido || config.modeloPrincipal;
      if (!modelo) continue;

      try {
        const res = await adaptador.extraerInformacionGeneralIngreso(
          apiKeyPlana,
          modelo,
          opciones.textoCabeceraResumen,
          opciones.datosBaseLocales,
          this.extraerOpcionesConexion(config),
        );
        await this.registrarResultadoRuntime(contexto, config.id, {
          exito: true,
          latenciaMs: res.latenciaMs,
          tokensEntrada: res.tokensEntrada || 0,
          tokensSalida: res.tokensSalida || 0,
          modelo,
          funcionalidad: 'extraccion_m06',
        });
        return res;
      } catch (err: any) {
        ultimoError = err;
        await this.registrarResultadoRuntime(contexto, config.id, {
          exito: false,
          latenciaMs: 0,
          tokensEntrada: 0,
          tokensSalida: 0,
          modelo,
          funcionalidad: 'extraccion_m06',
          mensajeError: SeguridadEndpointIaUtil.redactarSecretosTexto(
            err?.message || 'Error en extracción IA',
          ),
        });
      }
    }

    throw ultimoError || new BadRequestException('No fue posible completar la extracción asistida con las credenciales habilitadas.');
  }

  // ============================================================================
  // MÉTODOS INTERNOS PARA EL ORQUESTADOR MULTI-IA
  // ============================================================================

  async obtenerCredencialesElegiblesOrdenadas(
    contexto: ContextoUsuario,
    funcionalidad: FuncionalidadIa,
    proveedorOpcional?: CodigoProveedorIa,
  ): Promise<CredencialListaParaUso[]> {
    return this.db.ejecutarConsultaSegura(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1`,
        [contexto.organizacionId],
      );

      const lista: CredencialListaParaUso[] = [];
      for (const row of res.rows) {
        const meta = this.extraerMetadatosFila(row);
        const boveda = this.leerBoveda(row.credencial_cifrada, row.vector_inicializacion, row.etiqueta_autenticacion, row.id);

        for (const rawCfg of this.obtenerTodasConfiguracionesMeta(meta)) {
          const cfg = this.fusionarConRuntime(contexto.organizacionId, rawCfg);
          if (proveedorOpcional && cfg.proveedor !== proveedorOpcional) continue;
          if (!cfg.habilitado) continue;
          if (!cfg.funcionesAutorizadas.includes(funcionalidad)) continue;
          const enc = boveda.boveda[cfg.id];
          if (!enc) continue;

          try {
            const apiKeyPlana = CifradoCredencialesUtil.descifrarCredencial(
              enc.credencialCifrada,
              enc.vectorInicializacion,
              enc.etiquetaAutenticacion,
            );
            lista.push({ config: cfg, apiKeyPlana });
          } catch {
            // Si la credencial no pudo descifrarse con la llave maestra vigente, se omite sin detener la org
            this.actualizarRuntimeConfig(contexto.organizacionId, cfg.id, {
              estadoSalud: 'credencial_invalida',
              ultimoError: 'Error de descifrado con llave maestra vigente.',
            });
          }
        }
      }

      lista.sort((a, b) => a.config.prioridad - b.config.prioridad);
      return lista;
    });
  }

  actualizarRuntimeConfig(
    organizacionId: string,
    credencialId: string,
    patch: Partial<ConfiguracionCredencialIaDto>,
  ) {
    let mapOrg = this.runtimeConfigPorOrg.get(organizacionId);
    if (!mapOrg) {
      mapOrg = new Map();
      this.runtimeConfigPorOrg.set(organizacionId, mapOrg);
    }
    const prev = mapOrg.get(credencialId) || {};
    mapOrg.set(credencialId, {
      ...prev,
      ...patch,
      consumo: patch.consumo ? { ...(prev.consumo || ({} as any)), ...patch.consumo } : prev.consumo,
    });
  }

  private limpiarRuntimeConfig(organizacionId: string, credencialId: string) {
    this.runtimeConfigPorOrg.get(organizacionId)?.delete(credencialId);
  }

  registrarEventoRuntime(organizacionId: string, evento: EventoAuditoriaIaDto) {
    const prev = this.runtimeEventosPorOrg.get(organizacionId) || [];
    this.runtimeEventosPorOrg.set(organizacionId, [evento, ...prev].slice(0, 150));
  }

  async registrarResultadoRuntime(
    contexto: ContextoUsuario,
    credencialId: string,
    datos: {
      exito: boolean;
      latenciaMs: number;
      tokensEntrada: number;
      tokensSalida: number;
      modelo: string;
      funcionalidad: FuncionalidadIa;
      costoEstimadoUsd?: number;
      nuevoEstadoSalud?: EstadoSaludCredencialIa;
      enfriamientoHastaIso?: string | null;
      mensajeError?: string | null;
      esFailover?: boolean;
      esRecuperacion?: boolean;
    },
  ) {
    const ahoraIso = new Date().toISOString();
    const hoyStr = ahoraIso.slice(0, 10);
    const mesStr = ahoraIso.slice(0, 7);

    // Leer estado actual para acumular métricas sin perder historial previo
    const elegibles = await this.db.ejecutarConsultaSegura(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion WHERE organizacion_id = $1`,
        [contexto.organizacionId],
      );
      return res.rows;
    });

    let cfgActual: ConfiguracionCredencialIaDto | null = null;
    for (const r of elegibles) {
      const m = this.extraerMetadatosFila(r);
      const hit = this.obtenerTodasConfiguracionesMeta(m).find((c) => c.id === credencialId);
      if (hit) {
        cfgActual = this.fusionarConRuntime(contexto.organizacionId, hit);
        break;
      }
    }
    if (!cfgActual) return;

    const cPrev = cfgActual.consumo;
    const solTotal = cPrev.solicitudesRealizadas + 1;
    const solHoy = cPrev.fechaUltimaSolicitudDia === hoyStr ? cPrev.solicitudesHoy + 1 : 1;
    const solMes = cPrev.fechaUltimoMes === mesStr ? cPrev.solicitudesMes + 1 : 1;
    const promLatencia =
      datos.latenciaMs > 0
        ? Math.round((cPrev.latenciaPromedioMs * cPrev.solicitudesRealizadas + datos.latenciaMs) / solTotal)
        : cPrev.latenciaPromedioMs;

    const nuevoConsumo: ConsumoCredencialIaDto = {
      solicitudesRealizadas: solTotal,
      solicitudesCorrectas: cPrev.solicitudesCorrectas + (datos.exito ? 1 : 0),
      solicitudesFallidas: cPrev.solicitudesFallidas + (datos.exito ? 0 : 1),
      solicitudesHoy: solHoy,
      fechaUltimaSolicitudDia: hoyStr,
      solicitudesMes: solMes,
      fechaUltimoMes: mesStr,
      tokensEntrada: cPrev.tokensEntrada + datos.tokensEntrada,
      tokensSalida: cPrev.tokensSalida + datos.tokensSalida,
      costoEstimadoAcumuladoUsd: Number(
        (cPrev.costoEstimadoAcumuladoUsd + (datos.costoEstimadoUsd || 0)).toFixed(6),
      ),
      latenciaPromedioMs: promLatencia,
      ultimaLlamadaIso: ahoraIso,
      ultimoErrorIso: datos.exito ? cPrev.ultimoErrorIso : ahoraIso,
      numeroFailovers: cPrev.numeroFailovers + (datos.esFailover ? 1 : 0),
    };

    const saludFinal: EstadoSaludCredencialIa =
      datos.nuevoEstadoSalud ?? (datos.exito ? 'disponible' : cfgActual.estadoSalud);

    const mensajeSeguro = datos.mensajeError
      ? SeguridadEndpointIaUtil.redactarSecretosTexto(datos.mensajeError)
      : null;

    const patch: Partial<ConfiguracionCredencialIaDto> = {
      consumo: nuevoConsumo,
      estadoSalud: saludFinal,
      enfriamientoHastaIso: datos.enfriamientoHastaIso !== undefined ? datos.enfriamientoHastaIso : cfgActual.enfriamientoHastaIso,
      ultimoError: datos.exito ? null : (mensajeSeguro || cfgActual.ultimoError),
      fechaUltimaValidacion: ahoraIso,
    };

    this.actualizarRuntimeConfig(contexto.organizacionId, credencialId, patch);

    const evento: EventoAuditoriaIaDto = {
      id: crypto.randomUUID(),
      fechaIso: ahoraIso,
      categoria: 'operativo',
      tipoEvento: datos.esRecuperacion
        ? 'RECUPERACION_PROVEEDOR'
        : datos.esFailover
          ? 'FAILOVER_PROVEEDOR'
          : datos.exito
            ? datos.funcionalidad === 'chatbot'
              ? 'CONSULTA_CHATBOT'
              : 'EXTRACCION_M06'
            : 'ERROR_PROVEEDOR',
      configuracionId: cfgActual.id,
      aliasConfiguracion: cfgActual.alias,
      proveedor: cfgActual.proveedor,
      modelo: datos.modelo,
      actorId: contexto.usuarioId,
      actorNombre: contexto.nombreCompleto || contexto.correo,
      resultado: datos.esRecuperacion
        ? 'recuperado'
        : datos.esFailover
          ? 'failover'
          : datos.exito
            ? 'exitoso'
            : 'fallido',
      latenciaMs: datos.latenciaMs,
      tokensEntrada: datos.tokensEntrada,
      tokensSalida: datos.tokensSalida,
      costoEstimadoUsd: datos.costoEstimadoUsd,
      detalle: datos.exito
        ? `${datos.funcionalidad === 'chatbot' ? 'Consulta conversacional' : 'Extracción documental M06'} atendida por «${cfgActual.alias}» (${datos.modelo}) en ${datos.latenciaMs} ms.`
        : `Fallo (${datos.funcionalidad}) en «${cfgActual.alias}» (${datos.modelo}): ${mensajeSeguro || 'Error'}`,
    };
    this.registrarEventoRuntime(contexto.organizacionId, evento);

    // Si el usuario tiene permisos de administración/escritura en configuraciones_ia_organizacion, persistir inmediatamente en PostgreSQL sin suplantar usuario
    const puedeEscribirDb =
      this.esAdministradorIa(contexto) ||
      (contexto.permisos || []).some(
        (p) => p.modulo === 'M06' && (p.accion === 'escribir' || p.accion === 'aprobar'),
      );

    if (puedeEscribirDb) {
      const filaDb = this.resolverFilaAlmacenamientoProveedor(cfgActual.proveedor);
      try {
        await this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
          const rowRes = await cliente.query(
            `SELECT * FROM operacion.configuraciones_ia_organizacion
             WHERE organizacion_id = $1 AND proveedor = $2 LIMIT 1 FOR UPDATE`,
            [contexto.organizacionId, filaDb],
          );
          if (rowRes.rows.length > 0) {
            await this.persistirCambioEnProveedor(
              cliente,
              contexto,
              filaDb,
              rowRes.rows[0],
              (m) => {
                const idx = m.configuraciones.findIndex((c) => c.id === credencialId);
                if (idx !== -1) {
                  m.configuraciones[idx] = { ...m.configuraciones[idx], ...patch };
                } else {
                  m.configuracionesUniversales = m.configuracionesUniversales || [];
                  const idxU = m.configuracionesUniversales.findIndex((c) => c.id === credencialId);
                  if (idxU !== -1) {
                    m.configuracionesUniversales[idxU] = {
                      ...m.configuracionesUniversales[idxU],
                      ...patch,
                    };
                  }
                }
                m.eventosAuditoria = [evento, ...m.eventosAuditoria].slice(0, 120);
              },
            );
          }
        });
      } catch {
        this.runtimeDirtyOrg.add(contexto.organizacionId);
      }
    } else {
      this.runtimeDirtyOrg.add(contexto.organizacionId);
    }
  }

  private async persistirCambioEnProveedor(
    cliente: any,
    contexto: ContextoUsuario,
    proveedor: CodigoProveedorIa,
    rowExistente: any | null,
    mutador: (meta: MetadatosModelosIaV2, boveda: BovedaCredencialesProveedor) => void,
  ) {
    const filaDb = this.resolverFilaAlmacenamientoProveedor(proveedor);
    const adaptador = this.catalogo.obtenerAdaptador(filaDb);
    const meta = this.extraerMetadatosFila(rowExistente || { proveedor: filaDb, nombre_proveedor: adaptador.nombreMostrar });
    const boveda = this.leerBoveda(
      rowExistente?.credencial_cifrada || null,
      rowExistente?.vector_inicializacion || null,
      rowExistente?.etiqueta_autenticacion || null,
      rowExistente?.id || filaDb,
    );

    mutador(meta, boveda);

    const ordenadas = [...meta.configuraciones].sort((a, b) => a.prioridad - b.prioridad);
    const principal =
      ordenadas.find((c) => c.habilitado && c.funcionesAutorizadas.includes('extraccion_m06')) ||
      ordenadas.find((c) => c.habilitado) ||
      ordenadas[0] ||
      null;

    const hayBoveda = Object.keys(boveda.boveda).length > 0;
    const credencialCifradaJson = hayBoveda ? JSON.stringify(boveda) : null;
    const ivResumen = principal && boveda.boveda[principal.id] ? boveda.boveda[principal.id].vectorInicializacion : null;
    const tagResumen = principal && boveda.boveda[principal.id] ? boveda.boveda[principal.id].etiquetaAutenticacion : null;

    if (!rowExistente) {
      await cliente.query(
        `INSERT INTO operacion.configuraciones_ia_organizacion (
           organizacion_id, proveedor, nombre_proveedor, habilitado,
           credencial_cifrada, vector_inicializacion, etiqueta_autenticacion,
           mascara_visible, modelo_seleccionado, modelos_disponibles,
           estado_conexion, ultimo_mensaje_validacion, fecha_ultima_validacion,
           usuario_creacion_id
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12, $13, $14)`,
        [
          contexto.organizacionId,
          filaDb,
          adaptador.nombreMostrar,
          Boolean(principal?.habilitado),
          credencialCifradaJson,
          ivResumen,
          tagResumen,
          principal?.mascaraVisible || null,
          principal?.modeloPrincipal || null,
          JSON.stringify(meta),
          principal?.estadoConexion || 'sin_configurar',
          principal?.ultimoMensajeValidacion || null,
          principal?.fechaUltimaValidacion || null,
          contexto.usuarioId,
        ],
      );
    } else {
      await cliente.query(
        `UPDATE operacion.configuraciones_ia_organizacion
         SET habilitado = $3,
             credencial_cifrada = $4,
             vector_inicializacion = $5,
             etiqueta_autenticacion = $6,
             mascara_visible = $7,
             modelo_seleccionado = $8,
             modelos_disponibles = $9::jsonb,
             estado_conexion = $10,
             ultimo_mensaje_validacion = $11,
             fecha_ultima_validacion = $12,
             usuario_modificacion_id = $13,
             fecha_modificacion = now()
         WHERE organizacion_id = $1 AND proveedor = $2`,
        [
          contexto.organizacionId,
          filaDb,
          Boolean(principal?.habilitado),
          credencialCifradaJson,
          ivResumen,
          tagResumen,
          principal?.mascaraVisible || null,
          principal?.modeloPrincipal || null,
          JSON.stringify(meta),
          principal?.estadoConexion || 'sin_configurar',
          principal?.ultimoMensajeValidacion || null,
          principal?.fechaUltimaValidacion || null,
          contexto.usuarioId,
        ],
      );
    }
  }
}
