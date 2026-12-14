# Guía de Actualización Continua de Versiones y Rollback

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)  
**Versión inicial de referencia:** Tag anotado `canvas-v11-hal078.2` (commit `6dfe823`)  
**Propósito:** Definir el ciclo de vida repetible para publicar nuevas funcionalidades o parches en producción después del despliegue inicial, preservando los datos operativos, los documentos privados, las credenciales cifradas de IA y las reglas estrictas de reversión de base de datos.

---

## 1. Ciclo de Vida Continuo en Git y Entrega hacia el VPS

Conforme a `AGENTS.md` (Sección 3), todas las evoluciones posteriores a `canvas-v11-hal078.2` deben respetar el flujo de ramas y entornos aislados:

1. **`feature/*` o `fix/*` → `develop`:** Desarrollo y pruebas completas con Playwright en base local (`*_pruebas`) y clones efímeros descartables.
2. **`develop` → `main` (o `hotfix/*` → `main`):** Integración aprobada únicamente tras compilación limpia (`nest build` y `next build`) y cero regresiones en Canvas V11 / M03–M06.
3. **Creación de Tag Anotado (ej. `v1.1.0-prod`):** Marca inmutable sobre `main` lista para compilar en el VPS.
4. **Origen limpio para el VPS (Alternativa B — Compilación en el VPS):**
   - **Vía directa recomendada:** `sudo /opt/losandes/scripts/actualizar.sh --ref <nuevo_tag>` (extrae árbol limpio mediante `git archive` en `/opt/losandes/repo` sin llevar `.git` al release).
   - **Vía paquete fuente offline:** Workflow de GitHub Actions `.github/workflows/build-production-package.yml` o `deploy/scripts/empaquetar.ps1` generando `losandes-<tag>-source.tar.gz` + `.sha256` transferido vía **SFTP / SCP** (`actualizar.sh --paquete ...`).

```mermaid
flowchart LR
    DEV["Ramas feature / fix\n-> develop"] -->|"Pruebas Playwright\n+ Build OK"| MAIN["Rama main +\nTag Anotado"]
    MAIN -->|"git archive (--ref) o\nPaquete -source.tar.gz"| VPS_PRE["VPS: Verificar Hash\n+ respaldo.sh"]
    VPS_PRE -->|"BuildBuildKit secuencial"| BLD["VPS: build api -> web\n(antes de rotar current)"]
    BLD -->|"Revisar SQL"| MIG{"Hay DDL o\nMigracion 18?"}
    MIG -->|"No"| ACT["Rota current + up -d\n+ builder prune 2GB"]
    MIG -->|"Si (con autorizacion)"| DDL["Aplicar DDL con\nlock_timeout=10s"]
    DDL --> ACT
    ACT --> VER["verificar.sh + Smoke Test"]
    VER -->|"OK"| DONE["Produccion Actualizada"]
    VER -->|"Fallo"| RB{"Hubo DDL / Datos\n10 cm nuevos?"}
    RB -->|"No"| RB_APP["Rollback App:\n--rollback version previa"]
    RB -->|"Si"| RB_BD["Protocolo Rollback BD\n(Pre vs Post-10cm)"]
```

---

## 2. Preparación de Ventana, Respaldo Previo y Revisión de Migraciones

### 2.1 Respaldo Obligatorio Antes de Cualquier Cambio

Antes de tocar archivos o contenedores en producción, si transfiere paquete fuente manual compruebe su suma, y en todos los casos ejecute respaldo preventivo (automático dentro de `actualizar.sh` salvo `--omitir-respaldo`):

```bash
sha256sum -c /tmp/<paquete_source>.tar.gz.sha256   # Solo si usa paquete manual
sudo /opt/losandes/scripts/respaldo.sh
```

Confirmar que el respaldo del momento generó correctamente el dump `.dump` en `/var/backups/losandes/postgresql/`, el archivo de `/opt/losandes/shared/documentos` y el manifiesto `SHA-256`.

### 2.2 Revisión Específica de Migraciones (`01`–`15`, Propuestas `16`, `17` y `18`)

