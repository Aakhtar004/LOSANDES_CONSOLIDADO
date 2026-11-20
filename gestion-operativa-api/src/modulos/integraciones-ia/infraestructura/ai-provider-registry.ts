import { Injectable } from '@nestjs/common';

export type CodigoProveedorIa = string;
export type CodigoProveedorIaLegacy = 'google' | 'openai' | 'anthropic';

export type CategoriaProveedorIa =
  | 'nativo'
  | 'inferencia'
  | 'agregador'
  | 'adicional'
  | 'empresarial'
  | 'local'
  | 'personalizado';

export type ProtocoloProveedorIa =
  | 'openai_chat_completions'
  | 'openai_responses'
  | 'anthropic_messages'
  | 'google_gemini'
  | 'cohere_v2'
  | 'azure_openai'
  | 'cloudflare_workers_ai'
  | 'aws_bedrock_iam'
  | 'google_vertex_oauth';

export type TipoAutenticacionIa =
  | 'bearer'
  | 'x_api_key'
  | 'query_key'
  | 'api_key_header'
  | 'oauth_iam'
  | 'none_local'
  | 'custom_header';

export type EstadoIntegracionProveedorIa =
  | 'completo'
  | 'openai_compatible'
  | 'requiere_config_empresarial'
  | 'local_autohospedado'
  | 'personalizado';

export type CapacidadModeloIa =
  | 'chat'
  | 'razonamiento'
  | 'vision'
  | 'analisis_documental'
  | 'embeddings'
  | 'reranking'
  | 'audio'
  | 'transcripcion'
  | 'imagenes'
  | 'streaming'
  | 'tool_calling'
  | 'structured_outputs';

export interface ParametroEspecificoProveedor {
  clave: string;
  etiqueta: string;
  obligatorio: boolean;
  placeholder: string;
  valorDefecto?: string;
}

export interface DefinicionProveedorIa {
  id: string;
  nombre: string;
  categoria: CategoriaProveedorIa;
  protocolo: ProtocoloProveedorIa;
  endpointBasePorDefecto: string | null;
  endpointEditable: boolean;
  requiereEndpointPersonalizado: boolean;
  autenticacion: TipoAutenticacionIa;
  headerAutenticacion?: string;
  requiereApiKey: boolean;
  permiteHostLocal: boolean;
  capacidadesDisponibles: CapacidadModeloIa[];
  soportaDescubrimientoModelos: boolean;
  parametrosEspecificos: ParametroEspecificoProveedor[];
  politicaErrores: string;
  limitesSolicitud: {
    timeoutMs: number;
    maxReintentos: number;
  };
  compatibilidadStreaming: boolean;
  compatibilidadHerramientas: boolean;
  estadoIntegracion: EstadoIntegracionProveedorIa;
  documentacionOficialUrl: string;
  frecuente?: boolean;
  patronesPrefijoKey: RegExp[];
  palabrasClaveAlias: string[];
  notasLimitacion?: string;
}

export interface AdvertenciaDesajusteProveedorDto {
  hayDesajuste: boolean;
  origen: 'alias' | 'formato_clave' | 'alias_y_clave';
  proveedorEsperado: string;
  nombreProveedorEsperado: string;
  mensaje: string;
}

export interface DeteccionFormatoApiKeyDto {
  proveedorSugerido: CodigoProveedorIa | null;
  proveedoresPosibles: CodigoProveedorIa[];
  confianza: 'alta' | 'media' | 'no_concluyente';
  estado: 'sugerido_pendiente_confirmacion' | 'pendiente_confirmacion';
  motivo: string;
  advertenciaDesajuste?: AdvertenciaDesajusteProveedorDto | null;
}

