'use client';

import React, { useState, useEffect } from 'react';
import { ClienteApi } from '@/compartido/cliente-api';
import {
  Sparkles,
  FileUp,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Eye,
  X,
  ArrowRight,
  ShieldCheck,
  FileText,
} from 'lucide-react';

export interface ConflictoCampoPdf {
  campo: string;
  etiqueta: string;
  valorActualManual: string;
  valorExtraidoPdf: string;
  seleccionado: 'manual' | 'pdf';
}

export interface ValoresActualesFormularioM06 {
  numeroDocumento: string;
  numeroIngresoOperativo: string;
  numeroManifiesto: string;
  anio: number;
  fechaDocumento: string;
  fechaIngresoDeposito: string;
  clienteNombre: string;
  clienteRuc: string;
  procedencia: string;
  lugar: string;
  viaTransporte: string;
  tipoDocumentoTransporte: string;
  numeroDocumentoTransporte: string;
  formaEnvio: string;
  empresaTransportista: string;
  placasTransporte: string[];
  depositoFrancoRazonSocial: string;
  depositoFrancoDireccion: string;
  valorFobTotal: string;
  valorSeguro: string;
  valorFlete: string;
  valorCifTotal: string;
}

interface PropsBloqueExtraccionPdf {
  valoresActuales: ValoresActualesFormularioM06;
  onAplicarDatosExtraidos: (
    datosAplicar: Partial<ValoresActualesFormularioM06>,
    meta: {
      procesamientoPdfId: string;
      origenRegistro: 'pdf_asistido' | 'pdf_ia_asistido';
      archivoPdf: { nombre: string; base64: string; tamano: number };
    },
  ) => void;
}

