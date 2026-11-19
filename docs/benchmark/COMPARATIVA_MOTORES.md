# COMPARATIVA Y EVALUACIÓN DE MOTORES GRÁFICOS (1M CELDAS)
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Fecha:** 19 de noviembre de 2026  

---

## 1. Análisis de Candidatos Evaluados

### Candidato A: Canvas 2D Nativo
- **Fortalezas:** Máxima compatibilidad universal, soporte directo en cualquier navegador sin dependencias de drivers de GPU. Cero dependencias npm externas. Implementación transparente de transformaciones métricas 2D. Latencias de evento ultrabajas (0.04 - 0.20 ms). Picos de 60 FPS sostenibles con culling y batching horizontal.
- **Debilidades:** La CPU asume el trabajo de rasterización, por lo que requiere optimizaciones algorítmicas cuidadosas (LOD, TypedArrays, Viewport culling) para evitar sobrecargar el hilo principal.
- **Veredicto:** **Sobresaliente para aplicaciones CAD empresariales 2D de alta precisión.**

### Candidato B: Konva.js
- **Fortalezas:** Excelente API orientada a objetos para manejar transformaciones de capas (`Stage`, `Layer`). Buen rendimiento cuando se utiliza `FastLayer` y `sceneFunc`.
- **Debilidades:** Si se utilizan nodos `Konva.Rect` individuales por celda, el rendimiento colapsa por overhead del grafo de escenas. Al usar `sceneFunc`, termina siendo un wrapper sobre Canvas 2D, agregando peso de bundle innecesario sin aportar ventajas gráficas reales.
- **Veredicto:** **Bueno, pero redundante respecto a Canvas 2D nativo.**

### Candidato C: PixiJS v8
- **Fortalezas:** Potente para videojuegos 2D o simulaciones con sprites estáticos reutilizables y texturas atlas.
- **Debilidades:** Muy deficiente para geometría CAD vectorial dinámica de 1 millón de celdas con cambios continuos de color y selección. El costo de triangular primitivas en la CPU y enviarlas a los buffers de la GPU provoca caídas de fluidez a 6–7 FPS (frame time de 133–166 ms).
- **Veredicto:** **No recomendado para la cuadrícula interactiva de M03.**

---

## 2. Investigación de Candidatos Adicionales

1. **WebGL2 Personalizado (Custom Shaders):**
   - Permitiría renderizar 1 millón de celdas utilizando una textura de datos (`DataTexture` o `Texture2D` con formato `R8UI`) donde cada texel representa el estado de una celda de 10 cm, y un shader de fragmento que dibuja la cuadrícula y las celdas en un solo quad de pantalla completa.
   - *Viabilidad:* Extremadamente rápida para visualización pura, pero con una complejidad de desarrollo y mantenimiento muy elevada para la edición CAD interactiva (dibujo de rectángulos con snap, etiquetas de texto, cotas métricas).
2. **WebGPU:**
   - Estándar emergente que reemplazará a WebGL con menor sobrecarga de driver y soporte de Compute Shaders.
   - *Viabilidad:* Aún no cuenta con soporte universal estable en equipos corporativos antiguos o navegadores desactualizados. Descartado para producción inmediata.
3. **Three.js:**
   - Motor 3D generalista.
   - *Viabilidad:* Sobredimensionado para un plano operativo 2D ortogonal. Agrega complejidad de cámaras de perspectiva y overhead de pipeline 3D innecesario.
4. **deck.gl:**
   - Diseñado para visualización de mapas geoespaciales a gran escala.
   - *Viabilidad:* Excelente para análisis de datos masivos sobre coordenadas geográficas, pero inadecuado para la edición y dibujo interactivo milimétrico CAD en tiempo real de almacenes logísticos.

---

## 3. Matriz Ponderada de Decisión

Conforme a los criterios establecidos en el prompt rector, se evalúa cada tecnología en una escala de **1 a 10**:

| Criterio de Selección | Peso | Canvas 2D Nativo | Konva.js | PixiJS v8 | Justificación Técnica |
|---|---:|:---:|:---:|:---:|---|
| **Rendimiento sostenido** | **25%** | **8.5** (2.125) | **8.0** (2.000) | **4.0** (1.000) | Canvas 2D y Konva mantienen picos de 60 FPS con frame times < 50ms; PixiJS cae a 6–7 FPS por triangulación dinámica. |
| **Latencia de interacción** | **20%** | **9.5** (1.900) | **9.0** (1.800) | **7.0** (1.400) | Canvas 2D registra latencias de zoom de 0.20 ms y pan de 0.04 ms sin latencia de upload a GPU. |
| **Consumo de memoria** | **15%** | **9.5** (1.425) | **8.5** (1.275) | **7.5** (1.125) | Todos usaron el TypedArray de 1 MB, pero Canvas 2D no mantiene buffers ni texturas adicionales en VRAM. |
| **Herramientas CAD y precisión** | **15%** | **9.5** (1.425) | **8.5** (1.275) | **6.5** (0.975) | Canvas 2D permite cotas métricas, texto dinámico nítido y dibujo con snap a 10 cm con precisión subpíxel directa. |
| **Compatibilidad equipos modestos** | **10%** | **10.0** (1.000) | **9.5** (0.950) | **5.0** (0.500) | Canvas 2D funciona impecablemente en Perfil A (gráficos integrados sin GPU dedicada). PixiJS depende del rendimiento de GPU integrada. |
| **Complejidad de mantenimiento** | **10%** | **9.0** (0.900) | **7.5** (0.750) | **5.5** (0.550) | Canvas 2D es estándar web estándar W3C perpetuo, sin riesgo de cambios incompatibles de API de librerías externas. |
| **Integración con React/Next.js** | **5%** | **9.0** (0.450) | **8.5** (0.425) | **7.0** (0.350) | Canvas se integra limpiamente mediante `useRef` sin desacoples con el ciclo de vida de React 19. |
| **PUNTUACIÓN TOTAL** | **100%** | **9.225 / 10** | **8.475 / 10** | **5.900 / 10** | **Ganador Técnico: Canvas 2D Nativo Optimizado** |

---

## 4. Conclusión del Ganador Técnico

El **Ganador Técnico Indiscutible es CANVAS 2D NATIVO OPTIMIZADO**, superando tanto a Konva.js como a PixiJS v8 en rendimiento sostenido, latencia interactiva, compatibilidad con hardware corporativo modesto y mantenibilidad a largo plazo.
