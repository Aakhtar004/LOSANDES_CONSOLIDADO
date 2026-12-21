# HAL-088 — Actualización Integral y Despliegue en Producción (`losandesc.sytes.net`)

> **Nota de numeración:** El identificador `HAL-080` ya fue utilizado en [`registro-hallazgos.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/registro-hallazgos.md) (`2026-12-01`). Esta actualización integral queda registrada como **`HAL-088`**.

**Fecha:** 21 de diciembre de 2026
**Rama y commit publicados en GitHub y desplegados en VPS:** `fix/hal087-contornos-graficos-mapas-10cm` → **`64d6041cb680df380b5e3b3287729f4e0f2d5fc7`**
**Release activo en VPS:** `/opt/losandes/current -> /opt/losandes/releases/fix-hal087-contornos-graficos-mapas-10cm`
**Release previo conservado para rollback:** `release-20261214-105602`
**Estado:** **Completado y operativo en producción** *(validación visual autenticada dentro del VPS pendiente del inicio de sesión manual del responsable porque la contraseña del VPS fue rotada independientemente en `HAL-084`)*

---

## 1. Resumen de Fases Ejecutadas
1. **Fase 1 (Auditoría local):** `tsc --noEmit` API (`Exit 0`), `tsc --noEmit` + `next build` Web (`Exit 0`, `21/21`), Playwright `HAL-085` (`35/35`), `4/4` regresiones V11, `HAL-086` (`8/8`), `HAL-087` (`7/7`, `consoleErrors=0`), `0` secretos en `d922dee..64d6041`.
2. **Fase 2 (GitHub):** `git push -u origin fix/hal087-contornos-graficos-mapas-10cm` verificado contra `git ls-remote origin` (`64d6041cb680df380b5e3b3287729f4e0f2d5fc7`). Sin `--force`; `main` y `canvas-v11-hal078.2` intactos.
3. **Fase 4 (Respaldo verificable en VPS):**
   - `/home/agente_ia/respaldos_hal088/gestion_operativa_pre_hal088.dump` (`25 MB`, `1,363` entradas TOC verificadas con `pg_restore -l`).
   - SHA-256: `409751f09e0bb7725c4efc3d4491e790cde2ed7357e89511435593a356421b6a`.
4. **Fase 6a (Migración 18 `10×10 cm` en PostgreSQL VPS):**
   - Aplicada `20261127_18_microceldas_10cm_persistencia_hal078.sql` (`COMMIT` limpio): `tiene_mascara_subceldas = true`, `btree_gist = true`, `intarray = true`, `0` cambios en conteos existentes.
5. **Fase 6b (Actualización `api` y `web` en VPS vía Alternativa B):**
   - Ejecutado `sudo bash /opt/losandes/scripts/actualizar.sh --ref fix/hal087-contornos-graficos-mapas-10cm --git-repo https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO.git --omitir-respaldo --confirmar`.
   - `verificar.sh`: **`15 aprobadas, 0 fallidas`** (`base-datos`, `api`, `web` `healthy`, `uid=10001`, `pymupdf`+`pypdf`, `/run/secrets/llave_maestra_ia`, loopback `127.0.0.1:3000/4000`, `15` migraciones).
6. **Fases 8 y 9 (Exportación selectiva e importación transaccional de los 7 mapas V8):**
   - **`140` filas transferidas** (`7` `almacenes`, `7` `niveles_edificio`, `7` `versiones_planos` en estado `'borrador'` respetando `seguridad.validar_publicacion_plano()`, `7` `niveles_planos`, `112` `zonas`; **`0`** mercadería, movimientos, expedientes, usuarios ni credenciales).
   - Paridad **`MD5(datos_malla::text)` `7/7` exacta (`100 %`)** entre local y VPS:
     - `ALM-LOA-V8-A`: `3b82018e99b048718a3cd74bab728f72` (`1` zona)
     - `ALM-LOA-V8-B`: `ce1cd5f213f125805b408fefe2fbe885` (`31` zonas)
     - `ALM-LOA-V8-C`: `667f2ddc594728b54a3526f5195016de` (`31` zonas)
     - `ALM-LOA-V8-COMPLEJO`: `2652d32e570a0f25de5270e9c39c6713` (`45` zonas)
     - `ALM-LOA-V8-D`: `df519eb0d33286e7a6a21826c7d6a0a7` (`1` zona)
     - `ALM-LOA-V8-SC01`: `e42a34dc30064ca539632405c0381c19` (`1` zona)
     - `ALM-LOA-V8-SC02`: `4eb5b7157331c1edff30de507f5f6896` (`2` zonas)
7. **Verificación de datos operativos previos (intactos):**
   - `almacenes`: `8 → 15` | `niveles`: `10 → 17` | `versiones_planos`: `22 → 29` | `zonas`: `49 → 161`.
   - **Intactos:** `asig_tot = 530`, `asig_act = 191`, `movs = 243`, `exps = 136`.
8. **Fase 10 (Validación Playwright en producción):**
   - `https://losandesc.sytes.net/iniciar-sesion` → `HTTP 200` ([prod_login_https.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal088/evidencias/prod_login_https.png)).
   - Login automático detenido tras 1 intento al confirmarse `VPS_AUTH_ROTATED` (contraseña rotada en `HAL-084`, respetando protección anti fuerza bruta).

## 2. Procedimientos de Rollback Disponibles
- **Revertir aplicación (`api`/`web`):**
  ```bash
  sudo bash /opt/losandes/scripts/actualizar.sh --rollback release-20261214-105602
  ```
- **Revertir únicamente los 7 mapas V8 (sin tocar datos operativos):**
  ```bash
  docker exec -i losandes-prod-base-datos-1 psql -v ON_ERROR_STOP=1 -U administrador_bd -d gestion_operativa < /home/agente_ia/respaldos_hal088/rollback_v8_hal088.sql
  ```
- **Restauración completa pre-`HAL-088` (pre-Migración 18):**
  ```bash
  /home/agente_ia/respaldos_hal088/gestion_operativa_pre_hal088.dump
  ```
