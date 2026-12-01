# Procedimiento de Despliegue Empresarial — Migración 18 (`10×10 cm`, `HAL-078` / `HAL-078.2`)

> **ESTADO: DOCUMENTO PREPARADO SIN EJECUTAR.**  
> **ADVERTENCIA CRÍTICA (`AGENTS.md` 2.5):** No ejecutar ninguno de estos comandos sobre `gestion_operativa` ni cambiar `BD_NOMBRE=gestion_operativa` sin autorización expresa del responsable y sin haber completado satisfactoriamente el respaldo vigente y su ensayo de restauración.

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)  
**Fecha de elaboración:** 1 de diciembre de 2026  
**Base de destino autorizable:** `gestion_operativa` (`PostgreSQL 17.11`, tamaño actual `198 MB`, `465` asignaciones = `136` activo + `296` liberado + `33` reubicado)  
**Artefactos SQL auditados:**
- Script directo: [20261127_18_microceldas_10cm_persistencia_hal078.sql](file:///d:/PY_LOSANDES_CONSOLIDADO/Base_Datos_Gestion_Operativa_v06/propuestas_migracion/20261127_18_microceldas_10cm_persistencia_hal078.sql)  
  `SHA-256 = 03C93101259900DAB659B31FBF8F7BF6D7B8C24DDCFD72A1747BC99AE694C22E`
- Script de reversión controlada: [20261127_18_microceldas_10cm_persistencia_hal078.rollback.sql](file:///d:/PY_LOSANDES_CONSOLIDADO/Base_Datos_Gestion_Operativa_v06/propuestas_migracion/20261127_18_microceldas_10cm_persistencia_hal078.rollback.sql)  
  `SHA-256 = FA4EDED2FD351D39978E96F847350AF129428ACCEAF0892EE5BB62B14A638767`
- Referencia de respaldo previo validado en `HAL-078.1`: `Base_Datos_Gestion_Operativa_v06/backups/respaldo_pre_hal078_20261127.sql` (`211,250,813` B, `SHA-256 = 4FE2AB488E633DA9C94244C9B68B17475B89B33819557C05AC2FC3D862C331DD`, excluido de Git por `.gitignore`).

---

## 1. Controles Previos Obligatorios (Pre-Flight Go / No-Go)

Antes de abrir la ventana de cambio en producción, verificar cada punto:

1. **Aprobación manual y ventana:** Confirmación expresa del responsable tras completar [GUIA_VALIDACION_MANUAL_EMPRESARIAL.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/GUIA_VALIDACION_MANUAL_EMPRESARIAL.md). Ventana de mantenimiento acordada (`~15–20 min`).
2. **Detener escrituras de aplicación (API/Workers):** Parar temporalmente instancias de `gestion-operativa-api` conectadas a `gestion_operativa` para evitar transacciones concurrentes durante el `ALTER TABLE` y la creación de la restricción `EXCLUDE USING gist`.
3. **Verificar código e hashes exactos:**
   ```powershell
   Get-FileHash -Algorithm SHA256 `
     "d:\PY_LOSANDES_CONSOLIDADO\Base_Datos_Gestion_Operativa_v06\propuestas_migracion\20261127_18_microceldas_10cm_persistencia_hal078.sql", `
     "d:\PY_LOSANDES_CONSOLIDADO\Base_Datos_Gestion_Operativa_v06\propuestas_migracion\20261127_18_microceldas_10cm_persistencia_hal078.rollback.sql"
   ```
   Debe coincidir exactamente con `03C93101259900DAB659B31FBF8F7BF6D7B8C24DDCFD72A1747BC99AE694C22E` y `FA4EDED2FD351D39978E96F847350AF129428ACCEAF0892EE5BB62B14A638767`.
4. **Auditoría SQL previa en `gestion_operativa` (solo lectura):**
   ```sql
   -- 1) Sin escritores/transacciones abiertas (solo nuestra sesión)
   SELECT pid, usename, application_name, state, now() - query_start AS duracion
   FROM pg_stat_activity WHERE datname = 'gestion_operativa' AND pid <> pg_backend_pid();

   -- 2) Línea base de asignaciones por estado (esperado: 136 activo, 296 liberado, 33 reubicado = 465)
   SELECT estado, COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario GROUP BY 1 ORDER BY 1;

   -- 3) Verificar 0 duplicados activos por celda que impidan el índice EXCLUDE USING gist
   SELECT organizacion_id, almacen_id, nivel_edificio_id, fila, columna, COUNT(*)
   FROM operacion.asignaciones_cuadrantes_inventario
   WHERE estado = 'activo'
   GROUP BY 1,2,3,4,5 HAVING COUNT(*) > 1;

   -- 4) Verificar migración 18 aún no aplicada y disponibilidad de extensiones GiST
   SELECT COUNT(*) AS cols_v18 FROM information_schema.columns
   WHERE table_schema = 'operacion' AND table_name = 'asignaciones_cuadrantes_inventario'
     AND column_name IN ('mascara_subceldas', 'resolucion_cm');

   SELECT name, default_version, installed_version
   FROM pg_available_extensions WHERE name IN ('btree_gist', 'intarray');
   ```
   *(Debe retornar `0` filas duplicadas activas, `cols_v18 = 0`, y ambas extensiones disponibles en el contenedor `PostgreSQL 17.11`.)*
5. **Espacio libre en disco:** Al menos `1.5 GB` libres para generar doble respaldo (`.dump` binario + `.sql` plano) y probar la restauración temporal.

---

## 2. Respaldo Actualizado y Prueba Obligatoria de Restauración

No proceder a la Migración 18 sin generar un respaldo del **momento exacto del despliegue** (en `Base_Datos_Gestion_Operativa_v06/backups/`, cubierto por `.gitignore`) y comprobar su restauración en una BD temporal descartable:

```powershell
$ts = Get-Date -Format "yyyyMMdd_HHmmss"
$dirBkp = "d:\PY_LOSANDES_CONSOLIDADO\Base_Datos_Gestion_Operativa_v06\backups"
$dumpFile = "$dirBkp\respaldo_pre_migracion18_$ts.dump"
$sqlFile  = "$dirBkp\respaldo_pre_migracion18_$ts.sql"

# 1) Respaldo completo en formato custom (-Fc) y texto plano SQL (-Fp)
docker exec gestion-operativa-local-base-datos-1 pg_dump -U administrador_bd -d gestion_operativa -Fc -f "/tmp/pre_m18_$ts.dump"
docker cp "gestion-operativa-local-base-datos-1:/tmp/pre_m18_$ts.dump" $dumpFile
docker exec gestion-operativa-local-base-datos-1 rm -f "/tmp/pre_m18_$ts.dump"

docker exec gestion-operativa-local-base-datos-1 pg_dump -U administrador_bd -d gestion_operativa -Fp --clean --if-exists > $sqlFile

# 2) Registrar huellas SHA-256
Get-FileHash -Algorithm SHA256 $dumpFile, $sqlFile | Format-List

# 3) Prueba obligatoria de restauración en BD temporal descartable
docker exec gestion-operativa-local-base-datos-1 psql -U administrador_bd -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS gestion_operativa_ensayo_restore WITH (FORCE); CREATE DATABASE gestion_operativa_ensayo_restore;"
Get-Content $sqlFile -Raw -Encoding UTF8 | docker exec -i gestion-operativa-local-base-datos-1 psql -U administrador_bd -d gestion_operativa_ensayo_restore -v ON_ERROR_STOP=1 -q

# 4) Verificar integridad exacta en el ensayo (conteos, cero huérfanos FK y Google Gemini intacto)
docker exec gestion-operativa-local-base-datos-1 psql -U administrador_bd -d gestion_operativa_ensayo_restore -c "SELECT estado, COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario GROUP BY 1 ORDER BY 1;"
docker exec gestion-operativa-local-base-datos-1 psql -U administrador_bd -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS gestion_operativa_ensayo_restore WITH (FORCE);"
```

---

## 3. Ejecución Controlada de la Migración 18 sobre `gestion_operativa`

### Nota técnica sobre `manifiesto.json` y `aplicar-migraciones.py`
- El archivo [20261127_18_microceldas_10cm_persistencia_hal078.sql](file:///d:/PY_LOSANDES_CONSOLIDADO/Base_Datos_Gestion_Operativa_v06/propuestas_migracion/20261127_18_microceldas_10cm_persistencia_hal078.sql) incluye su propio bloque atómico `BEGIN; ... COMMIT;` y las propuestas previas `16` y `17` aún no integran [manifiesto.json](file:///d:/PY_LOSANDES_CONSOLIDADO/Base_Datos_Gestion_Operativa_v06/manifiesto.json) (`01..15`).
- [aplicar-migraciones.py](file:///d:/PY_LOSANDES_CONSOLIDADO/Base_Datos_Gestion_Operativa_v06/aplicar-migraciones.py) abre su propio `BEGIN; ... COMMIT;` envolvente. Por ello, **se recomienda aplicar la Migración 18 directamente con `psql -X -v ON_ERROR_STOP=1`** (manteniendo intacta su transacción única) o bien, si posteriormente se incorpora a `manifiesto.json`, promoverla eliminando el `BEGIN;/COMMIT;` interno y recalculando la huella SHA-256 en el manifiesto.

### Comandos de aplicación en ventana autorizada
```powershell
Get-Content "d:\PY_LOSANDES_CONSOLIDADO\Base_Datos_Gestion_Operativa_v06\propuestas_migracion\20261127_18_microceldas_10cm_persistencia_hal078.sql" -Raw -Encoding UTF8 |
  docker exec -i gestion-operativa-local-base-datos-1 psql -U administrador_bd -d gestion_operativa -X -v ON_ERROR_STOP=1 -v lock_timeout=10s
```

### Verificación Post-Migración Inmediata (Antes de Conectar la API)
```sql
-- 1) Columnas aditivas e invariancia de históricos 50x50 cm (mascara=33554431, resolucion=50)
SELECT estado, resolucion_cm, mascara_subceldas, COUNT(*)
FROM operacion.asignaciones_cuadrantes_inventario
GROUP BY 1, 2, 3 ORDER BY 1, 2;
-- Esperado: 136 activo, 296 liberado, 33 reubicado (todos con resolucion_cm=50 y mascara_subceldas=33554431 = 465 total).

-- 2) Verificar restricciones CHECK, EXCLUDE USING gist, índices y trigger activos
SELECT conname, contype, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'operacion.asignaciones_cuadrantes_inventario'::regclass
ORDER BY conname;

SELECT tgname, tgenabled FROM pg_trigger
WHERE tgrelid = 'operacion.asignaciones_cuadrantes_inventario'::regclass
  AND tgname = 'trg_validar_no_solapamiento_subceldas';

-- 3) Verificar permisos EXECUTE / USAGE para roles operativos RLS
SELECT has_function_privilege('ejecucion_operativa', 'operacion.mascara_a_indices_subceldas(integer)', 'EXECUTE') AS op_exec,
       has_schema_privilege('ejecucion_operativa', 'public', 'USAGE') AS pub_usage;

-- 4) Verificar integridad de auditoría e IA
SELECT COUNT(*) FROM seguridad.eventos_auditoria;
SELECT proveedor, nombre_proveedor, habilitado, estado_conexion FROM operacion.configuraciones_ia_organizacion ORDER BY proveedor;
```

### Conmutación de Aplicación (`BD_NOMBRE=gestion_operativa`) y Prueba de Humo
1. Cambiar `BD_NOMBRE=gestion_operativa` únicamente en la configuración de despliegue productivo aprobada (manteniendo `SGO_IA_MASTER_KEY_FILE` / variable de entorno sin exponer secretos).
2. Levantar `gestion-operativa-api` (`dist/main`) y `gestion-operativa-web` (`next start` compilado) y verificar:
   - Inicio de sesión (`POST /api/v1/autenticacion/iniciar-sesion` → `200`).
   - Carga inicial M03 en `ALM-LOA-COMPLEJO` y lectura de ingresos históricos (`GET /api/v1/inventario/ingresos-deposito` → `200`, áreas calculadas exactas).
   - Carga de M06 `/archivo-documental` (`0` KPIs, expedientes visibles) y `/configuracion/integraciones-ia` (`Google Gemini` intacto).

---

## 4. Plan de Contingencia y Reversión

| Escenario | Cuándo Aplica | Procedimiento Exacto |
|---|---|---|
| **A. Rollback SQL inmediato (`Pre-datos 10 cm`)** | Antes de registrar **ninguna** ocupación con `resolucion_cm = 10` ni compartir cuadrantes (`mascara <> 33554431`). | 1) Detener API.<br>2) Ejecutar:<br>`Get-Content ...\20261127_18_microceldas_10cm_persistencia_hal078.rollback.sql -Raw -Encoding UTF8 \| docker exec -i gestion-operativa-local-base-datos-1 psql -U administrador_bd -d gestion_operativa -X -v ON_ERROR_STOP=1`<br>3) Confirmar `0` columnas `mascara_subceldas`/`resolucion_cm` y restauración del índice único `asignaciones_cuadrantes_activas_unicas`. |
| **B. Contingencia (`Post-datos 10 cm` creados)** | Ya existen registros activos o históricos con `resolucion_cm = 10` o `mascara_subceldas <> 33554431`. El `.rollback.sql` abortará intencionalmente con **`ROLLBACK_BLOQUEADO_DATOS_10CM`** (`HAL-078.1 AUD-04`) para impedir pérdida silenciosa (`0,01 → 0,25 m²`). | 1) Detener API y desconectar sesiones sobre `gestion_operativa`.<br>2) Tomar dump forense de los movimientos creados durante la ventana.<br>3) Restaurar el respaldo previo validado (`pg_restore` / `psql` con `respaldo_pre_migracion18_<ts>.dump` o `.sql`).<br>4) Revertir binario API al release previo si hubiera incompatibilidad. |

