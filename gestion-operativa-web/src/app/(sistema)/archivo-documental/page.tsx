'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useRouter, useSearchParams } from 'next/navigation';
import { ClienteApi } from '@/compartido/cliente-api';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import { VisorPdfModal, ArchivoPdfInfo } from '@/compartido/componentes/visor-pdf-modal';
import { CabeceraPagina } from '@/compartido/componentes/cabecera-pagina';
import { BloqueExtraccionPdfM06 } from './bloque-extraccion-pdf';
import {
  FileText,
  FileCheck2,
  Clock,
  ArrowRightLeft,
  Search,
  Filter,
  Plus,
  Download,
  Trash2,
  Edit,
  Eye,
  MapPin,
  Calendar,
  Building,
  AlertCircle,
  AlertTriangle,
  Info,
  CheckCircle2,
  X,
  Upload,
  RefreshCw,
  FolderOpen,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  HelpCircle,
  FileUp,
  History,
  UploadCloud,
  ChevronDown,
  ChevronUp,
  ArrowDown,
  ArrowUp,
} from 'lucide-react';

// ============================================================================
// TIPOS Y MODELOS DE DATOS
// ============================================================================

export type TipoMovimiento = 'ingreso' | 'salida';
export type EstadoDocumentacion = 'archivado_fisico' | 'pendiente' | 'traspaso';

export interface VersionItem {
  id: string;
  numeroVersion: number;
  nombreOriginal: string;
  tamanoBytes: number;
  tipoMime?: string;
  fechaCreacion: string;
  usuarioCreacionNombre?: string;
}

export interface AdjuntoItem {
  id: string;
  documentoId: string;
  nombreArchivo: string;
  tamanoBytes: number;
  tipoMime: string;
  versionArchivo: number;
  fechaCreacion: string;
  usuarioCreacionNombre?: string;
  rutaObjeto?: string;
  tipoAdjunto?: 'ingreso' | 'salida' | 'anexo';
  movimientoId?: string | null;
  numeroDocumentoSalida?: string | null;
  fechaDocumentoSalida?: string | null;
  observaciones?: string | null;
  versiones?: VersionItem[];
}

export interface ExpedienteDocumental {
  id: string;
  tipoMovimiento: TipoMovimiento;
  numeroDocumento: string;
  anio: number;
  clienteId: string | null;
  clienteNombre: string;
  procedencia: string;
  lugar: string;
  almacenId: string | null;
  almacenNombre?: string;
  movimientoOperativoId: string | null;
  fechaDocumento: string;
  numeroParte: number;
  totalPartes: number;
  parteFormateada: string;
  estado: EstadoDocumentacion;
  motivoPendiente: string | null;
  ubicacionFisica: string | null;
  fechaArchivoFisico: string | null;
  observaciones: string | null;
  versionFila: number;
  fechaCreacion: string;
  usuarioCreacionNombre?: string;
  fechaModificacion?: string;
  usuarioModificacionNombre?: string;
  cantidadCuadrantesAsignados?: number;
  cuadrantesAsignados?: string[] | null;
  almacenIdUbicado?: string | null;
  pisoNumeroUbicado?: number | null;
  nivelEdificioIdUbicado?: string | null;
  adjuntos?: AdjuntoItem[];
  informacionGeneralId?: string | null;
  numeroIngresoOperativo?: string | null;
  numeroManifiesto?: string | null;
  fechaIngresoDeposito?: string | null;
  clienteRuc?: string | null;
  viaTransporte?: string | null;
  tipoDocumentoTransporte?: string | null;
  numeroDocumentoTransporte?: string | null;
  formaEnvio?: string | null;
  empresaTransportista?: string | null;
  placasTransporte?: string[];
  depositoFrancoRazonSocial?: string | null;
  depositoFrancoDireccion?: string | null;
  valorFobTotal?: number | null;
  valorSeguro?: number | null;
  valorFlete?: number | null;
  valorCifTotal?: number | null;
  descripcionGeneralMercancia?: string | null;
  origenRegistro?: string | null;
  procesamientoPdfId?: string | null;
  estadoLogistico?: 'sin_ubicacion' | 'en_deposito' | 'salida_parcial' | 'salida_completa';
  saldoActual?: number | null;
  cantidadOriginalIngresada?: number | null;
  documentoIngreso?: AdjuntoItem | null;
  documentosSalida?: AdjuntoItem[];
  historialSalidas?: {
    movimientoId: string;
    fechaOperacion: string;
    fechaCreacion: string;
    motivo: string;
    numeroSalida: string;
    cantidadRetirada: number;
    saldoResultante: number;
    usuarioNombre?: string;
    cuadrantesLiberados?: { fila: number; columna: number; codigo: string }[];
    documentoSalida?: AdjuntoItem | null;
    documentoSalidaPendiente?: boolean;
  }[];
}

function estaUbicadoEnDeposito(exp: ExpedienteDocumental | null | undefined): boolean {
  if (!exp) return false;
  if (exp.estado === 'pendiente') return false;
  // Debe tener almacén ubicado y cuadrantes asignados activos
  const tieneAlmacen = Boolean(exp.almacenIdUbicado || exp.almacenId);
  const tieneCuadrantes = typeof exp.cantidadCuadrantesAsignados === 'number' && exp.cantidadCuadrantesAsignados > 0;
  return tieneAlmacen && tieneCuadrantes;
}


export interface AlmacenRef {
  id: string;
  codigo: string;
  nombre: string;
}

export interface ClienteRef {
  id: string;
  nombre: string;
  numeroDocumento?: string;
}

