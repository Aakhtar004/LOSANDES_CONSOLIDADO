# 02 — Arquitectura Extensible `AIProviderRegistry` y Adaptadores Universales (`HAL-077`, Bloque B2)

**Archivos:** [ai-provider-registry.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/ai-provider-registry.ts), [proveedores-ia.adaptadores.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/proveedores-ia.adaptadores.ts), [integraciones-ia.service.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/integraciones-ia.service.ts)

---

## 1. Diseño Basado en Registro Declarativo + Adaptadores

En lugar de duplicar `if/else` en servicios, controladores y formularios React, cada proveedor de IA se describe una sola vez mediante `DefinicionProveedorIa` en `AIProviderRegistry`:

- Identidad y clasificación: `id`, `nombre`, `categoria` (`nativo`, `inferencia`, `agregador`, `adicional`, `empresarial`, `local`, `personalizado`).
- Protocolo y red: `protocolo` (`openai_chat_completions`, `openai_responses`, `anthropic_messages`, `google_gemini`, `cohere_v2`, `azure_openai`, `cloudflare_workers_ai`, `aws_bedrock_iam`, `google_vertex_oauth`), `endpointBasePorDefecto`, `endpointEditable`, `requiereEndpointPersonalizado`, `permiteHostLocal`.
- Seguridad y parámetros: `autenticacion` (`bearer`, `x_api_key`, `query_key`, `api_key_header`, `oauth_iam`, `none_local`, `custom_header`), `parametrosEspecificos` dinámicos (ej. `azureDeployment`/`deployment`, `azureApiVersion`/`apiVersion`, `cloudflareAccountId`/`accountId`), `patronesPrefijoKey` y `palabrasClaveAlias`.
- Capacidades declaradas (`CapacidadModeloIa` en 12 ejes) y tolerancia (`timeoutMs`, `maxReintentos`, `estadoIntegracion`).

---

## 2. Mapa de Adaptadores (`CatalogoAdaptadoresIaService`)

- `google` → `AdaptadorGoogleGemini`
- `openai` → `AdaptadorOpenAI`
- `anthropic` → `AdaptadorAnthropic`
- `nvidia` → `AdaptadorNvidia`
- `cohere` → `AdaptadorCohere`
- `azure-openai` → `AdaptadorAzureOpenAI`
- `cloudflare-workers-ai` → `AdaptadorCloudflareWorkersAI`
- `amazon-bedrock` y `google-vertex` → `AdaptadorEmpresarialOAuthIam`
- Restantes proveedores OpenAI-Compatibles / Locales / Custom (`xai`, `mistral`, `deepseek`, `groq`, `together`, `fireworks`, `deepinfra`, `cerebras`, `sambanova`, `baseten`, `nebius`, `huggingface`, `openrouter`, `vercel-ai-gateway`, `perplexity`, `qwen`, `moonshot`, `zai`, `minimax`, `ollama`, `lm-studio`, `vllm`, `nvidia-nim`, `custom`) → instancia parametrizada de `AdaptadorOpenAiCompatibleGenerico(def, catalogoModelos)`.

---

## 3. Persistencia Retrocompatible Zero-DDL (Preservando `"gemini 1"`)

Para no alterar la base de datos operativa sin autorización DDL expresa y conservar intacta la fila real de `google` (`"gemini 1"`, `AQ.…••••••••0rQg`), las configuraciones universales de los nuevos proveedores se serializan cifradas AES-256-GCM en `configuracionesUniversales` dentro de la bóveda cifrada retrocompatible asociada a la fila `'openai'`, dejando además lista y sin ejecutar la propuesta SQL normalizada en `Base_Datos_Gestion_Operativa_v06/propuestas_migracion/20261120_17_propuesta_proveedores_universales_hal077.sql`.