---

## 5. Criterios Taxativos de Abortar el Despliegue (Stop / No-Go)

Abortar **de inmediato** el despliegue (detener ejecución y activar contingencia si ya inició) ante cualquiera de las siguientes señales:

1. El ensayo de restauración de `respaldo_pre_migracion18_<ts>` falla, tarda fuera de ventana o altera los conteos `136 / 296 / 33` (`465`) o credenciales/IA.
2. El hash `SHA-256` de cualquiera de los scripts SQL difiere del registrado en este documento.
3. Existen filas duplicadas activas `(organizacion_id, almacen_id, nivel_edificio_id, fila, columna)` antes de aplicar el script, o sesiones activas bloquean la DDL por encima del `lock_timeout = 10s`.
4. `psql -v ON_ERROR_STOP=1` emite cualquier `ERROR` durante la ejecución de la Migración 18 (la transacción `BEGIN ... COMMIT` revierte automáticamente al estado previo).
5. Post-migración falta `asignaciones_cuadrantes_no_solapamiento_excl`, `trg_validar_no_solapamiento_subceldas`, o `has_function_privilege('ejecucion_operativa', ...)` retorna `false`.
6. La prueba de humo post-conmutación arroja `HTTP 5xx`, errores de cálculo `mascara_subceldas` en M03/M06, pérdida de color `TYPES` / `#efb151`, o fallo en acceso del administrador.
