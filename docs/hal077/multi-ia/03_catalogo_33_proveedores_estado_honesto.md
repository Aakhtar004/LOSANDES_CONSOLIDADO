# 03 — Catálogo de 33 Proveedores IA y Estado Honesto de Integración (`HAL-077`)

**Fuente directa:** `AIProviderRegistry` en [ai-provider-registry.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/ai-provider-registry.ts) y [proveedores-ia.adaptadores.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/proveedores-ia.adaptadores.ts)

---

## 1. Taxonomía Honesta de Evidencia

> **Transparencia obligatoria:** Tener 33 proveedores registrados en `AIProviderRegistry` con adaptadores HTTP productivos **no equivale a haber ejecutado tráfico comercial pagado real contra las 33 APIs externas**. A continuación se detalla el estado exacto y verificable de cada proveedor:

- **Verificado contra API externa real en entorno local:** `google` (credencial real `"gemini 1"`, `AQ.…••••••••0rQg`, validación de catálogo real `31` modelos + detección honesta `HTTP 402 · RESOURCE_EXHAUSTED` en generación).
- **Adaptador HTTP real implementado + validado mediante simulador controlado `SIM-*` y UI Playwright:** `nvidia`, `anthropic`, `openai`, `groq`, `openrouter`, `ollama` (host local autorizado), `azure-openai` (prevalidación de `deployment`), `custom` (catálogo remoto vacío + modelo manual + Anti-SSRF).
- **Adaptador HTTP real implementado (`AdaptadorOpenAiCompatibleGenerico` / `AdaptadorCohere` / `AdaptadorCloudflareWorkersAI`), pendiente de claves pagadas reales para verificación remota externa:** restantes proveedores OpenAI-compatibles, Cohere y Cloudflare Workers AI.
- **Requiere configuración empresarial OAuth/IAM específica (`AdaptadorEmpresarialOAuthIam`):** `amazon-bedrock` (`aws_bedrock_iam`) y `google-vertex` (`google_vertex_oauth`), explícitamente tipificados como `requiere_config_empresarial` en el registro.

---

## 2. Inventario Completo de los 33 Proveedores Registrados

