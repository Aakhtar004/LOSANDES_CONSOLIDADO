# 08 — Rediseño UX del Centro Multi-IA (`HAL-077`, Bloque B5)

**Componente principal:** [panel-integraciones-ia.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/(sistema)/configuracion/panel-integraciones-ia.tsx)  
**Capturas de evidencia:** [multiia_nvidia_validada.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/multi-ia/evidencias/multiia_nvidia_validada.png) y [multiia_modelos_auditoria.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/multi-ia/evidencias/multiia_modelos_auditoria.png)

---

## 1. Nuevas Capacidades de Interfaz (Compatibilidad Retroactiva Preservada)

1. **Explorador Universal de 33 Proveedores:**
   - Buscador instantáneo `[data-testid="input-buscar-proveedor-ia"]` y chips de acceso rápido (p. ej. `[data-testid="chip-proveedor-frecuente-groq"]`) junto al selector `[data-testid="select-v9-proveedor-credencial"]` poblado dinámicamente desde `/configuracion/integraciones-ia/proveedores`.
2. **Formulario Adaptativo Dinámico:**
   - Muestra campos específicos de conexión únicamente cuando el proveedor seleccionado los requiere: endpoint personalizado editable, `permitirHostLocal`, cabeceras personalizadas, y parámetros declarativos como `azureDeployment` / `azureApiVersion` o `cloudflareAccountId`.
   - Control explícito de política `permitirFailoverHaciaOtrosProveedores` por credencial.
3. **Banner Explícito de Desajuste Sin Sobrescritura Silenciosa:**
   - Al detectar prefijo/alias incompatible entre clave y proveedor elegido (p. ej. clave `nvapi-...` / `SIM-VALID-NVIDIA-...` bajo `anthropic`), mantiene intacta la selección del usuario, presenta el aviso detallado y bloquea el envío accidental cruzado.
4. **Pestaña `Modelos` con Registro Manual (`form-registrar-modelo-manual`):**
   - Muestra badge honesto de catálogo vacío remoto (`vacio_remoto`) o capacidades del catálogo normalizado y permite registrar modelos manuales (`select-credencial-modelo-manual`, `input-modelo-manual-id`, `btn-agregar-modelo-manual`) persistentes tras `F5`.
5. **Preservación de Contratos Anteriores:**
   - Se mantuvieron íntegros los `data-testid` existentes (`input-v9-alias-credencial`, `input-v9-apikey-credencial`, `btn-v9-registrar-credencial`, tablero de 16 métricas locales, tarjetas M06 y aviso `"Saldo externo no disponible para consulta automática"`), validado al `100 %` en `tests_playwright_v09_inteligencia_espacial_multi_ia.py` y `tests_playwright_hal073_asistente_flotante_ia.py`.
