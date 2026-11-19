# INTEGRIDAD Y MODELO DE DATOS POSTGRESQL PARA RESOLUCIÓN DE 10 CM
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Base de Datos:** PostgreSQL 17 (`gestion_operativa`)  
**Esquema Afectado:** `operacion`  

---

## 1. PRINCIPIO DE AISLAMIENTO Y NO REGRESIÓN

> [!IMPORTANT]
> **REGLA DE ORO:** De conformidad con las directrices de `AGENTS.md`, la base de datos productiva de PostgreSQL 17 NO debe sufrir migraciones destructivas ni mutaciones automáticas durante la fase experimental V11. El modelo de datos macro actual basado en cuadrantes de 50 × 50 cm (`operacion.asignaciones_cuadrantes_inventario`) permanece **100 % operativo e intacto**.

Este documento define la propuesta de diseño no destructivo para cuando se requiera persistir asignaciones con resolución submétrica de 10 cm a nivel transaccional.

---

## 2. PROBLEMÁTICA DE VOLUMETRÍA EN BASE DE DATOS

Si se optara por un modelo relacional plano donde cada microcelda de 10 × 10 cm es una fila en la tabla de asignaciones:
- Un almacén de 10,000 m² generaría hasta **1,000,000 de registros por ocupación completa**.
- Índices B-Tree masivos y sobrecarga de I/O en transacciones `INSERT` / `UPDATE`.
- Bloqueos de fila (Row Locks) y saturación del log de transacciones (WAL).

---

## 3. PROPUESTA ARQUITECTÓNICA: PATRÓN BITMASK DE 25 BITS

Cada cuadrante operativo estándar de **50 × 50 cm** contiene exactamente una matriz de **5 × 5 microceldas de 10 × 10 cm** (25 microceldas en total).

Un número entero de 32 bits (`INTEGER` en PostgreSQL ocupa exactamente 4 bytes) posee 32 bits disponibles, de los cuales utilizamos únicamente **25 bits**:

```
Bit 0:  Microcelda (col=0, row=0)
Bit 1:  Microcelda (col=1, row=0)
...
Bit 12: Microcelda central (col=2, row=2)
...
Bit 24: Microcelda (col=4, row=4)
Bits 25-31: Reservados para uso futuro / paridad
```

### Extensión de Esquema Propuesta (Aditiva, No Destructiva):

```sql
-- PROPUESTA DE MIGRACIÓN: Base_Datos_Gestion_Operativa_v06/propuestas_migracion/15_microceldas_10cm_bitmask.sql

ALTER TABLE operacion.asignaciones_cuadrantes_inventario
  ADD COLUMN IF NOT EXISTS mascara_subceldas integer DEFAULT 33554431, -- 2^25 - 1 (todas las 25 celdas ocupadas por defecto en registros legacy)
  ADD COLUMN IF NOT EXISTS resolucion_cm smallint DEFAULT 50;

COMMENT ON COLUMN operacion.asignaciones_cuadrantes_inventario.mascara_subceldas IS 
  'Máscara de 25 bits que representa la ocupación submétrica (10x10 cm) dentro del cuadrante de 50x50 cm. Bit en 1 = ocupado, 0 = libre.';
```

---

## 4. VERIFICACIÓN TRANSACCIONAL DEL CASO OBLIGATORIO

### Escenario de Negocio:
Un ingreso pequeño ocupa **solo 1 microcelda de 10 × 10 cm** en la posición central (col=2, row=2, subíndice 12).
Las otras **24 microceldas** del cuadrante deben permanecer libres y disponibles para ser asignadas a otros ingresos.

### Representación en Máscara de Bits:
- Máscara para asignar solo subíndice 12:  
  `1 << 12 = 4,096` (`0000000000001000000000000` en binario).
- Para verificar si el subíndice 12 está libre antes de insertar:
  ```sql
  SELECT (mascara_subceldas & (1 << 12)) = 0 AS esta_libre
  FROM operacion.asignaciones_cuadrantes_inventario
  WHERE cuadrante_id = :cuadrante_id AND estado = 'activo';
  ```
- Para ocupar el subíndice 12:
  ```sql
  UPDATE operacion.asignaciones_cuadrantes_inventario
  SET mascara_subceldas = mascara_subceldas | (1 << 12)
  WHERE id = :asignacion_id;
  ```

---

## 5. BENEFICIOS CLAVE DEL MODELO BITMASK

1. **Cero Filas Adicionales:** La cantidad de filas en PostgreSQL se mantiene idéntica a la actual (1 fila por cuadrante macro de 50 cm).
2. **Espacio Mínimo en Disco:** 4 bytes adicionales por registro (menos de 200 KB para todo el almacén).
3. **Retrocompatibilidad Absoluta (100 %):** Los ingresos registrados con el modelo de 50 cm operan con `mascara_subceldas = 33554431` (0x1FFFFFF, todas las microceldas ocupadas), garantizando compatibilidad bidireccional total.
4. **Operaciones a Nivel de Bit Ultrarrápidas:** PostgreSQL soporta operadores bitwise nativos (`&`, `|`, `~`, `^`) optimizados en C.
