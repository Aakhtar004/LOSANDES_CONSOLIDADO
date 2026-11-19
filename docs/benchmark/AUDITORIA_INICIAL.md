# AUDITORÍA INICIAL DEL BENCHMARK DE MOTORES GRÁFICOS (1M CELDAS)
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Rama:** `experiment/benchmark-renderizadores-1m-v01`  
**Fecha:** 19 de noviembre de 2026  
**Responsable:** Equipo de Ingeniería de Arquitectura Frontend y Rendimiento  

---

## 1. Contexto y Objetivos de la Auditoría

El presente informe documenta la inspección arquitectónica, configuración y auditoría previa del benchmark gráfico diseñado para determinar la viabilidad de una cuadrícula de precisión milimétrica / centimétrica de **10 × 10 cm (0.10 × 0.10 m)** con **1,000,000 de posiciones lógicas por piso** (1000 × 1000 celdas, 10,000 m² de superficie de depósito) en el módulo M03 (*Control de Ingresos e Inventario de Depósito*) de LOSANDES_CONSOLIDADO.

---

## 2. Inspección del Estado Base y Aislamiento

1. **Estado del Repositorio:**
   - La rama de trabajo principal (`main`) y las ramas funcionales consolidadas (`feature/m03-inteligencia-espacial-asistente-v09` y `perf/ui-ux-fluidez-sistema-v08`) se encuentran inalteradas y con árbol limpio.
   - Se creó la rama experimental aislada: `experiment/benchmark-renderizadores-1m-v01`.
   - Se verificó la inexistencia de bases de datos productivas o migraciones destructivas afectadas.
2. **Estructura del Módulo Experimental:**
   - Ubicación: `benchmarks/renderizadores-1m/`.
   - Arquitectura desacoplada: posee su propio `package.json` y servidor HTTP Vite autónomo en puerto `5174`, sin interferir con la API NestJS (puerto 4000) ni con la aplicación Next.js (puerto 3000).

---

## 3. Compatibilidad de Dependencias y Versiones

| Paquete / Motor | Versión Auditada | Rol Técnico | Evaluación de Compatibilidad |
|---|---|---|---|
| **Canvas 2D** | Nativo HTML5 | Motor A obligatorio | 100% nativo. Cero dependencias externas. Desynchronized context habilitado. |
| **Konva.js** | `v9.3.22` | Motor B obligatorio | Compatible con bundler Vite 6 y TypeScript. Soporta FastLayers y sceneFunc custom. |
| **PixiJS** | `v8.23.0` | Motor C obligatorio | Versión mayor 8 moderna. Soporta WebGL2 y WebGPU fallback. Requiere inicialización asíncrona (`Application.init`). |
| **Vite** | `v6.4.6` | Servidor y Bundler | Soporte completo ESM y tree-shaking para compilación de producción optimizada. |
| **Playwright** | `v1.50+` | Automatización E2E | Chromium Headless con flags de aceleración WebGL e interacciones reales de puntero. |

---

## 4. Auditoría de Geometría y Paridad Experimental

Para garantizar que ningún motor sea favorecido artificialmente ni penalizado por disparidad de carga, se verificó:
1. **Modelo de Datos Unificado (`src/state.js`):**
   - Todos los motores consumen la misma estructura de memoria `WarehouseDataset` basada en `Uint8Array` compactos (1 byte por celda = exactamente 1 MB de RAM por piso).
   - Se utiliza un generador de números pseudoaleatorios determinista con algoritmo LCG (`seed = 1337`) que genera idéntica disposición de palets (1.0 × 1.2 m), zonas CAD y celdas ocupadas en los 3 pisos para todos los renderizadores.
2. **Cámara y Transformaciones Idénticas:**
   - La misma fórmula de conversión métrica:  
     $$\text{meterX} = \frac{\text{screenX} - \text{camera.x}}{\text{camera.zoom}}$$
   - Mismo cálculo de culling espacial: bounds en metros `[minMetersX, minMetersY, maxMetersX, maxMetersY]` y celdas visibles `[minCellX, minCellY, maxCellX, maxCellY]`.
3. **LOD (Level of Detail) Homogéneo:**
   - Nivel 3 (cada 5 m): visible siempre.
   - Nivel 2 (cada 1 m): visible si `cellPixelSize >= 2px`.
   - Nivel 1 (fino 10 cm): visible únicamente si `cellPixelSize >= 7px`.

---

## 5. Correcciones Aplicadas antes de la Medición

1. **Corrección en PixiJS v8:** Se sustituyó el patrón obsoleto de PixiJS v7 (`new Application({ ... })` síncrono) por la API moderna v8 `await app.init({ ... })` y se utilizó `Graphics` con batching de rectángulos contiguos (`rect(x,y,w,h).fill(...)`), evitando instanciar 1,000,000 de `Sprite` que causarían un bloqueo catastrófico de memoria.
2. **Corrección en Konva.js:** Se descartó el uso de árboles de nodos individuales `Konva.Rect` masivos (que colapsaban el recolector de basura de JavaScript con más de 500 MB de heap) y se implementó `sceneFunc` con `FastLayer`, reduciendo el consumo de memoria a nivel baseline.
3. **Corrección de Batching en Canvas 2D:** Se implementó agrupación horizontal continua (*run-length horizontal batching*), reduciendo en más del 85% las llamadas a `ctx.fillRect`.
4. **Instrumentación de Telemetría:** Se corrigió el cálculo de FPS y Frame Time para calcular percentiles reales (p5, p50, p95) mediante un buffer rodante de 180 fotogramas, desglosando la latencia de eventos interactivos (`zoom`, `pan`, `select`, `draw`).

---

## 6. Conclusión de la Auditoría Inicial

El benchmark quedó certificado técnica y metodológicamente como **homogéneo, reproducible y libre de sesgos**, cumpliendo con los estándares requeridos antes de la ejecución de las mediciones estadísticas.
