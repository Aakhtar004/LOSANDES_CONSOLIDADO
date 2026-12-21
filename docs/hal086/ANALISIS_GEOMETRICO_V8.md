# Análisis Geométrico Integral — `PLANO_LOS_ANDES_CAD_V8_10CM.html` (`HAL-086`)

**Fecha:** 21 de diciembre de 2026
**Archivo fuente:** [`PLANO_LOS_ANDES_CAD_V8_10CM.html`](file:///d:/PY_LOSANDES_CONSOLIDADO/PLANO_LOS_ANDES_CAD_V8_10CM.html) (`100,336` bytes)
**Versión del modelo:** `8.0` (`source`: `"layout excel medidas 2.0(2).xlsx"`, `unit`: `"m"`, `resolution_m`: `0.1`)
**Perímetro general:** `60.0 × 72.0 m` = **`4,320.00 m²`** (origen superior izquierdo `(0, 0)`, X derecha, Y abajo)
**Contenido estructurado extraído:** `25` zonas (`6` raíz + `19` subzonas), `60` sectores alfanuméricos (`30` en `C`, `30` en `B`), `13` puertas/portones, `75` marcas de referencia (`31` rojas + `44` blancas) y `157` pares celda→valor del Excel.

---

## 1. Partición de Bloques Raíz (`60 × 72 m = 4,320.00 m²`)

| ID | Bloque | `(x, y)` | `(w, h)` | Área Bruta (`m²`) | Área Útil Estiba (`m²`) | ¿Techo? | Estado en V8 |
|---|---|---:|---:|---:|---:|---|---|
| `C` | Almacén C (G1) | `(0.0, 0.0)` | `(30.0, 35.6)` | `1,068.00` | `925.60` (`- C-P 142.40`) | Sí | Frente conciliado |
| `B` | Almacén B (G2) | `(30.0, 0.0)` | `(30.0, 35.6)` | `1,068.00` | `925.60` (`- B-P 142.40`) | Sí | Frente conciliado |
| `D` | Almacén D | `(0.0, 35.6)` | `(13.0, 36.4)` | `473.20` | `473.20` | Sí | Frente conciliado |
| `A` | Almacén A | `(47.0, 35.6)` | `(13.0, 24.1)` | `313.30` | `313.30` | Sí | Redondeada (`24.08 → 24.1`) |
| `SC` | Patio y exterior | `(13.0, 35.6)` | `(34.0, 36.4)` | `1,237.60` | `470.60` neta (`SC-01 80.00 + SC-02 neta 390.60`) | No | Envolvente (no sumar con hijas) |
| `SV` | Servicios | `(47.0, 59.7)` | `(13.0, 12.3)` | `159.90` | `0.00` | No espec. | Redondeada (`12.25 → 12.3`) |
| **Total** | | | | **`4,320.00`** | **`3,108.30`** *(+ `ZT 99.82` recepción)* | | **Partición exacta** |

---

## 2. Ejes Estructurales y Sectores Alfanuméricos (`model.sectors`)

- **Eje X (10 columnas):** `[0.0, 6.1, 12.0, 18.0, 24.0, 30.0, 36.1, 42.0, 48.0, 54.0, 60.0]` (`J..F` en `C`, `E..A` en `B`).
- **Eje Y en `C` y `B` (6 filas):** `[0.0, 5.5, 11.5, 17.5, 23.5, 29.5, 35.6]` (`07..12` en `C`, `06..01` en `B`).
- **Pasillos interiores (`4 m`):**
  - `C-P`: `(14.8, 0.0, 4.0, 35.6)` = `142.40 m²` *(recorta columnas `H` a `2.8 m` y `G` a `5.2 m`; desplazamiento `-0.7 m` propuesto pendiente de confirmación)*.
  - `B-P`: `(41.5, 0.0, 4.0, 35.6)` = `142.40 m²` *(recorta columnas `D` a `5.4 m` y `C` a `2.5 m`)*.
- **Subzonas exteriores en `SC`:** `SC-01` (`20.0, 35.6, 20.0, 4.0` = `80.00 m²`), `SC-02` (`19.3, 46.2, 21.7, 22.6` = `490.42 m²`, contiene `ZT` `19.3, 46.2, 21.7, 4.6` = `99.82 m²` estimada), `SC-RC` (`5 m` libre hacia `C`), `SC-RB` (`5 m` libre hacia `B`), `RAM` (`37.0, 69.3, 4.0, 2.7` = `10.80 m²` estimada, obstáculo en acceso `B`), `WC-1`, `WC-2`, `WC-AN`.
- **Patio neto modelado:** `1,237.60 - 80.00 - 490.42 - 10.80 - 3.22 - 3.22 - 1.05 = 648.89 m²` (vs `784.88 m²` declarados en Excel `W102`; diferencia `-135.99 m²`).

---

## 3. Estrategia de Representación Disjunta a `10 cm` en M03 (`HAL-086`)

Dado que el motor de validación CAD/PostgreSQL prohíbe solapamientos de microceldas entre zonas (`almacenes.repositorio.ts` y `page.tsx`), todas las jerarquías y superposiciones intencionales de V8 (`C ⊇ C-P`, `B ⊇ B-P`, `SC-02 ⊇ ZT`, `SC ⊇ subzonas`, `ACC-B ∩ SC-RB`, `PE-D ⊇ subtramos`) se **particionaron en `7` mapas 100 % disjuntos** sin duplicar ni un solo centímetro cuadrado de superficie útil:

| Código M03 (Nuevo) | Dimensiones (`m`) | Área (`m²`) | Zonas Disjuntas | Estiba Útil (`m²`) | Solapes |
|---|---|---:|---:|---:|---:|
| `ALM-LOA-V8-COMPLEJO` | `60.0 × 72.0` | `4,320.00` | `45` | `3,108.30` | `0` |
| `ALM-LOA-V8-A` | `13.0 × 24.1` | `313.30` | `1` | `313.30` | `0` |
| `ALM-LOA-V8-D` | `13.0 × 36.4` | `473.20` | `1` | `473.20` | `0` |
| `ALM-LOA-V8-SC01` | `20.0 × 4.0` | `80.00` | `1` | `80.00` | `0` |
| `ALM-LOA-V8-SC02` | `21.7 × 22.6` | `490.42` | `2` (`ZT` + `SC-02` neta) | `390.60` | `0` |
| `ALM-LOA-V8-C` | `30.0 × 35.6` | `1,068.00` | `31` (`C-P` + 30 sectores) | `925.60` | `0` |
| `ALM-LOA-V8-B` | `30.0 × 35.6` | `1,068.00` | `31` (`B-P` + 30 sectores) | `925.60` | `0` |
| **Total** | | | **`112` zonas** | | **`0`** |

> Los 5 almacenes reales preexistentes (`ALM-LOA-A`, `ALM-LOA-B`, `ALM-LOA-C`, `ALM-LOA-D`, `ALM-LOA-COMPLEJO`) tienen mercadería activa e historial en ambas bases de datos, por lo que **se preservaron intactos sin sobrescritura ni eliminación**.
