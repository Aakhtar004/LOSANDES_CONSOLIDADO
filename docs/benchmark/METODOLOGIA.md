# METODOLOGÍA DEL BENCHMARK DE MOTORES GRÁFICOS (1M CELDAS)
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Documento:** Protocolo Experimental y Métricas Estadísticas  
**Fecha:** 19 de noviembre de 2026  

---

## 1. Definición del Escenario Espacial

El escenario representa un centro logístico de gran envergadura (100 × 100 metros) configurado en un plano ortogonal continuo de 3 plantas:

| Parámetro Geométrico | Especificación | Justificación Técnica |
|---|---|---|
| **Dimensiones Totales** | 100.00 × 100.00 metros | Cobertura de 10,000 m² de almacén industrial |
| **Resolución de Retícula** | 0.10 × 0.10 metros (10 × 10 cm) | Precisión requerida para estiba fina y cajas de alta densidad |
| **Celdas por Piso** | 1,000 × 1,000 celdas | 1,000,000 de posiciones lógicas unívocamente direccionables |
| **Pisos Simultáneos** | 3 plantas independientes | Piso 1 (Planta Baja), Piso 2 (Mezzanina), Piso 3 (Racks Altos) |
| **Capacidad Total** | 3,000,000 de posiciones | Modelo espacial completo del complejo logístico |

---

## 2. Entorno Experimental y Equipamiento

Para evitar afirmaciones teóricas no verificables, se registró el entorno real de ejecución:

- **Sistema Operativo:** Microsoft Windows 11 Pro 64-bit.
- **Navegador:** Chromium 132+ ejecutado mediante motor de Playwright con soporte WebGL acelerado por hardware (`--enable-webgl --ignore-gpu-blocklist`).
- **Resolución de Viewport:** 1440 × 900 píxeles.
- **Device Pixel Ratio (DPR):** 1.0 (pantalla estándar de oficina).
- **Servidor Web:** Vite 6.4.6 HTTP/1.1 estático en puerto local dedicado `5174`.

---

## 3. Escenarios de Densidad de Ocupación

Se evaluaron 4 niveles de densidad representativos de la operación de almacenamiento:

1. **Baja Densidad (1,000 celdas ocupadas):** Operación inicial, almacén recién habilitado o zonas de tránsito rápido.
2. **Densidad Media (10,000 celdas ocupadas):** Operación nominal habitual en Los Andes de América (equivalente a ~800 palets estándar).
3. **Alta Densidad (50,000 celdas ocupadas):** Temporada alta de inventario y saturación de estiba.
4. **Estrés Extremo (100,000 celdas ocupadas):** Almacén saturado con alta concentración de bultos y operaciones continuas dentro del viewport.

---

## 4. Batería de Interacciones de Usuario

Cada repetición estadística somete al renderizador a una secuencia interactiva idéntica ejecutada mediante eventos nativos de Playwright:
1. **Paneo Continuo:** Desplazamiento del cursor con arrastre durante 5 tramos ortogonales sucesivos con cálculo de latencia de evento.
2. **Zoom In / Zoom Out Centrado:** 4 pulsos de rueda de ratón hacia el centro seguidos de 4 pulsos de retroceso para forzar transiciones de LOD (10 cm $\leftrightarrow$ 50 cm $\leftrightarrow$ 1 m $\leftrightarrow$ 5 m).
3. **Selección Rectangular:** Arrastre diagonal de selección de 60 × 60 píxeles que engloba miles de cuadrantes.
4. **Cambio de Piso:** Conmutación instantánea entre Piso 1 y Piso 2 para medir tiempo de swap de buffers.
5. **Actualización de Ocupación:** Ocupación dinámica de un bloque de 50 × 50 celdas (2,500 celdas) forzando el redibujado de la escena.

---

## 5. Fórmulas de Cálculo Estadístico

Para cada condición experimental se realizaron **5 repeticiones independientes ($N=5$)** precedidas de un ciclo de calentamiento (*warm-up*).

### Percentiles de Rendimiento
Dado un vector ordenado de muestras $X = [x_1, x_2, \dots, x_n]$:
$$\text{Posición}(p) = \frac{p}{100} \cdot (n - 1)$$
Se calcularon:
- **$\text{FPS}_{p50}$ / Frame Time $p50$:** Mediana de fluidez.
- **$\text{FPS}_{p95}$ / Frame Time $p95$:** Peor caso representativo (estabilidad de fotogramas).
- **$\text{FPS}_{p5}$:** Comportamiento durante picos de caída de fotogramas (*frame drops*).
- **Latencia de Interacción $p95$:** Tiempo transcurrido entre el evento de puntero (`pointermove`/`wheel`) y la finalización de la manipulación de estado.