En el estado de referencia `canvas-v11-hal078.2`:
- Las migraciones **`01` a `15`** figuran registradas en `Base_Datos_Gestion_Operativa_v06/manifiesto.json`: en el **Escenario B** (`pg_restore` de `gestion_operativa`) ya vienen aplicadas íntegramente; en una instalación limpia nueva (**Escenario A**), se ejecuta `--hasta 14` más la Etapa `15` verificada (`e79de57e...`) siguiendo `INC-21` de [DIAGNOSTICO_INCIDENCIAS.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/DIAGNOSTICO_INCIDENCIAS.md), manteniendo `manifiesto.json` intacto.
- En `Base_Datos_Gestion_Operativa_v06/propuestas_migracion/` existen tres propuestas cuya gestión debe diferenciarse con exactitud:

| Archivo en `propuestas_migracion/` | Estado Real en `canvas-v11-hal078.2` | Regla Operativa al Actualizar |
|---|---|---|
| `20261118_16_propuesta_multi_ia_espacial_v09.sql` | Propuesta no integrada en `manifiesto.json`. El backend V09/HAL-077 opera Zero-DDL sobre `operacion.configuraciones_ia_organizacion`. | **No ejecutar** salvo que una versión futura unifique su modelo con la propuesta 17. |
| `20261120_17_propuesta_proveedores_universales_hal077.sql` | Documento SQL terminado en **`ROLLBACK;`** (exclusivamente documental). | **No ejecutar** en producción. |
| `20261127_18_microceldas_10cm_persistencia_hal078.sql` | Auditada (`HAL-078.1`, `SHA-256 = 03C93101259900DAB659B31FBF8F7BF6D7B8C24DDCFD72A1747BC99AE694C22E`). Habilita `mascara_subceldas`, `resolucion_cm`, `btree_gist`, `intarray` y `EXCLUDE USING gist`. | **Aplicar solo con autorización expresa** siguiendo `PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md`. Contiene su propio `BEGIN; ... COMMIT;`, por lo que se ejecuta directamente con `psql -X -v ON_ERROR_STOP=1 -v lock_timeout=10s` (sin envolver en otro `BEGIN;` desde `aplicar-migraciones.py`). |

> [!NOTE]
> `DatabaseProvider.soportaMascaraSubceldas()` detecta dinámicamente mediante `information_schema.columns` si la columna `mascara_subceldas` ya existe en PostgreSQL. Esto permite desplegar el código de `canvas-v11-hal078.2` de forma segura incluso si la autorización para la Migración 18 se programa para una ventana posterior.

---

## 3. Procedimiento de Actualización con `deploy/scripts/actualizar.sh`

El script `deploy/scripts/actualizar.sh` implementa la rotación limpia de versiones preservando íntegramente el estado persistente del servidor.

### 3.1 Qué Cambia vs. Qué Permanece Intacto

| Ruta / Elemento en el VPS | Qué Ocurre Durante `actualizar.sh` (Alternativa B) | Garantía de Preservación |
|---|---|---|
| `/opt/losandes/repo/` *(si se usa `--ref`)* | Actualiza el espejo Git (`git fetch --tags`) y exporta un árbol limpio con `git archive` (sin `.git`) | Nunca expone `.git` ni secretos dentro de `current` |
| `/opt/losandes/releases/<nueva_version>/` | Crea el release limpio (`api`, `web`, `deploy/Dockerfile.*`, `compose`, `scripts`, `migraciones`) y **compila secuencialmente `api` → `web` antes de rotar `current`** | La versión anterior sigue sirviendo sin caída durante la compilación y sus imágenes etiquetadas quedan en caché local |
| `/opt/losandes/current` | **Rota atómicamente** (symlink actualizado hacia la nueva release ya compilada) | Permite regresar a la release previa en segundos vía `--rollback` |
| `/etc/losandes/production.env` y `/etc/losandes/secrets/*` | Solo actualiza `SGO_IMAGE_TAG` y asegura `SGO_SRC_ROOT=.` (fuera de `/opt/losandes/releases`) | No se sobrescriben claves de BD, `WEB_ORIGEN` ni `llave-maestra-ia.txt` |
| `/opt/losandes/shared/postgresql/` | **Intacto** (volumen persistente del host) | Los datos de PostgreSQL y credenciales IA en BD nunca se tocan al recrear contenedores |
| `/opt/losandes/shared/documentos/` | **Intacto** (`7` subcarpetas de documentos PDF/evidencias) | Conserva los archivos físicos y sus vínculos con `versiones_documentos` |
| Contenedor `base-datos` | Permanece intacto (o se reinicia solo si cambia su definición explícitamente) | Cero ejecuciones de `down -v`; al cerrar ejecuta `docker builder prune -f --keep-storage=2GB` sin tocar volúmenes |

