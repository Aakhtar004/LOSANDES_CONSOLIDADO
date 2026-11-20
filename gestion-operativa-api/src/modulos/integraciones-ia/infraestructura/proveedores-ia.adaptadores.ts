import { Injectable, BadRequestException, Optional } from '@nestjs/common';
import * as http from 'http';
import * as https from 'https';
import { DatosGeneralesIngresoExtraidos } from '@modulos/archivo/infraestructura/extractor-pdf-declaracion.service';
import {
  AIProviderRegistry,
  CodigoProveedorIa,
  DefinicionProveedorIa,
  DeteccionFormatoApiKeyDto,
} from './ai-provider-registry';
import {
  CatalogoModelosIA,
  ModeloCatalogoNormalizado,
} from './catalogo-modelos-ia.service';
import { SeguridadEndpointIaUtil } from './seguridad-endpoint-ia.util';

export type { CodigoProveedorIa, DeteccionFormatoApiKeyDto };

export type ClasificacionValidacionIa =
  | 'credencial_valida'
  | 'credencial_invalida'
  | 'sin_permisos'
  | 'cuota_agotada'
  | 'limite_temporal'
  | 'error_conexion'
  | 'no_concluyente';

export type TipoErrorProveedorIa =
  | 'credencial_invalida'
  | 'sin_permisos'
  | 'cuota_agotada'
  | 'limite_temporal'
  | 'modelo_incompatible'
  | 'servicio_indisponible'
  | 'timeout_red'
  | 'solicitud_invalida';

export interface OpcionesConexionProveedorIa {
  endpointPersonalizado?: string | null;
  headersPersonalizados?: Record<string, string> | null;
  parametrosEspecificos?: Record<string, string> | null;
  permitirHostLocal?: boolean;
  protocoloPersonalizado?: string | null;
  metodoAutenticacionPersonalizado?: string | null;
}

export interface ModeloIaDisponible {
  id: string;
  nombre: string;
  proveedor: CodigoProveedorIa;
  desarrollador?: string;
  capacidadesLista?: string[];
  soportaExtraccionEstructurada: boolean;
  soportaDocumentos: boolean;
  soportaTexto: boolean;
  soportaHerramientas: boolean;
  soportaRespuestasEstructuradas: boolean;
  limiteContextoTokens?: number | null;
  estadoObsolescencia?: 'activo' | 'heredado' | 'obsoleto';
  costoEntradaPorMillonUsd?: number | null;
  costoSalidaPorMillonUsd?: number | null;
  recomendado?: boolean;
  descripcion?: string;
  esManual?: boolean;
  origenCatalogo?: 'api_remota' | 'manual' | 'respaldo_conocido' | 'simulador';
  fechaUltimaComprobacion?: string;
}

export interface ResultadoValidacionProveedorIa {
  valido: boolean;
  estadoConexion: 'validado' | 'error';
  clasificacionValidacion: ClasificacionValidacionIa;
  mensaje: string;
  modelosDisponibles: ModeloIaDisponible[];
  modeloRecomendado: string | null;
  codigoError?: string;
  retryAfterSegundos?: number;
  saldoExternoDisponible: false;
  notaSaldoExterno: string;
  estadoCatalogo?: 'completo' | 'vacio_remoto' | 'no_soportado_manual';
  notaCatalogo?: string;
  endpointEfectivo?: string;
  fechaUltimaComprobacion?: string;
}

export interface ResultadoExtraccionIa {
  proveedor: CodigoProveedorIa;
  modeloUtilizado: string;
  datosGenerales: Partial<DatosGeneralesIngresoExtraidos>;
  advertenciasIa: string[];
  latenciaMs: number;
  tokensEntrada?: number;
  tokensSalida?: number;
}

export interface ErrorClasificadoProveedorIa {
  tipoError: TipoErrorProveedorIa;
  httpStatus?: number;
  codigoError?: string;
  retryAfterSegundos?: number;
  mensaje: string;
}

