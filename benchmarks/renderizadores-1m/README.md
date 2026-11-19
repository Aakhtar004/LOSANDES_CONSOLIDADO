# Benchmark de Motores Gráficos para 1,000,000 de Celdas (10 x 10 cm)
## Sistema de Gestión Operativa — Los Andes de América

Este módulo experimental compara el rendimiento, la latencia, el consumo de memoria y la ergonomía CAD de tres tecnologías de renderizado sobre una superficie lógica de 100 × 100 m (10,000 m²) con resolución de 10 × 10 cm (1,000,000 de celdas lógicas por piso en 3 pisos).

### Motores Evaluados
1. **Canvas 2D Nativo**: Renderizado directo con `CanvasRenderingContext2D`, culling de viewport y batching horizontal.
2. **Konva.js**: Grafo de escenas 2D basado en Canvas con `Stage`, `FastLayer` y `sceneFunc` optimizado.
3. **PixiJS v8**: Motor acelerado por hardware WebGL2/WebGPU con batching de primitivas en `Graphics` y gestión por capas.

### Características del Escenario
- **Dimensiones lógicas:** 1000 × 1000 posiciones por piso (1M de celdas).
- **Resolución métrica:** 0.10 × 0.10 m (10 cm) por cuadrante.
- **Pisos:** 3 pisos independientes (Piso 1, Piso 2, Piso 3).
- **Densidades:** 1,000 / 10,000 / 50,000 / 100,000 celdas ocupadas.
- **Interacciones:** Navegación (Zoom al cursor, Paneo continuo), Selección (Puntual, Múltiple, Rectangular), Edición CAD (Snap a 10 cm, medición en metros), Ocupación / Liberación.

### Ejecución Local
```bash
# Instalar dependencias
pnpm install

# Iniciar servidor de desarrollo en puerto 5174
pnpm dev

# Compilar para producción
pnpm build

# Ejecutar suite de mediciones automatizadas
pnpm run medir
```
