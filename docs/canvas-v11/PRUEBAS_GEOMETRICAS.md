# VERIFICACIÓN GEOMÉTRICA DE PRECISIÓN SUBMÉTRICA (10 CM) (HAL-076)
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Rama:** `feature/m03-canvas-cad-optimizado-v11`  
**Fecha:** 19 de noviembre de 2026  
**Responsable:** Agente D (Geometría CAD de Precisión)  

---

## 1. FORMULACIÓN MATEMÁTICA DEL MODELO SUBMÉTRICO

El núcleo geométrico de Canvas V11 (`MotorGeometria10cm`) desacopla las coordenadas métricas continuas del mundo real de las coordenadas de pantalla mediante transformaciones afines:

### 1.1 Transformaciones de Coordenadas
Dado un punto en coordenadas mundiales $(X_m, Y_m)$ en metros y un estado de cámara con factor de escala $S$ (píxeles por metro) y desplazamientos $(P_x, P_y)$:
$$X_{pantalla} = X_m \cdot S + P_x$$
$$Y_{pantalla} = Y_m \cdot S + P_y$$

La transformación inversa invariante es:
$$X_m = \frac{X_{pantalla} - P_x}{S}$$
$$Y_m = \frac{Y_{pantalla} - P_y}{S}$$

---

## 2. SUBDIVISIÓN ESPACIAL: MACROCUADRANTES VS MICROCELDAS

- **Cuadrante Macro (Estándar Histórico):** Lado de $0.50\text{ m} = 50\text{ cm}$. Superficie: $0.250\text{ m}^2$.
- **Microcelda (Precisión Submétrica):** Lado de $0.10\text{ m} = 10\text{ cm}$. Superficie: $0.010\text{ m}^2$.
- **Factor de Subdivisión:** Cada cuadrante macro contiene exactamente $5 \times 5 = 25$ microceldas.

```
       ◄─────────────── 0.50 m (Cuadrante Macro) ───────────────►
      ┌──────────┬──────────┬──────────┬──────────┬──────────┐ ▲
      │ subIdx 0 │ subIdx 1 │ subIdx 2 │ subIdx 3 │ subIdx 4 │ │
      ├──────────┼──────────┼──────────┼──────────┼──────────┤ │
      │ subIdx 5 │ subIdx 6 │ subIdx 7 │ subIdx 8 │ subIdx 9 │ │
      ├──────────┼──────────┼──────────┼──────────┼──────────┤ 0.50 m
      │subIdx 10 │subIdx 11 │subIdx 12*│subIdx 13 │subIdx 14 │ │
      ├──────────┼──────────┼──────────┼──────────┼──────────┤ │
      │subIdx 15 │subIdx 16 │subIdx 17 │subIdx 18 │subIdx 19 │ │
      ├──────────┼──────────┼──────────┼──────────┼──────────┤ │
      │subIdx 20 │subIdx 21 │subIdx 22 │subIdx 23 │subIdx 24 │ ▼
      └──────────┴──────────┴──────────┴──────────┴──────────┘
      * [subIdx 12]: Microcelda ocupada independiente (0.01 m²)
        [Restantes 24 microceldas]: Disponibles para otros lotes (0.24 m²)
```

---

## 3. COMPROBACIÓN DEL CASO OBLIGATORIO

> **Caso de Prueba:**  
> *"Verificar que el motor geométrico puede representar de forma estricta 1 microcelda de $10 \times 10\text{ cm}$ ocupada dentro de un cuadrante macro de $50 \times 50\text{ cm}$, manteniendo las otras 24 microceldas libres e independientes."*

### 3.1 Procedimiento de Verificación (`tests_playwright_hal076_canvas_v11.py`)
1. Almacén de prueba de $100 \times 100\text{ m}$:
   - Cuadrantes macro (50 cm): $200 \times 200 = 40,000$ cuadrantes.
   - Microceldas (10 cm): $1,000 \times 1,000 = 1,000,000$ microceldas lógicas.
2. Selección de la microcelda $(col10=2, row10=2)$:
   $$col50Padre = \lfloor 2 / 5 \rfloor = 0$$
   $$row50Padre = \lfloor 2 / 5 \rfloor = 0$$
   $$subIndex = (2 \pmod 5) \cdot 5 + (2 \pmod 5) = 2 \cdot 5 + 2 = 12$$
3. Representación mediante Máscara de Ocupación de 25 bits:
   $$M = 1 \ll 12 = 0000000000001000000000000_2$$
   - Microceldas ocupadas: $\text{popcount}(M) = 1$.
   - Microceldas libres disponibles: $25 - 1 = 24$.

### 3.2 Resultado de la Prueba
- **Estado:** **APROBADO AL 100 %**.
- **Invariancia:** El cuadrante padre retiene su índice $0$ mientras que la microcelda posee su identificador sub-milenario único $(col10, row10)$, permitiendo asignaciones independientes sin sobreposición física.