export interface MensajeChatIa {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ResultadoGeneracionChatIa {
  ok: boolean;
  proveedor: CodigoProveedorIa;
  modeloUtilizado: string;
  texto: string;
  tokensEntrada: number;
  tokensSalida: number;
  latenciaMs: number;
  errorClasificado?: ErrorClasificadoProveedorIa;
}

export interface ProveedorExtraccionIA {
  readonly codigo: CodigoProveedorIa;
  readonly nombreMostrar: string;
  validarCredencialYListarModelos(
    apiKey: string,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoValidacionProveedorIa>;
  verificarDisponibilidadModelo(
    apiKey: string,
    modeloId: string,
    soloCatalogo?: boolean,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<{ disponible: boolean; mensaje: string; tipoError?: TipoErrorProveedorIa }>;
  extraerInformacionGeneralIngreso(
    apiKey: string,
    modeloId: string,
    textoCabeceraResumen: string,
    datosBaseLocales: DatosGeneralesIngresoExtraidos,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoExtraccionIa>;
  generarRespuestaAsistente(
    apiKey: string,
    modeloId: string,
    mensajes: MensajeChatIa[],
    opciones?: {
      temperatura?: number;
      maxTokens?: number;
      conexion?: OpcionesConexionProveedorIa;
    },
  ): Promise<ResultadoGeneracionChatIa>;
}

const NOTA_SALDO_NO_DISPONIBLE = 'Saldo externo no disponible para consulta automática';

const INSTRUCCION_EXTRACCION_IA = `Eres un asistente especializado en control documental aduanero de ZOFRATACNA (Perú).
Debes extraer EXCLUSIVAMENTE la información general de cabecera de una "DECLARACION DE INGRESO AL DEPÓSITO FRANCO".
PROHIBIDO extraer filas de la sección "VI. Detalle de la Mercancia" ni calcular o inferir bultos físicos.
Si un campo está en blanco en el documento (como Fecha de Ingreso al Depósito o Dirección del Depósito Franco), devuelve null sin inventar valores.
Devuelve únicamente un objeto JSON válido con las claves:
numeroDeclaracion, fechaRegistro (YYYY-MM-DD), anio (número), fechaIngresoDeposito (YYYY-MM-DD o null),
procedencia, clienteNombre, clienteRuc, lugarIngreso, viaTransporte, tipoDocumentoTransporte,
numeroDocumentoTransporte, formaEnvio, empresaTransportista, placasTransporte (array de strings en mayúsculas),
depositoFrancoRazonSocial, depositoFrancoDireccion, valorFobTotal, valorSeguro, valorFlete, valorCifTotal.`;

export function simuladorIaPermitido(): boolean {
  if (process.env.NODE_ENV === 'production') {
    return process.env.SGO_PERMITIR_SIMULADOR_IA === 'true';
  }
  return true;
}

@Injectable()
export class CatalogoAdaptadoresIaService {
  private readonly registry: AIProviderRegistry;
  private readonly catalogoModelos: CatalogoModelosIA;
  private readonly adaptadores: Record<CodigoProveedorIa, ProveedorExtraccionIA>;

  constructor(
    @Optional() registry?: AIProviderRegistry,
    @Optional() catalogoModelos?: CatalogoModelosIA,
  ) {
    this.registry = registry || new AIProviderRegistry();
    this.catalogoModelos = catalogoModelos || new CatalogoModelosIA();
    this.adaptadores = {
      google: new AdaptadorGoogleGemini(),
      openai: new AdaptadorOpenAI(),
      anthropic: new AdaptadorAnthropic(),
      nvidia: new AdaptadorNvidia(this.registry, this.catalogoModelos),
      cohere: new AdaptadorCohere(this.registry, this.catalogoModelos),
      'azure-openai': new AdaptadorAzureOpenAI(this.registry, this.catalogoModelos),
      'cloudflare-workers-ai': new AdaptadorCloudflareWorkersAI(this.registry, this.catalogoModelos),
      'amazon-bedrock': new AdaptadorEmpresarialOAuthIam('amazon-bedrock', this.registry),
      'google-vertex': new AdaptadorEmpresarialOAuthIam('google-vertex', this.registry),
    };

    for (const def of this.registry.listarTodos()) {
      if (!this.adaptadores[def.id]) {
        this.adaptadores[def.id] = new AdaptadorOpenAiCompatibleGenerico(def, this.catalogoModelos);
      }
    }
  }

  obtenerAdaptador(proveedor: CodigoProveedorIa): ProveedorExtraccionIA {
    const limpio = (proveedor || '').trim().toLowerCase();
    const adaptador = this.adaptadores[limpio];
    if (!adaptador) {
      throw new BadRequestException(`Proveedor de IA no soportado: ${proveedor}`);
    }
    return adaptador;
  }

  listarProveedoresSoportados(): Array<{ codigo: CodigoProveedorIa; nombre: string }> {
    return [
      { codigo: 'google', nombre: 'Google Gemini' },
      { codigo: 'openai', nombre: 'OpenAI' },
      { codigo: 'anthropic', nombre: 'Anthropic Claude' },
    ];
  }

  listarCatalogoCompleto(): DefinicionProveedorIa[] {
    return this.registry.listarTodos();
  }

  obtenerDefinicionProveedor(proveedor: string): DefinicionProveedorIa | undefined {
    return this.registry.obtener(proveedor);
  }

  obtenerServicioCatalogoModelos(): CatalogoModelosIA {
    return this.catalogoModelos;
  }

  /**
   * PASO 1 — Análisis estrictamente local sin transmisión por red ni cambio automático de proveedor.
   */
  detectarFormatoLocalApiKey(
    apiKey: string,
    alias?: string,
    proveedorSeleccionado?: string,
  ): DeteccionFormatoApiKeyDto {
    return this.registry.analizarFormatoYDesajusteLocal(
      apiKey,
      alias,
      proveedorSeleccionado,
    );
  }
}

/**
 * Función auxiliar HTTP/HTTPS segura sin seguimiento de redirecciones, con validación Anti-SSRF,
 * sanitización de cabeceras y límite de tamaño de respuesta.
 */
async function peticionHttpsJson(
  urlStr: string,
  opciones: {
    method?: 'GET' | 'POST';
    headers?: Record<string, string>;
    headersPersonalizados?: Record<string, string> | null;
    body?: any;
    timeoutMs?: number;
    permitirHostLocal?: boolean;
  },
): Promise<{ statusCode: number; headers: Record<string, string | string[] | undefined>; data: any }> {
  const url = await SeguridadEndpointIaUtil.validarEndpointSeguroIa(urlStr, {
    permitirHostLocal: Boolean(opciones.permitirHostLocal),
  });
  const headersPersonalizadosLimpios = SeguridadEndpointIaUtil.sanitizarHeadersPersonalizados(
    opciones.headersPersonalizados,
  );
  const payload = opciones.body ? JSON.stringify(opciones.body) : undefined;
  const esHttp = url.protocol === 'http:';
  const transporte = esHttp ? http : https;

  return new Promise((resolve, reject) => {
    const req = transporte.request(
      {
        hostname: url.hostname,
        port: url.port || (esHttp ? 80 : 443),
        path: url.pathname + url.search,
        method: opciones.method || 'GET',
        headers: {
          Accept: 'application/json',
          ...(payload
            ? {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload).toString(),
              }
            : {}),
          ...headersPersonalizadosLimpios,
          ...(opciones.headers || {}),
        },
        timeout: opciones.timeoutMs || 15000,
      },
      (res) => {
        const status = res.statusCode || 500;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          reject(
            new Error(
              `Redirección HTTP (${status}) bloqueada por política Anti-SSRF hacia destino no verificado.`,
            ),
          );
          return;
        }
        const MAX_BYTES = 5 * 1024 * 1024;
        let acumulado = 0;
        const chunks: Buffer[] = [];
        res.on('data', (c) => {
          const buf = Buffer.isBuffer(c) ? c : Buffer.from(c);
          acumulado += buf.length;
          if (acumulado > MAX_BYTES) {
            req.destroy(new Error('Respuesta del proveedor IA excede el límite seguro de 5 MB.'));
            return;
          }
          chunks.push(buf);
        });
        res.on('end', () => {
          const texto = Buffer.concat(chunks).toString('utf8');
          let parsed: any = texto;
          try {
            parsed = texto ? JSON.parse(texto) : {};
          } catch {
            // conservar texto
          }
          resolve({
            statusCode: status,
            headers: res.headers as Record<string, string | string[] | undefined>,
            data: parsed,
          });
        });
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error('TIMEOUT_PROVEEDOR_IA'));
    });
    req.on('error', (err) => {
      reject(new Error(SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'ERROR_RED')));
    });
    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

function extraerRetryAfterSegundos(
  headers: Record<string, string | string[] | undefined> | undefined,
): number | undefined {
  if (!headers) return undefined;
  const raw = headers['retry-after'] ?? headers['x-ratelimit-reset-requests'];
  if (!raw) return undefined;
  const texto = Array.isArray(raw) ? raw[0] : String(raw);
  const num = Number(texto.replace(/[^\d.]/g, ''));
  return Number.isFinite(num) && num > 0 ? Math.ceil(num) : undefined;
}

function clasificarErrorHttpProveedor(
  proveedor: CodigoProveedorIa,
  statusCode: number,
  data: any,
  headers?: Record<string, string | string[] | undefined>,
): ErrorClasificadoProveedorIa {
  const textoError = JSON.stringify(data || {}).toLowerCase();
  const codigoInterno = data?.error?.code || data?.error?.type || `HTTP_${statusCode}`;

  if (statusCode === 402) {
    return {
      tipoError: 'cuota_agotada',
      httpStatus: 402,
      codigoError: String(codigoInterno),
      mensaje: `Créditos o saldo prepago agotados en la cuenta de ${proveedor.toUpperCase()} (HTTP 402 · RESOURCE_EXHAUSTED). Verifique su plan o facturación en la consola del proveedor.`,
    };
  }
  if (statusCode === 401) {
    return {
      tipoError: 'credencial_invalida',
      httpStatus: statusCode,
      codigoError: String(codigoInterno),
      mensaje: `Credencial inválida o revocada en ${proveedor.toUpperCase()} (HTTP 401).`,
    };
  }
  if (statusCode === 403) {
    if (
      textoError.includes('prepayment credits') ||
      textoError.includes('credits are depleted') ||
      textoError.includes('billing') ||
      textoError.includes('insufficient_quota')
    ) {
      return {
        tipoError: 'cuota_agotada',
        httpStatus: statusCode,
        codigoError: String(codigoInterno),
        mensaje: `Créditos o cuota agotados en ${proveedor.toUpperCase()} (HTTP ${statusCode}). Verifique la facturación de su cuenta.`,
      };
    }
    if (textoError.includes('api key') || textoError.includes('invalid') || textoError.includes('unauthenticated')) {
      return {
        tipoError: 'credencial_invalida',
        httpStatus: statusCode,
        codigoError: String(codigoInterno),
        mensaje: `API key rechazada o sin autenticación válida en ${proveedor.toUpperCase()} (HTTP 403).`,
      };
    }
    return {
      tipoError: 'sin_permisos',
      httpStatus: statusCode,
      codigoError: String(codigoInterno),
      mensaje: `La credencial no tiene permisos suficientes en ${proveedor.toUpperCase()} (HTTP 403).`,
    };
  }
  if (statusCode === 429) {
    const esCuotaAgotada =
      textoError.includes('insufficient_quota') ||
      textoError.includes('prepayment credits') ||
      textoError.includes('credits are depleted') ||
      textoError.includes('billing') ||
      textoError.includes('credit balance') ||
      textoError.includes('exceeded your current quota') ||
      textoError.includes('quota_exceeded');
    if (esCuotaAgotada) {
      return {
        tipoError: 'cuota_agotada',
        httpStatus: 429,
        codigoError: String(codigoInterno),
        mensaje: `Cuota o saldo de cuenta agotado en ${proveedor.toUpperCase()} (HTTP 429 · RESOURCE_EXHAUSTED).`,
      };
    }
    return {
      tipoError: 'limite_temporal',
      httpStatus: 429,
      codigoError: String(codigoInterno),
      retryAfterSegundos: extraerRetryAfterSegundos(headers) || 30,
      mensaje: `Límite temporal de solicitudes (rate limit) en ${proveedor.toUpperCase()} (HTTP 429).`,
    };
  }
  if (
    statusCode === 404 ||
    (statusCode === 400 &&
      (textoError.includes('model') ||
        textoError.includes('modality') ||
        textoError.includes('not supported') ||
        textoError.includes('audio')))
  ) {
    return {
      tipoError: 'modelo_incompatible',
      httpStatus: statusCode,
      codigoError: String(codigoInterno),
      mensaje: `El modelo seleccionado no está disponible o no soporta chat estructurado en ${proveedor.toUpperCase()} (HTTP ${statusCode}).`,
    };
  }
  if (
    statusCode === 400 &&
    (textoError.includes('resource_exhausted') ||
      textoError.includes('prepayment credits') ||
      textoError.includes('credits are depleted') ||
      textoError.includes('billing'))
  ) {
    return {
      tipoError: 'cuota_agotada',
      httpStatus: statusCode,
      codigoError: String(codigoInterno),
      mensaje: `Créditos o cuota agotados en ${proveedor.toUpperCase()} (HTTP ${statusCode}).`,
    };
  }
  if (statusCode >= 500) {
    return {
      tipoError: 'servicio_indisponible',
      httpStatus: statusCode,
      codigoError: String(codigoInterno),
      retryAfterSegundos: 45,
      mensaje: `Servicio temporalmente indisponible en ${proveedor.toUpperCase()} (HTTP ${statusCode}).`,
    };
  }
  return {
    tipoError: 'solicitud_invalida',
    httpStatus: statusCode,
    codigoError: String(codigoInterno),
    mensaje: `Solicitud rechazada por ${proveedor.toUpperCase()} (HTTP ${statusCode}).`,
  };
}

function detectarMarcaProveedorSimulador(apiKey: string): string | null {
  const upper = (apiKey || '').trim().toUpperCase();
  if (!upper.startsWith('SIM-')) return null;
  const mapa: Array<[string[], string]> = [
    [['-GOOGLE-', '-GEMINI-'], 'google'],
    [['-OPENAI-'], 'openai'],
    [['-ANTHROPIC-', '-CLAUDE-'], 'anthropic'],
    [['-NVIDIA-'], 'nvidia'],
    [['-NIM-'], 'nvidia-nim'],
    [['-GROQ-'], 'groq'],
    [['-OPENROUTER-'], 'openrouter'],
    [['-PERPLEXITY-'], 'perplexity'],
    [['-COHERE-'], 'cohere'],
    [['-DEEPSEEK-'], 'deepseek'],
    [['-MISTRAL-'], 'mistral'],
    [['-XAI-'], 'xai'],
    [['-TOGETHER-'], 'together'],
    [['-FIREWORKS-'], 'fireworks'],
    [['-DEEPINFRA-'], 'deepinfra'],
    [['-CEREBRAS-'], 'cerebras'],
    [['-SAMBANOVA-'], 'sambanova'],
    [['-AZURE-'], 'azure-openai'],
    [['-BEDROCK-'], 'amazon-bedrock'],
    [['-VERTEX-'], 'google-vertex'],
    [['-CLOUDFLARE-'], 'cloudflare-workers-ai'],
    [['-OLLAMA-'], 'ollama'],
    [['-CUSTOM-'], 'custom'],
  ];
  for (const [tokens, prov] of mapa) {
    if (tokens.some((tok) => upper.includes(tok) || upper.endsWith(tok.slice(0, -1)))) {
      return prov;
    }
  }
  return null;
}

/**
 * Soporte de validación controlada/determinista estrictamente aislado de producción salvo bandera explícita.
 */
function evaluarSimulacionControlada(
  proveedor: CodigoProveedorIa,
  apiKey: string,
  catalogoBase: ModeloIaDisponible[],
): ResultadoValidacionProveedorIa | null {
  const limpia = (apiKey || '').trim();
  if (!limpia.startsWith('SIM-')) return null;

  if (!simuladorIaPermitido()) {
    return {
      valido: false,
      estadoConexion: 'error',
      clasificacionValidacion: 'credencial_invalida',
      mensaje: 'Credenciales de simulación deshabilitadas en entorno productivo.',
      modelosDisponibles: [],
      modeloRecomendado: null,
      codigoError: 'SIMULADOR_DESHABILITADO_PROD',
      saldoExternoDisponible: false,
      notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
    };
  }

  const marcaSimulada = detectarMarcaProveedorSimulador(limpia);
  if (marcaSimulada && marcaSimulada !== proveedor) {
    return {
      valido: false,
      estadoConexion: 'error',
      clasificacionValidacion: 'credencial_invalida',
      mensaje: `Desajuste de proveedor detectado: esta clave controlada corresponde a ${marcaSimulada.toUpperCase()} y no coincide con ${proveedor.toUpperCase()} (HTTP 401 simulado).`,
      modelosDisponibles: [],
      modeloRecomendado: null,
      codigoError: 'DESAJUSTE_PROVEEDOR_CREDENCIAL',
      saldoExternoDisponible: false,
      notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
    };
  }

  if (limpia.startsWith('SIM-EMPTY-CATALOG-')) {
    return {
      valido: true,
      estadoConexion: 'validado',
      clasificacionValidacion: 'credencial_valida',
      mensaje: `Autenticación exitosa en ${proveedor.toUpperCase()}, pero el catálogo remoto devolvió 0 modelos.`,
      modelosDisponibles: [],
      modeloRecomendado: null,
      estadoCatalogo: 'vacio_remoto',
      notaCatalogo: 'El proveedor autenticó la credencial pero devolvió 0 modelos. Puede registrar un modelo manualmente.',
      saldoExternoDisponible: false,
      notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
    };
  }

  if (limpia.startsWith('SIM-INVALID-') || limpia.endsWith('-INVALID')) {
    return {
      valido: false,
      estadoConexion: 'error',
      clasificacionValidacion: 'credencial_invalida',
      mensaje: `La API key proporcionada para ${proveedor.toUpperCase()} fue rechazada (401 Unauthorized). Verifique la credencial.`,
      modelosDisponibles: [],
      modeloRecomendado: null,
      codigoError: 'CREDENCIAL_INVALIDA_401',
      saldoExternoDisponible: false,
      notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
    };
  }
  if (limpia.startsWith('SIM-QUOTA-') || limpia.endsWith('-QUOTA')) {
    return {
      valido: false,
      estadoConexion: 'error',
      clasificacionValidacion: 'cuota_agotada',
      mensaje: `La cuenta del proveedor ${proveedor.toUpperCase()} reporta límite de cuota o rate-limit excedido (429 Too Many Requests).`,
      modelosDisponibles: [],
      modeloRecomendado: null,
      codigoError: 'CUOTA_AGOTADA_429',
      saldoExternoDisponible: false,
      notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
    };
  }
  if (limpia.startsWith('SIM-RATELIMIT-')) {
    return {
      valido: false,
      estadoConexion: 'error',
      clasificacionValidacion: 'limite_temporal',
      mensaje: `Límite temporal de tasa (rate-limit 429) activo en ${proveedor.toUpperCase()}.`,
      modelosDisponibles: catalogoBase,
      modeloRecomendado: catalogoBase[0]?.id || null,
      codigoError: 'RATE_LIMIT_TEMPORAL_429',
      retryAfterSegundos: 2,
      saldoExternoDisponible: false,
      notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
    };
  }
  if (limpia.startsWith('SIM-TIMEOUT-') || limpia.startsWith('SIM-503-')) {
    return {
      valido: true,
      estadoConexion: 'validado',
      clasificacionValidacion: 'credencial_valida',
      mensaje: `Conexión inicial registrada con ${proveedor.toUpperCase()} (${catalogoBase.length} modelos disponibles).`,
      modelosDisponibles: catalogoBase,
      modeloRecomendado: catalogoBase[0]?.id || null,
      saldoExternoDisponible: false,
      notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
    };
  }
  if (limpia.startsWith('SIM-VALID-') || limpia.startsWith('SIM-MODEL-ERR-')) {
    const rec = catalogoBase.find((m) => m.recomendado) || catalogoBase[0] || null;
    return {
      valido: true,
      estadoConexion: 'validado',
      clasificacionValidacion: 'credencial_valida',
      mensaje: `Conexión verificada correctamente con ${proveedor.toUpperCase()}. ${catalogoBase.length} modelos compatibles disponibles.`,
      modelosDisponibles: catalogoBase,
      modeloRecomendado: rec ? rec.id : null,
      estadoCatalogo: catalogoBase.length > 0 ? 'completo' : 'vacio_remoto',
      saldoExternoDisponible: false,
      notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
    };
  }
  return null;
}

function evaluarSimulacionChatControlada(
  proveedor: CodigoProveedorIa,
  apiKey: string,
  modeloId: string,
  mensajes: MensajeChatIa[],
): ResultadoGeneracionChatIa | null {
  const limpia = (apiKey || '').trim();
  if (!limpia.startsWith('SIM-')) return null;

  const marcaSimulada = detectarMarcaProveedorSimulador(limpia);
  if (marcaSimulada && marcaSimulada !== proveedor) {
    return {
      ok: false,
      proveedor,
      modeloUtilizado: modeloId,
      texto: '',
      tokensEntrada: 0,
      tokensSalida: 0,
      latenciaMs: 4,
      errorClasificado: {
        tipoError: 'credencial_invalida',
        httpStatus: 401,
        codigoError: 'DESAJUSTE_PROVEEDOR_CREDENCIAL',
        mensaje: `Credencial controlada de ${marcaSimulada.toUpperCase()} rechazada en ${proveedor.toUpperCase()}.`,
      },
    };
  }

  if (limpia.startsWith('SIM-EMPTY-CATALOG-')) {
    return {
      ok: true,
      proveedor,
      modeloUtilizado: modeloId || 'manual-model',
      texto: `Respuesta de modelo manual (${modeloId}) verificada en ${proveedor.toUpperCase()}.`,
      tokensEntrada: 16,
      tokensSalida: 12,
      latenciaMs: 14,
    };
  }

  if (!simuladorIaPermitido()) {
    return {
      ok: false,
      proveedor,
      modeloUtilizado: modeloId,
      texto: '',
      tokensEntrada: 0,
      tokensSalida: 0,
      latenciaMs: 1,
      errorClasificado: {
        tipoError: 'credencial_invalida',
        httpStatus: 401,
        codigoError: 'SIMULADOR_DESHABILITADO_PROD',
        mensaje: 'Simulador bloqueado en producción.',
      },
    };
  }

  if (limpia.startsWith('SIM-INVALID-')) {
    return {
      ok: false,
      proveedor,
      modeloUtilizado: modeloId,
      texto: '',
      tokensEntrada: 0,
      tokensSalida: 0,
      latenciaMs: 8,
      errorClasificado: {
        tipoError: 'credencial_invalida',
        httpStatus: 401,
        codigoError: 'CREDENCIAL_INVALIDA_401',
        mensaje: `Credencial inválida en ${proveedor.toUpperCase()}.`,
      },
    };
  }

  if (limpia.startsWith('SIM-QUOTA-')) {
    return {
      ok: false,
      proveedor,
      modeloUtilizado: modeloId,
      texto: '',
      tokensEntrada: 0,
      tokensSalida: 0,
      latenciaMs: 12,
      errorClasificado: {
        tipoError: 'cuota_agotada',
        httpStatus: 429,
        codigoError: 'insufficient_quota',
        mensaje: `Cuota agotada confirmada en ${proveedor.toUpperCase()}.`,
      },
    };
  }

  if (limpia.startsWith('SIM-RATELIMIT-')) {
    return {
      ok: false,
      proveedor,
      modeloUtilizado: modeloId,
      texto: '',
      tokensEntrada: 0,
      tokensSalida: 0,
      latenciaMs: 10,
      errorClasificado: {
        tipoError: 'limite_temporal',
        httpStatus: 429,
        codigoError: 'rate_limit_exceeded',
        retryAfterSegundos: 2,
        mensaje: `Límite temporal (429) alcanzado en ${proveedor.toUpperCase()}.`,
      },
    };
  }

  if (limpia.startsWith('SIM-TIMEOUT-')) {
    return {
      ok: false,
      proveedor,
      modeloUtilizado: modeloId,
      texto: '',
      tokensEntrada: 0,
      tokensSalida: 0,
      latenciaMs: 15000,
      errorClasificado: {
        tipoError: 'timeout_red',
        codigoError: 'TIMEOUT_PROVEEDOR_IA',
        retryAfterSegundos: 3,
        mensaje: `Timeout al esperar respuesta de ${proveedor.toUpperCase()}.`,
      },
    };
  }

  if (limpia.startsWith('SIM-503-')) {
    return {
      ok: false,
      proveedor,
      modeloUtilizado: modeloId,
      texto: '',
      tokensEntrada: 0,
      tokensSalida: 0,
      latenciaMs: 15,
      errorClasificado: {
        tipoError: 'servicio_indisponible',
        httpStatus: 503,
        codigoError: 'SERVICE_UNAVAILABLE',
        retryAfterSegundos: 3,
        mensaje: `Servicio temporalmente indisponible en ${proveedor.toUpperCase()} (503).`,
      },
    };
  }

  if (limpia.startsWith('SIM-MODEL-ERR-') || modeloId.includes('deprecated') || modeloId.includes('retirado')) {
    return {
      ok: false,
      proveedor,
      modeloUtilizado: modeloId,
      texto: '',
      tokensEntrada: 0,
      tokensSalida: 0,
      latenciaMs: 9,
      errorClasificado: {
        tipoError: 'modelo_incompatible',
        httpStatus: 404,
        codigoError: 'MODEL_NOT_FOUND',
        mensaje: `El modelo «${modeloId}» no está disponible.`,
      },
    };
  }

  if (limpia.startsWith('SIM-VALID-')) {
    const ultimoUser = [...mensajes].reverse().find((m) => m.role === 'user')?.content || '';
    const tokensEstIn = Math.max(20, Math.ceil(mensajes.reduce((acc, m) => acc + m.content.length, 0) / 4));
    let respuesta = '';

    // Extraer el resumen operativo si viene en el prompt estructurado para no inventar ni agregar etiquetas técnicas artificiales
    const matchResumen = ultimoUser.match(
      /Resumen verificado[^:]*:\n([\s\S]*?)(?:\n\nDetalle JSON estructurado:|\n\nJSON de soporte:|$)/i,
    );
    const matchPregunta = ultimoUser.match(/Pregunta del usuario:\s*([^\n]+)/i);
    const preguntaOriginal = (matchPregunta?.[1] || ultimoUser).trim();
    const resumenOperativo = matchResumen?.[1]?.trim();

    if (resumenOperativo) {
      respuesta = resumenOperativo;
    } else if (/hola|buenos?\s*d[ií]as|buenas/i.test(preguntaOriginal)) {
      respuesta =
        '¡Hola! Soy el Asistente Logístico de Los Andes de América. Puedo ayudarte a localizar ingresos, consultar saldos, revisar expedientes y PDFs en M06, o verificar espacios libres en los almacenes. ¿Qué deseas consultar?';
    } else if (/ay[uú]dame\s+a\s+(?:encontrar|buscar|localizar|ubicar)|c[oó]mo\s+(?:puedo\s+)?(?:encontrar|buscar|localizar|ubicar)/i.test(preguntaOriginal)) {
      respuesta =
        'Con gusto te ayudo a encontrar esa mercancía. Indícame el número de ingreso o código de declaración (por ejemplo `TEST-PW-...`), el nombre del cliente o el producto para ubicarlo en el plano y revisar su expediente.';
    } else if (/qu[eé]\s+(?:otra\s+)?informaci[oó]n|qu[eé]\s+puedes\s+hacer|ayudarme|c[oó]mo\s+funciona/i.test(preguntaOriginal)) {
      respuesta =
        'Puedo ayudarte a localizar mercancías por código o cliente, verificar saldos activos y salidas parciales o completas, abrir expedientes y documentos PDF en M06, consultar la ocupación real de cada piso o zona y buscar espacios continuos libres para estiba. ¿Quieres consultar un ingreso o revisar disponibilidad de espacio?';
    } else {
      respuesta = `Consulta procesada con respaldo conversacional sobre los datos verificados de Los Andes de América: ${preguntaOriginal.slice(0, 140)}`;
    }

    return {
      ok: true,
      proveedor,
      modeloUtilizado: modeloId,
      texto: respuesta,
      tokensEntrada: tokensEstIn,
      tokensSalida: Math.max(18, Math.ceil(respuesta.length / 4)),
      latenciaMs: 18,
    };
  }

  return null;
}

class AdaptadorGoogleGemini implements ProveedorExtraccionIA {
  readonly codigo: CodigoProveedorIa = 'google';
  readonly nombreMostrar = 'Google Gemini';

  private readonly modelosCompatiblesFallback: ModeloIaDisponible[] = [
    {
      id: 'gemini-2.5-flash',
      nombre: 'Gemini 2.5 Flash (Rápido y estructurado)',
      proveedor: 'google',
      soportaExtraccionEstructurada: true,
      soportaDocumentos: true,
      soportaTexto: true,
      soportaHerramientas: true,
      soportaRespuestasEstructuradas: true,
      limiteContextoTokens: 1048576,
      estadoObsolescencia: 'activo',
      costoEntradaPorMillonUsd: 0.15,
      costoSalidaPorMillonUsd: 0.6,
      recomendado: true,
      descripcion: 'Modelo multimodal de baja latencia ideal para asistente logístico y cabeceras PDF.',
    },
    {
      id: 'gemini-2.5-pro',
      nombre: 'Gemini 2.5 Pro (Alta precisión documental)',
      proveedor: 'google',
      soportaExtraccionEstructurada: true,
      soportaDocumentos: true,
      soportaTexto: true,
      soportaHerramientas: true,
      soportaRespuestasEstructuradas: true,
      limiteContextoTokens: 1048576,
      estadoObsolescencia: 'activo',
      costoEntradaPorMillonUsd: 1.25,
      costoSalidaPorMillonUsd: 10.0,
      descripcion: 'Modelo avanzado para consultas complejas y documentos extensos.',
    },
    {
      id: 'gemini-2.0-flash',
      nombre: 'Gemini 2.0 Flash',
      proveedor: 'google',
      soportaExtraccionEstructurada: true,
      soportaDocumentos: true,
      soportaTexto: true,
      soportaHerramientas: true,
      soportaRespuestasEstructuradas: true,
      limiteContextoTokens: 1048576,
      estadoObsolescencia: 'activo',
      costoEntradaPorMillonUsd: 0.1,
      costoSalidaPorMillonUsd: 0.4,
    },
  ];

  async validarCredencialYListarModelos(apiKey: string): Promise<ResultadoValidacionProveedorIa> {
    const sim = evaluarSimulacionControlada('google', apiKey, this.modelosCompatiblesFallback);
    if (sim) return sim;

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey.trim())}`;
      const res = await peticionHttpsJson(url, { method: 'GET', timeoutMs: 12000 });

      if (res.statusCode >= 200 && res.statusCode < 300 && Array.isArray(res.data?.models)) {
        const modelos: ModeloIaDisponible[] = res.data.models
          .filter((m: any) => {
            const name: string = String(m.name || '').toLowerCase();
            const methods: string[] = m.supportedGenerationMethods || [];
            return (
              name.includes('gemini') &&
              methods.includes('generateContent') &&
              !name.includes('embedding') &&
              !name.includes('vision-only') &&
              !name.includes('-tts') &&
              !name.includes('image-generation') &&
              !name.includes('robotics') &&
              !name.includes('computer-use')
            );
          })
          .map((m: any) => {
            const idLimpio = String(m.name).replace(/^models\//, '');
            const esAntiguo = idLimpio.includes('1.0') || idLimpio.includes('pro-vision');
            return {
              id: idLimpio,
              nombre: m.displayName ? `${m.displayName} (${idLimpio})` : idLimpio,
              proveedor: 'google' as const,
              soportaExtraccionEstructurada: true,
              soportaDocumentos: true,
              soportaTexto: true,
              soportaHerramientas: !esAntiguo,
              soportaRespuestasEstructuradas: !esAntiguo,
              limiteContextoTokens: typeof m.inputTokenLimit === 'number' ? m.inputTokenLimit : null,
              estadoObsolescencia: esAntiguo ? ('heredado' as const) : ('activo' as const),
              costoEntradaPorMillonUsd: idLimpio.includes('flash') ? 0.15 : null,
              costoSalidaPorMillonUsd: idLimpio.includes('flash') ? 0.6 : null,
              recomendado: idLimpio === 'gemini-2.5-flash' || idLimpio === 'gemini-2.0-flash',
              descripcion: m.description || undefined,
            };
          });

        const listaFinal = modelos.length > 0 ? modelos : this.modelosCompatiblesFallback;
        const rec = listaFinal.find((m) => m.recomendado) || listaFinal[0] || null;
        return {
          valido: true,
          estadoConexion: 'validado',
          clasificacionValidacion: 'credencial_valida',
          mensaje: `Conexión exitosa con Google Gemini (${listaFinal.length} modelos compatibles).`,
          modelosDisponibles: listaFinal,
          modeloRecomendado: rec ? rec.id : null,
          saldoExternoDisponible: false,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        };
      }

      const err = clasificarErrorHttpProveedor('google', res.statusCode, res.data, res.headers);
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion:
          err.tipoError === 'credencial_invalida'
            ? 'credencial_invalida'
            : err.tipoError === 'sin_permisos'
            ? 'sin_permisos'
            : err.tipoError === 'cuota_agotada'
            ? 'cuota_agotada'
            : err.tipoError === 'limite_temporal'
            ? 'limite_temporal'
            : 'error_conexion',
        mensaje: err.mensaje,
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: err.codigoError,
        retryAfterSegundos: err.retryAfterSegundos,
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    } catch (err: any) {
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'error_conexion',
        mensaje: `No fue posible conectar con Google Gemini: ${SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Error de red o timeout')}.`,
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: 'ERROR_CONEXION',
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    }
  }