### 3.2 Secuencia de Ejecución Recomendada

1. **Si hay nuevas migraciones aprobadas:**
   - Detener temporalmente el tráfico de escritura de la API (`sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current --env-file /etc/losandes/production.env -f /opt/losandes/current/compose.production.yml stop api`).
   - Aplicar el script SQL aprobado dentro de transacción con `ON_ERROR_STOP=1` y `lock_timeout=10s`.
   - Ejecutar las consultas SQL de verificación post-DDL.
2. **Ejecutar la actualización y compilación secuencial en el VPS (`Alternativa B`):**
   ```bash
   # Opción 1 (directa desde tag GitHub / repositorio en /opt/losandes/repo):
   sudo /opt/losandes/scripts/actualizar.sh --ref <nuevo_tag>

   # Opción 2 (desde paquete fuente offline transferido por SCP/WinSCP):
   sudo /opt/losandes/scripts/actualizar.sh --paquete /tmp/<paquete_source>.tar.gz
   ```
   *(El script ejecuta respaldo preventivo automático antes de compilar salvo que se indique explícitamente `--omitir-respaldo`).*
3. **Verificar salud y pruebas de humo:**
   ```bash
   sudo /opt/losandes/scripts/verificar.sh --url https://<dominio>
   ```
   Comprobar además desde navegador o Playwright:
   - `GET https://<dominio>/api/v1/autenticacion/estado-inicial` -> `HTTP 200` (`{"inicializado": true}`).
   - Login administrador, carga M03 (`#v4MapCanvas`), M06 (descarga/visor `VisorPdfModal` sin llamadas a `127.0.0.1:4000`) y Centro Multi-IA (`/configuracion/integraciones-ia`, confirmando que las credenciales existentes descifran correctamente).
4. **Conservar al menos 2–3 releases anteriores** en `/opt/losandes/releases/` como colchón inmediato de reversión antes de limpiar versiones obsoletas.

---

## 4. Procedimientos Separados de Rollback

Es crítico distinguir entre un **rollback de aplicación** (solo contenedores/código) y un **rollback de base de datos** (cuando se aplicaron cambios DDL o datos incompatibles).

### 4.1 Rollback de Aplicación (Código / Contenedores Sin Cambios Incompatibles de BD)

Aplica cuando la actualización presentó un error en frontend o backend, pero la base de datos no recibió DDL incompatible con la versión anterior. Puede ejecutarse de forma directa con el soporte integrado de `actualizar.sh`:

```bash
sudo /opt/losandes/scripts/actualizar.sh --rollback <version_anterior>
```

Los pasos internos que ejecuta este flujo (y que también pueden verificarse manualmente sin usar nunca `down -v`) son:
1. **Detener únicamente los servicios de aplicación (`web` y `api`):**
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current \
     -f /opt/losandes/current/compose.production.yml \
     --env-file /etc/losandes/production.env stop web api
   ```
2. **Reapuntar el enlace simbólico `/opt/losandes/current` al release anterior verificado:**
   ```bash
   sudo ln -sfn /opt/losandes/releases/<version_anterior> /opt/losandes/current
   ```
3. **Reapuntar `/opt/losandes/current` al release anterior verificado, actualizar `production.env` y levantar `web` y `api` (si las imágenes locales fueron purgadas, `actualizar.sh --rollback <version> --recompilar` las reconstruye automáticamente desde `/opt/losandes/releases/<version>`):**
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current \
     -f /opt/losandes/current/compose.production.yml \
     --env-file /etc/losandes/production.env up -d --no-deps web api
   ```
4. **Verificar:** Ejecutar `sudo /opt/losandes/scripts/verificar.sh --url https://<dominio>` y validar acceso web.

### 4.2 Rollback de Base de Datos y Salvaguarda `ROLLBACK_BLOQUEADO_DATOS_10CM` (Migración 18)

