# Resumen de Traspaso y Continuidad Operativa (HANDOFF)

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América
**Versión:** 2.24 (**`HAL-088` — Despliegue Integral en Producción VPS (`https://losandesc.sytes.net`) de `HAL-085`–`HAL-087`, Migración 18 (`10×10 cm`) e Importación Selectiva de los `7` Mapas V8**)
**Fecha de actualización:** 21 de diciembre de 2026
**Versión estable de referencia (Tag anotado inmutable):** `canvas-v11-hal078.2` (`6dfe8232b55e7fc39a5dd6225abea50442f9099b`)
**Rama publicada y desplegada en VPS:** `fix/hal087-contornos-graficos-mapas-10cm` (`64d6041cb680df380b5e3b3287729f4e0f2d5fc7`; `main` intacta en `3c6c253`)
**Estado actual del proyecto:** **`HAL-088` DESPLEGADO Y OPERATIVO EN PRODUCCIÓN (`https://losandesc.sytes.net`).** Release activo: `/opt/losandes/releases/fix-hal087-contornos-graficos-mapas-10cm` (`verificar.sh`: **`15/15`** aprobadas, `0` errores en logs API). Migración 18 (`10×10 cm`, `btree_gist`, `intarray`) aplicada y los **`7` mapas V8 (`140` filas en `'borrador'`)** importados con paridad **`MD5` `7/7` exacta** (`100 %`). Datos operativos previos **100 % intactos** (`530` asignaciones / `191` activas, `243` movimientos, `136` expedientes). Respaldo previo verificado en `/home/agente_ia/respaldos_hal088/gestion_operativa_pre_hal088.dump` (`25 MB`, SHA-256 `409751f0...21b6a`) + rollback rápido `release-20261214-105602` y `rollback_v8_hal088.sql`.