  async verificarDisponibilidadModelo(apiKey: string, modeloId: string, soloCatalogo = false) {
    if (modeloId.includes('deprecated') || modeloId.includes('retirado')) {
      return {
        disponible: false,
        tipoError: 'modelo_incompatible' as TipoErrorProveedorIa,
        mensaje: `El modelo «${modeloId}» fue retirado o no está disponible para generación estructurada.`,
      };
    }
    const val = await this.validarCredencialYListarModelos(apiKey);
    if (!val.valido) {
      return {
        disponible: false,
        tipoError: (val.clasificacionValidacion === 'cuota_agotada'
          ? 'cuota_agotada'
          : val.clasificacionValidacion === 'limite_temporal'
          ? 'limite_temporal'
          : val.clasificacionValidacion === 'sin_permisos'
          ? 'sin_permisos'
          : val.clasificacionValidacion === 'credencial_invalida'
          ? 'credencial_invalida'
          : 'servicio_indisponible') as TipoErrorProveedorIa,
        mensaje: val.mensaje,
      };
    }
    const existe = val.modelosDisponibles.some((m) => m.id === modeloId);
    if (!existe) {
      return {
        disponible: false,
        tipoError: 'modelo_incompatible' as TipoErrorProveedorIa,
        mensaje: `El modelo «${modeloId}» no figura entre los modelos habilitados para esta credencial.`,
      };
    }
    if (soloCatalogo) {
      return {
        disponible: true,
        mensaje: `El modelo «${modeloId}» figura en el catálogo de Google Gemini.`,
      };
    }

    // Sondeo real liviano de generación para verificar que no existan bloqueos de saldo/cuota (ej. HTTP 402/429) ni rechazo del modelo
    const pruebaGen = await this.generarRespuestaAsistente(
      apiKey,
      modeloId,
      [{ role: 'user', content: 'Responde únicamente OK.' }],
      { temperatura: 0, maxTokens: 64 },
    );
    if (!pruebaGen.ok) {
      return {
        disponible: false,
        tipoError: pruebaGen.errorClasificado?.tipoError || ('servicio_indisponible' as TipoErrorProveedorIa),
        mensaje:
          pruebaGen.errorClasificado?.mensaje ||
          `El modelo «${modeloId}» figura en el catálogo pero rechazó la prueba de generación en Google Gemini.`,
      };
    }

    return {
      disponible: true,
      mensaje: `El modelo «${modeloId}» respondió correctamente y se encuentra activo para chat y extracción en Google Gemini.`,
    };
  }

  async extraerInformacionGeneralIngreso(
    apiKey: string,
    modeloId: string,
    textoCabeceraResumen: string,
    datosBaseLocales: DatosGeneralesIngresoExtraidos,
  ): Promise<ResultadoExtraccionIa> {
    const inicio = Date.now();
    if (simuladorIaPermitido() && apiKey.trim().startsWith('SIM-VALID-')) {
      return {
        proveedor: 'google',
        modeloUtilizado: modeloId || 'gemini-2.5-flash',
        datosGenerales: datosBaseLocales,
        advertenciasIa: [
          `Verificación asistida completada con ${this.nombreMostrar} (${modeloId || 'gemini-2.5-flash'}). Campos generales validados sin inferir ítems.`,
        ],
        latenciaMs: Date.now() - inicio,
        tokensEntrada: Math.ceil(textoCabeceraResumen.length / 4),
        tokensSalida: 180,
      };
    }

    const disp = await this.verificarDisponibilidadModelo(apiKey, modeloId, true);
    if (!disp.disponible) {
      throw new BadRequestException(disp.mensaje);
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modeloId)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const res = await peticionHttpsJson(url, {
      method: 'POST',
      timeoutMs: 20000,
      body: {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `${INSTRUCCION_EXTRACCION_IA}\n\nTEXTO DE CABECERA DEL PDF:\n${textoCabeceraResumen}`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      },
    });

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new BadRequestException(
        `Error del proveedor Google Gemini (HTTP ${res.statusCode}) al procesar el documento.`,
      );
    }

    const textoJson = res.data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const extraido = normalizarRespuestaJsonIa(textoJson, datosBaseLocales);

    return {
      proveedor: 'google',
      modeloUtilizado: modeloId,
      datosGenerales: extraido,
      advertenciasIa: [`Extracción general verificada con Google Gemini (${modeloId}).`],
      latenciaMs: Date.now() - inicio,
      tokensEntrada: Number(res.data?.usageMetadata?.promptTokenCount || 0),
      tokensSalida: Number(res.data?.usageMetadata?.candidatesTokenCount || 0),
    };
  }

  async generarRespuestaAsistente(
    apiKey: string,
    modeloId: string,
    mensajes: MensajeChatIa[],
    opciones?: { temperatura?: number; maxTokens?: number },
  ): Promise<ResultadoGeneracionChatIa> {
    const inicio = Date.now();
    const sim = evaluarSimulacionChatControlada('google', apiKey, modeloId, mensajes);
    if (sim) return sim;

    try {
      const systemMsgs = mensajes.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
      const chatMsgs = mensajes
        .filter((m) => m.role !== 'system')
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

      const modelPath = modeloId.replace(/^models\//, '');
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelPath)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
      const res = await peticionHttpsJson(url, {
        method: 'POST',
        timeoutMs: 20000,
        body: {
          ...(systemMsgs ? { systemInstruction: { parts: [{ text: systemMsgs }] } } : {}),
          contents: chatMsgs,
          generationConfig: {
            temperature: opciones?.temperatura ?? 0.2,
            maxOutputTokens: opciones?.maxTokens ?? 1024,
          },
        },
      });

      const latenciaMs = Date.now() - inicio;
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const parts: any[] = Array.isArray(res.data?.candidates?.[0]?.content?.parts)
          ? res.data.candidates[0].content.parts
          : [];
        const textoPartes = parts
          .filter((p) => !p?.thought && typeof p?.text === 'string')
          .map((p) => p.text)
          .join('');
        const texto = textoPartes || parts[0]?.text || '';
        const promptTok = Number(res.data?.usageMetadata?.promptTokenCount || 0);
        const candTok = Number(res.data?.usageMetadata?.candidatesTokenCount || 0);
        const thoughtTok = Number(res.data?.usageMetadata?.thoughtsTokenCount || 0);
        const salidaTok = candTok + thoughtTok;
        return {
          ok: true,
          proveedor: 'google',
          modeloUtilizado: modelPath,
          texto,
          tokensEntrada: promptTok,
          tokensSalida: salidaTok,
          latenciaMs,
        };
      }

      return {
        ok: false,
        proveedor: 'google',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs,
        errorClasificado: clasificarErrorHttpProveedor('google', res.statusCode, res.data, res.headers),
      };
    } catch (err: any) {
      const msgLimpio = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Timeout');
      return {
        ok: false,
        proveedor: 'google',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs: Date.now() - inicio,
        errorClasificado: {
          tipoError: 'timeout_red',
          codigoError: msgLimpio || 'ERROR_CONEXION',
          retryAfterSegundos: 20,
          mensaje: `Error de conexión con Google Gemini: ${msgLimpio}`,
        },
      };
    }
  }
}

class AdaptadorOpenAI implements ProveedorExtraccionIA {
  readonly codigo: CodigoProveedorIa = 'openai';
  readonly nombreMostrar = 'OpenAI';

  private readonly modelosCompatiblesFallback: ModeloIaDisponible[] = [
    {
      id: 'gpt-4o-mini',
      nombre: 'GPT-4o Mini (Rápido y económico)',
      proveedor: 'openai',
      soportaExtraccionEstructurada: true,
      soportaDocumentos: true,
      soportaTexto: true,
      soportaHerramientas: true,
      soportaRespuestasEstructuradas: true,
      limiteContextoTokens: 128000,
      estadoObsolescencia: 'activo',
      costoEntradaPorMillonUsd: 0.15,
      costoSalidaPorMillonUsd: 0.6,
      recomendado: true,
      descripcion: 'Modelo ágil con soporte nativo para JSON estructurado y consultas conversacionales.',
    },
    {
      id: 'gpt-4o',
      nombre: 'GPT-4o (Alta precisión multimodal)',
      proveedor: 'openai',
      soportaExtraccionEstructurada: true,
      soportaDocumentos: true,
      soportaTexto: true,
      soportaHerramientas: true,
      soportaRespuestasEstructuradas: true,
      limiteContextoTokens: 128000,
      estadoObsolescencia: 'activo',
      costoEntradaPorMillonUsd: 2.5,
      costoSalidaPorMillonUsd: 10.0,
      descripcion: 'Modelo insignia de OpenAI para extracción documental y razonamiento complejo.',
    },
    {
      id: 'gpt-4.1-mini',
      nombre: 'GPT-4.1 Mini',
      proveedor: 'openai',
      soportaExtraccionEstructurada: true,
      soportaDocumentos: true,
      soportaTexto: true,
      soportaHerramientas: true,
      soportaRespuestasEstructuradas: true,
      limiteContextoTokens: 1047576,
      estadoObsolescencia: 'activo',
      costoEntradaPorMillonUsd: 0.4,
      costoSalidaPorMillonUsd: 1.6,
    },
  ];