const REGEX_PREFIJOS: Array<{ proveedor: string; re: RegExp; confianza: 'alta' | 'media'; desc: string }> = [
  { proveedor: 'google', re: /^AIza[0-9A-Za-z_-]{20,}$/, confianza: 'alta', desc: 'Google API Key (AIza...)' },
  { proveedor: 'anthropic', re: /^sk-ant-[A-Za-z0-9_-]{16,}$/, confianza: 'alta', desc: 'Anthropic Claude (sk-ant-...)' },
  { proveedor: 'nvidia', re: /^nvapi-[A-Za-z0-9_-]{20,}$/, confianza: 'alta', desc: 'NVIDIA API Catalog / NIM (nvapi-...)' },
  { proveedor: 'groq', re: /^gsk_[A-Za-z0-9_-]{16,}$/, confianza: 'alta', desc: 'Groq (gsk_...)' },
  { proveedor: 'openrouter', re: /^sk-or-(?:v1-)?[A-Za-z0-9_-]{16,}$/, confianza: 'alta', desc: 'OpenRouter (sk-or-...)' },
  { proveedor: 'xai', re: /^xai-[A-Za-z0-9_-]{16,}$/, confianza: 'alta', desc: 'xAI (xai-...)' },
  { proveedor: 'huggingface', re: /^hf_[A-Za-z0-9_-]{16,}$/, confianza: 'alta', desc: 'Hugging Face (hf_...)' },
  { proveedor: 'fireworks', re: /^fw_[A-Za-z0-9_-]{16,}$/, confianza: 'alta', desc: 'Fireworks AI (fw_...)' },
  { proveedor: 'cerebras', re: /^csk-[A-Za-z0-9_-]{16,}$/, confianza: 'alta', desc: 'Cerebras (csk-...)' },
  { proveedor: 'openai', re: /^sk-(?:proj-|svcacct-|live-|test-)[A-Za-z0-9_-]{16,}$/, confianza: 'alta', desc: 'OpenAI (sk-proj-/sk-svcacct-...)' },
  { proveedor: 'openai', re: /^sk-[A-Za-z0-9_-]{20,}$/, confianza: 'media', desc: 'Prefijo genérico sk-... (compatible con OpenAI, DeepSeek, Moonshot o Together)' },
];

