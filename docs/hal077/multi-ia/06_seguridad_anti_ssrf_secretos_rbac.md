# 06 — Seguridad: Anti-SSRF, Redacción de Secretos, Cifrado y RBAC (`HAL-077`, Bloque B6)

**Archivos:** [seguridad-endpoint-ia.util.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/seguridad-endpoint-ia.util.ts), [integraciones-ia.service.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/integraciones-ia.service.ts), [proveedores-ia.adaptadores.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/proveedores-ia.adaptadores.ts)

---

## 1. Blindaje Anti-SSRF Fail-Closed

`SeguridadEndpointIaUtil` aplica dos niveles complementarios en endpoints personalizados y peticiones externas (`peticionHttpsJson`):

1. **Validación estructural síncrona (`validarEstructuraEndpointSeguroIa`):**
   - Solo permite `https:`, o `http:` únicamente si es host loopback literal **y** el proveedor permite host local (`permiteHostLocal`) con autorización explícita (`permitirHostLocal: true`).
   - Rechaza esquemas `file://`, `javascript:`, `ftp:`, etc., credenciales embebidas en URL, hosts metadata (`169.254.169.254`, `metadata.google.internal`), sufijos `.internal`/`.local` e IPs privadas/reservadas IPv4 e IPv6 (incluyendo corchetes `[fd00::1]`).
   - Corre obligatoriamente antes de verificar parámetros faltantes (p. ej. `azure-openai` sin `deployment`), garantizando que ningún vector SSRF evada el rechazo `HTTP 400`.
2. **Resolución DNS anti-rebinding (`validarEndpointSeguroIa`):**
   - Resuelve todos los registros A/AAAA mediante `dns.promises.lookup(host, { all: true })` y rechaza si alguna IP resuelta pertenece a rangos privados o falla la verificación segura.
   - `peticionHttpsJson` deshabilita redirecciones automáticas (`maxRedirects: 0` / bloqueo `3xx`) y limita respuestas a `5 MB`.

---

## 2. Sanitización de Cabeceras, Cifrado y Redacción de Secretos

- **`sanitizarHeadersPersonalizados`:** bloquea `Host`, `Authorization`, `Cookie`, `Set-Cookie`, `X-Forwarded-*` y cabeceras de control/proxy arbitrarias.
- **`redactarSecretosTexto`:** oculta claves (`sk-...`, `nvapi-...`, `AIza...`, `gsk_...`), tokens Bearer y query params `?key=...` en mensajes de error, auditoría y telemetría.
- **Almacenamiento cifrado AES-256-GCM:** llave maestra externa en `Base_Datos_Gestion_Operativa_v06/secretos/llave-maestra-ia.txt` (`SGO_IA_MASTER_KEY` / `SGO_IA_MASTER_KEY_FILE`), cero claves en texto plano y cero llaves en navegador.

---

## 3. RBAC Estricto y No Exposición en Asistente

- Administración exclusiva para rol `Administracion` / `Administrador` (o permiso `transversal: configurar`).
- Verificado en `B-SSRF` (**6/6 vectores bloqueados con HTTP 400**: metadata cloud, loopback sin permiso, IPv6 ULA `[fd00::1]`, `file://`, header `Host`, y host local en proveedor cloud nativo `nvidia`) y `B-RBAC` (Operador bloqueado con **HTTP 403** en listado y creación, Asistente en **Solo lectura** sin fugas `SIM-` o `nvapi-`).
