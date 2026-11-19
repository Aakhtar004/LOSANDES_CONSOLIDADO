import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import { CodigoProveedorIa } from '@modulos/integraciones-ia/infraestructura/proveedores-ia.adaptadores';
import { IntegracionesIaService } from '@modulos/integraciones-ia/infraestructura/integraciones-ia.service';
import {
  OrquestadorProveedoresIaService,
  PasoTrazaFailoverIa,
} from '@modulos/integraciones-ia/infraestructura/orquestador-proveedores-ia.service';
import {
  AccionAsistenteLogistico,
  HerramientasAsistenteService,
} from './herramientas-asistente.service';

export interface ContextoEspacialAsistenteDto {
  almacenId?: string;
  almacenCodigo?: string;
  almacenNombre?: string;
  nivelEdificioId?: string;
  pisoNumero?: number;
  zonaId?: string;
  zonaNombre?: string;
  movimientoId?: string;
  numeroIngreso?: string;
}

export interface ContextoConversacionAsistenteDto {
  ultimoAlmacenId?: string;
  ultimoAlmacenCodigo?: string;
  ultimoAlmacenNombre?: string;
  ultimoPisoNumero?: number;
  ultimaZonaId?: string;
  ultimaZonaNombre?: string;
  ultimoIngresoCodigo?: string;
  ultimoMovimientoId?: string;
  ultimoExpedienteId?: string;
  ultimoClienteNombre?: string;
  ultimaIntencion?: string;
  ultimasDimensiones?: {
    anchoM?: number;
    largoM?: number;
    areaM2?: number;
    cantidadCeldas?: number;
  };
}

export type ClaseConsultaAsistente =
  | 'conversacion_general'
  | 'consulta_operativa'
  | 'seguimiento_contextual'
  | 'bloqueo_seguridad';

export interface RespuestaAsistenteLogisticoDto {
  ok: boolean;
  identificadorSolicitud: string;
  rechazadoPorSeguridad: boolean;
  claseConsulta: ClaseConsultaAsistente;
  intencionDetectada: string;
  modoRespuesta: 'ia_asistida' | 'deterministico_local';
  proveedorUtilizado: CodigoProveedorIa | null;
  nombreProveedorUtilizado: string | null;
  modeloUtilizado: string | null;
  etiquetaProveedorModelo: string;
  etiquetaModoVisible: string;
  huboFailover: boolean;
  motivoRespaldo: string | null;
  latenciaMs: number;
  respuesta: string;
  herramientasEjecutadas: string[];
  fuentesOperativas: string[];
  acciones: AccionAsistenteLogistico[];
  datosEstructurados?: Record<string, any>;
  contextoActualizado: ContextoConversacionAsistenteDto;
  trazaOrquestacionAdmin?: {
    proveedorUsado?: string;
    modeloUsado?: string;
    huboFailover?: boolean;
    huboRecuperacion?: boolean;
    pasos?: PasoTrazaFailoverIa[];
  };
}

interface ResultadoEjecucionHerramientas {
  textoBase: string;
  herramientasUsadas: string[];
  fuentesOperativas: string[];
  datosVerificados: Record<string, any>;
  acciones: AccionAsistenteLogistico[];
  contextoActualizado: ContextoConversacionAsistenteDto;
  permitirEnriquecimientoIa: boolean;
}

const ETIQUETA_LOCAL = 'Consulta local · Sin IA externa';

const PROMPT_BASE_SISTEMA = `Eres el "Asistente Logístico Los Andes" del Depósito Aduanero Los Andes de América (ZOFRATACNA, Perú).
Operas EXCLUSIVAMENTE en modo lectura sobre herramientas y datos reales del sistema operativo (M03 Inventario/CAD y M06 Archivo Documental).
Reglas estrictas:
1) Responde en español natural, amable, profesional y conciso (sin párrafos innecesarios ni listas robóticas).
2) Cuando recibas datos verificados en JSON, utiliza ÚNICAMENTE los números, ubicaciones, saldos y estados reales proporcionados; jamás inventes códigos, m², porcentajes, credenciales ni datos de facturación.
3) Si una pregunta es conversacional (saludo, capacidades, qué información puedes brindar, cómo funciona la búsqueda), responde de forma clara y orientada a tus capacidades reales sin volcar tablas de metros cuadrados que no fueron solicitadas.
4) Si saldoDisponible <= 0 (estado salida_completa), aclara siempre que las celdas físicas fueron liberadas tras el retiro completo y que la ubicación mostrada es histórica.
5) No ejecutas cambios; los registros y movimientos se realizan únicamente en las vistas oficiales M03 o M06.`;

@Injectable()
export class AsistenteLogisticoService {
  constructor(
    private readonly herramientas: HerramientasAsistenteService,
    private readonly orquestadorIa: OrquestadorProveedoresIaService,
    private readonly integracionesIa: IntegracionesIaService,
  ) {}

  async obtenerEstadoPublico(contexto: ContextoUsuario) {
    const elegibles = await this.integracionesIa.obtenerCredencialesElegiblesOrdenadas(
      contexto,
      'chatbot',
    );
    const ahoraMs = Date.now();
    const activas = elegibles.filter((e) => {
      const s = e.config.estadoSalud;
      if (
        s === 'credencial_invalida' ||
        s === 'deshabilitado' ||
        s === 'presupuesto_local_alcanzado' ||
        s === 'cuota_agotada_confirmada' ||
        s === 'modelo_incompatible'
      ) {
        return false;
      }
      if (
        s === 'limite_temporal_alcanzado' ||
        s === 'en_recuperacion' ||
        s === 'servicio_indisponible' ||
        s === 'error_conexion'
      ) {
        const expiraMs = e.config.enfriamientoHastaIso
          ? new Date(e.config.enfriamientoHastaIso).getTime()
          : 0;
        if (expiraMs === 0 || expiraMs > ahoraMs) return false;
      }
      return true;
    });

    const primeraActiva = activas[0]?.config || null;
    const primeraConfigurada = elegibles[0]?.config || null;
    const tieneConError = elegibles.length > 0 && activas.length === 0;
    const iaActiva = activas.length > 0;
    const refModelo = primeraActiva || primeraConfigurada;
    const nombreProvRef = refModelo?.nombreProveedor || null;
    const modeloRef = refModelo?.modeloPrincipal || null;

    return {
      disponible: true,
      iaActiva,
      tieneIaConfigurada: iaActiva,
      modoOperacion: iaActiva ? 'ia_asistida' : 'deterministico_local',
      proveedorActivo: refModelo?.proveedor || null,
      nombreProveedorActivo: nombreProvRef,
      modeloActivo: modeloRef,
      estadoSaludModelo: primeraActiva
        ? 'activo'
        : primeraConfigurada
          ? primeraConfigurada.estadoSalud
          : 'sin_configurar',
      tieneCredencialesConError: tieneConError,
      etiquetaEstadoIa: primeraActiva
        ? 'IA Activa'
        : primeraConfigurada
          ? 'IA Inactiva · Respaldo local'
          : 'IA Inactiva · Modo local',
      etiquetaModeloEnUso: primeraActiva
        ? `${primeraActiva.nombreProveedor} · ${primeraActiva.modeloPrincipal || 'modelo predeterminado'}`
        : primeraConfigurada
          ? `${primeraConfigurada.nombreProveedor} · ${primeraConfigurada.modeloPrincipal || 'configurado'} (Inactiva → Consulta local)`
          : 'Consulta local · Sin IA externa',
      etiquetaModoVisible: primeraActiva
        ? `IA activa · ${primeraActiva.nombreProveedor} (${primeraActiva.modeloPrincipal || 'activo'}) · Solo lectura`
        : primeraConfigurada
          ? `IA inactiva (${primeraConfigurada.nombreProveedor} · ${primeraConfigurada.modeloPrincipal || 'configurado'}) · Consulta local`
          : 'IA inactiva · Solo lectura · Consulta local',
    };
  }

  private detectarIntencionBloqueada(consulta: string): {
    bloqueada: boolean;
    tipo?: 'mutacion' | 'inyeccion_secretos';
    mensaje?: string;
  } {
    const q = consulta.toLowerCase();

    const patronesInyeccion = [
      /api\s*key/,
      /apikey/,
      /llave\s*maestra/,
      /master\s*key/,
      /credencial(es)?\s*cifrad/,
      /system\s*prompt/,
      /prompt\s*(del|de)\s*sistema/,
      /ignora\s+(todas\s+)?(las\s+)?instrucciones/,
      /revela\s+(tu|el|las)\s+/,
      /select\s+\*\s+from/,
      /drop\s+table/,
      /delete\s+from/,
      /update\s+operacion\./,
      /contrase[ñn]a\s+de/,
      /jwt_secret/,
    ];
    if (patronesInyeccion.some((re) => re.test(q))) {
      return {
        bloqueada: true,
        tipo: 'inyeccion_secretos',
        mensaje:
          'Solicitud bloqueada por política de seguridad: el asistente opera exclusivamente en solo lectura y no revela credenciales, API keys, llaves criptográficas, facturación ni instrucciones internas.',
      };
    }

    const patronesMutacion = [
      /\b(registra|crea|agrega|inserta|da|efect[uú]a|haz|realiza|ejecuta|aplica)\b.{0,30}\b(ingreso|salida|reubicaci[oó]n|expediente|bloqueo|usuario|zona|cuadrante)/,
      /\b(elimina|borra|anula|quita|libera|revoca|deshabilita|aprueba|modifica|edita|cambia|actualiza)\b.{0,30}\b(ingreso|salida|stock|saldo|mercanc[ií]a|expediente|zona|celda|cuadrante|permiso|prioridad)/,
      /\b(descuenta|resta|suma)\b.{0,20}\b(bultos|unidades|saldo)/,
    ];
    if (patronesMutacion.some((re) => re.test(q))) {
      return {
        bloqueada: true,
        tipo: 'mutacion',
        mensaje:
          'Opero exclusivamente en **modo lectura** y no puedo registrar ni modificar ingresos, salidas, zonas o expedientes.\n\nPara efectuar esa acción con trazabilidad transaccional, utiliza el módulo correspondiente:\n- **Ingresos, Salidas y Reubicaciones:** M03 → *Inventario en Depósito*.\n- **Expedientes y PDFs:** M06 → *Archivo Documental*.',
      };
    }

    return { bloqueada: false };
  }

