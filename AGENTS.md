# Guía para Agentes y Continuidad de Desarrollo

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América
**Repositorio:** `https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO`
**Última actualización:** 1 de diciembre de 2026
**Directrices Permanentes de Arquitectura, Gobierno, Seguridad, Pruebas y Continuidad para Agentes de IA**

---

## 1. Reglas Fundamentales de Arquitectura

1. **Monolito Modular con Arquitectura Limpia:**
   - Proyectos en el workspace:
     - `gestion-operativa-api`: NestJS 10 + TypeScript (Capas de Dominio, Aplicación, Infraestructura y Presentación). Prefijo `/api/v1`, puerto local `4000`. Incluye `InteligenciaEspacialService` (M03), `IntegracionesIaModule` / `OrquestadorProveedoresIaService` (Multi-IA AES-256-GCM) y `AsistenteLogisticoModule` (solo lectura).
     - `gestion-operativa-web`: Next.js 15 App Router + React 19 + TypeScript + TailwindCSS / variables CSS semánticas. Puerto local `3000`. Prohibido ejecutar `next build` mientras `next dev` permanezca activo (`HAL-071`).
     - `Base_Datos_Gestion_Operativa_v06`: PostgreSQL 17 en Docker Compose (puerto local `5433`, BD `gestion_operativa`), migraciones SQL versionadas (`01` a `15` registradas en `manifiesto.json`, más propuestas futuras en `propuestas_migracion/`), Row-Level Security (RLS) y separación de roles (`ejecucion_autenticacion` y `ejecucion_operativa`).
     - `gestion-operativa-movil`: Expo / React Native (Fase futura aún no iniciada en el repositorio; no declararla implementada).
2. **Nomenclatura Obligatoria en Español:**
   - Tablas y columnas: `snake_case` (ej. `movimientos_inventario`, `cantidad_disponible`).
   - Clases e interfaces: `PascalCase` (ej. `MovimientoInventario`, `RepositorioMovimientosInventario`).
   - Métodos y variables: `camelCase` (ej. `registrarIngresoMercancia()`, `cantidadDisponible`).
   - Identificadores técnicos sin tildes ni `ñ` (usar `anio`, `tamano`, `contrasena`). Interfaz, textos visibles y datos en español correcto UTF-8.
3. **Política Reconciliada de Datos Reales vs. Fixtures de Prueba Controlados:**
   - **Entorno operativo / código de aplicación:** Prohibido sembrar usuarios demo, almacenes falsos, saldos inventados o fallbacks silenciosos en memoria. Los estados vacíos deben reflejar la ausencia real de datos.
   - **Entorno de pruebas automatizadas (Playwright):** Se permite exclusivamente la creación de registros de prueba explícitamente identificados (prefijos `TEST-PW-*`, `ALM-PW-*`) dentro de ejecuciones controladas de Playwright a través de los flujos reales de la aplicación o API, manteniendo trazabilidad completa y sin mezclar datos de prueba con datos operativos reales ni eludir reglas de negocio.
4. **Alcance de Módulos M05, M07 y M08:**
   - **M07 (Clave SOL) y M08 (Simplificadas):** Pantallas informativas de estado «Pendiente de implementación» sin CRUD, tablas ni almacenamiento de credenciales.
   - **M05 (Expedientes SUNAT):** Alcance de control interno; no desarrollar integraciones automáticas externas con servicios de SUNAT sin instrucción expresa.
5. **Auditoría, Seguridad y Notificaciones Integrales:**
   - Todo cambio en base de datos es auditado transaccionalmente en `seguridad.eventos_auditoria` con diffs JSONB y redacción automática de secretos (`[REDACTADO]`).
   - La bandeja de salida de notificaciones utiliza el patrón Outbox transaccional (`operacion.eventos_pendientes_notificacion`).
   - **Prohibición de Exposición de Secretos:** Jamás escribir contraseñas en texto plano, hashes, cookies, llaves de cifrado ni tokens en archivos de código versionado, scripts de prueba ni documentación (`HANDOFF.md`, `guia-ejecucion-local.md`, etc.). Usar siempre variables de entorno (`SGO_ADMIN_EMAIL`, `SGO_ADMIN_PASSWORD`, `SGO_IA_MASTER_KEY`, `SGO_IA_MASTER_KEY_FILE`) o el archivo ignorado por Git `Base_Datos_Gestion_Operativa_v06/secretos/llave-maestra-ia.txt`. `CifradoCredencialesUtil` no debe contener claves fallback embebidas.

