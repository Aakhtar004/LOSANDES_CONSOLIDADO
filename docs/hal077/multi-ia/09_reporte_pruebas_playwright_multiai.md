# 09 — Reporte de Pruebas Playwright Bloque B (`Centro Multi-IA`, `HAL-077`)

**Suite ejecutada:** [tests_playwright_hal077_centro_multiai.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal077_centro_multiai.py)  
**Resultado tras el último cambio (`47f5f42`):** `Exit Code 0` (`10/10` bloques APROBADOS, `'gemini 1'` INTACTA)  
**Evidencias:** [resumen_hal077_multiai.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/multi-ia/evidencias/resumen_hal077_multiai.json), [multiia_nvidia_validada.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/multi-ia/evidencias/multiia_nvidia_validada.png), [multiia_modelos_auditoria.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/multi-ia/evidencias/multiia_modelos_auditoria.png)

---

## 1. Matriz de Pruebas `HAL-077` Centro Multi-IA (`10/10 PASS`)

| Código | Prueba Ejecutada | Resultado | Detalle Observado |
|---|---|---|---|
| `B-CAT` | `AIProviderRegistry >= 33 proveedores` | **PASS** | `33 proveedores cargados` |
| `B-MISMATCH` | Alerta desajuste NVIDIA vs Anthropic sin sobrescritura | **PASS** | `Selector permaneció en anthropic y validación bloqueada` |
| `B-NVIDIA` | Registro + `F5` de NVIDIA API Catalog / NIM | **PASS** | `Validada: Conexión verificada correctamente con NVIDIA. 3 modelos compatibles disponibles. — Saldo externo no disponible` |
| `B-CROSS` | Aislamiento estricto cruzado Anthropic vs NVIDIA | **PASS** | `Desajuste de proveedor detectado: esta clave controlada corresponde a NVIDIA y no coincide con ANTHROPIC (HTTP 401 simulado).` |
| `B-MULTI` | Registro universal (`Groq`, `OpenRouter`, `Ollama local`) + validación Azure | **PASS** | `Todos validados y persistidos tras F5` (Azure sin `deployment` rechazado con `valido=False`, error de `deployment`) |
| `B-MANUAL` | Catálogo vacío remoto (`SIM-EMPTY-CATALOG-CUSTOM-01`) + modelo manual | **PASS** | `mi-modelo-manual-70b persistido` tras recarga `F5` |
| `B-SSRF` | Rechazo estricto Anti-SSRF (`6` vectores) | **PASS** | Metadata (`169.254.169.254`), loopback `127.0.0.1` sin permiso, IPv6 `[fd00::1]`, `file://`, header `Host` y host local en cloud bloqueados con `HTTP 400` |
| `B-FAILOVER-ON` | Failover autorizado NVIDIA (`SIM-RATELIMIT-*`) → Groq | **PASS** | `Respondido por Groq (llama-3.3-70b-versatile)` |
| `B-FAILOVER-OFF` | Bloqueo estricto de failover no autorizado | **PASS** | `No conmutó a Groq; degradación local (Failover entre proveedores bloqueado por política de la credencial; se respondió mediante consulta local.)` |
| `B-RBAC` | RBAC `403` estricto + Asistente solo lectura sin fuga | **PASS** | `Operador bloqueado en 403 y asistente solo lectura verificado` (`0` claves en JSON y DOM) |

---

## 2. Integridad Post-Prueba en PostgreSQL (`operacion.configuraciones_ia_organizacion`)

Verificada mediante `psql` tras concluir toda la batería:

- `google`: `habilitado = t`, `mascara_visible = AQ.…••••••••0rQg`, `estado_conexion = validado`.
- `anthropic` y `openai`: `habilitado = f`, `estado_conexion = sin_configurar`.
