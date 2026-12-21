# Consideraciones y Medidas Pendientes de Confirmación Física (`HAL-086` / V8)

**Fecha:** 21 de diciembre de 2026
**Estado:** **Borrador de revisión geométrica en entorno aislado (`gestion_operativa_hal085_pruebas`).** Ninguna de las siguientes medidas estimadas se declara definitiva sin validación física en campo.

| # | Elemento V8 | Valor Representado en Borrador M03 | Estado / Razón de Pendiente |
|---|---|---|---|
| **1** | **Desplazamiento propuesto de puerta `PC` y pasillo `C-P`** | `PC` en `X = 14.3..19.3 m`, `SC-RC` en `X = 14.3..19.3 m`, `C-P` en `X = 14.8..18.8 m` (delta `-0.72 m` respecto a `15.02 m` del Excel) | El Excel da `20.98 m` libres entre `PC` y `PB`, insuficiente para el ancho verificado `21.7 m` de `SC-02`. Etiquetado `[Prop. -0.7m]`; requiere confirmación física. |
| **2** | **Rampa de acceso `B` (`RAM`)** | `4.0 × 2.7 m = 10.80 m²` en `(37.0, 69.3)`, clasificada como `bloqueada` (no estibable, no paso vehicular) | Dimensiones estimadas en V8 (`ramp_dimensions_status: "Estimadas; confirmar medición física."`). Franja lateral `PE-D-W` (`1 m`, `X=46..47`) también pendiente de confirmar uso. |
| **3** | **Profundidad de zona temporal (`ZT`)** | `21.7 × 4.6 m = 99.82 m²` en extremo norte de `SC-02`, clasificada como `recepcion` (no estibable directamente hasta validación) | Profundidad `4.6 m` heredada de V7 por proporción del dibujo, **no acotada en Excel**. Etiquetada `[Est. 4.6m]`. |
| **4** | **Puertas pequeñas de servicios, oficina y rampa** | `SV-EXT` (`1.0 m`) representada en línea sur; `OF-P1` (`1.2 m`), `RAM-P` (`0.8 m`), `SV-LAT` (`0.7 m`), `SV-P1` (`2.5 m`), `SV-P2` (`3.1 m`) documentadas | Todos los anchos de vanos secundarios son representativos/estimados en V8 y no están acotados en el Excel. |
| **5** | **Diferencia en superficie del patio de maniobras** | Patio neto modelado = **`648.89 m²`** vs **`784.88 m²`** declarados en celda `W102` (delta **`-135.99 m²`**) | No certifica radios de giro ni maniobra vehicular; requiere medición topográfica/física. |
| **6** | **Clasificación de `31` marcas rojas y `44` marcas blancas** | **NO** modeladas como pilares, obstáculos ni zonas bloqueadas en M03 | V8 las define exclusivamente como `"posición aproximada por celda"`. Prohibido convertirlas en obstáculos o estiba sin confirmación. |
| **7** | **Segundo piso de Almacén `C` (`C-2A` y `C-2B`)** | **NO** creado en `ALM-LOA-V8-COMPLEJO` ni en `ALM-LOA-V8-C` (ambos creados con `1` piso) | El HTML V8 **no** incluye geometría de `C-2A`/`C-2B`. Existen definiciones previas en `ALM-LOA-C` (`12.75×14.5` / `12.75×12.5 m`, `0.50 m` sin `subceldasPorCelda`) que **se conservan intactas** en los almacenes preexistentes sin mezclarse en V8 hasta confirmación expresa del usuario. |

## Otras Conciliaciones Documentadas en V8
- **Frente común `B`/`C`:** cadenas laterales arrojan `35.48 m` (izq.) y `35.67 m` (der.); se adopta compromiso ortogonal `35.6 m` (`+0.12 / -0.07 m`). Celdas incompatibles descartadas: `CK14 (36.64)`, `CK15 (36.64)`, `BV23 (31.64)`.
- **Redondeos de cierre `72.0 m`:** `A` (`24.08 → 24.1 m`), `SV` (`12.25 → 12.3 m`).
- **Pasillos interiores `4 m`:** criterio funcional previo centrado en puertas de `5 m` (no cota explícita del Excel).
- **Subzonas de `SV` (`DEP`, `ESC`, `SV-COR`, `WC-1..5`, `OF`):** anchos y dimensiones estimados por proporción.
