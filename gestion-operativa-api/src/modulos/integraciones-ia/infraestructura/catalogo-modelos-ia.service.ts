import { Injectable } from '@nestjs/common';
import {
  CapacidadModeloIa,
  CodigoProveedorIa,
  DefinicionProveedorIa,
} from './ai-provider-registry';

export interface CapacidadesNormalizadasModeloIa {
  chat: boolean;
  razonamiento: boolean;
  vision: boolean;
  analisisDocumental: boolean;
  embeddings: boolean;
  reranking: boolean;
  audio: boolean;
  transcripcion: boolean;
  imagenes: boolean;
  streaming: boolean;
  toolCalling: boolean;
  structuredOutputs: boolean;
}

export interface ModeloCatalogoNormalizado {
  id: string;
  nombre: string;
  proveedor: CodigoProveedorIa;
  desarrollador: string;
  capacidades: CapacidadesNormalizadasModeloIa;
  capacidadesLista: CapacidadModeloIa[];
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
  fechaUltimaComprobacion: string;
}

interface EntradaCacheCatalogo {
  expiraEnMs: number;
  modelos: ModeloCatalogoNormalizado[];
  fechaUltimaComprobacion: string;
  estadoCatalogo: 'completo' | 'vacio_remoto' | 'no_soportado_manual';
  notaCatalogo?: string;
}

export const TTL_CACHE_CATALOGO_MS = 5 * 60 * 1000;

@Injectable()
export class CatalogoModelosIA {
  private readonly cachePorClave = new Map<string, EntradaCacheCatalogo>();

  construirClaveCache(
    proveedor: string,
    endpointEfectivo?: string | null,
    identificadorCredencial?: string | null,
  ): string {
    return `${(proveedor || '').trim().toLowerCase()}::${(endpointEfectivo || '').trim().toLowerCase()}::${(identificadorCredencial || 'default').trim()}`;
  }

  obtenerDeCache(clave: string): EntradaCacheCatalogo | null {
    const entrada = this.cachePorClave.get(clave);
    if (!entrada) return null;
    if (Date.now() > entrada.expiraEnMs) {
      this.cachePorClave.delete(clave);
      return null;
    }
    return entrada;
  }

  guardarEnCache(
    clave: string,
    modelos: ModeloCatalogoNormalizado[],
    estadoCatalogo: EntradaCacheCatalogo['estadoCatalogo'] = 'completo',
    notaCatalogo?: string,
  ): EntradaCacheCatalogo {
    const ahoraIso = new Date().toISOString();
    const entrada: EntradaCacheCatalogo = {
      expiraEnMs: Date.now() + TTL_CACHE_CATALOGO_MS,
      modelos,
      fechaUltimaComprobacion: ahoraIso,
      estadoCatalogo,
      notaCatalogo,
    };
    this.cachePorClave.set(clave, entrada);
    return entrada;
  }

  invalidarCacheProveedor(proveedor?: string): void {
    if (!proveedor) {
      this.cachePorClave.clear();
      return;
    }
    const prefijo = `${proveedor.trim().toLowerCase()}::`;
    for (const k of Array.from(this.cachePorClave.keys())) {
      if (k.startsWith(prefijo)) {
        this.cachePorClave.delete(k);
      }
    }
  }

  inferirCapacidadesPorId(
    modeloId: string,
    definicionProveedor?: DefinicionProveedorIa,
    pistas?: Partial<CapacidadesNormalizadasModeloIa>,
  ): CapacidadesNormalizadasModeloIa {
    const lower = (modeloId || '').toLowerCase();
    const capsBase = new Set<CapacidadModeloIa>(definicionProveedor?.capacidadesDisponibles || []);

    const esEmbedding = lower.includes('embed') || lower.includes('bge-') || lower.includes('e5-');
    const esRerank = lower.includes('rerank');
    const esTranscripcion = lower.includes('whisper') || lower.includes('transcribe');
    const esAudio = esTranscripcion || lower.includes('audio') || lower.includes('tts') || lower.includes('realtime');
    const esImagen =
      lower.includes('dall-e') ||
      lower.includes('gpt-image') ||
      lower.includes('imagen') ||
      lower.includes('stable-diffusion') ||
      lower.includes('flux');

    const chat = pistas?.chat ?? (!esEmbedding && !esRerank && !esTranscripcion && !esImagen);
    const razonamiento =
      pistas?.razonamiento ??
      (lower.includes('reasoner') ||
        lower.includes('r1') ||
        lower.includes('thinking') ||
        /\bo[134](?:-|$)/.test(lower) ||
        lower.includes('claude-sonnet-4') ||
        lower.includes('claude-opus-4') ||
        lower.includes('2.5-pro') ||
        capsBase.has('razonamiento'));
    const vision =
      pistas?.vision ??
      (lower.includes('vision') ||
        lower.includes('-vl') ||
        lower.includes('4o') ||
        lower.includes('gemini') ||
        lower.includes('claude-3') ||
        lower.includes('claude-sonnet-4') ||
        lower.includes('llama-3.2-11b') ||
        lower.includes('llama-3.2-90b') ||
        capsBase.has('vision'));
    const analisisDocumental = pistas?.analisisDocumental ?? (chat && (vision || capsBase.has('analisis_documental')));
    const streaming = pistas?.streaming ?? (chat && (definicionProveedor?.compatibilidadStreaming ?? true));
    const toolCalling = pistas?.toolCalling ?? (chat && (definicionProveedor?.compatibilidadHerramientas ?? capsBase.has('tool_calling')));
    const structuredOutputs =
      pistas?.structuredOutputs ?? (chat && (capsBase.has('structured_outputs') || toolCalling));

    return {
      chat,
      razonamiento,
      vision,
      analisisDocumental,
      embeddings: pistas?.embeddings ?? (esEmbedding || capsBase.has('embeddings')),
      reranking: pistas?.reranking ?? (esRerank || capsBase.has('reranking')),
      audio: pistas?.audio ?? (esAudio || capsBase.has('audio')),
      transcripcion: pistas?.transcripcion ?? (esTranscripcion || capsBase.has('transcripcion')),
      imagenes: pistas?.imagenes ?? (esImagen || capsBase.has('imagenes')),
      streaming,
      toolCalling,
      structuredOutputs,
    };
  }