export function BloqueExtraccionPdfM06({
  valoresActuales,
  onAplicarDatosExtraidos,
}: PropsBloqueExtraccionPdf) {
  const [expandido, setExpandido] = useState(true);
  const [modoExtraccion, setModoExtraccion] = useState<'local' | 'ia'>('local');
  const [proveedoresIa, setProveedoresIa] = useState<any[]>([]);
  const [proveedorIaSeleccionado, setProveedorIaSeleccionado] = useState<string>('');
  const [consentimientoIa, setConsentimientoIa] = useState(false);

  const [estadoProceso, setEstadoProceso] = useState<
    | 'inactivo'
    | 'inspeccionando_pdf'
    | 'extrayendo_informacion'
    | 'procesando_ia'
    | 'listo_revision'
    | 'aplicado'
    | 'error'
  >('inactivo');
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [resultadoExtraccion, setResultadoExtraccion] = useState<any | null>(null);
  const [archivoCargado, setArchivoCargado] = useState<{
    nombre: string;
    base64: string;
    tamano: number;
  } | null>(null);
  const [conflictos, setConflictos] = useState<ConflictoCampoPdf[]>([]);
  const [mostrarVistaPreviaPdf, setMostrarVistaPreviaPdf] = useState(false);

  useEffect(() => {
    ClienteApi.get<any[]>('/configuracion/integraciones-ia')
      .then((lista) => {
        if (Array.isArray(lista)) {
          setProveedoresIa(lista);
          const habilitado = lista.find((p) => p.habilitado && p.tieneCredencial);
          if (habilitado) {
            setProveedorIaSeleccionado(habilitado.proveedor);
          }
        }
      })
      .catch(() => {
        // Ignorar si no está disponible
      });
  }, []);

  const proveedoresHabilitados = proveedoresIa.filter((p) => p.habilitado && p.tieneCredencial);

  const detectarConflictos = (datosGen: any): ConflictoCampoPdf[] => {
    const lista: ConflictoCampoPdf[] = [];
    const comparar = (
      campo: string,
      etiqueta: string,
      actual: string | undefined,
      extraido: string | number | null | undefined,
      ignorarValoresPorDefecto: string[] = [],
    ) => {
      const valActual = String(actual || '').trim();
      const valExtraido = extraido !== null && extraido !== undefined ? String(extraido).trim() : '';
      if (!valExtraido) return;
      if (
        valActual &&
        !ignorarValoresPorDefecto.includes(valActual) &&
        valActual.toUpperCase() !== valExtraido.toUpperCase()
      ) {
        lista.push({
          campo,
          etiqueta,
          valorActualManual: valActual,
          valorExtraidoPdf: valExtraido,
          seleccionado: 'pdf',
        });
      }
    };

    comparar('numeroDocumento', 'N° Declaración / Documento', valoresActuales.numeroDocumento, datosGen.numeroDeclaracion);
    comparar('clienteNombre', 'Cliente / Razón Social', valoresActuales.clienteNombre, datosGen.clienteNombre);
    comparar('clienteRuc', 'RUC del Cliente', valoresActuales.clienteRuc, datosGen.clienteRuc);
    comparar('procedencia', 'Procedencia', valoresActuales.procedencia, datosGen.procedencia, ['Nacional / Local', 'DEL EXTERIOR']);
    comparar('lugar', 'Lugar de Ingreso', valoresActuales.lugar, datosGen.lugarIngreso, ['Almacén Principal']);
    comparar('viaTransporte', 'Vía de Transporte', valoresActuales.viaTransporte, datosGen.viaTransporte);
    comparar('empresaTransportista', 'Empresa Transportista', valoresActuales.empresaTransportista, datosGen.empresaTransportista);

    return lista;
  };

  const manejarSubidaPdfExtraccion = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMensajeError(null);

    if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setEstadoProceso('error');
      setMensajeError('Formato no admitido: Solo se permiten archivos en formato PDF (.pdf).');
      e.target.value = '';
      return;
    }

    if (file.size === 0) {
      setEstadoProceso('error');
      setMensajeError('El archivo PDF seleccionado se encuentra vacío (0 bytes).');
      e.target.value = '';
      return;
    }

    if (modoExtraccion === 'ia' && !consentimientoIa) {
      setEstadoProceso('error');
      setMensajeError(
        'Debe marcar la casilla de autorización explícita antes de enviar el documento a un proveedor externo de IA.',
      );
      e.target.value = '';
      return;
    }

    setEstadoProceso('inspeccionando_pdf');
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      const infoArchivo = {
        nombre: file.name,
        base64,
        tamano: file.size,
      };
      setArchivoCargado(infoArchivo);

      try {
        setEstadoProceso(modoExtraccion === 'ia' ? 'procesando_ia' : 'extrayendo_informacion');
        const res = await ClienteApi.post<any>('/archivo/procesamientos-pdf', {
          nombreArchivo: file.name,
          archivoBase64: base64,
          tipoMime: 'application/pdf',
          modoExtraccion,
          proveedorIa: modoExtraccion === 'ia' ? proveedorIaSeleccionado || undefined : undefined,
          consentimientoIaExpreso: modoExtraccion === 'ia' ? consentimientoIa : false,
        });

        setResultadoExtraccion(res);
        const listaConflictos = detectarConflictos(res.datosGenerales || {});
        setConflictos(listaConflictos);
        setEstadoProceso('listo_revision');
      } catch (err: any) {
        setEstadoProceso('error');
        setMensajeError(
          err?.message ||
            'Error al inspeccionar o extraer datos del PDF. Puede continuar con el registro manual.',
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const confirmarAplicacion = (soloEnCamposVacios = false) => {
    if (!resultadoExtraccion || !archivoCargado) return;
    const dg = resultadoExtraccion.datosGenerales || {};

    const resolverCampo = (
      clave: keyof ValoresActualesFormularioM06,
      valorExtraido: any,
      valoresPorDefectoIgnorar: string[] = [],
    ): any => {
      if (valorExtraido === null || valorExtraido === undefined || valorExtraido === '') {
        return valoresActuales[clave];
      }
      const actualStr = String(valoresActuales[clave] || '').trim();
      const estaVacio = !actualStr || valoresPorDefectoIgnorar.includes(actualStr);

      if (soloEnCamposVacios && !estaVacio) {
        return valoresActuales[clave];
      }

      const conf = conflictos.find((c) => c.campo === clave);
      if (conf && conf.seleccionado === 'manual') {
        return valoresActuales[clave];
      }
      return valorExtraido;
    };

    const datosAplicar: Partial<ValoresActualesFormularioM06> = {
      numeroDocumento: resolverCampo('numeroDocumento', dg.numeroDeclaracion),
      numeroIngresoOperativo: resolverCampo(
        'numeroIngresoOperativo',
        dg.numeroIngresoOperativo || dg.numeroDeclaracion,
      ),
      numeroManifiesto: resolverCampo('numeroManifiesto', dg.numeroManifiesto),
      anio: dg.anio ? Number(dg.anio) : valoresActuales.anio,
      fechaDocumento: dg.fechaRegistro || valoresActuales.fechaDocumento,
      fechaIngresoDeposito: dg.fechaIngresoDeposito || valoresActuales.fechaIngresoDeposito || '',
      clienteNombre: resolverCampo('clienteNombre', dg.clienteNombre),
      clienteRuc: resolverCampo('clienteRuc', dg.clienteRuc),
      procedencia: resolverCampo('procedencia', dg.procedencia, ['Nacional / Local']),
      lugar: resolverCampo('lugar', dg.lugarIngreso, ['Almacén Principal']),
      viaTransporte: resolverCampo('viaTransporte', dg.viaTransporte),
      tipoDocumentoTransporte: resolverCampo(
        'tipoDocumentoTransporte',
        dg.tipoDocumentoTransporte,
      ),
      numeroDocumentoTransporte: resolverCampo(
        'numeroDocumentoTransporte',
        dg.numeroDocumentoTransporte,
      ),
      formaEnvio: resolverCampo('formaEnvio', dg.formaEnvio),
      empresaTransportista: resolverCampo('empresaTransportista', dg.empresaTransportista),
      placasTransporte:
        Array.isArray(dg.placasTransporte) && dg.placasTransporte.length > 0
          ? dg.placasTransporte
          : valoresActuales.placasTransporte,
      depositoFrancoRazonSocial:
        dg.depositoFranco?.razonSocial || valoresActuales.depositoFrancoRazonSocial,
      depositoFrancoDireccion:
        dg.depositoFranco?.direccion || valoresActuales.depositoFrancoDireccion || '',
      valorFobTotal:
        dg.valores?.fob !== null && dg.valores?.fob !== undefined
          ? String(dg.valores.fob)
          : valoresActuales.valorFobTotal,
      valorSeguro:
        dg.valores?.seguro !== null && dg.valores?.seguro !== undefined
          ? String(dg.valores.seguro)
          : valoresActuales.valorSeguro,
      valorFlete:
        dg.valores?.flete !== null && dg.valores?.flete !== undefined
          ? String(dg.valores.flete)
          : valoresActuales.valorFlete,
      valorCifTotal:
        dg.valores?.cif !== null && dg.valores?.cif !== undefined
          ? String(dg.valores.cif)
          : valoresActuales.valorCifTotal,
    };

    onAplicarDatosExtraidos(datosAplicar, {
      procesamientoPdfId: resultadoExtraccion.procesamientoId,
      origenRegistro: modoExtraccion === 'ia' ? 'pdf_ia_asistido' : 'pdf_asistido',
      archivoPdf: archivoCargado,
    });
    setEstadoProceso('aplicado');
  };

  const cancelarBorradorPdf = async () => {
    if (resultadoExtraccion?.procesamientoId) {
      try {
        await ClienteApi.post(
          `/archivo/procesamientos-pdf/${resultadoExtraccion.procesamientoId}/cancelar`,
          {},
        );
      } catch {
        // Ignorar
      }
    }
    setResultadoExtraccion(null);
    setArchivoCargado(null);
    setConflictos([]);
    setEstadoProceso('inactivo');
    setMensajeError(null);
    setMostrarVistaPreviaPdf(false);
  };

  return (
    <div
      data-testid="bloque-autocompletar-pdf"
      className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-indigo-600 p-1.5 text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Autocompletar Información General desde Declaración PDF (Opcional)
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Extrae exclusivamente cabecera general, cliente, RUC, transporte y placas sin procesar ítems ni asignar cuadrantes.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpandido(!expandido)}
          className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
        >
          {expandido ? 'Ocultar asistente' : 'Mostrar asistente'}
        </button>
      </div>

      {expandido && (
        <div className="mt-3 space-y-3 border-t border-indigo-200/60 pt-3 dark:border-indigo-900/50">
          {/* Selector de modo de extracción */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
              <input
                type="radio"
                name="modoExtraccionPdf"
                data-testid="radio-modo-local"
                checked={modoExtraccion === 'local'}
                onChange={() => setModoExtraccion('local')}
                className="text-indigo-600"
              />
              <span>Extracción estructurada local (Instantánea y privada)</span>
            </label>

            <label className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
              <input
                type="radio"
                name="modoExtraccionPdf"
                data-testid="radio-modo-ia"
                checked={modoExtraccion === 'ia'}
                onChange={() => setModoExtraccion('ia')}
                className="text-indigo-600"
              />
              <span>Asistida con Proveedor IA ({proveedoresHabilitados.length} activo(s))</span>
            </label>

            {modoExtraccion === 'ia' && proveedoresHabilitados.length > 0 && (
              <select
                data-testid="select-proveedor-ia-m06"
                value={proveedorIaSeleccionado}
                onChange={(e) => setProveedorIaSeleccionado(e.target.value)}
                className="rounded-lg border border-indigo-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 dark:border-indigo-800 dark:bg-slate-900 dark:text-slate-200"
              >
                {proveedoresHabilitados.map((p) => (
                  <option key={p.proveedor} value={p.proveedor}>
                    {p.nombreProveedor} ({p.modeloSeleccionado || 'Automático'})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Consentimiento expreso cuando se elige IA */}
          {modoExtraccion === 'ia' && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {proveedoresHabilitados.length === 0 ? (
                <p data-testid="aviso-sin-proveedor-ia">
                  ⚠️ No hay proveedores de IA habilitados en <strong>Configuración → Integraciones IA</strong>. Puede utilizar la <strong>Extracción estructurada local</strong> o completar el registro manualmente.
                </p>
              ) : (
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    data-testid="checkbox-consentimiento-ia"
                    checked={consentimientoIa}
                    onChange={(e) => setConsentimientoIa(e.target.checked)}
                    className="mt-0.5 rounded border-amber-400 text-indigo-600"
                  />
                  <span>
                    <strong>Autorización de privacidad:</strong> Autorizo enviar el texto de cabecera de este documento al proveedor externo seleccionado ({proveedorIaSeleccionado.toUpperCase()}) únicamente para validar los campos generales de ingreso.
                  </span>
                </label>
              )}
            </div>
          )}

          {/* Botón para subir PDF y estado */}
          <div className="flex flex-wrap items-center gap-3">
            <label
              data-testid="btn-subir-pdf-autocompletar"
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-indigo-700"
            >
              <FileUp className="h-4 w-4" />
              <span>Subir PDF y Extraer Datos Generales</span>
              <input
                data-testid="input-pdf-autocompletar"
                type="file"
                accept="application/pdf,.pdf"
                onChange={manejarSubidaPdfExtraccion}
                className="hidden"
              />
            </label>

            {(estadoProceso === 'inspeccionando_pdf' ||
              estadoProceso === 'extrayendo_informacion' ||
              estadoProceso === 'procesando_ia') && (
              <div
                data-testid="estado-procesando-pdf"
                className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
              >
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>
                  {estadoProceso === 'inspeccionando_pdf' && 'Inspeccionando integridad PDF...'}
                  {estadoProceso === 'extrayendo_informacion' &&
                    'Extrayendo información general y placas...'}
                  {estadoProceso === 'procesando_ia' &&
                    'Consultando adaptador multiproveedor de IA...'}
                </span>
              </div>
            )}

            {estadoProceso === 'aplicado' && (
              <span
                data-testid="badge-pdf-aplicado"
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Datos generales aplicados al formulario (revise y confirme al guardar)
              </span>
            )}
          </div>

          {mensajeError && (
            <div
              data-testid="error-extraccion-pdf"
              className="flex items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{mensajeError}</span>
              </div>
              <button type="button" onClick={() => setMensajeError(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Panel de revisión previa antes de confirmar aplicación */}
          {resultadoExtraccion && (estadoProceso === 'listo_revision' || estadoProceso === 'aplicado') && (
            <div
              data-testid="panel-revision-extraccion-pdf"
              className="space-y-3 rounded-xl border border-indigo-200 bg-white p-3.5 shadow-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {resultadoExtraccion.tipoDocumentoDetectado || 'Declaración detectada'} ·{' '}
                    {resultadoExtraccion.metadatosArchivo?.numeroPaginas || 1} pág(s)
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    SHA-256: {(resultadoExtraccion.metadatosArchivo?.huellaSha256 || '').slice(0, 12)}…
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="btn-vista-previa-pdf-borrador"
                    onClick={() => setMostrarVistaPreviaPdf(!mostrarVistaPreviaPdf)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Eye className="h-3.5 w-3.5 text-indigo-600" />
                    {mostrarVistaPreviaPdf ? 'Ocultar PDF' : 'Vista Previa PDF'}
                  </button>
                  <button
                    type="button"
                    data-testid="btn-descartar-extraccion-pdf"
                    onClick={cancelarBorradorPdf}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                    Descartar PDF
                  </button>
                </div>
              </div>

              {mostrarVistaPreviaPdf && archivoCargado && (
                <div className="h-64 w-full overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700">
                  <iframe
                    title="Vista previa PDF Declaración"
                    src={archivoCargado.base64}
                    className="h-full w-full"
                  />
                </div>
              )}

              {/* Resumen de campos extraídos */}
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">N° Declaración</span>
                  <span
                    data-testid="ext-numeroDeclaracion"
                    className="font-mono font-bold text-slate-900 dark:text-white"
                  >
                    {resultadoExtraccion.datosGenerales?.numeroDeclaracion || 'Pendiente'}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">Fecha Registro</span>
                  <span
                    data-testid="ext-fechaRegistro"
                    className="font-semibold text-slate-900 dark:text-white"
                  >
                    {resultadoExtraccion.datosGenerales?.fechaRegistro || 'Pendiente'}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">Fecha Ingreso Depósito</span>
                  <span
                    data-testid="ext-fechaIngresoDeposito"
                    className="font-semibold text-amber-700 dark:text-amber-300"
                  >
                    {resultadoExtraccion.datosGenerales?.fechaIngresoDeposito || 'Vacío en PDF'}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">Cliente / Usuario</span>
                  <span
                    data-testid="ext-clienteNombre"
                    className="font-semibold text-slate-900 dark:text-white"
                  >
                    {resultadoExtraccion.datosGenerales?.clienteNombre || 'Pendiente'}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">RUC Cliente</span>
                  <span
                    data-testid="ext-clienteRuc"
                    className="font-mono font-semibold text-slate-900 dark:text-white"
                  >
                    {resultadoExtraccion.datosGenerales?.clienteRuc || 'Pendiente'}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">Procedencia</span>
                  <span
                    data-testid="ext-procedencia"
                    className="font-semibold text-slate-900 dark:text-white"
                  >
                    {resultadoExtraccion.datosGenerales?.procedencia || 'Pendiente'}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">Lugar de Ingreso</span>
                  <span
                    data-testid="ext-lugarIngreso"
                    className="font-semibold text-slate-900 dark:text-white"
                  >
                    {resultadoExtraccion.datosGenerales?.lugarIngreso || 'Pendiente'}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">Vía / Doc. Transporte</span>
                  <span
                    data-testid="ext-transporte"
                    className="font-semibold text-slate-900 dark:text-white"
                  >
                    {[
                      resultadoExtraccion.datosGenerales?.viaTransporte,
                      resultadoExtraccion.datosGenerales?.tipoDocumentoTransporte,
                      resultadoExtraccion.datosGenerales?.numeroDocumentoTransporte,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Pendiente'}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">Forma de Envío</span>
                  <span
                    data-testid="ext-formaEnvio"
                    className="font-semibold text-slate-900 dark:text-white"
                  >
                    {resultadoExtraccion.datosGenerales?.formaEnvio || 'Pendiente'}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">Empresa Transportista</span>
                  <span
                    data-testid="ext-transportista"
                    className="font-semibold text-slate-900 dark:text-white"
                  >
                    {resultadoExtraccion.datosGenerales?.empresaTransportista || 'Pendiente'}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">Placas Detectadas</span>
                  <span
                    data-testid="ext-placas"
                    className="font-mono font-bold text-indigo-700 dark:text-indigo-300"
                  >
                    {(resultadoExtraccion.datosGenerales?.placasTransporte || []).join(', ') ||
                      'Ninguna'}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">Depósito Franco</span>
                  <span
                    data-testid="ext-depositoFranco"
                    className="font-semibold text-slate-900 dark:text-white"
                  >
                    {resultadoExtraccion.datosGenerales?.depositoFranco?.razonSocial || 'Pendiente'}
                  </span>
                </div>
                <div className="col-span-2 rounded-lg bg-slate-50 p-2 sm:col-span-4 dark:bg-slate-800/60">
                  <span className="block text-[10px] text-slate-500">Valores Económicos Generales (FOB / Seguro / Flete / CIF)</span>
                  <span
                    data-testid="ext-valores"
                    className="font-mono font-semibold text-slate-900 dark:text-white"
                  >
                    FOB: {resultadoExtraccion.datosGenerales?.valores?.fob ?? '-'} | Seguro:{' '}
                    {resultadoExtraccion.datosGenerales?.valores?.seguro ?? '-'} | Flete:{' '}
                    {resultadoExtraccion.datosGenerales?.valores?.flete ?? '-'} | CIF:{' '}
                    {resultadoExtraccion.datosGenerales?.valores?.cif ?? '-'}
                  </span>
                </div>
              </div>

              {/* Resolución de conflictos cuando el usuario ya había escrito datos manuales */}
              {conflictos.length > 0 && (
                <div
                  data-testid="panel-conflictos-pdf"
                  className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/70 p-3 text-xs dark:border-amber-800 dark:bg-amber-950/30"
                >
                  <div className="font-bold text-amber-900 dark:text-amber-200">
                    ⚠️ Se detectaron {conflictos.length} campo(s) con datos ingresados manualmente distintos al PDF. Elija qué valor conservar:
                  </div>
                  <div className="space-y-1.5">
                    {conflictos.map((c, idx) => (
                      <div
                        key={c.campo}
                        className="flex flex-wrap items-center justify-between gap-2 rounded bg-white p-2 dark:bg-slate-900"
                      >
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {c.etiqueta}:
                        </span>
                        <div className="flex items-center gap-3">
                          <label className="flex cursor-pointer items-center gap-1">
                            <input
                              type="radio"
                              name={`conflicto-${c.campo}`}
                              checked={c.seleccionado === 'manual'}
                              onChange={() =>
                                setConflictos((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, seleccionado: 'manual' } : item,
                                  ),
                                )
                              }
                            />
                            <span className="text-slate-600 dark:text-slate-400">
                              Manual: <strong>{c.valorActualManual}</strong>
                            </span>
                          </label>
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                          <label className="flex cursor-pointer items-center gap-1">
                            <input
                              type="radio"
                              name={`conflicto-${c.campo}`}
                              checked={c.seleccionado === 'pdf'}
                              onChange={() =>
                                setConflictos((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, seleccionado: 'pdf' } : item,
                                  ),
                                )
                              }
                            />
                            <span className="text-indigo-700 dark:text-indigo-300">
                              PDF: <strong>{c.valorExtraidoPdf}</strong>
                            </span>
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Campos pendientes y advertencias */}
              {Array.isArray(resultadoExtraccion.camposPendientes) &&
                resultadoExtraccion.camposPendientes.length > 0 && (
                  <div
                    data-testid="campos-pendientes-pdf"
                    className="text-[11px] text-amber-700 dark:text-amber-300"
                  >
                    <strong>Campos en blanco en el PDF (no inventados):</strong>{' '}
                    {resultadoExtraccion.camposPendientes.join(', ')}
                  </div>
                )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {conflictos.length > 0 && (
                  <button
                    type="button"
                    data-testid="btn-aplicar-solo-vacios"
                    onClick={() => confirmarAplicacion(true)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Aplicar solo en campos vacíos
                  </button>
                )}
                <button
                  type="button"
                  data-testid="btn-aplicar-datos-pdf"
                  onClick={() => confirmarAplicacion(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Aplicar Datos Extraídos al Formulario</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

