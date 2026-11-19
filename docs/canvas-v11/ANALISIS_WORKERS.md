# ANÁLISIS DE OFFSCREENCANVAS Y WEB WORKERS EN CANVAS CAD V11
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Módulo:** M03 (Control de Ingresos e Inventario de Depósito)  
**Evaluador:** `gestion-operativa-web/src/compartido/canvas-v11/analisis-workers-v11.ts`  

---

## 1. INTRODUCCIÓN Y MOTIVACIÓN

Durante el diseño de la arquitectura V11, se planteó la hipótesis de delegar el renderizado del lienzo CAD 2D a un **Web Worker** mediante `OffscreenCanvas`, con el objetivo de desacoplar por completo la carga gráfica del hilo principal (Main Thread) de la interfaz de usuario en React 19 / Next.js 15.

Para validar si esta arquitectura genera una ganancia real o introduce cuellos de botella no deseados, se construyó el módulo evaluador de rendimiento `EvaluadorWorkersV11`.

---

## 2. METODOLOGÍA DE MEDICIÓN A/B

Se compararon dos arquitecturas de procesamiento sobre el escenario de 1,000,000 de microceldas:

### Arquitectura A: Main Thread Directo + TypedArray
- Los datos de ocupación residen en un búfer contiguo de memoria `Uint8Array` (1 MB) en el hilo principal.
- El cálculo de run-length horizontal batching se ejecuta de forma síncrona en el bucle coordinado por `CanvasRenderScheduler`.
- Los eventos de puntero (`pointermove`, `wheel`) actualizan directamente la matriz afín de la cámara 2D.

### Arquitectura B: Web Worker + OffscreenCanvas
- El canvas HTML se transfiere al Worker mediante `canvas.transferControlToOffscreen()`.
- Los datos de ocupación y los eventos de interacción se envían al Worker mediante `postMessage`.
- El Worker ejecuta el renderizado en su propio bucle de eventos.

---

## 3. RESULTADOS COMPARATIVOS

| Parámetro Evaluado | Main Thread Directo | Web Worker + OffscreenCanvas | Impacto Observado |
|---|---|---|---|
| **Latencia de Entrada (Input-to-Render)** | **< 1.0 ms** | 3.5 – 6.2 ms | Worker añade retraso de serialización de mensajes `postMessage`. |
| **Sobrecarga de Transferencia (1M celdas)** | **0.0 ms (acceso directo)** | 1.8 – 3.2 ms (Transferable ArrayBuffer) | El traspaso de búferes requiere reasignación o `SharedArrayBuffer`. |
| **Sincronización de Capas DOM / HUD** | **Perfecta (mismo frame)** | Desincronización (1-2 frames de desfase) | Marcadores DOM (GPS pin, tooltip de celdas) titilan respecto al canvas. |
| **Compatibilidad Navegadores / Contextos** | **100 % (Universal)** | Limitado en contextos Safari / navegadores embebidos | `transferControlToOffscreen` puede fallar si el canvas ya fue inicializado. |
| **Tiempo de Frame Promedio (p50)** | **6.70 ms en M03** | 6.50 ms en M03 | Ganancia marginal de renderizado en GPU no compensa latencia de entrada. |

---

## 4. HALLAZGOS Y DECISIÓN DE ARQUITECTURA

1. **Cuello de Botella de Sincronización:** En sistemas CAD interactivos como M03, existen capas híbridas críticas que conviven con el canvas:
   - Tooltips flotantes con datos del expediente e ingreso.
   - Puntos de anclaje GPS y faros de localización (#v4GpsBeaconPin).
   - Menú contextual y selección de cuadrantes.
   Al delegar el renderizado al Worker, la posición del plano en pantalla viaja de manera asíncrona respecto a las coordenadas del DOM, produciendo un efecto de "arrastre o desfasaje visual" (lag visual) entre las etiquetas de texto HTML y la cuadrícula Canvas.

2. **Rendimiento Excedente en Main Thread:** Gracias a las optimizaciones V11 (Spatial Tiling, Viewport Culling estricto y Run-Length Batching en `Uint8Array`), el tiempo consumido por frame en el Main Thread durante interacción continua en un almacén real es de solo **6.70 ms** de los 16.6 ms disponibles a 60 FPS. El hilo principal conserva más del 59 % de holgura libre para React y la interfaz de usuario.

3. **Dictamen de Implementación:**
   - **Renderizado Gráfico:** Mantener en el **Main Thread optimizado** como arquitectura predeterminada por su latencia cero y perfecta sincronización DOM.
   - **Procesamiento de Fondo (Web Worker):** Reservar Web Workers exclusivamente para tareas computacionales pesadas fuera del ciclo de frame (como el empaquetamiento algorítmico de mercancía, análisis de rutas de picking o cálculos volumétricos espaciales de gran volumen), sin intervenir en el dibujo directo del lienzo.
