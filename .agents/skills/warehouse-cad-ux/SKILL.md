---
name: warehouse-cad-ux
description: "Diseño ergonómico de mesas de trabajo CAD, paneles retráctiles, barras de herramientas y navegación espacial para almacenes de gran escala (4,189 m²)."
---

# Warehouse CAD UX — Ergonomía y Espacio de Trabajo

Esta skill guía el diseño y la estructuración ergonómica del espacio de trabajo del Diseñador CAD de almacenes en Los Andes de América.

## Objetivos
1. Maximizar el área visible del lienzo Canvas (el plano debe ser el protagonista).
2. Proporcionar paneles laterales retráctiles (herramientas/capas a la izquierda, inspector a la derecha) con transiciones suaves y memoria de estado.
3. Ofrecer un **Modo Enfoque (Focus Mode)** que colapse paneles secundarios para inspección y edición detallada sin distracciones.
4. Mantener la estabilidad del viewport: cero desplazamientos inesperados de la página, eliminación de barras de scroll dobles o desbordamiento vertical.
5. Garantizar la legibilidad en temas claro y oscuro (`LOS ANDES · Sistema General UX V06`).

## Criterios de Aceptación
- El lienzo CAD permanece visible y centrado ante cambios de layout o plegado de paneles.
- Las barras de scroll son exclusivas de los paneles de contenido largo, nunca del contenedor global del lienzo.
- El modo enfoque expande el área de trabajo y mantiene accesibles los controles esenciales de navegación y herramientas.