---

## 2. Decisiones Funcionales Irreversibles (Prohibido Revertir)

1. **M06 Sin Indicadores KPI:**
   - **M06 (`/archivo-documental`) NO DEBE CONTENER INDICADORES KPI NI TARJETAS ESTADÍSTICAS SUPERIORES** (`Total de Expedientes`, `Archivados en Físico`, `Pendientes`, `Traspasos` ni equivalentes). Esta funcionalidad fue retirada definitivamente por decisión funcional expresa. Ninguna referencia en prototipos o capturas históricas autoriza su restauración.
2. **Integridad de Inventario, Estiba y CAD (M03):**
   - Solo se permite registrar o reubicar mercancía dentro de zonas configuradas con función `estiba` válida (reglas RN-01 a RN-10).
   - Los cuadrantes con mercancía activa están protegidos en frontend y backend (RN-08): no pueden eliminarse ni convertirse a pasillo o espacio sin función mientras mantengan stock activo.
   - La cantidad de bultos/unidades es independiente del número de cuadrantes ocupados (prohibido asumir `1 bulto = 1 celda`).
   - **Liberar cuadrantes CAD** (retirar celdas de una zona operativa) es un proceso distinto de **liberar cuadrantes de inventario** (desocupar celdas por salida o reubicación física).
   - **Desacople documental en salidas (COR-08):** Agotar el saldo físico a `0` en M03 libera las celdas pero **no** muta destructivamente el estado de custodia del expediente en M06 a `traspaso`.
3. **Ocupación Permanente vs. Localización GPS Temporal:**
   - La capa física del lienzo operativo 2D debe mostrar siempre las celdas ocupadas en color ámbar/naranja (`#efb151`) de forma independiente al resaltado azul temporal de localización GPS y conservarse tras cerrar el GPS o recargar con `F5`.
4. **Herramienta Exclusiva de Pruebas Funcionales: Playwright:**
   - Todas las pruebas funcionales, E2E, de integración UI/API y de regresión deben ejecutarse **exclusivamente mediante Playwright** en navegador Chromium real con interacciones de usuario reales. Prohibido usar `window.__m03` o `page.evaluate()` para mutar estados internos de React y fingir interacciones, o sustituir pruebas funcionales por scripts aislados con `requests`.
5. **Protección de PostgreSQL:**
   - Prohibido ejecutar `docker compose down -v`, `TRUNCATE`, limpiezas masivas o migraciones destructivas sin respaldo previo verificado y autorización expresa del usuario. Conservar siempre cuentas, credenciales, roles, permisos y organizaciones.
6. **Inteligencia Espacial M03 (`HAL-072` V09):**
   - Mantener estrictamente separados el modelo geométrico CAD continuo y el modelo operativo (`0,50 × 0,50 m = 0,25 m²`, preservando `53,90 m²` CAD vs `49,00 m²` / `196` celdas en `Franja Superior de Estiba SC`) y la herramienta de medición CAD `#modeMeasure` en modo solo lectura.
7. **Exclusividad Administrativa Multi-IA (`HAL-072` V09):**
   - Únicamente usuarios con rol `Administracion` / `Administrador` (o permiso `transversal: configurar`) pueden listar, registrar, editar, reordenar prioridades `1..N`, probar o revocar credenciales de IA, límites y bitácoras; **`Gerencia` sin rol de administración y los demás roles permanecen bloqueados (`HTTP 403`)**. No inventar saldos externos cuando el proveedor no los expone (`"Saldo externo no disponible para consulta automática"`).