function ContenidoControlDocumental() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { usuario, organizacionActiva } = useAutenticacion();
  const [montado, setMontado] = useState(false);
  const ultimoExpedienteUrlAbiertoRef = useRef<string | null>(null);
  const fetchExpedientesSeqRef = useRef(0);

  const tienePermisoEdicionM06 = useMemo(() => {
    const rolesActivos = usuario?.roles || organizacionActiva?.roles || [];
    if (rolesActivos.includes('Administracion')) return true;
    const permisosActivos = usuario?.permisos || organizacionActiva?.permisos || [];
    return permisosActivos.some(
      (p) =>
        (p.modulo === 'M06' || p.modulo === 'transversal') &&
        (p.accion === 'escribir' || p.accion === 'configurar' || p.accion === 'gestionar'),
    );
  }, [usuario, organizacionActiva]);

  useEffect(() => {
    setMontado(true);
  }, []);

  // Estados de datos
  const [expedientes, setExpedientes] = useState<ExpedienteDocumental[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  // Sistema de notificaciones Toast portal M06 (z-index 9999 + persistencia entre rutas)
  const [toastsM06, setToastsM06] = useState<
    { id: number; mensaje: string; tipo: 'success' | 'error' | 'info' }[]
  >([]);
  const toastM06SeqRef = useRef(0);
  const toastM06DedupRef = useRef<{ clave: string; ts: number }>({ clave: '', ts: 0 });

  const cerrarToastM06 = useCallback((id: number) => {
    setToastsM06((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const mostrarToastM06 = useCallback(
    (mensaje: string, tipo: 'success' | 'error' | 'info' = 'info', duracionMs = 4800) => {
      const texto = String(mensaje || '').trim();
      if (!texto) return;
      const ahora = Date.now();
      const clave = `${tipo}:${texto}`;
      if (toastM06DedupRef.current.clave === clave && ahora - toastM06DedupRef.current.ts < 1500) {
        return;
      }
      toastM06DedupRef.current = { clave, ts: ahora };
      toastM06SeqRef.current += 1;
      const id = toastM06SeqRef.current;
      setToastsM06((prev) => [...prev.slice(-3), { id, mensaje: texto, tipo }]);
      window.setTimeout(() => {
        setToastsM06((prev) => prev.filter((t) => t.id !== id));
      }, duracionMs);
    },
    [],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.sessionStorage.getItem('sgo_pending_toast');
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        mensaje?: string;
        tipo?: 'success' | 'error' | 'info';
        ruta?: string;
      };
      if (!parsed?.ruta || parsed.ruta === '/archivo-documental') {
        window.sessionStorage.removeItem('sgo_pending_toast');
        if (parsed?.mensaje) {
          mostrarToastM06(parsed.mensaje, parsed.tipo || 'info');
        }
      }
    } catch {
      // Ignorar payload inválido
    }
  }, [mostrarToastM06]);

  // Catálogos auxiliares reales
  const [almacenes, setAlmacenes] = useState<AlmacenRef[]>([]);
  const [clientes, setClientes] = useState<ClienteRef[]>([]);


  // Filtros
  const [busqueda, setBusqueda] = useState('');
  const [busquedaDebounced, setBusquedaDebounced] = useState('');
  useEffect(() => {
    if (!busqueda.trim()) {
      setBusquedaDebounced('');
      return;
    }
    const t = window.setTimeout(() => {
      setBusquedaDebounced(busqueda);
    }, 180);
    return () => clearTimeout(t);
  }, [busqueda]);
  const [filtroTipo, setFiltroTipo] = useState<string>('');
  const [filtroEstado, setFiltroEstado] = useState<string>('');
  const [filtroEstadoLogistico, setFiltroEstadoLogistico] = useState<string>('activos');
  const [filtroAlmacen, setFiltroAlmacen] = useState<string>('');
  const [filtroAnio, setFiltroAnio] = useState<string>(new Date().getFullYear().toString());
  const [filtroFechaDesde, setFiltroFechaDesde] = useState<string>('');
  const [filtroFechaHasta, setFiltroFechaHasta] = useState<string>('');
  const [pagina, setPagina] = useState(1);
  const limite = 20;
  const [totalItems, setTotalItems] = useState(0);

  // Modales
  const [modalNuevo, setModalNuevo] = useState(false);
  const [modalEditar, setModalEditar] = useState<ExpedienteDocumental | null>(null);
  const [modalDetalle, setModalDetalle] = useState<ExpedienteDocumental | null>(null);
  const [volverAFichaTrasEdicion, setVolverAFichaTrasEdicion] = useState<ExpedienteDocumental | null>(null);
  const [modalConfirmarDescartar, setModalConfirmarDescartar] = useState(false);
  const [pdfVisorActivo, setPdfVisorActivo] = useState<ArchivoPdfInfo | null>(null);
  const [modalEliminar, setModalEliminar] = useState<{ id: string; numero: string; cantidadCuadrantesAsignados?: number } | null>(null);
  const [motivoEliminacion, setMotivoEliminacion] = useState('');

  // Gestión de versiones de documentos digitales
  const [historialVersionesAbierto, setHistorialVersionesAbierto] = useState<Record<string, boolean>>({});
  const [modalSubirVersionDoc, setModalSubirVersionDoc] = useState<AdjuntoItem | null>(null);
  const [modalSalidaPosterior, setModalSalidaPosterior] = useState<{
    expedienteId: string;
    movimientoId: string;
    numeroSalida: string;
  } | null>(null);
  const [archivoSalidaPosterior, setArchivoSalidaPosterior] = useState<{
    nombre: string;
    base64: string;
    tamano: number;
  } | null>(null);
  const [numDocSalidaPosterior, setNumDocSalidaPosterior] = useState('');
  const [obsSalidaPosterior, setObsSalidaPosterior] = useState('');
  const [subiendoSalidaPosterior, setSubiendoSalidaPosterior] = useState(false);
  const [archivoNuevaVer, setArchivoNuevaVer] = useState<{ nombre: string; base64: string; tamano: number } | null>(null);
  const [motivoNuevaVer, setMotivoNuevaVer] = useState('');
  const [subiendoNuevaVer, setSubiendoNuevaVer] = useState(false);

  // Formulario nuevo/editar
  const [formTipo, setFormTipo] = useState<TipoMovimiento>('ingreso');
  const [formNumero, setFormNumero] = useState('');
  const [formNumeroIngresoOp, setFormNumeroIngresoOp] = useState('');
  const [formNumeroManifiesto, setFormNumeroManifiesto] = useState('');
  const [formAnio, setFormAnio] = useState(new Date().getFullYear());
  const [formClienteId, setFormClienteId] = useState('');
  const [formClienteNombre, setFormClienteNombre] = useState('');
  const [formClienteRuc, setFormClienteRuc] = useState('');
  const [formProcedencia, setFormProcedencia] = useState('');
  const [formLugar, setFormLugar] = useState('Almacén Principal');
  const [formAlmacenId, setFormAlmacenId] = useState('');
  const [formFechaDoc, setFormFechaDoc] = useState(new Date().toISOString().slice(0, 10));
  const [formFechaIngresoDeposito, setFormFechaIngresoDeposito] = useState('');
  const [formViaTransporte, setFormViaTransporte] = useState('');
  const [formTipoDocTransporte, setFormTipoDocTransporte] = useState('');
  const [formNumeroDocTransporte, setFormNumeroDocTransporte] = useState('');
  const [formFormaEnvio, setFormFormaEnvio] = useState('');
  const [formEmpresaTransportista, setFormEmpresaTransportista] = useState('');
  const [formPlacasTransporteTexto, setFormPlacasTransporteTexto] = useState('');
  const [formDepositoFrancoRazon, setFormDepositoFrancoRazon] = useState('');
  const [formDepositoFrancoDireccion, setFormDepositoFrancoDireccion] = useState('');
  const [formValorFob, setFormValorFob] = useState('');
  const [formValorSeguro, setFormValorSeguro] = useState('');
  const [formValorFlete, setFormValorFlete] = useState('');
  const [formValorCif, setFormValorCif] = useState('');
  const [formOrigenRegistro, setFormOrigenRegistro] = useState<'manual' | 'pdf_asistido' | 'pdf_ia_asistido'>('manual');
  const [formProcesamientoPdfId, setFormProcesamientoPdfId] = useState<string | null>(null);
  const [mostrarSeccionEconomica, setMostrarSeccionEconomica] = useState(false);
  const [formParte, setFormParte] = useState(1);
  const [formTotalPartes, setFormTotalPartes] = useState(1);
  const [formEstado, setFormEstado] = useState<EstadoDocumentacion>('archivado_fisico');
  const [formMotivoPendiente, setFormMotivoPendiente] = useState('');
  const [formUbicacionFisica, setFormUbicacionFisica] = useState('');
  const [formObservaciones, setFormObservaciones] = useState('');

  const parsearPlacasTexto = (texto: string): string[] => {
    if (!texto || !texto.trim()) return [];
    const partes = texto
      .split(/[,;/\s]+/)
      .map((p) => p.trim().toUpperCase().replace(/[^A-Z0-9-]/g, ''))
      .filter((p) => p.length >= 4);
    return Array.from(new Set(partes));
  };

  // Adjunto PDF en formulario
  const [archivoPdf, setArchivoPdf] = useState<{
    nombre: string;
    base64: string;
    tamano: number;
  } | null>(null);
  const [subiendoPdf, setSubiendoPdf] = useState(false);

  // ============================================================================
  // CARGA DE DATOS
  // ============================================================================

  const cargarCatalogos = useCallback(async () => {
    const [resAlm, resCli] = await Promise.allSettled([
      ClienteApi.get<AlmacenRef[]>('/almacenes'),
      ClienteApi.get<any[]>('/inventario/maestros/propietarios'),
    ]);
    if (resAlm.status === 'fulfilled' && Array.isArray(resAlm.value)) {
      setAlmacenes(resAlm.value);
    }
    if (resCli.status === 'fulfilled' && Array.isArray(resCli.value)) {
      setClientes(resCli.value);
    }
  }, []);

  const cargarExpedientes = useCallback(async () => {
    const seq = ++fetchExpedientesSeqRef.current;
    setCargando(true);
    if (!searchParams?.get('expedienteId') && !searchParams?.get('sinExpediente')) {
      setError(null);
    }
    try {
      const params = new URLSearchParams();
      if (busquedaDebounced.trim()) params.append('busqueda', busquedaDebounced.trim());
      if (filtroTipo) params.append('tipoMovimiento', filtroTipo);
      if (filtroEstado) params.append('estado', filtroEstado);
      if (filtroEstadoLogistico) params.append('estadoLogistico', filtroEstadoLogistico);
      if (filtroAlmacen) params.append('almacenId', filtroAlmacen);
      if (filtroAnio) params.append('anio', filtroAnio);
      if (filtroFechaDesde) params.append('fechaDesde', filtroFechaDesde);
      if (filtroFechaHasta) params.append('fechaHasta', filtroFechaHasta);
      params.append('pagina', pagina.toString());
      params.append('limite', limite.toString());

      const res = await ClienteApi.get<{
        items: ExpedienteDocumental[];
        total: number;
        pagina: number;
        limite: number;
      }>(`/archivo/expedientes-documentales?${params.toString()}`);

      if (seq !== fetchExpedientesSeqRef.current) return;
      if (res) {
        setExpedientes(res.items || []);
        setTotalItems(res.total || 0);
      }
    } catch (err: any) {
      if (seq !== fetchExpedientesSeqRef.current) return;
      setError(err?.message || 'Error al consultar expedientes documentales');
    } finally {
      if (seq === fetchExpedientesSeqRef.current) {
        setCargando(false);
      }
    }
  }, [
    busquedaDebounced,
    filtroTipo,
    filtroEstado,
    filtroEstadoLogistico,
    filtroAlmacen,
    filtroAnio,
    filtroFechaDesde,
    filtroFechaHasta,
    pagina,
  ]);

  useEffect(() => {
    cargarCatalogos();
  }, [cargarCatalogos]);

  useEffect(() => {
    cargarExpedientes();
  }, [cargarExpedientes]);

  const recargarExpedienteDetalle = useCallback(async (expId: string) => {
    try {
      const act = await ClienteApi.get<ExpedienteDocumental>(`/archivo/expedientes-documentales/${expId}`);
      if (act) {
        setModalDetalle(act);
        cargarExpedientes();
      }
    } catch {
      cargarExpedientes();
    }
  }, [cargarExpedientes]);

  // Función unificada para abrir la ficha completa y documentos (ícono del ojo y navegación desde M03)
  const abrirFichaCompletaExpediente = useCallback(async (expOrId: ExpedienteDocumental | string) => {
    if (typeof expOrId !== 'string') {
      setError(null);
      setModalDetalle(expOrId);
      // Refrescar en segundo plano desde el endpoint unitario para asegurar versión, adjuntos y almacén al día
      try {
        const act = await ClienteApi.get<ExpedienteDocumental>(
          `/archivo/expedientes-documentales/${encodeURIComponent(expOrId.id)}`,
        );
        if (act && act.id) {
          setModalDetalle(act);
        }
      } catch {
        // Conservar el objeto cargado desde la tabla si la recarga falla
      }
      return;
    }
    const cleanId = expOrId.trim();
    if (!cleanId) return;
    try {
      setError(null);
      const act = await ClienteApi.get<ExpedienteDocumental>(`/archivo/expedientes-documentales/${encodeURIComponent(cleanId)}`);
      if (act && act.id) {
        setModalDetalle(act);
      } else {
        setModalDetalle(null);
        setError(`No se encontró el expediente documental solicitado (ID: ${cleanId}).`);
      }
    } catch (err: any) {
      setModalDetalle(null);
      setError(err?.message || `No se encontró el expediente documental solicitado (ID: ${cleanId}).`);
    }
  }, []);

  const cerrarFichaCompletaExpediente = useCallback(() => {
    setModalDetalle(null);
    setVolverAFichaTrasEdicion(null);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        let huboCambios = false;
        ['expedienteId', 'accion', 'movimientoId', 'ingreso'].forEach((param) => {
          if (url.searchParams.has(param)) {
            url.searchParams.delete(param);
            huboCambios = true;
          }
        });
        if (huboCambios) {
          window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
        }
      } catch {
        // Ignorar errores de history
      }
    }
  }, []);

  // Apertura automática determinista al navegar desde M03 (?expedienteId=...&accion=consultar) o recargar con F5
  useEffect(() => {
    if (!searchParams) return;
    const urlExpId = searchParams.get('expedienteId');
    const urlSinExp = searchParams.get('sinExpediente');
    const urlIngreso = searchParams.get('ingreso');

    if (urlSinExp === '1') {
      setModalDetalle(null);
      setError(
        `El ingreso ${urlIngreso || ''} no tiene un expediente documental asociado en Archivo Documental (M06).`,
      );
      return;
    }

    if (!urlExpId) {
      ultimoExpedienteUrlAbiertoRef.current = null;
      return;
    }

    if (ultimoExpedienteUrlAbiertoRef.current === urlExpId) {
      return;
    }
    ultimoExpedienteUrlAbiertoRef.current = urlExpId;
    abrirFichaCompletaExpediente(urlExpId);
  }, [searchParams, abrirFichaCompletaExpediente]);

  const handleGuardarNuevaVersionDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalSubirVersionDoc || !archivoNuevaVer) return;

    setSubiendoNuevaVer(true);
    try {
      await ClienteApi.post(`/documentos/${modalSubirVersionDoc.documentoId}/versiones`, {
        archivoBase64: archivoNuevaVer.base64,
        nombreArchivo: archivoNuevaVer.nombre,
        motivoCambio: motivoNuevaVer.trim() || undefined,
        tipoMime: 'application/pdf',
      });

      const msgVerOk = `Nueva versión de ${archivoNuevaVer.nombre} guardada exitosamente.`;
      setMensajeExito(msgVerOk);
      mostrarToastM06(msgVerOk, 'success');
      setModalSubirVersionDoc(null);
      setArchivoNuevaVer(null);
      setMotivoNuevaVer('');

      if (modalDetalle) {
        await recargarExpedienteDetalle(modalDetalle.id);
      } else {
        cargarExpedientes();
      }
    } catch (err: any) {
      console.error('Error subiendo nueva versión:', err);
      const msgVerErr = err?.message || 'Error al guardar la nueva versión';
      setError(msgVerErr);
      mostrarToastM06(msgVerErr, 'error');
    } finally {
      setSubiendoNuevaVer(false);
    }
  };

  // Limpiar mensaje de éxito después de 4s
  useEffect(() => {
    if (mensajeExito) {
      const t = setTimeout(() => setMensajeExito(null), 4000);
      return () => clearTimeout(t);
    }
  }, [mensajeExito]);

  // Manejador de selección de archivo PDF
  const handleSeleccionarPdf = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      const msg = 'Solo se admiten documentos en formato PDF (.pdf)';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      const msg = 'El archivo no debe exceder 20 MB';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setArchivoPdf({
        nombre: file.name, // "lo chapa directamente del pdf"
        base64,
        tamano: file.size,
      });
    };
    reader.readAsDataURL(file);
  };

  // Guardar documento adjunto para salida posterior
  const handleGuardarSalidaPosterior = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalSalidaPosterior || !archivoSalidaPosterior) {
      const msg = 'Debe seleccionar un archivo PDF para adjuntar a la salida.';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }
    setSubiendoSalidaPosterior(true);
    try {
      await ClienteApi.post(
        `/archivo/expedientes-documentales/${modalSalidaPosterior.expedienteId}/salidas/${modalSalidaPosterior.movimientoId}/adjuntos`,
        {
          nombreArchivo: archivoSalidaPosterior.nombre,
          archivoBase64: archivoSalidaPosterior.base64,
          tipoMime: 'application/pdf',
          numeroDocumentoSalida: numDocSalidaPosterior.trim() || modalSalidaPosterior.numeroSalida,
          observaciones: obsSalidaPosterior.trim() || undefined,
        },
      );
      const msgOk = 'Documento de salida vinculado exitosamente a la operación.';
      setMensajeExito(msgOk);
      mostrarToastM06(msgOk, 'success');
      setModalSalidaPosterior(null);
      setArchivoSalidaPosterior(null);
      setNumDocSalidaPosterior('');
      setObsSalidaPosterior('');
      if (modalDetalle) {
        await recargarExpedienteDetalle(modalDetalle.id);
      }
    } catch (err: any) {
      const msgErr = `Error al adjuntar documento de salida: ${err?.message || 'Error del servidor'}`;
      setError(msgErr);
      mostrarToastM06(msgErr, 'error');
    } finally {
      setSubiendoSalidaPosterior(false);
    }
  };

  // Guardar nuevo expediente (IMG6: creación restringida a Ingreso)
  const handleCrearExpediente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNumero.trim()) {
      const msg = 'El número de documento es obligatorio (ej. 0501/26)';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }
    if (!formClienteNombre.trim()) {
      const msg = 'El nombre del cliente o empresa es obligatorio';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }
    if (formEstado === 'pendiente' && !formMotivoPendiente.trim()) {
      const msg = 'Debe especificar obligatoriamente el motivo por el cual la documentación está pendiente';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }
    if (formParte > formTotalPartes) {
      const msg = 'El número de parte no puede ser superior al total de partes';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }

    setSubiendoPdf(true);
    setError(null);
    try {
      const listaPlacas = parsearPlacasTexto(formPlacasTransporteTexto);
      await ClienteApi.post('/archivo/expedientes-documentales', {
        tipoMovimiento: 'ingreso',
        numeroDocumento: formNumero.trim(),
        numeroIngresoOperativo: formNumeroIngresoOp.trim() || formNumero.trim(),
        numeroManifiesto: formNumeroManifiesto.trim() || undefined,
        anio: Number(formAnio),
        clienteId: formClienteId || undefined,
        clienteNombre: formClienteNombre.trim(),
        clienteRuc: formClienteRuc.trim() || undefined,
        procedencia: formProcedencia.trim() || 'Nacional / Local',
        lugar: formLugar.trim() || 'Almacén Principal',
        almacenId: formAlmacenId || undefined,
        fechaDocumento: formFechaDoc,
        fechaIngresoDeposito: formFechaIngresoDeposito ? formFechaIngresoDeposito : undefined,
        viaTransporte: formViaTransporte.trim() || undefined,
        tipoDocumentoTransporte: formTipoDocTransporte.trim() || undefined,
        numeroDocumentoTransporte: formNumeroDocTransporte.trim() || undefined,
        formaEnvio: formFormaEnvio.trim() || undefined,
        empresaTransportista: formEmpresaTransportista.trim() || undefined,
        placasTransporte: listaPlacas.length > 0 ? listaPlacas : undefined,
        depositoFrancoRazonSocial: formDepositoFrancoRazon.trim() || undefined,
        depositoFrancoDireccion: formDepositoFrancoDireccion.trim() || undefined,
        valorFobTotal: formValorFob !== '' ? Number(formValorFob) : undefined,
        valorSeguro: formValorSeguro !== '' ? Number(formValorSeguro) : undefined,
        valorFlete: formValorFlete !== '' ? Number(formValorFlete) : undefined,
        valorCifTotal: formValorCif !== '' ? Number(formValorCif) : undefined,
        origenRegistro: formOrigenRegistro,
        procesamientoPdfId: formProcesamientoPdfId || undefined,
        numeroParte: Number(formParte),
        totalPartes: Number(formTotalPartes),
        estado: formEstado,
        motivoPendiente: formEstado === 'pendiente' ? formMotivoPendiente.trim() : undefined,
        ubicacionFisica: formEstado === 'archivado_fisico' ? (formUbicacionFisica.trim() || 'Archivador General / Custodia Física') : undefined,
        observaciones: formObservaciones.trim() || undefined,
        nombreArchivoAdjunto: archivoPdf ? archivoPdf.nombre : undefined,
        archivoBase64: archivoPdf ? archivoPdf.base64 : undefined,
      });

      const msgOk = `Expediente ${formNumero} registrado exitosamente`;
      await cargarExpedientes();
      setMensajeExito(msgOk);
      mostrarToastM06(msgOk, 'success');
      setModalNuevo(false);
      resetearFormulario();
    } catch (err: any) {
      const msgErr = `Error al registrar expediente: ${err?.message || 'Error del servidor'}`;
      setError(msgErr);
      mostrarToastM06(msgErr, 'error');
    } finally {
      setSubiendoPdf(false);
    }
  };

  // Guardar edición
  const handleGuardarEdicion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalEditar) return;

    if (!formNumero.trim()) {
      const msg = 'El número de documento es obligatorio (ej. 0501/26)';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }
    if (!formClienteNombre.trim()) {
      const msg = 'El nombre del cliente o empresa es obligatorio';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }
    if (formEstado === 'pendiente' && !formMotivoPendiente.trim()) {
      const msg = 'El motivo es obligatorio cuando el estado es pendiente';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }
    if (formParte > formTotalPartes) {
      const msg = 'El número de parte no puede ser superior al total de partes';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }

    const idEditado = modalEditar.id;
    const debiaVolverAFicha = Boolean(volverAFichaTrasEdicion);
    setSubiendoPdf(true);
    try {
      const listaPlacas = parsearPlacasTexto(formPlacasTransporteTexto);
      await ClienteApi.patch(`/archivo/expedientes-documentales/${idEditado}`, {
        tipoMovimiento: formTipo,
        numeroDocumento: formNumero.trim(),
        numeroIngresoOperativo: formNumeroIngresoOp.trim() || formNumero.trim(),
        numeroManifiesto: formNumeroManifiesto.trim() || null,
        anio: Number(formAnio),
        clienteId: formClienteId ? formClienteId : null,
        clienteNombre: formClienteNombre.trim(),
        clienteRuc: formClienteRuc.trim() || null,
        procedencia: formProcedencia.trim(),
        lugar: formLugar.trim(),
        almacenId: formAlmacenId ? formAlmacenId : null,
        fechaDocumento: formFechaDoc,
        fechaIngresoDeposito: formFechaIngresoDeposito ? formFechaIngresoDeposito : null,
        viaTransporte: formViaTransporte.trim() || null,
        tipoDocumentoTransporte: formTipoDocTransporte.trim() || null,
        numeroDocumentoTransporte: formNumeroDocTransporte.trim() || null,
        formaEnvio: formFormaEnvio.trim() || null,
        empresaTransportista: formEmpresaTransportista.trim() || null,
        placasTransporte: listaPlacas,
        depositoFrancoRazonSocial: formDepositoFrancoRazon.trim() || null,
        depositoFrancoDireccion: formDepositoFrancoDireccion.trim() || null,
        valorFobTotal: formValorFob !== '' ? Number(formValorFob) : null,
        valorSeguro: formValorSeguro !== '' ? Number(formValorSeguro) : null,
        valorFlete: formValorFlete !== '' ? Number(formValorFlete) : null,
        valorCifTotal: formValorCif !== '' ? Number(formValorCif) : null,
        numeroParte: Number(formParte),
        totalPartes: Number(formTotalPartes),
        estado: formEstado,
        motivoPendiente: formEstado === 'pendiente' ? formMotivoPendiente.trim() : null,
        ubicacionFisica: formEstado === 'archivado_fisico' ? formUbicacionFisica.trim() : null,
        observaciones: formObservaciones.trim() || null,
        versionFila: modalEditar.versionFila,
      });

      // Si se seleccionó un PDF nuevo para adjuntar en la edición
      if (archivoPdf) {
        await ClienteApi.post(`/archivo/expedientes-documentales/${idEditado}/adjuntos`, {
          nombreArchivo: archivoPdf.nombre,
          archivoBase64: archivoPdf.base64,
        });
      }

      const msgOk = `Expediente ${formNumero} actualizado correctamente`;
      setMensajeExito(msgOk);
      mostrarToastM06(msgOk, 'success');
      setModalConfirmarDescartar(false);
      setModalEditar(null);
      setVolverAFichaTrasEdicion(null);
      resetearFormulario();
      await cargarExpedientes();

      // Si la edición se inició desde la ficha completa (o mediante flujo M03 -> M06),
      // devolver inmediatamente al usuario a la ficha completa actualizada del mismo expediente.
      if (debiaVolverAFicha) {
        await abrirFichaCompletaExpediente(idEditado);
      }
    } catch (err: any) {
      const msgErr = `Error al actualizar expediente: ${err?.message || 'Error del servidor'}`;
      setError(msgErr);
      mostrarToastM06(msgErr, 'error');
    } finally {
      setSubiendoPdf(false);
    }
  };

  // Eliminar lógicamente (soft-delete)
  const handleConfirmarEliminar = async () => {
    if (!modalEliminar) return;
    if ((modalEliminar.cantidadCuadrantesAsignados ?? 0) > 0) {
      const msg =
        'No se puede eliminar el expediente porque tiene mercancía física activa en el depósito (M03). Registre la salida de la mercancía antes de eliminar.';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }
    if (!motivoEliminacion.trim()) {
      const msg = 'Debe ingresar obligatoriamente un motivo para la eliminación';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }

    try {
      await ClienteApi.delete(`/archivo/expedientes-documentales/${modalEliminar.id}`, {
        motivoEliminacion: motivoEliminacion.trim(),
      });
      const msgOk = `Expediente ${modalEliminar.numero} eliminado lógicamente`;
      setMensajeExito(msgOk);
      mostrarToastM06(msgOk, 'success');
      setModalEliminar(null);
      setMotivoEliminacion('');
      cargarExpedientes();
    } catch (err: any) {
      const msgErr = `Error al eliminar: ${err?.message || 'Error del servidor'}`;
      setError(msgErr);
      mostrarToastM06(msgErr, 'error');
    }
  };

  const abrirEdicion = (exp: ExpedienteDocumental, desdeFicha = false) => {
    if (!tienePermisoEdicionM06) {
      const msg = 'No cuenta con permisos para editar expedientes en Archivo Documental (M06).';
      setError(msg);
      mostrarToastM06(msg, 'error');
      return;
    }
    setVolverAFichaTrasEdicion(desdeFicha ? exp : null);
    if (desdeFicha) {
      setModalDetalle(null);
    }
    setModalConfirmarDescartar(false);
    setModalEditar(exp);
    setFormTipo(exp.tipoMovimiento);
    setFormNumero(exp.numeroDocumento);
    setFormNumeroIngresoOp(exp.numeroIngresoOperativo || exp.numeroDocumento || '');
    setFormNumeroManifiesto(exp.numeroManifiesto || '');
    setFormAnio(exp.anio);
    setFormClienteId(exp.clienteId || '');
    setFormClienteNombre(exp.clienteNombre);
    setFormClienteRuc(exp.clienteRuc || '');
    setFormProcedencia(exp.procedencia);
    setFormLugar(exp.lugar);
    setFormAlmacenId(exp.almacenId || exp.almacenIdUbicado || '');
    setFormFechaDoc(exp.fechaDocumento ? exp.fechaDocumento.slice(0, 10) : '');
    setFormFechaIngresoDeposito(exp.fechaIngresoDeposito ? exp.fechaIngresoDeposito.slice(0, 10) : '');
    setFormViaTransporte(exp.viaTransporte || '');
    setFormTipoDocTransporte(exp.tipoDocumentoTransporte || '');
    setFormNumeroDocTransporte(exp.numeroDocumentoTransporte || '');
    setFormFormaEnvio(exp.formaEnvio || '');
    setFormEmpresaTransportista(exp.empresaTransportista || '');
    setFormPlacasTransporteTexto(Array.isArray(exp.placasTransporte) ? exp.placasTransporte.join(', ') : '');
    setFormDepositoFrancoRazon(exp.depositoFrancoRazonSocial || '');
    setFormDepositoFrancoDireccion(exp.depositoFrancoDireccion || '');
    setFormValorFob(exp.valorFobTotal !== null && exp.valorFobTotal !== undefined ? String(exp.valorFobTotal) : '');
    setFormValorSeguro(exp.valorSeguro !== null && exp.valorSeguro !== undefined ? String(exp.valorSeguro) : '');
    setFormValorFlete(exp.valorFlete !== null && exp.valorFlete !== undefined ? String(exp.valorFlete) : '');
    setFormValorCif(exp.valorCifTotal !== null && exp.valorCifTotal !== undefined ? String(exp.valorCifTotal) : '');
    setFormOrigenRegistro((exp.origenRegistro as any) || 'manual');
    setFormProcesamientoPdfId(exp.procesamientoPdfId || null);
    setFormParte(exp.numeroParte);
    setFormTotalPartes(exp.totalPartes);
    setFormEstado(exp.estado);
    setFormMotivoPendiente(exp.motivoPendiente || '');
    setFormUbicacionFisica(exp.ubicacionFisica || '');
    setFormObservaciones(exp.observaciones || '');
    setArchivoPdf(null);
  };

  const resetearFormulario = () => {
    setFormTipo('ingreso');
    setFormNumero('');
    setFormNumeroIngresoOp('');
    setFormNumeroManifiesto('');
    setFormAnio(new Date().getFullYear());
    setFormClienteId('');
    setFormClienteNombre('');
    setFormClienteRuc('');
    setFormProcedencia('');
    setFormLugar('Almacén Principal');
    setFormAlmacenId('');
    setFormFechaDoc(new Date().toISOString().slice(0, 10));
    setFormFechaIngresoDeposito('');
    setFormViaTransporte('');
    setFormTipoDocTransporte('');
    setFormNumeroDocTransporte('');
    setFormFormaEnvio('');
    setFormEmpresaTransportista('');
    setFormPlacasTransporteTexto('');
    setFormDepositoFrancoRazon('');
    setFormDepositoFrancoDireccion('');
    setFormValorFob('');
    setFormValorSeguro('');
    setFormValorFlete('');
    setFormValorCif('');
    setFormOrigenRegistro('manual');
    setFormProcesamientoPdfId(null);
    setMostrarSeccionEconomica(false);
    setFormParte(1);
    setFormTotalPartes(1);
    setFormEstado('archivado_fisico');
    setFormMotivoPendiente('');
    setFormUbicacionFisica('');
    setFormObservaciones('');
    setArchivoPdf(null);
  };

  const hayCambiosSinGuardar = useMemo(() => {
    if (modalEditar) {
      const almacenOriginal = modalEditar.almacenId || modalEditar.almacenIdUbicado || '';
      const fechaOriginal = modalEditar.fechaDocumento ? modalEditar.fechaDocumento.slice(0, 10) : '';
      const motivoOriginal =
        modalEditar.estado === 'pendiente' ? (modalEditar.motivoPendiente || '').trim() : '';
      const ubicacionOriginal =
        modalEditar.estado === 'archivado_fisico' ? (modalEditar.ubicacionFisica || '').trim() : '';
      const motivoActual = formEstado === 'pendiente' ? formMotivoPendiente.trim() : '';
      const ubicacionActual = formEstado === 'archivado_fisico' ? formUbicacionFisica.trim() : '';
      return (
        formTipo !== modalEditar.tipoMovimiento ||
        formNumero.trim() !== (modalEditar.numeroDocumento || '').trim() ||
        Number(formAnio) !== Number(modalEditar.anio) ||
        (formClienteId || '') !== (modalEditar.clienteId || '') ||
        formClienteNombre.trim() !== (modalEditar.clienteNombre || '').trim() ||
        formProcedencia.trim() !== (modalEditar.procedencia || '').trim() ||
        formLugar.trim() !== (modalEditar.lugar || '').trim() ||
        (formAlmacenId || '') !== almacenOriginal ||
        formFechaDoc !== fechaOriginal ||
        Number(formParte) !== Number(modalEditar.numeroParte) ||
        Number(formTotalPartes) !== Number(modalEditar.totalPartes) ||
        formEstado !== modalEditar.estado ||
        motivoActual !== motivoOriginal ||
        ubicacionActual !== ubicacionOriginal ||
        formObservaciones.trim() !== (modalEditar.observaciones || '').trim() ||
        archivoPdf !== null
      );
    }
    if (modalNuevo) {
      return (
        formNumero.trim() !== '' ||
        formClienteNombre.trim() !== '' ||
        formProcedencia.trim() !== '' ||
        formUbicacionFisica.trim() !== '' ||
        formObservaciones.trim() !== '' ||
        archivoPdf !== null
      );
    }
    return false;
  }, [
    modalEditar,
    modalNuevo,
    formTipo,
    formNumero,
    formAnio,
    formClienteId,
    formClienteNombre,
    formProcedencia,
    formLugar,
    formAlmacenId,
    formFechaDoc,
    formParte,
    formTotalPartes,
    formEstado,
    formMotivoPendiente,
    formUbicacionFisica,
    formObservaciones,
    archivoPdf,
  ]);

  const ejecutarCierreFormularioSinGuardar = useCallback(() => {
    const fichaPrevia = volverAFichaTrasEdicion;
    setModalConfirmarDescartar(false);
    setModalNuevo(false);
    setModalEditar(null);
    setVolverAFichaTrasEdicion(null);
    resetearFormulario();
    if (fichaPrevia) {
      setModalDetalle(fichaPrevia);
    }
  }, [volverAFichaTrasEdicion]);

  const intentarCerrarFormularioEdicion = useCallback(() => {
    if (hayCambiosSinGuardar) {
      setModalConfirmarDescartar(true);
      return;
    }
    ejecutarCierreFormularioSinGuardar();
  }, [hayCambiosSinGuardar, ejecutarCierreFormularioSinGuardar]);

  // Exportar CSV
  const handleExportarCsv = () => {
    const params = new URLSearchParams();
    if (busqueda.trim()) params.append('busqueda', busqueda.trim());
    if (filtroTipo) params.append('tipoMovimiento', filtroTipo);
    if (filtroEstado) params.append('estado', filtroEstado);
    if (filtroEstadoLogistico) params.append('estadoLogistico', filtroEstadoLogistico);
    if (filtroAlmacen) params.append('almacenId', filtroAlmacen);
    if (filtroAnio) params.append('anio', filtroAnio);
    if (filtroFechaDesde) params.append('fechaDesde', filtroFechaDesde);
    if (filtroFechaHasta) params.append('fechaHasta', filtroFechaHasta);

    window.open(`/api/v1/archivo/expedientes-documentales/exportar?${params.toString()}`, '_blank');
  };

  // Redirección directa al mapa del depósito con protección histórica post-Salida Completa (IMG7 / COR-12)
  const redirigirADeposito = (exp: ExpedienteDocumental) => {
    const params = new URLSearchParams();
    const almacenDestino = exp.almacenIdUbicado || exp.almacenId;
    const esSalidaCompleta = exp.estadoLogistico === 'salida_completa';

    let mensajePendiente = '';
    if (estaUbicadoEnDeposito(exp)) {
      if (almacenDestino) params.append('almacenId', almacenDestino);
      if (exp.pisoNumeroUbicado !== undefined && exp.pisoNumeroUbicado !== null) {
        params.append('piso', exp.pisoNumeroUbicado.toString());
      }
      params.append('ingreso', exp.numeroDocumento);
      if (exp.clienteNombre) params.append('cliente', exp.clienteNombre);
      if (exp.movimientoOperativoId) params.append('movimientoId', exp.movimientoOperativoId);
      if (exp.id) params.append('expedienteId', exp.id);
      mensajePendiente = `Mostrando ubicación del ingreso ${exp.numeroDocumento} en el plano operativo.`;
    } else if (esSalidaCompleta) {
      // IMG7: Salida Completa abre modo histórico en solo lectura (prohibido reasignar/reubicar/dar nueva salida)
      params.append('modo', 'historico');
      if (almacenDestino) params.append('almacenId', almacenDestino);
      if (exp.pisoNumeroUbicado !== undefined && exp.pisoNumeroUbicado !== null) {
        params.append('piso', exp.pisoNumeroUbicado.toString());
      }
      params.append('ingreso', exp.numeroDocumento);
      if (exp.clienteNombre) params.append('cliente', exp.clienteNombre);
      if (exp.movimientoOperativoId) params.append('movimientoId', exp.movimientoOperativoId);
      if (exp.id) params.append('expedienteId', exp.id);
      mensajePendiente = `Consulta histórica de ${exp.numeroDocumento}: mercancía ya retirada completamente (solo lectura).`;
    } else {
      // COR-12: Sin ubicación física vigente -> abrir M03 en modo asignar
      params.append('modo', 'asignar');
      if (almacenDestino) params.append('almacenId', almacenDestino);
      if (exp.id) params.append('expedienteId', exp.id);
      params.append('ingreso', exp.numeroDocumento);
      if (exp.clienteNombre) params.append('cliente', exp.clienteNombre);
      if (exp.procedencia) params.append('producto', exp.procedencia);
      if (exp.pisoNumeroUbicado !== undefined && exp.pisoNumeroUbicado !== null) {
        params.append('piso', exp.pisoNumeroUbicado.toString());
      }
      mensajePendiente = `Selecciona las celdas de estiba para asignar ${exp.numeroDocumento} en el depósito.`;
    }

    if (typeof window !== 'undefined' && mensajePendiente) {
      try {
        window.sessionStorage.setItem(
          'sgo_pending_toast',
          JSON.stringify({
            ruta: '/inventario-deposito',
            tipo: 'info',
            mensaje: mensajePendiente,
          }),
        );
      } catch {
        // Ignorar errores de sessionStorage
      }
    }

    router.push(`/inventario-deposito?${params.toString()}`);
  };

  const totalPaginas = Math.ceil(totalItems / limite) || 1;

  return (
    <div className="space-y-6 pb-12">
      {/* ==================================================================== */}
      {/* CABECERA PRINCIPAL V07 (SIN TARJETAS KPI POR DECISIÓN IRREVERSIBLE) */}
      {/* ==================================================================== */}
      <CabeceraPagina
        codigoModulo="M06"
        titulo="Control Documental de Ingresos y Salidas"
        subtitulo="Módulo centralizado para registro, custodia física, versionado digital y trazabilidad de expedientes."
        icono={FolderOpen}
        acciones={
          <>
            <button
              type="button"
              onClick={handleExportarCsv}
              className="ds-btn-secondary"
              title="Exportar todos los resultados filtrados a CSV con UTF-8"
            >
              <Download className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <span>Exportar CSV</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetearFormulario();
                setModalNuevo(true);
              }}
              className="ds-btn-primary"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Nuevo Expediente</span>
            </button>
          </>
        }
      />

      {/* AVISOS DE ÉXITO O ERROR */}
      {mensajeExito && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-sm flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{mensajeExito}</span>
          </div>
          <button
            type="button"
            aria-label="Cerrar aviso de éxito"
            title="Cerrar aviso"
            onClick={() => setMensajeExito(null)}
            className="rounded-lg p-1 hover:bg-emerald-500/15"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {error && (
        <div
          id="alertaErrorM06"
          className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 text-sm flex items-center justify-between"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            aria-label="Cerrar mensaje de error"
            title="Cerrar error"
            onClick={() => setError(null)}
            className="rounded-lg p-1 hover:bg-rose-500/15"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}


      {/* ==================================================================== */}
      {/* BARRA DE BÚSQUEDA Y FILTROS COMBINABLES */}
      {/* ==================================================================== */}
      <div className="p-4 rounded-xl border border-border bg-card shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Búsqueda libre */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por N° documento, cliente u observaciones..."
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                setPagina(1);
              }}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-foreground"
            />
          </div>

          {/* Estado Logístico / Mercancía */}
          <div>
            <select
              id="filtroEstadoLogistico"
              data-testid="filtro-estado-logistico"
              value={filtroEstadoLogistico}
              onChange={(e) => {
                setFiltroEstadoLogistico(e.target.value);
                setPagina(1);
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-foreground font-medium"
              title="Filtro de estado de mercancía"
            >
              <option value="activos">Mercancía: Activos (sin salida completa)</option>
              <option value="en_deposito">Mercancía: En depósito (sin salidas)</option>
              <option value="salida_parcial">Mercancía: Salidas parciales</option>
              <option value="salida_completa">Mercancía: Salidas completas</option>
              <option value="sin_ubicacion">Mercancía: Sin ubicación</option>
              <option value="todos">Mercancía: Todos los registros</option>
            </select>
          </div>

          {/* Estado de documentación */}
          <div>
            <select
              value={filtroEstado}
              onChange={(e) => {
                setFiltroEstado(e.target.value);
                setPagina(1);
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-foreground"
            >
              <option value="">Estado Documental (Todos)</option>
              <option value="archivado_fisico">Archivado en Físico</option>
              <option value="pendiente">Pendiente</option>
              <option value="traspaso">Traspaso</option>
            </select>
          </div>

          {/* Almacén */}
          <div>
            <select
              value={filtroAlmacen}
              onChange={(e) => {
                setFiltroAlmacen(e.target.value);
                setPagina(1);
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-foreground"
            >
              <option value="">Almacén (Todos)</option>
              {almacenes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.codigo} - {a.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Fila secundaria de filtros (fechas, tipo y año) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/60 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground font-medium">Movimiento:</span>
              <select
                id="filtroTipo"
                data-testid="filtro-tipo"
                value={filtroTipo}
                onChange={(e) => {
                  setFiltroTipo(e.target.value);
                  setPagina(1);
                }}
                className="px-2 py-1 text-xs rounded border border-border bg-background text-foreground"
              >
                <option value="">Todos</option>
                <option value="ingreso">Solo Ingresos</option>
                <option value="salida">Solo Salidas</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground font-medium">Año:</span>
              <input
                id="filtroAnio"
                data-testid="filtro-anio"
  
                type="number"
                value={filtroAnio}
                onChange={(e) => {
                  setFiltroAnio(e.target.value);
                  setPagina(1);
                }}
                className="w-20 px-2 py-1 text-xs rounded border border-border bg-background text-foreground"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground font-medium">Desde:</span>
              <input
                type="date"
                value={filtroFechaDesde}
                onChange={(e) => {
                  setFiltroFechaDesde(e.target.value);
                  setPagina(1);
                }}
                className="px-2 py-1 text-xs rounded border border-border bg-background text-foreground"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground font-medium">Hasta:</span>
              <input
                type="date"
                value={filtroFechaHasta}
                onChange={(e) => {
                  setFiltroFechaHasta(e.target.value);
                  setPagina(1);
                }}
                className="px-2 py-1 text-xs rounded border border-border bg-background text-foreground"
              />
            </div>
          </div>

          {(busqueda || filtroTipo || filtroEstado || (filtroEstadoLogistico && filtroEstadoLogistico !== 'activos') || filtroAlmacen || filtroFechaDesde || filtroFechaHasta) && (
            <button
              id="btnLimpiarFiltros"
              data-testid="btn-limpiar-filtros"
              onClick={() => {
                setBusqueda('');
                setFiltroTipo('');
                setFiltroEstado('');
                setFiltroEstadoLogistico('activos');
                setFiltroAlmacen('');
                setFiltroFechaDesde('');
                setFiltroFechaHasta('');
                setPagina(1);
              }}
              className="text-blue-600 hover:text-blue-700 dark:text-blue-400 font-medium hover:underline flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Limpiar filtros</span>
            </button>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* TABLA PRINCIPAL DE EXPEDIENTES */}
      {/* ==================================================================== */}
      <div className="border border-border rounded-xl bg-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs ds-tabular">
            <thead className="bg-muted/60 border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
              <tr>
                <th className="py-2.5 px-1.5 text-center w-11" title="Flujo de mercancía">Flujo</th>
                <th className="py-2.5 px-2 whitespace-nowrap">N° Documento</th>
                <th className="py-2.5 px-2">Cliente / Empresa</th>
                <th className="py-2.5 px-2 hidden md:table-cell">Procedencia / Lugar</th>
                <th className="py-2.5 px-2 whitespace-nowrap">Fecha</th>
                <th className="py-2.5 px-2 whitespace-nowrap">Estado Doc.</th>
                <th className="py-2.5 px-2 hidden xl:table-cell">Ubicación / Motivo</th>
                <th className="py-2.5 px-1.5 text-center whitespace-nowrap">PDF</th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">Acciones</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-border transition-opacity duration-150 ${cargando && expedientes.length > 0 ? 'opacity-65 pointer-events-none' : ''}`}>
              {cargando && expedientes.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-muted-foreground">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
                    <span>Cargando expedientes documentales...</span>
                  </td>
                </tr>
              ) : expedientes.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-muted-foreground">
                    <FolderOpen className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="font-semibold text-foreground text-base">No se encontraron expedientes</p>
                    <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                      No hay registros que coincidan con los filtros aplicados o aún no se han registrado expedientes.
                    </p>
                    <button
                      onClick={() => {
                        resetearFormulario();
                        setModalNuevo(true);
                      }}
                      className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Registrar primer expediente</span>
                    </button>
                  </td>
                </tr>
              ) : (
                expedientes.map((exp) => (
                  <tr key={exp.id} className="hover:bg-muted/30 transition-colors">
                    {/* Flujo / Iconografía Dinámica */}
                    <td className="py-2.5 px-1.5 text-center whitespace-nowrap">
                      {exp.estadoLogistico === 'salida_completa' ? (
                        <div
                          className="inline-flex items-center justify-center p-1.5 rounded-md bg-red-500/10 dark:bg-red-950/30 border border-red-500/20 text-[#dc2626]"
                          title="Salida completa"
                          aria-label="Salida completa"
                          role="img"
                          data-testid="icono-salida-completa"
                        >
                          <ArrowUp className="w-4 h-4 text-[#dc2626]" strokeWidth={2.5} />
                        </div>
                      ) : exp.estadoLogistico === 'salida_parcial' ? (
                        <div
                          className="inline-flex items-center justify-center gap-1 p-1 rounded-md bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/20"
                          title="Ingreso de mercancía / Salida parcial"
                          aria-label="Ingreso de mercancía con salida parcial"
                          role="img"
                          data-testid="icono-salida-parcial"
                        >
                          <span title="Ingreso de mercancía" aria-label="Ingreso de mercancía">
                            <ArrowDown className="w-3.5 h-3.5 text-[#16a34a]" strokeWidth={2.5} />
                          </span>
                          <span title="Salida parcial" aria-label="Salida parcial">
                            <ArrowUp className="w-3.5 h-3.5 text-[#f59e0b]" strokeWidth={2.5} />
                          </span>
                        </div>
                      ) : (
                        <div
                          className="inline-flex items-center justify-center p-1.5 rounded-md bg-emerald-500/10 dark:bg-emerald-950/30 border border-emerald-500/20 text-[#16a34a]"
                          title="Ingreso de mercancía"
                          aria-label="Ingreso de mercancía"
                          role="img"
                          data-testid="icono-ingreso"
                        >
                          <ArrowDown className="w-4 h-4 text-[#16a34a]" strokeWidth={2.5} />
                        </div>
                      )}
                    </td>

                    {/* N° Documento */}
                    <td className="py-2.5 px-2 font-mono font-medium text-foreground whitespace-nowrap">
                      <span>{exp.numeroDocumento}</span>
                      <span className="text-[11px] text-muted-foreground block font-sans">
                        Año {exp.anio}
                      </span>
                    </td>

                    {/* Cliente */}
                    <td className="py-2.5 px-2 max-w-[165px]">
                      <span className="font-medium text-foreground block truncate" title={exp.clienteNombre}>
                        {exp.clienteNombre}
                      </span>
                      {exp.almacenNombre ? (
                        <button
                          type="button"
                          onClick={() => redirigirADeposito(exp)}
                          className="text-[11px] text-petroleo-700 dark:text-petroleo-600 hover:underline flex items-center gap-1 mt-0.5 font-medium max-w-full"
                          title="Ver en el plano de depósito"
                        >
                          <Building className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{exp.almacenNombre}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => redirigirADeposito(exp)}
                          className="text-[10px] text-muted-foreground hover:text-petroleo-700 dark:hover:text-petroleo-600 flex items-center gap-1 mt-0.5 transition-colors"
                          title="Asignar cuadrante en el plano de depósito"
                        >
                          <MapPin className="w-2.5 h-2.5 shrink-0 text-slate-400" aria-hidden="true" />
                          <span>Asignar en Depósito</span>
                        </button>
                      )}
                    </td>

                    {/* Procedencia / Lugar */}
                    <td className="py-2.5 px-2 hidden md:table-cell max-w-[140px]">
                      <span className="text-xs text-foreground block truncate" title={exp.procedencia}>{exp.procedencia}</span>
                      <span className="text-[11px] text-muted-foreground block truncate" title={exp.lugar}>{exp.lugar}</span>
                    </td>

                    {/* Fecha */}
                    <td className="py-2.5 px-2 text-xs text-muted-foreground whitespace-nowrap">
                      <span>{exp.fechaDocumento ? exp.fechaDocumento.slice(0, 10) : '-'}</span>
                      {exp.totalPartes > 1 && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold bg-muted text-foreground border border-border inline-block">
                          {exp.parteFormateada || `${String(exp.numeroParte).padStart(2, '0')}/${String(exp.totalPartes).padStart(2, '0')}`}
                        </span>
                      )}
                    </td>

                    {/* Estado Documental y Logístico */}
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        {exp.estado === 'archivado_fisico' && (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>Archivado en Físico</span>
                          </span>
                        )}
                        {exp.estado === 'pendiente' && (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            <span>Pendiente</span>
                          </span>
                        )}
                        {exp.estado === 'traspaso' && (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                            <span>Traspaso</span>
                          </span>
                        )}

                        {/* Badge Estado Logístico */}
                        <span
                          data-testid={`estado-logistico-${exp.id}`}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-semibold ${
                            exp.estadoLogistico === 'salida_completa'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300'
                              : exp.estadoLogistico === 'salida_parcial'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300'
                              : exp.estadoLogistico === 'en_deposito'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-300'
                          }`}
                        >
                          <span>📦</span>
                          <span>
                            {exp.estadoLogistico === 'salida_completa'
                              ? 'Salida Completa'
                              : exp.estadoLogistico === 'salida_parcial'
                              ? 'Salida Parcial'
                              : exp.estadoLogistico === 'en_deposito'
                              ? 'En Depósito'
                              : 'Sin Ubicación'}
                          </span>
                        </span>
                      </div>
                    </td>

                    {/* Ubicación / Motivo */}
                    <td className="py-2.5 px-2 hidden xl:table-cell max-w-[135px]">
                      {exp.estado === 'archivado_fisico' && exp.ubicacionFisica && (
                        <span className="text-xs text-foreground flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span className="truncate">{exp.ubicacionFisica}</span>
                        </span>
                      )}
                      {exp.estado === 'pendiente' && exp.motivoPendiente && (
                        <span className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1 truncate">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span className="truncate">{exp.motivoPendiente}</span>
                        </span>
                      )}
                      {exp.estado === 'traspaso' && (
                        <span className="text-xs text-muted-foreground italic">
                          Sin archivo físico requerido
                        </span>
                      )}
                    </td>

                    {/* PDF Adjunto */}
                    <td className="py-2.5 px-1.5 text-center whitespace-nowrap">
                      {exp.adjuntos && exp.adjuntos.length > 0 ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-blue-500/10 text-blue-600 border border-blue-500/20 cursor-pointer hover:bg-blue-500/20"
                          onClick={() => {
                            if (exp.adjuntos && exp.adjuntos.length === 1) {
                              setPdfVisorActivo({
                                documentoId: exp.adjuntos[0].documentoId,
                                nombreArchivo: exp.adjuntos[0].nombreArchivo,
                                versionArchivo: exp.adjuntos[0].versionArchivo,
                                tamanoBytes: exp.adjuntos[0].tamanoBytes,
                                versiones: exp.adjuntos[0].versiones,
                                onNuevaVersionSubida: cargarExpedientes,
                              });
                            } else {
                              setModalDetalle(exp);
                            }
                          }}
                          title={exp.adjuntos.length === 1 ? `Abrir visor de PDF (v${exp.adjuntos[0].versionArchivo})` : `Contiene ${exp.adjuntos.length} PDF(s) adjuntos`}
                        >
                          <FileText className="w-3 h-3 text-red-500" />
                          <span>PDF {exp.adjuntos.length === 1 ? `v${exp.adjuntos[0].versionArchivo}` : `(${exp.adjuntos.length})`}</span>
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>

                    {/* Acciones */}
                    <td className="py-2.5 px-2 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        {/* Redirección al mapa de depósito con detección de zona/histórico (IMG7 / COR-12) */}
                        {estaUbicadoEnDeposito(exp) ? (
                          <button
                            type="button"
                            onClick={() => redirigirADeposito(exp)}
                            className="p-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 transition-colors shadow-xs"
                            title={`Ver ubicación en el plano de depósito (${exp.cantidadCuadrantesAsignados || 1} cuadrante(s) asignado(s))`}
                          >
                            <MapPin className="w-4 h-4 text-blue-600" />
                          </button>
                        ) : exp.estadoLogistico === 'salida_completa' ? (
                          <button
                            type="button"
                            onClick={() => redirigirADeposito(exp)}
                            className="p-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 transition-colors cursor-pointer"
                            title="Salida completa: consultar historial y última ubicación en el plano de depósito (solo lectura)"
                          >
                            <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => redirigirADeposito(exp)}
                            className="p-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 transition-colors cursor-pointer"
                            title="Sin ubicación física en depósito. Haga clic para asignar cuadrantes en M03."
                          >
                            <MapPin className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                          </button>
                        )}

                        {/* Detalle */}
                        <button
                          id={`btnVerFicha-${exp.id}`}
                          onClick={() => abrirFichaCompletaExpediente(exp)}
                          className="p-1.5 rounded-lg border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                          title="Consultar ficha completa y documentos"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Editar */}
                        {tienePermisoEdicionM06 && (
                          <button
                            id={`btnEditarTabla-${exp.id}`}
                            onClick={() => abrirEdicion(exp, false)}
                            className="p-1.5 rounded-lg border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                            title="Editar expediente"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        )}

                        {/* Eliminar lógicamente */}
                        {tienePermisoEdicionM06 && (
                          <button
                            onClick={() =>
                              setModalEliminar({
                                id: exp.id,
                                numero: exp.numeroDocumento,
                                cantidadCuadrantesAsignados: exp.cantidadCuadrantesAsignados,
                              })
                            }
                            className="p-1.5 rounded-lg border border-border hover:bg-amber-500/10 text-muted-foreground hover:text-amber-600 transition-colors"
                            title="Archivar expediente / Dar de baja"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        <div className="p-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <div>
            Mostrando {expedientes.length} de {totalItems} expedientes totales
          </div>
          <div className="flex items-center gap-2 ds-tabular">
            <button
              type="button"
              aria-label="Página anterior"
              title="Página anterior"
              onClick={() => setPagina((p) => Math.max(1, p - 1))}
              disabled={pagina <= 1}
              className="p-1.5 rounded-lg border border-border bg-card hover:bg-muted disabled:opacity-50 disabled:pointer-events-none"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="font-medium text-foreground">
              Página {pagina} de {totalPaginas}
            </span>
            <button
              type="button"
              aria-label="Página siguiente"
              title="Página siguiente"
              onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
              disabled={pagina >= totalPaginas}
              className="p-1.5 rounded-lg border border-border bg-card hover:bg-muted disabled:opacity-50 disabled:pointer-events-none"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* MODAL: NUEVO / EDITAR EXPEDIENTE DOCUMENTAL */}
      {/* ==================================================================== */}
      {montado && (modalNuevo || modalEditar) && createPortal(
        <div
          id="modalFormularioExpediente"
          data-testid="modal-formulario-expediente"
          className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[94vh] sm:max-h-[90vh] overflow-hidden animate-in zoom-in-95">
            {/* Cabecera modal fija */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-600 text-white rounded-lg shadow-sm">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="modalFormularioTitulo" className="font-bold text-slate-900 dark:text-white text-lg">
                    {modalNuevo ? 'Registrar Nuevo Expediente' : `Editar Expediente ${formNumero}`}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Control documental y asignación de archivo físico / digital
                  </p>
                </div>
              </div>
              <button
                id="btnCerrarFormularioExpedienteX"
                type="button"
                onClick={intentarCerrarFormularioEdicion}
                className="p-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                title="Cerrar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Formulario */}
            <form onSubmit={modalNuevo ? handleCrearExpediente : handleGuardarEdicion} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {modalNuevo && formTipo === 'ingreso' && (
                <BloqueExtraccionPdfM06
                  valoresActuales={{
                    numeroDocumento: formNumero,
                    numeroIngresoOperativo: formNumeroIngresoOp,
                    numeroManifiesto: formNumeroManifiesto,
                    anio: formAnio,
                    fechaDocumento: formFechaDoc,
                    fechaIngresoDeposito: formFechaIngresoDeposito,
                    clienteNombre: formClienteNombre,
                    clienteRuc: formClienteRuc,
                    procedencia: formProcedencia,
                    lugar: formLugar,
                    viaTransporte: formViaTransporte,
                    tipoDocumentoTransporte: formTipoDocTransporte,
                    numeroDocumentoTransporte: formNumeroDocTransporte,
                    formaEnvio: formFormaEnvio,
                    empresaTransportista: formEmpresaTransportista,
                    placasTransporte: parsearPlacasTexto(formPlacasTransporteTexto),
                    depositoFrancoRazonSocial: formDepositoFrancoRazon,
                    depositoFrancoDireccion: formDepositoFrancoDireccion,
                    valorFobTotal: formValorFob,
                    valorSeguro: formValorSeguro,
                    valorFlete: formValorFlete,
                    valorCifTotal: formValorCif,
                  }}
                  onAplicarDatosExtraidos={(datos, meta) => {
                    if (datos.numeroDocumento !== undefined) setFormNumero(datos.numeroDocumento);
                    if (datos.numeroIngresoOperativo !== undefined) setFormNumeroIngresoOp(datos.numeroIngresoOperativo);
                    if (datos.numeroManifiesto !== undefined) setFormNumeroManifiesto(datos.numeroManifiesto);
                    if (datos.anio !== undefined) setFormAnio(datos.anio);
                    if (datos.fechaDocumento !== undefined) setFormFechaDoc(datos.fechaDocumento);
                    if (datos.fechaIngresoDeposito !== undefined) setFormFechaIngresoDeposito(datos.fechaIngresoDeposito);
                    if (datos.clienteNombre !== undefined) setFormClienteNombre(datos.clienteNombre);
                    if (datos.clienteRuc !== undefined) setFormClienteRuc(datos.clienteRuc);
                    if (datos.procedencia !== undefined) setFormProcedencia(datos.procedencia);
                    if (datos.lugar !== undefined) setFormLugar(datos.lugar);
                    if (datos.viaTransporte !== undefined) setFormViaTransporte(datos.viaTransporte);
                    if (datos.tipoDocumentoTransporte !== undefined) setFormTipoDocTransporte(datos.tipoDocumentoTransporte);
                    if (datos.numeroDocumentoTransporte !== undefined) setFormNumeroDocTransporte(datos.numeroDocumentoTransporte);
                    if (datos.formaEnvio !== undefined) setFormFormaEnvio(datos.formaEnvio);
                    if (datos.empresaTransportista !== undefined) setFormEmpresaTransportista(datos.empresaTransportista);
                    if (Array.isArray(datos.placasTransporte)) {
                      setFormPlacasTransporteTexto(datos.placasTransporte.join(', '));
                    }
                    if (datos.depositoFrancoRazonSocial !== undefined) setFormDepositoFrancoRazon(datos.depositoFrancoRazonSocial);
                    if (datos.depositoFrancoDireccion !== undefined) setFormDepositoFrancoDireccion(datos.depositoFrancoDireccion);
                    if (datos.valorFobTotal !== undefined) setFormValorFob(datos.valorFobTotal);
                    if (datos.valorSeguro !== undefined) setFormValorSeguro(datos.valorSeguro);
                    if (datos.valorFlete !== undefined) setFormValorFlete(datos.valorFlete);
                    if (datos.valorCifTotal !== undefined) setFormValorCif(datos.valorCifTotal);
                    setFormOrigenRegistro(meta.origenRegistro);
                    setFormProcesamientoPdfId(meta.procesamientoPdfId);
                    setArchivoPdf(meta.archivoPdf);
                    if (datos.valorFobTotal || datos.valorCifTotal || datos.depositoFrancoRazonSocial) {
                      setMostrarSeccionEconomica(true);
                    }
                  }}
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Tipo de movimiento (IMG6: alta documental restringida a Ingreso) */}
                <div>
                  <label htmlFor="formTipoMovimiento" className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Tipo de Movimiento *
                  </label>
                  <select
                    id="formTipoMovimiento"
                    value={!modalEditar ? 'ingreso' : formTipo}
                    disabled={!modalEditar || modalEditar.tipoMovimiento === 'ingreso' || modalEditar.tipoMovimiento === 'salida'}
                    onChange={(e) => {
                      const val = e.target.value as TipoMovimiento;
                      if (val === 'ingreso') setFormTipo(val);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-slate-900 dark:text-slate-100 font-medium shadow-2xs disabled:opacity-85 disabled:cursor-not-allowed"
                    required
                  >
                    <option value="ingreso">Ingreso de Mercancía</option>
                    {modalEditar?.tipoMovimiento === 'salida' && (
                      <option value="salida">Salida de Mercancía (Histórico)</option>
                    )}
                  </select>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Las salidas se generan exclusivamente desde Depósito (M03).
                  </p>
                </div>

                {/* Número de documento */}
                <div>
                  <label htmlFor="formNumeroDoc" className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    N° Declaración / Documento *
                  </label>
                  <input
                    id="formNumeroDoc"
                    type="text"
                    placeholder="000748/25-26"
                    value={formNumero}
                    onChange={(e) => setFormNumero(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-slate-900 dark:text-slate-100 font-mono shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    required
                  />
                </div>

                {/* Año */}
                <div>
                  <label htmlFor="formAnio" className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Año *
                  </label>
                  <input
                    id="formAnio"
                    type="number"
                    value={formAnio}
                    onChange={(e) => setFormAnio(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-slate-900 dark:text-slate-100 font-medium shadow-2xs"
                    required
                  />
                </div>
              </div>

              {/* Identificadores adicionales: N° Ingreso Operativo, N° Manifiesto, Fecha Ingreso Depósito */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="formNumeroIngresoOp" className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    N° Ingreso Operativo (M03)
                  </label>
                  <input
                    id="formNumeroIngresoOp"
                    type="text"
                    placeholder="Igual al N° Declaración si se omite"
                    value={formNumeroIngresoOp}
                    onChange={(e) => setFormNumeroIngresoOp(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label htmlFor="formNumeroManifiesto" className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    N° de Manifiesto
                  </label>
                  <input
                    id="formNumeroManifiesto"
                    type="text"
                    placeholder="Opcional"
                    value={formNumeroManifiesto}
                    onChange={(e) => setFormNumeroManifiesto(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label htmlFor="formFechaIngresoDeposito" className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Fecha Ingreso al Depósito
                  </label>
                  <input
                    id="formFechaIngresoDeposito"
                    type="date"
                    value={formFechaIngresoDeposito}
                    onChange={(e) => setFormFechaIngresoDeposito(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs"
                  />
                </div>
              </div>

              {/* Cliente o Empresa y RUC */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Cliente / Usuario o Empresa Propietaria *
                  </label>
                  {clientes.length > 0 ? (
                    <div className="space-y-1.5">
                      <select
                        value={formClienteId}
                        onChange={(e) => {
                          const cliId = e.target.value;
                          setFormClienteId(cliId);
                          const encontrado = clientes.find((c) => c.id === cliId);
                          if (encontrado) {
                            setFormClienteNombre(encontrado.nombre);
                            if (encontrado.numeroDocumento) setFormClienteRuc(encontrado.numeroDocumento);
                          }
                        }}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs"
                      >
                        <option value="">-- Seleccionar o escribir manual --</option>
                        {clientes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nombre} {c.numeroDocumento ? `(${c.numeroDocumento})` : ''}
                          </option>
                        ))}
                      </select>
                      <input
                        id="formCliente"
                        type="text"
                        placeholder="Nombre de la empresa / Razón social"
                        value={formClienteNombre}
                        onChange={(e) => setFormClienteNombre(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        required
                      />
                    </div>
                  ) : (
                    <input
                      id="formCliente"
                      type="text"
                      placeholder="Nombre del cliente o empresa"
                      value={formClienteNombre}
                      onChange={(e) => setFormClienteNombre(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      required
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <div>
                    <label htmlFor="formClienteRuc" className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                      RUC / Documento Fiscal
                    </label>
                    <input
                      id="formClienteRuc"
                      type="text"
                      placeholder="20609459710"
                      value={formClienteRuc}
                      onChange={(e) => setFormClienteRuc(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>

                  {/* Almacén relacionado (COR-11: inicia vacío y bloqueado en alta; se asigna en M03) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Almacén Relacionado
                      </label>
                    </div>
                    <select
                      id="exp-form-almacen"
                      value={formAlmacenId}
                      onChange={(e) => setFormAlmacenId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs disabled:bg-slate-100 dark:disabled:bg-slate-900 disabled:text-slate-500 disabled:cursor-not-allowed"
                    >
                      <option value="">-- Se define en Depósito M03 --</option>
                      {almacenes.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.codigo} - {a.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Procedencia y Lugar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Procedencia *
                  </label>
                  <input
                    id="formProcedencia"
                    type="text"
                    placeholder="ej. DEL EXTERIOR / Resto del Territorio"
                    value={formProcedencia}
                    onChange={(e) => setFormProcedencia(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Lugar de Ingreso / Control *
                  </label>
                  <input
                    id="formLugar"
                    type="text"
                    placeholder="ej. MUELLE PERUANO EN ARICA"
                    value={formLugar}
                    onChange={(e) => setFormLugar(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Fecha de Registro / Documento *
                  </label>
                  <input
                    id="formFechaDoc"
                    type="date"
                    value={formFechaDoc}
                    onChange={(e) => setFormFechaDoc(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs"
                    required
                  />
                </div>
              </div>

              {/* Transporte, Empresa Transportista y Placas */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-3">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                  Datos de Transporte y Unidades Vehiculares
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label htmlFor="formViaTransporte" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      Vía de Transporte
                    </label>
                    <input
                      id="formViaTransporte"
                      type="text"
                      placeholder="CARRETERA / MARITIMA"
                      value={formViaTransporte}
                      onChange={(e) => setFormViaTransporte(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="formTipoDocTransporte" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      Tipo Doc. Transp.
                    </label>
                    <input
                      id="formTipoDocTransporte"
                      type="text"
                      placeholder="C/P · B/L · Guía"
                      value={formTipoDocTransporte}
                      onChange={(e) => setFormTipoDocTransporte(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="formNumeroDocTransporte" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      N° Doc. Transporte
                    </label>
                    <input
                      id="formNumeroDocTransporte"
                      type="text"
                      placeholder="GIB2025061"
                      value={formNumeroDocTransporte}
                      onChange={(e) => setFormNumeroDocTransporte(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="formFormaEnvio" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      Forma de Envío
                    </label>
                    <input
                      id="formFormaEnvio"
                      type="text"
                      placeholder="UNICO / PARCIAL"
                      value={formFormaEnvio}
                      onChange={(e) => setFormFormaEnvio(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="formEmpresaTransportista" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      Empresa de Transporte
                    </label>
                    <input
                      id="formEmpresaTransportista"
                      type="text"
                      placeholder="GLOBAL INTERNATIONAL BUSINESS LIMITADA"
                      value={formEmpresaTransportista}
                      onChange={(e) => setFormEmpresaTransportista(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="formPlacasTransporte" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      Placas de Transporte (separadas por coma)
                    </label>
                    <input
                      id="formPlacasTransporte"
                      type="text"
                      placeholder="BDJD99, BPDB47"
                      value={formPlacasTransporteTexto}
                      onChange={(e) => setFormPlacasTransporteTexto(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Depósito Franco y Valores Generales (Desplegable opcional) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-3">
                <button
                  type="button"
                  id="btnToggleSeccionEconomica"
                  onClick={() => setMostrarSeccionEconomica(!mostrarSeccionEconomica)}
                  className="w-full flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  <span>Depósito Franco Declarado y Valores Generales FOB / CIF (Opcional)</span>
                  <span className="text-blue-600 dark:text-blue-400">
                    {mostrarSeccionEconomica ? 'Ocultar ▲' : 'Mostrar ▼'}
                  </span>
                </button>
                {mostrarSeccionEconomica && (
                  <div className="mt-3 space-y-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-800">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="formDepositoFrancoRazon" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                          Depósito Franco (Razón Social)
                        </label>
                        <input
                          id="formDepositoFrancoRazon"
                          type="text"
                          placeholder="LOS ANDES DE AMERICA E.I.R.L."
                          value={formDepositoFrancoRazon}
                          onChange={(e) => setFormDepositoFrancoRazon(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label htmlFor="formDepositoFrancoDireccion" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                          Dirección Declarada
                        </label>
                        <input
                          id="formDepositoFrancoDireccion"
                          type="text"
                          placeholder="Opcional"
                          value={formDepositoFrancoDireccion}
                          onChange={(e) => setFormDepositoFrancoDireccion(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label htmlFor="formValorFob" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                          Valor FOB Total
                        </label>
                        <input
                          id="formValorFob"
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={formValorFob}
                          onChange={(e) => setFormValorFob(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                        />
                      </div>
                      <div>
                        <label htmlFor="formValorSeguro" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                          Seguro Total
                        </label>
                        <input
                          id="formValorSeguro"
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={formValorSeguro}
                          onChange={(e) => setFormValorSeguro(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                        />
                      </div>
                      <div>
                        <label htmlFor="formValorFlete" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                          Flete Total
                        </label>
                        <input
                          id="formValorFlete"
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={formValorFlete}
                          onChange={(e) => setFormValorFlete(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                        />
                      </div>
                      <div>
                        <label htmlFor="formValorCif" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                          Valor CIF / Aduana
                        </label>
                        <input
                          id="formValorCif"
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={formValorCif}
                          onChange={(e) => setFormValorCif(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Partes: Oculto por defecto según COR-09, envía 1/1 automáticamente */}
              <input type="hidden" id="formParte" value={formParte} />
              <input type="hidden" id="formTotalPartes" value={formTotalPartes} />

              {/* Estado de Documentación */}
              <div className="space-y-3 pt-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                  Estado de la Documentación *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    id="formEstadoArchivado"
                    type="button"
                    onClick={() => setFormEstado('archivado_fisico')}
                    className={`py-2.5 px-3 rounded-lg text-xs font-bold border text-center transition-all shadow-2xs ${
                      formEstado === 'archivado_fisico'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/20'
                        : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    Archivado en Físico
                  </button>

                  <button
                    id="formEstadoPendiente"
                    type="button"
                    onClick={() => setFormEstado('pendiente')}
                    className={`py-2.5 px-3 rounded-lg text-xs font-bold border text-center transition-all shadow-2xs ${
                      formEstado === 'pendiente'
                        ? 'bg-amber-600 text-white border-amber-600 shadow-md shadow-amber-600/20'
                        : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    Pendiente
                  </button>

                  <button
                    id="formEstadoTraspaso"
                    type="button"
                    onClick={() => setFormEstado('traspaso')}
                    className={`py-2.5 px-3 rounded-lg text-xs font-bold border text-center transition-all shadow-2xs ${
                      formEstado === 'traspaso'
                        ? 'bg-purple-600 text-white border-purple-600 shadow-md shadow-purple-600/20'
                        : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    Traspaso
                  </button>
                </div>

                {/* Campo condicional: Ubicación Física */}
                {formEstado === 'archivado_fisico' && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 space-y-1.5 animate-in fade-in">
                    <label className="text-xs font-bold text-emerald-900 dark:text-emerald-200 block">
                      Ubicación del Documento Físico (Archivador / Estante / Carpeta)
                    </label>
                    <input
                      id="formUbicacionFisica"
                      type="text"
                      placeholder="ej. Archivador A-04 / Estante 2 / Carpeta 15"
                      value={formUbicacionFisica}
                      onChange={(e) => setFormUbicacionFisica(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>
                )}

                {/* Campo condicional: Motivo Obligatorio en Pendiente */}
                {formEstado === 'pendiente' && (
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 space-y-1.5 animate-in fade-in">
                    <label className="text-xs font-bold text-amber-900 dark:text-amber-200 block">
                      Motivo Obligatorio del Pendiente *
                    </label>
                    <textarea
                      id="formMotivoPendiente"
                      rows={2}
                      placeholder="Explique el motivo por el cual la documentación física está pendiente de regularizar..."
                      value={formMotivoPendiente}
                      onChange={(e) => setFormMotivoPendiente(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      required
                    />
                  </div>
                )}
              </div>

              {/* Carga de Archivo PDF */}
              <div className="p-3.5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Upload className="w-4 h-4 text-blue-600" />
                    <span>Cargar Documento PDF Digital</span>
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Opcional · máx 20 MB</span>
                </div>

                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-slate-800 dark:text-slate-200 shadow-sm transition-colors">
                    <FileUp className="w-4 h-4 text-blue-600" />
                    <span>Seleccionar PDF</span>
                    <input
                      id="inputArchivoPdfExpediente"
                      type="file"
                      accept="application/pdf"
                      onChange={handleSeleccionarPdf}
                      className="hidden"
                    />
                  </label>

                  {archivoPdf && (
                    <div className="flex-1 flex items-center justify-between gap-2 text-xs bg-white dark:bg-slate-950 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 shadow-2xs">
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                        <input
                          id="inputNombreArchivoPdf"
                          type="text"
                          value={archivoPdf.nombre}
                          onChange={(e) =>
                            setArchivoPdf({ ...archivoPdf, nombre: e.target.value })
                          }
                          className="font-semibold text-slate-900 dark:text-slate-100 bg-transparent border-b border-dashed border-slate-300 dark:border-slate-700 focus:outline-none truncate w-full"
                          title="Nombre del archivo (editable)"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setArchivoPdf(null)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Quitar archivo"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Observaciones */}
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                  Observaciones o Información Complementaria
                </label>
                <textarea
                  id="formObservaciones"
                  rows={2}
                  placeholder="Datos adicionales o referencias de despacho..."
                  value={formObservaciones}
                  onChange={(e) => setFormObservaciones(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>
            </div>

              {/* Botones de acción fijos en pie del modal */}
              <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-end gap-3 shrink-0">
                <button
                  id="btnCancelarFormularioExpediente"
                  type="button"
                  onClick={intentarCerrarFormularioEdicion}
                  className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-sm transition-colors"
                >
                  Cancelar
                </button>
                <button
                  id="btnGuardarFormularioExpediente"
                  type="submit"
                  disabled={subiendoPdf}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 disabled:opacity-50 transition-colors"
                >
                  {subiendoPdf ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>{modalNuevo ? 'Crear Expediente' : 'Guardar Cambios'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ==================================================================== */}
      {/* MODAL: CONFIRMACIÓN ANTES DE DESCARTAR CAMBIOS SIN GUARDAR           */}
      {/* ==================================================================== */}
      {montado && modalConfirmarDescartar && createPortal(
        <div
          id="modalConfirmarDescartarCambios"
          data-testid="modal-confirmar-descartar-cambios"
          className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <div className="p-2.5 bg-amber-500/10 rounded-xl">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  ¿Descartar los cambios sin guardar?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Existen modificaciones pendientes en el formulario del expediente
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
              Si sale ahora, los cambios no guardados se descartarán y el expediente conservará sus datos originales.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                id="btnSeguirEditando"
                type="button"
                onClick={() => setModalConfirmarDescartar(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-sm transition-colors cursor-pointer"
              >
                Seguir editando
              </button>
              <button
                id="btnConfirmarDescartar"
                type="button"
                onClick={ejecutarCierreFormularioSinGuardar}
                className="px-4 py-2 text-xs font-bold rounded-lg bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/20 transition-colors cursor-pointer"
              >
                Descartar cambios
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* ==================================================================== */}
      {/* MODAL: CONSULTA DETALLE DE EXPEDIENTE DOCUMENTAL */}
      {/* ==================================================================== */}
      {montado && modalDetalle && createPortal(
        <div
          id="modalDetalleExpediente"
          data-testid="modal-detalle-expediente"
          className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[94vh] sm:max-h-[90vh] overflow-hidden animate-in zoom-in-95">
            {/* Header del Modal */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-600 text-white rounded-lg shadow-sm">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="modalDetalleTitulo" className="font-bold text-slate-900 dark:text-white text-lg">
                    Expediente {modalDetalle.numeroDocumento}
                  </h3>
                  <p id="modalDetalleUuid" className="text-xs text-slate-500 dark:text-slate-400 font-mono font-medium">
                    ID: {modalDetalle.id}
                  </p>
                </div>
              </div>
              <button
                id="btnCerrarModalDetalleX"
                onClick={cerrarFichaCompletaExpediente}
                className="p-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                title="Cerrar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cuerpo del Modal con scroll estructurado en 5 bloques */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Encabezado: Número, Cliente y Badges (Documental + Logístico) */}
              <div className="p-4 rounded-xl border border-border bg-muted/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span id="modalDetalleNumero" className="font-bold text-lg text-foreground font-mono">
                      {modalDetalle.numeroDocumento}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded font-mono bg-card border border-border">
                      Parte {modalDetalle.parteFormateada}
                    </span>
                    {/* Badge Estado Documental */}
                    <span
                      id="modalDetalleEstado"
                      className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                        modalDetalle.estado === 'archivado_fisico'
                          ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                          : modalDetalle.estado === 'pendiente'
                          ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                          : 'bg-purple-500/10 text-purple-600 border border-purple-500/20'
                      }`}
                    >
                      {modalDetalle.estado === 'archivado_fisico'
                        ? 'Archivado en Físico'
                        : modalDetalle.estado === 'pendiente'
                        ? 'Pendiente'
                        : 'Traspaso'}
                    </span>

                    {/* Badge Estado Logístico */}
                    <span
                      id="modalDetalleEstadoLogistico"
                      className={`text-xs px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1 ${
                        modalDetalle.estadoLogistico === 'salida_completa'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300'
                          : modalDetalle.estadoLogistico === 'salida_parcial'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300'
                          : modalDetalle.estadoLogistico === 'en_deposito'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-300'
                      }`}
                    >
                      <span>📦</span>
                      <span>
                        {modalDetalle.estadoLogistico === 'salida_completa'
                          ? 'Salida Completa'
                          : modalDetalle.estadoLogistico === 'salida_parcial'
                          ? 'Salida Parcial'
                          : modalDetalle.estadoLogistico === 'en_deposito'
                          ? 'En Depósito'
                          : 'Sin Ubicación'}
                      </span>
                    </span>
                  </div>
                  <p id="modalDetalleCliente" className="text-sm font-semibold text-foreground mt-1.5">
                    {modalDetalle.clienteNombre}
                  </p>
                </div>

                {/* Acceso directo a M03 (IMG7: histórico solo lectura en salida_completa) */}
                <button
                  id="btnVerEnDepositoHeader"
                  type="button"
                  onClick={() => redirigirADeposito(modalDetalle)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer ${
                    estaUbicadoEnDeposito(modalDetalle)
                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                      : modalDetalle.estadoLogistico === 'salida_completa'
                      ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                      : 'bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20'
                  }`}
                  title={
                    modalDetalle.estadoLogistico === 'salida_completa' && !estaUbicadoEnDeposito(modalDetalle)
                      ? 'Consultar historial y última ubicación en el plano de depósito (solo lectura)'
                      : 'Ver cuadrantes y depósito físico en M03'
                  }
                >
                  <MapPin className="w-4 h-4" />
                  <span>
                    {estaUbicadoEnDeposito(modalDetalle)
                      ? 'Ver en Depósito'
                      : modalDetalle.estadoLogistico === 'salida_completa'
                      ? 'Consultar historial en depósito'
                      : 'Sin ubicación en depósito'}
                  </span>
                </button>
              </div>

              {/* BLOQUE A: INFORMACIÓN GENERAL COMPARTIDA (M06/M03) */}
              <div id="bloqueInfoGeneral" className="space-y-3">
                <div className="flex items-center gap-2 border-b border-border pb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    A. Información General (Declaración / Ingreso)
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg border border-border bg-card">
                    <span className="text-muted-foreground block">Tipo de Movimiento</span>
                    <span id="modalDetalleTipoMovimiento" className="font-semibold text-foreground uppercase mt-0.5 block">
                      {modalDetalle.tipoMovimiento}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg border border-border bg-card">
                    <span className="text-muted-foreground block">Fecha Documento</span>
                    <span id="modalDetalleFechaDoc" className="font-semibold text-foreground mt-0.5 block">
                      {modalDetalle.fechaDocumento ? modalDetalle.fechaDocumento.slice(0, 10) : '-'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg border border-border bg-card">
                    <span className="text-muted-foreground block">Almacén Asignado</span>
                    <span id="modalDetalleAlmacen" className="font-semibold text-foreground mt-0.5 block">
                      {modalDetalle.almacenNombre || 'No asignado'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg border border-border bg-card">
                    <span className="text-muted-foreground block">Procedencia</span>
                    <span id="modalDetalleProcedencia" className="font-semibold text-foreground mt-0.5 block">
                      {modalDetalle.procedencia}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg border border-border bg-card">
                    <span className="text-muted-foreground block">Lugar</span>
                    <span id="modalDetalleLugar" className="font-semibold text-foreground mt-0.5 block">
                      {modalDetalle.lugar}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg border border-border bg-card">
                    <span className="text-muted-foreground block">Año</span>
                    <span id="modalDetalleAnio" className="font-semibold text-foreground mt-0.5 block">
                      {modalDetalle.anio}
                    </span>
                  </div>

                  {modalDetalle.clienteRuc && (
                    <div className="p-2.5 rounded-lg border border-border bg-card">
                      <span className="text-muted-foreground block">RUC Cliente</span>
                      <span id="modalDetalleRuc" className="font-mono font-semibold text-foreground mt-0.5 block">
                        {modalDetalle.clienteRuc}
                      </span>
                    </div>
                  )}

                  {modalDetalle.numeroIngresoOperativo && (
                    <div className="p-2.5 rounded-lg border border-border bg-card">
                      <span className="text-muted-foreground block">N° Ingreso Operativo</span>
                      <span id="modalDetalleIngresoOp" className="font-mono font-semibold text-foreground mt-0.5 block">
                        {modalDetalle.numeroIngresoOperativo}
                      </span>
                    </div>
                  )}

                  {modalDetalle.numeroManifiesto && (
                    <div className="p-2.5 rounded-lg border border-border bg-card">
                      <span className="text-muted-foreground block">N° Manifiesto</span>
                      <span id="modalDetalleManifiesto" className="font-mono font-semibold text-foreground mt-0.5 block">
                        {modalDetalle.numeroManifiesto}
                      </span>
                    </div>
                  )}

                  <div className="p-2.5 rounded-lg border border-border bg-card">
                    <span className="text-muted-foreground block">Fecha Ingreso Depósito</span>
                    <span id="modalDetalleFechaIngresoDeposito" className="font-semibold text-foreground mt-0.5 block">
                      {modalDetalle.fechaIngresoDeposito
                        ? modalDetalle.fechaIngresoDeposito.slice(0, 10)
                        : 'Pendiente / Sin fecha'}
                    </span>
                  </div>

                  {modalDetalle.viaTransporte && (
                    <div className="p-2.5 rounded-lg border border-border bg-card">
                      <span className="text-muted-foreground block">Vía y Doc. Transporte</span>
                      <span id="modalDetalleTransporte" className="font-semibold text-foreground mt-0.5 block">
                        {modalDetalle.viaTransporte}
                        {modalDetalle.tipoDocumentoTransporte ? ` · ${modalDetalle.tipoDocumentoTransporte}` : ''}
                        {modalDetalle.numeroDocumentoTransporte ? ` ${modalDetalle.numeroDocumentoTransporte}` : ''}
                      </span>
                    </div>
                  )}

                  {modalDetalle.empresaTransportista && (
                    <div className="p-2.5 rounded-lg border border-border bg-card">
                      <span className="text-muted-foreground block">Transportista</span>
                      <span id="modalDetalleTransportista" className="font-semibold text-foreground mt-0.5 block">
                        {modalDetalle.empresaTransportista}
                      </span>
                    </div>
                  )}

                  {Array.isArray(modalDetalle.placasTransporte) && modalDetalle.placasTransporte.length > 0 && (
                    <div className="p-2.5 rounded-lg border border-border bg-card sm:col-span-2">
                      <span className="text-muted-foreground block">Placas de Transporte</span>
                      <span id="modalDetallePlacas" className="font-mono font-semibold text-blue-600 dark:text-blue-400 mt-0.5 block">
                        {modalDetalle.placasTransporte.join(', ')}
                      </span>
                    </div>
                  )}

                  {modalDetalle.depositoFrancoRazonSocial && (
                    <div className="p-2.5 rounded-lg border border-border bg-card sm:col-span-2">
                      <span className="text-muted-foreground block">Depósito Franco Declarado</span>
                      <span id="modalDetalleDepositoFranco" className="font-semibold text-foreground mt-0.5 block">
                        {modalDetalle.depositoFrancoRazonSocial}
                        {modalDetalle.depositoFrancoDireccion ? ` (${modalDetalle.depositoFrancoDireccion})` : ''}
                      </span>
                    </div>
                  )}

                  {((modalDetalle.valorFobTotal !== null && modalDetalle.valorFobTotal !== undefined) ||
                    (modalDetalle.valorCifTotal !== null && modalDetalle.valorCifTotal !== undefined)) && (
                    <div className="p-2.5 rounded-lg border border-border bg-card sm:col-span-3">
                      <span className="text-muted-foreground block">Valores Generales de Declaración (USD)</span>
                      <div id="modalDetalleValoresEconomicos" className="mt-1 flex flex-wrap gap-4 font-mono text-xs font-semibold text-foreground">
                        <span>FOB: {modalDetalle.valorFobTotal ?? '-'}</span>
                        <span>Seguro: {modalDetalle.valorSeguro ?? '-'}</span>
                        <span>Flete: {modalDetalle.valorFlete ?? '-'}</span>
                        <span>CIF / Aduana: {modalDetalle.valorCifTotal ?? '-'}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Ubicación física o motivo */}
                {modalDetalle.estado === 'archivado_fisico' && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs">
                    <span className="font-semibold text-emerald-800 dark:text-emerald-300 block">
                      Ubicación Física de Custodia:
                    </span>
                    <p className="font-medium text-foreground mt-0.5 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span id="modalDetalleUbicacionFisica">{modalDetalle.ubicacionFisica || 'Sin ubicación específica'}</span>
                    </p>
                  </div>
                )}

                {modalDetalle.estado === 'pendiente' && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
                    <span className="font-semibold text-amber-800 dark:text-amber-300 block">
                      Motivo del Pendiente de Custodia:
                    </span>
                    <p className="text-foreground mt-0.5 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span id="modalDetalleMotivoPendiente">{modalDetalle.motivoPendiente}</span>
                    </p>
                  </div>
                )}

                {modalDetalle.observaciones && (
                  <div id="modalDetalleObservacionesCard" className="p-3 rounded-xl bg-muted/30 border border-border text-xs">
                    <span className="font-semibold text-muted-foreground block">
                      Observaciones / Información Complementaria:
                    </span>
                    <p id="modalDetalleObservaciones" className="font-medium text-foreground mt-0.5">
                      {modalDetalle.observaciones}
                    </p>
                  </div>
                )}
              </div>

              {/* BLOQUE B: DOCUMENTO DE INGRESO ORIGINAL */}
              {(() => {
                const docIngreso =
                  modalDetalle.documentoIngreso ||
                  (modalDetalle.adjuntos || []).find((a) => a.tipoAdjunto === 'ingreso') ||
                  (modalDetalle.adjuntos || [])[0] ||
                  null;
                const numVersiones = docIngreso?.versiones?.length || 1;
                const estaExpandido = docIngreso ? !!historialVersionesAbierto[docIngreso.id] : false;

                return (
                  <div id="bloqueDocumentoIngreso" className="space-y-3">
                    <div className="flex items-center justify-between border-b border-border pb-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        B. Documento de Ingreso Original
                      </span>
                    </div>

                    {docIngreso ? (
                      <div
                        id="cardDocIngresoOriginal"
                        className="rounded-xl border border-border bg-card overflow-hidden shadow-2xs"
                      >
                        <div className="p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-3 truncate">
                            <FileText className="w-6 h-6 text-rose-600 shrink-0" />
                            <div className="truncate">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-foreground block truncate">
                                  {docIngreso.nombreArchivo}
                                </span>
                                <span className="px-1.5 py-0.2 rounded font-mono text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                  v{docIngreso.versionArchivo} (Ingreso Original)
                                </span>
                              </div>
                              <span className="text-[11px] text-muted-foreground block mt-0.5">
                                {docIngreso.tamanoBytes ? `${Math.round(docIngreso.tamanoBytes / 1024)} KB` : 'PDF'} · Subido {new Date(docIngreso.fechaCreacion).toLocaleDateString()}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {/* Ver en Visor PDF */}
                            <button
                              id="btnVerPdfIngreso"
                              type="button"
                              onClick={() =>
                                setPdfVisorActivo({
                                  documentoId: docIngreso.documentoId,
                                  nombreArchivo: docIngreso.nombreArchivo,
                                  versionArchivo: docIngreso.versionArchivo,
                                  tamanoBytes: docIngreso.tamanoBytes,
                                  versiones: docIngreso.versiones,
                                  onNuevaVersionSubida: () => recargarExpedienteDetalle(modalDetalle.id),
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors cursor-pointer shadow-xs"
                              title="Previsualizar PDF en visor integrado"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Ver Documento</span>
                            </button>

                            {/* Descargar */}
                            <a
                              href={`${process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1'}/documentos/versiones/${docIngreso.documentoId}/descargar`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-muted/50 hover:bg-muted text-foreground font-semibold transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Descargar</span>
                            </a>

                            {/* Subir Nueva Versión */}
                            {tienePermisoEdicionM06 && (
                              <button
                                id={`btnSubirNuevaVersion-${docIngreso.id}`}
                                type="button"
                                onClick={() => {
                                  setModalSubirVersionDoc(docIngreso);
                                  setArchivoNuevaVer(null);
                                  setMotivoNuevaVer('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors cursor-pointer shadow-xs"
                                title="Subir nueva versión para este documento"
                              >
                                <UploadCloud className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">+ Nueva Versión</span>
                              </button>
                            )}

                            {/* Historial de Versiones */}
                            <button
                              id={`btnHistorialVersiones-${docIngreso.id}`}
                              type="button"
                              onClick={() =>
                                setHistorialVersionesAbierto((prev) => ({
                                  ...prev,
                                  [docIngreso.id]: !prev[docIngreso.id],
                                }))
                              }
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground text-[11px] font-semibold transition-colors cursor-pointer"
                              title="Ver historial de versiones"
                            >
                              <History className="w-3.5 h-3.5 text-blue-500" />
                              <span>Historial ({numVersiones})</span>
                              {estaExpandido ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          </div>
                        </div>

                        {/* Desplegable historial de versiones */}
                        {estaExpandido && (
                          <div className="border-t border-border bg-muted/20 px-3 py-2.5 space-y-1.5 animate-in slide-in-from-top-1">
                            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
                              Historial de Versiones Registradas
                            </span>
                            {docIngreso.versiones && docIngreso.versiones.length > 0 ? (
                              <div className="space-y-1">
                                {docIngreso.versiones.map((v) => {
                                  const esVigente = v.numeroVersion === docIngreso.versionArchivo;
                                  return (
                                    <div
                                      key={v.id || v.numeroVersion}
                                      className={`p-2 rounded-lg flex items-center justify-between text-xs gap-2 ${
                                        esVigente
                                          ? 'bg-emerald-500/5 border border-emerald-500/20'
                                          : 'bg-card border border-border'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2 truncate">
                                        <span className={`px-1.5 py-0.5 rounded font-mono font-bold text-[10px] ${
                                          esVigente ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                                        }`}>
                                          v{v.numeroVersion}
                                        </span>
                                        <span className="font-medium text-foreground truncate">{v.nombreOriginal}</span>
                                        <span className="text-[11px] text-muted-foreground">({Math.round(v.tamanoBytes / 1024)} KB)</span>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPdfVisorActivo({
                                            documentoId: docIngreso.documentoId,
                                            nombreArchivo: v.nombreOriginal,
                                            versionArchivo: v.numeroVersion,
                                            tamanoBytes: v.tamanoBytes,
                                            versiones: docIngreso.versiones,
                                            onNuevaVersionSubida: () => recargarExpedienteDetalle(modalDetalle.id),
                                          })
                                        }
                                        className="px-2 py-1 rounded bg-blue-600/10 hover:bg-blue-600/20 text-blue-600 dark:text-blue-400 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                                      >
                                        <Eye className="w-3 h-3" />
                                        <span>Ver v{v.numeroVersion}</span>
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : null}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground italic p-3 rounded-lg border border-border bg-muted/10">
                        No hay documento digital PDF asociado al ingreso.
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* BLOQUE C: ESTADO DE LA MERCANCÍA EN DEPÓSITO */}
              <div id="bloqueEstadoMercancia" className="space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    C. Estado de la Mercancía en Depósito (M03)
                  </span>
                  <button
                    id="btnVerEnDeposito"
                    type="button"
                    onClick={() => redirigirADeposito(modalDetalle)}
                    className="inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                  >
                    <Building className="w-3.5 h-3.5" />
                    <span>Abrir en Lienzo Operativo</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl border border-border bg-card">
                    <span className="text-muted-foreground block text-[11px]">Estado Logístico</span>
                    <span className="font-bold text-foreground block text-sm mt-0.5">
                      {modalDetalle.estadoLogistico === 'salida_completa'
                        ? 'Salida Completa'
                        : modalDetalle.estadoLogistico === 'salida_parcial'
                        ? 'Salida Parcial'
                        : modalDetalle.estadoLogistico === 'en_deposito'
                        ? 'En Depósito'
                        : 'Sin Ubicación'}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl border border-border bg-card">
                    <span className="text-muted-foreground block text-[11px]">Saldo Disponible</span>
                    <span id="modalDetalleSaldoActual" className="font-bold text-foreground block text-sm mt-0.5 font-mono">
                      {modalDetalle.saldoActual !== null && modalDetalle.saldoActual !== undefined
                        ? `${modalDetalle.saldoActual} / ${modalDetalle.cantidadOriginalIngresada ?? modalDetalle.saldoActual}`
                        : 'No registrado'}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl border border-border bg-card">
                    <span className="text-muted-foreground block text-[11px]">Almacén y Piso</span>
                    <span className="font-semibold text-foreground block mt-0.5 truncate">
                      {modalDetalle.almacenNombre || 'No ubicado'} {modalDetalle.pisoNumeroUbicado ? `· Piso ${modalDetalle.pisoNumeroUbicado}` : ''}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl border border-border bg-card">
                    <span className="text-muted-foreground block text-[11px]">Cuadrantes Asignados</span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400 block mt-0.5 font-mono truncate">
                      {modalDetalle.cantidadCuadrantesAsignados && modalDetalle.cantidadCuadrantesAsignados > 0
                        ? `${modalDetalle.cantidadCuadrantesAsignados} celdas active`
                        : '0 celdas'}
                    </span>
                  </div>
                </div>
              </div>

              {/* BLOQUE D: HISTORIAL DE OPERACIONES DE SALIDA */}
              <div id="bloqueHistorialSalidas" className="space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    D. Historial de Operaciones de Salida ({modalDetalle.historialSalidas?.length || 0})
                  </span>
                </div>

                {modalDetalle.historialSalidas && modalDetalle.historialSalidas.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <table id="tablaHistorialSalidas" className="w-full text-xs text-left">
                      <thead className="bg-muted/50 text-muted-foreground font-semibold border-b border-border">
                        <tr>
                          <th className="py-2.5 px-3">Fecha</th>
                          <th className="py-2.5 px-3">N° Salida / Guía</th>
                          <th className="py-2.5 px-3 text-right">Cant. Retirada</th>
                          <th className="py-2.5 px-3 text-right">Saldo Remanente</th>
                          <th className="py-2.5 px-3">Celdas Liberadas</th>
                          <th className="py-2.5 px-3">Operador</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {modalDetalle.historialSalidas.map((sal, idx) => (
                          <tr key={sal.movimientoId || idx} className="hover:bg-muted/20">
                            <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                              {sal.fechaOperacion ? new Date(sal.fechaOperacion).toLocaleDateString() : '-'}
                            </td>
                            <td className="py-2.5 px-3 font-semibold font-mono text-foreground">
                              {sal.numeroSalida}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-rose-600 dark:text-rose-400 text-right font-mono">
                              -{sal.cantidadRetirada}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-foreground text-right font-mono">
                              {sal.saldoResultante}
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground font-mono text-[11px]">
                              {Array.isArray(sal.cuadrantesLiberados) && sal.cuadrantesLiberados.length > 0
                                ? sal.cuadrantesLiberados.map((c) => c.codigo || `F${c.fila + 1}-C${c.columna + 1}`).join(', ')
                                : 'Liberadas'}
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground">
                              {sal.usuarioNombre || 'Operador'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic p-3 rounded-lg border border-border bg-muted/10">
                    No se registran salidas para este ingreso (mercancía intacta en depósito).
                  </p>
                )}
              </div>

              {/* BLOQUE E: DOCUMENTOS DE SALIDA ASOCIADOS */}
              <div id="bloqueDocumentosSalida" className="space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    E. Documentos PDF de Salida
                  </span>
                </div>

                {modalDetalle.historialSalidas && modalDetalle.historialSalidas.length > 0 ? (
                  <div className="space-y-2">
                    {modalDetalle.historialSalidas.map((sal, idx) => (
                      <div
                        key={`doc-sal-${sal.movimientoId || idx}`}
                        className="p-3 rounded-xl border border-border bg-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <FileText className="w-5 h-5 text-amber-600 shrink-0" />
                          <div className="truncate">
                            <span className="font-semibold text-foreground block">
                              Salida {sal.numeroSalida} ({sal.cantidadRetirada} unidades)
                            </span>
                            {sal.documentoSalida ? (
                              <span className="text-[11px] text-muted-foreground block truncate">
                                📄 {sal.documentoSalida.nombreArchivo} ({Math.round((sal.documentoSalida.tamanoBytes || 0) / 1024)} KB)
                              </span>
                            ) : (
                              <span
                                id={`badgeDocSalidaPendiente-${sal.movimientoId}`}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400"
                              >
                                ⚠️ Documento de salida pendiente de adjuntar
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {sal.documentoSalida ? (
                            <>
                              <button
                                id={`btnVerPdfSalida-${sal.movimientoId}`}
                                type="button"
                                onClick={() =>
                                  setPdfVisorActivo({
                                    documentoId: sal.documentoSalida!.documentoId,
                                    nombreArchivo: sal.documentoSalida!.nombreArchivo,
                                    versionArchivo: sal.documentoSalida!.versionArchivo || 1,
                                    tamanoBytes: sal.documentoSalida!.tamanoBytes,
                                    versiones: sal.documentoSalida!.versiones,
                                    onNuevaVersionSubida: () => recargarExpedienteDetalle(modalDetalle.id),
                                  })
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Ver PDF Salida</span>
                              </button>
                              <a
                                href={`${process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1'}/documentos/versiones/${sal.documentoSalida.documentoId}/descargar`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-muted/50 hover:bg-muted text-foreground font-semibold"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Descargar</span>
                              </a>
                            </>
                          ) : (
                            <button
                              id={`btnAdjuntarDocSalida-${sal.movimientoId}`}
                              type="button"
                              onClick={() => {
                                setModalSalidaPosterior({
                                  expedienteId: modalDetalle.id,
                                  movimientoId: sal.movimientoId,
                                  numeroSalida: sal.numeroSalida,
                                });
                                setNumDocSalidaPosterior(sal.numeroSalida);
                                setArchivoSalidaPosterior(null);
                                setObsSalidaPosterior('');
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors cursor-pointer shadow-xs"
                            >
                              <UploadCloud className="w-3.5 h-3.5" />
                              <span>+ Adjuntar Documento de Salida</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic p-3 rounded-lg border border-border bg-muted/10">
                    No aplica (no existen operaciones de salida registradas).
                  </p>
                )}
              </div>

              {/* Metadatos de auditoría */}
              <div className="pt-3 border-t border-border text-[11px] text-muted-foreground flex flex-wrap justify-between gap-2">
                <span>Registrado por: {modalDetalle.usuarioCreacionNombre || 'Usuario'}</span>
                <span>Fecha registro: {new Date(modalDetalle.fechaCreacion).toLocaleString()}</span>
                <span id="modalDetalleVersionFila">Versión: {modalDetalle.versionFila}</span>
              </div>
            </div>

            {/* Footer de la Ficha */}
            <div className="px-6 py-3.5 bg-muted/30 border-t border-border flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center gap-2">
                {!tienePermisoEdicionM06 && (
                  <span
                    id="badgeSoloLecturaFicha"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>Modo consulta (sin permiso de edición)</span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2.5 ml-auto">
                {tienePermisoEdicionM06 && (
                  <button
                    id="btnEditarDesdeFicha"
                    type="button"
                    onClick={() => abrirEdicion(modalDetalle, true)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-colors cursor-pointer"
                  >
                    <Edit className="w-4 h-4" />
                    <span>Editar expediente</span>
                  </button>
                )}
                <button
                  id="btnCerrarModalDetalle"
                  type="button"
                  onClick={cerrarFichaCompletaExpediente}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-card border border-border hover:bg-muted text-foreground transition-colors"
                >
                  Cerrar Ficha
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ==================================================================== */}
      {/* MODAL: CARGA POSTERIOR DE DOCUMENTO DE SALIDA */}
      {/* ==================================================================== */}
      {montado && modalSalidaPosterior && createPortal(
        <div
          id="modalAdjuntarDocSalida"
          className="fixed inset-0 z-[110] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-hidden"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400">
                <UploadCloud className="w-5 h-5" />
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  Adjuntar Documento de Salida
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalSalidaPosterior(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleGuardarSalidaPosterior} className="space-y-3.5">
              <p className="text-xs text-muted-foreground">
                Vincule el documento digital PDF (Guía de Remisión o Acta de Retiro) a la salida{' '}
                <strong className="text-foreground">{modalSalidaPosterior.numeroSalida}</strong>.
              </p>

              <div>
                <label className="text-xs font-bold text-foreground block mb-1">
                  Archivo PDF de Salida *
                </label>
                <input
                  id="inputPdfSalidaPosterior"
                  type="file"
                  accept="application/pdf"
                  required
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (f.type !== 'application/pdf') {
                      const msg = 'Solo se admiten documentos en formato PDF (.pdf)';
                      setError(msg);
                      mostrarToastM06(msg, 'error');
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = (ev) => {
                      const b64 = (ev.target?.result as string) || '';
                      setArchivoSalidaPosterior({
                        nombre: f.name,
                        base64: b64,
                        tamano: f.size,
                      });
                    };
                    reader.readAsDataURL(f);
                  }}
                  className="w-full text-xs file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-blue-600 file:text-white file:text-xs cursor-pointer border border-border rounded-lg p-1.5"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-foreground block mb-1">
                  N° Documento / Guía de Remisión
                </label>
                <input
                  id="inputNumeroDocSalidaPosterior"
                  type="text"
                  placeholder="Ej.: GR-001-2026"
                  value={numDocSalidaPosterior}
                  onChange={(e) => setNumDocSalidaPosterior(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-card text-foreground"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-foreground block mb-1">
                  Observaciones
                </label>
                <textarea
                  id="inputObsSalidaPosterior"
                  rows={2}
                  placeholder="Referencias de entrega o recepción..."
                  value={obsSalidaPosterior}
                  onChange={(e) => setObsSalidaPosterior(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-card text-foreground"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setModalSalidaPosterior(null)}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-border hover:bg-muted text-foreground"
                >
                  Cancelar
                </button>
                <button
                  id="btnConfirmarAdjuntoSalidaPosterior"
                  type="submit"
                  disabled={subiendoSalidaPosterior || !archivoSalidaPosterior}
                  className="px-4 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition-colors"
                >
                  {subiendoSalidaPosterior ? 'Subiendo...' : 'Guardar y Vincular'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ==================================================================== */}
      {/* MODAL: CONFIRMAR ELIMINACIÓN LÓGICA (SOFT-DELETE) */}
      {/* ==================================================================== */}
      {montado && modalEliminar && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <div className="p-2.5 bg-amber-500/10 rounded-xl">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  Archivar Expediente / Dar de Baja: {modalEliminar.numero}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Se conservará en trazabilidad histórica con estado de baja documental
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
              Esta acción archiva el expediente en el archivo pasivo y lo retira de la operación activa sin destruir evidencias previas. Ingrese el motivo de la baja:
            </p>

            {(modalEliminar.cantidadCuadrantesAsignados ?? 0) > 0 ? (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs">
                ⚠️ <strong>Bloqueo de seguridad:</strong> Este expediente tiene mercancía física activa estibada en el depósito ({modalEliminar.cantidadCuadrantesAsignados} cuadrantes). Debe registrar la salida de la mercancía en M03 antes de poder archivarlo.
              </div>
            ) : null}

            <textarea
              rows={3}
              placeholder="Motivo obligatorio del archivo / baja documental..."
              value={motivoEliminacion}
              onChange={(e) => setMotivoEliminacion(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-amber-600 focus:border-amber-600"
              required
              disabled={(modalEliminar.cantidadCuadrantesAsignados ?? 0) > 0}
            />

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => {
                  setModalEliminar(null);
                  setMotivoEliminacion('');
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-sm transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmarEliminar}
                disabled={(modalEliminar.cantidadCuadrantesAsignados ?? 0) > 0}
                className="px-4 py-2 text-xs font-bold rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-md shadow-amber-600/20 transition-colors"
              >
                Confirmar Archivo / Baja
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ==================================================================== */}
      {/* MODAL: SUBIR NUEVA VERSIÓN DE DOCUMENTO DIGITAL (M06)                */}
      {/* ==================================================================== */}
      {montado && modalSubirVersionDoc && createPortal(
        <div className="fixed inset-0 z-[110] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-600 text-white rounded-xl shadow-sm">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">
                    Nueva Versión de Documento
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Se generará la versión {(modalSubirVersionDoc.versionArchivo || 1) + 1} manteniendo trazabilidad
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalSubirVersionDoc(null);
                  setArchivoNuevaVer(null);
                  setMotivoNuevaVer('');
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-300 block mb-0.5">Documento Base:</span>
              <p className="text-slate-900 dark:text-slate-100 font-mono font-medium truncate">
                {modalSubirVersionDoc.nombreArchivo}
              </p>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-1">
                Versión actual: v{modalSubirVersionDoc.versionArchivo} · No se permite eliminar el archivo histórico.
              </span>
            </div>

            <form onSubmit={handleGuardarNuevaVersionDoc} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Archivo PDF de la Nueva Versión *
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.type !== 'application/pdf') {
                      const msg = 'Solo se admiten documentos en formato PDF';
                      setError(msg);
                      mostrarToastM06(msg, 'error');
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      setArchivoNuevaVer({
                        nombre: file.name,
                        base64: reader.result as string,
                        tamano: file.size,
                      });
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="w-full text-xs text-slate-700 dark:text-slate-200 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-petroleo-50 file:text-petroleo-800 dark:file:bg-petroleo-100/40 dark:file:text-petroleo-600 hover:file:bg-petroleo-100 cursor-pointer border border-border rounded-xl p-1 bg-card"
                  required
                />
                {archivoNuevaVer && (
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-mono font-medium">
                    ✓ {archivoNuevaVer.nombre} ({Math.round(archivoNuevaVer.tamano / 1024)} KB)
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Motivo de la Modificación / Notas (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={motivoNuevaVer}
                  onChange={(e) => setMotivoNuevaVer(e.target.value)}
                  placeholder="Ej. Rectificación de DUA con levante autorizado / adenda legal..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setModalSubirVersionDoc(null);
                    setArchivoNuevaVer(null);
                    setMotivoNuevaVer('');
                  }}
                  disabled={subiendoNuevaVer}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={subiendoNuevaVer || !archivoNuevaVer}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  {subiendoNuevaVer ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Guardando versión...</span>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Guardar Versión {(modalSubirVersionDoc.versionArchivo || 1) + 1}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body,
      )}

      {/* NOTIFICACIONES TOAST PORTAL M06 (Z-INDEX SUPERIOR + ACCESIBILIDAD) */}
      {montado &&
        typeof document !== 'undefined' &&
        toastsM06.length > 0 &&
        createPortal(
          <div
            id="toastsM06"
            role="region"
            aria-label="Notificaciones de Archivo Documental"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-2.5 w-[min(420px,calc(100vw-24px))] pointer-events-none"
          >
            {toastsM06.map((t) => (
              <div
                key={t.id}
                role={t.tipo === 'error' ? 'alert' : 'status'}
                className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-sm text-sm font-medium transition-all ${
                  t.tipo === 'success'
                    ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-50'
                    : t.tipo === 'error'
                    ? 'bg-rose-950/95 border-rose-500/60 text-rose-50'
                    : 'bg-slate-900/95 border-blue-500/50 text-slate-50'
                }`}
              >
                {t.tipo === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                ) : t.tipo === 'error' ? (
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span className="flex-1 leading-snug">{t.mensaje}</span>
                <button
                  type="button"
                  onClick={() => cerrarToastM06(t.id)}
                  aria-label="Cerrar notificación"
                  title="Cerrar notificación"
                  className="rounded-lg p-1 text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>,
          document.body,
        )}

      {/* VISOR MODAL DE PDF EMBEBIDO */}
      <VisorPdfModal
        abierto={!!pdfVisorActivo}
        archivo={pdfVisorActivo}
        onCerrar={() => setPdfVisorActivo(null)}
      />
    </div>
  );
}

export default function PaginaControlDocumental() {
  return (
    <Suspense
      fallback={
        <div className="py-16 text-center text-muted-foreground">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
          <span>Cargando módulo de Archivo Documental (M06)...</span>
        </div>
      }
    >
      <ContenidoControlDocumental />
    </Suspense>
  );
}