### Consolidación `HAL-088` (`2026-12-21`)
- **Informe y evidencias:** [`docs/hal088/INFORME_DESPLIEGUE_HAL088.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal088/INFORME_DESPLIEGUE_HAL088.md), [`resultados_hal088.json`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal088/evidencias/resultados_hal088.json) y [`prod_login_https.png`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal088/evidencias/prod_login_https.png).
- **Próxima acción concreta:** verificación visual autenticada manual por el responsable en `https://losandesc.sytes.net/inventario-deposito` (revisar `[ALM-LOA-V8-*]` y `ALM-LOA-COMPLEJO` sin contornos duplicados) con su contraseña de producción rotada en `HAL-084`.

---

### Histórico Previo (`HAL-087` — v2.23, 21 de diciembre de 2026)
**Versión:** 2.23 (**`HAL-087` — Corrección Integral de Contornos Gráficos Duplicados/Desplazados en Mapas (`MotorCapasV11`, `10 cm` RLE + retiro `CAPA 4c`)** sobre `fix/hal087-contornos-graficos-mapas-10cm`; desciende de `1ad7dab` / `HAL-086`, `HAL-085` y tag anotado inmutable `canvas-v11-hal078.2` `6dfe823`; `main`, tag estable, `gestion_operativa` y `5` `ALM-LOA-*` preexistentes `100 %` intactos)
**Fecha de actualización:** 21 de diciembre de 2026
**Versión estable de referencia (Tag anotado inmutable):** `canvas-v11-hal078.2` (`6dfe8232b55e7fc39a5dd6225abea50442f9099b`)
**Rama activa:** `fix/hal087-contornos-graficos-mapas-10cm` (sin `git push` ni merge; `main` local en `3c6c253`)
**Estado actual del proyecto:** **`HAL-087` COMPLETADO Y VALIDADO VISUALMENTE.** Se corrigieron los contornos duplicados y desplazados observados en IMG1 (`ALM-LOA-V8-COMPLEJO`, Tab 1 y Tab 3 CAD) e IMG2 (`ALM-LOA-COMPLEJO`, Tab 1) actualizando `obtenerTopologiaPiso` en `motor-capas-v11.ts` (extracción exacta `10×10 cm` con fusión RLE cuando existen máscaras parciales `subceldasPorCelda`) y retirando el `strokeRect` discontinuo redundante (`CAPA 4c` y equivalente CAD), preservando el `100 %` de los datos en PostgreSQL y todas las líneas discontinuas legítimas. Validado con `tsc --noEmit` + `next build` (`Exit 0`), `tests_playwright_hal087_contornos_mapas.py` (**`7/7 PASS`**, `consoleErrors=0`, `4` capturas comparativas `antes_*`/`despues_*`) y regresión `HAL-086` (**`8/8 PASS`**). **Entorno local activo:** PostgreSQL `:5433`, API `:4000` (`gestion_operativa_hal085_pruebas`), Web producción **`http://localhost:3000/inventario-deposito`**.

### Consolidación `HAL-087` (`2026-12-21`)
- **Informe completo y evidencias:** [`docs/hal087/INFORME_HAL087_CONTORNOS_GRAFICOS.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal087/INFORME_HAL087_CONTORNOS_GRAFICOS.md) (`antes_*` vs `despues_*` y `resultados_playwright_hal087.json`).
- **Próxima acción concreta:** verificación visual manual en `http://localhost:3000/inventario-deposito` (`ALM-LOA-V8-COMPLEJO`, `ALM-LOA-COMPLEJO`, `ALM-LOA-V8-SC02`). Sin `git push`, merge ni migraciones productivas sin autorización expresa.

---

### Histórico Previo (`HAL-086` — v2.22, 21 de diciembre de 2026)
**Versión:** 2.22 (**`HAL-086` — Creación Integral de los 7 Mapas de Almacenes Los Andes V8 (`60×72 m`, `112` zonas disjuntas a `10 cm`) desde `PLANO_LOS_ANDES_CAD_V8_10CM.html`** sobre `feature/hal086-mapas-almacenes-v8-10cm`; desciende de `beecb94` / `HAL-085` y tag anotado inmutable `canvas-v11-hal078.2` `6dfe823`; `main`, tag estable, `gestion_operativa` y los `5` almacenes `ALM-LOA-*` existentes `100 %` intactos)
**Fecha de actualización:** 21 de diciembre de 2026
**Versión estable de referencia (Tag anotado inmutable):** `canvas-v11-hal078.2` (`6dfe8232b55e7fc39a5dd6225abea50442f9099b`)
**Rama activa:** `feature/hal086-mapas-almacenes-v8-10cm` (sin `git push` ni merge; `main` local en `3c6c253`)
**Estado actual del proyecto:** **`HAL-086` COMPLETADO Y VALIDADO EN ENTORNO AISLADO (`gestion_operativa_hal085_pruebas`).** Se crearon 100 % vía UI del Diseñador CAD (`10 cm`, `0` solapes) los **7 nuevos mapas V8** (`ALM-LOA-V8-COMPLEJO` `60×72 m` / `45` zonas / `3,108.30 m²` estiba neta, `ALM-LOA-V8-A` `13×24.1 m`, `ALM-LOA-V8-D` `13×36.4 m`, `ALM-LOA-V8-SC01` `20×4 m`, `ALM-LOA-V8-SC02` `21.7×22.6 m` con `ZT` `99.82` + estiba neta `390.60`, `ALM-LOA-V8-C` y `ALM-LOA-V8-B` `30×35.6 m` con `C-P`/`B-P` + `30` sectores alfanuméricos cada uno). Suite `tests_playwright_hal086_mapas_almacenes_v8_10cm.py`: **`8/8 PASS`**. **Entorno local activo en los puertos de siempre:** PostgreSQL `127.0.0.1:5433`, API `http://127.0.0.1:4000/api/v1` (sobre `gestion_operativa_hal085_pruebas`), Web producción **`http://localhost:3000/inventario-deposito`**.

### Consolidación `HAL-086` (`2026-12-21`) — Resumen y Punto Exacto de Continuidad
- **Documentación completa (`docs/hal086/`):** [`ANALISIS_GEOMETRICO_V8.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/ANALISIS_GEOMETRICO_V8.md), [`CONSIDERACIONES_PENDIENTES_V8.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/CONSIDERACIONES_PENDIENTES_V8.md), [`ANALISIS_LIMITACIONES_CAD_V8.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/ANALISIS_LIMITACIONES_CAD_V8.md) y [`PRUEBAS_Y_EVIDENCIAS_HAL086.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/PRUEBAS_Y_EVIDENCIAS_HAL086.md) (+ `10` PNGs y `resultados_playwright_hal086.json`).
- **Pendientes de confirmación física (borrador V8, no fabricados):** desplazamiento `PC`/`C-P` `-0.7 m`, rampa `4×2.7 m`, `ZT` `4.6 m`, puertas pequeñas, diferencia patio `648.89` vs `784.88 m²`, `31` marcas rojas / `44` blancas, y segundo piso `C-2A`/`C-2B` (ausente en V8; conservado intacto en `ALM-LOA-C` y `ALM-LOA-COMPLEJO` preexistentes).
- **Próxima acción concreta:** revisión manual de los 7 mapas `[ALM-LOA-V8-*]` en `http://localhost:3000/inventario-deposito`. No ejecutar `git push`, merge ni migraciones sobre `gestion_operativa` sin autorización expresa.

---

### Histórico Previo (`HAL-085` — v2.21, 21 de diciembre de 2026)
**Versión:** 2.21 (**`HAL-085` — Gestión CRUD Integral de Almacenes/Pisos, Auditoría Funcional M03 (3 Subapartados) y Precisión Real CAD/Operativa de `10 cm`** sobre `feature/hal085-gestion-almacenes-cad-precision-10cm`; desciende de `HAL-084` / `d922dee` y del tag anotado inmutable `canvas-v11-hal078.2` `6dfe823`; `main`, tag estable, `deploy/`, `integraciones-ia/`, `asistente-logistico/` y `gestion_operativa` `100 %` intactos)
**Fecha de actualización:** 21 de diciembre de 2026
**Versión estable de referencia (Tag anotado inmutable):** `canvas-v11-hal078.2` (`6dfe8232b55e7fc39a5dd6225abea50442f9099b`)
**Rama activa:** `feature/hal085-gestion-almacenes-cad-precision-10cm` (commits `54879dc` → `71f128b` → `185b8da` → commit final de cierre `HAL-085`; **sin `git push` ni merge**; `main` local en `3c6c253`)
**Estado actual del proyecto:** **`HAL-085` COMPLETADO Y VALIDADO EN ENTORNO AISLADO (`gestion_operativa_hal085_pruebas`).** Se implementaron de extremo a extremo el administrador CRUD integral de almacenes/pisos (`ModalGestionarAlmacenes` de 9 columnas, `FOR UPDATE`/`FOR SHARE`, correlativo `pg_advisory_xact_lock`, ciclo de vida protegido), la auditoría y corrección de los 3 subapartados de M03 (`MATRIZ_ACCIONES_M03.md`, `ModalEditarIngresoM03`, filtros Tab 2), el marcado y desmarcado continuo `10 cm` (`1×1..5×5`, Bresenham, rectángulo y mediciones `10 cm`), y la precisión CAD real de `10 cm` (Shoelace, envolvente `ceil`, `mascaraPerimetro50`, `subceldasPorCelda`, caso `13.3 × 20.7 m = 275.31 m² / 27,531 microceldas`). Validaciones: **`35/35 PASS`** en `tests_playwright_hal085_almacenes_cad_10cm.py`, instalación limpia efímera **`CLEAN_TEST_OK`** (eliminada), **`4/4` regresiones Canvas V11 PASS** (`HAL-078.2`, `HAL-078 16/16`, `HAL-077`, `HAL-076`), benchmark **`25k`–`2.25M`** (`59.88 FPS p50` / `ft_p95 <= 16.8 ms` @ `1M`; `59.88 FPS p50` / `25.88 ms` @ `2.25M`), `nest build` + `next build` **`Exit 0`**, auditoría independiente **Agente H** y **`13/13` documentos en `docs/hal085/`**. **Entorno local activo listo para validación manual:** PostgreSQL `127.0.0.1:5433`, API `http://127.0.0.1:4000/api/v1` (sobre `gestion_operativa_hal085_pruebas`, CORS multi-origen), Web producción `http://localhost:3005/inventario-deposito` (`:3000` preservado para el contenedor ajeno `ia-frontend`).

### Consolidación `HAL-085` (`2026-12-21`) — Resumen y Punto Exacto de Continuidad
- **ID asignado:** `HAL-085` (porque `HAL-084` ya estaba asignado al despliegue real en VPS `https://losandesc.sytes.net`; ver [`docs/hal084/README.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal084/README.md)).
- **Documentación completa:** [`docs/hal085/DICTAMEN_FINAL.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal085/DICTAMEN_FINAL.md), [`PRUEBAS_PLAYWRIGHT.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal085/PRUEBAS_PLAYWRIGHT.md), [`BENCHMARK_REGRESION.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal085/BENCHMARK_REGRESION.md), [`GUIA_PRUEBAS_MANUALES.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal085/GUIA_PRUEBAS_MANUALES.md), [`ESTADO_REAL_CONTINUIDAD.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal085/ESTADO_REAL_CONTINUIDAD.md) y los 8 documentos técnicos/de auditoría restantes (`13/13`).
- **Defectos reales detectados y corregidos en QA:** 1) `modal-editar-ingreso-m03.tsx` (`clienteNombre` → `cliente`); 2) `.warehouse-bar` en `page.tsx` compactada a una sola fila para preservar `#v4MapCanvas top <= 420 px` (`HAL-078 F01 PASS`).
- **Hallazgo operativo de instalación limpia (seguimiento futuro):** al aplicar solo migraciones `01..15` + M18 en una BD vacía faltan `21` políticas RLS de `ejecucion_autenticacion` que sí existen en `gestion_operativa` (ver [`COMPATIBILIDAD_Y_MIGRACION_BD.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal085/COMPATIBILIDAD_Y_MIGRACION_BD.md)).
- **Archivos dejados intencionalmente sin staging en el working tree:** `deploy/scripts/empaquetar.ps1` (diff previo ajeno a `HAL-085`) y `10` artefactos locales regenerados durante las regresiones bajo `docs/canvas-v11/`, `docs/hal077/`, `docs/hal078/` (evitar `git restore .`).
- **Próxima acción concreta:** validación manual del usuario en `http://localhost:3005/inventario-deposito` siguiendo [`GUIA_PRUEBAS_MANUALES.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal085/GUIA_PRUEBAS_MANUALES.md). No realizar `git push`, merge a `main` ni Migración 18 en `gestion_operativa` sin autorización expresa.

---

### Histórico Previo (`HAL-084` — v2.20, 18 de diciembre de 2026)
**Versión:** 2.20 (**`HAL-084` — Despliegue Real Validado en VPS `losandesc.sytes.net` bajo Alternativa B, Cierre Documental `INC-23`–`INC-28` y Entorno Local Operativo** sobre `feature/despliegue-vps-empaquetado-seguridad-hal082` `d922dee`; `main`, `canvas-v11-hal078.2`, código certificado `api`/`web` y `Base_Datos_Gestion_Operativa_v06/` `100 %` intactos)
**Fecha de actualización:** 18 de diciembre de 2026 *(Auditoría FASE 0 sobre `v2.20` / `HAL-084`)*
**Versión estable de referencia (Tag anotado inmutable):** `canvas-v11-hal078.2` (`6dfe8232b55e7fc39a5dd6225abea50442f9099b`)
**Rama activa:** `feature/despliegue-vps-empaquetado-seguridad-hal082` (`origin` en `d922dee`; `main` local en `3c6c253`, `1` commit detrás de `origin/main`; rama `develop` no existe)
**Estado actual del proyecto:** Despliegue productivo real en VPS Ubuntu 20.04 (`https://losandesc.sytes.net`, Alternativa B) **validado y operativo** con restauración Escenario B desde la base local `gestion_operativa`, `15/15` aprobadas en `verificar.sh` y certificado TLS Let's Encrypt. Todas las incidencias operativas detectadas durante la puesta en marcha (`INC-23`–`INC-28`) y los bloques verificados quedaron documentados en `docs/despliegue-vps/` y documentos de gobierno. **Estado real del entorno local Windows al `2026-12-18` (FASE 0):** Docker Desktop está **detenido** y los puertos `:5433`, `:4000`, `:3000` y `:5174` están **inactivos** (solo escucha PostgreSQL nativo del host en `:5432`); `tsc --noEmit` en `gestion-operativa-api` y `gestion-operativa-web` finaliza con **`Exit 0`**. *(Cambios locales sin commit: `7` archivos de `HAL-084` más actualizaciones documentales de FASE 0; no se ejecuta `git commit` ni `git push` sin autorización).*

### Auditoría FASE 0 (`2026-12-18`) — Contraste Real, Estado Local y Hallazgos a Atender
- **Verificación de tipos y secretos locales:** `tsc --noEmit` API (`Exit 0`) y Web (`Exit 0`); `Base_Datos_Gestion_Operativa_v06/secretos/llave-maestra-ia.txt` (`66 B`, ignorado por Git) presente; ningún `.env` local presente en rutas estándar; `0` claves IA o JWT reales quemados en código o pruebas.
- **Hallazgos técnicos reales detectados (sin modificar código ni `deploy/` en FASE 0):**
  1. **`deploy/` y scripts:** `deploy/scripts/respaldo.sh:235` usa `--no-acl=false --no-owner=false` (flags inválidos en `pg_dump` PG17); `instalar.sh`/`actualizar.sh` usan por defecto `GIT_REF="canvas-v11-hal078.2"` (ese tag no contiene `deploy/`); los `5` scripts `.sh` tienen modo Git `100644` (sin `+x`, `INC-23` solo mitigado en guía); `deploy/scripts/empaquetar.ps1` conserva remoción local de BOM UTF-8 y `LF` frente a `.gitattributes` `eol=crlf` (riesgo en PS 5.1); `GUIA_RESPALDO_RESTAURACION.md:175` mantiene `DROP/CREATE DATABASE` en un solo `-c`; `deploy/nginx/losandes.conf` conserva dominio plantilla `losandes-operaciones.ddns.net`; `.gitignore` omite `.env.*`, `losandes-*-source.tar.gz`, `*.gpg`, `*.pem`, `*.key`, `*.bak`.
  2. **Base de datos y migraciones:** `15/15` migraciones en `manifiesto.json`, pero **Migración `15` tiene SHA-256 desalineado** (`e79de57e...` en disco vs `7d8b3633...` en `manifiesto.json`, bloquea `aplicar-migraciones.py` en BD vacía pero no restore de dump). Propuestas `16` y `17` son **incompatibles entre sí** (`17` termina en `ROLLBACK;`), y la API tiene `0` referencias a ellas (opera 100 % sobre Migración `14`). Sin Migración `18`, la API opera de forma segura a `50×50 cm` y rechaza `10×10 cm` con `HTTP 400` (`soportaMascaraSubceldas()` tiene caché sticky `true` tras detectarla).
  3. **Seguridad y configuración:** `database.provider.ts:22,33` conserva contraseñas fallback locales para `BD_CONTRASENA_AUTH`/`BD_CONTRASENA_OPERATIVO`; `archivo-documental/page.tsx:2856,3137` y `visor-pdf-modal.tsx:267,277` tienen fallback `http://127.0.0.1:4000/api/v1`; token de sesión duplicado en `localStorage` además de cookie `HttpOnly`; `sanitizador.util.ts` no incluye `apiKey`/`credencial_cifrada`/`tokenSesion`; `express: ^5.3.0` junto a `@nestjs/platform-express: ^10.4.15`; RLS permisivo `USING(true)` en tablas de auditoría/notificaciones/catálogos de `seguridad` (Migración `10`).
  4. **Calidad y documentación:** `HAL-076`–`HAL-078.2` cumplen `SGO_ADMIN_PASSWORD` env-only, `0` `window.__m03` mutadores y `0` KPIs en M06; existen `11` `test-e2e-*.py` legados sin Playwright, `4` suites antiguas con `window.__m03`/`requests`, deriva JS heap `+7.41 MB` en 60 ciclos (`verificacion_carga_fria_y_memoria_prod.json`), literal `gsk_` sintético sin prefijo `SIM-` en `tests_playwright_hal077_centro_multiai.py:430` y desactualizaciones en `guia-ejecucion-local.md`, `cobertura-auditoria.md` (filas #10/#67 y omisión de `16`/`17`), `Documento_Maestro_Gestion_Operativa.md` y `5` guías de `docs/despliegue-vps/` previas a `HAL-084`.
- **Próxima acción concreta:** A la espera de indicaciones específicas del usuario tras completar **FASE 0** (definir si se priorizan correcciones `deploy/`/`respaldo.sh`, endurecimiento VPS, reconciliación de hash M15/env/fallbacks, limpieza documental o nueva funcionalidad).

### Consolidación `HAL-084` — Despliegue Real en `losandesc.sytes.net` e Incidencias `INC-23`–`INC-28`
1. **Evidencia Real Verificada en VPS (`Ubuntu 20.04 focal`, `RAM 1.9 GB + Swap 4 GB`, `losandesc.sytes.net`):**
   - **Compilación Secuencial (Alternativa B):** Docker `28.1.1` / Compose `v2.35.1`; `bash /tmp/losandes-src/deploy/scripts/instalar.sh --origen /tmp/losandes-src --no-levantar --instalar-systemd` generó `losandes/gestion-operativa-api:release-20261214-105602` (`111.5 s`, `27/27`) y `losandes/gestion-operativa-web:release-20261214-105602` (`132.3 s`, `23/23`).
   - **Base de Datos (Escenario B):** Exportación desde `gestion-operativa-local-base-datos-1` (`gestion_operativa.dump` + `roles_aplicacion.sql` filtrando los `4` roles de aplicación sin `administrador_bd`/`postgres`), recreación limpia de `gestion_operativa` (`DROP`/`CREATE DATABASE` en dos `-c` separados), `pg_restore --exit-on-error`, sincronización automática de contraseñas desde `/etc/losandes/production.env` (`ALTER ROLE`) y rotación segura de `administrador@losandes.pe` (`Argon2id` + `psql <<'SQL'`, sin secretos en historial ni archivos).
   - **Salud y HTTPS:** `systemctl enable --now losandes-stack.service` + `bash /opt/losandes/scripts/verificar.sh` → **`15 aprobadas, 0 fallidas`** (`base-datos`/`api`/`web` `healthy`, `127.0.0.1:3000/4000`, `uid=10001`, `pymupdf`+`pypdf`, `/run/secrets/llave_maestra_ia`, `15` migraciones); `apache2` deshabilitado; certificado TLS Let's Encrypt `certbot --standalone` válido hasta `2027-03-14`; Nginx configurado con `snippets/seguridad-losandes.conf` y acceso operativo verificado por el responsable en **`https://losandesc.sytes.net`**.
2. **Documentación Actualizada (`2026-12-15`):**
   - [DIAGNOSTICO_INCIDENCIAS.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/DIAGNOSTICO_INCIDENCIAS.md) (`INC-23`–`INC-28`), [GUIA_DESPLIEGUE_VPS_PRODUCCION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_DESPLIEGUE_VPS_PRODUCCION.md) (`v2.1.0`), [registro-hallazgos.md](file:///d:/PY_LOSANDES_CONSOLIDADO/registro-hallazgos.md) (`HAL-084`), [estado-implementacion.md](file:///d:/PY_LOSANDES_CONSOLIDADO/estado-implementacion.md), [matriz-trazabilidad.md](file:///d:/PY_LOSANDES_CONSOLIDADO/matriz-trazabilidad.md) (`v2.19`) y `HANDOFF.md` (`v2.20`).
3. **Seguimiento Operativo Opcional en VPS (no bloqueante para acceso actual):**
   - Endurecer SSH con usuario dedicado no-root (`opsadmin` + llaves `Ed25519`), activar `UFW` + `DOCKER-USER` + `Fail2ban`, probar `certbot renew --dry-run` + `losandes-backup.timer` y validar externamente con `nmap`.
4. **Próxima Acción Concreta:**
   - Si se desea guardar esta actualización documental en GitHub (`INC-23`–`INC-28` + `HAL-084`), revisar `git status -sb` y autorizar `git commit` / `git push` sobre `feature/despliegue-vps-empaquetado-seguridad-hal082`.
   - En entorno local Windows 11, el stack completo (`:5433`, `:4000`, `:3000`) queda operativo para pruebas directas.

---

### Histórico Previo (`HAL-083` — Alternativa B, 14 de diciembre de 2026)
**Versión:** 2.19 (**`HAL-083` — Migración Integral de Despliegue VPS a Alternativa B (`Docker Compose` compilando secuencialmente en el propio VPS) sobre Rama Aislada `feature/despliegue-vps-empaquetado-seguridad-hal082`**; base inmutable `canvas-v11-hal078.2` / `6dfe823`, código certificado, `Base_Datos_Gestion_Operativa_v06/` y `main` `100 %` intactos, publicado en `d922dee`)
**Fecha de actualización:** 14 de diciembre de 2026
**Versión estable de referencia (Tag anotado inmutable):** `canvas-v11-hal078.2` (`6dfe8232b55e7fc39a5dd6225abea50442f9099b`)
**Rama activa local (sin publicar):** `feature/despliegue-vps-empaquetado-seguridad-hal082`
**Estado actual del proyecto:** Refactorización completa de infraestructura, scripts, CI/CD y `7` guías de despliegue hacia **Alternativa B** (`Docker Compose` compilando directamente `api` y luego `web` de manera secuencial dentro del VPS Linux). Se conservan intactos la línea base certificada (`canvas-v11-hal078.2`), el código fuente `api`/`web`, `Base_Datos_Gestion_Operativa_v06/` y `main`. Verificados sintácticamente tras los cambios: `0` CRLF/`0` BOM en `17` archivos Linux, `bash -n` (`5/5` `.sh`), AST PowerShell (`0` errores) + ejecución real `empaquetar.ps1` (`losandes-canvas-v11-hal078.2-source.tar.gz`, `0.65 MB`, SHA-256 `be2e7983...`), `ast.parse` CI/CD (`2/2`), PyYAML en `compose.production.yml` y workflow, `8/8` paridad exacta en anexos y coherencia en `docs/despliegue-vps/`. **Nota de entorno local:** Docker Desktop anfitrión continúa detenido desde `2026-12-07`; la prueba empírica de `docker compose build` en Linux real y la ejecución completa de fases de hardening/VPS quedan pendientes en el VPS remoto del responsable.

### Consolidación `HAL-083` — Arquitectura Alternativa B (Compilación Secuencial en VPS)
1. **Infraestructura `deploy/` y Workflow CI/CD adaptados a Alternativa B:**
   - **Dockerfiles y `compose.production.yml`:** [Dockerfile.api](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/Dockerfile.api) y [Dockerfile.web](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/Dockerfile.web) parametrizan `ARG NODE_MAX_OLD_SPACE_SIZE=2048` exclusivamente en etapa `builder` preservando `pnpm@9.15.9`, `NEXT_PUBLIC_API_URL=/api/v1`, `/opt/pyvenv` (`pymupdf`+`pypdf`), `uid=10001/10002` y `tini`. [compose.production.yml](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/compose.production.yml) añade `build:` en `api` y `web` usando `context: ${SGO_SRC_ROOT:-..}/gestion-operativa-{api,web}` y `dockerfile: ../deploy/Dockerfile.{api,web}`, y [deploy/.env.example](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/.env.example) incorpora `SGO_SRC_ROOT=.`, `SGO_BUILD_MAX_OLD_SPACE_MB=2048` y `SGO_GIT_REPO`.
   - **Scripts Operativos (`deploy/scripts/`):** [instalar.sh](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/scripts/instalar.sh) soporta `--git-repo`/`--ref` (`/opt/losandes/repo` + `git archive`), `--paquete <source.tar.gz>`, `--origen` y `--sin-compilar`, verifica `RAM + Swap >= 3.5 GB` y compila secuencialmente `api` y luego `web` con BuildKit. [actualizar.sh](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/scripts/actualizar.sh) soporta `--ref`, `--paquete` y `--rollback <version> [--recompilar]`, compila antes de rotar `/opt/losandes/current` y poda caché con `docker builder prune -f --keep-storage=2GB`. [empaquetar.ps1](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/scripts/empaquetar.ps1) genera por defecto `losandes-<ref>-source.tar.gz` (`0.65 MB`, `target_arch: "any"`) manteniendo `-IncluirImagenesDocker` solo como respaldo legado opcional.
   - **CI/CD ([.github/workflows/build-production-package.yml](file:///d:/PY_LOSANDES_CONSOLIDADO/.github/workflows/build-production-package.yml)):** Valida `bash -n`, `docker compose config -q`, `tsc --noEmit` + `pnpm run build` (`api`/`web`), Trivy `secret` (`exit-code: '1'`), Trivy `vuln` sobre árbol fuente (`trivy-fs-deps.json`), SBOM SPDX (`sbom-source.spdx.json`) y publica `losandes-<ref>-source.tar.gz` + `.sha256`.
2. **Documentación Integral Actualizada (`docs/despliegue-vps/` — `7` Documentos):**
   - [GUIA_DESPLIEGUE_VPS_PRODUCCION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_DESPLIEGUE_VPS_PRODUCCION.md) (`v2.0.0`, `HAL-083`), [ARQUITECTURA_PRODUCCION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/ARQUITECTURA_PRODUCCION.md), [CHECKLIST_PRE_DESPLIEGUE.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/CHECKLIST_PRE_DESPLIEGUE.md), [GUIA_ACTUALIZACION_VERSIONES.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_ACTUALIZACION_VERSIONES.md), [DIAGNOSTICO_INCIDENCIAS.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/DIAGNOSTICO_INCIDENCIAS.md) (`INC-22` OOM/BuildKit), [SEGURIDAD_Y_HARDENING.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/SEGURIDAD_Y_HARDENING.md) y [GUIA_RESPALDO_RESTAURACION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_RESPALDO_RESTAURACION.md) alineados a Alternativa B (`>= 4 GB` Swap, `git` en Fase G, `/opt/losandes/repo` en Fase F).
3. **Verificado vs. Pendiente:**
   - **Validado localmente (`2026-12-14`):** `0` CRLF/`BOM` (`17` archivos), `bash -n` (`5/5`), `PS1_PARSE_ERRORS=0`, ejecución real `empaquetar.ps1` (`0.65 MB`, `be2e7983...`, staging temporal limpiado), PyYAML (`compose` y workflow), `ast.parse` (`2/2`), `8/8` paridad exacta en anexos, `25/25` procedimientos `H4`, `0` fences rotos, `0` alertas consecutivas, `0` enlaces rotos e inmutabilidad `100 %` de `main`, `canvas-v11-hal078.2`, `api/src/`, `web/src/` y `Base_Datos_Gestion_Operativa_v06/`.
   - **Pendiente de ejecución en VPS remoto del responsable:** provisión Linux, `4 GB` Swap, `git` + Docker + Nginx + Certbot, `instalar.sh --git-repo --ref` (compilación secuencial real en servidor), restauración real de `gestion_operativa`, `verificar.sh --url`, `nmap` externo y activación `systemd`.

### Próxima Acción Concreta (Sujeta a Autorización / Ejecución del Responsable)
1. Si se desea publicar `HAL-082`/`HAL-083` en GitHub o fusionar hacia `develop`/`main`: autorizar explícitamente `git push` o PR (actualmente en commit local sobre `feature/despliegue-vps-empaquetado-seguridad-hal082`).
2. Ejecutar paso a paso [GUIA_DESPLIEGUE_VPS_PRODUCCION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_DESPLIEGUE_VPS_PRODUCCION.md) (`v2.0.0`, **Alternativa B**) sobre el VPS Linux destino.

---

### Histórico Previo (`HAL-082` — Línea Base Alternativa C, 7 de diciembre de 2026)
**Versión:** 2.18 (**`HAL-082` — Empaquetado Offline, CI/CD GitHub Actions, Hardening Linux, Nginx TLS, Respaldo 3-2-1 y Guía Maestra VPS en Rama Aislada `feature/despliegue-vps-empaquetado-seguridad-hal082`**; base inmutable `canvas-v11-hal078.2` / `6dfe823`, código certificado, `Base_Datos_Gestion_Operativa_v06/` y `main` `100 %` intactos, sin `git push`)
**Estado actual del proyecto:** Implementación completa de infraestructura reproducible y documentación maestra de despliegue para VPS Debian 12 / Ubuntu 24.04 (`deploy/*`, `.github/workflows/build-production-package.yml`, `.gitattributes`, `.gitignore` y `7` documentos en `docs/despliegue-vps/` encabezados por [GUIA_DESPLIEGUE_VPS_PRODUCCION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_DESPLIEGUE_VPS_PRODUCCION.md)). Pruebas empíricas en laboratorio Docker Linux local (`sgo-vps-lab` y `nginx -t`) ejecutadas el `2026-12-02` y desmontadas limpiamente (`down -v`); tras auditoría independiente y remediación de `9` hallazgos (`2026-12-07`), se reverificaron `0` CRLF/`BOM`, `bash -n` (`5/5` vía Git Bash), AST Python CI/CD (`2/2`), AST PowerShell (`0` errores) y `8/8` paridad exacta de anexos. **Nota tras reinicio del host (`2026-12-07`):** los procesos daemon previos (`:3000` / `:4000`) y el motor Docker Desktop local quedaron detenidos tras el reinicio del servidor anfitrión. **`main`, `canvas-v11-hal078.2`, código certificado `api`/`web` y `Base_Datos_Gestion_Operativa_v06/` permanecen `100 %` intactos; el despliegue en el VPS remoto queda listo para ejecución del responsable.**

### Consolidación `HAL-082` — Infraestructura Reproducible y Guía Maestra de Despliegue VPS Linux
1. **Arquitectura Seleccionada (`Alternativa C`) y Artefactos de Producción (`deploy/*`, `.github/workflows/`):**
   - **Contenedores Multi-Etapa Linux (`node:22-bookworm-slim`):** `deploy/Dockerfile.api` (`uid=10001` `sgoapi`, `/opt/pyvenv` con `pymupdf`/`pypdf` para `ExtractorPdfDeclaracionService`, `tini` omitiendo `prestart: kill-port`) y `deploy/Dockerfile.web` (`uid=10002` `sgoweb`, `NEXT_PUBLIC_API_URL=/api/v1` en compilación corrigiendo rutas `127.0.0.1:4000` de descarga M06/`VisorPdfModal`; `pnpm-workspace.yaml` omitido por incompatibilidad en `pnpm@9.15.9`).
   - **Orquestación, Proxy Inverso, Systemd y CI/CD:** `deploy/compose.production.yml` (`postgres:17-bookworm` en red `red_interna_bd` `internal: true`, `127.0.0.1:3000/4000`, `cap_drop: ALL`, `no-new-privileges`, secrets `/run/secrets/*`), `deploy/.env.example`, `deploy/nginx/{losandes.conf,snippets/seguridad-losandes.conf}` (`55m`, `120s`, `10r/m`, `CSP` con `frame-src/object-src 'self' blob:`), `deploy/systemd/{losandes-stack.service,losandes-backup.service,losandes-backup.timer}`, `deploy/scripts/{empaquetar.ps1,instalar.sh,verificar.sh,respaldo.sh,restaurar.sh,actualizar.sh}` (excluyendo `administrador_bd` en roles y garantizando ensayos seguros `--modo ensayo`) y `.github/workflows/build-production-package.yml` (`Trivy` fs+image + `SBOM SPDX` + artefactos `.tar.gz`/`.sha256`, corregido el `SyntaxError` Python detectado en auditoría).
2. **Documentación Integral (`docs/despliegue-vps/` — `7` Documentos):**
   - **Guía Maestra Autosuficiente:** [GUIA_DESPLIEGUE_VPS_PRODUCCION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_DESPLIEGUE_VPS_PRODUCCION.md) (`18` secciones, `25` procedimientos de `9` bloques Fases `B`–`T`, `Escenario B` recomendado en `16` pasos + `Escenario A` `INC-21` con `configurar-conexiones.sql` post-Etapa `01`, `INHERIT`, `auth_*` y SHA-256 `e79de57e...` sin tocar `manifiesto.json`, `21` incidencias, `P01`–`P24`, `18` referencias fecha `2026-12-02` y Anexos `A`–`J` verificados).
   - **Guías Modulares Especializadas:** [ARQUITECTURA_PRODUCCION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/ARQUITECTURA_PRODUCCION.md), [CHECKLIST_PRE_DESPLIEGUE.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/CHECKLIST_PRE_DESPLIEGUE.md), [SEGURIDAD_Y_HARDENING.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/SEGURIDAD_Y_HARDENING.md), [GUIA_RESPALDO_RESTAURACION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_RESPALDO_RESTAURACION.md), [GUIA_ACTUALIZACION_VERSIONES.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_ACTUALIZACION_VERSIONES.md) y [DIAGNOSTICO_INCIDENCIAS.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/DIAGNOSTICO_INCIDENCIAS.md).
3. **Verificación Empírica vs. Pendiente en VPS Remoto:**
   - **Validado localmente (`2026-12-02` en `sgo-vps-lab` + `2026-12-07` post-remediación):** `compose config -q` (`Exit 0`), compilación Docker Linux `api`/`web`, stack `healthy`, `/estado-inicial` (`200`), `/iniciar-sesion` (`200`, `Set-Cookie: HttpOnly; Secure; SameSite=Lax`, CORS = `WEB_ORIGEN`), `/sesion`/`/almacenes`/`/asistente-logistico/estado` (`200`), `0` errores Outbox, `0` fugas `127.0.0.1:4000`, `uid=10001(sgoapi)` + `pymupdf 2.2`/`pypdf 7.2.0` + `/run/secrets/llave_maestra_ia`, `nginx -t` (`syntax is ok`), `bash -n` (`5/5` `.sh` vía Git Bash tras última edición), `ast.parse` (`2/2`), `PS1_PARSE_ERRORS=0`, `0` CRLF/`BOM` (`17` archivos Linux) y `8/8` paridad en anexos.
   - **Pendiente de ejecución en VPS remoto del responsable:** hardening OS/SSH/Fail2ban/UFW+`DOCKER-USER`, alta DNS No-IP, emisión Certbot TLS, restauración real de `gestion_operativa` (`198 MB`), `verificar.sh --url`, `nmap` externo y activación `systemd`.

### Próxima Acción Concreta (Sujeta a Autorización / Ejecución del Responsable)
1. Si se desea publicar `HAL-082` en GitHub o fusionar hacia `develop`/`main`: autorizar explícitamente `git push` o PR (actualmente todo reside en commit local sobre `feature/despliegue-vps-empaquetado-seguridad-hal082`).
2. Ejecutar paso a paso [GUIA_DESPLIEGUE_VPS_PRODUCCION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_DESPLIEGUE_VPS_PRODUCCION.md) sobre el VPS Linux destino (si en el host local Windows se requiere volver a levantar Docker/Next `:3000`/API `:4000` tras el reinicio del `2026-12-07`, iniciar Docker Desktop antes).

---

### Histórico Previo (`HAL-081` — Versión Estable `canvas-v11-hal078.2`, 1 de diciembre de 2026)
**Versión:** 2.17 (**Versión Estable de Referencia Publicada en GitHub — Tag `canvas-v11-hal078.2`:** Rama `feature/m03-canvas-v11-migracion-integral-hal078` + `4` ramas históricas validadas publicadas con upstream, `README.md` y estrategia Git `main/develop/feature/fix/hotfix/tags`, `0` secretos, `main` y `gestion_operativa` intactos)
**Cadena de commits consolidada (`9763368` → tag `canvas-v11-hal078.2`):** `9763368` (`HAL-077`) → `42475e4` (`HAL-078` persistencia `10 cm`) → `964dbca` (motor único V11) → `4d90797` (reubicación/selección) → `edb09a7` (certificación `HAL-078`) → `9229cdc` (`HAL-078.1` GiST/rollback/restore) → `6c2d7cf` (`HAL-078.2` LOD/mosaicos LRU/pan/zoom/pisos) → `5570ed3` (certificación `HAL-078.2`) → `5b7403b` (validación manual empresarial) → **`6dfe823` referenciado por `canvas-v11-hal078.2`**.
1. **Arquitectura Vigente y Funcionalidades Completadas:**
   - **Monolito Modular Limpio:** `gestion-operativa-web` (`Next.js 15` + `React 19` + `MotorCapasV11` único), `gestion-operativa-api` (`NestJS 10`, `/api/v1`), `Base_Datos_Gestion_Operativa_v06` (`PostgreSQL 17` + RLS + auditoría JSONB `[REDACTADO]` + Outbox), `benchmarks/renderizadores-1m` (`Vite`, `1M` microceldas `10 cm`); `gestion-operativa-movil` permanece como fase futura no iniciada.
   - **Capacidades Certificadas (`M00`–`M06` + `V07`–`V11`):** Finanzas (`M00`), Gastos (`M01`), Asistencia (`M02`), Acceso (`M04`), Expedientes SUNAT internos (`M05`), M07/M08 informativos, Archivo Documental `M06` (`0` KPIs, extracción PDF sin ítems comerciales, iconografía `↓`/`↓ ↑`/`↑`, desacople `COR-08`), Complejo `ALM-LOA-COMPLEJO` (`59×71 m`, `2` pisos, `32` zonas activas, `RN-01..RN-10`), Inteligencia Espacial `V09` (`53,90 vs 49,00 m²`), Centro Multi-IA (`33` proveedores `AES-256-GCM` solo Admin), Asistente Logístico en solo lectura y **Canvas CAD V11 único** con persistencia real **`10 × 10 cm`** (máscara `25` bits + `EXCLUDE USING gist` + `pg_advisory_xact_lock`), tiles `8×8`/`32×32`, `LOD 0..3`, pan incremental y zoom anclado `<= 0,0004 px`.
2. **Resultados Certificados de Pruebas y Compilación:**
   - **`4/4` suites Playwright APROBADAS** (`HAL-078.2`, `16/16` `F01–F16` con negativos y concurrencia, `HAL-076` `51.50 s`, `HAL-077` `116.64 s`) en clon efímero eliminado (`0` residuales).
   - **Rendimiento fresco (`n = 5`):** `:5174` hasta `1M` en **`59.88 FPS p50`** (`143,583 → 0` `fillRect` en reposo / `8.53` prom. en interacción), M03 `:3000` zoom `ft_p95 = 16.80 ms`, pan `rebuild = 0.02 ms`, `P1↔P2` `4` hits/`0` miss (`16.80 ms p95`), `veloAzul = 0`.
   - **Compilación y estabilidad en producción (`next start :3000`):** `next build` (`21/21`, `Exit 0`), `nest build` (`Exit 0`), carga fría `n=3` mediana `719.86 ms` + `60` ciclos continuos sin errores ni fugas DOM (`domNodes +1`).
3. **Migraciones Pendientes en Producción (`Base_Datos_Gestion_Operativa_v06/propuestas_migracion/`):**
   - `01`–`15` aplicadas en `manifiesto.json`. **Pendientes de autorización expresa antes de tocar `gestion_operativa`:** `16` (`20261118_16_propuesta_multi_ia_espacial_v09.sql`), `17` (`20261120_17_propuesta_proveedores_universales_hal077.sql`) y `18` + `.rollback.sql` (`20261127_18_microceldas_10cm_persistencia_hal078.sql`, validada en clon de pruebas con runbook [`PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md)).
4. **Estrategia de Evolución Continua e Instrucciones para Futuras Conversaciones:**
   - **Modelo de ramas y entornos:** `main` (producción aprobada), `develop` (integración desde `canvas-v11-hal078.2` al abrir nuevo ciclo), `feature/*` (nuevas funcionalidades), `fix/*` (correcciones específicas), `hotfix/*` (urgencias producción) y **Tags** (`canvas-v11-hal078.2` como punto de recuperación); entornos separados de desarrollo (`*_pruebas`), clones efímeros y producción (`gestion_operativa`).
   - **Procedimiento incremental obligatorio:** Leer [`README.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/README.md), [`AGENTS.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/AGENTS.md), `HANDOFF.md` y [`ESTADO_REAL_CONTINUIDAD.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/ESTADO_REAL_CONTINUIDAD.md) → seguir `ANALIZAR → IMPLEMENTAR → PROBAR → ACTUALIZAR TRAZABILIDAD → ACTUALIZAR HANDOFF → VERIFICAR ESTADO → ENTREGAR RESULTADO` → ejecutar regresiones obligatorias de Canvas V11 y M03–M06 antes de cualquier commit o push.
5. **Pendientes heredados de `HAL-081` (sujetos a autorización expresa):** Validación manual libre del responsable siguiendo [GUIA_VALIDACION_MANUAL_EMPRESARIAL.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/GUIA_VALIDACION_MANUAL_EMPRESARIAL.md) y ejecución autorizada de [PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md) sobre `gestion_operativa`.

---

### Histórico Previo (`HAL-078.2` Cierre Validación Manual, 1 de diciembre de 2026)
**Versión:** 2.16 (`5b7403b` — Preparación `next start :3000`, `TEST-PW-MAN-*` en `gestion_operativa_hal078_pruebas`, Carga Fría `719.86 ms` + `60` Ciclos, Guía Manual y Runbook M18 Sin Ejecutar)
1. **Entorno Productivo Local en Compilación Real y Código Intacto:**
   - Restauración previa de truncamiento IDE en `inventario-deposito/page.tsx` al estado limpio de `HEAD` (`5570ed3`, `527,378` B / `12,789` líneas), `pnpm exec tsc --noEmit` (`Exit 0`), `pnpm run build` (`21/21` páginas, `Exit 0`) y arranque persistente de `next start -p 3000` (`HTTP 200` en `/iniciar-sesion` e `/inventario-deposito`, proxy `/api/v1` → `:4000`).
2. **Datos Coherentes Precargados en `gestion_operativa_hal078_pruebas` (`5` almacenes y `32` zonas intactos):**
   - Generados por flujos reales vía Chromium UI ([preparar_datos_validacion_manual.py](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/preparar_datos_validacion_manual.py), [datos_prueba_validacion_manual.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/datos_prueba_validacion_manual.json)): `7` expedientes M06 (`TEST-PW-MAN-PEND-01/26` `pendiente` y `6` `archivado_fisico`) + `15` asignaciones en `ALM-LOA-COMPLEJO`: estiba macro `50×50 cm` (`TEST-PW-MAN-MAC-01`, `1,00 m²` Piso 1), coexistencia `10×10 cm` (`TEST-PW-MAN-MIC-A` + `TEST-PW-MAN-MIC-B` en `F73-C40`, `0,04 + 0,04 m²`), salida parcial `10 cm` (`TEST-PW-MAN-PARC-01`, activa `mascara=6144` `0,02 m²` + `liberado` `192`, `↓ ↑` en M06), reubicación a **Piso 2** (`TEST-PW-MAN-REUB-01` en `Plataforma C-2A (Piso 2)` `0,50 m²` usando **`Piso Destino *`** `.v4-context-card select`) y salida completa con desacople `COR-08` (`TEST-PW-MAN-HIST-01`, `liberado`, conserva `archivado_fisico`). Evidencias visuales: [manual_piso1_prod.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/manual_piso1_prod.png) (`1.1 m²`), [manual_piso2_prod.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/manual_piso2_prod.png) (`0.5 m²`) y [manual_m06_prod.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/manual_m06_prod.png) (`0` KPIs).
3. **Verificación de Carga Inicial Fría y Estabilidad Prolongada en Producción (`60` Ciclos Zoom/Pan/Pisos):**
   - Ejecutada con [verificar_carga_fria_y_memoria_prod.py](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/verificar_carga_fria_y_memoria_prod.py) ([verificacion_carga_fria_y_memoria_prod.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/verificacion_carga_fria_y_memoria_prod.json), [manual_post_60_ciclos_prod.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/manual_post_60_ciclos_prod.png)):
   - **Carga fría (`n = 3`, caché deshabilitada):** mediana M03 listo `719.86 ms` (`686.52`, `719.86`, `771.15 ms`), `TTFB 6.1 ms`, `loadEvent 83.5 ms`, transferencia `482.5 KB` (`0/54` recursos cacheados); carga tibia `404.62 ms` (`30.7 KB`, `28/49` desde caché).
   - **Estabilidad `60` ciclos:** `0` errores JS/`5xx`, ocupación `1.1 m²` preservada, `4,470` frames a **`59.88 FPS p50`** (`fpsP5 59.52`, `ft_p95 16.8 ms`), `Rebuild 0.00 ms`, `Caché Base 99.6% (7311/7343)`, nodos DOM estables (`2,885 → 2,886`, `+1`) y `jsHeapUsed` `9.64 → 17.05 MB` (`+7.41 MB` de C10 a C60, dentro del umbral `< 15 MB`).
4. **Guía Manual y Runbook No Ejecutado de Despliegue Migración 18:**
   - Entregados [GUIA_VALIDACION_MANUAL_EMPRESARIAL.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/GUIA_VALIDACION_MANUAL_EMPRESARIAL.md) y [PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md) (`SHA-256` verificados, controles pre-flight, doble respaldo `.dump`/`.sql` + ensayo restore descartable, verificación post-DDL, plan de contingencia `Pre/Post-10cm` y `6` criterios de abortar).

### Próxima Acción Concreta (Para el Responsable)
1. Ejecutar validación manual libre siguiendo [GUIA_VALIDACION_MANUAL_EMPRESARIAL.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/GUIA_VALIDACION_MANUAL_EMPRESARIAL.md) en `http://localhost:3000` (y banco `:5174`).
2. Si otorga visto bueno expreso, autorizar la ejecución paso a paso de [PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md) sobre `gestion_operativa`, conmutación de `BD_NOMBRE` y `git push` / fusión.

---

### Histórico Previo (`HAL-078.2` / `HAL-080` Optimización Gráfica, 1 de diciembre de 2026)
1. **Optimizaciones Gráficas Implementadas ([OPTIMIZACIONES_IMPLEMENTADAS.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/OPTIMIZACIONES_IMPLEMENTADAS.md)):**
   - **Banco `1M` (`:5174`, [state.js](file:///d:/PY_LOSANDES_CONSOLIDADO/benchmarks/renderizadores-1m/src/state.js), [canvas2d_v11.js](file:///d:/PY_LOSANDES_CONSOLIDADO/benchmarks/renderizadores-1m/src/renderers/canvas2d_v11.js), [main.js](file:///d:/PY_LOSANDES_CONSOLIDADO/benchmarks/renderizadores-1m/src/main.js)):** Versionado O(1) en tiles `8×8` (`125×125`), agregación visual en 4 niveles LOD (`5×5`, `2×2` slice exacto `62.5`, `1×1` texel, RLE 2D streaming sin GC) con histéresis `±0,08 px` sin alterar el `Uint8Array` de `10×10 cm`, omisión `idleSkipped` en reposo (`0` draw calls) y zonas CAD en metros reales.
   - **Motor M03 V11 ([spatial-tile-manager.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/spatial-tile-manager.ts), [lod-adaptativo-v11.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/lod-adaptativo-v11.ts), [batching-ocupaciones-v11.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/batching-ocupaciones-v11.ts), [motor-capas-v11.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/motor-capas-v11.ts), [panel-diagnostico-v11.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/panel-diagnostico-v11.tsx), [page.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/%28sistema%29/inventario-deposito/page.tsx)):** Híbrido Panorama Multi-Piso LRU (`<= 1,1 MP`, `8` slots) + mosaicos `32×32` (`128 MiB` LRU, pool `24` canvas sin fugas Skia), topología de bordes precalculada, firmas `WeakMap` + FNV-1a/dual-64-bit, pintura incremental en pan `esSoloScroll` (`clip()` a bordes nuevos), doble trazo en `geo.outline` (`size >= 16`) evitando blur gaussiano de `20 MP` y escalado CSS transitorio en ráfagas `wheel` con asentamiento `1:1` a `95 ms` conservando anclaje `<= 0,0004 px`.
2. **Benchmarks `ANTES` vs `DESPUÉS` (`n = 5` Repeticiones en Chromium + CDP, [BENCHMARK_ANTES_DESPUES.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/BENCHMARK_ANTES_DESPUES.md)):**
   - **`:5174` (`25k`, `100k`, `300k`, `1M`) — Todos alcanzan `59.88 FPS p50` tanto en reposo como en interacción continua:** en `1M` reposo `#btn-fit`: `12.00 → 59.88 FPS p50` (`+399 %`), `p5: 9.72 → 59.58 FPS`, `ft_p95: 103.32 → 16.79 ms`, `drawCalls: 143,583 → 0` (`-100 %`), `CPU: 94.18 % → 3.64 %`; en `1M` interacción continua: `p5: 12.90 → 59.88 FPS`, `ft_p95: 78.32 → 16.70 ms`, `lat_p95: 72.31 → 12.24 ms`, `drawCalls prom: 33,141.9 → 8.53` (`-99.97 %`), `CPU: 91.82 % → 6.13 %`.
   - **`:3000` M03 (`ALM-LOA-COMPLEJO`):** `Zoom continuo` `ft_p95: 1,308.11 → 16.80 ms` (`-98.72 %`), `misses: 20 → 0`; `Pan @150%` `draws: 735 → 0`, `rebuild: 178.60 → 0.02 ms` (`-99.99 %`), `hits: 28`; `Cambio Piso 1 ↔ Piso 2 @100%` `ft_p95: 189.98 → 16.80 ms` (`-91.16 %`), `lat_p95: 228.12 → 34.82 ms`, `draws: 734 → 25`, `hits/miss: 0/2 → 4/0`.
3. **Certificación Integral Playwright y Compilación ([RESULTADOS_PLAYWRIGHT.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/RESULTADOS_PLAYWRIGHT.md), [COMPILACION_PRODUCCION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/COMPILACION_PRODUCCION.md)):**
   - **`4/4` suites APROBADAS** en clon efímero `gestion_operativa_hal078_efimera_cert2` en `:4001` (`0` residuales tras `DROP DATABASE`): [tests_playwright_hal078_2_optimizacion_v11.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal078_2_optimizacion_v11.py) (`Exit 0`, `75` draws `1M`, invariancia `10 cm`, `P1↔P2` `4/0`, pan `150%`, `53,90/49,00 m²`, `0` KPIs M06), [tests_playwright_hal078_migracion_v11_integral.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal078_migracion_v11_integral.py) (**`16/16` flujos `F01–F16`**, `83.94 s`), `HAL-076` (`51.50 s`, `1M V11 59.9 FPS`) y `HAL-077` (`116.64 s`, `29/29` zoom `<= 0.0001 px`).
   - Protocolo `HAL-071` cumplido en `next build` (`21/21` páginas estáticas, `/inventario-deposito 90.8 kB / 201 kB`, `Exit 0`) y `nest build` (`Exit 0`); auditoría QA independiente con subagente `auditor-qa-certificacion-hal078-2` y dictamen **`APROBADO PARA DESPLIEGUE`** en [DICTAMEN_FINAL_HAL078_2.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/DICTAMEN_FINAL_HAL078_2.md).

---

### Histórico Previo (`HAL-078.1`, 28 de noviembre de 2026)
**Versión:** 2.14 (`HAL-078.1` — Auditoría Pre-Producción 10/10 en `9229cdc`: `AUD-01..AUD-04`, GiST `SnapshotDirty`, Rollback Protegido Post-10cm, Reconciliación `465`, Restore `211 MB`, E2E `16/16` en Clones Efímeros; **`gestion_operativa` intacta**)

### Resumen Consolidado `HAL-078.1` (Auditoría Pre-Producción 10/10 — 28/11/2026)
1. **Correcciones de Auditoría Aplicadas (`AUD-01` a `AUD-04`):**
   - `AUD-01`: Eliminado `SUM(mascara_subceldas::bigint)` de `sigAc` en [inteligencia-espacial.service.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/almacenes/aplicacion/inteligencia-espacial.service.ts#L333), sustituido por `md5(COALESCE(string_agg(...)))` sensible a coordenada, máscara y movimiento.
   - `AUD-02`: Reemplazado `COUNT(*)` por `COUNT(DISTINCT (almacen_id, nivel_edificio_id, fila, columna))` y `json_agg(DISTINCT ...)` en [archivo.repositorio.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/archivo/infraestructura/archivo.repositorio.ts#L826) evitando inflación tras salidas parciales `10 cm`.
   - `AUD-03`: Blindaje concurrente mediante extensiones `btree_gist` + `intarray`, `operacion.mascara_a_indices_subceldas(integer)` y restricción **`EXCLUDE USING gist`** (`asignaciones_cuadrantes_no_solapamiento_excl`, `SnapshotDirty`) en [20261127_18_microceldas_10cm_persistencia_hal078.sql](file:///d:/PY_LOSANDES_CONSOLIDADO/Base_Datos_Gestion_Operativa_v06/propuestas_migracion/20261127_18_microceldas_10cm_persistencia_hal078.sql#L120-L157), más `bloquearCeldasPorCoordenada`, `FOR UPDATE` y mapeo `23P01`/`23505` → `HTTP 409` en [inventarios.repositorio.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/inventarios/infraestructura/inventarios.repositorio.ts#L1142).
   - `AUD-04`: Reversión protegida en [20261127_18_microceldas_10cm_persistencia_hal078.rollback.sql](file:///d:/PY_LOSANDES_CONSOLIDADO/Base_Datos_Gestion_Operativa_v06/propuestas_migracion/20261127_18_microceldas_10cm_persistencia_hal078.rollback.sql) bloqueando todo rollback con `ROLLBACK_BLOQUEADO_DATOS_10CM` si existe cualquier fila activa o histórica `10 cm` o celda compartida (cero inflación silenciosa `0,01 -> 0,25 m²`).
2. **Evidencias Verificadas Exclusivamente en Clones Efímeros (`0` bases residuales):**
   - **Restore & Reconciliación:** [auditoria_hal078_1_restore_y_reconciliacion_465.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/auditoria_hal078_1_restore_y_reconciliacion_465.json) (`211,250,813` B restaurados en `13.28 s`, `0` huérfanos FK, `296` liberado + `136` activo + `33` reubicado = `465`).
   - **SQL Concurrencia & Rollback:** [auditoria_hal078_1_sql_concurrencia_y_rollback.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/auditoria_hal078_1_sql_concurrencia_y_rollback.json) (`READ COMMITTED` + `REPEATABLE READ` GiST `SnapshotDirty`, RLS `ejecucion_operativa`, disjunto `2×activo`, `RB-4a..4d` bloqueo 1×1 e histórico `10 cm`, rollback limpio + reaplicación Exit 0).
   - **Suite E2E `16/16` + Negativos & Concurrencia API (`PUERTO_API=4001`):** [auditoria_hal078_1_e2e_16_flujos.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/auditoria_hal078_1_e2e_16_flujos.json) (`85.56 s`, `F01–F16` PASS, `F15` `9/9` `HTTP 400`, `F16` `6/6` baterías concurrentes + `popcount +0.02 m²` + `AUD-02 = 1`) + `HAL-076` (`38.12 s`) + `HAL-077` (`Exit 0`).
   - **Rendimiento desglosado y paridad cromática:** [auditoria_hal078_1_rendimiento_y_paridad.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/auditoria_hal078_1_rendimiento_y_paridad.json) (`:5174` `#btn-fit` `1M` = `10–12 FPS` por `143,583` `fillRect`/frame y `offscreenGrid=null` sin culling vs **`59.9 FPS`** con `98.82 %` culling a `100 px/m`; M03 `:3000` `16.7 ms p50`, `veloAzul = 0`).
   - **Git/Secretos & BD Empresarial Intacta:** [auditoria_hal078_1_integridad_empresarial_final.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/auditoria_hal078_1_integridad_empresarial_final.json) + [AUDITORIA_PRE_PRODUCCION_HAL078_1.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/AUDITORIA_PRE_PRODUCCION_HAL078_1.md) (Dictamen: **`APROBADO CON LIMITACIONES`**).

### Próxima Acción Concreta (Sujeta a Autorización Expresa)
1. Sistema local vivo disponible para pruebas interactivas en `http://localhost:3000` (API `:4000` sobre `gestion_operativa_hal078_pruebas`).
2. Si el responsable autoriza despliegue en producción: verificar respaldo vigente, aplicar [20261127_18_microceldas_10cm_persistencia_hal078.sql](file:///d:/PY_LOSANDES_CONSOLIDADO/Base_Datos_Gestion_Operativa_v06/propuestas_migracion/20261127_18_microceldas_10cm_persistencia_hal078.sql) sobre `gestion_operativa` y cambiar `BD_NOMBRE=gestion_operativa`.
3. Autorizar revisión/publicación (`git push` / `merge` prohibidos sin orden expresa).

---

### Histórico Previo (`HAL-078`, 27 de noviembre de 2026)
- **Versión anterior `2.13` (`HAL-078`):** Migración integral a motor único Canvas CAD V11, paridad visual V10 `<= 1.898 %`, persistencia `10×10 cm`, `14/14` flujos E2E y respaldo SHA256.

---

### Histórico Previo (`HAL-077`, 20 de noviembre de 2026)
**Versión:** 2.12 (`HAL-077` — Optimización de Navegación CAD V11 con Anclaje Subpíxel `<= 0.0004 px`, Marcado Submétrico `10×10 cm` `1×1..5×5`, Preservación Visual V10/V11 y Centro Multi-IA Universal `AIProviderRegistry` 33 Proveedores + NVIDIA NIM + `CatalogoModelosIA` + Anti-SSRF + Circuit Breaker + Failover Estricto: 7/7 Suites Playwright Aprobadas y `17` Documentos en `docs/hal077/`)
**Rama anterior:** `feature/hal077-zoom-marcado-multiai-v01` (creada desde `feature/m03-canvas-cad-optimizado-v11` / `e5fae10`)
**Commits previos:** `9763368`, `47f5f42`, `edde2de`, `b67e152`, `1c37ab4`, `b6a2495`, `5bdfbba`, `0dcdea0`, `24f9f4d`, `f432e19`

### Resumen Consolidado `HAL-077` (Bloques A, B, C y D)
1. **Bloque A — Canvas CAD V11 (`controlador-camara-cad-v11.ts`, `marcador-submetrico-10cm.ts`, `motor-capas-v11.ts`, `inventario-deposito/page.tsx`):**
   - **Zoom anclado al cursor:** `ControladorCamaraCadV11` incorpora compensación subpíxel acotada (`translate` en `[-0.5, +0.5] px`) neutralizando el redondeo entero de `scrollLeft/Top` en Chromium y ventana de gesto post-layout (`400 ms`). Validado en DPR `1.0`, `1.25`, `1.5` y `2.0` (`29/29` corridas M03 + `#floorCanvas`) con `maxAttrErr = 0.0` y `geomErrPx <= 0.0004 px` CSS.
   - **Marcado submétrico configurable (`10×10 cm`):** `MarcadorSubmetrico10cm` con presets `1×1..5×5`, validación atómica completa contra bordes/paredes/pasillos/puertas/ocupación/zona e independencia multi-piso vía clave canónica `clavePisoMarcado10` (`${almKey}::piso:${pisoKey}`). Operación experimental local; persistencia BD oficial permanece a `0,50 × 0,50 m`.
   - **Integridad visual y rendimiento:** Paridad pixel-a-pixel exacta V10 vs V11 en `#v4MapCanvas` (`563×662`: `azulEstiba=26822`, `ambarOcup=96`, `grisPlano=127`), benchmark `:5174` (`25k`, `100k`, `300k`, `1M`) a `59.9 FPS` (`16.7–16.8 ms p95`) y `hal076` HUD M03 a `60.0 FPS` (`10.10 ms`, `48 DrawCalls`).
2. **Bloque B — Centro Multi-IA Universal (`ai-provider-registry.ts`, `catalogo-modelos-ia.service.ts`, `proveedores-ia.adaptadores.ts`, `seguridad-endpoint-ia.util.ts`, `integraciones-ia.service.ts`, `orquestador-proveedores-ia.service.ts`, `panel-integraciones-ia.tsx`):**
   - **Desajuste NVIDIA/Anthropic y `AIProviderRegistry` (33 proveedores):** detección por prefijos/límites de palabra sin falsos positivos `'o1'`/`'o3'`, advertencia en UI sin sobrescribir selector del usuario ni enviar claves cruzadas (`B-MISMATCH` y `B-CROSS` PASS), más adaptadores productivos (`AdaptadorNvidia`, `AdaptadorOpenAiCompatibleGenerico`, `AdaptadorCohere`, `AdaptadorAzureOpenAI`, `AdaptadorCloudflareWorkersAI`, `AdaptadorEmpresarialOAuthIam`).
   - **Catálogo, Seguridad y Failover:** `CatalogoModelosIA` (caché 5m, 12 capacidades, modelos manuales persistentes tras `F5`), Anti-SSRF estructural síncrono + DNS (`SeguridadEndpointIaUtil`), sanitización de cabeceras y redacción de secretos, Circuit Breaker (`3` fallos / `30 s`), control de concurrencia y política estricta `permitirFailoverHaciaOtrosProveedores`, RBAC `403` Operador/Gerencia y Asistente solo lectura. Zero-DDL retrocompatible + propuesta SQL sin ejecutar `20261120_17_propuesta_proveedores_universales_hal077.sql`.
3. **Bloques C y D — Validación Integral en Chromium (`7/7` Suites, `0` Regresiones) y Documentación:**
   - `tests_playwright_hal077_canvas_zoom_marcado.py`: **Exit 0** (`29/29` zoom + 10 cm + colores V10/V11 + benchmark 4 densidades).
   - `tests_playwright_hal077_centro_multiai.py`: **Exit 0** (`10/10`: `B-CAT`, `B-MISMATCH`, `B-NVIDIA`, `B-CROSS`, `B-MULTI`, `B-MANUAL`, `B-SSRF`, `B-FAILOVER-ON`, `B-FAILOVER-OFF`, `B-RBAC`).
   - Regresiones secuenciales: `post_v07` (**24/24**), `v09` (**20/20**), `hal073` (**45/45**, mediana `226.0 ms`), `hal075` (**Exit 0**, `59.9 FPS`), `hal076` (**3/3**, `1M V11 29.9 FPS`).
   - Documentación: `17` informes creados en `docs/hal077/` (`canvas/` 7, `multi-ia/` 9, `DICTAMEN_FINAL.md`) + `registro-hallazgos.md`, `estado-implementacion.md`, `matriz-trazabilidad.md` y `HANDOFF.md` actualizados.
   - **Veredictos independientes:** `Canvas CAD` (**APROBADO CON LIMITACIONES**), `Centro Multi-IA` (**APROBADO CON LIMITACIONES**), `Integración global` (**APROBADO CON LIMITACIONES**).

---

## 0. [HISTÓRICO — `HAL-077`] Resumen Ejecutivo de Continuidad Inmediata (20/11/2026 — Superado por encabezado vigente `v2.20` / FASE 0 `2026-12-18`)

### 0.1 Ficha de Control de Sesión
- **Última tarea ejecutada (`HAL-077` Bloque A + Bloque B + Certificación 7 Suites + Documentación):**
  1. Estabilización completa de zoom anclado al cursor en `ControladorCamaraCadV11` y clave por piso `clavePisoMarcado10` en `page.tsx`, logrando `<= 0.0004 px` en todos los DPR.
  2. Implementación de `AIProviderRegistry` (33 proveedores), NVIDIA NIM, `CatalogoModelosIA`, Anti-SSRF síncrono+DNS, Circuit Breaker, política de failover, UI universal y validación `10/10` (`B-SSRF`, `B-FAILOVER-*`, `B-RBAC`) con `"gemini 1"` intacta.
  3. Ejecución secuencial limpia de las 7 suites Playwright en verde, generación de `17` documentos en `docs/hal077/` y actualización de gobierno sin `git push`.
- **Próxima acción concreta (si el usuario lo autoriza):**
  1. Autorizar revisión/push local cuando lo considere pertinente (`git push` prohibido sin instrucción expresa).
  2. Para tráfico pagado real en proveedor Google (`"gemini 1"`, `AQ.…••••••••0rQg`), recargar créditos en Google AI Studio (`HTTP 402`), y suministrar claves reales si desea validar en vivo proveedores adicionales actualmente verificados mediante simuladores `SIM-*`.
  3. Si decide persistir microceldas `10 cm` o tabla normalizada multi-proveedor en PostgreSQL, revisar y aprobar formalmente las propuestas SQL sin ejecutar (`mascara_subceldas` / `20261120_17_propuesta_proveedores_universales_hal077.sql`).

### Histórico de Referencia Previo (`HAL-076`, 19/11/2026)
- **Versión anterior `2.11` (`HAL-076`, rama `feature/m03-canvas-cad-optimizado-v11`, commit `0f361f2` / `e5fae10`):**
1. **Arquitectura Canvas CAD V11 Modular (`gestion-operativa-web/src/compartido/canvas-v11/`):**
   - `motor-geometria-10cm.ts`: Geometría afín métrica en centímetros, proyección bidireccional mundo $\leftrightarrow$ pantalla, indexación 1D/2D para 1,000,000 de microceldas y viewport culling estricto.
   - `canvas-render-scheduler.ts`: Bucle inteligente coordinado por `requestAnimationFrame`, dirty tracking por capas y regiones, coalescing de puntero y suspensión automática en reposo (0 % CPU idle).
   - `batching-ocupaciones-v11.ts`: Memoria contigua `Uint8Array` (0.95 MB RAM para 1M celdas, -98.6 % de memoria vs objetos JS) y run-length horizontal batching lineal $O(N)$.
   - `spatial-tile-manager.ts`: Mosaicos de 64×64 celdas con versionado y caché LRU acotada (0.5 MB).
   - `lod-adaptativo-v11.ts`: 4 niveles LOD (5m, 1m, 50cm, 10cm) con banda de histéresis $\pm 0.05$ anti-flickering.
   - `motor-capas-v11.ts`: Orquestador de capas independientes con reporte de telemetría.
   - `analisis-workers-v11.ts`: Módulo de evaluación A/B de Web Workers / OffscreenCanvas.
   - `panel-diagnostico-v11.tsx`: HUD interactivo flotante en tiempo real con métricas (FPS, Frame Time, Draw Calls, Celdas visibles) y controles diagnósticos A/B.
2. **Integración No Destructiva en M03 (`page.tsx`):**
   - Feature flags: `#btnToggleV11Engine` (`⚡ V11`) y `#btnToggleV11Hud` (`📊 HUD`) integrados en `#v9SpatialMetricsBar`.
   - V10 se conserva como motor primario por defecto. Conmutación en caliente bidireccional instantánea sin recarga de página (`F5`).
   - Pliegue superior M03 estrictamente preservado: `#v4MapCanvas` en `y = 405.2px` (`<= 420px`).
3. **Verificación Matemática y Geométrica de 10 cm:**
   - 1,000,000 de microceldas lógicas ($100 \times 100\text{ m} = 10,000\text{ m}^2$) evaluadas sin materializar 1M de objetos JS.
   - Caso obligatorio validado formalmente: 1 microcelda ocupada (col=2, row=2, subíndice 12 de 25) dejando las otras 24 microceldas libres en el cuadrante macro de 50 cm.
4. **Benchmark Comparativo V10 vs V11 (1,000,000 Celdas):**
   - 25,000 celdas: 59.9 FPS (16.7 ms frame time).
   - 100,000 celdas: 59.9 FPS (16.7 ms frame time).
   - 1,000,000 celdas: Canvas V11 alcanza 15.0 FPS p50 (66.7 ms frame time, p95 83.4 ms), superando a V10 (12.0 FPS, 83.4 ms frame time, p95 100.0 ms).
   - En M03 real (`ALM-LOA-COMPLEJO`): **60.0 FPS constantes**, **6.70 ms Frame Time p50**, y reducción a **44 Draw Calls**.
5. **Evaluación de Web Workers / OffscreenCanvas:**
   - Se concluye mantener el renderizado en el Main Thread optimizado debido a que Web Workers añaden latencia de entrada de 3.5–6.2 ms por serialización `postMessage` y desincronizan las capas DOM (tooltips, pin GPS).
6. **Esquema de Persistencia PostgreSQL de 10 cm:**
   - Propuesta de extensión transaccional mediante máscara de bits de 25 bits (`mascara_subceldas integer`) que preserva la estructura actual sin añadir filas adicionales.
7. **Entregables Normativos Completados en `docs/canvas-v11/`:**
   - `AUDITORIA_INICIAL.md`, `ARQUITECTURA.md`, `OPTIMIZACIONES_IMPLEMENTADAS.md`, `PRUEBAS_GEOMETRICAS.md`, `BENCHMARK_ANTES_DESPUES.md`, `ANALISIS_WORKERS.md`, `ANALISIS_MEMORIA.md`, `INTEGRIDAD_POSTGRESQL.md`, `REGRESIONES_M03_M06.md`, `GUIA_PRUEBAS_MANUALES.md`, `DICTAMEN_FINAL.md` + evidencias JSON y capturas PNG.
8. **Batería de Pruebas Playwright (47/47 Aprobadas, 0 Fallos):**
   - `tests_playwright_hal076_canvas_v11.py`: **3/3 PASOS APROBADOS** (Geometría 10 cm, Benchmark 1M, M03 E2E HUD en 40.23s).
   - `tests_playwright_correcciones_post_v07.py`: **24/24 APROBADOS**.
   - `tests_playwright_v09_inteligencia_espacial_multi_ia.py`: **20/20 APROBADOS**.
   - Dictamen Final: **APROBADO CON LIMITACIONES**.

---

## 0. [HISTÓRICO — `HAL-073`] Resumen Ejecutivo de Continuidad Inmediata (19/11/2026 — Superado por encabezado vigente `v2.20` / FASE 0 `2026-12-18`)

### 0.1 Ficha de Control de Sesión
- **Última tarea ejecutada (Continuación `HAL-073` — Reinicio de servicios, indicador de modelo IA en uso/activo y modificación de tamaño de ventana):**
  1. Arranque de Docker Desktop / contenedor PostgreSQL 17 (`5433`), compilación limpia NestJS API (`4000`) y arranque de servidor Web Next.js dev (`3000`).
  2. Eliminación de `15` notificaciones residuales `TEST-PW-*` en PostgreSQL y añadido de limpieza automática `TEST-PW-%` en `tests_playwright_hal073_asistente_flotante_ia.py` y `tests_playwright_v09_inteligencia_espacial_multi_ia.py`.
  3. Ampliación de `obtenerEstadoPublico` (`asistente-logistico.service.ts`) y rediseño de `asistente-logistico-drawer.tsx` para mostrar modelo IA en uso + estado activo/inactivo y permitir redimensionado (`Compacto`/`Estándar`/`Ampliado` + arrastre interactivo).
  4. Certificación tras las ediciones finales en Chromium real: `tests_playwright_hal073_asistente_flotante_ia.py` (**45/45 APROBADOS**, incluyendo `A16` y `A17`, mediana UI `254.0 ms`, máx `1699 ms`) y `tests_playwright_v09_inteligencia_espacial_multi_ia.py` (**20/20 APROBADOS** con `"gemini 1"` `AQ.…••••••••0rQg` intacta y `0` notificaciones `TEST-PW-*`).
  5. Actualización documental integral (`registro-hallazgos.md`, `estado-implementacion.md`, `matriz-trazabilidad.md`, `PRODUCT.md`, `DESIGN.md` y `HANDOFF.md` `v2.8`).
- **Archivos modificados en este incremento:**
  - `gestion-operativa-api/src/modulos/asistente-logistico/asistente-logistico.service.ts`
  - `gestion-operativa-web/src/compartido/componentes/asistente-logistico-drawer.tsx`
  - `tests_playwright_hal073_asistente_flotante_ia.py` + `evidencias_playwright_hal073/` (`02_desktop_1920_m03_abierto.png`, `03_desktop_1920_minimizado.png`, `10_grupo_c_conversacion_contexto.png`, `reporte_hal073.json`)
  - `tests_playwright_v09_inteligencia_espacial_multi_ia.py`
  - Documentación: `registro-hallazgos.md`, `estado-implementacion.md`, `matriz-trazabilidad.md`, `PRODUCT.md`, `DESIGN.md`, `HANDOFF.md`.
- **Nota sobre `tests_playwright_m03_m06_unificado_pdf_ia.py`:** Su Paso `GRP-A01` aún intenta `.select_option("ingreso")` sobre `#formTipoMovimiento` deshabilitado intencionalmente por decisión `HAL-069`.
- **Próxima acción concreta:**
  1. Recargar créditos de facturación o activar una clave operativa en Google AI Studio / OpenAI / Anthropic si se desea chat externo real pagado con `"gemini 1"` (`AQ.…••••••••0rQg`, actualmente diagnosticado `HTTP 402 · RESOURCE_EXHAUSTED` en generación).
  2. Revisión del usuario para aprobar ejecución de DDL propuesta (`20261118_16_propuesta_multi_ia_espacial_v09.sql`) si desea normalización relacional adicional a la bóveda ya operativa y autorizar `git push` cuando estime oportuno.

---
### 0.2 Tabla Consolidada de Estado por Módulo y Sistema (Sección 17)

| Módulo / Sistema | Estado real | Últimos cambios | Pruebas verificadas | Problemas pendientes | Siguiente acción |
|---|---|---|---|---|---|
| **Infraestructura** | **Validado** | Docker PostgreSQL 17 (`5433`), API NestJS (`4000`) y Web Next.js (`3000`) activos y verificados. | `tsc --noEmit` 0 errores en API y Web; healthcheck BD OK. | Ninguno. | Mantener servicios para operación o pruebas. |
| **Autenticación** | **Validado** | Login con Argon2id, sesiones SHA-256 revocables, cookies `HttpOnly` y adopción de rol `ejecucion_autenticacion` (`HAL-030`). | `tests_playwright_cuatro_almacenes_m03_m06.py`, `tests_playwright_verificacion_final.py` (`AUT-01`). | Ninguno funcional. | Mantener cobertura en suites de regresión Playwright. |
| **Seguridad** | **Validado** | RLS activo en PostgreSQL 17, `RolesGuard` estricto, sanitización de path traversal y fallo rápido obligatorio de `SGO_ADMIN_PASSWORD` en 25 scripts (`HAL-050`). | Verificación de 0 contraseñas en texto plano y fallo rápido `Exit Code 1` sin `SGO_ADMIN_PASSWORD`. | Contraseña histórica figura en commits previos de Git (`HAL-050`). | Solicitar autorización para rotar la contraseña de `administrador@losandes.pe`. |
| **Notificaciones** | **Validado** | Bandeja de salida transaccional Outbox (`eventos_pendientes_notificacion`), procesador cada 5s, campana con contador y `/notificaciones`. | `test-e2e-lay01.py` y verificación en flujos de M00–M06. | Ninguno. | Conservar emisión Outbox en nuevas operaciones. |
| **M00 (Finanzas)** | **Validado** | Cuentas, movimientos, facturación, anulación y transferencias con bloqueo ordenado `FOR UPDATE` sin columna ficticia `saldo_actual` (`HAL-032`). | `tests_playwright_reconstruccion_maestra.py` (`M00-01`), `test-e2e-m00.py` (9/9). | Ninguno. | Mantener sin cambios salvo nuevos requerimientos. |
| **M01 (Gastos)** | **Validado** | Rendiciones en borrador, envío, aprobación independiente (`aprobador !== rendidor`), rechazo con motivo y contabilización en M00. | `tests_playwright_reconstruccion_maestra.py` (`M01-01`), `test-e2e-m01.py` (12/12). | Ninguno. | Mantener sin cambios salvo nuevos requerimientos. |
| **M02 (Asistencia)** | **Validado (Web)** | Horarios, turnos, excepciones, marcación manual web, prevención de doble jornada abierta y corrección auditada con campos validados. | `tests_playwright_reconstruccion_maestra.py` (`M02-01`), `test-e2e-m02.py` (10/10). | Marcación biométrica móvil depende de `gestion-operativa-movil` (No iniciado). | Conservar marcación web como «Manual». |
| **M03 (Depósito General)** | **Validado** | Complejo Único 59×71m (ALM-LOA-COMPLEJO, 21 zonas, 2 pisos, 4 puertas, RN-01) y 4 almacenes reales (`ALM-LOA-A`, `ALM-LOA-B`, `ALM-LOA-C` con 2 pisos, `ALM-LOA-D`), exclusión de `SC` y `OF` (`HAL-056`), selector global sin rebote (`HAL-031`), capa fantasma `n-1` y autoajuste sin scrollbars (`72ab3fa`). | `tests_playwright_cuatro_almacenes_m03_m06.py` (35/35), `tests_playwright_verificacion_final.py` (`VIS-01`..`VIS-03`). | Ninguno. | Mantener vista unificada V05 y los 4 almacenes reales. |
| **CAD (Diseñador M03)** | **Validado** | Cotas geométricas exactas (`12,75 m`) vs cuadrantes completos (`0,50 × 0,50 m`), sectores de 2° piso `C-2A` (`184,875 m²`) y `C-2B` (`159,375 m²`) en Almacén C (`HAL-056`), protección RN-08 y sincronización de última revisión (`HAL-053`). | `tests_playwright_cuatro_almacenes_m03_m06.py` (`C-P01`..`C-P12`, 35/35), `tests_playwright_verificacion_final.py` (`CAD-01`..`CAD-05`). | Ninguno. | Mantener cobertura Playwright sobre los 4 almacenes y sus pisos. |
| **Inventario (Operación M03)** | **Validado** | Ingresos validados en estiba (RN-01..RN-10), bloqueo fuera de `C-2A`/`C-2B` en Piso 2 de C, reubicación entre `C-2A` y `C-2B` y entre pisos, salida parcial/total con 3 modos y navegación directa `M03 → M06` (`#btnVerEnArchivoM06`, `HAL-057`). | `tests_playwright_cuatro_almacenes_m03_m06.py` (35/35), `tests_playwright_verificacion_final.py` (`GPS-01`..`GPS-03`, `SAL-01`..`SAL-06`). | Ninguno. | Mantener cobertura E2E en salidas, GPS y navegación a M06. |
| **M04 (Acceso y Garita)** | **Validado** | Padrón de personas y vehículos, pases de seguridad por vigencia, bitácora de entradas/salidas y trigger `validar_autorizacion_visita`. | `tests_playwright_reconstruccion_maestra.py` (`M04-01`), `test-e2e-m04.py` (13/13). | Ninguno. | Mantener en suite de regresión. |
| **M05 (Expedientes SUNAT)** | **Validado** | Expedientes aduaneros DAM internos, actuaciones inmutables, bloqueos vinculados a inventario y plazos/alertas. | `tests_playwright_reconstruccion_maestra.py` (`M05-01`), `test-e2e-m05.py` (9/9). | Ninguno (integración externa con SUNAT fuera de alcance). | Conservar alcance interno actual. |
| **M06 (Archivo Documental)** | **Validado** | **0 tarjetas KPI** (retiradas definitivamente en `2af7124`), apertura automática de `#modalDetalleExpediente` al navegar desde M03 (`?expedienteId=<UUID>`, `HAL-057`) idéntica al icono del ojo, versiones PDF inmutables y desacople documental (`COR-08`). | `tests_playwright_cuatro_almacenes_m03_m06.py` (`M03-M06-POS`, `M03-M06-F5`, `M03-M06-CLOSE`, `M03-M06-NEG-01`, `M03-M06-NEG-02`), `tests_playwright_verificacion_final.py`. | 14 expedientes residuales de depuración en estado `pendiente` sin cuadrantes asignados. | Programar limpieza selectiva no destructiva. |
| **M07 (Clave SOL)** | **Validado (Informativo)** | Pantalla estática `/pendientes/clave-sol` («Pendiente de implementación») sin CRUD ni tablas. | `tests_playwright_reconstruccion_maestra.py` (`M07-01`). | Ninguno (no implementar CRUD sin orden expresa). | Mantener como módulo informativo. |
| **M08 (Simplificadas)** | **Validado (Informativo)** | Pantalla estática `/pendientes/simplificadas` («Pendiente de implementación») sin CRUD ni tablas. | `tests_playwright_reconstruccion_maestra.py` (`M08-01`). | Ninguno (no implementar CRUD sin orden expresa). | Mantener como módulo informativo. |
| **Auditoría** | **Validado** | Captura transaccional en 69 tablas con diffs JSONB (`valores_anteriores`/`valores_posteriores`), redacción de secretos y pantalla `/auditoria` con exportación CSV. | `tests_playwright_reconstruccion_maestra.py` (`TRV-01`), `test-e2e-lay01.py`. | Ninguno. | Actualizar `cobertura-auditoria.md` si se crean tablas nuevas. |
| **Design System V07 & Responsive (`P59`–`P65`)** | **Validado** | `PRODUCT.md`, `DESIGN.md`, tokens corporativos Los Andes (`--ds-navy`, `--ds-petroleo`, `--ds-dorado`), componentes compartidos V07, shell con breadcrumb contextual y `aria-current="page"`, `Escape` popovers, tablas M03/M06 completas a `1440px` (`scrollDiff=0px`), contraste WCAG AA (`8.86:1`), `Tab`, `prefers-reduced-motion` y 7 resoluciones (`1920..390`) con `0` overflow (`HAL-068`). | `tests_playwright_ui_ux_v07.py` (35/35), `impeccable detect` (`0` hallazgos), `tests_playwright_verificacion_final.py` (`P59`..`P65`). | Ninguno. | Reutilizar tokens y componentes de `DESIGN.md` en toda nueva vista. |
| **PostgreSQL** | **Validado** | PostgreSQL 17 (puerto `5433`), 14 migraciones activas, complejo único `ALM-LOA-COMPLEJO` + 4 almacenes históricos verificados (`count=5` en `H01`), RLS estricto intacto. | `tests_playwright_ui_ux_v07.py` (`H01`), `tests_playwright_m03_paridad_integral.py` (67/67). | 14 registros históricos de depuración conservados sin borrado destructivo. | Respetar prohibición de `down -v` o limpiezas no autorizadas. |
| **M03 (Inteligencia Espacial V09)** | **Validado** | 16 métricas CAD vs `0,25 m²`, barra compacta `#v9SpatialMetricsBar` (`#v4MapCanvas` `y=402.4px`), SC `53,90 m²` vs `49,00 m²` (`196` celdas), buscador continuo `3×4 m` con rotación/fragmentación, 3 modos de mapa y herramienta CAD `#modeMeasure` solo lectura (`HAL-072`). | `tests_playwright_v09_inteligencia_espacial_multi_ia.py` (`V09-A01..A05`, `V09-B01..B02`, `V09-G02`, `V09-G04`). | Ninguno. | Conservar separación geométrica CAD vs malla operativa `0,25 m²`. |
| **Centro Multi-IA & Orquestador (`HAL-072` + `HAL-073`)** | **Validado** | Exclusividad Administración (`403` Operador y `Gerencia`), llave gitignored `llave-maestra-ia.txt`, flujo 4 pasos, múltiples keys por proveedor, clasificación `HTTP 402` (`cuota_agotada`), sondeo real `generarRespuestaAsistente` (preservando `soloCatalogo=true` en M06), filtrado `-tts`, ámbitos unificados `['chatbot', 'extraccion_m06']`, failover `1..N`, sincronización `sincronizarRuntimePendienteAdmin` bajo RLS y 16 métricas locales. | `tests_playwright_hal073_asistente_flotante_ia.py` (`D00`, `D01` `11 req / 10,005 tok`, `D02`, `E01..E05`, `E07`) + `tests_playwright_v09_inteligencia_espacial_multi_ia.py` (`20/20`). | Propuesta DDL `20261118_16` pendiente de aprobación; `"gemini 1"` (`AQ.…••••••••0rQg`) con saldo prepago agotado en Google AI Studio (`HTTP 402`). | Conservar bóveda cifrada AES-256-GCM y snapshot/restore en suites Playwright. |
| **Asistente Logístico «Los Andes» (`HAL-072` + `HAL-073`)** | **Validado** | Lanzador flotante global abajo-derecha redimensionable (`Compacto` `360×480` `S`, `Estándar` `400×600` `M`, `Ampliado` `540×720` `L`, arrastre en borde superior izquierdo), barra visible `[data-testid="barra-estado-modelo-ia"]` con modelo en uso y estado (`IA Activa` / `IA Inactiva · Respaldo local`), burbuja minimizada con píldora de estado, `cargando` cancelable, persistencia `sessionStorage` por usuario/org, 11 herramientas solo lectura (RBAC+RLS), motor de 3 clases e insignia por mensaje. | `tests_playwright_hal073_asistente_flotante_ia.py` (**45/45**, incl. `A16` y `A17`, mediana `254.0 ms`) + `tests_playwright_v09_inteligencia_espacial_multi_ia.py` (**20/20**). | Ninguno. | Mantener política estricta de solo lectura sin exposición de secretos. |
| **Playwright** | **Validado** | Suites reales Chromium con `SGO_ADMIN_PASSWORD`: HAL-073 Asistente Flotante & IA (`tests_playwright_hal073_asistente_flotante_ia.py`, **45/45**), V09 (`tests_playwright_v09_inteligencia_espacial_multi_ia.py`, **20/20** con snapshot/restore y purga `TEST-PW-*` en notificaciones), y regresiones previas vigentes Post-V07 (**24/24**) e Iconografía M06 (`0` KPIs, **14/14**). | `HAL-073` (45/45), `V09` (20/20), `Post-V07` (24/24), `M06` (14/14). | Ninguno. | Ejecutar suites ante cambios en M03, M06, Multi-IA o Asistente. |
| **Documentación y trazabilidad** | **Validado** | Política permanente en `AGENTS.md`, `PRODUCT.md`, `DESIGN.md`, `registro-hallazgos.md` (`HAL-073`), `estado-implementacion.md` (`Sección 28`), `matriz-trazabilidad.md` (`v2.0`) y `HANDOFF.md` (`v2.8`) conciliados al 19/11/2026. | Verificación cruzada, escaneo de secretos y `git diff --check`. | Ninguno. | Aplicar el ciclo obligatorio en cada modificación futura. |

---

## 1. Resumen de Entregables por Módulo (Historial Acumulado)

| Módulo / Hito | Backend NestJS | Frontend Next.js | Base de Datos & Auditoría | Suite E2E | Estado |
|---|---|---|---|---|---|
| **LAY 01 - Fundación & Shell** | Autenticación Argon2id, tokens de sesión, Outbox service, auditoría diffs. | Shell Web, Dark/Light mode, Campana + Drawer Notificaciones, `/inicio`, `/auditoria`. | PostgreSQL 17 (puerto 5433), Migraciones 01 a 10, RLS activo, roles técnicos. | `test-e2e-lay01.py` (8/8) | Completado |
| **LAY 02–06 - M03 Plano Espacial & Creación Libre** | Validación geométrica Shoelace, colisiones AABB/SAT, persistencia de polígonos libres (`puntos_poligono_json`). | Editor 2D/3D isométrico SVG, asistente de matriz, control de versiones, modal ampliado (`max-w-6xl`) con mesa de trazo CAD (`600x380 px`), posicionamiento libre de puntos por arrastre/clic y presets rápidos. | `versiones_planos`, `niveles`, `zonas`, `estanterias`, `ubicaciones`, `almacenes` con soporte perimetral. | `test-e2e-lay02.py` (12/12) | Completado |
| **LAY 07–08 - M03 Stock & Kardex** | Catálogos maestros, movimientos doble partida, bloqueos/cuarentena con liberación. RLS session context injection en repositorios. | `/inventario-deposito` con plano interactivo y distribución en vivo como vista principal, selector de almacén, controles de zoom (+/-), inspección al clic, panel lateral de pintado de celdas sin sobreposición y reporte de llenado. | `movimientos_inventario`, `asientos_inventario`, `bloqueos_inventario`, vistas disponibilidad. | `test-e2e-lay07.py` (16/16) | Completado |
| **M00 - Finanzas & Flujo de Caja** | Cuentas bancarias, cajas chicas, facturación, transferencias correlacionadas, anulación. | `/ingresos-egresos` con 5 pestañas, modales de egreso/ingreso/transferencia. | `cuentas_financieras`, `movimientos_financieros`, `comprobantes_pago`. | `test-e2e-m00.py` (9/9) | Completado |
| **M01 - Gastos de Personal** | Rendiciones en borrador, flujo multinivel con bloqueo de auto-aprobación, desembolso en M00. | `/gastos-usuarios` con bandeja de aprobación, detalle de rendición y modales. | `categorias_gastos`, `gastos_usuarios`, `decisiones_gastos`. | `test-e2e-m01.py` (12/12) | Completado |
| **M02 - Asistencia Laboral** | Horarios, turnos, marcaciones de entrada/salida, prevención de doble jornada, correcciones. | `/asistencia` con marcación en tiempo real, panel de jornadas, reportes y métricas. | `horarios_asistencia`, `jornadas_asistencia`, `excepciones_asistencia`, `correcciones_asistencia`. | `test-e2e-m02.py` (10/10) | Completado |
| **M04 - Control de Acceso & Garita** | Padrón de personas/vehículos, pases de seguridad, bitácora de garita, validación de vigencia. | `/acceso-deposito` con bitácora en vivo, padrones, modales de registro e ingreso. | `personas_acceso`, `vehiculos`, `autorizaciones_acceso`, `visitas_deposito`. | `test-e2e-m04.py` (13/13) | Completado |
| **M05 - Expedientes SUNAT / DAM** | Expedientes DAM, actuaciones oficiales inmutables, vinculación de inmovilizaciones, plazos. | `/expedientes-sunat` con monitor de plazos por vencer, visor de actuaciones y modales. | `expedientes_aduaneros`, `actuaciones_expedientes`, `bloqueos_expedientes`, `plazos_expedientes`. | `test-e2e-m05.py` (9/9) | Completado |
| **M06 - Archivo Documental & Custodia** | Ubicaciones físicas (estantes/cajas), catálogo documental, préstamos, devoluciones, traslados. | `/archivo-documental` con control de estanterías, préstamos vigentes y visor histórico. | `ubicaciones_archivo`, `registros_archivo`, `prestamos_archivo`, `movimientos_archivo`. | `test-e2e-m06.py` (10/10) | Completado |
| **M07 - Clave SOL** | Pantalla informativa estática sin persistencia ni CRUD. | `/pendientes/clave-sol` | N/A (Sin tablas requeridas) | Verificación visual | Completado |
| **M08 - Simplificadas** | Pantalla informativa estática sin persistencia ni CRUD. | `/pendientes/simplificadas` | N/A (Sin tablas requeridas) | Verificación visual | Completado |

---

## 2. Indicadores de Calidad y Pruebas
- **Total de Pruebas Automatizadas:** 120 pruebas E2E ejecutadas (11 suites completas: LAY 01, LAY 02, LAY 07, M00, M01, M02, M04, M05, M06, M03-M06 Integración, M03 Flujo Integral).
- **Tasa de Aprobación:** **100% (120/120 exitosas)**.
- **Compilación de Backend NestJS:** `pnpm run build` completado sin errores.
- **Compilación de Frontend Next.js 15:** `pnpm run build` completado con 20 rutas estáticas optimizadas (`pnpm exec tsc --noEmit` exit 0).
- **Cero Datos Ficticios:** Todos los módulos operan sobre PostgreSQL 17 real con estados vacíos naturales y aislamiento estricto por RLS.
- **Nomenclatura en Español:** 100% de apego a convenciones de nombrado en base de datos, código y contratos de API.

---

## 3. Credenciales y Parámetros de Operación
- **URL Base API:** `http://127.0.0.1:4000/api/v1`
- **URL Frontend Web:** `http://localhost:3000`
- **Puerto PostgreSQL:** `127.0.0.1:5433`
- **Usuario Administrador Real:** `administrador@losandes.pe` (o variable `SGO_ADMIN_EMAIL`)
- **Contraseña Administrador Real:** `[REDACTADO — Definir mediante variable de entorno SGO_ADMIN_PASSWORD]`
- **ID de Organización Principal:** `f53ad4b2-7e9c-46e4-a701-b36a4fb57dbb`
- **M03 Interfaz Unificada (Selector Global, Formas Adaptables CAD & Pruebas Limpias):**
  1. **Selector Global Unificado (Header):** Selector de almacén activo y botón `+ Nuevo Almacén` reubicados a la cabecera principal (`xl:flex-row`), unificando la selección de manera persistente entre los 3 apartados: `1. Plano & Cuadrantes`, `2. Control de Ingresos`, `3. Diseñador CAD & Medidas`. Al cambiar de pestaña se mantiene exactamente el mismo almacén seleccionado.
  2. **Formas Base Adaptables del Almacén (Incluye Personalizado / Polígono Libre):** Galpones con perímetros configurables: `Rectangular`, `Forma en L` (con quiebre paramétrico y cuadrante de corte), `Forma en T` (con alas y tronco central), `Trapecio` (linderos diagonales) y **`Personalizado` (Polígono Libre por puntos)**. Permite definir número ilimitado de vértices con coordenadas exactas $X, Y$ en metros, presets rápidos (4 puntos, Pentágono, Hexágono, Forma en U), botón de auto-ajuste de dimensiones y renderizado con `clipPath: polygon(...)`, recorte del dot-grid, overlay SVG con trazo perimetral de 3px, cálculo exacto de área en $m^2$ mediante algoritmo Shoelace y cotas dinámicas en tiempo real.
  3. **Modal de Nuevo Almacén Enriquecido:** Selector interactivo de 5 formas, editor de vértices con etiquetas `P1`, `P2`, `P3`..., inputs numéricos $X, Y$, eliminación/adición de puntos, visualizador SVG isométrico en vivo y registro transaccional en PostgreSQL con soporte para el campo `contorno`.
  4. **Base de Datos Limpia para Pruebas:** Tablas `operacion.almacenes`, `operacion.zonas`, `operacion.ubicaciones`, `operacion.versiones_planos`, `operacion.niveles_planos` y `operacion.movimientos_inventario` en 0 registros. Usuario administrador real preservado y funcional para pruebas desde cero.
  5. **Apartado 1 (Plano & Cuadrantes - Operativo):** Muestra el galpón con su forma recortada fiel a escala (1m = 20px). Zoom suave a cuadrante clickeado sin tapar el mapa exterior, interacción dual con clic derecho + arrastre para panear libremente, y panel lateral con N° de Ingreso y Manifiesto separados.
  6. **Apartado 2 (Control de Ingresos):** Filtrado dinámico por el almacén activo seleccionado en la cabecera global, con estado vacío amigable cuando no hay registros y botón para ubicar en plano.
  7. **Apartado 3 (Diseñador CAD & Medidas):** Herramientas CAD completas con drag & drop directo con snapping de 0.5m, selector de forma base en la barra superior con recálculo dinámico de cotas y área en $m^2$.
- **Integración Depósito - Archivo Documental (HAL-019):**
  1. **Solución a `Loader2 is not defined`:** Icono importado formalmente de `lucide-react` en `inventario-deposito/page.tsx`, eliminando la caída a pantalla blanca durante el guardado de mercancía.
  2. **Estabilidad de Cámara y Zoom:** Detenida la propagación de clics en las celdas (`e.stopPropagation()` en `onClick` y `onMouseUp`). Al marcar o pintar cuadrantes, la cámara **no se resetea al centro ni interrumpe el paneo del operador**. Si la vista está en 100%, enfoca suavemente en la celda específica; si el operador ya se movió o está en zoom, la posición de pantalla se conserva exactamente donde está trabajando. Controles rápidos de zoom manual (+, -, 100%, Restablecer) disponibles en la cabecera del lienzo.
  3. **Conexión Bidireccional:** En `/archivo-documental`, cada expediente muestra el almacén con botón interactivo "Ver en Depósito" / "Asignar en Depósito". Al hacer clic, navega a `/inventario-deposito` con los datos precargados (`ingreso`, `cliente`, `almacenId`). Si no tiene celdas asignadas, abre automáticamente el panel lateral con notificación de orientación guiada.
  4. **Suite E2E Automatizada:** Se implementó y validó `test-e2e-deposito-documental.py` con 8/8 pruebas exitosas cubriendo login real, creación de expediente documental, verificación de endpoints de inventario, registro de movimientos transaccionales con clave UUID idempotente y respuesta HTTP 200 sin excepciones.
- **Resolución de Error `./645.js`:** Desincronización de caché `.next` causada por builds concurrentes solventada mediante purga limpia del directorio y re-lanzamiento de Next.js dev server (PID verificado y respondiendo HTTP 200).
- **HAL-017 Persistencia Transaccional & Indicadores Uniformes de Estado:**
  - Se vinculó el formulario lateral de `/inventario-deposito` con `POST /api/v1/inventario/movimientos` asegurando idempotencia estricta por UUID, doble partida contable e inserción atómica en `seguridad.eventos_auditoria`.
  - Doble capa de persistencia: sincronización asíncrona con el backend e hidratación/guardado en `localStorage` (`sgo_almacenes_deposito_v2`), eliminando la pérdida de datos tras recargar con `F5`.
  - Componente reusable `InsigniaEstadoOperacion` (`src/compartido/componentes/insignia-estado.tsx`) que soporta 6 estados visuales accesibles (con icono y texto descriptivo), distinción explícita de timestamps (Última Modificación vs. Refresco de Vista), visualización del responsable activo y retención completa de campos en caso de error para reintento inmediato.
- **HAL-018 Normalización de Contraste, Opacidad de Modales y Adaptabilidad Móvil:**
  - Tokens semánticos mapeados en `tailwind.config.js` y `globals.css` para resolver la transparencia accidental provocada por clases no reconocidas (`bg-card`, `border-border`).
  - Fondos 100% opacos en todas las ventanas modales y paneles flotantes (`bg-white` en modo claro, `bg-slate-900` en modo oscuro) eliminando cualquier traslúcido de tablas o botones subyacentes.
  - Contraste WCAG AAA en etiquetas de formulario (`text-slate-700`/`slate-200` en negrita), bordes visibles (`border-slate-300`/`slate-700`), badges saturados con fondo y borde distintivo, y soporte para selectores y opciones nativas.
  - Adaptabilidad para teléfonos móviles en `LayoutSistema`: menú hamburguesa, backdrop oscurecido al abrir navegación y eliminación del sobre-padding de escritorio en pantallas estrechas (`md:pl-64 pl-0`).
  - **HAL-020 Integración Fluida M03/M06, Zoom Adaptativo y Protección de Integridad CAD:**
  1. **Desasignación de Almacén en Expedientes Documentales:** En `gestion-operativa-api` (`archivo.dtos.ts` y `archivo.repositorio.ts`) se admitió explícitamente `almacenId: null` y `clienteId: null` en `ActualizarExpedienteDocumentalDto`, permitiendo que la opción `-- Ninguno / General --` guarde `NULL` en base de datos sin sobrescribir el valor previo.
  2. **Zoom Adaptativo y Centrado al Ubicar Mercancía:** Eliminado el zoom rígido de 220% que recortaba el área visible. La función `activarZoomAZona` calcula dinámicamente el bounding box de las celdas ocupadas por la mercancía localizada (o de la zona en su defecto) y ajusta un zoom óptimo acotado (1.15x a 1.45x) que garantiza que TODO el espacio ocupado por la mercadería quede plenamente visible y centrado en el mapa.
  3. **Efecto de Respiración (Pulsing Glow) en Celdas de Mercancía:** En `globals.css` se incorporó `@keyframes respiracion-mercancia` y la clase utilitaria `.animacion-respiracion-mercancia`, aplicándose en tiempo real a todos los cuadrantes del mapa que coinciden con el ingreso localizado.
  4. **Protección de Integridad en Diseñador CAD:** Verificación de mercancía activa con `tieneMercanciaZona(zonaId)`. Si una zona tiene celdas con inventario:
     - Se bloquea el arrastre en el lienzo SVG (cursor `cursor-not-allowed` y badge `🔒 Con Mercancía`).
     - En el inspector lateral se deshabilitan campos de ancho, largo, posición X, posición Y, filas, columnas y botón de eliminación, acompañados de un banner explicativo con candado `Lock`.
     - En el backend local se rechaza cualquier mutación estructural no autorizada sobre zonas pobladas.
  5. **Acceso Inmediato a Ficha Documental desde N° de Ingreso:** Conexión directa mediante modal portalizado a `document.body` (`z-[100]`) accesible desde:
     - La barra de notificación de localización ("Ver Ficha Documental").
     - El formulario lateral de asignación de celdas (botón "Ver Ficha Doc" junto a "N° Ingreso *").
     - La tabla de ingresos (Tab 2) con icono de ficha documental interactivo junto a cada código de ingreso.
     - Permite inspeccionar en un solo clic todos los metadatos del expediente, ubicación física de custodia y descarga de PDFs digitalizados.



   6. **HAL-021 Visor de PDF Integrado Embebido:**
      - **Backend (gestion-operativa-api):** Endpoint `GET /api/v1/documentos/versiones/:id/visualizar` con `Content-Disposition: inline` y streaming seguro. Soporte de token por query param y resolución por id de versión o documento padre (`documento_id` / `adj.id`).
      - **Frontend (gestion-operativa-web):** Componente `VisorPdfModal` con iframe embebido, streaming Blob URL autenticado, pantalla completa, descarga y atajo Escape. Integrado en Ficha Documental de Depósito y en Archivo Documental.
   7. **HAL-022 Gestión de Versiones Documentales e Inmutabilidad Estricta (Prohibido Eliminar):**
      - **Causa Raíz Resuelta:** En `almacenamiento-local.service.ts`, las consultas de `versiones_documentos` fallaban con 404 porque PostgreSQL Row Level Security (RLS) requiere el rol `ejecucion_operativa` y variables de sesión de usuario y organización (`operacion.usuario_id`, `operacion.organizacion_id`). Se implementó transacción en cliente de pool con `SET LOCAL ROLE ejecucion_operativa` y parámetros vinculados correctamente ($1), eliminando el 404 y cualquier error 500.
      - **Inmutabilidad Estricta:** Eliminada cualquier opción de eliminación (física o lógica) de archivos adjuntos en la interfaz web y APIs. Se preserva el archivo como custodia documental legal inmutable.
      - **Soporte de Versiones Multi-Nivel:**
        - Endpoints: `GET /documentos/:id/versiones` (listado histórico ordenado con usuario creador), `POST /documentos/:id/versiones` (subida de nueva versión autoincrementando versión $v+1$ y actualizando metadatos del adjunto), `GET /visualizar?version=N` y `GET /descargar?version=N`.
        - Subqueries en `archivo.repositorio.ts` para devolver todas las versiones en los listados y detalles de expedientes documentales.
        - `VisorPdfModal` con selector dinámico de versiones (`v1`, `v2`, `v3 (Vigente)`), botón **`+ Nueva Versión`** con formulario modal asistido y recarga reactiva.
        - Ficha de expediente en `/archivo-documental`: badges de versión vigente, botones `Ver PDF`, `Descargar`, `+ Nueva Versión` y acordeón `Historial ({n})` con tabla de todas las versiones pasadas.
   8. **HAL-023 Ergonometría de Ubicación Espacial y Adaptabilidad Vertical al Viewport:**
      - **Causa Raíz Resuelta:** Al hacer clic en "Ubicar en Plano" desde la tabla de ingresos o la Ficha Documental, el navegador permanecía en el tope superior y, debido a la acumulación vertical de cabeceras (~380px) y una altura rígida del mapa (`min-h-[720px]`), los cuadrantes de la mercadería quedaban cortados por debajo del área visible obligando a hacer scroll manual.
      - **Solución Implementada:**
        1. `contenedorLienzoRef` con `scrollIntoView({ behavior: 'smooth', block: 'start' })` y margen compensado `scroll-mt-6 md:scroll-mt-8`.
        2. Altura reactiva dinámica `h-[calc(100vh-230px)] min-h-[480px] max-h-[740px]` en lienzo 2D, diseñador CAD y panel de asignación, adaptada a cualquier resolución de pantalla.
        3. Pin marcador espacial interactivo (`📍 N° Ingreso: ...` con `animate-bounce`) flotando exactamente sobre los cuadrantes ocupados por la mercadería.
        4. Banner de mercadería localizada con atajos rápidos: `[Ver Ficha Documental]`, `[← Volver a Control de Ingresos]` y `[✕ Quitar Enfoque]`.
   9. **HAL-024 Paridad Visual y Operativa Completa M03 V05 (HTML V05):**
      - **Pestañas Estrictas (3):** `1. Plano & Cuadrantes` (mapa operativo + panel lateral de estiba), `2. Control de Ingresos` (tabla de stock con búsqueda en vivo, filtro por almacén, 'Ubicar en plano', visor PDF M06 y acciones contextuales), `3. Diseñador CAD & Medidas` (mapa inteligente con herramientas rect/brush/pan, reglas métricas graduadas cada 0.5m, barra de totales, gestión de capas con visibilidad toggle e inspector lateral de grupo).
      - **Selector Global de Almacén:** Cabecera unificada (`#wHeader`) con selector reactivo persistente, píldora de estado (`Operativo`), botón `+ Nuevo Almacén`, botón `Editar datos`, badge de cantidad de pisos y contador de almacenes registrados.
      - **Motor Geométrico Canvas:** 5 formas perimétricas completas (`Rectangular`, `Forma en L`, `Forma en T`, `Trapecio` y `Polígono Libre` con vértices métricos $X, Y$), algoritmo de inclusión de celdas (`geo.contains`), recorte perimétrico exacto (`ctx.clip()`) y contorno exterior destacado.
      - **Soporte Multi-Piso y Capa Fantasma (Ghost Layer):** Renderizado difuminado inerte del piso $n-1$ (`geo.ghost`) con control de opacidad ajustable (slider) y toggle de activación/desactivación.
      - **Persistencia Transaccional y Auditoría:** Migración SQL 12 (`20261018180000_12_deposito_cuadrantes_pisos_v05.sql`) aplicada en PostgreSQL 17 con RLS, Outbox y triggers de auditoría en `operacion.asignaciones_cuadrantes_inventario` y `operacion.almacenes`.
      - **Modales V05 Funcionales:** Modal de Almacén (con previsualizador SVG en vivo de las 5 formas), Modal de Piso (nombre, retiro e inset), Modal de Grupo CAD (nombre, notas y selector de 7 funciones de área), Modal de Salida (validación de saldo y motivo) y Modal de Traslado (validación de nivel y registro transaccional).
      - **Validación Automatizada E2E:** 100% aprobado en suites `test-e2e-deposito-documental.py`, `test-e2e-lay07.py` y `test-e2e-lay02.py`.
   10. **HAL-025 Inmutabilidad de Planos y Claves Únicas de Piso en React:**
       - **Persistencia CAD en Planos Publicados:** `guardarCuadrantesCad` en `almacenes.repositorio.ts` detecta si el plano publicado es inmutable y genera una nueva revisión en estado `borrador` incrementando `numero_revision = max_rev + 1`, permitiendo guardar zonas sin restricciones de inmutabilidad.
       - **Eliminación de Claves Duplicadas (`key='1'`):** Función `normalizarPisos` en frontend con deduplicación de IDs y sufijos indexados en selectores (`v4-fl-${f.id}-${idx}`, `cad-fl-${f.id}-${idx}`, `traslado-fl-${f.id}-${idx}`). Normalización de filas en `operacion.niveles_edificio`.
   11. **HAL-026 Detección de Ubicación / Afiliación y Control de Redirección GPS:**
       - **Auditoría de Cuadrantes en M06:** `listarExpedientesDocumentales` y `obtenerExpedienteDocumentalPorId` devuelven el conteo de cuadrantes activos asignados (`cantidadCuadrantesAsignados`).
       - **Botón GPS Condicional:** El botón con icono `MapPin` se muestra activo únicamente para documentos ubicados y afiliados a una zona operativa vigente. Para expedientes sin cuadrantes o con zona eliminada, se presenta atenuado con tooltip explicativo y alerta toast bloqueando la redirección ciega.
       - **Aviso Guiado en Depósito:** Al acceder mediante query param `?ingreso=...` a `/inventario-deposito`, si el documento no tiene cuadrantes asignados o su zona fue retirada en el diseñador CAD, se notifica de forma clara.
    12. **HAL-030 Auditoría Maestra y Requerimientos Funcionales Word (21 de octubre de 2026):**
        - **Migración 13 y Manifiesto Conciliado:** Hash de Migración 12 intacto (`0621e3...`). Migración 13 aplicada y registrada con SHA-256 (`13fbf8...`). Índice parcial `WHERE (estado = 'activo')` para reuso de celdas liberadas/reubicadas. Soporte para `altura_metros` y FK a expedientes.
        - **Backend Robusto y Seguro:** Endpoints transaccionales dedicados `POST /api/v1/inventario/reubicaciones-deposito` y `POST /api/v1/inventario/salidas-deposito`. Detección 409 Conflict ante solapamiento de celdas. Resolución precisa UUID/piso ordinal. RolesGuard estricto para acciones sensibles (`aprobar`, `contabilizar`, `anular`, `publicar`). Adopción de rol `ejecucion_autenticacion` en login. Atomicidad con bloqueo determinista `FOR UPDATE` en transferencias M00. Sanitización de path traversal en almacenamiento local. Validación de horas y campos en M02.
        - **Frontend Operativo Enriquecido:** Ficha contextual interactiva al hacer clic en celdas ocupadas con acciones directas de Salida, Reubicación y Consulta de Ficha Documental. Búsqueda reactiva con autocompletado en tiempo real contra expedientes M06 mostrando status badges (`● Ubicado` / `○ Sin ubicación`). Dirty state tracking en Diseñador CAD ("Guardar plano" inactivo si no hay modificaciones). Zoom envolvente adaptativo automático al centrar mercancía. Persistencia de último almacén visitado. Límites estrictos y altura de pisos en metros. Eliminación de datos demo/almacenes falsos. Corrección de rutas de exportación CSV y propietarios.
        - **Compilación y Verificación de Tipos:** `pnpm run build` en NestJS API (0 errores) y `pnpm exec tsc --noEmit` en Next.js Web (0 errores).
    13. **HAL-031 Corrección del Selector Global de Almacenes (M03):**
        - **Causa Raíz:** Rebote involuntario al primer almacén al cambiar de opción en `#warehousePicker` debido a ciclo de dependencias en `cargarAlmacenes(almacenActivoId)` donde `ultimoAlmId` en localStorage prevalecía sobre `almacenActivoId`, sumado a candado de `searchParams` y desincronización de niveles de piso.
        - **Solución:** Desacoplamiento mediante `almacenActivoIdRef`, función `cambiarAlmacenActivo` con persistencia síncrona en storage y purga de URL params, inicialización dinámica del primer piso según niveles del almacén activo y vaciado de selecciones operativas para prevenir mezcla de datos.
        - **Verificación:** 0 errores en compilación TypeScript (`tsc --noEmit`).
    14. **HAL-032 Corrección de Bloqueo y Consulta de Saldos en Transferencias M00:**
        - **Causa Raíz:** Consulta `FOR UPDATE` en `transferirEntreCuentas` intentaba proyectar la columna física inexistente `saldo_actual` de `operacion.cuentas_financieras`.
        - **Solución:** Corrección de consulta para bloquear columnas existentes (`id, nombre, esta_activo`) y cálculo dinámico seguro del saldo de origen a través de `buscarCuentaCliente(...)`.
        - **Verificación:** Suite `test-e2e-m00.py` aprobada 9/9.
    15. **HAL-033 Corrección de Proyecciones y Saldos en Reubicaciones y Salidas M03:**
        - **Causa Raíz:** En `reubicarMercanciaDeposito` y `registrarSalidaDeposito` se proyectaba la columna inexistente `m.almacen_id` en `operacion.movimientos_inventario`, y en salidas se consultaba `tipo_movimiento` en `operacion.asientos_inventario`.
        - **Solución:** Eliminación de `m.almacen_id` de la proyección directa y cálculo de saldo acumulado mediante `COALESCE(SUM(cantidad), 0)`.
        - **Verificación:** Suite `test-e2e-m03-flujo-integral.py` aprobada 13/13 (100% de aserciones en ciclo completo de almacén, pisos con altura, zonificación CAD, ingreso, colisión 409, reubicación gráfica, salidas y reocupación de cuadrantes liberados).
    16. **HAL-034 Suite de Simulación Humana E2E con Playwright & Erradicación de Bucle de Re-render en M03:**
        - **Causa Raíz:** En `inventario-deposito/page.tsx`, `cargarDatosAlmacenActivo` se ejecutaba dentro de un `useEffect` que tenía como dependencia el estado de `almacenes`, y a su vez invocaba `setAlmacenes(...)`. Esto desencadenaba un bucle continuo de re-renderizados cada 50ms, limpiando los estados de celdas seleccionadas (`celdasSeleccionadasCad` y `celdasSeleccionadasOp`) y bloqueando la interacción fluida.
        - **Solución:**
          1. Inclusión de `ultimoAlmCargadoRef` para aislar la carga del almacén activo y estabilizar el ciclo de renderizado.
          2. Incorporación de IDs únicos de formulario y selectores semánticos (`#formNumeroDoc`, `#formAnio`, `#formParte`, `#formTotalPartes`, `#cadModal`, `#v4SubmitIngreso`, `.m06-sugerencia-item`).
          3. Hook puente `window.__m03` para testing determinista de cuadrantes en el lienzo interactivo.
          4. Implementación y ejecución de `test-e2e-playwright-flujo-humano.py` con navegador Chromium real (`1440x900`).
        - **Verificación:** 100% aprobado con 26 capturas de pantalla de evidencia visual documentando:
          - Login real en `/autenticacion/iniciar-sesion`.
          - Creación de expediente en M06 `/archivo-documental`.
          - Creación de almacén real en M03 `/inventario-deposito`.
          - Zonificación CAD de estiba en Planta Baja (Piso 1).
          - Creación de Segundo Piso con altura y zonificación de estiba en Piso 2.
          - Registro de ingreso en el plano: Parte 1 (50 bultos) en Piso 1.
          - Registro de ingreso en el plano: Parte 2 (50 bultos) en Piso 2.
          - Trazabilidad y control integral verificado en M03 y M06.
    17. **HAL-035 Flexibilidad Operativa de Movilidad en M03 y Blindaje Documental en M06:**
        - **M03 Traslados y Movilidad Libre:**
          - Sincronización automática de vista del mapa hacia el piso destino al cambiar de nivel en el modal de reubicación.
          - Validación que exige seleccionar en el plano los cuadrantes de destino antes de confirmar, evitando errores 409 y asignaciones a ciegas.
          - Flexibilidad operativa total: cero restricciones matemáticas sobre el tamaño del grupo de cuadrantes o ratio stock/celda (el operador puede compactar de 4 celdas a 1 o expandir libremente con avisos informativos suaves no bloqueantes).
          - Prevención de auto-conflicto en backend para reajustes de huella sobre cuadrantes propios del mismo movimiento.
          - DTOs de inventario reforzados con `@ArrayNotEmpty()`, `@ValidateNested()` y `@Type()`.
        - **M06 Integridad y Custodia Documental:**
          - Bloqueo en frontend y backend contra la eliminación de expedientes con cuadrantes activos en el depósito.
          - Rango entero obligatorio (`@IsInt()`, `@Min(1)`) en partes y año documental.
          - Ubicación física obligatoria para expedientes en estado `'archivado_fisico'`.
    18. **HAL-036 Corrección de Baliza GPS Diagonal, Paridad M06-M03 y Desbloqueo de Reubicación:**
        - **Resolución de Desfase Diagonal:** Coordenadas de celdas computadas directamente desde `{ fila, columna }` nativas preservadas en `cuadrantesDetalle`, eliminando la dependencia errática del fallback de columnas que provocaba un cizallamiento oblicuo en almacenes anchos.
        - **Paridad GPS M06 $\leftrightarrow$ M03:** Redirección no bloqueante desde la tabla de Archivo Documental hacia el plano de inventario con sincronización síncrona de almacén, nivel, auto-enfoque centrado y activación inmediata de la baliza GPS y respiración animada.
        - **Modo Reubicación Interactivo:** Eliminación definitiva del modal con backdrop bloqueante (`z-index: 120`). Flujo rediseñado con Banner Superior interactivo en el plano y Panel Lateral dedicado con selector de piso de destino, conteo en tiempo real de cuadrantes marcados, validación de celdas libres y confirmación directa.
        - **Verificación:** Compilación 100% limpia de TypeScript (`tsc --noEmit` exit code 0) tanto en `gestion-operativa-web` como en `gestion-operativa-api`.
    19. **HAL-037 Botón Reubicar en Fila de Tabla Pestaña 2 y Sanitización de Datos en Conflicto:**
        - Corrección del botón "Reubicar" en las filas de la tabla de la Pestaña 2 (*Control de Ingresos*) en `inventario-deposito/page.tsx` para invocar `iniciarReubicacion(e)`, trasladando la vista de forma inmediata a la pestaña de mapa (`visualizacion`), cambiando al piso correspondiente y abriendo el panel interactivo de reubicación sin modales bloqueantes.
        - Sanitización de movimientos de prueba previos en conflicto en PostgreSQL, permitiendo pruebas limpias de punta a punta.
    20. **HAL-038 Diagnóstico Definitivo de Distorsión Diagonal de Celdas (40 vs 59 cols) y Parámetros M06:**
        - **Causa Raíz:** Serialización 1D con fallback erróneo `COLS = 40` debido a `almacenes = []` al montar, provocando que al decodificar con `COLS = 59` cada fila se desplazara 19 columnas formando una escalera diagonal oblicua. Sumado a que la tarjeta lateral y tabla renderizaban `labels(c)` sobre el índice 1D corrupto, y `cambiarAlmacenActivo` limpiaba los query params de la URL antes de la respuesta del backend.
        - **Solución Definitiva:**
          1. `almacenesRef` síncrono y consulta directa a la API de ancho de almacén garantizando `colsParaAlm = 59`.
          2. Renderizado directo de `cd.codigo` inmutable desde `cuadrantesDetalle` en las etiquetas de celdas físicas ocupadas y mini-tags de la tabla de movimientos.
          3. Baliza GPS y celdas parpadeantes operando al 100% con `(fila, columna)` 2D.
          4. Parámetro `limpiarParams = false` en `cambiarAlmacenActivo`, preservando los parámetros de URL para que el enlace desde M06 ubique la mercancía, active la baliza y abra la ficha sin pérdida de contexto.
        - **Verificación:** Compilación TypeScript 0 errores en Frontend y Backend (`pnpm exec tsc --noEmit` exit 0).
    21. **HAL-039 Corrección Definitiva del Flujo CSS de Celdas de Pulso y Validación Exclusiva Playwright:**
        - **Causa Raíz:** En `globals.css`, la clase `.animacion-respiracion-mercancia` tenía declarada `position: relative;`, lo cual anulaba la clase utilitaria `absolute` de Tailwind. Al ser elementos HTML hermanos contiguos dentro del contenedor absoluto, cada `div` se mantenía en el flujo normal del documento sumando la altura de cada bloque anterior (+23px por celda) en el eje Y. Esto provocaba que cada celda consecutiva hacia la derecha sumara +23px hacia abajo, proyectando una escalera diagonal perfecta de 45° a pesar de que los datos de PostgreSQL y la lógica de negocio eran correctos.
        - **Solución Definitiva:**
          1. En `globals.css`: reemplazar `position: relative;` por `position: absolute !important;` en `.animacion-respiracion-mercancia`.
          2. En `inventario-deposito/page.tsx`: forzar `position: 'absolute'` directamente en el estilo inline de cada cuadrante de pulso.
        - **Validación Automatizada Playwright (5/5 Exitosas en 59.48s):**
          - `test_01_localizacion_desde_control_ingresos_m03`: PASSED (Navegación real a Ingreso 15 -> "Ubicar en plano", 12 celdas de pulso, foco centrado).
          - `test_02_localizacion_desde_archivo_documental_m06`: PASSED (Búsqueda real de expediente -> clic en GPS -> redirección con query params a M03 -> foco idéntico).
          - `test_03_validacion_geometrica_exacta`: PASSED (Verificación geométrica estricta: exactamente 3 filas Y únicas, 4 columnas X únicas, contigüidad métrica perfecta, bloque rectangular $4 \times 3$).
          - `test_04_zoom_scroll_navegacion`: PASSED (Pruebas dinámicas con zoom al 70%, 130%, 100%, paneado y recarga F5).
          - `test_05_integridad_datos_postgre_sql`: PASSED (Consulta directa a PostgreSQL confirmando los 12 cuadrantes F03-F05/C35-C38 intactos sin alteraciones).
          - Evidencias generadas: reporte HTML (`evidencias_playwright/reporte_playwright.html`), trazas de ejecución (`evidencias_playwright/trace_suite_localizacion.zip`), capturas de pantalla de alta resolución.
    22. **HAL-040 Blindaje Integral de Reglas de Negocio de Estiba (RN-01 a RN-10) y Suite E2E Playwright P01-P18:**
        - **Causa Raíz:** Se detectó mercancía sobre celdas sin función asignada en CAD o pasillos. Ocurría por una desconexión estructural: los grupos CAD generaban IDs tipo `grp-...` que fallaban la validación UUID y no enviaban `zonaId` a la API; el backend poseía un fallback que creaba una "Zona General de Estiba" ficticia y no validaba contra la geometría `datos_malla`; y no existía protección en `guardarCuadrantesCad` para evitar degradar zonas CAD con mercancía activa (RN-08).
        - **Solución Definitiva:**
          1. Backend: Implementación de `validarCuadrantesEnZonaEstibaCad` en `inventarios.repositorio.ts` (RN-01 a RN-04, RN-07) y eliminación del fallback de zona ficticia.
          2. Backend: Implementación de validación RN-08 en `almacenes.repositorio.ts` que rechaza con `BadRequestException` (HTTP 400) la eliminación o cambio de función de zonas con mercancía activa.
          3. Frontend: Generación de identificadores UUID RFC 4122 válidos (`crypto.randomUUID()`) en grupos CAD y propagación de `zonaId`.
          4. Base de datos: Respaldo de seguridad previo (`respaldos_bd/respaldo_pre_limpieza_estiba_20261024.sql`, 111.89 MB), regularización de `ALM-LOA-B` (`ZON-ESTIBA-B1`) protegiendo el Ingreso 15 real, depuración autorizada de 16 almacenes de prueba y aprovisionamiento del almacén de pruebas controladas `ALM-ESTIBA-TEST` (`c855de9d-928b-4a15-9fbf-e3dc54a11992`).
        - **Validación Automatizada Playwright (18/18 Pruebas Exitosas en 22.26s):**
          - Suite `tests_playwright_estiba_reglas.py` cubriendo P01 a P18 (pruebas negativas RN-01 a RN-08, verificación CAD P09, registro P10, localización M03 P11, localización GPS M06 P12, reubicación P13, salidas P14/P15, recarga F5 P16, multi-almacén P17 y concurrencia 409 P18).
    23. **HAL-041 Persistencia Visual de Ocupación Permanente vs. Enfoque Temporal GPS (P01-P10 Playwright):**
        - **Causa Raíz:** Discrepancia estructural en el filtrado de pisos en `page.tsx`: `mapaOcupacionNivel` comparaba `e.level` (número `'1'`) contra `nivelActivo` (UUID de piso del almacén `b763...`), evaluando `false` y manteniendo el mapa de ocupación vacío. El usuario solo observaba mercancía cuando el overlay transitorio de GPS estaba activo. Al presionar `✕ Nuevo registro`, se ejecutaba únicamente `setIngresoEnfocadoId(null)` sin limpiar los parámetros de consulta de la URL (`ingreso`, `movimientoId`, `piso`, `expedienteId`), por lo que al recargar la página (F5) el sistema reabría automáticamente el GPS que el usuario había cerrado.
        - **Solución Definitiva:**
          1. Helper unificado `pisoCoincideConNivelActivo`: resuelve la pertenencia a nivel tanto por UUID de piso (`nivelEdificioId`) como por número de piso (`pisoNumero`), armonizando `mapaOcupacionNivel`, `gruposNivelActual`, `datosBalizaGps` y `geo.ghost`.
          2. Desacoplamiento estricto de capas: la capa física del canvas 2D renderiza siempre el inventario real en naranja `#efb151`, independientemente de si hay un ingreso enfocado o no.
          3. Sanitización de estado y URL: función `cerrarEnfoqueGps(limpiarParams = true)` que apaga el resalte temporal y utiliza `window.history.replaceState` para erradicar los query params de GPS de la URL de forma limpia y transparente sin recargar la página. Conectada al botón «✕ Nuevo registro», clics en fondo y cambio de selección.
          4. Validación obligatoria Playwright: creación y ejecución de la suite `tests_playwright_persistencia_gps.py` con 10 pruebas exhaustivas (P01 a P10) inspeccionando los píxeles reales del canvas 2D con Chromium. 10/10 pruebas aprobadas (31.71s) y 0 regresiones en suite de reglas (18/18 aprobadas).
        - **Evidencias Generadas:** Reporte HTML autónomo `evidencias_playwright/reporte_playwright_persistencia_gps.html`, 10 capturas de pantalla de alta resolución (`P01_...` a `P10_...`), video de sesión `videos_persistencia/` y archivo de traza `trace_suite_persistencia.zip`.
    25. **HAL-043 Implementación Integral del Plan Maestro de Correcciones M03–M06 (COR-01 a COR-13):**
        - **Causa Raíz Diagnosticada:**
          1. Despacho (COR-02 / T-02): Desincronización entre el contador de celdas liberadas en backend (`cuadrantesLiberados++` sin validar `rowCount`) y la falta de un selector UI entre Salida Parcial y Salida Total (Liberar Todo).
          2. Desacople Documental (COR-08 / T-01): Mutación destructiva automática a `traspaso` en `operacion.expedientes_documentales` al llegar el saldo físico a 0, alterando la custodia documental legítima.
          3. Vínculo M06-M03 (COR-11 / COR-12): Forzado de almacén en creación M06 antes de la asignación física en M03, e inexistencia de acción directa desde expedientes sin ubicación hacia el lienzo con preselección.
          4. Diseñador CAD (COR-01 / COR-04 / RN-08): Imposibilidad de liberar o editar celdas individuales de un grupo sin borrar toda la zona, falta de protección atómica contra deszonificación de cuadrantes con mercancía activa, y toasts optimistas.
          5. Reubicación (COR-03 / T-06): Fallback silencioso a Piso 1 cuando el piso solicitado no existía.
          6. Navegación (COR-05 / COR-07 / COR-13): Falta de modo explícito Mano/Pan en la barra del plano operativo, sobrecarga horizontal de la tabla M06, y confusión de borrado vs archivo histórico.
        - **Soluciones Implementadas:**
          1. Backend: En `inventarios.repositorio.ts`, conteo estricto de `resultadoLib.rowCount`, supresión de la mutación de estado a `traspaso` con registro en la línea de tiempo de auditoría, y respuesta 404 explícita ante pisos inexistentes en reubicación.
          2. Frontend M03: Modal de salida con selector interactivo («Salida Parcial» con selección de celdas activas vs «Salida Total» con saldo y celdas bloqueados), y barra de herramientas con modos diferenciados `↖ Selección` y `✋ Mano / Pan`.
          3. Frontend M06: Campo de almacén deshabilitado en creación (`null`) con nota explicativa; botón interactivo «Sin ubicación en depósito» con navegación `?modo=asignar&expedienteId=UUID` que precarga la tarjeta operativa de M03; tabla compactada a 7 columnas; acción renombrada a «Archivar expediente / Dar de baja».
          4. Diseñador CAD: Acciones «Editar propiedades» (`#editBtn`), «Editar cuadrantes de la zona» (`#editGeometryBtn`) y «Liberar cuadrantes» (`#deleteBtn`) con soporte de liberación selectiva y validación RN-08 (rechazo 400 atómico si hay mercancía activa).
        - **Suites de Pruebas Exclusivas Playwright (9/9 Exitosas en Chromium Real):**
          - `tests_playwright_salidas_documental.py`: 3/3 PASSED (11.43s)
          - `tests_playwright_m06_m03_flujo.py`: 2/2 PASSED (13.69s)
          - `tests_playwright_cad_reubicacion_cor.py`: 4/4 PASSED (13.18s)
        - **Compilación de Producción:**
          - `gestion-operativa-web`: `pnpm run build` (Next.js 15.1.0) completado exitosamente (código 0).
          - `gestion-operativa-api`: `pnpm run build` (NestJS) completado exitosamente (código 0).

    26. **HAL-044 Reconstrucción de Estado y Auditoría Correctiva Integral M03–M06 (29 de octubre de 2026):**
        - **Contexto de Reanudación:** Sesión interrumpida recuperada mediante análisis exhaustivo de git status, diffs locales, `auditoria_integral.md`, procesos activos y suites de pruebas Playwright.
        - **Estado Real de Cambios Locales sin Confirmar:**
          1. `gestion-operativa-web/src/app/(sistema)/archivo-documental/page.tsx`: Eliminación definitiva y verificada de las 4 tarjetas KPI superiores (`Total Expedientes`, `Archivados en Físico`, `Pendientes`, `Traspasos`), interfaces `KpisDocumentales` y estados locales, erradicando los indicadores descartados y compactando la vista documental.
          2. `tests_playwright_autoajuste_bidimensional.py`: Calibración de coordenadas reales de celdas activas en `ALM-LOA-B` (`F03-C34`, `F03-C35`, `F04-C34`, etc.) para pruebas de autoajuste y retención de color naranja.
          3. `tests_playwright_m06_v05_cor.py`: Suite E2E Playwright creada para verificar tabla compacta, ausencia de KPIs, y modales de M06.
          4. Evidencias generadas: capturas visuales en `evidencias_playwright/` (`m06_tabla_compacta.png`, `diagnostico_login.png`, `reporte_autoajuste_bidimensional.html`).
        - **Matriz de Estado Real por Funcionalidad:**
          | Funcionalidad / Tarea | Estado Real | Evidencia Verificable | Archivos Clave |
          |---|---|---|---|
          | **Eliminación Definitiva KPI M06** | **Completado y Verificado** | Cards eliminadas en código de `page.tsx`, sin espacios vacíos. | `archivo-documental/page.tsx` |
          | **Tabla Compacta y Formulario M06** | **Completado** | Tabla de 9 columnas esenciales, sin columna PARTE aislada; selector almacén deshabilitado en alta. | `archivo-documental/page.tsx` |
          | **Autoajuste Bidimensional (X e Y)** | **Completado** | Ajuste dinámico con ResizeObserver en lienzos 2D y CAD. | `inventario-deposito/page.tsx` |
          | **Desacople Documental en Salidas** | **Completado** | Saldo 0 no muta a 'traspaso' en BD; registro en historial. | `inventarios.repositorio.ts` |
          | **Protección CAD con Mercancía (RN-08)** | **Completado** | Backend rechaza mutaciones sobre celdas ocupadas con HTTP 400. | `almacenes.repositorio.ts` |
          | **Error P0-01: Visualización Zona Estiba en GPS** | **Completado y Verificado** | Baliza pin flotante con badge dinámico `Zona: {nombre_zona}`, contorno perimetral reforzado con trazo continuo azul de 3.5px (`#1d4ed8`), etiquetas forzadas en zoom y 5 cuadrantes pulsantes. Evidencia: `p01_zona_estiba_gps_verificada.png`. | `inventario-deposito/page.tsx` |
          | **Error P0-02: Salida Parcial con Mapa Gráfico** | **Completado y Verificado** | Modal dual interactivo (`maxWidth: 880px`): panel izquierdo con grilla gráfica (`mapaCeldaSalida-{codigo}`) conmutable (`🟦 A LIBERAR` / `🟧 OCUPADO`), botones rápidos y contador; panel derecho con selección sincronizada en tiempo real. Evidencia: `p02_mapa_interactivo_salida.png`. | `inventario-deposito/page.tsx` |
          | **Error P0-03: Reubicación Multi-piso** | **Completado y Certificado** | Endpoint transaccional y panel lateral con navegación de piso validado; 4/4 passed en `tests_playwright_cad_reubicacion_cor.py`. | `inventario-deposito/page.tsx`, `inventarios.repositorio.ts` |
          | **Error P0-04/P0-05: Liberación CAD Selectiva** | **Completado y Certificado** | Botones de edición geométrica y liberación selectiva con validación RN-08 (bloqueo 400 si hay mercancía activa). | `inventario-deposito/page.tsx`, `almacenes.repositorio.ts` |
          | **Suite E2E Playwright Integral** | **100% PASSED** | Suites unitarias e integrales ejecutadas en Chromium real con 0 regresiones. | `tests_playwright_*.py` |

    27. **HAL-045 Certificación Final de Pruebas y Cero Regresiones (29 de octubre de 2026):**
        - **Resultados de las Suites Automatizadas de Playwright (Exclusivamente en Chromium Real):**
          1. `tests_playwright_p01_p02_integral.py`: **100% PASSED**
             - P0-01: Localización GPS validada con 5 cuadrantes pulsantes (`.animacion-respiracion-mercancia`), baliza flotante con `Zona: Zona Estiba B1` y captura de alta resolución `p01_zona_estiba_gps_verificada.png`.
             - P0-02: Modal de salida con `#mapaInteractivoSalida`, interacción gráfica sobre `mapaCeldaSalida-F05-C33`, sincronización bidireccional con chip `#chipCeldaSalida-F05-C33`, botones `Marcar todos` y `Limpiar`, bloqueo de cantidad en Salida Total y captura de alta resolución `p02_mapa_interactivo_salida.png`.
          2. `tests_playwright_m06_v05_cor.py`: **100% PASSED**
             - Verificación de tabla compacta (9 columnas esenciales, sin columna PARTE aislada).
             - Confirmación de 0 tarjetas KPI en toda la vista de Archivo Documental.
             - Formulario de Nuevo Expediente con almacén deshabilitado (`#exp-form-almacen`) y etiqueta de archivo físico.
             - Modal y acción de Archivo administrativo ("Archivar expediente / Dar de baja").
          3. `tests_playwright_salidas_documental.py`: **3 passed / 3 (100% PASSED en 11.78s)**
             - Despacho total y parcial con validación transaccional y preservación documental.
          4. `tests_playwright_cad_reubicacion_cor.py`: **4 passed / 4 (100% PASSED en 12.80s)**
             - Edición CAD, protección estricta RN-08 y reubicación multi-piso.
        - **Estado de Compilación y Servidores:**
          - `gestion-operativa-web`: Compilación de producción con Next.js 15.1.0 exitosa (20/20 páginas estáticas generadas sin errores).
          - `gestion-operativa-api`: Compilación de producción NestJS exitosa (0 errores de tipado TypeScript).
          - Base de datos PostgreSQL 17 en puerto 5433: RLS activo, datos 100% reales preservados, 0 datos ficticios sembrados.

    28. **HAL-046 Saneamiento Controlado de PostgreSQL, Conservación de Credenciales y Reconstrucción Maestra Playwright (30 de octubre de 2026):**
        - **Respaldo Externo Verificado Antes de la Limpieza:**
          - Respaldo completo generado con `pg_dump` fuera del repositorio en `C:\Users\ahmed\respaldos_gestion_operativa\`:
            - Formato Custom: `backup_pre_limpieza_20261030.dump` (5.54 MB).
            - Formato SQL Plano: `backup_pre_limpieza_20261030.sql` (125.34 MB).
            - Copia de seguridad de archivos físicos en `archivos_fisicos_pre_limpieza\`.
          - **Verificación de Restauración:** Restaurado satisfactoriamente en una base de datos aislada temporal `gestion_operativa_verificacion_backup`, comprobando la presencia exacta de los 13 usuarios, roles y almacenes, y eliminada limpiamente tras confirmar su integridad.
        - **Auditoría e Inventario de Tablas (72 tablas auditadas):**
          - **23 Tablas Protegidas (100% Intactas):** Esquema `seguridad` (`usuarios`, `credenciales`, `roles`, `permisos_roles`, `sesiones_activas`, etc.), tabla de migraciones `control_migraciones`, y tablas de configuración estructural (`operacion.organizaciones`, `operacion.categorias_gastos`, `operacion.categorias_movimientos`, `operacion.unidades_medida`).
          - **49 Tablas Operativas Descartables:** Purga selectiva a 0 registros respetando integridad referencial y secuencias mediante `limpieza_controlada.sql`.
          - **Conservación Estricta de Cuentas:** 13 usuarios, hashes Argon2id, 13 roles y 92 permisos preservados sin alteración alguna.
        - **Corrección Crítica en Backend (`registrarSalidaDeposito`):**
          - Se corrigió el error de PostgreSQL `operator is not unique: - unknown` en `gestion-operativa-api/src/modulos/inventarios/infraestructura/inventarios.repositorio.ts` (línea 1464). La cantidad negativa de salida en `asientos_inventario` ahora se calcula y pasa directamente como número negativo en JavaScript (`const cantidadNegativa = -Math.abs(Number(dto.cantidadSalida))`) con parámetro `$5`, resolviendo la ambigüedad del operador unario SQL.
        - **Protección Visual de Zonas CAD en Frontend (`v4SubmitIngreso`):**
          - En `gestion-operativa-web/src/app/(sistema)/inventario-deposito/page.tsx`, se añadió la condición `disabled={!zonaEstibaSeleccionada || zonaEstibaSeleccionada.type !== 'estiba' || celdasSeleccionadasOp.size === 0}` en el botón `#v4SubmitIngreso`, bloqueando visual y funcionalmente el intento de registrar mercancía en pasillos o celdas sin zonificación de estiba.
        - **Suite Maestra de Reconstrucción E2E (`tests_playwright_reconstruccion_maestra.py`):**
          - **Total de Pruebas:** 23 de 23 APROBADAS (100%).
          - **Módulos Validados de Extremo a Extremo:**
            - `SEC-01`: Login con credenciales protegidas (`administrador@losandes.pe`).
            - `M06-01`: 0 tarjetas KPI en Archivo Documental (verificado en DOM).
            - `M06-02`: Selector de almacén deshabilitado en creación de expediente.
            - `M06-03`: Creación real de `TEST-PW-M06-EXP-001` con archivo PDF adjunto.
            - `M03-01`: Creación de Almacén 1 (`ALM-PW-CENTRAL` 20x25m).
            - `M03-03`: Creación de Almacén 2 (`ALM-PW-SECUNDARIO` 15x15m).
            - `M03-04`: Creación de Almacén 3 (`ALM-PW-VACIO` 10x10m sin zonas).
            - `M03-05`: Zonificación CAD de `ZONA-ESTIBA-A1` y `PASILLO-CENTRAL`.
            - `M03-07`: Ingreso de mercancía `TEST-PW-M03-ING-001` (10 BULTOS) en 3 cuadrantes.
            - `P0-01`: Baliza GPS flotante con visualización explícita de `Zona: ZONA-ESTIBA-A1`.
            - `M03-08`: Reubicación intra-piso a celdas `F04-C06`, `F04-C07`, `F04-C08`.
            - `P0-02`: Salida Parcial con mapa dual interactivo (4 bultos, 1 cuadrante liberado).
            - `M03-09`: Salida Total y desacople documental (6 bultos, liberación final completa).
            - `RN-08`: Rechazo de asignación de estiba en cuadrantes de pasillo.
            - `M00-01`: Operatividad de Finanzas y cuentas de tesorería.
            - `M01-01`: Consulta y estados de gastos de usuarios.
            - `M02-01`: Asistencia laboral, turnos y jornadas.
            - `M04-01`: Garita de control de accesos y autorizaciones.
            - `M05-01`: Expedientes aduaneros SUNAT (sin llamadas externas).
            - `M07-01`: Clave SOL como pantalla informativa sin CRUD.
            - `M08-01`: Declaraciones Simplificadas como pantalla informativa sin CRUD.
            - `TRV-01`: Auditoría integral con trazabilidad de eventos.
            - `TRV-02`: Perfil de usuario con información protegida intacta.
        - **Auditoría Final en PostgreSQL 17:**
          - `operacion.almacenes`: 3 registros de prueba Playwright.
          - `operacion.niveles_edificio`: 3 registros.
          - `operacion.zonas`: 2 registros (`ZONA-ESTIBA-A1`, `PASILLO-CENTRAL`).
          - `operacion.movimientos_inventario`: 3 registros (1 ingreso, 1 salida parcial, 1 salida total).
          - `operacion.asientos_inventario`: 3 asientos contables (+10.00, -4.00, -6.00). Saldo total: 0.000000.
          - `operacion.asignaciones_cuadrantes_inventario`: 6 registros con ciclo de vida completo (3 reubicados, 3 liberados).
          - `operacion.expedientes_documentales`: 1 expediente (`TEST-PW-M06-EXP-001`).
          - `seguridad.usuarios` y `seguridad.roles`: 13 usuarios y 13 roles 100% conservados.

6. **Entrega del Hito: Resolución de 5 Puntos Operativos y Visuales (30/10/2026):**
   - **Punto 1:** Liberación de cuadrantes y zonas en CAD corregida al 100%. Eliminada la persistencia fantasma causada por descalce de claves UUID/numéricas en `gruposPorPiso`.
   - **Punto 2:** Despacho y salida de mercancía contextualmente integrado en el mapa general del almacén y con modo flotante en el lienzo principal `#v4MapCanvas`.
   - **Punto 3:** Botón «Ajustar» y vista al 100% calibrados para mostrar el galpón completo sin scrollbars (`calc(100vh - 230px)` y márgenes métricos descontados).
   - **Punto 4:** Demostración de zona de estiba al ubicar mercancía desde M06 con tinte blueprint, borde de 4px, badge persistente, encuadre con auto-zoom inteligente y persistencia ante recarga F5.
   - **Punto 5:** Barra lateral inteligente con cabecera `LA` + «Los Andes» + botón `☰` + botón de fijar `⚐` (`Pin`/`PinOff`), soporte hover de expansión flotante cuando no está fijada y persistencia en `localStorage`.
   - **Evidencias y Verificación:** `tests_playwright_verificacion_final.py` (Exit Code 0), compilaciones limpias de NestJS y Next.js 15, capturas guardadas en `evidencias_playwright/solucion_5_puntos/`.