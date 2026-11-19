# Benchmark LOSANDES_CONSOLIDADO: 1 millón de posiciones lógicas

**Rama aislada:** `experiment/benchmark-renderizadores-1m-v01`. No toca M03, M06, la API ni PostgreSQL.

## Objetivo

Comparar Canvas 2D nativo, Konva y PixiJS sobre un plano lógico de **1000 × 1000 celdas de 10 × 10 cm**, equivalentes a 1,000,000 de posiciones, 100 × 100 metros por piso. Se prueban **3 pisos**, cada uno con 1500 ocupaciones rectangulares deterministas, no 1 millón de sprites ni 1 millón de filas de BD. La cuadrícula se calcula por coordenadas.

## Preparación

Requiere Node.js moderno, npm y un navegador Chromium descargado por Playwright.

```bash
cd benchmarks/renderizadores-1m
npm install
npx playwright install chromium
npm run bench
```

Para observar el benchmark manualmente: `npm run dev`. Abrir la dirección que presenta Vite.

Para aproximación a equipo modesto (solo CPU, NO equivale a GPU/equipo físico de gama baja):

```bash
BENCH_CPU_SLOWDOWN=4 BENCH_REPEATS=5 BENCH_DURATION_MS=20000 npm run bench
```

En PowerShell:

```powershell
$env:BENCH_CPU_SLOWDOWN="4"; $env:BENCH_REPEATS="5"; $env:BENCH_DURATION_MS="20000"; npm run bench
```

Los JSON se guardan en `results/`. No subir archivos generados con datos de equipos internos sin revisión.

## Acciones ejercitadas

1. Selección de celda: coordenadas lógicas discretizadas.
2. Selección rectangular: anchura y altura en múltiplos exactos de 10 cm.
3. Pan: traslación de viewport.
4. Zoom: escalado manteniendo referencia central.
5. Ocupación: nueva región para el piso activo.
6. Cambio de piso: una capa lógica independiente.

Los tres motores comparten geometría, dataset, zoom, viewport culling, reglas de LOD y script de acciones. Se generan únicamente líneas visibles y ocupaciones con intersección al viewport. LOD: 1 celda si zoom >=8 px/celda, 5 si >=3, 10 si >=1, 50 en zoom más distante.

## Métricas y criterios

- `fpsP50`, `fpsP95`: percentiles de FPS por intervalos entre frames; 60 FPS es meta, no resultado.
- `frameMsP50`, `frameMsP95`: 16.67 ms es presupuesto aproximado de frame para 60 FPS.
- `interactionLatencyP95Ms`: desde la modificación de estado al siguiente frame de dibujo invocado (aproximación, **no** latencia hasta presentación física).
- `heapBytes`: memoria JS disponible vía Chromium `performance.memory`, no representa memoria GPU ni RSS.
- `firstPaintMs`: primer dibujo de la aplicación, no mide necesariamente tiempo de carga total del navegador. En esta versión la navegación fría registra inicio del primer montaje Canvas antes de elegir otros motores: **no comparar este campo entre motores como tiempo de carga fría**.
- `errors`: errores JS del navegador.
- `visibleLogicalCells`, `visibleOccupationShapes` y `lodCells`: diagnóstico de culling y detalle.

**Precauciones:** los FPS de `requestAnimationFrame` están limitados por refresco/temporización; distinguir `frameMsP95` y duración de render real. `Konva` programa `batchDraw` y `Pixi` ejecuta render sin await GPU; por eso los resultados son de experiencia percibida de este prototipo, no comparativa pura de throughput de rasterización. La carga del CPU, GPU, memoria, navegador, resolución y modo energía pueden cambiar el orden.

## Matriz de aceptación sugerida

| Criterio | Meta |
|---|---|
| FPS p50 | >= 60 FPS en el equipo de referencia (si su pantalla lo permite) |
| Frame p95 | <= 16.67 ms |
| Latencia p95 de interacción a siguiente frame | <= 50 ms |
| Exactitud de selección | 100% de coordenadas esperadas |
| Ocupación | Sin mezcla entre pisos |
| Memoria | Sin incremento sostenido tras múltiples ciclos |
| Equipos modestos | Repetir medición en hardware físico y configuración fija |

No declarar ganador sin al menos 3 repeticiones por motor en el mismo hardware, control de calentamiento, GPU identificada y revisión de errores.

## Limitaciones conocidas y próximas mejoras del protocolo

- El cuadro del plano es de tamaño fijo (1100 × 640) y su CSS lo escala; la prueba usa viewport del navegador 1280 × 900.
- El benchmark usa 1500 rectángulos de ocupación por piso, simulados con distribución determinista. Se requieren datos anonimizados de M03 para evaluación final.
- El bucle sigue dibujando en todos los frames; cuantifica rendimiento bajo actualización continua, no ahorro energético en reposo.
- No incluye aún tests de regresión E2E contra M03/M06 ni interacciones cruzadas con PostgreSQL.
- `fpsP95` por percentil 95 es una cifra alta (mejor caso). Para estabilidad enfóquese en **frameMsP95** (peor 5%) y FPS p5.
- La ejecución automatizada no realiza clic real mediante Playwright: invoca las mismas funciones de geometría; el modo manual permite verificar los gestos.
- Para un dictamen definitivo añadir pruebas E2E de ratón, uso de GPU de sistema, consumo de memoria del proceso del navegador, tiempos fríos independientes y capturas de cada motor.

## Estado de evidencia

La preparación del código no equivale a una medición. Los resultados medidos solo existirán tras completar una ejecución de `npm run bench` y revisar los JSON producidos. **No modificar ni desplegar a producción sin auditoría del resultado.**