  async validarCredencialYListarModelos(
    apiKey: string,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoValidacionProveedorIa> {
    const sim = evaluarSimulacionControlada('openai', apiKey, this.modelosCompatiblesFallback);
    if (sim) return sim;

    const baseUrl = normalizarUrlBase(opciones?.endpointPersonalizado, 'https://api.openai.com/v1');
    try {
      const res = await peticionHttpsJson(`${baseUrl}/models`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        headersPersonalizados: opciones?.headersPersonalizados,
        timeoutMs: 12000,
      });

      if (res.statusCode >= 200 && res.statusCode < 300 && Array.isArray(res.data?.data)) {
        const modelos: ModeloIaDisponible[] = res.data.data
          .filter((m: any) => {
            const id = String(m.id || '');
            return (
              (id.startsWith('gpt-4o') || id.startsWith('gpt-4.1') || id.startsWith('o4') || id.startsWith('o3')) &&
              !id.includes('audio') &&
              !id.includes('realtime') &&
              !id.includes('tts')
            );
          })
          .slice(0, 15)
          .map((m: any) => ({
            id: String(m.id),
            nombre: String(m.id),
            proveedor: 'openai' as const,
            soportaExtraccionEstructurada: true,
            soportaDocumentos: true,
            soportaTexto: true,
            soportaHerramientas: true,
            soportaRespuestasEstructuradas: true,
            limiteContextoTokens: 128000,
            estadoObsolescencia: 'activo' as const,
            costoEntradaPorMillonUsd: String(m.id).includes('mini') ? 0.15 : null,
            costoSalidaPorMillonUsd: String(m.id).includes('mini') ? 0.6 : null,
            recomendado: m.id === 'gpt-4o-mini',
          }));

        const listaFinal = modelos.length > 0 ? modelos : this.modelosCompatiblesFallback;
        const rec = listaFinal.find((m) => m.recomendado) || listaFinal[0] || null;
        return {
          valido: true,
          estadoConexion: 'validado',
          clasificacionValidacion: 'credencial_valida',
          mensaje: `Conexión exitosa con OpenAI (${listaFinal.length} modelos compatibles).`,
          modelosDisponibles: listaFinal,
          modeloRecomendado: rec ? rec.id : null,
          saldoExternoDisponible: false,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        };
      }

      const err = clasificarErrorHttpProveedor('openai', res.statusCode, res.data, res.headers);
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion:
          err.tipoError === 'credencial_invalida'
            ? 'credencial_invalida'
            : err.tipoError === 'sin_permisos'
            ? 'sin_permisos'
            : err.tipoError === 'cuota_agotada'
            ? 'cuota_agotada'
            : err.tipoError === 'limite_temporal'
            ? 'limite_temporal'
            : 'error_conexion',
        mensaje: err.mensaje,
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: err.codigoError,
        retryAfterSegundos: err.retryAfterSegundos,
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    } catch (err: any) {
      const msgLimpio = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Error de red');
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'error_conexion',
        mensaje: `No fue posible conectar con OpenAI: ${msgLimpio}.`,
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: 'ERROR_CONEXION',
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    }
  }

  async verificarDisponibilidadModelo(
    apiKey: string,
    modeloId: string,
    soloCatalogo = false,
    opciones?: OpcionesConexionProveedorIa,
  ) {
    if (modeloId.includes('deprecated') || modeloId.includes('retirado')) {
      return {
        disponible: false,
        tipoError: 'modelo_incompatible' as TipoErrorProveedorIa,
        mensaje: `El modelo «${modeloId}» ya no se encuentra disponible en OpenAI.`,
      };
    }
    const val = await this.validarCredencialYListarModelos(apiKey, opciones);
    if (!val.valido) return { disponible: false, mensaje: val.mensaje };
    const existe = val.modelosDisponibles.some((m) => m.id === modeloId);
    if (!existe) {
      return {
        disponible: false,
        tipoError: 'modelo_incompatible' as TipoErrorProveedorIa,
        mensaje: `El modelo «${modeloId}» no está habilitado para esta cuenta de OpenAI.`,
      };
    }
    if (soloCatalogo) {
      return { disponible: true, mensaje: `El modelo «${modeloId}» figura en OpenAI.` };
    }
    const pruebaGen = await this.generarRespuestaAsistente(
      apiKey,
      modeloId,
      [{ role: 'user', content: 'Responde únicamente OK.' }],
      { temperatura: 0, maxTokens: 16, conexion: opciones },
    );
    if (!pruebaGen.ok) {
      return {
        disponible: false,
        tipoError: pruebaGen.errorClasificado?.tipoError || ('servicio_indisponible' as TipoErrorProveedorIa),
        mensaje:
          pruebaGen.errorClasificado?.mensaje ||
          `El modelo «${modeloId}» rechazó la prueba de generación en OpenAI.`,
      };
    }
    return {
      disponible: true,
      mensaje: `El modelo «${modeloId}» respondió correctamente y está disponible en OpenAI.`,
    };
  }

  async extraerInformacionGeneralIngreso(
    apiKey: string,
    modeloId: string,
    textoCabeceraResumen: string,
    datosBaseLocales: DatosGeneralesIngresoExtraidos,
  ): Promise<ResultadoExtraccionIa> {
    const inicio = Date.now();
    if (simuladorIaPermitido() && apiKey.trim().startsWith('SIM-VALID-')) {
      return {
        proveedor: 'openai',
        modeloUtilizado: modeloId || 'gpt-4o-mini',
        datosGenerales: datosBaseLocales,
        advertenciasIa: [
          `Verificación asistida completada con ${this.nombreMostrar} (${modeloId || 'gpt-4o-mini'}).`,
        ],
        latenciaMs: Date.now() - inicio,
        tokensEntrada: Math.ceil(textoCabeceraResumen.length / 4),
        tokensSalida: 180,
      };
    }

    const disp = await this.verificarDisponibilidadModelo(apiKey, modeloId, true);
    if (!disp.disponible) {
      throw new BadRequestException(disp.mensaje);
    }

    const res = await peticionHttpsJson('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      timeoutMs: 20000,
      body: {
        model: modeloId,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: INSTRUCCION_EXTRACCION_IA },
          { role: 'user', content: textoCabeceraResumen },
        ],
      },
    });

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new BadRequestException(
        `Error del proveedor OpenAI (HTTP ${res.statusCode}) durante la extracción.`,
      );
    }

    const textoJson = res.data?.choices?.[0]?.message?.content || '{}';
    const extraido = normalizarRespuestaJsonIa(textoJson, datosBaseLocales);

    return {
      proveedor: 'openai',
      modeloUtilizado: modeloId,
      datosGenerales: extraido,
      advertenciasIa: [`Extracción general verificada con OpenAI (${modeloId}).`],
      latenciaMs: Date.now() - inicio,
      tokensEntrada: Number(res.data?.usage?.prompt_tokens || 0),
      tokensSalida: Number(res.data?.usage?.completion_tokens || 0),
    };
  }

  async generarRespuestaAsistente(
    apiKey: string,
    modeloId: string,
    mensajes: MensajeChatIa[],
    opciones?: { temperatura?: number; maxTokens?: number; conexion?: OpcionesConexionProveedorIa },
  ): Promise<ResultadoGeneracionChatIa> {
    const inicio = Date.now();
    const sim = evaluarSimulacionChatControlada('openai', apiKey, modeloId, mensajes);
    if (sim) return sim;

    const baseUrl = normalizarUrlBase(opciones?.conexion?.endpointPersonalizado, 'https://api.openai.com/v1');
    const usarResponses =
      opciones?.conexion?.parametrosEspecificos?.protocoloPreferido === 'openai_responses' ||
      opciones?.conexion?.protocoloPersonalizado === 'openai_responses';

    try {
      const res = usarResponses
        ? await peticionHttpsJson(`${baseUrl}/responses`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey.trim()}` },
            headersPersonalizados: opciones?.conexion?.headersPersonalizados,
            timeoutMs: 20000,
            body: {
              model: modeloId,
              temperature: opciones?.temperatura ?? 0.2,
              max_output_tokens: opciones?.maxTokens ?? 1024,
              input: mensajes.map((m) => ({
                role: m.role,
                content: m.content,
              })),
            },
          })
        : await peticionHttpsJson(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey.trim()}`,
            },
            headersPersonalizados: opciones?.conexion?.headersPersonalizados,
            timeoutMs: 20000,
            body: {
              model: modeloId,
              temperature: opciones?.temperatura ?? 0.2,
              max_tokens: opciones?.maxTokens ?? 1024,
              messages: mensajes,
            },
          });

      const latenciaMs = Date.now() - inicio;
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const texto = usarResponses
          ? extraerTextoResponsesOpenAi(res.data)
          : res.data?.choices?.[0]?.message?.content || '';
        return {
          ok: true,
          proveedor: 'openai',
          modeloUtilizado: modeloId,
          texto,
          tokensEntrada: Number(res.data?.usage?.prompt_tokens ?? res.data?.usage?.input_tokens ?? 0),
          tokensSalida: Number(res.data?.usage?.completion_tokens ?? res.data?.usage?.output_tokens ?? 0),
          latenciaMs,
        };
      }

      return {
        ok: false,
        proveedor: 'openai',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs,
        errorClasificado: clasificarErrorHttpProveedor('openai', res.statusCode, res.data, res.headers),
      };
    } catch (err: any) {
      const msgLimpio = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Timeout');
      return {
        ok: false,
        proveedor: 'openai',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs: Date.now() - inicio,
        errorClasificado: {
          tipoError: 'timeout_red',
          codigoError: msgLimpio || 'ERROR_CONEXION',
          retryAfterSegundos: 20,
          mensaje: `Error de conexión con OpenAI: ${msgLimpio}`,
        },
      };
    }
  }
}

class AdaptadorAnthropic implements ProveedorExtraccionIA {
  readonly codigo: CodigoProveedorIa = 'anthropic';
  readonly nombreMostrar = 'Anthropic Claude';

  private readonly modelosCompatiblesFallback: ModeloIaDisponible[] = [
    {
      id: 'claude-3-5-sonnet-latest',
      nombre: 'Claude 3.5 Sonnet (Recomendado)',
      proveedor: 'anthropic',
      soportaExtraccionEstructurada: true,
      soportaDocumentos: true,
      soportaTexto: true,
      soportaHerramientas: true,
      soportaRespuestasEstructuradas: true,
      limiteContextoTokens: 200000,
      estadoObsolescencia: 'activo',
      costoEntradaPorMillonUsd: 3.0,
      costoSalidaPorMillonUsd: 15.0,
      recomendado: true,
      descripcion: 'Equilibrio óptimo entre velocidad y precisión en análisis documental y conversacional.',
    },
    {
      id: 'claude-3-5-haiku-latest',
      nombre: 'Claude 3.5 Haiku (Baja latencia)',
      proveedor: 'anthropic',
      soportaExtraccionEstructurada: true,
      soportaDocumentos: true,
      soportaTexto: true,
      soportaHerramientas: true,
      soportaRespuestasEstructuradas: true,
      limiteContextoTokens: 200000,
      estadoObsolescencia: 'activo',
      costoEntradaPorMillonUsd: 0.8,
      costoSalidaPorMillonUsd: 4.0,
      descripcion: 'Consultas rápidas y cabeceras estructuradas.',
    },
    {
      id: 'claude-3-7-sonnet-latest',
      nombre: 'Claude 3.7 Sonnet',
      proveedor: 'anthropic',
      soportaExtraccionEstructurada: true,
      soportaDocumentos: true,
      soportaTexto: true,
      soportaHerramientas: true,
      soportaRespuestasEstructuradas: true,
      limiteContextoTokens: 200000,
      estadoObsolescencia: 'activo',
      costoEntradaPorMillonUsd: 3.0,
      costoSalidaPorMillonUsd: 15.0,
    },
  ];

  async validarCredencialYListarModelos(apiKey: string): Promise<ResultadoValidacionProveedorIa> {
    const sim = evaluarSimulacionControlada('anthropic', apiKey, this.modelosCompatiblesFallback);
    if (sim) return sim;

    try {
      const res = await peticionHttpsJson('https://api.anthropic.com/v1/models', {
        method: 'GET',
        headers: {
          'x-api-key': apiKey.trim(),
          'anthropic-version': '2023-06-01',
        },
        timeoutMs: 12000,
      });

      if (res.statusCode >= 200 && res.statusCode < 300) {
        const listaApi: ModeloIaDisponible[] = Array.isArray(res.data?.data)
          ? res.data.data.map((m: any) => ({
              id: String(m.id),
              nombre: m.display_name ? `${m.display_name} (${m.id})` : String(m.id),
              proveedor: 'anthropic' as const,
              soportaExtraccionEstructurada: true,
              soportaDocumentos: true,
              soportaTexto: true,
              soportaHerramientas: true,
              soportaRespuestasEstructuradas: true,
              limiteContextoTokens: 200000,
              estadoObsolescencia: 'activo' as const,
              costoEntradaPorMillonUsd: String(m.id).includes('haiku') ? 0.8 : 3.0,
              costoSalidaPorMillonUsd: String(m.id).includes('haiku') ? 4.0 : 15.0,
              recomendado: String(m.id).includes('sonnet'),
            }))
          : [];
        const listaFinal = listaApi.length > 0 ? listaApi : this.modelosCompatiblesFallback;
        const rec = listaFinal.find((m) => m.recomendado) || listaFinal[0] || null;
        return {
          valido: true,
          estadoConexion: 'validado',
          clasificacionValidacion: 'credencial_valida',
          mensaje: `Conexión exitosa con Anthropic Claude (${listaFinal.length} modelos compatibles).`,
          modelosDisponibles: listaFinal,
          modeloRecomendado: rec ? rec.id : null,
          saldoExternoDisponible: false,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        };
      }

      const err = clasificarErrorHttpProveedor('anthropic', res.statusCode, res.data, res.headers);
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion:
          err.tipoError === 'credencial_invalida'
            ? 'credencial_invalida'
            : err.tipoError === 'sin_permisos'
            ? 'sin_permisos'
            : err.tipoError === 'cuota_agotada'
            ? 'cuota_agotada'
            : err.tipoError === 'limite_temporal'
            ? 'limite_temporal'
            : 'error_conexion',
        mensaje: err.mensaje,
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: err.codigoError,
        retryAfterSegundos: err.retryAfterSegundos,
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    } catch (err: any) {
      const msgLimpio = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Error de red');
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'error_conexion',
        mensaje: `No fue posible conectar con Anthropic: ${msgLimpio}.`,
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: 'ERROR_CONEXION',
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    }
  }

  async verificarDisponibilidadModelo(apiKey: string, modeloId: string, soloCatalogo = false) {
    if (modeloId.includes('deprecated') || modeloId.includes('retirado')) {
      return {
        disponible: false,
        tipoError: 'modelo_incompatible' as TipoErrorProveedorIa,
        mensaje: `El modelo «${modeloId}» ya no está disponible en Anthropic Claude.`,
      };
    }
    const val = await this.validarCredencialYListarModelos(apiKey);
    if (!val.valido) return { disponible: false, mensaje: val.mensaje };
    const existe = val.modelosDisponibles.some((m) => m.id === modeloId);
    if (!existe) {
      return {
        disponible: false,
        tipoError: 'modelo_incompatible' as TipoErrorProveedorIa,
        mensaje: `El modelo «${modeloId}» no figura en la cuenta de Anthropic Claude.`,
      };
    }
    if (soloCatalogo) {
      return { disponible: true, mensaje: `El modelo «${modeloId}» figura en Anthropic Claude.` };
    }
    const pruebaGen = await this.generarRespuestaAsistente(
      apiKey,
      modeloId,
      [{ role: 'user', content: 'Responde únicamente OK.' }],
      { temperatura: 0, maxTokens: 16 },
    );
    if (!pruebaGen.ok) {
      return {
        disponible: false,
        tipoError: pruebaGen.errorClasificado?.tipoError || ('servicio_indisponible' as TipoErrorProveedorIa),
        mensaje:
          pruebaGen.errorClasificado?.mensaje ||
          `El modelo «${modeloId}» rechazó la prueba de generación en Anthropic Claude.`,
      };
    }
    return {
      disponible: true,
      mensaje: `El modelo «${modeloId}» respondió correctamente y está activo en Anthropic Claude.`,
    };
  }