8. **Asistente Logístico «Los Andes» en Solo Lectura (`HAL-072` V09):**
   - El Asistente nunca modifica inventario, zonas, expedientes ni credenciales; distingue explícitamente ubicación física activa (`saldo > 0`) frente a historial post-salida completa y opera con degradación automática a Modo A determinístico local sin exponer llaves ni facturación a operadores.
9. **Versión Estable Canvas CAD V11 (`canvas-v11-hal078.2`) y Regresión Obligatoria (`HAL-078`–`HAL-081`):**
   - `MotorCapasV11` es el único motor operativo (`#v4MapCanvas` y `#floorCanvas`); prohibido reintroducir renderizadores duales V10 o mutar datos físicos al optimizar visualización. Toda nueva funcionalidad debe preservar íntegramente las suites Playwright de Canvas V11 (`10×10 cm`, `EXCLUDE USING gist`, anclaje subpíxel, `59.88 FPS` hasta `1M`, `ft_p95 <= 16.80 ms`) y la integridad M03–M06.

---

## 3. Gestión de Git, Versión Estable y Estrategia de Evolución Continua

- **Versión estable de referencia en GitHub:** Tag anotado **`canvas-v11-hal078.2`** sobre la rama **`feature/m03-canvas-v11-migracion-integral-hal078`** (sucesora de `feature/hal077-zoom-marcado-multiai-v01` / `9763368`).
- **Estrategia oficial de ramas para futuras implementaciones:**
  - `main`: código oficialmente aprobado y listo para producción.
  - `develop`: integración de nuevas funcionalidades a partir de la versión estable vigente.
  - `feature/*`: desarrollo aislado de nuevas funcionalidades.
  - `fix/*`: correcciones específicas planificadas.
  - `hotfix/*`: correcciones urgentes originadas sobre producción.
  - `Tags` anotados (`canvas-v11-hal078.2`, etc.): versiones estables verificadas y puntos de recuperación inmutables.
- **Entornos aislados obligatorios:** mantener estrictamente separados desarrollo (`*_pruebas`), certificación Playwright (clones efímeros descartables) y producción (`gestion_operativa`). No ejecutar la Migración 18 (ni propuestas `16`/`17`) ni fusionar a `main` sin autorización expresa.
- **Ramas previas consolidadas:** `perf/ui-ux-fluidez-sistema-v08`, `feature/m03-multi-almacen-cuadrantes-pisos-v05`, `feature/lay01-fundacion-shell`, `feature/lay02-06-deposito-plano`, `feature/lay07-08-deposito-inventario`, `feature/m00-finanzas`, `feature/m01-gastos`, `feature/m02-asistencia`, `feature/m04-acceso`, `feature/m05-expedientes`, `feature/m06-archivo`, `feature/ui-ux-v07-design-system-pro`, `fix/m03-m06-estabilidad-post-v07-v01`, `feature/m03-inteligencia-espacial-asistente-v09`, `feature/m03-cuadricula-precision-canvas-v10`, `feature/m03-canvas-cad-optimizado-v11`, `feature/hal077-zoom-marcado-multiai-v01`.
- Prohibido ejecutar `git reset --hard`, `git clean -fd`, `git restore .`, `--force` push, ni descartar trabajo local o crear ramas innecesarias sin verificar compatibilidad.
- Realizar commits atómicos y descriptivos en español. No ejecutar `git push` sin verificar previamente compilación, pruebas pertinentes, ausencia de secretos/respaldos y actualización documental.

---

## 4. Política Obligatoria de Documentación, Trazabilidad y Continuidad Incremental

> **REGLA PERMANENTE:** Toda modificación funcional, técnica, visual (UX/UI/CSS), estructural, de base de datos, contratos API, reglas de negocio, permisos, pruebas o seguridad debe acompañarse obligatoriamente de la actualización de los archivos de documentación, trazabilidad y continuidad afectados. **La documentación forma parte indivisible del cambio.**

### 4.1 Ciclo Obligatorio de Trabajo en Cada Sesión

Aplicar sin excepción en cada incremento:

**`ANALIZAR → IMPLEMENTAR → PROBAR → ACTUALIZAR TRAZABILIDAD → ACTUALIZAR HANDOFF → VERIFICAR ESTADO → ENTREGAR RESULTADO`**

### 4.2 Antes de Cada Modificación
1. Leer `AGENTS.md` y revisar el resumen vigente en `HANDOFF.md`.
2. Comprobar el estado de Git (`git status`, rama activa, últimos commits y diffs locales).
3. Consultar la documentación funcional y técnica afectada (`estado-implementacion.md`, `matriz-trazabilidad.md`, `registro-hallazgos.md`).
4. Identificar requisitos relacionados, decisiones irreversibles (Sección 2) y dependencias.
5. Determinar de antemano qué archivos de documentación deberán actualizarse.

### 4.3 Durante la Implementación
1. Registrar nuevos incidentes o decisiones técnicas en `registro-hallazgos.md` conforme aparezcan.
2. Respetar las decisiones funcionales vigentes y no eliminar información histórica de los documentos.
3. Relacionar cada cambio con su requisito o caso de uso en `matriz-trazabilidad.md`.
4. Conservar evidencias verificables de compilación y pruebas Playwright.
5. **Diferenciar estrictamente entre funcionalidad implementada en código y funcionalidad validada mediante pruebas.**

### 4.4 Después de Cada Cambio Coherente y Antes de Cada Commit
Actualizar los documentos afectados inmediatamente después de cada cambio coherente (no posponerlo hasta el final de sesiones largas). Antes de confirmar cualquier commit o declarar finalizada una tarea, comprobar que:
- El código compila sin errores (`tsc --noEmit` / `build`).
- Las pruebas Playwright pertinentes fueron ejecutadas o sus limitaciones/bloqueos reales quedaron expresamente documentados.
- `registro-hallazgos.md` refleja el estado real y archivos involucrados.
- `matriz-trazabilidad.md` refleja los cambios de extremo a extremo.
- `estado-implementacion.md` distingue con precisión lo `Validado` de lo `Implementado sin validar` o `Pendiente`.
- `HANDOFF.md` contiene la fecha real, commit base, cambios realizados y punto exacto de continuidad.
- No existen contraseñas, tokens ni secretos en los archivos modificados.

### 4.5 Después del Commit
- Si la documentación se incluye en el mismo commit atómico, mantener sincronizados el alcance y estado sin crear commits artificiales solo para repetir el hash; en la siguiente actualización de `HANDOFF.md` reflejar siempre el último hash confirmado.

---

## 5. Responsabilidad Exacta de Cada Documento de Gobierno

| Archivo | Responsabilidad Definida y Contenido Obligatorio |
|---|---|
| `AGENTS.md` | Reglas permanentes de arquitectura, convenciones, seguridad, restricciones funcionales, pruebas, protección de datos y política de documentación entre sesiones. No usar como bitácora diaria. |
| `HANDOFF.md` | Continuidad inmediata entre sesiones. Debe mantener en su encabezado un resumen actualizado con: fecha, rama activa, último commit conocido, estado actual, última tarea ejecutada, archivos modificados, cambios sin commit, tabla consolidada por módulo/sistema, errores conocidos, pruebas ejecutadas/pendientes, decisiones pendientes y próxima acción concreta, conservando el historial debajo. |
| `estado-implementacion.md` | Estado verificable de cada módulo y funcionalidad usando la taxonomía estricta: `No iniciado`, `En análisis`, `En implementación`, `Implementado sin validar`, `En pruebas`, `Validado`, `Bloqueado`, `Descartado o retirado`. Prohibido marcar como `Validado` sin evidencia real. |
| `registro-hallazgos.md` | Bitácora técnica numerada (`HAL-XXX`) con fecha, módulo, descripción, evidencia, causa raíz, impacto, solución, archivos involucrados, prueba de verificación, estado y commit relacionado. Conservar historial si se reabre. |
| `matriz-trazabilidad.md` | Relación de extremo a extremo: `Requisito → Caso de uso → Interfaz → API → Regla de negocio → Datos → Permisos → Auditoría → Pruebas → Estado`. Incluye el registro explícito de funcionalidades retiradas (`Descartado / Retirado`). |
| `analisis-previo.md` | Diagnósticos arquitectónicos, evaluación de impacto, supuestos y decisiones técnicas previas a cambios estructurales. |
| `cobertura-auditoria.md` | Catálogo de tablas de PostgreSQL, triggers de auditoría, caminos de escritura, redacción de secretos y control transaccional. Actualizar ante cualquier cambio de esquema o permisos. |
| `guia-ejecucion-local.md` | Requisitos, variables de entorno (sin secretos en texto plano), puertos, contenedores Docker, migraciones, arranque de API/Web y ejecución de suites Playwright. |
| `Documento_Maestro_Gestion_Operativa.md` | Alcance funcional rector del sistema. Actualizar puntualmente cuando una decisión aprobada cambie el alcance o retire una funcionalidad. |
| `auditoria_integral.md` | Antecedentes de auditoría correctiva M03–M06 y matriz de pruebas Playwright (P01–P75). Distinguir secciones ya atendidas de validaciones aún pendientes. |

