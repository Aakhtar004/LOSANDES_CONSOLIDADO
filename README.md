# Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)

**Versión estable de referencia:** `canvas-v11-hal078.2` (tag anotado en rama `feature/m03-canvas-v11-migracion-integral-hal078`)  
**Rama de despliegue VPS vigente (`HAL-082`–`HAL-084`):** `feature/despliegue-vps-empaquetado-seguridad-hal082` (`deploy/` y `docs/despliegue-vps/`, desplegado y validado en `https://losandesc.sytes.net` bajo Alternativa B)  
**Repositorio:** `https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO`  
**Fecha de consolidación:** 1 de diciembre de 2026 *(nota de continuidad VPS y FASE 0 actualizada al 18 de diciembre de 2026)*

---

## 1. Arquitectura Vigente

Monolito modular estructurado bajo Arquitectura Limpia (Dominio, Aplicación, Infraestructura y Presentación):

- **`gestion-operativa-web`** (`Next.js 15` App Router + `React 19` + `TypeScript` + Tailwind CSS / Design System V07, puerto `3000`):
  - **Motor único Canvas CAD V11** (`gestion-operativa-web/src/compartido/canvas-v11/`) operando `#v4MapCanvas` (Plano & Cuadrantes) y `#floorCanvas` (Diseñador CAD) con coordenadas métricas exactas, precisión real **`10 × 10 cm`**, agregación visual LOD, mosaicos LRU `32×32`, pintura incremental en paneo, zoom anclado subpíxel (`<= 0,0004 px`) y HUD diagnóstico (`#btnToggleV11Hud`, oculto por defecto).
- **`gestion-operativa-api`** (`NestJS 10` + `TypeScript`, prefijo `/api/v1`, puerto `4000`):
  - Módulos `M00`–`M06` completos, `InteligenciaEspacialService` (DP 2D / BFS y métricas reales `10 cm`), `IntegracionesIaModule` / `OrquestadorProveedoresIaService` (cifrado `AES-256-GCM` exclusivo de Administración) y `AsistenteLogisticoModule` (solo lectura).
- **`Base_Datos_Gestion_Operativa_v06`** (`PostgreSQL 17` en Docker Compose, puerto `5433`):
  - Migraciones oficiales **`01` a `15`** aplicadas y registradas en `manifiesto.json`, Row-Level Security (RLS), roles en cascada `conexion_autenticacion` / `conexion_operativa` (`LOGIN NOINHERIT`) → `ejecucion_autenticacion` / `ejecucion_operativa` (`NOLOGIN` vía `SET ROLE`), auditoría JSONB con redacción `[REDACTADO]` (`seguridad.eventos_auditoria`) y bandeja Outbox transaccional.
  - **Propuestas DDL en `Base_Datos_Gestion_Operativa_v06/propuestas_migracion/` (no ejecutadas en `gestion_operativa`):** `16` (Multi-IA/Espacial V09), `17` (Proveedores Universales `HAL-077`) y `18` + `18.rollback` (Microceldas `10×10 cm` `HAL-078` con `btree_gist`, `intarray` y `EXCLUDE USING gist`, validada en el clon aislado `gestion_operativa_hal078_pruebas`).
