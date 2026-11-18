import { Injectable, BadRequestException } from '@nestjs/common';
import * as https from 'https';
import { DatosGeneralesIngresoExtraidos } from '@modulos/archivo/infraestructura/extractor-pdf-declaracion.service';

export type CodigoProveedorIa = 'google' | 'openai' | 'anthropic';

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

export interface DeteccionFormatoApiKeyDto {
  proveedorSugerido: CodigoProveedorIa | null;
  proveedoresPosibles: CodigoProveedorIa[];
  confianza: 'alta' | 'media' | 'no_concluyente';
  estado: 'sugerido_pendiente_confirmacion' | 'pendiente_confirmacion';
  motivo: string;
}

export interface ModeloIaDisponible {
  id: string;
  nombre: string;
  proveedor: CodigoProveedorIa;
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
  validarCredencialYListarModelos(apiKey: string): Promise<ResultadoValidacionProveedorIa>;
  verificarDisponibilidadModelo(
    apiKey: string,
    modeloId: string,
    soloCatalogo?: boolean,
  ): Promise<{ disponible: boolean; mensaje: string; tipoError?: TipoErrorProveedorIa }>;
  extraerInformacionGeneralIngreso(
    apiKey: string,
    modeloId: string,
    textoCabeceraResumen: string,
    datosBaseLocales: DatosGeneralesIngresoExtraidos,
  ): Promise<ResultadoExtraccionIa>;
  generarRespuestaAsistente(
    apiKey: string,
    modeloId: string,
    mensajes: MensajeChatIa[],
    opciones?: { temperatura?: number; maxTokens?: number },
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
  private readonly adaptadores: Record<CodigoProveedorIa, ProveedorExtraccionIA>;

  constructor() {
    this.adaptadores = {
      google: new AdaptadorGoogleGemini(),
      openai: new AdaptadorOpenAI(),
      anthropic: new AdaptadorAnthropic(),
    };
  }

  obtenerAdaptador(proveedor: CodigoProveedorIa): ProveedorExtraccionIA {
    const adaptador = this.adaptadores[proveedor];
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

  /**
   * PASO 1 — Análisis estrictamente local sin transmisión por red.
   * No declara un proveedor confirmado únicamente por un prefijo; requiere confirmación o validación segura.
   */
  detectarFormatoLocalApiKey(apiKey: string): DeteccionFormatoApiKeyDto {
    const limpia = (apiKey || '').trim();
    if (!limpia || limpia.length < 8) {
      return {
        proveedorSugerido: null,
        proveedoresPosibles: [],
        confianza: 'no_concluyente',
        estado: 'pendiente_confirmacion',
        motivo: 'Longitud insuficiente para análisis heurístico local. Seleccione manualmente el proveedor.',
      };
    }

    if (simuladorIaPermitido() && limpia.startsWith('SIM-')) {
      const upper = limpia.toUpperCase();
      if (upper.includes('GOOGLE') || upper.includes('GEMINI')) {
        return {
          proveedorSugerido: 'google',
          proveedoresPosibles: ['google'],
          confianza: 'media',
          estado: 'sugerido_pendiente_confirmacion',
          motivo: 'Patrón de entorno controlado asociado a Google Gemini. Confirme antes de validar.',
        };
      }
      if (upper.includes('ANTHROPIC') || upper.includes('CLAUDE')) {
        return {
          proveedorSugerido: 'anthropic',
          proveedoresPosibles: ['anthropic'],
          confianza: 'media',
          estado: 'sugerido_pendiente_confirmacion',
          motivo: 'Patrón de entorno controlado asociado a Anthropic Claude. Confirme antes de validar.',
        };
      }
      if (upper.includes('OPENAI')) {
        return {
          proveedorSugerido: 'openai',
          proveedoresPosibles: ['openai'],
          confianza: 'media',
          estado: 'sugerido_pendiente_confirmacion',
          motivo: 'Patrón de entorno controlado asociado a OpenAI. Confirme antes de validar.',
        };
      }
    }

    if (/^AIza[0-9A-Za-z_-]{20,}$/.test(limpia)) {
      return {
        proveedorSugerido: 'google',
        proveedoresPosibles: ['google'],
        confianza: 'alta',
        estado: 'sugerido_pendiente_confirmacion',
        motivo: 'Formato compatible con Google API Key (AIza...). Pendiente de confirmación y validación HTTPS.',
      };
    }

    if (/^sk-ant-[A-Za-z0-9_-]{16,}$/.test(limpia)) {
      return {
        proveedorSugerido: 'anthropic',
        proveedoresPosibles: ['anthropic'],
        confianza: 'alta',
        estado: 'sugerido_pendiente_confirmacion',
        motivo: 'Formato compatible con Anthropic Claude (sk-ant-...). Pendiente de confirmación y validación HTTPS.',
      };
    }

    if (/^sk-(proj-|svcacct-|live-|test-)?[A-Za-z0-9_-]{16,}$/.test(limpia)) {
      return {
        proveedorSugerido: 'openai',
        proveedoresPosibles: ['openai'],
        confianza: 'alta',
        estado: 'sugerido_pendiente_confirmacion',
        motivo: 'Formato compatible con OpenAI (sk-...). Pendiente de confirmación y validación HTTPS.',
      };
    }

    return {
      proveedorSugerido: null,
      proveedoresPosibles: ['google', 'openai', 'anthropic'],
      confianza: 'no_concluyente',
      estado: 'pendiente_confirmacion',
      motivo: 'Formato no concluyente en análisis local. Seleccione manualmente el proveedor antes de validar.',
    };
  }
}

/**
 * Función auxiliar HTTPS sin dependencias externas para consultar APIs de IA con timeout estricto.
 */
function peticionHttpsJson(
  urlStr: string,
  opciones: {
    method?: 'GET' | 'POST';
    headers?: Record<string, string>;
    body?: any;
    timeoutMs?: number;
  },
): Promise<{ statusCode: number; headers: Record<string, string | string[] | undefined>; data: any }> {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const payload = opciones.body ? JSON.stringify(opciones.body) : undefined;
    const req = https.request(
      {
        hostname: url.hostname,
        port: url.port || 443,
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
          ...(opciones.headers || {}),
        },
        timeout: opciones.timeoutMs || 15000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
        res.on('end', () => {
          const texto = Buffer.concat(chunks).toString('utf8');
          let parsed: any = texto;
          try {
            parsed = texto ? JSON.parse(texto) : {};
          } catch {
            // conservar texto
          }
          resolve({
            statusCode: res.statusCode || 500,
            headers: res.headers as Record<string, string | string[] | undefined>,
            data: parsed,
          });
        });
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error('TIMEOUT_PROVEEDOR_IA'));
    });
    req.on('error', (err) => reject(err));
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
        mensaje: `No fue posible conectar con Google Gemini: ${err?.message || 'Error de red o timeout'}.`,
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
          codigoError: err?.message || 'ERROR_CONEXION',
          retryAfterSegundos: 20,
          mensaje: `Error de conexión con Google Gemini: ${err?.message || 'Timeout'}`,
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

