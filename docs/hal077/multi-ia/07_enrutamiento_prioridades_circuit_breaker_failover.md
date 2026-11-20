# 07 — Enrutamiento, Prioridades, Concurrencia, Circuit Breaker y Failover (`HAL-077`, Bloque B7)

**Archivo principal:** [orquestador-proveedores-ia.service.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/orquestador-proveedores-ia.service.ts)

---

## 1. Mecanismos de Resiliencia y Control

- **Serialización por organización (`ejecutarEnMutexOrganizacion`) y control de concurrencia (`reservasEnVueloPorCred`):** verifica presupuestos, límites y concurrencia máxima de forma atómica antes de despachar tráfico externo.
- **Circuit Breaker por credencial (`circuitBreakerPorCred` / `actualizarCircuitBreaker`):**
  - Estados `'cerrado' | 'abierto' | 'semiabierto'`.
  - Tras `3` fallos transitorios consecutivos (`fallos >= 3`), abre el circuito por `30,000 ms` (`abiertoHastaMs = Date.now() + 30000`) evitando tormentas de reintentos hacia una credencial degradada.
  - Respeta cabecera `Retry-After` y ventanas de enfriamiento tras `429` / `402` / timeouts de red.
- **Política estricta de failover cruzado (`permitirFailoverHaciaOtrosProveedores`):**
  - Si `permitirFailoverHaciaOtrosProveedores === true`: ante error transitorio o cuota agotada en Prioridad #1 (p. ej. `nvidia` con `SIM-RATELIMIT-NVIDIA-01`), conmuta de forma segura a la siguiente credencial habilitada (`groq` P2).
  - Si `permitirFailoverHaciaOtrosProveedores === false`: bloquea cualquier salto hacia otros proveedores externos aunque existan credenciales sanas habilitadas, degradando directamente al **Modo A determinístico local** con motivo sanitizado explícito.

---

## 2. Evidencia Verificada en Playwright (`resumen_hal077_multiai.json`)

- **`B-FAILOVER-ON`:** Prioridad #1 NVIDIA (`SIM-RATELIMIT-NVIDIA-01`, `permitirFailoverHaciaOtrosProveedores: true`) → P2 Groq (`llama-3.3-70b-versatile`) respondió `"Respondido por Groq (llama-3.3-70b-versatile)"` → **PASS**.
- **`B-FAILOVER-OFF`:** Actualizada P1 con `permitirFailoverHaciaOtrosProveedores: false` → `"No conmutó a Groq; degradación local (Failover entre proveedores bloqueado por política de la credencial; se respondió mediante consulta local.)"` (`modoRespuesta == 'deterministico_local'`) → **PASS**.
- **Regresión `hal073` Grupos E01–E05 / E07 y `v09` D01–D03:** todos aprobados al 100 %.