| # | `id` | Nombre | Categoría | Protocolo | `estadoIntegracion` | Endpoint Base por Defecto |
|---:|---|---|---|---|---|---|
| 1 | `google` | Google Gemini | `nativo` | `google_gemini` | `completo` | `https://generativelanguage.googleapis.com/v1beta` |
| 2 | `openai` | OpenAI | `nativo` | `openai_chat_completions` | `completo` | `https://api.openai.com/v1` |
| 3 | `anthropic` | Anthropic Claude | `nativo` | `anthropic_messages` | `completo` | `https://api.anthropic.com/v1` |
| 4 | `nvidia` | NVIDIA API Catalog / NIM | `nativo` | `openai_chat_completions` | `completo` | `https://integrate.api.nvidia.com/v1` |
| 5 | `xai` | xAI (Grok) | `nativo` | `openai_chat_completions` | `openai_compatible` | `https://api.x.ai/v1` |
| 6 | `mistral` | Mistral AI | `nativo` | `openai_chat_completions` | `openai_compatible` | `https://api.mistral.ai/v1` |
| 7 | `cohere` | Cohere | `nativo` | `cohere_v2` | `completo` | `https://api.cohere.com` |
| 8 | `deepseek` | DeepSeek | `nativo` | `openai_chat_completions` | `openai_compatible` | `https://api.deepseek.com/v1` |
| 9 | `groq` | Groq | `inferencia` | `openai_chat_completions` | `openai_compatible` | `https://api.groq.com/openai/v1` |
| 10 | `together` | Together AI | `inferencia` | `openai_chat_completions` | `openai_compatible` | `https://api.together.xyz/v1` |
| 11 | `fireworks` | Fireworks AI | `inferencia` | `openai_chat_completions` | `openai_compatible` | `https://api.fireworks.ai/inference/v1` |
| 12 | `deepinfra` | DeepInfra | `inferencia` | `openai_chat_completions` | `openai_compatible` | `https://api.deepinfra.com/v1/openai` |
| 13 | `cerebras` | Cerebras Inference | `inferencia` | `openai_chat_completions` | `openai_compatible` | `https://api.cerebras.ai/v1` |
| 14 | `sambanova` | SambaNova Cloud | `inferencia` | `openai_chat_completions` | `openai_compatible` | `https://api.sambanova.ai/v1` |
| 15 | `baseten` | Baseten | `inferencia` | `openai_chat_completions` | `openai_compatible` | `https://inference.baseten.co/v1` |
| 16 | `nebius` | Nebius AI Studio | `inferencia` | `openai_chat_completions` | `openai_compatible` | `https://api.studio.nebius.com/v1` |
| 17 | `huggingface` | Hugging Face Inference Providers | `inferencia` | `openai_chat_completions` | `openai_compatible` | `https://router.huggingface.co/v1` |
| 18 | `openrouter` | OpenRouter | `agregador` | `openai_chat_completions` | `openai_compatible` | `https://openrouter.ai/api/v1` |
| 19 | `vercel-ai-gateway` | Vercel AI Gateway | `agregador` | `openai_chat_completions` | `openai_compatible` | `https://ai-gateway.vercel.sh/v1` |
| 20 | `perplexity` | Perplexity (Sonar) | `adicional` | `openai_chat_completions` | `openai_compatible` | `https://api.perplexity.ai` |
| 21 | `qwen` | Qwen / Alibaba DashScope | `adicional` | `openai_chat_completions` | `openai_compatible` | `https://dashscope-intl.aliyuncs.com/compatible-mode/v1` |
| 22 | `moonshot` | Moonshot AI (Kimi) | `adicional` | `openai_chat_completions` | `openai_compatible` | `https://api.moonshot.ai/v1` |
| 23 | `zai` | Z.ai / Zhipu GLM | `adicional` | `openai_chat_completions` | `openai_compatible` | `https://api.z.ai/api/paas/v4` |
| 24 | `minimax` | MiniMax | `adicional` | `openai_chat_completions` | `openai_compatible` | `https://api.minimax.io/v1` |
| 25 | `azure-openai` | Microsoft Foundry / Azure OpenAI | `empresarial` | `azure_openai` | `requiere_config_empresarial` | `null` (recurso editable) |
| 26 | `amazon-bedrock` | Amazon Bedrock (Converse / Runtime) | `empresarial` | `aws_bedrock_iam` | `requiere_config_empresarial` | `null` (región / IAM) |
| 27 | `google-vertex` | Google Vertex AI | `empresarial` | `google_vertex_oauth` | `requiere_config_empresarial` | `null` (proyecto / OAuth) |
| 28 | `cloudflare-workers-ai` | Cloudflare Workers AI | `empresarial` | `cloudflare_workers_ai` | `requiere_config_empresarial` | `https://api.cloudflare.com/client/v4` |
| 29 | `ollama` | Ollama (Local) | `local` | `openai_chat_completions` | `local_autohospedado` | `http://127.0.0.1:11434/v1` |
| 30 | `lm-studio` | LM Studio (Local) | `local` | `openai_chat_completions` | `local_autohospedado` | `http://127.0.0.1:1234/v1` |
| 31 | `vllm` | vLLM Autohospedado | `local` | `openai_chat_completions` | `local_autohospedado` | `http://127.0.0.1:8000/v1` |
| 32 | `nvidia-nim` | NVIDIA NIM Autohospedado | `local` | `openai_chat_completions` | `local_autohospedado` | `http://127.0.0.1:8000/v1` |
| 33 | `custom` | Proveedor Personalizado (OpenAI-Compatible) | `personalizado` | `openai_chat_completions` | `personalizado` | `null` (editable obligatorio) |