  listaCapacidadesDesdeFlags(flags: CapacidadesNormalizadasModeloIa): CapacidadModeloIa[] {
    const out: CapacidadModeloIa[] = [];
    if (flags.chat) out.push('chat');
    if (flags.razonamiento) out.push('razonamiento');
    if (flags.vision) out.push('vision');
    if (flags.analisisDocumental) out.push('analisis_documental');
    if (flags.embeddings) out.push('embeddings');
    if (flags.reranking) out.push('reranking');
    if (flags.audio) out.push('audio');
    if (flags.transcripcion) out.push('transcripcion');
    if (flags.imagenes) out.push('imagenes');
    if (flags.streaming) out.push('streaming');
    if (flags.toolCalling) out.push('tool_calling');
    if (flags.structuredOutputs) out.push('structured_outputs');
    return out;
  }

  normalizarModelo(
    entrada: {
      id: string;
      nombre?: string;
      proveedor: string;
      desarrollador?: string;
      ownedBy?: string;
      limiteContextoTokens?: number | null;
      estadoObsolescencia?: 'activo' | 'heredado' | 'obsoleto';
      costoEntradaPorMillonUsd?: number | null;
      costoSalidaPorMillonUsd?: number | null;
      recomendado?: boolean;
      descripcion?: string;
      esManual?: boolean;
      origenCatalogo?: 'api_remota' | 'manual' | 'respaldo_conocido' | 'simulador';
      fechaUltimaComprobacion?: string;
      pistasCapacidades?: Partial<CapacidadesNormalizadasModeloIa>;
    },
    definicionProveedor?: DefinicionProveedorIa,
  ): ModeloCatalogoNormalizado {
    const idLimpio = (entrada.id || '').trim();
    let desarrollador = (entrada.desarrollador || entrada.ownedBy || '').trim();
    if (!desarrollador) {
      if (idLimpio.includes('/')) {
        desarrollador = idLimpio.split('/')[0];
      } else {
        desarrollador = definicionProveedor?.nombre || entrada.proveedor;
      }
    }

    const caps = this.inferirCapacidadesPorId(
      idLimpio,
      definicionProveedor,
      entrada.pistasCapacidades,
    );

    return {
      id: idLimpio,
      nombre: (entrada.nombre || idLimpio).trim(),
      proveedor: entrada.proveedor,
      desarrollador,
      capacidades: caps,
      capacidadesLista: this.listaCapacidadesDesdeFlags(caps),
      soportaExtraccionEstructurada: caps.structuredOutputs || caps.chat,
      soportaDocumentos: caps.analisisDocumental || caps.chat,
      soportaTexto: caps.chat,
      soportaHerramientas: caps.toolCalling,
      soportaRespuestasEstructuradas: caps.structuredOutputs,
      limiteContextoTokens: entrada.limiteContextoTokens ?? null,
      estadoObsolescencia: entrada.estadoObsolescencia || 'activo',
      costoEntradaPorMillonUsd: entrada.costoEntradaPorMillonUsd ?? null,
      costoSalidaPorMillonUsd: entrada.costoSalidaPorMillonUsd ?? null,
      recomendado: Boolean(entrada.recomendado),
      descripcion: entrada.descripcion,
      esManual: Boolean(entrada.esManual),
      origenCatalogo: entrada.origenCatalogo || (entrada.esManual ? 'manual' : 'api_remota'),
      fechaUltimaComprobacion: entrada.fechaUltimaComprobacion || new Date().toISOString(),
    };
  }

  combinarConModelosManuales(
    modelosDescubiertos: ModeloCatalogoNormalizado[],
    modelosManuales: ModeloCatalogoNormalizado[],
  ): ModeloCatalogoNormalizado[] {
    const porId = new Map<string, ModeloCatalogoNormalizado>();
    for (const m of modelosDescubiertos) {
      if (m.id) porId.set(m.id, m);
    }
    for (const m of modelosManuales) {
      if (!m.id) continue;
      if (!porId.has(m.id)) {
        porId.set(m.id, { ...m, esManual: true, origenCatalogo: 'manual' });
      }
    }
    return Array.from(porId.values());
  }
}