const CATALOGO_BASE_PROVEEDORES: DefinicionProveedorIa[] = [
  // 1) APIs Nativas
  {
    id: 'google',
    nombre: 'Google Gemini',
    categoria: 'nativo',
    protocolo: 'google_gemini',
    endpointBasePorDefecto: 'https://generativelanguage.googleapis.com/v1beta',
    endpointEditable: false,
    requiereEndpointPersonalizado: false,
    autenticacion: 'query_key',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'analisis_documental', 'embeddings', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/403 credencial/permisos, HTTP 402/429 cuota o rate limit, HTTP 404 modelo.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'completo',
    documentacionOficialUrl: 'https://ai.google.dev/gemini-api/docs',
    frecuente: true,
    patronesPrefijoKey: [/^AIza[0-9A-Za-z_-]{20,}$/],
    palabrasClaveAlias: ['google', 'gemini', 'ai studio', 'aistudio'],
  },
  {
    id: 'openai',
    nombre: 'OpenAI',
    categoria: 'nativo',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.openai.com/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'analisis_documental', 'embeddings', 'audio', 'transcripcion', 'imagenes', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [
      { clave: 'protocoloPreferido', etiqueta: 'Protocolo (chat / responses)', obligatorio: false, placeholder: 'openai_chat_completions o openai_responses', valorDefecto: 'openai_chat_completions' },
    ],
    politicaErrores: 'HTTP 401 inválida, HTTP 429 insufficient_quota vs rate_limit_exceeded.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'completo',
    documentacionOficialUrl: 'https://platform.openai.com/docs/api-reference',
    frecuente: true,
    patronesPrefijoKey: [/^sk-(?:proj-|svcacct-|live-|test-)?[A-Za-z0-9_-]{16,}$/],
    palabrasClaveAlias: ['openai', 'gpt', 'chatgpt'],
  },
  {
    id: 'anthropic',
    nombre: 'Anthropic Claude',
    categoria: 'nativo',
    protocolo: 'anthropic_messages',
    endpointBasePorDefecto: 'https://api.anthropic.com/v1',
    endpointEditable: false,
    requiereEndpointPersonalizado: false,
    autenticacion: 'x_api_key',
    headerAutenticacion: 'x-api-key',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'analisis_documental', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401 x-api-key inválida, HTTP 402/429 cuota o sobrecarga.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'completo',
    documentacionOficialUrl: 'https://docs.anthropic.com/en/api/messages',
    frecuente: true,
    patronesPrefijoKey: [/^sk-ant-[A-Za-z0-9_-]{16,}$/],
    palabrasClaveAlias: ['anthropic', 'claude', 'sonnet', 'haiku', 'opus'],
  },
  {
    id: 'nvidia',
    nombre: 'NVIDIA API Catalog / NIM',
    categoria: 'nativo',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://integrate.api.nvidia.com/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'analisis_documental', 'embeddings', 'reranking', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/403 clave nvapi rechazadas, HTTP 402 créditos insuficientes, HTTP 404 modelo NIM, HTTP 429 límite.',
    limitesSolicitud: { timeoutMs: 25000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'completo',
    documentacionOficialUrl: 'https://docs.api.nvidia.com/nim/reference/llm-apis',
    frecuente: true,
    patronesPrefijoKey: [/^nvapi-[A-Za-z0-9_-]{20,}$/],
    palabrasClaveAlias: ['nvidia', 'nim', 'nvapi', 'integrate.api.nvidia'],
  },
  {
    id: 'xai',
    nombre: 'xAI (Grok)',
    categoria: 'nativo',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.x.ai/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'analisis_documental', 'imagenes', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/403 clave xai, HTTP 429 cuota/rate limit.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://docs.x.ai/docs',
    frecuente: true,
    patronesPrefijoKey: [/^xai-[A-Za-z0-9_-]{16,}$/],
    palabrasClaveAlias: ['xai', 'grok'],
  },
  {
    id: 'mistral',
    nombre: 'Mistral AI',
    categoria: 'nativo',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.mistral.ai/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'analisis_documental', 'embeddings', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'Estándar OpenAI HTTP 401/429/5xx.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://docs.mistral.ai/api/',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['mistral', 'codestral', 'pixtral'],
  },
  {
    id: 'cohere',
    nombre: 'Cohere',
    categoria: 'nativo',
    protocolo: 'cohere_v2',
    endpointBasePorDefecto: 'https://api.cohere.com',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'analisis_documental', 'embeddings', 'reranking', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'Protocolo nativo Cohere /v1/models y /v2/chat.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'completo',
    documentacionOficialUrl: 'https://docs.cohere.com/v2/reference/about',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['cohere', 'command-r', 'command-a', 'rerank'],
  },
  {
    id: 'deepseek',
    nombre: 'DeepSeek',
    categoria: 'nativo',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.deepseek.com/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'analisis_documental', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401 clave, HTTP 402 saldo insuficiente, HTTP 429 rate limit.',
    limitesSolicitud: { timeoutMs: 25000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://api-docs.deepseek.com/',
    frecuente: true,
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['deepseek', 'deepseek-r1', 'deepseek-chat'],
  },

  // 2) Plataformas de Inferencia
  {
    id: 'groq',
    nombre: 'Groq',
    categoria: 'inferencia',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.groq.com/openai/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'audio', 'transcripcion', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'Estándar OpenAI HTTP 401/429.',
    limitesSolicitud: { timeoutMs: 15000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://console.groq.com/docs/api-reference',
    frecuente: true,
    patronesPrefijoKey: [/^gsk_[A-Za-z0-9_-]{16,}$/],
    palabrasClaveAlias: ['groq'],
  },
  {
    id: 'together',
    nombre: 'Together AI',
    categoria: 'inferencia',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.together.xyz/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'embeddings', 'reranking', 'imagenes', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/402/429.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://docs.together.ai/reference/chat-completions-1',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['together'],
  },
  {
    id: 'fireworks',
    nombre: 'Fireworks AI',
    categoria: 'inferencia',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.fireworks.ai/inference/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'embeddings', 'audio', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/402/429.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://docs.fireworks.ai/api-reference/introduction',
    patronesPrefijoKey: [/^fw_[A-Za-z0-9_-]{16,}$/],
    palabrasClaveAlias: ['fireworks'],
  },
  {
    id: 'deepinfra',
    nombre: 'DeepInfra',
    categoria: 'inferencia',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.deepinfra.com/v1/openai',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'embeddings', 'streaming', 'tool_calling'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/403/429.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://deepinfra.com/docs/openai_api',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['deepinfra'],
  },
  {
    id: 'cerebras',
    nombre: 'Cerebras Inference',
    categoria: 'inferencia',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.cerebras.ai/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/429.',
    limitesSolicitud: { timeoutMs: 15000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://inference-docs.cerebras.ai/api-reference/chat-completions',
    patronesPrefijoKey: [/^csk-[A-Za-z0-9_-]{16,}$/],
    palabrasClaveAlias: ['cerebras'],
  },
  {
    id: 'sambanova',
    nombre: 'SambaNova Cloud',
    categoria: 'inferencia',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.sambanova.ai/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'streaming', 'tool_calling'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/429.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://docs.sambanova.ai/cloud/api-reference/overview',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['sambanova'],
  },
  {
    id: 'baseten',
    nombre: 'Baseten',
    categoria: 'inferencia',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://inference.baseten.co/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'streaming', 'tool_calling'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/403/429. Soporta endpoint dedicado de modelo.',
    limitesSolicitud: { timeoutMs: 25000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://docs.baseten.co/development/model-apis/overview',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['baseten'],
  },
  {
    id: 'nebius',
    nombre: 'Nebius AI Studio',
    categoria: 'inferencia',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.studio.nebius.com/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'embeddings', 'streaming', 'tool_calling'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/429.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://docs.nebius.com/studio/inference/api',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['nebius'],
  },
  {
    id: 'huggingface',
    nombre: 'Hugging Face Inference Providers',
    categoria: 'inferencia',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://router.huggingface.co/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'embeddings', 'streaming', 'tool_calling'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/403 token HF, HTTP 402/429 créditos.',
    limitesSolicitud: { timeoutMs: 25000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://huggingface.co/docs/inference-providers/en/index',
    patronesPrefijoKey: [/^hf_[A-Za-z0-9_-]{16,}$/],
    palabrasClaveAlias: ['huggingface', 'hugging face', 'hf_'],
  },

  // 3) Agregadores
  {
    id: 'openrouter',
    nombre: 'OpenRouter',
    categoria: 'agregador',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://openrouter.ai/api/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'analisis_documental', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [
      { clave: 'httpReferer', etiqueta: 'HTTP-Referer (opcional)', obligatorio: false, placeholder: 'https://losandes.pe' },
      { clave: 'xTitle', etiqueta: 'X-Title (opcional)', obligatorio: false, placeholder: 'Los Andes SGO' },
    ],
    politicaErrores: 'HTTP 401 clave, HTTP 402 créditos insuficientes, HTTP 429 rate limit.',
    limitesSolicitud: { timeoutMs: 25000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://openrouter.ai/docs/api-reference/overview',
    frecuente: true,
    patronesPrefijoKey: [/^sk-or-(?:v1-)?[A-Za-z0-9_-]{16,}$/],
    palabrasClaveAlias: ['openrouter'],
  },
  {
    id: 'vercel-ai-gateway',
    nombre: 'Vercel AI Gateway',
    categoria: 'agregador',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://ai-gateway.vercel.sh/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/403 OIDC/API Key gateway, HTTP 429 cuota.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://vercel.com/docs/ai-gateway',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['vercel', 'ai gateway'],
  },

  // 4) Proveedores Adicionales
  {
    id: 'perplexity',
    nombre: 'Perplexity (Sonar)',
    categoria: 'adicional',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.perplexity.ai',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'streaming'],
    soportaDescubrimientoModelos: false,
    parametrosEspecificos: [],
    politicaErrores: 'Perplexity no expone catálogo dinámico público en /models; requiere registro manual validado (sonar, sonar-pro).',
    limitesSolicitud: { timeoutMs: 25000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: false,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://docs.perplexity.ai/api-reference/chat-completions',
    patronesPrefijoKey: [/^pplx-[A-Za-z0-9_-]{16,}$/],
    palabrasClaveAlias: ['perplexity', 'sonar', 'pplx'],
    notasLimitacion: 'Sin endpoint público de listado de modelos; catálogo referencia y alta manual validada.',
  },
  {
    id: 'qwen',
    nombre: 'Qwen / Alibaba DashScope',
    categoria: 'adicional',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'embeddings', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'Compatible modo OpenAI DashScope Internacional.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://www.alibabacloud.com/help/en/model-studio/developer-reference/compatibility-of-openai-with-dashscope',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['qwen', 'dashscope', 'alibaba'],
  },
  {
    id: 'moonshot',
    nombre: 'Moonshot AI (Kimi)',
    categoria: 'adicional',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.moonshot.ai/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'analisis_documental', 'streaming', 'tool_calling'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/429 compatible OpenAI.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://platform.moonshot.ai/docs/api/chat',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['moonshot', 'kimi'],
  },
  {
    id: 'zai',
    nombre: 'Z.ai / Zhipu GLM',
    categoria: 'adicional',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.z.ai/api/paas/v4',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'streaming', 'tool_calling'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'HTTP 401/429 PaaS v4 compatible OpenAI.',
    limitesSolicitud: { timeoutMs: 20000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://docs.z.ai/api-reference/introduction',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['z.ai', 'zai', 'zhipu', 'glm'],
  },
  {
    id: 'minimax',
    nombre: 'MiniMax',
    categoria: 'adicional',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'https://api.minimax.io/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'audio', 'streaming', 'tool_calling'],
    soportaDescubrimientoModelos: false,
    parametrosEspecificos: [],
    politicaErrores: 'Puede no exponer /models estándar; admite selección de modelos oficiales y alta manual.',
    limitesSolicitud: { timeoutMs: 25000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'openai_compatible',
    documentacionOficialUrl: 'https://platform.minimax.io/docs/api-reference/text-openai-api',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['minimax'],
    notasLimitacion: 'Soporta catálogo manual validado si /models no está habilitado en cuenta.',
  },

  // 5) Empresariales
  {
    id: 'azure-openai',
    nombre: 'Microsoft Foundry / Azure OpenAI',
    categoria: 'empresarial',
    protocolo: 'azure_openai',
    endpointBasePorDefecto: null,
    endpointEditable: true,
    requiereEndpointPersonalizado: true,
    autenticacion: 'api_key_header',
    headerAutenticacion: 'api-key',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'analisis_documental', 'embeddings', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: false,
    parametrosEspecificos: [
      { clave: 'azureDeployment', etiqueta: 'Nombre del Deployment *', obligatorio: true, placeholder: 'ej. gpt-4o-losandes' },
      { clave: 'azureApiVersion', etiqueta: 'API Version *', obligatorio: true, placeholder: '2024-10-21', valorDefecto: '2024-10-21' },
    ],
    politicaErrores: 'Exige recurso HTTPS Azure (https://<recurso>.openai.azure.com), deployment y api-version.',
    limitesSolicitud: { timeoutMs: 25000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'requiere_config_empresarial',
    documentacionOficialUrl: 'https://learn.microsoft.com/en-us/azure/ai-services/openai/reference',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['azure', 'microsoft', 'foundry'],
    notasLimitacion: 'Requiere endpoint del recurso Azure y nombre de deployment configurado en la suscripción.',
  },
  {
    id: 'amazon-bedrock',
    nombre: 'Amazon Bedrock (Converse / Runtime)',
    categoria: 'empresarial',
    protocolo: 'aws_bedrock_iam',
    endpointBasePorDefecto: null,
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'oauth_iam',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'analisis_documental', 'embeddings', 'reranking', 'streaming', 'tool_calling'],
    soportaDescubrimientoModelos: false,
    parametrosEspecificos: [
      { clave: 'awsRegion', etiqueta: 'Región AWS *', obligatorio: true, placeholder: 'us-east-1', valorDefecto: 'us-east-1' },
      { clave: 'awsBearerORAccess', etiqueta: 'Modo (bedrock_api_key / sigv4_gateway)', obligatorio: false, placeholder: 'bedrock_api_key' },
    ],
    politicaErrores: 'Requiere API key Bedrock o Gateway corporativo autorizado; firma SigV4 nativa IAM requiere entorno AWS SDK.',
    limitesSolicitud: { timeoutMs: 25000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'requiere_config_empresarial',
    documentacionOficialUrl: 'https://docs.aws.amazon.com/bedrock/latest/APIReference/welcome.html',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['bedrock', 'aws', 'amazon'],
    notasLimitacion: 'Firma AWS IAM SigV4 completa requiere rol IAM o gateway compatible con Bearer Bedrock API Key.',
  },
  {
    id: 'google-vertex',
    nombre: 'Google Vertex AI',
    categoria: 'empresarial',
    protocolo: 'google_vertex_oauth',
    endpointBasePorDefecto: null,
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'oauth_iam',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'analisis_documental', 'embeddings', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: false,
    parametrosEspecificos: [
      { clave: 'gcpProjectId', etiqueta: 'GCP Project ID *', obligatorio: true, placeholder: 'mi-proyecto-gcp' },
      { clave: 'gcpLocation', etiqueta: 'Región GCP *', obligatorio: true, placeholder: 'us-central1', valorDefecto: 'us-central1' },
    ],
    politicaErrores: 'Requiere token OAuth2 Bearer válido de Google Cloud IAM, gcpProjectId y gcpLocation.',
    limitesSolicitud: { timeoutMs: 25000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'requiere_config_empresarial',
    documentacionOficialUrl: 'https://cloud.google.com/vertex-ai/generative-ai/docs/model-reference/inference',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['vertex', 'gcp'],
    notasLimitacion: 'Usa OAuth2 Bearer de corta duración (service account) o proxy corporativo OAuth.',
  },
  {
    id: 'cloudflare-workers-ai',
    nombre: 'Cloudflare Workers AI',
    categoria: 'empresarial',
    protocolo: 'cloudflare_workers_ai',
    endpointBasePorDefecto: 'https://api.cloudflare.com/client/v4',
    endpointEditable: true,
    requiereEndpointPersonalizado: false,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'embeddings', 'imagenes', 'streaming', 'tool_calling'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [
      { clave: 'cloudflareAccountId', etiqueta: 'Account ID de Cloudflare *', obligatorio: true, placeholder: '32 caracteres hexadecimales' },
    ],
    politicaErrores: 'Requiere cloudflareAccountId y Token API con permiso Workers AI.',
    limitesSolicitud: { timeoutMs: 25000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'requiere_config_empresarial',
    documentacionOficialUrl: 'https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['cloudflare', 'workers ai'],
  },

  // 6) Modelos Locales
  {
    id: 'ollama',
    nombre: 'Ollama (Local)',
    categoria: 'local',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'http://127.0.0.1:11434/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: true,
    autenticacion: 'none_local',
    requiereApiKey: false,
    permiteHostLocal: true,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'embeddings', 'streaming', 'tool_calling'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'Requiere marcar autorización explícita para conectar a host local.',
    limitesSolicitud: { timeoutMs: 30000, maxReintentos: 0 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'local_autohospedado',
    documentacionOficialUrl: 'https://github.com/ollama/ollama/blob/main/docs/openai.md',
    frecuente: true,
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['ollama', 'llama local'],
  },
  {
    id: 'lm-studio',
    nombre: 'LM Studio (Local)',
    categoria: 'local',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'http://127.0.0.1:1234/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: true,
    autenticacion: 'none_local',
    requiereApiKey: false,
    permiteHostLocal: true,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'embeddings', 'streaming', 'tool_calling'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'Requiere servidor local activo en LM Studio y permiso de host local.',
    limitesSolicitud: { timeoutMs: 30000, maxReintentos: 0 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'local_autohospedado',
    documentacionOficialUrl: 'https://lmstudio.ai/docs/api/openai-api',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['lm studio', 'lmstudio'],
  },
  {
    id: 'vllm',
    nombre: 'vLLM Autohospedado',
    categoria: 'local',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'http://127.0.0.1:8000/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: true,
    autenticacion: 'bearer',
    requiereApiKey: false,
    permiteHostLocal: true,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'embeddings', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'Servidor vLLM compatible con OpenAI. HTTPS obligatorio si es remoto.',
    limitesSolicitud: { timeoutMs: 30000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'local_autohospedado',
    documentacionOficialUrl: 'https://docs.vllm.ai/en/latest/serving/openai_compatible_server.html',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['vllm'],
  },
  {
    id: 'nvidia-nim',
    nombre: 'NVIDIA NIM Autohospedado',
    categoria: 'local',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: 'http://127.0.0.1:8000/v1',
    endpointEditable: true,
    requiereEndpointPersonalizado: true,
    autenticacion: 'bearer',
    requiereApiKey: false,
    permiteHostLocal: true,
    capacidadesDisponibles: ['chat', 'razonamiento', 'vision', 'embeddings', 'reranking', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [],
    politicaErrores: 'Microservicio NIM autohospedado compatible con OpenAI API.',
    limitesSolicitud: { timeoutMs: 30000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'local_autohospedado',
    documentacionOficialUrl: 'https://docs.nvidia.com/nim/large-language-models/latest/api-reference.html',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['nim autohospedado', 'nim local'],
  },

  // 7) Proveedor Personalizado Universal
  {
    id: 'custom',
    nombre: 'Proveedor Personalizado (OpenAI-Compatible)',
    categoria: 'personalizado',
    protocolo: 'openai_chat_completions',
    endpointBasePorDefecto: null,
    endpointEditable: true,
    requiereEndpointPersonalizado: true,
    autenticacion: 'bearer',
    requiereApiKey: true,
    permiteHostLocal: false,
    capacidadesDisponibles: ['chat', 'razonamiento', 'analisis_documental', 'streaming', 'tool_calling', 'structured_outputs'],
    soportaDescubrimientoModelos: true,
    parametrosEspecificos: [
      { clave: 'nombreComercial', etiqueta: 'Nombre del servicio', obligatorio: false, placeholder: 'Ej. Gateway Corporativo IA' },
    ],
    politicaErrores: 'Validación anti-SSRF estricta sobre URL base y headers personalizados.',
    limitesSolicitud: { timeoutMs: 25000, maxReintentos: 1 },
    compatibilidadStreaming: true,
    compatibilidadHerramientas: true,
    estadoIntegracion: 'personalizado',
    documentacionOficialUrl: 'https://platform.openai.com/docs/api-reference/chat',
    patronesPrefijoKey: [],
    palabrasClaveAlias: ['custom', 'personalizado', 'gateway'],
  },
];

@Injectable()
export class AIProviderRegistry {
  private readonly proveedores = new Map<string, DefinicionProveedorIa>();

  constructor() {
    for (const def of CATALOGO_BASE_PROVEEDORES) {
      this.registrarProveedor(def);
    }
  }

  registrarProveedor(definicion: DefinicionProveedorIa) {
    this.proveedores.set(definicion.id, definicion);
  }

  existe(codigo: string): boolean {
    return this.proveedores.has(codigo);
  }

  obtener(codigo: string): DefinicionProveedorIa | undefined {
    return this.proveedores.get(codigo);
  }

  listarTodos(): DefinicionProveedorIa[] {
    return Array.from(this.proveedores.values());
  }

  /**
   * Análisis estrictamente LOCAL (cero red).
   * - Jamás modifica ni decide silenciosamente un proveedor distinto al confirmado.
   * - Si se envía alias o proveedorSeleccionado y detecta desajuste evidente, devuelve advertencia clara sin exponer claves.
   */
  analizarFormatoYDesajusteLocal(
    apiKey: string,
    alias?: string,
    proveedorSeleccionado?: string,
  ): DeteccionFormatoApiKeyDto {
    const limpia = (apiKey || '').trim();
    const aliasLimpio = (alias || '').trim().toLowerCase();

    // Inferir proveedor esperado a partir del alias administrativo (sin falsos positivos por subcadenas cortas)
    const coincideAlias = (textoAlias: string, def: DefinicionProveedorIa): boolean =>
      def.palabrasClaveAlias.some((kw) => {
        const kwLimpia = kw.trim().toLowerCase();
        if (!kwLimpia) return false;
        if (kwLimpia.length <= 4) {
          const escapada = kwLimpia.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return new RegExp(`(?:^|[^a-z0-9])${escapada}(?:$|[^a-z0-9])`, 'i').test(textoAlias);
        }
        return textoAlias.includes(kwLimpia);
      });

    let esperadoPorAlias: DefinicionProveedorIa | null = null;
    if (aliasLimpio) {
      const defSelActual = proveedorSeleccionado ? this.proveedores.get(proveedorSeleccionado) : undefined;
      if (defSelActual && coincideAlias(aliasLimpio, defSelActual)) {
        esperadoPorAlias = defSelActual;
      } else {
        for (const def of this.proveedores.values()) {
          if (coincideAlias(aliasLimpio, def)) {
            esperadoPorAlias = def;
            break;
          }
        }
      }
    }

    // Análisis de formato de la clave sin salir a la red
    let proveedorSugerido: string | null = null;
    let proveedoresPosibles: string[] = [];
    let confianza: 'alta' | 'media' | 'no_concluyente' = 'no_concluyente';
    let estado: 'sugerido_pendiente_confirmacion' | 'pendiente_confirmacion' = 'pendiente_confirmacion';
    let motivo = 'Formato no concluyente en análisis local. Seleccione explícitamente el proveedor antes de validar.';

    if (limpia.startsWith('SIM-')) {
      const upper = limpia.toUpperCase();
      for (const def of this.proveedores.values()) {
        if (def.id !== 'custom' && upper.includes(`-${def.id.toUpperCase()}-`)) {
          proveedorSugerido = def.id;
          proveedoresPosibles = [def.id];
          confianza = 'alta';
          estado = 'sugerido_pendiente_confirmacion';
          motivo = `Patrón controlado asociado a ${def.nombre}. Confirme explícitamente antes de validar.`;
          break;
        }
      }
      if (!proveedorSugerido && upper.includes('GEMINI')) {
        proveedorSugerido = 'google';
        proveedoresPosibles = ['google'];
        confianza = 'alta';
        estado = 'sugerido_pendiente_confirmacion';
        motivo = 'Patrón controlado asociado a Google Gemini. Confirme explícitamente antes de validar.';
      } else if (!proveedorSugerido && upper.includes('CLAUDE')) {
        proveedorSugerido = 'anthropic';
        proveedoresPosibles = ['anthropic'];
        confianza = 'alta';
        estado = 'sugerido_pendiente_confirmacion';
        motivo = 'Patrón controlado asociado a Anthropic Claude. Confirme explícitamente antes de validar.';
      }
    } else if (limpia.length >= 8) {
      for (const item of REGEX_PREFIJOS) {
        if (item.re.test(limpia)) {
          proveedorSugerido = item.proveedor;
          proveedoresPosibles = item.confianza === 'alta' ? [item.proveedor] : [item.proveedor, 'deepseek', 'moonshot', 'together'];
          confianza = item.confianza;
          estado = 'sugerido_pendiente_confirmacion';
          motivo = `Formato compatible con ${item.desc}. Pendiente de confirmación y validación HTTPS.`;
          break;
        }
      }
    } else if (limpia.length > 0) {
      motivo = 'Longitud insuficiente para análisis heurístico local. Confirme manualmente el proveedor.';
    }

    // Regla Fase B1: Detección explícita de desajuste alias/clave vs proveedor seleccionado (sin mutar selección)
    let advertenciaDesajuste: AdvertenciaDesajusteProveedorDto | null = null;
    if (proveedorSeleccionado && this.proveedores.has(proveedorSeleccionado)) {
      const defSel = this.proveedores.get(proveedorSeleccionado)!;
      const claveDiscrepante = Boolean(
        proveedorSugerido &&
        confianza === 'alta' &&
        proveedorSugerido !== proveedorSeleccionado,
      );
      const aliasDiscrepante = Boolean(
        esperadoPorAlias &&
        esperadoPorAlias.id !== proveedorSeleccionado,
      );

      if (claveDiscrepante && aliasDiscrepante && esperadoPorAlias && proveedorSugerido === esperadoPorAlias.id) {
        advertenciaDesajuste = {
          hayDesajuste: true,
          origen: 'alias_y_clave',
          proveedorEsperado: esperadoPorAlias.id,
          nombreProveedorEsperado: esperadoPorAlias.nombre,
          mensaje: `El alias «${alias?.trim()}» y el formato de la API key corresponden a ${esperadoPorAlias.nombre}, pero seleccionaste ${defSel.nombre}. Confirma el proveedor antes de verificar para evitar fallos HTTP 401 cruzados.`,
        };
      } else if (aliasDiscrepante && esperadoPorAlias) {
        advertenciaDesajuste = {
          hayDesajuste: true,
          origen: 'alias',
          proveedorEsperado: esperadoPorAlias.id,
          nombreProveedorEsperado: esperadoPorAlias.nombre,
          mensaje: `El alias «${alias?.trim()}» parece referirse a ${esperadoPorAlias.nombre}, pero seleccionaste ${defSel.nombre}. Confirma el proveedor antes de verificar.`,
        };
      } else if (claveDiscrepante && proveedorSugerido) {
        const defClave = this.proveedores.get(proveedorSugerido);
        if (defClave) {
          advertenciaDesajuste = {
            hayDesajuste: true,
            origen: 'formato_clave',
            proveedorEsperado: defClave.id,
            nombreProveedorEsperado: defClave.nombre,
            mensaje: `El formato de esta API key parece corresponder a ${defClave.nombre}, pero seleccionaste ${defSel.nombre}. Confirma el proveedor antes de verificar.`,
          };
        }
      }
    }

    return {
      proveedorSugerido,
      proveedoresPosibles,
      confianza,
      estado,
      motivo,
      advertenciaDesajuste,
    };
  }
}
