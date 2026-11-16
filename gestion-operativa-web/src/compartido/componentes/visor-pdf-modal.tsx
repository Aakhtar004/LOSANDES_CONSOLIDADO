'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ClienteApi } from '@/compartido/cliente-api';
import {
  FileText,
  X,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  Loader2,
  AlertTriangle,
  RotateCcw,
  UploadCloud,
  History,
  CheckCircle2,
  ChevronDown,
} from 'lucide-react';

export interface VersionPdfInfo {
  id: string;
  numeroVersion: number;
  nombreOriginal: string;
  tamanoBytes: number;
  tipoMime?: string;
  fechaCreacion: string;
  usuarioCreacionNombre?: string;
}

export interface ArchivoPdfInfo {
  documentoId: string;
  nombreArchivo: string;
  versionArchivo?: string | number;
  tamanoBytes?: number;
  versiones?: VersionPdfInfo[];
  onNuevaVersionSubida?: () => void;
}

interface VisorPdfModalProps {
  abierto: boolean;
  archivo: ArchivoPdfInfo | null;
  onCerrar: () => void;
}

export function VisorPdfModal({ abierto, archivo, onCerrar }: VisorPdfModalProps) {
  const [montado, setMontado] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [pantallaCompleta, setPantallaCompleta] = useState(false);

  // Gestión de versiones
  const [listaVersiones, setListaVersiones] = useState<VersionPdfInfo[]>([]);
  const [versionActiva, setVersionActiva] = useState<number | null>(null);
  const [nombreArchivoActual, setNombreArchivoActual] = useState<string>('');
  const [tamanoActual, setTamanoActual] = useState<number | undefined>(undefined);

  // Subida de nueva versión
  const [mostrarModalNuevaVersion, setMostrarModalNuevaVersion] = useState(false);
  const [nuevoArchivoPdf, setNuevoArchivoPdf] = useState<{
    nombre: string;
    base64: string;
    tamano: number;
  } | null>(null);
  const [motivoCambio, setMotivoCambio] = useState('');
  const [guardandoVersion, setGuardandoVersion] = useState(false);
  const [mensajeExitoVersion, setMensajeExitoVersion] = useState<string | null>(null);
  const [errorVersion, setErrorVersion] = useState<string | null>(null);

  useEffect(() => {
    setMontado(true);
  }, []);

  const cargarPdf = useCallback(async (docId: string, numVersion?: number) => {
    setCargando(true);
    setError(null);

    try {
      const queryParam = numVersion ? `?version=${numVersion}` : '';
      let blob: Blob;
      try {
        blob = await ClienteApi.obtenerBlob(`/documentos/versiones/${docId}/visualizar${queryParam}`);
      } catch (errPrimario: any) {
        // Fallback a descargar
        blob = await ClienteApi.obtenerBlob(`/documentos/versiones/${docId}/descargar${queryParam}`);
      }

      // Asegurar MIME type application/pdf
      const pdfBlob = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
      const url = URL.createObjectURL(pdfBlob);
      setBlobUrl(url);
    } catch (e: any) {
      console.error('Error cargando documento PDF:', e);
      let msg = e?.message || 'No se pudo cargar el archivo digital para previsualización.';
      if (typeof msg === 'string' && msg.includes('{')) {
        try {
          const parsed = JSON.parse(msg);
          msg = parsed.mensaje || msg;
        } catch {}
      }
      setError(msg);
    } finally {
      setCargando(false);
    }
  }, []);

  // Cargar lista de versiones desde la API
  const refrescarVersiones = useCallback(async (docId: string) => {
    try {
      const vers = await ClienteApi.get<VersionPdfInfo[]>(`/documentos/${docId}/versiones`);
      if (Array.isArray(vers) && vers.length > 0) {
        setListaVersiones(vers);
      }
    } catch {
      // Si falla endpoint, mantener las versiones pasadas en props
    }
  }, []);

  useEffect(() => {
    if (!abierto || !archivo) {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
        setBlobUrl(null);
      }
      setError(null);
      setCargando(false);
      setListaVersiones([]);
      setVersionActiva(null);
      setMostrarModalNuevaVersion(false);
      setNuevoArchivoPdf(null);
      setMotivoCambio('');
      setMensajeExitoVersion(null);
      return;
    }

    setNombreArchivoActual(archivo.nombreArchivo);
    setTamanoActual(archivo.tamanoBytes);

    if (archivo.versiones && archivo.versiones.length > 0) {
      setListaVersiones(archivo.versiones);
      const versionInicial = typeof archivo.versionArchivo === 'number'
        ? archivo.versionArchivo
        : archivo.versiones[0]?.numeroVersion || 1;
      setVersionActiva(versionInicial);
      cargarPdf(archivo.documentoId, versionInicial);
    } else {
      const versionInicial = typeof archivo.versionArchivo === 'number' ? archivo.versionArchivo : 1;
      setVersionActiva(versionInicial);
      cargarPdf(archivo.documentoId);
    }

    // Traer historial completo de versiones de la API
    refrescarVersiones(archivo.documentoId);

    return () => {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
      }
    };
  }, [abierto, archivo?.documentoId]);

  // Manejo de cambio de versión seleccionada
  const cambiarVersion = (nuevaVersion: number) => {
    if (!archivo) return;
    setVersionActiva(nuevaVersion);
    const verInfo = listaVersiones.find((v) => v.numeroVersion === nuevaVersion);
    if (verInfo) {
      setNombreArchivoActual(verInfo.nombreOriginal);
      setTamanoActual(verInfo.tamanoBytes);
    }
    cargarPdf(archivo.documentoId, nuevaVersion);
  };

  // Subir nueva versión
  const handleSeleccionarArchivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      setErrorVersion('Solo se admiten documentos en formato PDF.');
      return;
    }

    setErrorVersion(null);
    const reader = new FileReader();
    reader.onload = () => {
      setNuevoArchivoPdf({
        nombre: file.name,
        base64: reader.result as string,
        tamano: file.size,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleGuardarNuevaVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!archivo || !nuevoArchivoPdf) return;

    setGuardandoVersion(true);
    setMensajeExitoVersion(null);
    setErrorVersion(null);

    try {
      const respuesta = await ClienteApi.post<any>(`/documentos/${archivo.documentoId}/versiones`, {
        archivoBase64: nuevoArchivoPdf.base64,
        nombreArchivo: nuevoArchivoPdf.nombre,
        motivoCambio: motivoCambio.trim() || undefined,
        tipoMime: 'application/pdf',
      });

      const nuevaVerNum = respuesta?.version?.numeroVersion || (versionActiva ? versionActiva + 1 : 2);
      setMensajeExitoVersion(`Versión ${nuevaVerNum} guardada correctamente.`);

      // Recargar lista y cambiar a la versión nueva
      await refrescarVersiones(archivo.documentoId);
      setVersionActiva(nuevaVerNum);
      setNombreArchivoActual(nuevoArchivoPdf.nombre);
      setTamanoActual(nuevoArchivoPdf.tamano);
      cargarPdf(archivo.documentoId, nuevaVerNum);

      archivo.onNuevaVersionSubida?.();

      setTimeout(() => {
        setMostrarModalNuevaVersion(false);
        setNuevoArchivoPdf(null);
        setMotivoCambio('');
        setMensajeExitoVersion(null);
        setErrorVersion(null);
      }, 1200);
    } catch (err: any) {
      console.error('Error subiendo nueva versión:', err);
      setErrorVersion(err?.message || 'Ocurrió un error al registrar la nueva versión.');
    } finally {
      setGuardandoVersion(false);
    }
  };

  // Manejo de tecla Escape
  useEffect(() => {
    if (!abierto) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mostrarModalNuevaVersion) {
          setMostrarModalNuevaVersion(false);
        } else {
          onCerrar();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [abierto, mostrarModalNuevaVersion, onCerrar]);

  const descargarArchivo = () => {
    if (!archivo) return;
    if (blobUrl) {
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = nombreArchivoActual || archivo.nombreArchivo || 'documento.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1';
      const q = versionActiva ? `?version=${versionActiva}` : '';
      window.open(`${apiUrl}/documentos/versiones/${archivo.documentoId}/descargar${q}`, '_blank');
    }
  };

  const abrirEnNuevaVentana = () => {
    if (blobUrl) {
      window.open(blobUrl, '_blank');
    } else if (archivo) {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1';
      const q = versionActiva ? `?version=${versionActiva}` : '';
      window.open(`${apiUrl}/documentos/versiones/${archivo.documentoId}/visualizar${q}`, '_blank');
    }
  };

  if (!montado || !abierto || !archivo) return null;

  const pesoFormateado = tamanoActual
    ? tamanoActual > 1024 * 1024
      ? `${(tamanoActual / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.round(tamanoActual / 1024)} KB`
    : 'PDF';

  const maxVersion = listaVersiones.length > 0 ? Math.max(...listaVersiones.map((v) => v.numeroVersion)) : 1;

  return createPortal(
    <div id="visorPdfModal" data-testid="visor-pdf-modal" className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-hidden animate-in fade-in duration-200">
      <div
        className={`bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden transition-all duration-200 ${
          pantallaCompleta
            ? 'w-screen h-screen rounded-none'
            : 'w-full max-w-6xl h-[92vh] sm:h-[88vh] rounded-2xl'
        }`}
      >
        {/* Cabecera del Visor */}
        <div className="px-4 py-3 sm:px-6 sm:py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between bg-slate-50 dark:bg-slate-800/80 shrink-0 gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-red-600 text-white rounded-lg shadow-sm shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base truncate max-w-[280px] sm:max-w-md">
                {nombreArchivoActual || archivo.nombreArchivo}
              </h3>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-2">
                <span>Versión {versionActiva || archivo.versionArchivo || 1}</span>
                {versionActiva === maxVersion && (
                  <span className="px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold text-[10px]">
                    Vigente
                  </span>
                )}
                <span>•</span>
                <span>{pesoFormateado}</span>
              </div>
            </div>
          </div>

          {/* Barra de herramientas */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Selector de versiones */}
            {listaVersiones.length > 1 && (
              <div className="relative inline-flex items-center">
                <select
                  value={versionActiva || ''}
                  onChange={(e) => cambiarVersion(parseInt(e.target.value, 10))}
                  className="appearance-none pl-2.5 pr-7 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/80 cursor-pointer transition-colors shadow-2xs"
                  title="Cambiar versión del documento"
                >
                  {listaVersiones.map((v) => (
                    <option key={v.id || v.numeroVersion} value={v.numeroVersion}>
                      v{v.numeroVersion} {v.numeroVersion === maxVersion ? '(Vigente)' : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 pointer-events-none" />
              </div>
            )}

            {/* Subir nueva versión */}
            <button
              type="button"
              onClick={() => {
                setErrorVersion(null);
                setMensajeExitoVersion(null);
                setMostrarModalNuevaVersion(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer shadow-2xs"
              title="Cargar una nueva versión para este documento"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Nueva Versión</span>
            </button>

            {/* Abrir en nueva ventana */}
            <button
              type="button"
              onClick={abrirEnNuevaVentana}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              title="Abrir en pestaña nueva"
            >
              <ExternalLink className="w-4 h-4" />
            </button>

            {/* Descargar */}
            <button
              type="button"
              onClick={descargarArchivo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
              title="Descargar archivo PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Descargar</span>
            </button>

            {/* Pantalla completa toggle */}
            <button
              type="button"
              onClick={() => setPantallaCompleta(!pantallaCompleta)}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer hidden md:flex"
              title={pantallaCompleta ? 'Restaurar tamaño' : 'Pantalla completa'}
            >
              {pantallaCompleta ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

            {/* Cerrar visor */}
            <button
              id="btnCerrarVisorPdf"
              type="button"
              onClick={onCerrar}
              className="p-2 rounded-lg text-slate-600 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
              title="Cerrar visor (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Contenedor del Visor */}
        <div className="flex-1 min-h-0 bg-slate-100 dark:bg-slate-950 relative flex items-center justify-center overflow-hidden">
          {cargando && (
            <div className="flex flex-col items-center justify-center space-y-3 p-8 text-center animate-in fade-in">
              <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Cargando documento PDF...
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {nombreArchivoActual || archivo.nombreArchivo}
              </p>
            </div>
          )}

          {!cargando && error && (
            <div className="p-6 max-w-md mx-auto text-center space-y-4 rounded-2xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/50 shadow-lg animate-in zoom-in-95">
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400 mx-auto flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                  Error al previsualizar documento
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {error}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => cargarPdf(archivo.documentoId, versionActiva || undefined)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reintentar</span>
                </button>
                <button
                  type="button"
                  onClick={descargarArchivo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar</span>
                </button>
              </div>
            </div>
          )}

          {!cargando && !error && blobUrl && (
            <iframe
              id="visorPdfIframe"
              src={`${blobUrl}#toolbar=1&navpanes=0`}
              className="w-full h-full border-0 select-auto"
              title={nombreArchivoActual || archivo.nombreArchivo}
            />
          )}

          {/* Submodal para subir nueva versión sin salir del visor */}
          {mostrarModalNuevaVersion && (
            <div className="absolute inset-0 z-30 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
              <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4 animate-in zoom-in-95">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-emerald-600 text-white rounded-lg">
                      <UploadCloud className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                        Nueva Versión de Documento
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Se generará la Versión {maxVersion + 1} conservando el historial previo
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMostrarModalNuevaVersion(false)}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleGuardarNuevaVersion} className="space-y-4">
                  {errorVersion && (
                    <div
                      role="alert"
                      aria-live="assertive"
                      className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{errorVersion}</span>
                    </div>
                  )}

                  {mensajeExitoVersion && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-semibold text-emerald-600 flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{mensajeExitoVersion}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Seleccionar Archivo PDF *
                    </label>
                    <input
                      type="file"
                      accept="application/pdf"
                      onChange={handleSeleccionarArchivo}
                      className="w-full text-xs text-slate-700 dark:text-slate-200 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-petroleo-50 file:text-petroleo-800 dark:file:bg-petroleo-100/40 dark:file:text-petroleo-600 hover:file:bg-petroleo-100 cursor-pointer border border-border rounded-xl p-1 bg-card"
                      required
                    />
                    {nuevoArchivoPdf && (
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-mono font-medium">
                        ✓ {nuevoArchivoPdf.nombre} ({Math.round(nuevoArchivoPdf.tamano / 1024)} KB)
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Motivo o Nota de la Modificación (Opcional)
                    </label>
                    <textarea
                      rows={2}
                      value={motivoCambio}
                      onChange={(e) => setMotivoCambio(e.target.value)}
                      placeholder="Ej. Rectificación de DUA con canal verde / firma digital actualizada..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setMostrarModalNuevaVersion(false)}
                      disabled={guardandoVersion}
                      className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={guardandoVersion || !nuevoArchivoPdf}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {guardandoVersion ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Guardando...</span>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="w-3.5 h-3.5" />
                          <span>Guardar Versión {maxVersion + 1}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