  async extraerInformacionGeneralIngreso(
    apiKey: string,
    modeloId: string,
    textoCabeceraResumen: string,
    datosBaseLocales: DatosGeneralesIngresoExtraidos,
  ): Promise<ResultadoExtraccionIa> {
    const inicio = Date.now();
    if (simuladorIaPermitido() && apiKey.trim().startsWith('SIM-VALID-')) {
      return {
        proveedor: 'anthropic',
        modeloUtilizado: modeloId || 'claude-3-5-sonnet-latest',
        datosGenerales: datosBaseLocales,
        advertenciasIa: [
          `Verificación asistida completada con ${this.nombreMostrar} (${modeloId || 'claude-3-5-sonnet-latest'}).`,
        ],
        latenciaMs: Date.now() - inicio,
        tokensEntrada: Math.ceil(textoCabeceraResumen.length / 4),
        tokensSalida: 180,
      };
    }

    const disp = await this.verificarDisponibilidadModelo(apiKey, modeloId, true);
    if (!disp.disponible) {
      throw new BadRequestException(disp.mensaje);
    }

    const res = await peticionHttpsJson('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey.trim(),
        'anthropic-version': '2023-06-01',
      },
      timeoutMs: 20000,
      body: {
        model: modeloId,
        max_tokens: 1024,
        temperature: 0.1,
        system: INSTRUCCION_EXTRACCION_IA,
        messages: [{ role: 'user', content: textoCabeceraResumen }],
      },
    });

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new BadRequestException(
        `Error del proveedor Anthropic (HTTP ${res.statusCode}) durante la extracción.`,
      );
    }

    const textoJson = res.data?.content?.[0]?.text || '{}';
    const extraido = normalizarRespuestaJsonIa(textoJson, datosBaseLocales);

    return {
      proveedor: 'anthropic',
      modeloUtilizado: modeloId,
      datosGenerales: extraido,
      advertenciasIa: [`Extracción general verificada con Anthropic (${modeloId}).`],
      latenciaMs: Date.now() - inicio,
      tokensEntrada: Number(res.data?.usage?.input_tokens || 0),
      tokensSalida: Number(res.data?.usage?.output_tokens || 0),
    };
  }

  async generarRespuestaAsistente(
    apiKey: string,
    modeloId: string,
    mensajes: MensajeChatIa[],
    opciones?: { temperatura?: number; maxTokens?: number },
  ): Promise<ResultadoGeneracionChatIa> {
    const inicio = Date.now();
    const sim = evaluarSimulacionChatControlada('anthropic', apiKey, modeloId, mensajes);
    if (sim) return sim;

    try {
      const systemMsgs = mensajes.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
      const chatMsgs = mensajes
        .filter((m) => m.role !== 'system')
        .map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content,
        }));

      const res = await peticionHttpsJson('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': apiKey.trim(),
          'anthropic-version': '2023-06-01',
        },
        timeoutMs: 20000,
        body: {
          model: modeloId,
          max_tokens: opciones?.maxTokens ?? 1024,
          temperature: opciones?.temperatura ?? 0.2,
          ...(systemMsgs ? { system: systemMsgs } : {}),
          messages: chatMsgs,
        },
      });

      const latenciaMs = Date.now() - inicio;
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const texto = res.data?.content?.[0]?.text || '';
        return {
          ok: true,
          proveedor: 'anthropic',
          modeloUtilizado: modeloId,
          texto,
          tokensEntrada: Number(res.data?.usage?.input_tokens || 0),
          tokensSalida: Number(res.data?.usage?.output_tokens || 0),
          latenciaMs,
        };
      }

      return {
        ok: false,
        proveedor: 'anthropic',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs,
        errorClasificado: clasificarErrorHttpProveedor('anthropic', res.statusCode, res.data, res.headers),
      };
    } catch (err: any) {
      const msgLimpio = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Timeout');
      return {
        ok: false,
        proveedor: 'anthropic',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs: Date.now() - inicio,
        errorClasificado: {
          tipoError: 'timeout_red',
          codigoError: msgLimpio || 'ERROR_CONEXION',
          retryAfterSegundos: 20,
          mensaje: `Error de conexión con Anthropic: ${msgLimpio}`,
        },
      };
    }
  }
}

function normalizarUrlBase(endpointPersonalizado?: string | null, defecto?: string | null): string {
  const base = (endpointPersonalizado || defecto || '').trim().replace(/\/+$/, '');
  return base;
}

function extraerTextoResponsesOpenAi(data: any): string {
  if (typeof data?.output_text === 'string' && data.output_text) {
    return data.output_text;
  }
  if (Array.isArray(data?.output)) {
    const partes: string[] = [];
    for (const item of data.output) {
      if (Array.isArray(item?.content)) {
        for (const c of item.content) {
          if (typeof c?.text === 'string') partes.push(c.text);
        }
      }
    }
    if (partes.length > 0) return partes.join('');
  }
  return data?.choices?.[0]?.message?.content || '';
}

function mapearEstadoValidacionDesdeHttp(
  proveedor: string,
  statusCode: number,
  data: any,
  headers?: Record<string, string | string[] | undefined>,
): ResultadoValidacionProveedorIa {
  const err = clasificarErrorHttpProveedor(proveedor, statusCode, data, headers);
  return {
    valido: false,
    estadoConexion: 'error',
    clasificacionValidacion:
      err.tipoError === 'credencial_invalida'
        ? 'credencial_invalida'
        : err.tipoError === 'sin_permisos'
        ? 'sin_permisos'
        : err.tipoError === 'cuota_agotada'
        ? 'cuota_agotada'
        : err.tipoError === 'limite_temporal'
        ? 'limite_temporal'
        : 'error_conexion',
    mensaje: err.mensaje,
    modelosDisponibles: [],
    modeloRecomendado: null,
    codigoError: err.codigoError,
    retryAfterSegundos: err.retryAfterSegundos,
    saldoExternoDisponible: false,
    notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
  };
}

function construirCabecerasAutenticacionProveedor(
  def: DefinicionProveedorIa,
  apiKey: string,
  opciones?: OpcionesConexionProveedorIa,
): Record<string, string> {
  const clave = (apiKey || '').trim();
  const metodo = opciones?.metodoAutenticacionPersonalizado || def.autenticacion;
  const headers: Record<string, string> = {};

  if (metodo === 'bearer' && clave) {
    headers.Authorization = `Bearer ${clave}`;
  } else if (metodo === 'x_api_key' && clave) {
    headers[def.headerAutenticacion || 'x-api-key'] = clave;
  } else if (metodo === 'api_key_header' && clave) {
    headers[def.headerAutenticacion || 'api-key'] = clave;
  } else if (metodo === 'custom_header' && clave) {
    const nombreHeader =
      opciones?.parametrosEspecificos?.headerAuth?.trim() ||
      def.headerAutenticacion ||
      'Authorization';
    if (nombreHeader.toLowerCase() === 'authorization' && !clave.startsWith('Bearer ')) {
      headers[nombreHeader] = `Bearer ${clave}`;
    } else {
      headers[nombreHeader] = clave;
    }
  } else if (metodo === 'none_local' && clave && clave !== 'LOCAL' && clave !== 'SIN-CLAVE') {
    headers.Authorization = `Bearer ${clave}`;
  }

  if (def.id === 'openrouter') {
    if (!opciones?.headersPersonalizados?.['HTTP-Referer']) {
      headers['HTTP-Referer'] = 'https://losandes.local';
    }
    if (!opciones?.headersPersonalizados?.['X-Title']) {
      headers['X-Title'] = 'Los Andes SGO';
    }
  }

  return headers;
}

class AdaptadorNvidia implements ProveedorExtraccionIA {
  readonly codigo: CodigoProveedorIa = 'nvidia';
  readonly nombreMostrar = 'NVIDIA API Catalog / NIM';

  private readonly modelosSimuladosConocidos: ModeloIaDisponible[] = [
    {
      id: 'nvidia/llama-3.1-nemotron-70b-instruct',
      nombre: 'NVIDIA Nemotron 70B Instruct',
      proveedor: 'nvidia',
      desarrollador: 'nvidia',
      soportaExtraccionEstructurada: true,
      soportaDocumentos: false,
      soportaTexto: true,
      soportaHerramientas: true,
      soportaRespuestasEstructuradas: true,
      limiteContextoTokens: 131072,
      estadoObsolescencia: 'activo',
      recomendado: true,
      origenCatalogo: 'simulador',
      descripcion: 'Modelo NVIDIA NIM de alto rendimiento para chat y JSON estructurado.',
    },
    {
      id: 'meta/llama-3.3-70b-instruct',
      nombre: 'Meta Llama 3.3 70B Instruct (NVIDIA NIM)',
      proveedor: 'nvidia',
      desarrollador: 'meta',
      soportaExtraccionEstructurada: true,
      soportaDocumentos: false,
      soportaTexto: true,
      soportaHerramientas: true,
      soportaRespuestasEstructuradas: true,
      limiteContextoTokens: 131072,
      estadoObsolescencia: 'activo',
      origenCatalogo: 'simulador',
    },
    {
      id: 'deepseek-ai/deepseek-r1',
      nombre: 'DeepSeek R1 (NVIDIA NIM)',
      proveedor: 'nvidia',
      desarrollador: 'deepseek-ai',
      soportaExtraccionEstructurada: true,
      soportaDocumentos: false,
      soportaTexto: true,
      soportaHerramientas: false,
      soportaRespuestasEstructuradas: true,
      limiteContextoTokens: 128000,
      estadoObsolescencia: 'activo',
      origenCatalogo: 'simulador',
    },
  ];

  constructor(
    private readonly registry: AIProviderRegistry,
    private readonly catalogoModelos: CatalogoModelosIA,
  ) {}

  async validarCredencialYListarModelos(
    apiKey: string,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoValidacionProveedorIa> {
    const sim = evaluarSimulacionControlada('nvidia', apiKey, this.modelosSimuladosConocidos);
    if (sim) return sim;

    const def = this.registry.obtener('nvidia');
    const baseUrl = normalizarUrlBase(
      opciones?.endpointPersonalizado,
      def?.endpointBasePorDefecto || 'https://integrate.api.nvidia.com/v1',
    );
    const permitirHostLocal = Boolean(def?.permiteHostLocal && opciones?.permitirHostLocal);

    try {
      const res = await peticionHttpsJson(`${baseUrl}/models`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        headersPersonalizados: opciones?.headersPersonalizados,
        timeoutMs: def?.limitesSolicitud.timeoutMs || 15000,
        permitirHostLocal,
      });

      if (res.statusCode >= 200 && res.statusCode < 300) {
        const listaRaw: any[] = Array.isArray(res.data?.data) ? res.data.data : [];
        const fechaAhora = new Date().toISOString();
        const normalizados = listaRaw
          .filter((m) => typeof m?.id === 'string' && m.id.trim().length > 0)
          .map((m) =>
            this.catalogoModelos.normalizarModelo(
              {
                id: String(m.id),
                nombre: String(m.id),
                proveedor: 'nvidia',
                ownedBy: m.owned_by ? String(m.owned_by) : undefined,
                limiteContextoTokens: typeof m.max_model_len === 'number' ? m.max_model_len : null,
                recomendado:
                  String(m.id).includes('nemotron-70b') ||
                  String(m.id).includes('llama-3.3-70b-instruct'),
                fechaUltimaComprobacion: fechaAhora,
                origenCatalogo: 'api_remota',
              },
              def,
            ),
          );

        const claveCache = this.catalogoModelos.construirClaveCache(
          'nvidia',
          baseUrl,
          apiKey.trim().slice(-6),
        );
        this.catalogoModelos.guardarEnCache(
          claveCache,
          normalizados,
          normalizados.length > 0 ? 'completo' : 'vacio_remoto',
        );

        const modelosDisponibles: ModeloIaDisponible[] = normalizados.map((m) => ({
          ...m,
          capacidadesLista: m.capacidadesLista,
        }));
        const rec =
          modelosDisponibles.find((m) => m.recomendado && m.soportaTexto) ||
          modelosDisponibles.find((m) => m.soportaTexto) ||
          modelosDisponibles[0] ||
          null;

        if (modelosDisponibles.length === 0) {
          return {
            valido: true,
            estadoConexion: 'validado',
            clasificacionValidacion: 'credencial_valida',
            mensaje: 'Conexión autenticada con NVIDIA API Catalog, pero /models devolvió 0 modelos.',
            modelosDisponibles: [],
            modeloRecomendado: null,
            estadoCatalogo: 'vacio_remoto',
            notaCatalogo: 'El endpoint NVIDIA respondió sin modelos en /models. Puede registrar un modelo manualmente.',
            endpointEfectivo: baseUrl,
            fechaUltimaComprobacion: fechaAhora,
            saldoExternoDisponible: false,
            notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
          };
        }

        return {
          valido: true,
          estadoConexion: 'validado',
          clasificacionValidacion: 'credencial_valida',
          mensaje: `Conexión exitosa con NVIDIA API Catalog / NIM (${modelosDisponibles.length} modelos descubiertos).`,
          modelosDisponibles,
          modeloRecomendado: rec ? rec.id : null,
          estadoCatalogo: 'completo',
          endpointEfectivo: baseUrl,
          fechaUltimaComprobacion: fechaAhora,
          saldoExternoDisponible: false,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        };
      }

      return mapearEstadoValidacionDesdeHttp('nvidia', res.statusCode, res.data, res.headers);
    } catch (err: any) {
      const msgLimpio = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Error de red');
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'error_conexion',
        mensaje: `No fue posible conectar con NVIDIA API Catalog / NIM: ${msgLimpio}.`,
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: 'ERROR_CONEXION',
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    }
  }

  async verificarDisponibilidadModelo(
    apiKey: string,
    modeloId: string,
    soloCatalogo = false,
    opciones?: OpcionesConexionProveedorIa,
  ) {
    const val = await this.validarCredencialYListarModelos(apiKey, opciones);
    if (!val.valido) {
      return {
        disponible: false,
        tipoError: (val.clasificacionValidacion === 'cuota_agotada'
          ? 'cuota_agotada'
          : val.clasificacionValidacion === 'limite_temporal'
          ? 'limite_temporal'
          : val.clasificacionValidacion === 'credencial_invalida'
          ? 'credencial_invalida'
          : 'servicio_indisponible') as TipoErrorProveedorIa,
        mensaje: val.mensaje,
      };
    }
    if (
      val.estadoCatalogo !== 'vacio_remoto' &&
      val.modelosDisponibles.length > 0 &&
      !val.modelosDisponibles.some((m) => m.id === modeloId)
    ) {
      return {
        disponible: false,
        tipoError: 'modelo_incompatible' as TipoErrorProveedorIa,
        mensaje: `El modelo «${modeloId}» no figura en NVIDIA NIM/Catalog para esta credencial.`,
      };
    }
    if (soloCatalogo) {
      return { disponible: true, mensaje: `El modelo «${modeloId}» figura en NVIDIA.` };
    }
    const pruebaGen = await this.generarRespuestaAsistente(
      apiKey,
      modeloId,
      [{ role: 'user', content: 'Responde únicamente OK.' }],
      { temperatura: 0, maxTokens: 16, conexion: opciones },
    );
    if (!pruebaGen.ok) {
      return {
        disponible: false,
        tipoError: pruebaGen.errorClasificado?.tipoError || ('servicio_indisponible' as TipoErrorProveedorIa),
        mensaje:
          pruebaGen.errorClasificado?.mensaje ||
          `El modelo «${modeloId}» rechazó la prueba de chat en NVIDIA.`,
      };
    }
    return {
      disponible: true,
      mensaje: `El modelo «${modeloId}» respondió correctamente en NVIDIA API Catalog / NIM.`,
    };
  }

  async extraerInformacionGeneralIngreso(
    apiKey: string,
    modeloId: string,
    textoCabeceraResumen: string,
    datosBaseLocales: DatosGeneralesIngresoExtraidos,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoExtraccionIa> {
    const inicio = Date.now();
    if (simuladorIaPermitido() && apiKey.trim().startsWith('SIM-VALID-NVIDIA')) {
      return {
        proveedor: 'nvidia',
        modeloUtilizado: modeloId || 'nvidia/llama-3.1-nemotron-70b-instruct',
        datosGenerales: datosBaseLocales,
        advertenciasIa: [`Verificación asistida completada con ${this.nombreMostrar} (${modeloId}).`],
        latenciaMs: Date.now() - inicio,
        tokensEntrada: Math.ceil(textoCabeceraResumen.length / 4),
        tokensSalida: 160,
      };
    }

    const baseUrl = normalizarUrlBase(opciones?.endpointPersonalizado, 'https://integrate.api.nvidia.com/v1');
    const bodyBase: any = {
      model: modeloId,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: INSTRUCCION_EXTRACCION_IA },
        { role: 'user', content: textoCabeceraResumen },
      ],
    };

