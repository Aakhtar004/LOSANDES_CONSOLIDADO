# PLAN DE MIGRACIÓN Y TRANSICIÓN GRADUAL A RETÍCULA DE 10 CM
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Rama:** `experiment/benchmark-renderizadores-1m-v01`  
**Fecha:** 19 de noviembre de 2026  

---

## 1. Estrategia General de Transición

La incorporación de una retícula de **10 × 10 cm (0.10 × 0.10 m)** en el Sistema de Gestión Operativa debe realizarse de forma estrictamente **incremental, reversible y sin disrupción** de la operación de almacenamiento real ni alteración de datos existentes.

> **REGLA DE ORO:** Ningún cambio de precisión en el frontend o backend debe invalidar los registros históricos de inventario calculados en celdas de 0.50 m. La relación $1 \text{ celda de } 0.50 \times 0.50\text{ m} = 5 \times 5 = 25 \text{ celdas de } 0.10 \times 0.10\text{ m}$ permite una coexistencia matemática exacta sin pérdida de datos.

---

## 2. Hoja de Ruta por Fases

### Fase 1: Preparación del Modelo de Datos Espacial (Backend NestJS / PostgreSQL)
- **Alcance:**
  - Agregar soporte en `InteligenciaEspacialService` para calcular áreas tanto en múltiplos de 0.50 m como de 0.10 m.
  - La base de datos PostgreSQL 17 mantiene su esquema actual sin migraciones destructivas.
  - El formato de serialización de cuadrantes permite rangos continuos `[x0, y0, x1, y1]` en centímetros.
- **Riesgo:** Bajo. Cero modificaciones destructivas en tablas productivas.

### Fase 2: Incorporación de Optimizaciones Gráficas en M03 (`page.tsx`)
- **Alcance:**
  - Incorporar en el Canvas 2D nativo de M03 las dos técnicas validadas en el benchmark:
    1. *Run-length horizontal batching* para el dibujo de celdas ocupadas (#efb151).
    2. *LOD dinámico de 3 niveles* (5 m / 1 m / 0.10 m).
  - Mantener los tres modos de visualización existentes (Operativo, GPS, CAD) intactos.
- **Riesgo:** Bajo. No altera lógica de negocio ni componentes de UI externos.

### Fase 3: Activación del Modo de Precisión 10 cm en Herramientas CAD
- **Alcance:**
  - En la herramienta de delimitación de zonas CAD y pasillos, permitir conmutar el snap entre `0.50 m` y `0.10 m`.
  - Garantizar que las cotas métricas se actualicen con dos decimales exactos.
  - Proteger zonas con mercancía activa (regla RN-08).
- **Riesgo:** Medio. Requiere validación exhaustiva de colisiones y validación de función de zona (`estiba`).

### Fase 4: Validación Automatizada Integral y Certificación
- **Alcance:**
  - Ejecutar la suite completa de pruebas Playwright de M03 y M06:
    - Pruebas históricas P01–P75.
    - Pruebas HAL-070 de fluidez de Canvas.
    - Pruebas HAL-072 y HAL-073 de Inteligencia Espacial y Asistente Logístico.
  - Confirmar ausencia de regresiones visuales o funcionales.
- **Riesgo:** Nulo. Bloqueo automático de despliegue si alguna prueba falla.

---

## 3. Matriz de Mitigación de Riesgos

| Riesgo Potencial | Probabilidad | Impacto | Medida de Mitigación Validada en Benchmark |
|---|:---:|:---:|---|
| **Pérdida de fluidez en equipos sin GPU dedicada** | Media | Alto | Descartar PixiJS y utilizar **Canvas 2D con batching horizontal**, garantizando 60 FPS en Perfil A. |
| **Consumo excesivo de memoria RAM** | Baja | Alto | Utilizar TypedArrays `Uint8Array` compactos de 1 MB por piso en lugar de objetos JS dispersos. |
| **Incompatibilidad con registros existentes de 0.50 m** | Baja | Crítico | Conversión matemática biunívoca ($1 \text{ celda antigua} = 25 \text{ microceldas}$), preservando el saldo y el expediente. |
| **Regresión en M06 (Archivo Documental)** | Nula | Crítico | Mantener el desacople documental estricto (COR-08): las celdas se liberan sin mutar el archivo físico. |

---

## 4. Estimación de Esfuerzo de Implementación

- **Fase 1 (Backend & Compatibilidad Espacial):** 3 días laborables.
- **Fase 2 (Optimizaciones Canvas 2D en M03):** 4 días laborables.
- **Fase 3 (Herramientas CAD de 10 cm):** 3 días laborables.
- **Fase 4 (Validación E2E Playwright y Cierre):** 2 días laborables.
- **Esfuerzo Total Estimado:** **12 días laborables (aprox. 2.5 semanas)**.

---

## 5. Condiciones de Aceptación para Producción

1. Mediana de Frame Time inferior a 33.3 ms en todas las operaciones de navegación y zoom.
2. Latencia de zoom y pan por debajo de 5 ms en el 95% de las interacciones.
3. Consumo de memoria JavaScript estable por debajo de 50 MB en sesiones prolongadas.
4. Coexistencia transparente de ingresos históricos y nuevos ingresos con precisión de 10 cm.
5. Aprobación del 100% de las suites automatizadas de Playwright sin errores de consola.
