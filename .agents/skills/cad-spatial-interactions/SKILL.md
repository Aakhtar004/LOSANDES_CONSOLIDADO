---
name: cad-spatial-interactions
description: "Transformaciones geométricas 2D, motor de cámara desacoplado (escala, traslación X/Y), zoom centrado en cursor, paneo fluido y enfoque animado de zonas con prevención de colisión de etiquetas."
---

# CAD Spatial Interactions — Navegación y Transformaciones Espaciales

Esta skill estandariza el manejo matemático y visual de la cámara en lienzos HTML5 Canvas de gran formato ($59 \times 71\text{ m}$, 16,756 celdas de $0.50 \times 0.50\text{ m}$).

## Principios Fundamentales
1. **Desacople entre Datos Físicos y Cámara:**
   - La geometría física (celdas, coordenadas $(x, y)$ en metros, límites de zonas) es inmutable durante las operaciones de visualización.
   - El estado de la cámara se compone de: `escala` ($px/m$), `traslacionX` ($px$) y `traslacionY` ($px$).
2. **Transformación Inversa Puntero $\leftrightarrow$ Cuadrante:**
   - Todo evento de ratón/puntero $(clientX, clientY)$ se proyecta exactamente al espacio físico del almacén:
     $x_{metros} = (x_{canvas} - traslacionX) / escala$
     $y_{metros} = (y_{canvas} - traslacionY) / escala$
   - El cálculo debe ser idéntico en renderizado, selección de celdas y baliza GPS.
3. **Zoom Centrado en Cursor:**
   - Al aplicar zoom con rueda o atajos, el punto físico del almacén situado bajo el cursor permanece fijo en la misma coordenada de pantalla.
4. **Paneo Natural (Pan):**
   - Soportado mediante herramienta Mano, barra espaciadora + arrastre, o botón central del ratón.
   - **Regla crítica:** Durante un paneo no debe dispararse la selección ni edición de cuadrantes de estiba.
5. **Enfoque Inteligente de Zonas (`enfocarZona`):**
   - Calcula el Bounding Box de la zona, deduce el factor de zoom óptimo con margen (padding 15–20%) y anima suavemente hacia el centro del viewport (180–300 ms con easing).
   - Respeta `prefers-reduced-motion` aplicando transición instantánea.
6. **Sistema Anticolisión de Etiquetas:**
   - Clasificación según nivel de zoom (vista general = abreviaturas/códigos cortos; vista intermedia = nombres de zonas clave; vista cercana = detalle y métricas).
   - Centrado en el baricentro geométrico de la zona con detección de solapamiento y rechazo de duplicados.