El archivo `Base_Datos_Gestion_Operativa_v06/propuestas_migracion/20261127_18_microceldas_10cm_persistencia_hal078.rollback.sql` (`SHA-256 = FA4EDED2FD351D39978E96F847350AF129428ACCEAF0892EE5BB62B14A638767`) incorpora una salvaguarda transaccional obligatoria (`HAL-078.1 AUD-04`) antes de revertir de `10 × 10 cm` a `50 × 50 cm`.

#### Cómo funciona exactamente la protección `ROLLBACK_BLOQUEADO_DATOS_10CM`
Al iniciar el rollback SQL, un bloque `DO $$ ... $$` inspecciona tres contadores sobre `operacion.asignaciones_cuadrantes_inventario`:
1. `v_celdas_compartidas`: cuadrantes `(organizacion_id, almacen_id, nivel_edificio_id, fila, columna)` con más de `1` asignación `activo` simultánea.
2. `v_activos_submetricos`: filas con `estado = 'activo'` y `(mascara_subceldas <> 33554431 OR resolucion_cm <> 50)`.
3. `v_historicos_submetricos`: filas históricas (`estado <> 'activo'`) con `(mascara_subceldas <> 33554431 OR resolucion_cm <> 50)`.

Si `(v_celdas_compartidas + v_activos_submetricos + v_historicos_submetricos) > 0`, el script **aborta intencionalmente toda la transacción** lanzando:
```text
ROLLBACK_BLOQUEADO_DATOS_10CM: Reversión abortada para evitar pérdida silenciosa de precisión submétrica (activos_10cm=..., historicos_10cm=..., celdas_compartidas=...).
```
**¿Por qué existe este bloqueo?** Porque eliminar las columnas `mascara_subceldas` y `resolucion_cm` mientras existen ocupaciones de `10 × 10 cm` convertiría silenciosamente una carga de `0,01 m²` en un cuadrante completo de `0,25 m²` (inflación falsa de ocupación de hasta `25×`) y rompería la creación del índice único legacy `asignaciones_cuadrantes_activas_unicas` si dos movimientos comparten una misma celda de `50 × 50 cm`.

#### Procedimiento según el escenario real:

| Escenario | Condición | Procedimiento Exacto de Reversión |
|---|---|---|
| **A. Pre-datos `10 cm`** | La suma de los 3 contadores es **`0`** (nadie registró todavía asignaciones de `10 × 10 cm` ni celdas compartidas). | 1) Detener `api`.<br>2) Ejecutar `20261127_18_microceldas_10cm_persistencia_hal078.rollback.sql` vía `psql -X -v ON_ERROR_STOP=1`.<br>3) Confirmar que `mascara_subceldas` y `resolucion_cm` desaparecieron y que `asignaciones_cuadrantes_activas_unicas` fue restaurado.<br>4) Revertir aplicación si corresponde y arrancar. |
| **B. Post-datos `10 cm` (Aparece `ROLLBACK_BLOQUEADO_DATOS_10CM`)** | Ya existen registros activos o históricos con `resolucion_cm = 10`, `mascara_subceldas <> 33554431` o celdas compartidas. | 1) **NO forzar `DROP COLUMN` manualmente** bajo ningún concepto.<br>2) Detener `api` para congelar nuevas escrituras.<br>3) **Decisión de arquitectura:**<br>   - *Opción recomendada (Fix-Forward):* Si el problema reside en un bug de aplicación/UI, mantener la BD intacta y desplegar un `hotfix/*` hacia adelante.<br>   - *Opción retorno total a respaldo previo:* Extraer un dump forense de los movimientos creados durante la ventana (`pg_dump` de diagnóstico + CSV de auditoría), restaurar el respaldo pre-migración (`deploy/scripts/restaurar.sh`) y, si procede operativamente, reingresar los movimientos válidos de esa ventana en granularidad `50 × 50 cm` junto con sus PDFs correspondientes. |

> [!WARNING]
> Si realiza una restauración completa de PostgreSQL para volver a una versión anterior, recuerde verificar que los archivos recién subidos a `/opt/losandes/shared/documentos` durante la ventana fallida queden documentados en el informe de incidente antes de limpiar cualquier huérfano, evitando borrar evidencias que puedan necesitarse para re-registro.