  async validarCredencialYListarModelos(apiKey: string): Promise<ResultadoValidacionProveedorIa> {
    const sim = evaluarSimulacionControlada('openai', apiKey, this.modelosCompatiblesFallback);
    if (sim) return sim;

    try {
      const res = await peticionHttpsJson('https://api.openai.com/v1/models', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
        },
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
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'error_conexion',
        mensaje: `No fue posible conectar con OpenAI: ${err?.message || 'Error de red'}.`,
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
        mensaje: `El modelo «${modeloId}» ya no se encuentra disponible en OpenAI.`,
      };
    }
    const val = await this.validarCredencialYListarModelos(apiKey);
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
      { temperatura: 0, maxTokens: 16 },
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
    opciones?: { temperatura?: number; maxTokens?: number },
  ): Promise<ResultadoGeneracionChatIa> {
    const inicio = Date.now();
    const sim = evaluarSimulacionChatControlada('openai', apiKey, modeloId, mensajes);
    if (sim) return sim;

    try {
      const res = await peticionHttpsJson('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
        },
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
        const texto = res.data?.choices?.[0]?.message?.content || '';
        return {
          ok: true,
          proveedor: 'openai',
          modeloUtilizado: modeloId,
          texto,
          tokensEntrada: Number(res.data?.usage?.prompt_tokens || 0),
          tokensSalida: Number(res.data?.usage?.completion_tokens || 0),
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
          codigoError: err?.message || 'ERROR_CONEXION',
          retryAfterSegundos: 20,
          mensaje: `Error de conexión con OpenAI: ${err?.message || 'Timeout'}`,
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
      return {
        valido: false,
        estadoConexion: 'error',
        clasificacionValidacion: 'error_conexion',
        mensaje: `No fue posible conectar con Anthropic: ${err?.message || 'Error de red'}.`,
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
          codigoError: err?.message || 'ERROR_CONEXION',
          retryAfterSegundos: 20,
          mensaje: `Error de conexión con Anthropic: ${err?.message || 'Timeout'}`,
        },
      };
    }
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
