---
name: playwright-cad-visual-qa
description: "Metodología y patrones de aserción rigurosa con Playwright para interfaces CAD, verificación de bounding boxes, estabilidad de viewport, transformaciones de cámara y regresión visual."
---

# Playwright CAD Visual QA — Validación Rigurosa de Interfaces CAD

Esta skill define los patrones de prueba automatizada con Playwright en Chromium real para validar interfaces CAD complejas sin simulaciones espurias (`window.__m03`).

## Reglas de Validación
1. **Aserciones Espaciales Reales:**
   - Para verificar el enfoque de una zona, calcular que las coordenadas proyectadas de la zona se encuentren dentro del rectángulo visible del Canvas (`getBoundingClientRect()`).
2. **Aserción de Etiquetas Anticolisión:**
   - Comprobar que en vista general no existan textos renderizados colisionando en el mismo píxel o que el conteo de etiquetas visibles se adapte al nivel de zoom.
3. **Validación de Paneo y Zoom Centrado:**
   - Disparar eventos reales de ratón (`mouse.move`, `mouse.down`, `mouse.wheel`, `mouse.up`) y verificar que la matriz de transformación o los valores de cámara cambien de forma determinista y predecible.
4. **Protección de Datos Reales:**
   - Ninguna prueba debe modificar destructivamente los registros de almacén ni borrar almacenes históricos (`A`, `B`, `C`, `D`).
   - Las pruebas de edición deben utilizar zonas creadas expresamente dentro del ciclo de prueba o verificar reversión inmediata.
5. **No Regresión Permanente:**
   - Verificar siempre que M06 mantenga **0 tarjetas KPI** y que los flujos de asignación y visor PDF sigan operando al 100%.