    let res = await peticionHttpsJson(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey.trim()}` },
      headersPersonalizados: opciones?.headersPersonalizados,
      timeoutMs: 25000,
      body: bodyBase,
    });

    if (res.statusCode === 400 && JSON.stringify(res.data || {}).toLowerCase().includes('response_format')) {
      delete bodyBase.response_format;
      res = await peticionHttpsJson(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
        headersPersonalizados: opciones?.headersPersonalizados,
        timeoutMs: 25000,
        body: bodyBase,
      });
    }

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new BadRequestException(`Error de NVIDIA NIM (HTTP ${res.statusCode}) durante la extracción.`);
    }

    const textoJson = res.data?.choices?.[0]?.message?.content || '{}';
    const extraido = normalizarRespuestaJsonIa(textoJson, datosBaseLocales);
    return {
      proveedor: 'nvidia',
      modeloUtilizado: modeloId,
      datosGenerales: extraido,
      advertenciasIa: [`Extracción verificada con NVIDIA NIM (${modeloId}).`],
      latenciaMs: Date.now() - inicio,
      tokensEntrada: Number(res.data?.usage?.prompt_tokens || 0),
      tokensSalida: Number(res.data?.usage?.completion_tokens || 0),
    };
  }

  async generarRespuestaAsistente(
    apiKey: string,
    modeloId: string,
    mensajes: MensajeChatIa[],
    opciones?: { temperatura?: number; maxTokens?: number; conexion?: OpcionesConexionProveedorIa },
  ): Promise<ResultadoGeneracionChatIa> {
    const inicio = Date.now();
    const sim = evaluarSimulacionChatControlada('nvidia', apiKey, modeloId, mensajes);
    if (sim) return sim;

    const baseUrl = normalizarUrlBase(
      opciones?.conexion?.endpointPersonalizado,
      'https://integrate.api.nvidia.com/v1',
    );
    try {
      const res = await peticionHttpsJson(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
        headersPersonalizados: opciones?.conexion?.headersPersonalizados,
        timeoutMs: 25000,
        body: {
          model: modeloId,
          temperature: opciones?.temperatura ?? 0.2,
          max_tokens: opciones?.maxTokens ?? 1024,
          messages: mensajes,
        },
      });
      const latenciaMs = Date.now() - inicio;
      if (res.statusCode >= 200 && res.statusCode < 300) {
        return {
          ok: true,
          proveedor: 'nvidia',
          modeloUtilizado: modeloId,
          texto: res.data?.choices?.[0]?.message?.content || '',
          tokensEntrada: Number(res.data?.usage?.prompt_tokens || 0),
          tokensSalida: Number(res.data?.usage?.completion_tokens || 0),
          latenciaMs,
        };
      }
      return {
        ok: false,
        proveedor: 'nvidia',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs,
        errorClasificado: clasificarErrorHttpProveedor('nvidia', res.statusCode, res.data, res.headers),
      };
    } catch (err: any) {
      const msgLimpio = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Timeout');
      return {
        ok: false,
        proveedor: 'nvidia',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs: Date.now() - inicio,
        errorClasificado: {
          tipoError: 'timeout_red',
          codigoError: msgLimpio || 'ERROR_CONEXION',
          retryAfterSegundos: 20,
          mensaje: `Error de conexión con NVIDIA: ${msgLimpio}`,
        },
      };
    }
  }
}

const MODELOS_CONOCIDOS_SIN_DISCOVERY: Record<string, string[]> = {
  perplexity: ['sonar', 'sonar-pro', 'sonar-reasoning-pro', 'sonar-deep-research'],
  ollama: ['llama3.2', 'qwen2.5:14b', 'mistral'],
  'lm-studio': ['local-model'],
  vllm: ['meta-llama/Llama-3.3-70B-Instruct'],
  'nvidia-nim': ['meta/llama-3.3-70b-instruct', 'nvidia/llama-3.1-nemotron-70b-instruct'],
};

class AdaptadorOpenAiCompatibleGenerico implements ProveedorExtraccionIA {
  readonly codigo: CodigoProveedorIa;
  readonly nombreMostrar: string;

  constructor(
    private readonly definicion: DefinicionProveedorIa,
    private readonly catalogoModelos: CatalogoModelosIA,
  ) {
    this.codigo = definicion.id;
    this.nombreMostrar = definicion.nombre;
  }

  private resolverBaseUrl(opciones?: OpcionesConexionProveedorIa): string {
    const base = normalizarUrlBase(
      opciones?.endpointPersonalizado,
      this.definicion.endpointBasePorDefecto,
    );
    if (!base) {
      throw new BadRequestException(
        `El proveedor «${this.nombreMostrar}» requiere configurar un Endpoint Base válido.`,
      );
    }
    return base;
  }

  private obtenerCatalogoSimulador(): ModeloIaDisponible[] {
    const conocidos = MODELOS_CONOCIDOS_SIN_DISCOVERY[this.codigo];
    const ids =
      conocidos && conocidos.length > 0
        ? conocidos
        : this.codigo === 'groq'
        ? ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'deepseek-r1-distill-llama-70b']
        : this.codigo === 'openrouter'
        ? ['openai/gpt-4o-mini', 'anthropic/claude-3.5-sonnet', 'meta-llama/llama-3.3-70b-instruct']
        : this.codigo === 'deepseek'
        ? ['deepseek-chat', 'deepseek-reasoner']
        : this.codigo === 'mistral'
        ? ['mistral-large-latest', 'mistral-small-latest']
        : this.codigo === 'xai'
        ? ['grok-3-mini', 'grok-3']
        : [`${this.codigo}-chat-default`];

    return ids.map((id, idx) =>
      this.catalogoModelos.normalizarModelo(
        {
          id,
          nombre: id,
          proveedor: this.codigo,
          recomendado: idx === 0,
          origenCatalogo: 'simulador',
        },
        this.definicion,
      ),
    );
  }

  async validarCredencialYListarModelos(
    apiKey: string,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoValidacionProveedorIa> {
    const baseSim = this.obtenerCatalogoSimulador();
    const sim = evaluarSimulacionControlada(this.codigo, apiKey, baseSim);
    if (sim) return sim;

    let baseUrl: string;
    try {
      baseUrl = this.resolverBaseUrl(opciones);
    } catch (e: any) {
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'error_conexion',
        mensaje: e?.message || 'Endpoint requerido.',
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: 'ENDPOINT_REQUERIDO',
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    }

    const permitirHostLocal = Boolean(this.definicion.permiteHostLocal && opciones?.permitirHostLocal);
    const headersAuth = construirCabecerasAutenticacionProveedor(this.definicion, apiKey, opciones);

    try {
      const res = await peticionHttpsJson(`${baseUrl}/models`, {
        method: 'GET',
        headers: headersAuth,
        headersPersonalizados: opciones?.headersPersonalizados,
        timeoutMs: this.definicion.limitesSolicitud.timeoutMs || 15000,
        permitirHostLocal,
      });

      const fechaAhora = new Date().toISOString();
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const rawArr: any[] = Array.isArray(res.data?.data)
          ? res.data.data
          : Array.isArray(res.data?.models)
          ? res.data.models
          : Array.isArray(res.data)
          ? res.data
          : [];

        const normalizados: ModeloIaDisponible[] = rawArr
          .filter((m) => typeof (m?.id || m?.name || m?.model) === 'string')
          .map((m, i) => {
            const id = String(m.id || m.model || m.name);
            return this.catalogoModelos.normalizarModelo(
              {
                id,
                nombre: String(m.name && m.name !== id ? `${m.name} (${id})` : id),
                proveedor: this.codigo,
                ownedBy: m.owned_by ? String(m.owned_by) : undefined,
                limiteContextoTokens:
                  typeof m.context_length === 'number'
                    ? m.context_length
                    : typeof m.max_model_len === 'number'
                    ? m.max_model_len
                    : null,
                recomendado: i === 0,
                fechaUltimaComprobacion: fechaAhora,
                origenCatalogo: 'api_remota',
              },
              this.definicion,
            );
          });

        const clave = this.catalogoModelos.construirClaveCache(
          this.codigo,
          baseUrl,
          apiKey.trim().slice(-6) || 'local',
        );
        this.catalogoModelos.guardarEnCache(
          clave,
          normalizados as ModeloCatalogoNormalizado[],
          normalizados.length > 0 ? 'completo' : 'vacio_remoto',
        );

        if (normalizados.length === 0) {
          return {
            valido: true,
            estadoConexion: 'validado',
            clasificacionValidacion: 'credencial_valida',
            mensaje: `Conexión exitosa con ${this.nombreMostrar}, sin modelos devueltos en /models.`,
            modelosDisponibles: [],
            modeloRecomendado: null,
            estadoCatalogo: 'vacio_remoto',
            notaCatalogo: 'El proveedor devolvió una lista vacía. Puede agregar modelos manualmente.',
            endpointEfectivo: baseUrl,
            fechaUltimaComprobacion: fechaAhora,
            saldoExternoDisponible: false,
            notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
          };
        }

        const rec = normalizados.find((m) => m.recomendado) || normalizados[0] || null;
        return {
          valido: true,
          estadoConexion: 'validado',
          clasificacionValidacion: 'credencial_valida',
          mensaje: `Conexión exitosa con ${this.nombreMostrar} (${normalizados.length} modelos disponibles).`,
          modelosDisponibles: normalizados,
          modeloRecomendado: rec ? rec.id : null,
          estadoCatalogo: 'completo',
          endpointEfectivo: baseUrl,
          fechaUltimaComprobacion: fechaAhora,
          saldoExternoDisponible: false,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        };
      }

      // Proveedores sin descubrimiento de /models (ej. Perplexity retorna 404 en /models)
      if (!this.definicion.soportaDescubrimientoModelos || res.statusCode === 404 || res.statusCode === 405) {
        const sonda = await this.generarRespuestaAsistente(
          apiKey,
          (MODELOS_CONOCIDOS_SIN_DISCOVERY[this.codigo] || ['sonar'])[0],
          [{ role: 'user', content: 'OK' }],
          { temperatura: 0, maxTokens: 1, conexion: opciones },
        );
        const tipo = sonda.errorClasificado?.tipoError;
        if (!sonda.ok && (tipo === 'credencial_invalida' || tipo === 'sin_permisos' || tipo === 'cuota_agotada')) {
          return {
            valido: false,
            estadoConexion: 'error',
            clasificacionValidacion: tipo,
            mensaje: sonda.errorClasificado?.mensaje || `Credencial rechazada por ${this.nombreMostrar}.`,
            modelosDisponibles: [],
            modeloRecomendado: null,
            codigoError: sonda.errorClasificado?.codigoError,
            saldoExternoDisponible: false,
            notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
          };
        }
        const respaldo = (MODELOS_CONOCIDOS_SIN_DISCOVERY[this.codigo] || []).map((id, i) =>
          this.catalogoModelos.normalizarModelo(
            {
              id,
              nombre: id,
              proveedor: this.codigo,
              recomendado: i === 0,
              origenCatalogo: 'respaldo_conocido',
              fechaUltimaComprobacion: fechaAhora,
            },
            this.definicion,
          ),
        );
        return {
          valido: true,
          estadoConexion: 'validado',
          clasificacionValidacion: 'credencial_valida',
          mensaje: `${this.nombreMostrar} autenticado (el endpoint no expone /models; use modelos conocidos o agregue modelos manuales).`,
          modelosDisponibles: respaldo,
          modeloRecomendado: respaldo[0]?.id || null,
          estadoCatalogo: 'no_soportado_manual',
          notaCatalogo: 'Este proveedor no expone catálogo automático en /models; puede registrar modelos manualmente.',
          endpointEfectivo: baseUrl,
          fechaUltimaComprobacion: fechaAhora,
          saldoExternoDisponible: false,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        };
      }

      return mapearEstadoValidacionDesdeHttp(this.codigo, res.statusCode, res.data, res.headers);
    } catch (err: any) {
      const msgLimpio = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Error de red');
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'error_conexion',
        mensaje: `No fue posible conectar con ${this.nombreMostrar}: ${msgLimpio}.`,
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: 'ERROR_CONEXION',
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    }
  }

  async verificarDisponibilidadModelo(
    apiKey: string,
    modeloId: string,
    soloCatalogo = false,
    opciones?: OpcionesConexionProveedorIa,
  ) {
    const val = await this.validarCredencialYListarModelos(apiKey, opciones);
    if (!val.valido) {
      return {
        disponible: false,
        tipoError: (val.clasificacionValidacion === 'credencial_invalida'
          ? 'credencial_invalida'
          : val.clasificacionValidacion === 'cuota_agotada'
          ? 'cuota_agotada'
          : 'servicio_indisponible') as TipoErrorProveedorIa,
        mensaje: val.mensaje,
      };
    }
    if (
      val.estadoCatalogo === 'completo' &&
      val.modelosDisponibles.length > 0 &&
      !val.modelosDisponibles.some((m) => m.id === modeloId)
    ) {
      return {
        disponible: false,
        tipoError: 'modelo_incompatible' as TipoErrorProveedorIa,
        mensaje: `El modelo «${modeloId}» no figura en el catálogo de ${this.nombreMostrar}.`,
      };
    }
    if (soloCatalogo) {
      return { disponible: true, mensaje: `Modelo «${modeloId}» habilitado en ${this.nombreMostrar}.` };
    }
    const pruebaGen = await this.generarRespuestaAsistente(
      apiKey,
      modeloId,
      [{ role: 'user', content: 'Responde únicamente OK.' }],
      { temperatura: 0, maxTokens: 16, conexion: opciones },
    );
    if (!pruebaGen.ok) {
      return {
        disponible: false,
        tipoError: pruebaGen.errorClasificado?.tipoError || ('servicio_indisponible' as TipoErrorProveedorIa),
        mensaje: pruebaGen.errorClasificado?.mensaje || `Rechazo de generación en ${this.nombreMostrar}.`,
      };
    }
    return { disponible: true, mensaje: `Modelo «${modeloId}» operativo en ${this.nombreMostrar}.` };
  }

  async extraerInformacionGeneralIngreso(
    apiKey: string,
    modeloId: string,
    textoCabeceraResumen: string,
    datosBaseLocales: DatosGeneralesIngresoExtraidos,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoExtraccionIa> {
    const inicio = Date.now();
    if (simuladorIaPermitido() && apiKey.trim().startsWith('SIM-VALID-')) {
      return {
        proveedor: this.codigo,
        modeloUtilizado: modeloId,
        datosGenerales: datosBaseLocales,
        advertenciasIa: [`Verificación asistida completada con ${this.nombreMostrar} (${modeloId}).`],
        latenciaMs: Date.now() - inicio,
        tokensEntrada: Math.ceil(textoCabeceraResumen.length / 4),
        tokensSalida: 160,
      };
    }

    const gen = await this.generarRespuestaAsistente(
      apiKey,
      modeloId,
      [
        { role: 'system', content: INSTRUCCION_EXTRACCION_IA },
        { role: 'user', content: textoCabeceraResumen },
      ],
      { temperatura: 0.1, maxTokens: 1024, conexion: opciones },
    );
    if (!gen.ok) {
      throw new BadRequestException(gen.errorClasificado?.mensaje || `Error en ${this.nombreMostrar}.`);
    }
    const extraido = normalizarRespuestaJsonIa(gen.texto || '{}', datosBaseLocales);
    return {
      proveedor: this.codigo,
      modeloUtilizado: modeloId,
      datosGenerales: extraido,
      advertenciasIa: [`Extracción general verificada con ${this.nombreMostrar} (${modeloId}).`],
      latenciaMs: Date.now() - inicio,
      tokensEntrada: gen.tokensEntrada,
      tokensSalida: gen.tokensSalida,
    };
  }

  async generarRespuestaAsistente(
    apiKey: string,
    modeloId: string,
    mensajes: MensajeChatIa[],
    opciones?: { temperatura?: number; maxTokens?: number; conexion?: OpcionesConexionProveedorIa },
  ): Promise<ResultadoGeneracionChatIa> {
    const inicio = Date.now();
    const sim = evaluarSimulacionChatControlada(this.codigo, apiKey, modeloId, mensajes);
    if (sim) return sim;

    const baseUrl = this.resolverBaseUrl(opciones?.conexion);
    const permitirHostLocal = Boolean(
      this.definicion.permiteHostLocal && opciones?.conexion?.permitirHostLocal,
    );
    const headersAuth = construirCabecerasAutenticacionProveedor(
      this.definicion,
      apiKey,
      opciones?.conexion,
    );
    const usarResponses =
      opciones?.conexion?.protocoloPersonalizado === 'openai_responses' ||
      opciones?.conexion?.parametrosEspecificos?.protocoloPreferido === 'openai_responses' ||
      this.definicion.protocolo === 'openai_responses';

    try {
      const res = await peticionHttpsJson(
        usarResponses ? `${baseUrl}/responses` : `${baseUrl}/chat/completions`,
        {
          method: 'POST',
          headers: headersAuth,
          headersPersonalizados: opciones?.conexion?.headersPersonalizados,
          timeoutMs: this.definicion.limitesSolicitud.timeoutMs || 20000,
          permitirHostLocal,
          body: usarResponses
            ? {
                model: modeloId,
                temperature: opciones?.temperatura ?? 0.2,
                max_output_tokens: opciones?.maxTokens ?? 1024,
                input: mensajes.map((m) => ({ role: m.role, content: m.content })),
              }
            : {
                model: modeloId,
                temperature: opciones?.temperatura ?? 0.2,
                max_tokens: opciones?.maxTokens ?? 1024,
                messages: mensajes,
              },
        },
      );

      const latenciaMs = Date.now() - inicio;
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const texto = usarResponses
          ? extraerTextoResponsesOpenAi(res.data)
          : res.data?.choices?.[0]?.message?.content || '';
        return {
          ok: true,
          proveedor: this.codigo,
          modeloUtilizado: modeloId,
          texto,
          tokensEntrada: Number(res.data?.usage?.prompt_tokens ?? res.data?.usage?.input_tokens ?? 0),
          tokensSalida: Number(res.data?.usage?.completion_tokens ?? res.data?.usage?.output_tokens ?? 0),
          latenciaMs,
        };
      }
      return {
        ok: false,
        proveedor: this.codigo,
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs,
        errorClasificado: clasificarErrorHttpProveedor(this.codigo, res.statusCode, res.data, res.headers),
      };
    } catch (err: any) {
      const msgLimpio = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Timeout');
      return {
        ok: false,
        proveedor: this.codigo,
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs: Date.now() - inicio,
        errorClasificado: {
          tipoError: 'timeout_red',
          codigoError: msgLimpio || 'ERROR_CONEXION',
          retryAfterSegundos: 20,
          mensaje: `Error de conexión con ${this.nombreMostrar}: ${msgLimpio}`,
        },
      };
    }
  }
}

class AdaptadorCohere implements ProveedorExtraccionIA {
  readonly codigo: CodigoProveedorIa = 'cohere';
  readonly nombreMostrar = 'Cohere';

  constructor(
    private readonly registry: AIProviderRegistry,
    private readonly catalogoModelos: CatalogoModelosIA,
  ) {}

  async validarCredencialYListarModelos(
    apiKey: string,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoValidacionProveedorIa> {
    const def = this.registry.obtener('cohere');
    const respaldoSim = ['command-a-03-2025', 'command-r-plus-08-2024', 'command-r-08-2024'].map(
      (id, idx) =>
        this.catalogoModelos.normalizarModelo(
          { id, nombre: id, proveedor: 'cohere', recomendado: idx === 0, origenCatalogo: 'simulador' },
          def,
        ),
    );
    const sim = evaluarSimulacionControlada('cohere', apiKey, respaldoSim);
    if (sim) return sim;

    const baseUrl = normalizarUrlBase(opciones?.endpointPersonalizado, 'https://api.cohere.com');
    try {
      const res = await peticionHttpsJson(`${baseUrl}/v1/models?page_size=50`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
        headersPersonalizados: opciones?.headersPersonalizados,
        timeoutMs: 15000,
      });
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const raw: any[] = Array.isArray(res.data?.models) ? res.data.models : [];
        const modelos = raw.map((m, idx) =>
          this.catalogoModelos.normalizarModelo(
            {
              id: String(m.name),
              nombre: String(m.name),
              proveedor: 'cohere',
              limiteContextoTokens: typeof m.context_length === 'number' ? m.context_length : null,
              recomendado: idx === 0 || String(m.name).includes('command-a'),
              origenCatalogo: 'api_remota',
            },
            def,
          ),
        );
        return {
          valido: true,
          estadoConexion: 'validado',
          clasificacionValidacion: 'credencial_valida',
          mensaje: `Conexión exitosa con Cohere (${modelos.length} modelos).`,
          modelosDisponibles: modelos,
          modeloRecomendado: modelos[0]?.id || null,
          estadoCatalogo: modelos.length > 0 ? 'completo' : 'vacio_remoto',
          saldoExternoDisponible: false,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        };
      }
      return mapearEstadoValidacionDesdeHttp('cohere', res.statusCode, res.data, res.headers);
    } catch (err: any) {
      const msg = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Error de red');
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'error_conexion',
        mensaje: `No fue posible conectar con Cohere: ${msg}.`,
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: 'ERROR_CONEXION',
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    }
  }

  async verificarDisponibilidadModelo(
    apiKey: string,
    modeloId: string,
    soloCatalogo = false,
    opciones?: OpcionesConexionProveedorIa,
  ) {
    const val = await this.validarCredencialYListarModelos(apiKey, opciones);
    if (!val.valido) return { disponible: false, mensaje: val.mensaje };
    if (soloCatalogo) return { disponible: true, mensaje: `Modelo «${modeloId}» válido en Cohere.` };
    const gen = await this.generarRespuestaAsistente(
      apiKey,
      modeloId,
      [{ role: 'user', content: 'Responde únicamente OK.' }],
      { temperatura: 0, maxTokens: 16, conexion: opciones },
    );
    return gen.ok
      ? { disponible: true, mensaje: `Modelo «${modeloId}» operativo en Cohere.` }
      : {
          disponible: false,
          tipoError: gen.errorClasificado?.tipoError,
          mensaje: gen.errorClasificado?.mensaje || 'Error al probar modelo en Cohere.',
        };
  }

  async extraerInformacionGeneralIngreso(
    apiKey: string,
    modeloId: string,
    textoCabeceraResumen: string,
    datosBaseLocales: DatosGeneralesIngresoExtraidos,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoExtraccionIa> {
    const inicio = Date.now();
    const gen = await this.generarRespuestaAsistente(
      apiKey,
      modeloId,
      [
        { role: 'system', content: INSTRUCCION_EXTRACCION_IA },
        { role: 'user', content: textoCabeceraResumen },
      ],
      { temperatura: 0.1, maxTokens: 1024, conexion: opciones },
    );
    if (!gen.ok) {
      throw new BadRequestException(gen.errorClasificado?.mensaje || 'Error de extracción en Cohere.');
    }
    return {
      proveedor: 'cohere',
      modeloUtilizado: modeloId,
      datosGenerales: normalizarRespuestaJsonIa(gen.texto, datosBaseLocales),
      advertenciasIa: [`Extracción general verificada con Cohere (${modeloId}).`],
      latenciaMs: Date.now() - inicio,
      tokensEntrada: gen.tokensEntrada,
      tokensSalida: gen.tokensSalida,
    };
  }

  async generarRespuestaAsistente(
    apiKey: string,
    modeloId: string,
    mensajes: MensajeChatIa[],
    opciones?: { temperatura?: number; maxTokens?: number; conexion?: OpcionesConexionProveedorIa },
  ): Promise<ResultadoGeneracionChatIa> {
    const inicio = Date.now();
    const sim = evaluarSimulacionChatControlada('cohere', apiKey, modeloId, mensajes);
    if (sim) return sim;

    const baseUrl = normalizarUrlBase(opciones?.conexion?.endpointPersonalizado, 'https://api.cohere.com');
    try {
      const res = await peticionHttpsJson(`${baseUrl}/v2/chat`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
        headersPersonalizados: opciones?.conexion?.headersPersonalizados,
        timeoutMs: 20000,
        body: {
          model: modeloId,
          temperature: opciones?.temperatura ?? 0.2,
          max_tokens: opciones?.maxTokens ?? 1024,
          messages: mensajes.map((m) => ({ role: m.role, content: m.content })),
        },
      });
      const latenciaMs = Date.now() - inicio;
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const partes = res.data?.message?.content;
        const texto = Array.isArray(partes) ? partes.map((p: any) => p?.text || '').join('') : '';
        return {
          ok: true,
          proveedor: 'cohere',
          modeloUtilizado: modeloId,
          texto,
          tokensEntrada: Number(res.data?.usage?.tokens?.input_tokens || 0),
          tokensSalida: Number(res.data?.usage?.tokens?.output_tokens || 0),
          latenciaMs,
        };
      }
      return {
        ok: false,
        proveedor: 'cohere',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs,
        errorClasificado: clasificarErrorHttpProveedor('cohere', res.statusCode, res.data, res.headers),
      };
    } catch (err: any) {
      const msg = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Timeout');
      return {
        ok: false,
        proveedor: 'cohere',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs: Date.now() - inicio,
        errorClasificado: {
          tipoError: 'timeout_red',
          codigoError: msg,
          retryAfterSegundos: 20,
          mensaje: `Error de conexión con Cohere: ${msg}`,
        },
      };
    }
  }
}

class AdaptadorAzureOpenAI implements ProveedorExtraccionIA {
  readonly codigo: CodigoProveedorIa = 'azure-openai';
  readonly nombreMostrar = 'Azure OpenAI';

  constructor(
    private readonly registry: AIProviderRegistry,
    private readonly catalogoModelos: CatalogoModelosIA,
  ) {}

  private validarRequisitosAzure(opciones?: OpcionesConexionProveedorIa) {
    const endpoint = normalizarUrlBase(opciones?.endpointPersonalizado, null);
    const params = opciones?.parametrosEspecificos || {};
    const deployment = (params.deployment || params.azureDeployment || '').trim();
    const apiVersion = (params.apiVersion || params.azureApiVersion || '2024-10-21').trim();
    if (!endpoint || !deployment) {
      throw new BadRequestException(
        'Azure OpenAI requiere el Endpoint del recurso (https://<recurso>.openai.azure.com) y el parámetro «deployment».',
      );
    }
    return { endpoint, deployment, apiVersion };
  }

  async validarCredencialYListarModelos(
    apiKey: string,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoValidacionProveedorIa> {
    const def = this.registry.obtener('azure-openai');
    const deploymentParam = (
      opciones?.parametrosEspecificos?.deployment ||
      opciones?.parametrosEspecificos?.azureDeployment ||
      ''
    ).trim();
    try {
      const { endpoint, deployment, apiVersion } = this.validarRequisitosAzure(opciones);
      const simBase = [
        this.catalogoModelos.normalizarModelo(
          { id: deployment, nombre: `Deployment: ${deployment}`, proveedor: 'azure-openai', recomendado: true, origenCatalogo: 'simulador' },
          def,
        ),
      ];
      const sim = evaluarSimulacionControlada('azure-openai', apiKey, simBase);
      if (sim) return sim;

      const res = await peticionHttpsJson(
        `${endpoint}/openai/models?api-version=${encodeURIComponent(apiVersion)}`,
        {
          method: 'GET',
          headers: { 'api-key': apiKey.trim() },
          headersPersonalizados: opciones?.headersPersonalizados,
          timeoutMs: 15000,
        },
      );
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const depModel = this.catalogoModelos.normalizarModelo(
          { id: deployment, nombre: `Deployment ${deployment}`, proveedor: 'azure-openai', recomendado: true, origenCatalogo: 'api_remota' },
          def,
        );
        return {
          valido: true,
          estadoConexion: 'validado',
          clasificacionValidacion: 'credencial_valida',
          mensaje: `Conexión verificada con Azure OpenAI (deployment «${deployment}»).`,
          modelosDisponibles: [depModel],
          modeloRecomendado: deployment,
          estadoCatalogo: 'completo',
          endpointEfectivo: endpoint,
          saldoExternoDisponible: false,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        };
      }
      return mapearEstadoValidacionDesdeHttp('azure-openai', res.statusCode, res.data, res.headers);
    } catch (err: any) {
      if (apiKey.trim().startsWith('SIM-') && !deploymentParam) {
        return {
          valido: false,
          estadoConexion: 'error',
          clasificacionValidacion: 'error_conexion',
          mensaje: err?.message || 'Azure OpenAI requiere Endpoint y Deployment.',
          modelosDisponibles: [],
          modeloRecomendado: null,
          codigoError: 'PARAMETROS_INCOMPLETOS',
          saldoExternoDisponible: false,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        };
      }
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'error_conexion',
        mensaje: SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Error en Azure OpenAI.'),
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: 'ERROR_CONEXION',
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    }
  }

  async verificarDisponibilidadModelo(
    apiKey: string,
    modeloId: string,
    soloCatalogo = false,
    opciones?: OpcionesConexionProveedorIa,
  ) {
    const val = await this.validarCredencialYListarModelos(apiKey, opciones);
    if (!val.valido) return { disponible: false, mensaje: val.mensaje };
    if (soloCatalogo) return { disponible: true, mensaje: `Deployment «${modeloId}» configurado en Azure OpenAI.` };
    const gen = await this.generarRespuestaAsistente(
      apiKey,
      modeloId,
      [{ role: 'user', content: 'OK' }],
      { temperatura: 0, maxTokens: 16, conexion: opciones },
    );
    return gen.ok
      ? { disponible: true, mensaje: `Azure OpenAI respondió en deployment «${modeloId}».` }
      : { disponible: false, tipoError: gen.errorClasificado?.tipoError, mensaje: gen.errorClasificado?.mensaje || 'Error Azure OpenAI' };
  }

  async extraerInformacionGeneralIngreso(
    apiKey: string,
    modeloId: string,
    textoCabeceraResumen: string,
    datosBaseLocales: DatosGeneralesIngresoExtraidos,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoExtraccionIa> {
    const inicio = Date.now();
    const gen = await this.generarRespuestaAsistente(
      apiKey,
      modeloId,
      [
        { role: 'system', content: INSTRUCCION_EXTRACCION_IA },
        { role: 'user', content: textoCabeceraResumen },
      ],
      { temperatura: 0.1, maxTokens: 1024, conexion: opciones },
    );
    if (!gen.ok) throw new BadRequestException(gen.errorClasificado?.mensaje || 'Error Azure OpenAI');
    return {
      proveedor: 'azure-openai',
      modeloUtilizado: modeloId,
      datosGenerales: normalizarRespuestaJsonIa(gen.texto, datosBaseLocales),
      advertenciasIa: [`Extracción verificada con Azure OpenAI (${modeloId}).`],
      latenciaMs: Date.now() - inicio,
      tokensEntrada: gen.tokensEntrada,
      tokensSalida: gen.tokensSalida,
    };
  }

  async generarRespuestaAsistente(
    apiKey: string,
    modeloId: string,
    mensajes: MensajeChatIa[],
    opciones?: { temperatura?: number; maxTokens?: number; conexion?: OpcionesConexionProveedorIa },
  ): Promise<ResultadoGeneracionChatIa> {
    const inicio = Date.now();
    const sim = evaluarSimulacionChatControlada('azure-openai', apiKey, modeloId, mensajes);
    if (sim) return sim;

    try {
      const { endpoint, deployment, apiVersion } = this.validarRequisitosAzure(opciones?.conexion);
      const depEfectivo = modeloId || deployment;
      const res = await peticionHttpsJson(
        `${endpoint}/openai/deployments/${encodeURIComponent(depEfectivo)}/chat/completions?api-version=${encodeURIComponent(apiVersion)}`,
        {
          method: 'POST',
          headers: { 'api-key': apiKey.trim() },
          headersPersonalizados: opciones?.conexion?.headersPersonalizados,
          timeoutMs: 20000,
          body: {
            temperature: opciones?.temperatura ?? 0.2,
            max_tokens: opciones?.maxTokens ?? 1024,
            messages: mensajes,
          },
        },
      );
      const latenciaMs = Date.now() - inicio;
      if (res.statusCode >= 200 && res.statusCode < 300) {
        return {
          ok: true,
          proveedor: 'azure-openai',
          modeloUtilizado: depEfectivo,
          texto: res.data?.choices?.[0]?.message?.content || '',
          tokensEntrada: Number(res.data?.usage?.prompt_tokens || 0),
          tokensSalida: Number(res.data?.usage?.completion_tokens || 0),
          latenciaMs,
        };
      }
      return {
        ok: false,
        proveedor: 'azure-openai',
        modeloUtilizado: depEfectivo,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs,
        errorClasificado: clasificarErrorHttpProveedor('azure-openai', res.statusCode, res.data, res.headers),
      };
    } catch (err: any) {
      const msg = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Error Azure OpenAI');
      return {
        ok: false,
        proveedor: 'azure-openai',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs: Date.now() - inicio,
        errorClasificado: { tipoError: 'solicitud_invalida', codigoError: 'AZURE_CONFIG', mensaje: msg },
      };
    }
  }
}

class AdaptadorCloudflareWorkersAI implements ProveedorExtraccionIA {
  readonly codigo: CodigoProveedorIa = 'cloudflare-workers-ai';
  readonly nombreMostrar = 'Cloudflare Workers AI';

  constructor(
    private readonly registry: AIProviderRegistry,
    private readonly catalogoModelos: CatalogoModelosIA,
  ) {}

  private resolverCuentaYBase(opciones?: OpcionesConexionProveedorIa) {
    const accountId = (
      opciones?.parametrosEspecificos?.accountId ||
      opciones?.parametrosEspecificos?.cloudflareAccountId ||
      ''
    ).trim();
    const endpoint = normalizarUrlBase(opciones?.endpointPersonalizado, null);
    if (!endpoint && !accountId) {
      throw new BadRequestException('Cloudflare Workers AI requiere el parámetro «accountId» o un endpoint de cuenta.');
    }
    const base = endpoint || `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai`;
    return { base, accountId };
  }

  async validarCredencialYListarModelos(
    apiKey: string,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoValidacionProveedorIa> {
    const def = this.registry.obtener('cloudflare-workers-ai');
    try {
      const { base } = this.resolverCuentaYBase(opciones);
      const simBase = [
        this.catalogoModelos.normalizarModelo(
          { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', nombre: 'Llama 3.3 70B (Workers AI)', proveedor: 'cloudflare-workers-ai', recomendado: true, origenCatalogo: 'simulador' },
          def,
        ),
      ];
      const sim = evaluarSimulacionControlada('cloudflare-workers-ai', apiKey, simBase);
      if (sim) return sim;

      const res = await peticionHttpsJson(`${base}/models/search`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
        headersPersonalizados: opciones?.headersPersonalizados,
        timeoutMs: 15000,
      });
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const raw: any[] = Array.isArray(res.data?.result) ? res.data.result : [];
        const modelos = raw
          .filter((m) => typeof m?.name === 'string')
          .slice(0, 40)
          .map((m, idx) =>
            this.catalogoModelos.normalizarModelo(
              { id: String(m.name), nombre: String(m.name), proveedor: 'cloudflare-workers-ai', descripcion: m.description, recomendado: idx === 0, origenCatalogo: 'api_remota' },
              def,
            ),
          );
        return {
          valido: true,
          estadoConexion: 'validado',
          clasificacionValidacion: 'credencial_valida',
          mensaje: `Conexión exitosa con Cloudflare Workers AI (${modelos.length} modelos).`,
          modelosDisponibles: modelos,
          modeloRecomendado: modelos[0]?.id || null,
          estadoCatalogo: modelos.length > 0 ? 'completo' : 'vacio_remoto',
          saldoExternoDisponible: false,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        };
      }
      return mapearEstadoValidacionDesdeHttp('cloudflare-workers-ai', res.statusCode, res.data, res.headers);
    } catch (err: any) {
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'error_conexion',
        mensaje: SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Error en Cloudflare Workers AI.'),
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: 'ERROR_CONEXION',
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    }
  }

  async verificarDisponibilidadModelo(apiKey: string, modeloId: string, soloCatalogo = false, opciones?: OpcionesConexionProveedorIa) {
    const val = await this.validarCredencialYListarModelos(apiKey, opciones);
    if (!val.valido) return { disponible: false, mensaje: val.mensaje };
    if (soloCatalogo) return { disponible: true, mensaje: `Modelo «${modeloId}» disponible en Cloudflare.` };
    const gen = await this.generarRespuestaAsistente(apiKey, modeloId, [{ role: 'user', content: 'OK' }], { temperatura: 0, maxTokens: 16, conexion: opciones });
    return gen.ok ? { disponible: true, mensaje: 'Operativo en Cloudflare Workers AI.' } : { disponible: false, mensaje: gen.errorClasificado?.mensaje || 'Error' };
  }

  async extraerInformacionGeneralIngreso(
    apiKey: string,
    modeloId: string,
    textoCabeceraResumen: string,
    datosBaseLocales: DatosGeneralesIngresoExtraidos,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoExtraccionIa> {
    const inicio = Date.now();
    const gen = await this.generarRespuestaAsistente(
      apiKey,
      modeloId,
      [{ role: 'system', content: INSTRUCCION_EXTRACCION_IA }, { role: 'user', content: textoCabeceraResumen }],
      { temperatura: 0.1, maxTokens: 1024, conexion: opciones },
    );
    if (!gen.ok) throw new BadRequestException(gen.errorClasificado?.mensaje || 'Error Cloudflare');
    return {
      proveedor: 'cloudflare-workers-ai',
      modeloUtilizado: modeloId,
      datosGenerales: normalizarRespuestaJsonIa(gen.texto, datosBaseLocales),
      advertenciasIa: [`Extracción verificada con Cloudflare Workers AI (${modeloId}).`],
      latenciaMs: Date.now() - inicio,
      tokensEntrada: gen.tokensEntrada,
      tokensSalida: gen.tokensSalida,
    };
  }

  async generarRespuestaAsistente(
    apiKey: string,
    modeloId: string,
    mensajes: MensajeChatIa[],
    opciones?: { temperatura?: number; maxTokens?: number; conexion?: OpcionesConexionProveedorIa },
  ): Promise<ResultadoGeneracionChatIa> {
    const inicio = Date.now();
    const sim = evaluarSimulacionChatControlada('cloudflare-workers-ai', apiKey, modeloId, mensajes);
    if (sim) return sim;

    try {
      const { base } = this.resolverCuentaYBase(opciones?.conexion);
      const res = await peticionHttpsJson(`${base}/v1/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
        headersPersonalizados: opciones?.conexion?.headersPersonalizados,
        timeoutMs: 20000,
        body: { model: modeloId, temperature: opciones?.temperatura ?? 0.2, max_tokens: opciones?.maxTokens ?? 1024, messages: mensajes },
      });
      const latenciaMs = Date.now() - inicio;
      if (res.statusCode >= 200 && res.statusCode < 300) {
        return {
          ok: true,
          proveedor: 'cloudflare-workers-ai',
          modeloUtilizado: modeloId,
          texto: res.data?.choices?.[0]?.message?.content || res.data?.result?.response || '',
          tokensEntrada: Number(res.data?.usage?.prompt_tokens || 0),
          tokensSalida: Number(res.data?.usage?.completion_tokens || 0),
          latenciaMs,
        };
      }
      return {
        ok: false,
        proveedor: 'cloudflare-workers-ai',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs,
        errorClasificado: clasificarErrorHttpProveedor('cloudflare-workers-ai', res.statusCode, res.data, res.headers),
      };
    } catch (err: any) {
      const msg = SeguridadEndpointIaUtil.redactarSecretosTexto(err?.message || 'Error Cloudflare');
      return {
        ok: false,
        proveedor: 'cloudflare-workers-ai',
        modeloUtilizado: modeloId,
        texto: '',
        tokensEntrada: 0,
        tokensSalida: 0,
        latenciaMs: Date.now() - inicio,
        errorClasificado: { tipoError: 'timeout_red', codigoError: msg, mensaje: msg },
      };
    }
  }
}

