# Persistencia Submétrica Real 10×10 cm en PostgreSQL 17 — HAL-078

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)  
**Fecha de certificación:** 27 de noviembre de 2026  
**Estado en clon aislado (`gestion_operativa_hal078_pruebas`):** **VALIDADO E2E**  
**Estado en base empresarial (`gestion_operativa`):** **INTACTA (0 modificaciones DDL/DML; código HAL-078 retrocompatible verificado HTTP 200; despliegue de Migración 18 listo para ejecución autorizada)**

---

## 1. Modelo Físico de Persistencia Submétrica (Migración 18)

Archivos creados:
- Migración forward: [20261127_18_microceldas_10cm_persistencia_hal078.sql](file:///d:/PY_LOSANDES_CONSOLIDADO/Base_Datos_Gestion_Operativa_v06/propuestas_migracion/20261127_18_microceldas_10cm_persistencia_hal078.sql)
- Script rollback verificable: [20261127_18_microceldas_10cm_persistencia_hal078.rollback.sql](file:///d:/PY_LOSANDES_CONSOLIDADO/Base_Datos_Gestion_Operativa_v06/propuestas_migracion/20261127_18_microceldas_10cm_persistencia_hal078.rollback.sql)

### 1.1 Extensión de Esquema sin Ruptura Retrocompatible
En `operacion.asignaciones_cuadrantes_inventario`:
- `mascara_subceldas INTEGER NOT NULL DEFAULT 33554431` con restricción `CHECK (mascara_subceldas BETWEEN 1 AND 33554431)` (bitmask de 25 bits por cuadrante de `0,50 × 0,50 m`, donde cada bit representa 1 microcelda de `10 × 10 cm = 0,01 m²`; `2^25 - 1 = 33554431` representa el cuadrante completo).
- `resolucion_cm SMALLINT NOT NULL DEFAULT 50` con restricción `CHECK (resolucion_cm IN (10, 50))`.
- Todas las filas históricas preservan automáticamente `mascara_subceldas = 33554431` y `resolucion_cm = 50` (`465` filas preexistentes en el clon verificadas con valor intacto).

### 1.2 Índice Único por Movimiento + Coexistencia Multi-Ingreso + Trigger Bitwise
- Reemplazo del índice único rígido anterior por `(organizacion_id, almacen_id, nivel_edificio_id, fila, columna)` por el índice único parcial por movimiento activo `(organizacion_id, almacen_id, nivel_edificio_id, fila, columna, movimiento_id) WHERE estado = 'activo'`, habilitando que múltiples ingresos coexistan en un mismo cuadrante `50 × 50 cm` siempre que sus máscaras de bits sean disjuntas (`(a & b) = 0`).
- Trigger `operacion.validar_no_solapamiento_subceldas()` + bloqueo transaccional `pg_advisory_xact_lock`: ante cualquier intento concurrente o directo de asignar una microcelda o cuadrante macro ya ocupado por un registro activo (`(existente.mascara_subceldas & NEW.mascara_subceldas) <> 0`), PostgreSQL lanza `SQLSTATE 23505` (`CONFLICTO_SOLAPAMIENTO_SUBCELDAS`), que NestJS mapea a **HTTP 409 Conflict**.

---

## 2. Lógica de Negocio Backend y Estadísticas Espaciales Reales (`0,01 m²`)

Commit de backend asociado: `42475e4` (`feat(m03-api-db): persistencia transaccional 10 cm (bitmask 25 bits) y métricas espaciales reales [HAL-078]`).

- `database.provider.ts` & `contexto-transaccional.service.ts`: detección en caché `soportaMascaraSubceldas(cliente?)` para operar sin errores contra esquemas aún no migrados a v18.
- `mascara-subceldas.util.ts`: codificación/decodificación de los 25 bits (`subFila 0..4`, `subCol 0..4`), cálculo exacto `popcount * 0.01 m²` y composición de payload.
- `inventarios.repositorio.ts`:
  - **Registro de ingresos (`registrarIngresoDeposito`):** valida solapamiento bit a bit bajo `pg_advisory_xact_lock`, soporta múltiples lotes en subceldas disjuntas del mismo macro-cuadrante y rechaza con `HTTP 409` ante cualquier bit repetido.
  - **Salidas parciales de microceldas (`registrarSalidaDeposito`):** divide atómicamente la fila activa en estado `'activo'` (bits remanentes: `mascaraAnterior & ~mascaraLiberar`) y una fila trazable en estado `'liberado'` (bits liberados), o pasa la fila completa a `'liberado'` al liberar todos los bits.
  - **Reubicación (`reubicarMercanciaDeposito`):** traslada máscaras completas o sub bloques de `10 × 10 cm` manteniendo la auditoría de origen `'reubicado'`.
- `inteligencia-espacial.service.ts` y `herramientas-asistente.service.ts`:
  - Cálculo real de área ocupada y disponible a resolución `0,01 m²` (`SUM(mascara_subceldas::bigint)` incluido en la firma de caché espacial) y agregación de co-ocupantes en un mismo macro-cuadrante `50 × 50 cm` sin romper el modelo CAD continuo (preservando `53,90 m²` geométrico vs `49,00 m² / 196` celdas en `Franja Superior de Estiba SC`).

---

## 3. Pruebas de Integridad, Reversibilidad y Entorno Aislado

### 3.1 Respaldo Previo y Clon Aislado
- Respaldo completo previo de `gestion_operativa` guardado en `Base_Datos_Gestion_Operativa_v06/backups/respaldo_pre_hal078_20261127.sql` (`211,250,813` bytes, `SHA256 = 4FE2AB488E633DA9C94244C9B68B17475B89B33819557C05AC2FC3D862C331DD`).
- Clon aislado `gestion_operativa_hal078_pruebas` restaurado y limpiado exclusivamente de sus fixtures previos PW (`3` almacenes `ALM-PW-*`, `240` movimientos PW, `465` asignaciones PW y `117` expedientes PW), conservando intactos los `5` almacenes `ALM-LOA-*`, `32` zonas, `13` usuarios y `Google Gemini` (`limpieza_controlada_bd_pruebas.json`).

### 3.2 Verificación SQL Directa de Migración 18 y Rollback (`verificacion_sql_migracion_y_rollback.json`)
Ejecutada en base desechable `gestion_operativa_hal078_reversibilidad`:
- Coexistencia disjunta verificada (`4096` + `1` -> `COEXISTENCIA_OK=true`).
- Rechazo estricto micro sobre bit `4096` (`23505:CONFLICTO_SOLAPAMIENTO_SUBCELDAS`).
- Rechazo estricto macro `33554431` sobre bit `4096` (`23505:CONFLICTO_SOLAPAMIENTO_SUBCELDAS`).
- Rollback ejecutado (`20261127_18_microceldas_10cm_persistencia_hal078.rollback.sql`): `cols_post_rollback = 0`, `indice_legacy_restaurado = true`, `trigger_v18_eliminado = true`, `filas_preservadas = 465`.

### 3.3 Inmutabilidad de `gestion_operativa` y Retrocompatibilidad (`verificacion_integridad_y_retrocompatibilidad_bd_empresarial.json`)
- **Pre-smoke y post-smoke idénticos al 100 % respecto al inventario base (`inventario_bd_empresarial_pre_hal078.json`):** `usuarios = 13`, `organizaciones = 1`, `roles = 15`, `almacenes = 8` (`5 ALM-LOA-*` + `3 ALM-PW-*` históricos preservados), `niveles_edificio = 10`, `zonas = 49`, `movimientos_inventario = 240`, `asignaciones_cuadrantes = 465` (`136` activas, `296` liberadas), `expedientes_documentales = 135`, `documentos_archivo = 0`, `configuraciones_ia_organizacion = 3` (`Google Gemini` / `gemini-3-flash-preview` / `habilitado = true` / `estado_conexion = validado`), `col_mascara_subceldas_en_prod = 0`.
- **Prueba de humo read-only (`8.1 s`, 3 peticiones `GET`) con el binario compilado HAL-078 sobre `gestion_operativa` sin Migración 18:**
  - `GET /api/v1/almacenes` → `HTTP 200` (`8` almacenes)
  - `GET /api/v1/inventario/ingresos-deposito?almacenId=1ab3c50d-88a8-48bf-8b81-1f52a9140e46` → `HTTP 200` (`46` registros)
  - `GET /api/v1/almacenes/1ab3c50d-88a8-48bf-8b81-1f52a9140e46/metricas-espaciales` → `HTTP 200`
- Tras finalizar, el demonio local de `:4000` quedó reconectado exclusivamente a `gestion_operativa_hal078_pruebas` (`pg_stat_activity`: `1` conexión `idle` de `conexion_operativa` en el clon y `0` en `gestion_operativa`).

---

## 4. Procedimiento para Despliegue Autorizado en `gestion_operativa`

Cuando el responsable autorice aplicar Migración 18 a la base empresarial `gestion_operativa`:
1. Confirmar respaldo vigente SHA256 (`respaldo_pre_hal078_20261127.sql`) o tomar uno nuevo previo a la ventana.
2. Ejecutar `20261127_18_microceldas_10cm_persistencia_hal078.sql` contra `gestion_operativa` (y registrar el script como migración `18` si pasa del directorio `propuestas_migracion/` al ciclo versionado oficial).
3. Verificar columnas `mascara_subceldas` / `resolucion_cm` y que los `465` registros previos conservan `33554431` / `50`.
4. Cambiar `BD_NOMBRE=gestion_operativa` en la instancia NestJS sin requerir cambios de código (el fallback `soportaMascaraSubceldas` cambia automáticamente al modo completo de 25 bits).