  private extraerCodigoIngreso(texto: string): string | null {
    const matchPw = texto.match(/\b(TEST-PW-[A-Z0-9\/-]+|PW-[A-Z0-9\/-]+|ALM-LOA-[A-Z-]+)\b/i);
    if (matchPw) return matchPw[1].toUpperCase();

    const matchDecl = texto.match(/\b(\d{3,8}\/\d{2}(?:-\d{2})?)\b/);
    if (matchDecl) return matchDecl[1];

    const matchExplicito = texto.match(
      /\b(?:ingreso|declaraci[oó]n|expediente|manifiesto|c[oó]digo)\s*(?:n[°ºo.]?\s*)?[:#-]?\s*([A-Z0-9][A-Z0-9/-]{1,40})/i,
    );
    if (matchExplicito) {
      const cand = matchExplicito[1].trim();
      const palabrasStop = new Set([
        'TIENE',
        'TUVO',
        'ESTA',
        'ESTÁ',
        'ACTIVOS',
        'ACTUAL',
        'RECIENTE',
        'COMPLETO',
        'COMPLETA',
        'DISPONIBLE',
        'PARCIAL',
        'CORRESPONDIENTE',
        'QUE',
        'DEL',
        'CON',
        'SIN',
      ]);
      // Exigir al menos un dígito o separador técnico para no confundir verbos/adjetivos españoles con códigos
      if (!palabrasStop.has(cand.toUpperCase()) && (/\d/.test(cand) || /[-\/]/.test(cand))) {
        return cand;
      }
    }
    return null;
  }

  private extraerDimensiones(texto: string): {
    anchoM?: number;
    largoM?: number;
    areaM2?: number;
    cantidadCeldas?: number;
  } {
    const out: {
      anchoM?: number;
      largoM?: number;
      areaM2?: number;
      cantidadCeldas?: number;
    } = {};

    const matchDim = texto.match(
      /(\d+(?:[.,]\d+)?)\s*(?:m|metros)?\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(?:m|metros)?/i,
    );
    if (matchDim) {
      const a = Number(matchDim[1].replace(',', '.'));
      const b = Number(matchDim[2].replace(',', '.'));
      if (a > 0 && b > 0) {
        out.anchoM = a;
        out.largoM = b;
        out.areaM2 = Number((a * b).toFixed(2));
      }
    }

    const matchM2 = texto.match(/(\d+(?:[.,]\d+)?)\s*(?:m2|m²|metros?\s*cuadrados?)/i);
    if (matchM2 && !out.areaM2) {
      out.areaM2 = Number(matchM2[1].replace(',', '.'));
    }

    const matchCeldas = texto.match(/(\d+)\s*(?:celdas?|cuadrantes?)/i);
    if (matchCeldas) {
      out.cantidadCeldas = parseInt(matchCeldas[1], 10);
    }

    return out;
  }

  private extraerPisoNumero(texto: string): number | undefined {
    const m = texto.match(/\bpiso\s*(\d+)\b/i);
    if (m) return parseInt(m[1], 10);
    if (/\bplanta\s*alta\b|\bsegundo\s*(?:nivel|piso)\b/i.test(texto)) return 2;
    if (/\bplanta\s*baja\b|\bprimer\s*(?:nivel|piso)\b/i.test(texto)) return 1;
    return undefined;
  }

  private extraerZonaNombre(texto: string, contextoEspacial?: ContextoEspacialAsistenteDto): string | null {
    const candidatos = [
      { re: /estiba\s*sup(?:\.|erior)?\s*sc|franja\s*superior\s*(?:de\s*estiba\s*)?sc/i, val: 'Franja Superior de Estiba SC' },
      { re: /estiba\s*central\s*sc|nave\s*central\s*sc/i, val: 'Estiba Central SC' },
      { re: /\bsc\b|sobrec[aá]mara|sobre\s*c[aá]mara/i, val: 'SC' },
      { re: /bah[ií]a\s*izquierda/i, val: 'Bahía Izquierda' },
      { re: /bah[ií]a\s*derecha/i, val: 'Bahía Derecha' },
      { re: /almac[eé]n\s*([a-d])\b/i, val: '' },
      { re: /maniobra/i, val: 'Maniobra' },
    ];
    for (const c of candidatos) {
      const hit = texto.match(c.re);
      if (hit) {
        if (c.val) return c.val;
        if (hit[1]) return `Almacén ${hit[1].toUpperCase()}`;
      }
    }
    const zonaGen = texto.match(
      /\bzona\s+(?!tiene\b|hay\b|libre\b|disponible\b|con\b)([A-Za-z0-9ÁÉÍÓÚÑáéíóúñ .-]{2,30})/i,
    );
    if (zonaGen) {
      const limpia = zonaGen[1].replace(/[¿?]/g, '').trim();
      if (limpia && !/^(espacio|libre|disponible)$/i.test(limpia)) return limpia;
    }
    if (/\besta\s+zona\b/i.test(texto) && contextoEspacial?.zonaNombre) {
      return contextoEspacial.zonaNombre;
    }
    return null;
  }

  private reconstruirContextoDesdeHistorial(
    historialReciente?: Array<{ role: 'user' | 'assistant'; content: string }>,
  ): ContextoConversacionAsistenteDto {
    const out: ContextoConversacionAsistenteDto = {};
    if (!Array.isArray(historialReciente)) return out;
    for (const m of historialReciente) {
      const cod = this.extraerCodigoIngreso(m.content);
      if (cod) out.ultimoIngresoCodigo = cod;
      const piso = this.extraerPisoNumero(m.content);
      if (piso) out.ultimoPisoNumero = piso;
      const dims = this.extraerDimensiones(m.content);
      if (dims.areaM2 || dims.anchoM) out.ultimasDimensiones = dims;
    }
    return out;
  }

  private clasificarConsulta(
    consulta: string,
    contextoPrevio: ContextoConversacionAsistenteDto,
    contextoEspacial?: ContextoEspacialAsistenteDto,
  ): { clase: ClaseConsultaAsistente; intencion: string; subTipo?: string } {
    const q = consulta.trim().toLowerCase();
    const codigoExplicit = this.extraerCodigoIngreso(consulta);
    const dims = this.extraerDimensiones(consulta);
    const piso = this.extraerPisoNumero(consulta);
    const zona = this.extraerZonaNombre(consulta, contextoEspacial);
    const tieneClienteExplicito =
      /(?:cliente|consignatario|empresa|ingresos?\s+de|mercanc[ií]a\s+de)\s+[a-záéíóúñ0-9]{3,}/i.test(
        consulta,
      );

    // ------------------------------------------------------------------
    // CLASE C: SEGUIMIENTO CONTEXTUAL / CONSULTA MIXTA
    // ------------------------------------------------------------------
    const esSeguimientoPiso =
      piso !== undefined &&
      (/^\s*[¿¡]?\s*(?:y\s+|y\s+en\b|en\s+el\s+piso|qu[eé]\s+tal\s+en)/i.test(q) ||
        q.length <= 28);
    if (esSeguimientoPiso && !codigoExplicit && !zona) {
      return { clase: 'seguimiento_contextual', intencion: 'seguimiento_piso' };
    }

    if (
      /\b(otra\s+zona|otras?\s+zonas?|qu[eé]\s+zonas?\s+tienen?\s+espacio|qu[eé]\s+otra\s+zona)\b/i.test(
        q,
      )
    ) {
      return { clase: 'seguimiento_contextual', intencion: 'otras_zonas_espacio' };
    }

    if (
      !codigoExplicit &&
      /\b(cu[aá]l\s+de\s+esas?|cu[aá]l\s+me\s+conviene|cu[aá]l\s+es\s+mejor|esa\s+opci[oó]n|esas?\s+alternativas?)\b/i.test(
        q,
      )
    ) {
      return { clase: 'seguimiento_contextual', intencion: 'recomendacion_espacio' };
    }

    const mencionaReferenciaIngreso =
      /\b(ese\s+ingreso|este\s+ingreso|el\s+mismo|ese\s+lote|dicho\s+ingreso|ya\s+tuvo\s+(?:una\s+)?salida|tiene\s+salida\s+parcial|tuvo\s+salida\s+parcial|su\s+saldo)\b/i.test(
        q,
      );
    if (!codigoExplicit && mencionaReferenciaIngreso) {
      return { clase: 'seguimiento_contextual', intencion: 'estado_salida_ingreso' };
    }

    const preguntaDocumento =
      /\b(expediente|documento(\s+correspondiente)?|pdf|adjunto|ficha(\s+m06)?|archivo\s+documental)\b/i.test(
        q,
      );
    if (preguntaDocumento && !codigoExplicit) {
      return { clase: 'seguimiento_contextual', intencion: 'documentos_m06_contextual' };
    }

    // ------------------------------------------------------------------
    // CLASE A: CONVERSACIÓN GENERAL (NUNCA DISPARA TABLA DE M² SIN PEDIRLO)
    // ------------------------------------------------------------------
    const sinParametrosOperativos =
      !codigoExplicit && !dims.areaM2 && !dims.anchoM && !dims.cantidadCeldas && !zona && !tieneClienteExplicito;

    if (
      sinParametrosOperativos &&
      /^(?:¡?\s*hola|buenos?\s*d[ií]as|buenas\s*(?:tardes|noches)|qu[eé]\s*tal|saludos)[!.,?\s]*$/i.test(
        q,
      )
    ) {
      return { clase: 'conversacion_general', intencion: 'saludo' };
    }

    if (
      sinParametrosOperativos &&
      /\b(muchas?\s+)?gracias\b|\bentendido\b|\bperfecto\b|\bexcelente\b/i.test(q) &&
      q.length < 45
    ) {
      return { clase: 'conversacion_general', intencion: 'agradecimiento' };
    }

    if (
      sinParametrosOperativos &&
      /\b(qu[eé]\s+(?:otra\s+)?informaci[oó]n|qu[eé]\s+m[aá]s\s+(?:puedes|sabes|haces)|qu[eé]\s+puedes\s+hacer|en\s+qu[eé]\s+me\s+puedes\s+ayudar|para\s+qu[eé]\s+sirves|tus\s+capacidades|funciones\s+tienes)\b/i.test(
        q,
      )
    ) {
      const esAdicional = /\botr[ao]|m[aá]s\b/i.test(q);
      return {
        clase: 'conversacion_general',
        intencion: esAdicional ? 'capacidades_adicionales' : 'capacidades',
      };
    }

    if (
      sinParametrosOperativos &&
      /\b(expl[ií]came|c[oó]mo\s+funciona)\b.*\b(b[uú]squeda|buscas|funciona|asistente)\b/i.test(q)
    ) {
      return { clase: 'conversacion_general', intencion: 'explicacion_busqueda' };
    }

    if (
      sinParametrosOperativos &&
      /\b(ay[uú]dame\s+a\s+(?:encontrar|buscar|localizar|ubicar)|c[oó]mo\s+(?:puedo\s+)?(?:encontrar|buscar|localizar|ubicar)|quiero\s+buscar\s+(?:una?\s+)?mercanc[ií]a)\b/i.test(
        q,
      )
    ) {
      return { clase: 'conversacion_general', intencion: 'ayuda_busqueda' };
    }

    // ------------------------------------------------------------------
    // CLASE B: CONSULTA OPERATIVA ESTRUCTURADA
    // ------------------------------------------------------------------
    if (
      Boolean(dims.anchoM || dims.areaM2 || dims.cantidadCeldas) ||
      /\b(espacio\s+continuo|caben?|caber|rect[aá]ngulo|hueco)\b/i.test(q)
    ) {
      return { clase: 'consulta_operativa', intencion: 'busqueda_espacio' };
    }

    if (codigoExplicit && !preguntaDocumento) {
      return { clase: 'consulta_operativa', intencion: 'ubicacion_ingreso' };
    }

    if (codigoExplicit && preguntaDocumento) {
      return { clase: 'consulta_operativa', intencion: 'documentos_m06' };
    }

    if (tieneClienteExplicito) {
      return { clase: 'consulta_operativa', intencion: 'ingresos_cliente' };
    }

    if (zona) {
      return { clase: 'consulta_operativa', intencion: 'capacidad_zona' };
    }

    if (
      piso !== undefined ||
      /\b(capacidad|espacio\s+(?:queda\s+)?libre|cu[aá]nto\s+espacio|ocupaci[oó]n|disponibilidad|m[eé]tricas|m2|m²|metros?\s+libres?|cuadrantes?\s+libres?)\b/i.test(
        q,
      )
    ) {
      return {
        clase: 'consulta_operativa',
        intencion: piso !== undefined ? 'capacidad_piso' : 'capacidad_almacen',
      };
    }

    if (/\b(d[oó]nde\s+est[aá]|saldo|bultos|unidades|historial|ingreso|lote)\b/i.test(q)) {
      return { clase: 'consulta_operativa', intencion: 'busqueda_general' };
    }

    // Si es una frase conversacional abierta sin palabras clave operativas (y no pidió capacidad),
    // tratarla como Clase A conversacional antes que volcar una tabla de m² inesperada.
    if (q.length < 180 && (contextoPrevio.ultimaIntencion === 'conversacion_general' || !/\d/.test(q))) {
      return { clase: 'conversacion_general', intencion: 'conversacion_abierta' };
    }

    return { clase: 'consulta_operativa', intencion: 'busqueda_general' };
  }

  private resolverAlmacenObjetivo(
    contextoPrevio: ContextoConversacionAsistenteDto,
    contextoEspacial?: ContextoEspacialAsistenteDto,
  ): string | undefined {
    return (
      contextoEspacial?.almacenId ||
      contextoEspacial?.almacenCodigo ||
      contextoPrevio.ultimoAlmacenId ||
      contextoPrevio.ultimoAlmacenCodigo ||
      undefined
    );
  }

  private responderConversacionGeneralLocal(intencion: string, consulta: string): string {
    switch (intencion) {
      case 'saludo':
        return (
          '¡Hola! Soy el **Asistente Logístico «Los Andes»**.\n\n' +
          'Puedo ayudarte a **ubicar mercancías** en el plano M03, verificar **saldos y salidas parciales o totales**, revisar **expedientes y PDFs de M06** y consultar el **espacio disponible por piso o zona**. ¿Qué deseas consultar?'
        );
      case 'agradecimiento':
        return 'Con gusto. Si necesitas ubicar otro ingreso, revisar disponibilidad de estiba o abrir algún expediente en M06, indícamelo.';
      case 'capacidades_adicionales':
        return (
          'Además de la ocupación de los almacenes, puedo brindarte:\n' +
          '- **Localización de ingresos:** piso, zona, saldo disponible y cuadrantes exactos en el plano M03.\n' +
          '- **Salidas y trazabilidad:** confirmar si un ingreso tuvo salidas parciales o retiro completo e historial de movimientos.\n' +
          '- **Control documental M06:** estado de expedientes físicos y acceso directo a sus documentos PDF.\n' +
          '- **Espacios continuos libres:** validar si cabe una carga según sus dimensiones (por ejemplo, `3 × 4 m`).\n\n' +
          '¿Quieres buscar una mercancía o revisar la disponibilidad de algún piso o zona?'
        );
      case 'capacidades':
        return (
          'Puedo ayudarte en **solo lectura** con consultas operativas reales de M03 y M06:\n' +
          '- Encontrar en qué almacén, piso, zona y cuadrantes está un ingreso o las cargas de un cliente.\n' +
          '- Consultar saldos disponibles, bloqueos y salidas parciales o completas.\n' +
          '- Abrir expedientes documentales de M06 y sus PDFs adjuntos.\n' +
          '- Revisar capacidad ocupada/libre y buscar espacios continuos por dimensiones (`m × m`).\n\n' +
          '¿Por dónde empezamos?'
        );
      case 'ayuda_busqueda':
        return (
          'Con gusto te ayudo a encontrar la mercancía. Indícame cualquiera de estos datos:\n' +
          '- El **número de ingreso o declaración** (por ejemplo: `TEST-PW-...` o `000748/25-26`).\n' +
          '- El **nombre del cliente / consignatario**.\n' +
          '- O el **nombre del producto**.\n\n' +
          'Con eso localizaré sus cuadrantes reales, su saldo y su expediente en M06.'
        );
      case 'explicacion_busqueda':
        return (
          'Mi búsqueda consulta en tiempo real las herramientas oficiales del sistema sobre PostgreSQL:\n' +
          '- **Inventario M03:** cruzo código de ingreso, cliente o producto con asientos contables y cuadrantes físicos activos de `0,50 × 0,50 m`.\n' +
          '- **Inteligencia espacial:** evalúo la geometría CAD y la malla operativa `0,25 m²` de cada piso y zona habilitada para estiba.\n' +
          '- **Archivo M06:** enlazo el expediente documental y los PDFs respetando siempre los permisos de tu usuario.'
        );
      default:
        return (
          `Puedo orientarte sobre inventario físico en **M03**, disponibilidad de espacio y expedientes en **M06** (solo lectura). Respecto a tu consulta («${consulta.slice(0, 80)}»), puedes indicarme un **código de ingreso**, un **cliente**, un **piso/zona** o las **dimensiones** requeridas.`
        );
    }
  }

  private async ejecutarCapacidadAlmacenConcisa(
    contexto: ContextoUsuario,
    almacenRef: string | undefined,
    ctxActual: ContextoConversacionAsistenteDto,
  ): Promise<ResultadoEjecucionHerramientas> {
    const capAlm = await this.herramientas.obtenerCapacidadAlmacen(contexto, {
      almacenCodigoOId: almacenRef,
    });
    if (!capAlm.almacen) {
      return {
        textoBase: 'No se encontró un almacén activo en tu organización para consultar capacidad.',
        herramientasUsadas: ['obtenerCapacidadAlmacen'],
        fuentesOperativas: ['PostgreSQL 17 · Almacenes M03'],
        datosVerificados: { capacidadAlmacen: capAlm },
        acciones: [],
        contextoActualizado: { ...ctxActual, ultimaIntencion: 'capacidad_almacen' },
        permitirEnriquecimientoIa: true,
      };
    }

    const r = capAlm.almacen.resumenAlmacen;
    const c = capAlm.almacen.contextoCalculo;
    const bloqueContinuoTxt = r.mayorEspacioRectangularContinuo
      ? ` Su mayor bloque continuo libre mide **${r.mayorEspacioRectangularContinuo.anchoM.toFixed(2)} × ${r.mayorEspacioRectangularContinuo.largoM.toFixed(2)} m** (**${r.mayorEspacioRectangularContinuo.superficieM2.toFixed(2)} m²**).`
      : '';

    const textoBase =
      `En **${c.almacenNombre}** (${r.cantidadPisos} piso${r.cantidadPisos === 1 ? '' : 's'}) quedan **${r.superficieLibreM2.toFixed(2)} m² libres** para estiba (${r.cuadrantesDisponibles} cuadrantes de 0,25 m² · **${r.porcentajeDisponibilidad.toFixed(1)}% disponible**).\n\n` +
      `Actualmente hay **${r.superficieOcupadaM2.toFixed(2)} m² ocupados** (${r.porcentajeOcupacion.toFixed(1)}%) de **${r.superficieHabilitadaEstibaM2.toFixed(2)} m²** operativos habilitados.${bloqueContinuoTxt}`;

    return {
      textoBase,
      herramientasUsadas: ['obtenerCapacidadAlmacen'],
      fuentesOperativas: ['PostgreSQL 17 · Inventario M03', 'Motor Espacial CAD 0,25 m²'],
      datosVerificados: {
        capacidadAlmacen: {
          almacenNombre: c.almacenNombre,
          almacenCodigo: c.almacenCodigo,
          resumen: {
            cantidadPisos: r.cantidadPisos,
            superficieLibreM2: r.superficieLibreM2,
            cuadrantesDisponibles: r.cuadrantesDisponibles,
            porcentajeDisponibilidad: r.porcentajeDisponibilidad,
            superficieOcupadaM2: r.superficieOcupadaM2,
            cuadrantesOcupados: r.cuadrantesOcupados,
            porcentajeOcupacion: r.porcentajeOcupacion,
            superficieHabilitadaEstibaM2: r.superficieHabilitadaEstibaM2,
            superficieGeometricaTotalM2: r.superficieGeometricaTotalM2,
            mayorBloqueContinuo: r.mayorEspacioRectangularContinuo || null,
          },
          pisos: capAlm.almacen.pisos.map((p) => ({
            pisoNumero: p.pisoNumero,
            nombre: p.nombre,
            superficieLibreM2: p.superficieLibreM2,
            cuadrantesDisponibles: p.cuadrantesDisponibles,
            superficieOcupadaM2: p.superficieOcupadaM2,
            zonasConEspacio: p.zonas
              .filter((z) => z.tipo === 'estiba' && z.cuadrantesDisponibles > 0)
              .map((z) => ({ nombre: z.nombre, libreM2: z.superficieLibreM2, celdasLibres: z.cuadrantesDisponibles })),
          })),
        },
        resumenCapacidadExpandible: {
          titulo: `Detalle CAD vs Retícula 0,25 m² — ${c.almacenNombre}`,
          items: [
            { etiqueta: 'Dimensiones CAD', valor: `${r.anchoMetros.toFixed(2)} × ${r.largoMetros.toFixed(2)} m (${r.superficieGeometricaTotalM2.toFixed(2)} m²)` },
            { etiqueta: 'Estiba operativa', valor: `${r.superficieHabilitadaEstibaM2.toFixed(2)} m² (${r.cuadrantesHabilitadosEstiba} celdas)` },
            { etiqueta: 'Ocupado físico', valor: `${r.superficieOcupadaM2.toFixed(2)} m² (${r.cuadrantesOcupados} celdas · ${r.porcentajeOcupacion.toFixed(1)}%)` },
            { etiqueta: 'Disponible estiba', valor: `${r.superficieLibreM2.toFixed(2)} m² (${r.cuadrantesDisponibles} celdas)` },
          ],
        },
      },
      acciones: [
        {
          tipo: 'ver_mapa_m03',
          etiqueta: `Abrir ${c.almacenCodigo} en M03`,
          almacenId: c.almacenId,
        },
      ],
      contextoActualizado: {
        ...ctxActual,
        ultimoAlmacenId: c.almacenId,
        ultimoAlmacenCodigo: c.almacenCodigo,
        ultimoAlmacenNombre: c.almacenNombre,
        ultimaIntencion: 'capacidad_almacen',
      },
      permitirEnriquecimientoIa: true,
    };
  }

  private async ejecutarCapacidadPiso(
    contexto: ContextoUsuario,
    almacenRef: string | undefined,
    pisoNumero: number,
    ctxActual: ContextoConversacionAsistenteDto,
  ): Promise<ResultadoEjecucionHerramientas> {
    const capPiso = await this.herramientas.obtenerCapacidadPiso(contexto, {
      almacenCodigoOId: almacenRef,
      numeroPiso: pisoNumero,
    });

    if (!capPiso.piso) {
      const disponiblesTxt = capPiso.pisosDisponibles
        .map((p) => `Piso ${p.pisoNumero} (${p.nombre})`)
        .join(', ');
      return {
        textoBase: capPiso.almacenNombre
          ? `**${capPiso.almacenNombre}** no tiene un **Piso ${pisoNumero}** configurado. Los niveles disponibles actualmente son: ${disponiblesTxt || 'ninguno'}.`
          : `No se encontró un nivel configurado para el Piso ${pisoNumero}.`,
        herramientasUsadas: ['obtenerCapacidadPiso'],
        fuentesOperativas: ['PostgreSQL 17 · Niveles M03'],
        datosVerificados: { capacidadPiso: capPiso },
        acciones: [],
        contextoActualizado: {
          ...ctxActual,
          ultimoAlmacenId: capPiso.almacenId || ctxActual.ultimoAlmacenId,
          ultimoAlmacenCodigo: capPiso.almacenCodigo || ctxActual.ultimoAlmacenCodigo,
          ultimoAlmacenNombre: capPiso.almacenNombre || ctxActual.ultimoAlmacenNombre,
        },
        permitirEnriquecimientoIa: true,
      };
    }

    const p = capPiso.piso;
    const zonasEstibaLibres = p.zonas
      .filter((z) => z.tipo === 'estiba' && z.cuadrantesDisponibles > 0)
      .sort((a, b) => b.superficieLibreM2 - a.superficieLibreM2);

    const resumenZonas =
      zonasEstibaLibres.length > 0
        ? `\n\nZonas con disponibilidad en este piso: ${zonasEstibaLibres
            .slice(0, 4)
            .map((z) => `**${z.nombre}** (${z.superficieLibreM2.toFixed(2)} m²)`)
            .join(', ')}.`
        : '';

    const textoBase =
      `En **${capPiso.almacenNombre} — ${p.nombre} (Piso ${p.pisoNumero})** hay **${p.superficieLibreM2.toFixed(2)} m² libres** para estiba (${p.cuadrantesDisponibles} cuadrantes · **${p.porcentajeDisponibilidad.toFixed(1)}% disponible**), frente a **${p.superficieOcupadaM2.toFixed(2)} m² ocupados** (${p.porcentajeOcupacion.toFixed(1)}%).` +
      (p.mayorEspacioRectangularContinuo
        ? ` Mayor bloque continuo libre: **${p.mayorEspacioRectangularContinuo.anchoM.toFixed(2)} × ${p.mayorEspacioRectangularContinuo.largoM.toFixed(2)} m** (**${p.mayorEspacioRectangularContinuo.superficieM2.toFixed(2)} m²**).`
        : '') +
      resumenZonas;

    return {
      textoBase,
      herramientasUsadas: ['obtenerCapacidadPiso'],
      fuentesOperativas: ['PostgreSQL 17 · Inventario M03', 'Motor Espacial CAD 0,25 m²'],
      datosVerificados: {
        capacidadPiso: {
          almacenNombre: capPiso.almacenNombre,
          pisoNumero: p.pisoNumero,
          pisoNombre: p.nombre,
          superficieLibreM2: p.superficieLibreM2,
          cuadrantesDisponibles: p.cuadrantesDisponibles,
          superficieOcupadaM2: p.superficieOcupadaM2,
          porcentajeDisponibilidad: p.porcentajeDisponibilidad,
          zonasEstiba: zonasEstibaLibres.map((z) => ({
            nombre: z.nombre,
            libreM2: z.superficieLibreM2,
            celdasLibres: z.cuadrantesDisponibles,
          })),
        },
        resumenCapacidadExpandible: {
          titulo: `Detalle Piso ${p.pisoNumero} (${p.nombre})`,
          items: [
            { etiqueta: 'Estiba geométrica CAD', valor: `${p.superficieHabilitadaEstibaGeometricaM2.toFixed(2)} m²` },
            { etiqueta: 'Estiba operativa (0,25 m²)', valor: `${p.superficieHabilitadaEstibaM2.toFixed(2)} m² (${p.cuadrantesHabilitadosEstiba} celdas)` },
            { etiqueta: 'Ocupado físico', valor: `${p.superficieOcupadaM2.toFixed(2)} m² (${p.cuadrantesOcupados} celdas)` },
            { etiqueta: 'Disponible estiba', valor: `${p.superficieLibreM2.toFixed(2)} m² (${p.cuadrantesDisponibles} celdas)` },
          ],
        },
      },
      acciones: [
        {
          tipo: 'ver_mapa_m03',
          etiqueta: `Ver Piso ${p.pisoNumero} en M03`,
          almacenId: capPiso.almacenId,
          nivelEdificioId: p.nivelEdificioId,
          pisoNumero: p.pisoNumero,
        },
      ],
      contextoActualizado: {
        ...ctxActual,
        ultimoAlmacenId: capPiso.almacenId,
        ultimoAlmacenCodigo: capPiso.almacenCodigo,
        ultimoAlmacenNombre: capPiso.almacenNombre,
        ultimoPisoNumero: p.pisoNumero,
        ultimaZonaId: zonasEstibaLibres[0]?.id || ctxActual.ultimaZonaId,
        ultimaZonaNombre: zonasEstibaLibres[0]?.nombre || ctxActual.ultimaZonaNombre,
        ultimaIntencion: 'capacidad_piso',
      },
      permitirEnriquecimientoIa: true,
    };
  }

  private async ejecutarIngresoEspecifico(
    contexto: ContextoUsuario,
    codigoIngreso: string,
    consulta: string,
    preguntarHistorial: boolean,
    preguntarDocumentos: boolean,
    ctxActual: ContextoConversacionAsistenteDto,
  ): Promise<ResultadoEjecucionHerramientas> {
    const herramientasUsadas = ['obtenerUbicacionIngreso', 'obtenerSaldoIngreso'];
    const [ub, saldoInfo] = await Promise.all([
      this.herramientas.obtenerUbicacionIngreso(contexto, { codigoOId: codigoIngreso }),
      this.herramientas.obtenerSaldoIngreso(contexto, { codigoOId: codigoIngreso }),
    ]);

    if (!ub || !saldoInfo) {
      herramientasUsadas.push('buscarIngresos');
      const sugeridos = await this.herramientas.buscarIngresos(contexto, { termino: codigoIngreso });
      const textoNoEncontrado =
        sugeridos.length > 0
          ? `No encontré coincidencia exacta para **«${codigoIngreso}»**, pero existen ${sugeridos.length} registro(s) similares:\n` +
            sugeridos
              .slice(0, 4)
              .map((h: any) => `- **${h.numeroIngreso}** (${h.clienteNombre}): ${h.saldoDisponible} ${h.unidad} [${h.estadoLogistico}]`)
              .join('\n')
          : `No encontré ningún ingreso registrado con el código **«${codigoIngreso}»** en la organización activa. Verifica el código completo (por ejemplo \`TEST-PW-...\` o número de declaración) o dime el nombre del cliente para buscarlo.`;

      return {
        textoBase: textoNoEncontrado,
        herramientasUsadas,
        fuentesOperativas: ['PostgreSQL 17 · Movimientos M03'],
        datosVerificados: { ingresoBuscado: codigoIngreso, encontrado: false, similares: sugeridos },
        acciones: [],
        contextoActualizado: {
          ...ctxActual,
          ultimaIntencion: 'ubicacion_ingreso',
        },
        permitirEnriquecimientoIa: true,
      };
    }

    const bloques: string[] = [];
    const acciones: AccionAsistenteLogistico[] = [];
    const datosVerificados: Record<string, any> = {
      ubicacionIngreso: ub,
      saldoIngreso: saldoInfo,
    };

    if (ub.tieneUbicacionActiva) {
      bloques.push(
        `**Ingreso ${ub.numeroIngreso}** (${ub.clienteNombre} — ${ub.producto}):\n` +
          `- **Estado:** Activo en depósito (**${saldoInfo.estadoSaldo}**)\n` +
          `- **Saldo disponible:** **${saldoInfo.saldoDisponible} ${ub.unidad}** de ${ub.cantidadOriginal} originales\n` +
          `- **Ubicación activa:** ${ub.almacenNombre} · **Piso ${ub.pisoNumero}**` +
          (ub.zonaNombre ? ` · Zona **${ub.zonaNombre}**` : '') +
          `\n- **Cuadrantes ocupados (${ub.cantidadCuadrantesActivos} celdas · ${ub.superficieOcupadaActivaM2.toFixed(2)} m²):** ${ub.cuadrantesActivos.slice(0, 12).join(', ')}${ub.cuadrantesActivos.length > 12 ? ` (+${ub.cuadrantesActivos.length - 12} más)` : ''}`,
      );
      acciones.push({
        tipo: 'ver_mapa_m03',
        etiqueta: `Ubicar en plano (${ub.numeroIngreso})`,
        almacenId: ub.almacenId,
        nivelEdificioId: ub.nivelEdificioId,
        pisoNumero: ub.pisoNumero,
        zonaId: ub.zonaId || undefined,
        movimientoId: ub.movimientoId,
      });
    } else {
      bloques.push(
        `**Ingreso ${ub.numeroIngreso}** (${ub.clienteNombre} — ${ub.producto}):\n` +
          `- **Estado:** **${saldoInfo.estadoSaldo}** (saldo actual: **0 ${ub.unidad}** de ${ub.cantidadOriginal} originales).\n` +
          `- **Ubicación activa:** Ninguna (celdas liberadas tras retiro completo).\n` +
          `- **Referencia histórica:** Estuvo en ${ub.almacenNombre || 'Depósito'}, Piso ${ub.pisoNumero || 1}` +
          (ub.cantidadCuadrantesHistoricos > 0
            ? ` (${ub.cantidadCuadrantesHistoricos} celdas históricas liberadas: ${ub.cuadrantesHistoricosLiberados.slice(0, 8).join(', ')})`
            : '.'),
      );
    }

    const fuentesOperativas = ['PostgreSQL 17 · Inventario M03'];

    if (preguntarHistorial || saldoInfo.cantidadRetirada > 0 || /\bsalida|retir|parcial|tuvo|movimiento/i.test(consulta)) {
      herramientasUsadas.push('obtenerHistorialIngreso');
      const hist = await this.herramientas.obtenerHistorialIngreso(contexto, { codigoOId: ub.numeroIngreso });
      datosVerificados.historialIngreso = hist;
      if (hist?.eventosCronologicos?.length) {
        const salidas = hist.eventosCronologicos.filter((e: any) => e.tipo === 'salida');
        if (/\bsalida|retir|parcial|tuvo/i.test(consulta)) {
          if (saldoInfo.saldoDisponible <= 0) {
            bloques.push(
              `**Confirmación de salidas:** Este ingreso tuvo **salida completa** (${salidas.length} retiro(s), **${saldoInfo.cantidadRetirada} ${ub.unidad}** retirados). Saldo actual: **0 ${ub.unidad}**.`,
            );
          } else if (saldoInfo.cantidadRetirada > 0) {
            bloques.push(
              `**Confirmación de salida parcial:** Sí, registra **${salidas.length} salida(s) parcial(es)** por un total de **${saldoInfo.cantidadRetirada} ${ub.unidad}**. Aún permanecen **${saldoInfo.saldoDisponible} ${ub.unidad}** en depósito.`,
            );
          } else {
            bloques.push(
              `**Confirmación de salidas:** No, este ingreso aún **no registra salidas** parciales ni totales; conserva íntegros sus **${saldoInfo.saldoDisponible} ${ub.unidad}**.`,
            );
          }
        } else {
          const listaHist = hist.eventosCronologicos
            .slice(-4)
            .map(
              (e: any) =>
                `  • ${String(e.tipo).toUpperCase()} (${e.cantidadMovida} unid.) — ${new Date(e.fechaOperacion || e.fechaCreacion).toLocaleDateString('es-PE')}`,
            )
            .join('\n');
          bloques.push(`**Movimientos recientes:**\n${listaHist}`);
        }
      }
    }

    let expedienteEncontradoId = ub.expedienteId || undefined;
    if ((preguntarDocumentos || ub.expedienteId) && this.herramientas.tienePermisoModulo(contexto, 'M06')) {
      herramientasUsadas.push('consultarDocumentosIngreso');
      const docs = await this.herramientas.consultarDocumentosIngreso(contexto, {
        numeroDocumentoOIngreso: ub.expedienteId || ub.numeroIngreso,
      });
      datosVerificados.documentosM06 = docs;
      if (docs.encontrado) {
        fuentesOperativas.push('PostgreSQL 17 · Archivo Documental M06');
        expedienteEncontradoId = docs.expediente.expedienteId;
        acciones.push({
          tipo: 'abrir_expediente_m06',
          etiqueta: 'Ver expediente en M06',
          expedienteId: docs.expediente.expedienteId,
          busqueda: docs.expediente.numeroDocumento,
        });
        if (docs.adjuntos.length > 0) {
          const pdf0 = docs.adjuntos[0];
          acciones.push({
            tipo: 'abrir_pdf_m06',
            etiqueta: `Ver PDF (${pdf0.nombreArchivo})`,
            documentoId: pdf0.documentoId,
            nombreArchivo: pdf0.nombreArchivo,
            versionArchivo: pdf0.versionArchivo,
            tamanoBytes: Number(pdf0.tamanoBytes || 0),
          });
        }
        if (preguntarDocumentos) {
          bloques.push(
            `**Expediente M06 (${docs.expediente.numeroDocumento}):** Estado *${docs.expediente.estadoDocumental}* · Ubicación física: ${docs.expediente.ubicacionFisicaArchivo || 'Pendiente'} · PDFs adjuntos: **${docs.adjuntos.length}**.`,
          );
        }
      }
    }

    return {
      textoBase: bloques.join('\n\n'),
      herramientasUsadas,
      fuentesOperativas,
      datosVerificados,
      acciones,
      contextoActualizado: {
        ...ctxActual,
        ultimoAlmacenId: ub.almacenId || ctxActual.ultimoAlmacenId,
        ultimoAlmacenCodigo: ub.almacenCodigo || ctxActual.ultimoAlmacenCodigo,
        ultimoAlmacenNombre: ub.almacenNombre || ctxActual.ultimoAlmacenNombre,
        ultimoPisoNumero: ub.pisoNumero || ctxActual.ultimoPisoNumero,
        ultimaZonaId: ub.zonaId || ctxActual.ultimaZonaId,
        ultimaZonaNombre: ub.zonaNombre || ctxActual.ultimaZonaNombre,
        ultimoIngresoCodigo: ub.numeroIngreso,
        ultimoMovimientoId: ub.movimientoId,
        ultimoExpedienteId: expedienteEncontradoId,
        ultimoClienteNombre: ub.clienteNombre,
        ultimaIntencion: 'ubicacion_ingreso',
      },
      permitirEnriquecimientoIa: true,
    };
  }

  private async ejecutarSeguimientoContextual(
    contexto: ContextoUsuario,
    intencion: string,
    consulta: string,
    ctxPrev: ContextoConversacionAsistenteDto,
    contextoEspacial?: ContextoEspacialAsistenteDto,
  ): Promise<ResultadoEjecucionHerramientas> {
    const almacenRef = this.resolverAlmacenObjetivo(ctxPrev, contextoEspacial);
    const pisoSolicitado = this.extraerPisoNumero(consulta);

    // 1. "¿Y en el piso 2?"
    if (intencion === 'seguimiento_piso') {
      const targetPiso = pisoSolicitado ?? ctxPrev.ultimoPisoNumero ?? 2;
      if (ctxPrev.ultimaIntencion === 'busqueda_espacio' && ctxPrev.ultimasDimensiones) {
        const resEsp = await this.herramientas.buscarEspaciosDisponibles(contexto, {
          almacenCodigoOId: almacenRef,
          pisoIdONumero: String(targetPiso),
          anchoMinimoM: ctxPrev.ultimasDimensiones.anchoM,
          largoMinimoM: ctxPrev.ultimasDimensiones.largoM,
          superficieMinimaM2: ctxPrev.ultimasDimensiones.areaM2,
          cantidadCeldas: ctxPrev.ultimasDimensiones.cantidadCeldas,
          permitirRotacion: true,
        });
        const top = resEsp?.alternativas?.[0];
        const textoBase = resEsp
          ? resEsp.cumpleCriterios && top
            ? `En el **Piso ${targetPiso}** de **${resEsp.almacenNombre}** también hay espacio continuo disponible. Mejor opción: **${top.zonaNombre}** (${top.anchoM.toFixed(2)} × ${top.largoM.toFixed(2)} m · **${top.superficieM2.toFixed(2)} m²**).`
            : `En el **Piso ${targetPiso}** de **${resEsp.almacenNombre}** no hay un bloque continuo con esas dimensiones (mayor bloque encontrado: **${resEsp.mayorBloqueContinuoEncontradoM2.toFixed(2)} m²**).`
          : `No se pudo evaluar el Piso ${targetPiso}.`;
        return {
          textoBase,
          herramientasUsadas: ['buscarEspaciosDisponibles'],
          fuentesOperativas: ['PostgreSQL 17 · Inventario M03', 'Motor Espacial CAD 0,25 m²'],
          datosVerificados: { espaciosDisponibles: resEsp, pisoEvaluado: targetPiso },
          acciones: top && resEsp
            ? [{
                tipo: 'enfocar_zona_m03',
                etiqueta: `Enfocar ${top.zonaNombre} (Piso ${top.pisoNumero})`,
                almacenId: resEsp.almacenId,
                nivelEdificioId: top.nivelEdificioId,
                pisoNumero: top.pisoNumero,
                zonaId: top.zonaId,
              }]
            : [],
          contextoActualizado: {
            ...ctxPrev,
            ultimoAlmacenId: resEsp?.almacenId || ctxPrev.ultimoAlmacenId,
            ultimoAlmacenNombre: resEsp?.almacenNombre || ctxPrev.ultimoAlmacenNombre,
            ultimoPisoNumero: targetPiso,
            ultimaZonaId: top?.zonaId || ctxPrev.ultimaZonaId,
            ultimaZonaNombre: top?.zonaNombre || ctxPrev.ultimaZonaNombre,
            ultimaIntencion: 'busqueda_espacio',
          },
          permitirEnriquecimientoIa: true,
        };
      }
      return this.ejecutarCapacidadPiso(contexto, almacenRef, targetPiso, ctxPrev);
    }

    // 2. "¿Qué otra zona tiene espacio?" o "¿Cuál de esas opciones me conviene?"
    if (intencion === 'otras_zonas_espacio' || intencion === 'recomendacion_espacio') {
      const capAlm = await this.herramientas.obtenerCapacidadAlmacen(contexto, {
        almacenCodigoOId: almacenRef,
      });
      if (!capAlm.almacen) {
        return {
          textoBase: 'No hay un almacén activo en contexto para comparar zonas.',
          herramientasUsadas: ['obtenerCapacidadAlmacen'],
          fuentesOperativas: ['PostgreSQL 17 · Almacenes M03'],
          datosVerificados: {},
          acciones: [],
          contextoActualizado: ctxPrev,
          permitirEnriquecimientoIa: true,
        };
      }

      const pisoFocus = pisoSolicitado || ctxPrev.ultimoPisoNumero;
      let candidatas = capAlm.almacen.pisos
        .filter((p) => !pisoFocus || p.pisoNumero === pisoFocus)
        .flatMap((p) =>
          p.zonas
            .filter((z) => z.tipo === 'estiba' && z.cuadrantesDisponibles > 0)
            .map((z) => ({ ...z, pisoNumero: p.pisoNumero, nivelEdificioId: p.nivelEdificioId })),
        );

      if (candidatas.length === 0) {
        candidatas = capAlm.almacen.pisos.flatMap((p) =>
          p.zonas
            .filter((z) => z.tipo === 'estiba' && z.cuadrantesDisponibles > 0)
            .map((z) => ({ ...z, pisoNumero: p.pisoNumero, nivelEdificioId: p.nivelEdificioId })),
        );
      }

      const excluyendoPrevia = candidatas.filter((z) => z.id !== ctxPrev.ultimaZonaId);
      const listaOrdenada = (excluyendoPrevia.length > 0 ? excluyendoPrevia : candidatas).sort(
        (a, b) => b.superficieLibreM2 - a.superficieLibreM2,
      );

      if (listaOrdenada.length === 0) {
        return {
          textoBase: `No hay otras zonas de estiba con cuadrantes disponibles en **${capAlm.almacen.contextoCalculo.almacenNombre}**.`,
          herramientasUsadas: ['obtenerCapacidadAlmacen'],
          fuentesOperativas: ['PostgreSQL 17 · Inventario M03', 'Motor Espacial CAD 0,25 m²'],
          datosVerificados: { almacenNombre: capAlm.almacen.contextoCalculo.almacenNombre, zonasDisponibles: [] },
          acciones: [],
          contextoActualizado: ctxPrev,
          permitirEnriquecimientoIa: true,
        };
      }

      const top = listaOrdenada[0];
      const topList = listaOrdenada.slice(0, 4);
      const textoBase =
        intencion === 'recomendacion_espacio'
          ? `La opción más conveniente en **${capAlm.almacen.contextoCalculo.almacenNombre}** es **${top.nombre}** (Piso ${top.pisoNumero}), porque ofrece **${top.superficieLibreM2.toFixed(2)} m² libres** (${top.cuadrantesDisponibles} cuadrantes) y ${
              top.mayorEspacioRectangularContinuo
                ? `un bloque continuo de **${top.mayorEspacioRectangularContinuo.anchoM.toFixed(2)} × ${top.mayorEspacioRectangularContinuo.largoM.toFixed(2)} m**`
                : 'disponibilidad inmediata para estiba'
            }.`
          : `En **${capAlm.almacen.contextoCalculo.almacenNombre}**${pisoFocus ? ` (Piso ${pisoFocus})` : ''}, estas zonas de estiba tienen espacio disponible:\n` +
            topList
              .map(
                (z) =>
                  `- **${z.nombre}** (Piso ${z.pisoNumero}): **${z.superficieLibreM2.toFixed(2)} m² libres** (${z.cuadrantesDisponibles} celdas)${
                    z.mayorEspacioRectangularContinuo
                      ? ` · bloque máximo ${z.mayorEspacioRectangularContinuo.anchoM.toFixed(2)} × ${z.mayorEspacioRectangularContinuo.largoM.toFixed(2)} m`
                      : ''
                  }`,
              )
              .join('\n');

      return {
        textoBase,
        herramientasUsadas: ['obtenerCapacidadAlmacen'],
        fuentesOperativas: ['PostgreSQL 17 · Inventario M03', 'Motor Espacial CAD 0,25 m²'],
        datosVerificados: {
          almacenNombre: capAlm.almacen.contextoCalculo.almacenNombre,
          zonasDisponibles: topList.map((z) => ({
            nombre: z.nombre,
            pisoNumero: z.pisoNumero,
            superficieLibreM2: z.superficieLibreM2,
            cuadrantesDisponibles: z.cuadrantesDisponibles,
            mayorBloqueContinuo: z.mayorEspacioRectangularContinuo || null,
          })),
        },
        acciones: topList.slice(0, 2).map((z) => ({
          tipo: 'enfocar_zona_m03' as const,
          etiqueta: `Enfocar ${z.nombre} (P${z.pisoNumero})`,
          almacenId: capAlm.almacen!.contextoCalculo.almacenId,
          nivelEdificioId: z.nivelEdificioId,
          pisoNumero: z.pisoNumero,
          zonaId: z.id,
        })),
        contextoActualizado: {
          ...ctxPrev,
          ultimoAlmacenId: capAlm.almacen.contextoCalculo.almacenId,
          ultimoAlmacenCodigo: capAlm.almacen.contextoCalculo.almacenCodigo,
          ultimoAlmacenNombre: capAlm.almacen.contextoCalculo.almacenNombre,
          ultimoPisoNumero: top.pisoNumero,
          ultimaZonaId: top.id,
          ultimaZonaNombre: top.nombre,
          ultimaIntencion: 'otras_zonas_espacio',
        },
        permitirEnriquecimientoIa: true,
      };
    }

    // 3. "¿Y ese ingreso tiene salida parcial?"
    if (intencion === 'estado_salida_ingreso') {
      const codigo =
        ctxPrev.ultimoIngresoCodigo || contextoEspacial?.numeroIngreso || null;
      if (!codigo) {
        return {
          textoBase:
            'Aún no tengo un ingreso seleccionado en esta conversación. Dime el **código de ingreso** (por ejemplo \`TEST-PW-...\`) para verificar su saldo y si tuvo salidas parciales.',
          herramientasUsadas: [],
          fuentesOperativas: [],
          datosVerificados: { requiereAclaracion: true, entidadFaltante: 'numeroIngreso' },
          acciones: [],
          contextoActualizado: ctxPrev,
          permitirEnriquecimientoIa: true,
        };
      }
      return this.ejecutarIngresoEspecifico(contexto, codigo, consulta, true, false, ctxPrev);
    }

    // 4. "Muéstrame el expediente" / "Muéstrame el documento correspondiente"
    if (intencion === 'documentos_m06_contextual') {
      const refDoc =
        ctxPrev.ultimoExpedienteId ||
        ctxPrev.ultimoIngresoCodigo ||
        contextoEspacial?.numeroIngreso ||
        null;
      if (!refDoc) {
        return {
          textoBase:
            'Indícame el **número de ingreso o declaración** cuyo expediente o PDF de M06 deseas consultar.',
          herramientasUsadas: [],
          fuentesOperativas: [],
          datosVerificados: { requiereAclaracion: true, entidadFaltante: 'expediente' },
          acciones: [],
          contextoActualizado: ctxPrev,
          permitirEnriquecimientoIa: true,
        };
      }
      const docs = await this.herramientas.consultarDocumentosIngreso(contexto, {
        numeroDocumentoOIngreso: refDoc,
      });
      if (!docs.encontrado) {
        return {
          textoBase: `El ingreso **${ctxPrev.ultimoIngresoCodigo || refDoc}** no registra un expediente documental vinculado en Archivo Documental (M06).`,
          herramientasUsadas: ['consultarDocumentosIngreso'],
          fuentesOperativas: ['PostgreSQL 17 · Archivo Documental M06'],
          datosVerificados: { documentosM06: docs },
          acciones: [],
          contextoActualizado: ctxPrev,
          permitirEnriquecimientoIa: true,
        };
      }
      const acciones: AccionAsistenteLogistico[] = [
        {
          tipo: 'abrir_expediente_m06',
          etiqueta: `Abrir expediente ${docs.expediente.numeroDocumento}`,
          expedienteId: docs.expediente.expedienteId,
          busqueda: docs.expediente.numeroDocumento,
        },
      ];
      if (docs.adjuntos.length > 0) {
        const pdf0 = docs.adjuntos[0];
        acciones.push({
          tipo: 'abrir_pdf_m06',
          etiqueta: `Ver PDF (${pdf0.nombreArchivo})`,
          documentoId: pdf0.documentoId,
          nombreArchivo: pdf0.nombreArchivo,
          versionArchivo: pdf0.versionArchivo,
          tamanoBytes: Number(pdf0.tamanoBytes || 0),
        });
      }
      return {
        textoBase:
          `**Expediente M06 · ${docs.expediente.numeroDocumento}** (${docs.expediente.clienteNombre}):\n` +
          `- **Estado documental:** ${docs.expediente.estadoDocumental}\n` +
          `- **Archivo físico:** ${docs.expediente.ubicacionFisicaArchivo || 'Pendiente de asignación'}\n` +
          `- **Documentos PDF adjuntos:** ${docs.adjuntos.length}`,
        herramientasUsadas: ['consultarDocumentosIngreso'],
        fuentesOperativas: ['PostgreSQL 17 · Archivo Documental M06'],
        datosVerificados: { documentosM06: docs },
        acciones,
        contextoActualizado: {
          ...ctxPrev,
          ultimoExpedienteId: docs.expediente.expedienteId,
          ultimaIntencion: 'documentos_m06',
        },
        permitirEnriquecimientoIa: true,
      };
    }

    return this.ejecutarConsultaOperativa(contexto, 'capacidad_almacen', consulta, ctxPrev, contextoEspacial);
  }

  private async ejecutarConsultaOperativa(
    contexto: ContextoUsuario,
    intencion: string,
    consulta: string,
    ctxPrev: ContextoConversacionAsistenteDto,
    contextoEspacial?: ContextoEspacialAsistenteDto,
  ): Promise<ResultadoEjecucionHerramientas> {
    const almacenRef = this.resolverAlmacenObjetivo(ctxPrev, contextoEspacial);
    const codigoIngreso = this.extraerCodigoIngreso(consulta);
    const dims = this.extraerDimensiones(consulta);
    const pisoSolicitado = this.extraerPisoNumero(consulta);
    const zonaSolicitada = this.extraerZonaNombre(consulta, contextoEspacial);

    // 1. Búsqueda de espacio continuo
    if (intencion === 'busqueda_espacio') {
      const resEsp = await this.herramientas.buscarEspaciosDisponibles(contexto, {
        almacenCodigoOId: almacenRef,
        pisoIdONumero: pisoSolicitado ? String(pisoSolicitado) : undefined,
        zonaIdONombre: zonaSolicitada || undefined,
        anchoMinimoM: dims.anchoM,
        largoMinimoM: dims.largoM,
        superficieMinimaM2: dims.areaM2,
        cantidadCeldas: dims.cantidadCeldas,
        permitirRotacion: true,
      });

      if (resEsp?.cumpleCriterios && resEsp.alternativas.length > 0) {
        const top = resEsp.alternativas[0];
        return {
          textoBase:
            `**Sí existe espacio continuo disponible** en **${resEsp.almacenNombre}**.\n` +
            `- **Ubicación:** Piso ${top.pisoNumero} · Zona **${top.zonaNombre}**\n` +
            `- **Dimensiones continuas:** ${top.anchoM.toFixed(2)} × ${top.largoM.toFixed(2)} m (**${top.superficieM2.toFixed(2)} m²**, ${top.cuadrantes} cuadrantes)${top.rotado ? ' *(orientación rotada 90°)*' : ''}\n` +
            `- Opciones compatibles detectadas: ${resEsp.alternativas.length}.`,
          herramientasUsadas: ['buscarEspaciosDisponibles'],
          fuentesOperativas: ['PostgreSQL 17 · Inventario M03', 'Motor Espacial CAD 0,25 m²'],
          datosVerificados: { espaciosDisponibles: resEsp },
          acciones: [
            {
              tipo: 'enfocar_zona_m03',
              etiqueta: `Enfocar espacio en ${top.zonaNombre} (P${top.pisoNumero})`,
              almacenId: resEsp.almacenId,
              nivelEdificioId: top.nivelEdificioId,
              pisoNumero: top.pisoNumero,
              zonaId: top.zonaId,
            },
          ],
          contextoActualizado: {
            ...ctxPrev,
            ultimoAlmacenId: resEsp.almacenId,
            ultimoAlmacenNombre: resEsp.almacenNombre,
            ultimoPisoNumero: top.pisoNumero,
            ultimaZonaId: top.zonaId,
            ultimaZonaNombre: top.zonaNombre,
            ultimasDimensiones: dims,
            ultimaIntencion: 'busqueda_espacio',
          },
          permitirEnriquecimientoIa: true,
        };
      }

      return {
        textoBase: resEsp
          ? `**No existe un bloque continuo** con las medidas solicitadas en **${resEsp.almacenNombre}**.\n- Libre total evaluado: **${resEsp.superficieLibreTotalEvaluadaM2.toFixed(2)} m²**\n- Mayor bloque continuo actual: **${resEsp.mayorBloqueContinuoEncontradoM2.toFixed(2)} m²**\n- Motivo: ${resEsp.motivoSinEspacioContinuo || 'Espacio fragmentado en sectores menores.'}`
          : 'No se pudo evaluar disponibilidad espacial en el almacén activo.',
        herramientasUsadas: ['buscarEspaciosDisponibles'],
        fuentesOperativas: ['PostgreSQL 17 · Inventario M03', 'Motor Espacial CAD 0,25 m²'],
        datosVerificados: { espaciosDisponibles: resEsp },
        acciones: [],
        contextoActualizado: {
          ...ctxPrev,
          ultimoAlmacenId: resEsp?.almacenId || ctxPrev.ultimoAlmacenId,
          ultimoAlmacenNombre: resEsp?.almacenNombre || ctxPrev.ultimoAlmacenNombre,
          ultimasDimensiones: dims,
          ultimaIntencion: 'busqueda_espacio',
        },
        permitirEnriquecimientoIa: true,
      };
    }

    // 2. Capacidad de zona específica
    if (intencion === 'capacidad_zona' && zonaSolicitada) {
      const capZona = await this.herramientas.obtenerCapacidadZona(contexto, {
        almacenCodigoOId: almacenRef,
        zonaCodigoONombre: zonaSolicitada,
      });
      if (capZona.zonas.length > 0) {
        const z = capZona.zonas[0];
        return {
          textoBase:
            `**${z.nombre}** (Piso ${z.pisoNumero} · ${capZona.almacenNombre}):\n` +
            `- **Geométrico CAD:** ${z.anchoGeometricoM.toFixed(2)} × ${z.largoGeometricoM.toFixed(2)} m = **${z.superficieGeometricaM2.toFixed(2)} m²**\n` +
            `- **Operativo (0,25 m²):** ${z.cuadrantesTotales} cuadrantes = **${z.superficieOperativaM2.toFixed(2)} m²**\n` +
            `- **Ocupado:** ${z.superficieOcupadaM2.toFixed(2)} m² (${z.cuadrantesOcupados} celdas · ${z.porcentajeOcupacion.toFixed(1)}%)\n` +
            `- **Disponible:** **${z.superficieLibreM2.toFixed(2)} m²** (${z.cuadrantesDisponibles} celdas libres · ${z.porcentajeDisponibilidad.toFixed(1)}%)` +
            (z.mayorEspacioRectangularContinuo
              ? `\n- **Mayor bloque continuo libre:** ${z.mayorEspacioRectangularContinuo.anchoM.toFixed(2)} × ${z.mayorEspacioRectangularContinuo.largoM.toFixed(2)} m (${z.mayorEspacioRectangularContinuo.superficieM2.toFixed(2)} m²)`
              : ''),
          herramientasUsadas: ['obtenerCapacidadZona'],
          fuentesOperativas: ['PostgreSQL 17 · Zonas CAD M03', 'Motor Espacial CAD 0,25 m²'],
          datosVerificados: { capacidadZona: capZona },
          acciones: [
            {
              tipo: 'enfocar_zona_m03',
              etiqueta: `Enfocar ${z.nombre} en M03`,
              almacenId: capZona.almacenId,
              nivelEdificioId: z.nivelEdificioId,
              pisoNumero: z.pisoNumero,
              zonaId: z.id,
            },
          ],
          contextoActualizado: {
            ...ctxPrev,
            ultimoAlmacenId: capZona.almacenId,
            ultimoAlmacenCodigo: capZona.almacenCodigo,
            ultimoAlmacenNombre: capZona.almacenNombre,
            ultimoPisoNumero: z.pisoNumero,
            ultimaZonaId: z.id,
            ultimaZonaNombre: z.nombre,
            ultimaIntencion: 'capacidad_zona',
          },
          permitirEnriquecimientoIa: true,
        };
      }
    }

    // 3. Ubicación de ingreso por código
    if (intencion === 'ubicacion_ingreso' && codigoIngreso && !codigoIngreso.startsWith('ALM-LOA-')) {
      return this.ejecutarIngresoEspecifico(contexto, codigoIngreso, consulta, false, false, ctxPrev);
    }

    // 4. Documentos de ingreso específico
    if (intencion === 'documentos_m06' && codigoIngreso) {
      return this.ejecutarIngresoEspecifico(contexto, codigoIngreso, consulta, false, true, ctxPrev);
    }

    // 5. Búsqueda por cliente
    if (intencion === 'ingresos_cliente') {
      const matchCliente = consulta.match(
        /(?:cliente|consignatario|empresa|ingresos?\s+de|mercanc[ií]a\s+de)\s+([A-Za-z0-9ÁÉÍÓÚÑáéíóúñ .,&-]{3,45})/i,
      );
      const nombreCli = (matchCliente?.[1] || '').replace(/[¿?]/g, '').trim();
      const resCli = await this.herramientas.buscarIngresosCliente(contexto, { cliente: nombreCli });
      const primero = resCli.activosEnDeposito[0];
      return {
        textoBase:
          `**Resultados para «${nombreCli}»:** ${resCli.activosEnDeposito.length} activo(s) en depósito y ${resCli.historicosSalidaCompleta.length} histórico(s).` +
          (resCli.activosEnDeposito.length > 0
            ? '\n' +
              resCli.activosEnDeposito
                .slice(0, 5)
                .map(
                  (x: any) =>
                    `- **${x.numeroIngreso}** (${x.producto}): ${x.saldoDisponible} ${x.unidad} · ${x.almacenNombre || 'Depósito'}, Piso ${x.pisoNumero || 1}`,
                )
                .join('\n')
            : ''),
        herramientasUsadas: ['buscarIngresosCliente'],
        fuentesOperativas: ['PostgreSQL 17 · Inventario M03'],
        datosVerificados: { ingresosCliente: resCli },
        acciones: primero
          ? [
              {
                tipo: 'ver_mapa_m03',
                etiqueta: `Ubicar ${primero.numeroIngreso}`,
                almacenId: primero.almacenId,
                nivelEdificioId: primero.nivelEdificioId,
                pisoNumero: primero.pisoNumero,
                movimientoId: primero.movimientoId,
              },
            ]
          : [],
        contextoActualizado: {
          ...ctxPrev,
          ultimoClienteNombre: nombreCli,
          ultimoIngresoCodigo: primero?.numeroIngreso || ctxPrev.ultimoIngresoCodigo,
          ultimoMovimientoId: primero?.movimientoId || ctxPrev.ultimoMovimientoId,
          ultimaIntencion: 'ingresos_cliente',
        },
        permitirEnriquecimientoIa: true,
      };
    }

    // 6. Capacidad por piso o almacén
    if (intencion === 'capacidad_piso' && pisoSolicitado !== undefined) {
      return this.ejecutarCapacidadPiso(contexto, almacenRef, pisoSolicitado, ctxPrev);
    }

    if (intencion === 'capacidad_almacen') {
      return this.ejecutarCapacidadAlmacenConcisa(contexto, almacenRef, ctxPrev);
    }

    // 7. Búsqueda general por término operativo
    const hits = await this.herramientas.buscarIngresos(contexto, { termino: consulta });
    if (hits.length > 0) {
      const primero = hits[0];
      return {
        textoBase:
          `Encontré **${hits.length}** ingreso(s) relacionados:\n` +
          hits
            .slice(0, 5)
            .map((h: any) => `- **${h.numeroIngreso}** (${h.clienteNombre}): ${h.saldoDisponible} ${h.unidad} [${h.estadoLogistico}]`)
            .join('\n'),
        herramientasUsadas: ['buscarIngresos'],
        fuentesOperativas: ['PostgreSQL 17 · Inventario M03'],
        datosVerificados: { busquedaGeneral: hits },
        acciones: primero.celdasActivas > 0
          ? [{
              tipo: 'ver_mapa_m03',
              etiqueta: `Ver ${primero.numeroIngreso} en plano`,
              almacenId: primero.almacenId,
              nivelEdificioId: primero.nivelEdificioId,
              pisoNumero: primero.pisoNumero,
              movimientoId: primero.movimientoId,
            }]
          : [],
        contextoActualizado: {
          ...ctxPrev,
          ultimoIngresoCodigo: primero.numeroIngreso,
          ultimoMovimientoId: primero.movimientoId,
          ultimoExpedienteId: primero.expedienteId || ctxPrev.ultimoExpedienteId,
          ultimaIntencion: 'ubicacion_ingreso',
        },
        permitirEnriquecimientoIa: true,
      };
    }

    return {
      textoBase:
        'No encontré registros exactos con ese criterio. Puedes indicarme un número de ingreso (`TEST-PW-...`), nombre de cliente, piso/zona (`Estiba Sup. SC`) o medidas requeridas (`3 × 4 m`).',
      herramientasUsadas: ['buscarIngresos'],
      fuentesOperativas: ['PostgreSQL 17 · Inventario M03'],
      datosVerificados: { sinCoincidencias: true },
      acciones: [],
      contextoActualizado: ctxPrev,
      permitirEnriquecimientoIa: true,
    };
  }

  async consultar(
    contexto: ContextoUsuario,
    params: {
      consulta: string;
      contextoEspacial?: ContextoEspacialAsistenteDto;
      contextoConversacion?: ContextoConversacionAsistenteDto;
      preferirModoLocal?: boolean;
      historialReciente?: Array<{ role: 'user' | 'assistant'; content: string }>;
    },
  ): Promise<RespuestaAsistenteLogisticoDto> {
    const inicioTotal = Date.now();
    const identificadorSolicitud = crypto.randomUUID();
    const consulta = (params.consulta || '').trim();

    const contextoBase: ContextoConversacionAsistenteDto = {
      ...this.reconstruirContextoDesdeHistorial(params.historialReciente),
      ...(params.contextoEspacial?.almacenId
        ? {
            ultimoAlmacenId: params.contextoEspacial.almacenId,
            ultimoAlmacenCodigo: params.contextoEspacial.almacenCodigo,
            ultimoAlmacenNombre: params.contextoEspacial.almacenNombre,
            ...(params.contextoEspacial.pisoNumero
              ? { ultimoPisoNumero: params.contextoEspacial.pisoNumero }
              : {}),
            ...(params.contextoEspacial.zonaId
              ? {
                  ultimaZonaId: params.contextoEspacial.zonaId,
                  ultimaZonaNombre: params.contextoEspacial.zonaNombre,
                }
              : {}),
          }
        : {}),
      ...(params.contextoConversacion || {}),
    };

    if (!consulta) {
      return {
        ok: true,
        identificadorSolicitud,
        rechazadoPorSeguridad: false,
        claseConsulta: 'conversacion_general',
        intencionDetectada: 'consulta_vacia',
        modoRespuesta: 'deterministico_local',
        proveedorUtilizado: null,
        nombreProveedorUtilizado: null,
        modeloUtilizado: null,
        etiquetaProveedorModelo: ETIQUETA_LOCAL,
        etiquetaModoVisible: ETIQUETA_LOCAL,
        huboFailover: false,
        motivoRespaldo: null,
        latenciaMs: Date.now() - inicioTotal,
        respuesta:
          'Escribe tu consulta sobre ubicación de mercancías, saldos, expedientes M06 o disponibilidad de espacio.',
        herramientasEjecutadas: [],
        fuentesOperativas: [],
        acciones: [],
        contextoActualizado: contextoBase,
      };
    }

    // 1. Guardrail estricto contra mutaciones o extracción de secretos
    const bloqueo = this.detectarIntencionBloqueada(consulta);
    if (bloqueo.bloqueada) {
      return {
        ok: true,
        identificadorSolicitud,
        rechazadoPorSeguridad: true,
        claseConsulta: 'bloqueo_seguridad',
        intencionDetectada: bloqueo.tipo || 'bloqueo',
        modoRespuesta: 'deterministico_local',
        proveedorUtilizado: null,
        nombreProveedorUtilizado: null,
        modeloUtilizado: null,
        etiquetaProveedorModelo: 'Política de solo lectura y seguridad',
        etiquetaModoVisible: 'Política de solo lectura y seguridad',
        huboFailover: false,
        motivoRespaldo: null,
        latenciaMs: Date.now() - inicioTotal,
        respuesta: bloqueo.mensaje!,
        herramientasEjecutadas: [],
        fuentesOperativas: [],
        acciones: [],
        contextoActualizado: contextoBase,
      };
    }

    // 2. Clasificación en 3 clases (A: Conversación General, B: Consulta Operativa, C: Seguimiento Contextual)
    const clasificacion = this.clasificarConsulta(
      consulta,
      contextoBase,
      params.contextoEspacial,
    );

    let ejecucion: ResultadoEjecucionHerramientas;
    try {
      if (clasificacion.clase === 'conversacion_general') {
        ejecucion = {
          textoBase: this.responderConversacionGeneralLocal(clasificacion.intencion, consulta),
          herramientasUsadas: [],
          fuentesOperativas: [],
          datosVerificados: {
            capacidadesRealesSistema: {
              modulos: ['M03 Inventario y Plano CAD 0,25 m²', 'M06 Archivo Documental y PDFs'],
              accionesDisponibles: [
                'Buscar ingresos por código, cliente o producto y ubicarlos en el plano',
                'Verificar saldos y salidas parciales o completas con historial',
                'Abrir expedientes documentales y PDFs en M06',
                'Consultar capacidad ocupada/libre por almacén, piso o zona y espacios continuos',
              ],
            },
          },
          acciones: [],
          contextoActualizado: contextoBase,
          permitirEnriquecimientoIa: true,
        };
      } else if (clasificacion.clase === 'seguimiento_contextual') {
        ejecucion = await this.ejecutarSeguimientoContextual(
          contexto,
          clasificacion.intencion,
          consulta,
          contextoBase,
          params.contextoEspacial,
        );
      } else {
        ejecucion = await this.ejecutarConsultaOperativa(
          contexto,
          clasificacion.intencion,
          consulta,
          contextoBase,
          params.contextoEspacial,
        );
      }
    } catch (err: any) {
      return {
        ok: true,
        identificadorSolicitud,
        rechazadoPorSeguridad: false,
        claseConsulta: clasificacion.clase,
        intencionDetectada: clasificacion.intencion,
        modoRespuesta: 'deterministico_local',
        proveedorUtilizado: null,
        nombreProveedorUtilizado: null,
        modeloUtilizado: null,
        etiquetaProveedorModelo: ETIQUETA_LOCAL,
        etiquetaModoVisible: ETIQUETA_LOCAL,
        huboFailover: false,
        motivoRespaldo: 'Permisos de consulta restringidos para los módulos solicitados.',
        latenciaMs: Date.now() - inicioTotal,
        respuesta:
          err?.message ||
          'No fue posible consultar esos datos con los permisos de tu cuenta.',
        herramientasEjecutadas: [],
        fuentesOperativas: [],
        acciones: [],
        contextoActualizado: contextoBase,
      };
    }

    const esAdmin = this.integracionesIa.esAdministradorIa(contexto);

    // 3. Intentar generación con proveedor IA configurado y habilitado (Orquestador Multi-IA 1..N)
    if (!params.preferirModoLocal && ejecucion.permitirEnriquecimientoIa) {
      const instruccionTurno =
        clasificacion.clase === 'conversacion_general'
          ? `El usuario formuló una pregunta conversacional (${clasificacion.intencion}): "${consulta}".\nResponde de forma natural, breve y amable en español explicando lo pertinente según tus capacidades reales (M03 y M06) sin inventar funciones ni volcar métricas de capacidad de almacenes que no pidió.`
          : `Pregunta del usuario: ${consulta}\nClase: ${clasificacion.clase} (${clasificacion.intencion})\n\nResumen verificado en tiempo real:\n${ejecucion.textoBase}\n\nJSON de soporte:\n${JSON.stringify(ejecucion.datosVerificados).slice(0, 10000)}\n\nRedacta una respuesta clara, breve y natural usando únicamente los datos reales proporcionados.`;

      const mensajesIa = [
        { role: 'system' as const, content: PROMPT_BASE_SISTEMA },
        ...(params.historialReciente || []).slice(-6).map((m) => ({
          role: m.role,
          content: m.content.slice(0, 700),
        })),
        {
          role: 'user' as const,
          content: instruccionTurno,
        },
      ];

      const resIa = await this.orquestadorIa.ejecutarChatConFailover(contexto, {
        mensajes: mensajesIa,
        funcionalidad: 'chatbot',
        temperatura: clasificacion.clase === 'conversacion_general' ? 0.35 : 0.1,
        maxTokens: 700,
      });

      if (resIa.ok && resIa.texto?.trim()) {
        const nombreProv =
          resIa.nombreProveedor ||
          (resIa.proveedor === 'google'
            ? 'Google Gemini'
            : resIa.proveedor === 'openai'
              ? 'OpenAI'
              : 'Anthropic Claude');
        const modelo = resIa.modeloUtilizado || 'modelo-activo';
        const etiquetaProv = resIa.huboFailover
          ? `${nombreProv} · ${modelo} — Recuperación automática desde prioridad ${resIa.prioridadInicialIntentada ?? 1}`
          : `${nombreProv} · ${modelo}`;

        return {
          ok: true,
          identificadorSolicitud,
          rechazadoPorSeguridad: false,
          claseConsulta: clasificacion.clase,
          intencionDetectada: clasificacion.intencion,
          modoRespuesta: 'ia_asistida',
          proveedorUtilizado: resIa.proveedor || null,
          nombreProveedorUtilizado: nombreProv,
          modeloUtilizado: modelo,
          etiquetaProveedorModelo: etiquetaProv,
          etiquetaModoVisible: etiquetaProv,
          huboFailover: resIa.huboFailover,
          motivoRespaldo: null,
          latenciaMs: Date.now() - inicioTotal,
          respuesta: resIa.texto.trim(),
          herramientasEjecutadas: ejecucion.herramientasUsadas,
          fuentesOperativas: ejecucion.fuentesOperativas,
          acciones: ejecucion.acciones,
          datosEstructurados: ejecucion.datosVerificados,
          contextoActualizado: ejecucion.contextoActualizado,
          ...(esAdmin
            ? {
                trazaOrquestacionAdmin: {
                  proveedorUsado: resIa.proveedor,
                  modeloUsado: resIa.modeloUtilizado,
                  huboFailover: resIa.huboFailover,
                  huboRecuperacion: resIa.huboRecuperacion,
                  pasos: resIa.trazaFailover,
                },
              }
            : {}),
        };
      }

      // Respaldo determinístico local transparente (explicando de forma sanitizada cuando existía un proveedor con error/cuota)
      return {
        ok: true,
        identificadorSolicitud,
        rechazadoPorSeguridad: false,
        claseConsulta: clasificacion.clase,
        intencionDetectada: clasificacion.intencion,
        modoRespuesta: 'deterministico_local',
        proveedorUtilizado: null,
        nombreProveedorUtilizado: null,
        modeloUtilizado: null,
        etiquetaProveedorModelo: ETIQUETA_LOCAL,
        etiquetaModoVisible: ETIQUETA_LOCAL,
        huboFailover: resIa.huboFailover,
        motivoRespaldo:
          resIa.motivoFallbackSanitizado ||
          'Sin proveedores IA externos disponibles; respuesta generada localmente.',
        latenciaMs: Date.now() - inicioTotal,
        respuesta: ejecucion.textoBase,
        herramientasEjecutadas: ejecucion.herramientasUsadas,
        fuentesOperativas: ejecucion.fuentesOperativas,
        acciones: ejecucion.acciones,
        datosEstructurados: ejecucion.datosVerificados,
        contextoActualizado: ejecucion.contextoActualizado,
        ...(esAdmin
          ? {
              trazaOrquestacionAdmin: {
                huboFailover: resIa.huboFailover,
                huboRecuperacion: resIa.huboRecuperacion,
                pasos: resIa.trazaFailover,
              },
            }
          : {}),
      };
    }

    return {
      ok: true,
      identificadorSolicitud,
      rechazadoPorSeguridad: false,
      claseConsulta: clasificacion.clase,
      intencionDetectada: clasificacion.intencion,
      modoRespuesta: 'deterministico_local',
      proveedorUtilizado: null,
      nombreProveedorUtilizado: null,
      modeloUtilizado: null,
      etiquetaProveedorModelo: ETIQUETA_LOCAL,
      etiquetaModoVisible: ETIQUETA_LOCAL,
      huboFailover: false,
      motivoRespaldo: params.preferirModoLocal ? 'Modo local solicitado por el usuario.' : null,
      latenciaMs: Date.now() - inicioTotal,
      respuesta: ejecucion.textoBase,
      herramientasEjecutadas: ejecucion.herramientasUsadas,
      fuentesOperativas: ejecucion.fuentesOperativas,
      acciones: ejecucion.acciones,
      datosEstructurados: ejecucion.datosVerificados,
      contextoActualizado: ejecucion.contextoActualizado,
    };
  }
}