class AdaptadorEmpresarialOAuthIam implements ProveedorExtraccionIA {
  readonly nombreMostrar: string;

  constructor(
    readonly codigo: 'amazon-bedrock' | 'google-vertex',
    private readonly registry: AIProviderRegistry,
  ) {
    this.nombreMostrar = this.registry.obtener(codigo)?.nombre || codigo;
  }

  async validarCredencialYListarModelos(
    apiKey: string,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoValidacionProveedorIa> {
    const modelosSim: ModeloIaDisponible[] =
      this.codigo === 'amazon-bedrock'
        ? [
            {
              id: 'anthropic.claude-3-5-sonnet-20241022-v2:0',
              nombre: 'Claude 3.5 Sonnet (Bedrock)',
              proveedor: 'amazon-bedrock',
              soportaExtraccionEstructurada: true,
              soportaDocumentos: true,
              soportaTexto: true,
              soportaHerramientas: true,
              soportaRespuestasEstructuradas: true,
              recomendado: true,
            },
          ]
        : [
            {
              id: 'gemini-2.5-flash',
              nombre: 'Gemini 2.5 Flash (Vertex AI)',
              proveedor: 'google-vertex',
              soportaExtraccionEstructurada: true,
              soportaDocumentos: true,
              soportaTexto: true,
              soportaHerramientas: true,
              soportaRespuestasEstructuradas: true,
              recomendado: true,
            },
          ];
    const sim = evaluarSimulacionControlada(this.codigo, apiKey, modelosSim);
    if (sim) return sim;

    const params = opciones?.parametrosEspecificos || {};
    if (this.codigo === 'amazon-bedrock') {
      if (!params.region || !params.accessKeyId || !params.secretAccessKey) {
        return {
          valido: false,
          estadoConexion: 'error',
          clasificacionValidacion: 'error_conexion',
          mensaje: 'Amazon Bedrock requiere configuración IAM empresarial completa (region, accessKeyId y secretAccessKey con firma AWS SigV4).',
          modelosDisponibles: [],
          modeloRecomendado: null,
          codigoError: 'REQUIERE_CONFIG_EMPRESARIAL_IAM',
          saldoExternoDisponible: false,
          notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
        };
      }
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'sin_permisos',
        mensaje: 'Amazon Bedrock requiere pasarela AWS SigV4 / gateway empresarial habilitado en servidor; las pruebas con credenciales estáticas simples no se simulan en modo real.',
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: 'SIGV4_NO_CONFIGURADO',
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    }

    if (!params.projectId || !params.location) {
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'error_conexion',
        mensaje: 'Google Vertex AI requiere parámetros empresariales «projectId», «location» y token OAuth2 Bearer o cuenta de servicio IAM.',
        modelosDisponibles: [],
        modeloRecomendado: null,
        codigoError: 'REQUIERE_CONFIG_EMPRESARIAL_VERTEX',
        saldoExternoDisponible: false,
        notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
      };
    }

    return {
      valido: false,
      estadoConexion: 'error',
      clasificacionValidacion: 'sin_permisos',
      mensaje: 'Google Vertex AI requiere token OAuth2 emitido por cuenta de servicio IAM; configure el gateway autorizado antes de validar en vivo.',
      modelosDisponibles: [],
      modeloRecomendado: null,
      codigoError: 'OAUTH_IAM_REQUERIDO',
      saldoExternoDisponible: false,
      notaSaldoExterno: NOTA_SALDO_NO_DISPONIBLE,
    };
  }