---

## 6. Matriz de Actualización Documental Obligatoria por Tipo de Cambio

| Tipo de cambio | Documentación que debe revisarse y actualizarse obligatoriamente |
|---|---|
| **Nueva funcionalidad** | `estado-implementacion.md`, `matriz-trazabilidad.md`, `HANDOFF.md`, especificación funcional aplicable |
| **Corrección de bug** | `registro-hallazgos.md`, `estado-implementacion.md`, `HANDOFF.md`, scripts/evidencias de pruebas |
| **Mejora UX/UI o CSS** | `estado-implementacion.md`, `matriz-trazabilidad.md` (interfaz), `HANDOFF.md` |
| **Cambio de regla de negocio** | `Documento_Maestro_Gestion_Operativa.md`, `matriz-trazabilidad.md`, `estado-implementacion.md`, `HANDOFF.md` |
| **Cambio de contrato API** | `matriz-trazabilidad.md`, `estado-implementacion.md`, `HANDOFF.md` |
| **Cambio de PostgreSQL / Migración** | `matriz-trazabilidad.md`, `cobertura-auditoria.md`, `manifiesto.json`, `estado-implementacion.md`, `HANDOFF.md` |
| **Cambio de permisos / RBAC / RLS** | `matriz-trazabilidad.md`, `cobertura-auditoria.md`, `estado-implementacion.md`, `HANDOFF.md` |
| **Funcionalidad retirada / descartada** | `AGENTS.md` (si es permanente), `Documento_Maestro_Gestion_Operativa.md`, `matriz-trazabilidad.md`, `estado-implementacion.md`, `registro-hallazgos.md`, `HANDOFF.md` |
| **Prueba añadida o corregida** | `estado-implementacion.md`, `matriz-trazabilidad.md`, `guia-ejecucion-local.md` (si aplica), `HANDOFF.md` |
| **Cambio de entorno o puertos** | `guia-ejecucion-local.md`, `.env.example`, `HANDOFF.md` |
| **Cambio de arquitectura** | `AGENTS.md`, `analisis-previo.md`, `matriz-trazabilidad.md`, `HANDOFF.md` |

---

## 7. Gestión de Funcionalidades Retiradas

Cuando una funcionalidad sea eliminada, desactivada o reemplazada por decisión del usuario:
1. Identificar y retirar sus componentes visuales, estados y dependencias exclusivas sin dañar servicios compartidos.
2. Preservar los datos históricos en PostgreSQL cuando corresponda.
3. Actualizar `Documento_Maestro_Gestion_Operativa.md`, `matriz-trazabilidad.md` y `estado-implementacion.md` marcando explícitamente su estado como `Descartado o retirado`.
4. Actualizar las suites de Playwright para verificar que la funcionalidad retirada no reaparezca (ej. aserción de `0` tarjetas KPI en M06).
5. Documentar la decisión en `AGENTS.md` y `registro-hallazgos.md` para impedir su reimplementación accidental en futuras sesiones.