- **`benchmarks/renderizadores-1m`** (`Vite`, puerto `5174`): Banco de estrés gráfico de `25,000` a `1,000,000` de microceldas (`10×10 cm`), con tiling `8×8` (`125×125`), `LOD 0..3` y `Uint8Array`.
- **`deploy/` y `docs/despliegue-vps/`** *(rama `feature/despliegue-vps-empaquetado-seguridad-hal082`, `HAL-082`–`HAL-084`)*: Dockerfiles multi-etapa (`node:22-bookworm-slim`), `compose.production.yml` (**Alternativa B**: compilación secuencial en VPS), Nginx TLS + `snippets/seguridad-losandes.conf`, unidades `systemd`, scripts operativos y guía maestra [`GUIA_DESPLIEGUE_VPS_PRODUCCION.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_DESPLIEGUE_VPS_PRODUCCION.md) (`v2.1.0`).
- **`gestion-operativa-movil`:** Fase futura aún no iniciada (Expo / React Native).

---

## 2. Funcionalidades Completadas (Hasta `HAL-078.2`)

- **M00–M05:** Ingresos y egresos financieros (`M00`), gastos con segregación anti auto-aprobación (`M01`), asistencia laboral (`M02`), control de acceso en garita (`M04`) y control interno de expedientes SUNAT (`M05`). `M07` y `M08` permanecen como pantallas informativas.
- **M03 + Diseñador CAD + Inteligencia Espacial (`HAL-056`–`HAL-080`):**
  - Complejo unificado `ALM-LOA-COMPLEJO` (`59 × 71 m`, `2` pisos, `32` zonas activas en configuración base) más almacenes `A`, `B`, `C` y `D`.
  - Reglas de estiba `RN-01..RN-10` (protección `RN-08` ante stock activo, pasillos/puertas bloqueados), diferenciación geométrica CAD (`53,90 m²`) vs. retícula operativa (`49,00 m²` / `196` celdas en `Franja Superior de Estiba SC`) y regla de medición `#modeMeasure` en solo lectura.
  - Persistencia transaccional **`10 × 10 cm`** en máscara de `25` bits (`mascara_subceldas`, `resolucion_cm`), coexistencia multi-lote dentro de un mismo cuadrante `0,50 m` sin solapamiento (`EXCLUDE USING gist` + `pg_advisory_xact_lock`), salidas parciales bit a bit y reubicaciones multi-piso (`Piso Destino *`).
- **M06 Archivo Documental:** Integración bidireccional M03 ↔ M06 (`informacion_general_ingresos`), extracción PDF con exclusión de ítems comerciales, iconografía de flujo (`↓` / `↓ ↑` / `↑`), desacople documental `COR-08` (saldo `0` no muta a `traspaso`) y **ausencia irreversible de tarjetas KPI** (`0` tarjetas).
- **Centro Multi-IA & Asistente Logístico «Los Andes»:** `AIProviderRegistry` (`33` proveedores), bóveda cifrada exclusiva para Administración (`HTTP 403` para Operadores y Gerencia), Circuit Breaker, Anti-SSRF, failover y Asistente conversacional en solo lectura.

---

## 3. Resultados Certificados (`HAL-078` → `HAL-078.2`)

- **Banco `1,000,000` posiciones (`:5174`, `n = 5`):** `59.88 FPS p50` tanto en reposo (`12.00 → 59.88 FPS`, `143,583 → 0` `fillRect`/frame, CPU `94.18 % → 3.64 %`) como en interacción continua (`p5: 12.90 → 59.88 FPS`, promedio `8.53` draws `-99.97 %`).
- **Plano real M03 (`:3000`, `ALM-LOA-COMPLEJO`):** Zoom continuo `ft_p95: 1,308.11 → 16.80 ms` (`-98.72 %`, error de anclaje `<= 0,0004 px`), Pan `@150 %` `rebuild: 178.60 → 0.02 ms`, cambio `Piso 1 ↔ Piso 2` `ft_p95: 189.98 → 16.80 ms` (`4` hits / `0` misses) con preservación exacta de colores (`veloAzul = 0`).
- **Playwright (`4/4` suites APROBADAS en clon efímero eliminado):** `tests_playwright_hal078_2_optimizacion_v11.py` (`Exit 0`), `tests_playwright_hal078_migracion_v11_integral.py` (**`16/16` flujos `F01–F16`**), `HAL-076` (`51.50 s`) y `HAL-077` (`116.64 s`).
- **Compilación de producción y carga fría (`next start`):** `next build` (`21/21` páginas, `Exit 0`), `nest build` (`Exit 0`), carga fría M03 (`n = 3`) mediana `719.86 ms` y `60` ciclos continuos zoom/pan/piso a `59.88 FPS p50` sin errores (`0` fugas DOM).

---

## 4. Migraciones Pendientes en Producción (`gestion_operativa`)

Las propuestas almacenadas en [`Base_Datos_Gestion_Operativa_v06/propuestas_migracion/`](file:///d:/PY_LOSANDES_CONSOLIDADO/Base_Datos_Gestion_Operativa_v06/propuestas_migracion) **no se han ejecutado aún sobre `gestion_operativa`** y requieren autorización expresa del responsable:

1. `20261118_16_propuesta_multi_ia_espacial_v09.sql` (Ampliación Multi-IA/Espacial V09; la app actual mantiene modo retrocompatible sin DDL).
2. `20261120_17_propuesta_proveedores_universales_hal077.sql` (Normalización de credenciales universales `HAL-077`).
3. `20261127_18_microceldas_10cm_persistencia_hal078.sql` + `.rollback.sql` (Persistencia `10×10 cm` `HAL-078`; validada en `gestion_operativa_hal078_pruebas` con runbook listo en [`docs/hal078/hal078-2/PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md)).

---

## 5. Estrategia de Evolución Continua y Guía para Futuras Sesiones

### 5.1 Modelo de Ramas y Entornos
- **`main`:** Código oficialmente aprobado para producción. Prohibido fusionar o desplegar sin autorización expresa.
- **`develop`:** Integración de nuevas funcionalidades a partir de la versión estable de referencia (`canvas-v11-hal078.2`) cuando comience el siguiente ciclo de desarrollo.
- **`feature/*`:** Nuevas funcionalidades derivadas desde `develop` (o de la versión estable).
- **`fix/*`:** Correcciones específicas no urgentes previas a producción.
- **`hotfix/*`:** Correcciones urgentes sobre producción (`main` / release vigente).
- **Tags anotados (`canvas-v11-hal078.2`, etc.):** Versiones estables verificadas y puntos de recuperación inmutables.
- **Entornos aislados obligatorios:** Desarrollo (`*_pruebas`), certificación automatizada (clones efímeros descartables) y producción (`gestion_operativa`, protegida sin secretos en Git).

### 5.2 Protocolo Obligatorio para Futuras Conversaciones y Desarrollo Incremental
1. Leer siempre primero [`AGENTS.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/AGENTS.md), [`HANDOFF.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/HANDOFF.md) y [`docs/hal078/ESTADO_REAL_CONTINUIDAD.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/ESTADO_REAL_CONTINUIDAD.md), y comprobar `git status -sb`.
2. Seguir el ciclo indivisible: **`ANALIZAR → IMPLEMENTAR → PROBAR → ACTUALIZAR TRAZABILIDAD → ACTUALIZAR HANDOFF → VERIFICAR ESTADO → ENTREGAR RESULTADO`**.
3. Toda nueva funcionalidad debe ejecutar y aprobar las pruebas de regresión de **Canvas V11** (`HAL-078.2`, `HAL-078` `16/16`, `HAL-077`, `HAL-076`), **M03–M06** (`0` KPIs en M06, `COR-08`, `RN-01..RN-10`) y conservar intactos el Centro Multi-IA y `gestion_operativa`.
4. Para levantamiento local y comandos de suites Playwright, consultar [`guia-ejecucion-local.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/guia-ejecucion-local.md) y definir credenciales exclusivamente vía variables de entorno (`SGO_ADMIN_PASSWORD`, `SGO_IA_MASTER_KEY_FILE`).