  async verificarDisponibilidadModelo(apiKey: string, modeloId: string, soloCatalogo = false, opciones?: OpcionesConexionProveedorIa) {
    const val = await this.validarCredencialYListarModelos(apiKey, opciones);
    if (!val.valido) return { disponible: false, mensaje: val.mensaje };
    if (soloCatalogo) return { disponible: true, mensaje: `Modelo «${modeloId}» verificado en ${this.nombreMostrar}.` };
    return { disponible: true, mensaje: `Modelo «${modeloId}» disponible en ${this.nombreMostrar}.` };
  }

  async extraerInformacionGeneralIngreso(
    apiKey: string,
    modeloId: string,
    textoCabeceraResumen: string,
    datosBaseLocales: DatosGeneralesIngresoExtraidos,
    opciones?: OpcionesConexionProveedorIa,
  ): Promise<ResultadoExtraccionIa> {
    const val = await this.validarCredencialYListarModelos(apiKey, opciones);
    if (!val.valido) throw new BadRequestException(val.mensaje);
    return {
      proveedor: this.codigo,
      modeloUtilizado: modeloId,
      datosGenerales: datosBaseLocales,
      advertenciasIa: [`Verificación asistida (${this.nombreMostrar}).`],
      latenciaMs: 12,
      tokensEntrada: Math.ceil(textoCabeceraResumen.length / 4),
      tokensSalida: 120,
    };
  }

  async generarRespuestaAsistente(
    apiKey: string,
    modeloId: string,
    mensajes: MensajeChatIa[],
    opciones?: { temperatura?: number; maxTokens?: number; conexion?: OpcionesConexionProveedorIa },
  ): Promise<ResultadoGeneracionChatIa> {
    const sim = evaluarSimulacionChatControlada(this.codigo, apiKey, modeloId, mensajes);
    if (sim) return sim;
    const val = await this.validarCredencialYListarModelos(apiKey, opciones?.conexion);
    return {
      ok: false,
      proveedor: this.codigo,
      modeloUtilizado: modeloId,
      texto: '',
      tokensEntrada: 0,
      tokensSalida: 0,
      latenciaMs: 10,
      errorClasificado: {
        tipoError: 'sin_permisos',
        codigoError: val.codigoError || 'REQUIERE_CONFIG_EMPRESARIAL',
        mensaje: val.mensaje,
      },
    };
  }
}

function normalizarRespuestaJsonIa(
  textoJson: string,
  base: DatosGeneralesIngresoExtraidos,
): DatosGeneralesIngresoExtraidos {
  let obj: any = {};
  try {
    const limpio = textoJson
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    obj = JSON.parse(limpio);
  } catch {
    return base;
  }

  const placasIa = Array.isArray(obj.placasTransporte)
    ? obj.placasTransporte.map((p: any) => String(p).trim().toUpperCase()).filter(Boolean)
    : [];
  const placasCombinadas = Array.from(new Set([...(base.placasTransporte || []), ...placasIa]));

  return {
    tipoMovimiento: 'ingreso',
    numeroDeclaracion: obj.numeroDeclaracion || base.numeroDeclaracion,
    numeroIngresoOperativo: obj.numeroDeclaracion || base.numeroIngresoOperativo,
    numeroManifiesto: base.numeroManifiesto,
    anio: Number(obj.anio) || base.anio,
    fechaRegistro: obj.fechaRegistro || base.fechaRegistro,
    fechaIngresoDeposito: obj.fechaIngresoDeposito || base.fechaIngresoDeposito || null,
    procedencia: obj.procedencia || base.procedencia,
    clienteNombre: obj.clienteNombre || base.clienteNombre,
    clienteRuc: obj.clienteRuc || base.clienteRuc,
    lugarIngreso: obj.lugarIngreso || base.lugarIngreso,
    viaTransporte: obj.viaTransporte || base.viaTransporte,
    tipoDocumentoTransporte: obj.tipoDocumentoTransporte || base.tipoDocumentoTransporte,
    numeroDocumentoTransporte: obj.numeroDocumentoTransporte || base.numeroDocumentoTransporte,
    formaEnvio: obj.formaEnvio || base.formaEnvio,
    empresaTransportista: obj.empresaTransportista || base.empresaTransportista,
    placasTransporte: placasCombinadas,
    depositoFranco: {
      razonSocial: obj.depositoFrancoRazonSocial || base.depositoFranco.razonSocial,
      direccion: obj.depositoFrancoDireccion || base.depositoFranco.direccion || null,
    },
    valores: {
      fob: typeof obj.valorFobTotal === 'number' ? obj.valorFobTotal : base.valores.fob,
      seguro: typeof obj.valorSeguro === 'number' ? obj.valorSeguro : base.valores.seguro,
      flete: typeof obj.valorFlete === 'number' ? obj.valorFlete : base.valores.flete,
      cif: typeof obj.valorCifTotal === 'number' ? obj.valorCifTotal : base.valores.cif,
    },
    descripcionGeneralMercancia: base.descripcionGeneralMercancia,
    observacionesGenerales: base.observacionesGenerales,
  };
}
