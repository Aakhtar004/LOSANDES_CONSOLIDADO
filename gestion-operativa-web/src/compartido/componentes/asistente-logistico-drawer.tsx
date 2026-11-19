'use client';

import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bot,
  X,
  Send,
  Trash2,
  MapPin,
  FileText,
  ExternalLink,
  Compass,
  Sparkles,
  Loader2,
  LocateFixed,
  Minus,
  ChevronUp,
  Cpu,
  Square,
  ChevronDown,
  MessageSquare,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { ClienteApi } from '@/compartido/cliente-api';
import { VisorPdfModal, ArchivoPdfInfo } from '@/compartido/componentes/visor-pdf-modal';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';

export interface AccionAsistenteDto {
  tipo: 'ver_mapa_m03' | 'enfocar_zona_m03' | 'abrir_expediente_m06' | 'abrir_pdf_m06';
  etiqueta: string;
  almacenId?: string;
  nivelEdificioId?: string;
  pisoNumero?: number;
  zonaId?: string;
  movimientoId?: string;
  expedienteId?: string;
  documentoId?: string;
  nombreArchivo?: string;
  versionArchivo?: string | number;
  tamanoBytes?: number;
  busqueda?: string;
}

interface ContextoEspacialVivo {
  almacenId?: string;
  almacenCodigo?: string | null;
  almacenNombre?: string | null;
  pisoId?: string;
  pisoNumero?: number | null;
  zonaId?: string | null;
  zonaNombre?: string | null;
  ingresoId?: string | null;
  numeroIngreso?: string | null;
}

interface ContextoConversacionDto {
  ultimoAlmacenId?: string;
  ultimoAlmacenCodigo?: string;
  ultimoAlmacenNombre?: string;
  ultimoPisoNumero?: number;
  ultimaZonaId?: string;
  ultimaZonaNombre?: string;
  ultimoIngresoCodigo?: string;
  ultimoMovimientoId?: string;
  ultimoExpedienteId?: string;
  ultimoClienteNombre?: string;
  ultimaIntencion?: string;
  ultimasDimensiones?: {
    anchoM?: number;
    largoM?: number;
    areaM2?: number;
    cantidadCeldas?: number;
  };
}

interface DetalleCapacidadExpandible {
  titulo: string;
  items: Array<{ etiqueta: string; valor: string }>;
}

interface MensajeAsistenteUi {
  id: string;
  role: 'user' | 'assistant';
  contenido: string;
  claseConsulta?: string;
  modoRespuesta?: 'ia_asistida' | 'deterministico_local';
  proveedorUtilizado?: string | null;
  nombreProveedorUtilizado?: string | null;
  modeloUtilizado?: string | null;
  etiquetaProveedorModelo?: string;
  huboFailover?: boolean;
  motivoRespaldo?: string | null;
  rechazadoPorSeguridad?: boolean;
  acciones?: AccionAsistenteDto[];
  resumenCapacidadExpandible?: DetalleCapacidadExpandible | null;
  fechaIso: string;
}

interface EstadoAsistentePublico {
  disponible: boolean;
  iaActiva?: boolean;
  tieneIaConfigurada: boolean;
  modoOperacion: 'ia_asistida' | 'deterministico_local';
  proveedorActivo?: string | null;
  nombreProveedorActivo?: string | null;
  modeloActivo?: string | null;
  estadoSaludModelo?: string | null;
  tieneCredencialesConError?: boolean;
  etiquetaEstadoIa?: string;
  etiquetaModeloEnUso?: string;
  etiquetaModoVisible: string;
}

type TamanoVentanaAsistente = 'compacto' | 'estandar' | 'ampliado' | 'personalizado';

const DIMENSIONES_TAMANO_ASISTENTE: Record<'compacto' | 'estandar' | 'ampliado', { ancho: number; alto: number; etiqueta: string; sigla: string }> = {
  compacto: { ancho: 360, alto: 480, etiqueta: 'Compacto', sigla: 'S' },
  estandar: { ancho: 400, alto: 600, etiqueta: 'Estándar', sigla: 'M' },
  ampliado: { ancho: 540, alto: 720, etiqueta: 'Ampliado', sigla: 'L' },
};

interface RespuestaAsistenteApi {
  ok: boolean;
  identificadorSolicitud: string;
  rechazadoPorSeguridad: boolean;
  claseConsulta: string;
  intencionDetectada: string;
  modoRespuesta: 'ia_asistida' | 'deterministico_local';
  proveedorUtilizado: string | null;
  nombreProveedorUtilizado: string | null;
  modeloUtilizado: string | null;
  etiquetaProveedorModelo: string;
  etiquetaModoVisible: string;
  huboFailover: boolean;
  motivoRespaldo: string | null;
  latenciaMs: number;
  respuesta: string;
  herramientasEjecutadas: string[];
  fuentesOperativas: string[];
  acciones: AccionAsistenteDto[];
  datosEstructurados?: Record<string, any>;
  contextoActualizado?: ContextoConversacionDto;
}

type EstadoVistaAsistente = 'cerrado' | 'minimizado' | 'abierto';

const PREFIJO_STORAGE = 'sgo_asistente_v09_sesion_';

function limpiarSesionesAsistenteStorage(claveConservar?: string) {
  if (typeof window === 'undefined') return;
  try {
    const aEliminar: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(PREFIJO_STORAGE) && k !== claveConservar) {
        aEliminar.push(k);
      }
    }
    aEliminar.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // Ignorar en entornos sin sessionStorage
  }
}

function renderInlineMarkdown(texto: string) {
  const segmentos = texto.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return segmentos.map((seg, j) => {
    if (seg.startsWith('**') && seg.endsWith('**')) {
      return (
        <strong key={j} className="font-semibold text-foreground">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    if (seg.startsWith('`') && seg.endsWith('`')) {
      return (
        <code
          key={j}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[11px] text-foreground"
        >
          {seg.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={j}>{seg}</React.Fragment>;
  });
}

function renderTextoFormateado(texto: string) {
  const lineas = texto.split('\n');
  return lineas.map((linea, idx) => {
    const trimmed = linea.trim();
    if (!trimmed) {
      return <div key={idx} className="h-1.5" />;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
      const contenidoItem = trimmed.slice(2);
      return (
        <div key={idx} className="flex items-start gap-2 pl-0.5 leading-relaxed">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ds-petroleo-600)]" aria-hidden="true" />
          <div className="min-w-0 flex-1">{renderInlineMarkdown(contenidoItem)}</div>
        </div>
      );
    }
    return (
      <div key={idx} className="leading-relaxed">
        {renderInlineMarkdown(linea)}
      </div>
    );
  });
}

export function AsistenteLogisticoDrawer() {
  const router = useRouter();
  const pathname = usePathname();
  const { usuario, organizacionActiva } = useAutenticacion();

  const [montado, setMontado] = useState(false);
  const [estadoVista, setEstadoVista] = useState<EstadoVistaAsistente>('cerrado');
  const [estadoPublico, setEstadoPublico] = useState<EstadoAsistentePublico | null>(null);
  const [contextoVivo, setContextoVivo] = useState<ContextoEspacialVivo | null>(null);
  const [contextoConversacion, setContextoConversacion] = useState<ContextoConversacionDto>({});
  const [mensajes, setMensajes] = useState<MensajeAsistenteUi[]>([]);
  const [consultaInput, setConsultaInput] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [archivoPdfVisor, setArchivoPdfVisor] = useState<ArchivoPdfInfo | null>(null);
  const [tamanoVentana, setTamanoVentana] = useState<TamanoVentanaAsistente>('estandar');
  const [dimensionesCustom, setDimensionesCustom] = useState<{ ancho: number; alto: number }>({
    ancho: 400,
    alto: 600,
  });
  const [arrastrandoTamano, setArrastrandoTamano] = useState(false);

  const listaScrollRef = useRef<HTMLDivElement | null>(null);
  const usuarioLeyendoArribaRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const botonLauncherRef = useRef<HTMLButtonElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const asideVentanaRef = useRef<HTMLElement | null>(null);

  const claveSesion = useMemo(() => {
    if (!usuario?.id) return null;
    const orgId = organizacionActiva?.organizacionId || 'default';
    return `${PREFIJO_STORAGE}${usuario.id}_${orgId}`;
  }, [usuario?.id, organizacionActiva?.organizacionId]);

  useEffect(() => {
    setMontado(true);
    try {
      const guardado = localStorage.getItem('sgo_contexto_espacial_actual');
      if (guardado) {
        setContextoVivo(JSON.parse(guardado));
      }
    } catch {
      // Ignorar si no existe contexto previo
    }

    const manejarContexto = (ev: any) => {
      if (ev?.detail) {
        setContextoVivo(ev.detail);
      }
    };
    window.addEventListener('sgo-m03-contexto', manejarContexto);
    return () => window.removeEventListener('sgo-m03-contexto', manejarContexto);
  }, []);

  // Restaurar conversación de la sesión/organización actual o limpiar contexto sensible al cerrar sesión/cambiar org
  useEffect(() => {
    if (!montado) return;
    if (!claveSesion) {
      limpiarSesionesAsistenteStorage();
      setMensajes([]);
      setContextoConversacion({});
      setEstadoVista('cerrado');
      return;
    }

    limpiarSesionesAsistenteStorage(claveSesion);
    try {
      const raw = sessionStorage.getItem(claveSesion);
      if (raw) {
        const parsed = JSON.parse(raw);
        setMensajes(Array.isArray(parsed.mensajes) ? parsed.mensajes.slice(-30) : []);
        setContextoConversacion(parsed.contextoConversacion || {});
        if (parsed.estadoVista === 'abierto' || parsed.estadoVista === 'minimizado' || parsed.estadoVista === 'cerrado') {
          setEstadoVista(parsed.estadoVista);
        }
        if (
          parsed.tamanoVentana === 'compacto' ||
          parsed.tamanoVentana === 'estandar' ||
          parsed.tamanoVentana === 'ampliado' ||
          parsed.tamanoVentana === 'personalizado'
        ) {
          setTamanoVentana(parsed.tamanoVentana);
        }
        if (parsed.dimensionesCustom?.ancho && parsed.dimensionesCustom?.alto) {
          setDimensionesCustom({
            ancho: Number(parsed.dimensionesCustom.ancho) || 400,
            alto: Number(parsed.dimensionesCustom.alto) || 600,
          });
        }
      } else {
        setMensajes([]);
        setContextoConversacion({});
        setEstadoVista('cerrado');
        setTamanoVentana('estandar');
      }
    } catch {
      setMensajes([]);
      setContextoConversacion({});
    }
  }, [montado, claveSesion]);

  // Persistir estado de la conversación de manera acotada mientras dure la sesión activa
  useEffect(() => {
    if (!montado || !claveSesion) return;
    try {
      sessionStorage.setItem(
        claveSesion,
        JSON.stringify({
          estadoVista,
          tamanoVentana,
          dimensionesCustom,
          mensajes: mensajes.slice(-30),
          contextoConversacion,
        }),
      );
    } catch {
      // Ignorar límites de almacenamiento
    }
  }, [montado, claveSesion, estadoVista, tamanoVentana, dimensionesCustom, mensajes, contextoConversacion]);

  const cargarEstado = useCallback(async () => {
    try {
      const est = await ClienteApi.get<EstadoAsistentePublico>('/asistente-logistico/estado');
      setEstadoPublico(est);
    } catch {
      setEstadoPublico({
        disponible: true,
        iaActiva: false,
        tieneIaConfigurada: false,
        modoOperacion: 'deterministico_local',
        etiquetaEstadoIa: 'IA Inactiva · Modo local',
        etiquetaModeloEnUso: 'Consulta local · Sin IA externa',
        etiquetaModoVisible: 'IA inactiva · Solo lectura · Consulta local',
      });
    }
  }, []);

  useEffect(() => {
    if (estadoVista === 'abierto') {
      cargarEstado();
    }
  }, [estadoVista, cargarEstado]);

  // Desplazamiento inteligente: auto-scroll al final solo si el usuario no está leyendo mensajes anteriores
  useEffect(() => {
    if (estadoVista !== 'abierto') return;
    const el = listaScrollRef.current;
    if (!el || usuarioLeyendoArribaRef.current) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [mensajes, enviando, estadoVista]);

  // Gestión de foco al abrir y cierre accesible con Escape
  useEffect(() => {
    if (estadoVista === 'abierto') {
      const t = setTimeout(() => {
        textareaRef.current?.focus();
      }, 60);
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && !archivoPdfVisor) {
          e.preventDefault();
          setEstadoVista('cerrado');
          setTimeout(() => botonLauncherRef.current?.focus(), 40);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => {
        clearTimeout(t);
        window.removeEventListener('keydown', onKeyDown);
      };
    }
  }, [estadoVista, archivoPdfVisor]);

  const manejarScrollLista = () => {
    const el = listaScrollRef.current;
    if (!el) return;
    const distanciaFondo = el.scrollHeight - el.scrollTop - el.clientHeight;
    usuarioLeyendoArribaRef.current = distanciaFondo > 56;
  };

  const ajustarAlturaTextarea = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  };

  const cancelarConsultaEnVuelo = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setEnviando(false);
  };

  const nuevaConversacion = () => {
    cancelarConsultaEnVuelo();
    usuarioLeyendoArribaRef.current = false;
    setMensajes([]);
    setContextoConversacion({});
    textareaRef.current?.focus();
  };

  const enviarConsulta = async (textoPregunta?: string) => {
    const consulta = (textoPregunta ?? consultaInput).trim();
    if (!consulta || enviando) return;

    const msgUsuario: MensajeAsistenteUi = {
      id: `u-${Date.now()}`,
      role: 'user',
      contenido: consulta,
      fechaIso: new Date().toISOString(),
    };

    usuarioLeyendoArribaRef.current = false;
    setMensajes((prev) => [...prev, msgUsuario]);
    if (!textoPregunta) {
      setConsultaInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
    setEnviando(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const payloadContexto =
        pathname.startsWith('/inventario-deposito') && contextoVivo
          ? {
            almacenId: contextoVivo.almacenId || undefined,
            almacenCodigo: contextoVivo.almacenCodigo || undefined,
            almacenNombre: contextoVivo.almacenNombre || undefined,
            nivelEdificioId: contextoVivo.pisoId || undefined,
            pisoNumero: contextoVivo.pisoNumero || undefined,
            zonaId: contextoVivo.zonaId || undefined,
            zonaNombre: contextoVivo.zonaNombre || undefined,
            movimientoId: contextoVivo.ingresoId || undefined,
            numeroIngreso: contextoVivo.numeroIngreso || undefined,
          }
          : undefined;

      const historialReciente = mensajes.slice(-6).map((m) => ({
        role: m.role,
        content: m.contenido.slice(0, 1400),
      }));

      const res = await ClienteApi.post<RespuestaAsistenteApi>(
        '/asistente-logistico/consultar',
        {
          consulta,
          contextoEspacial: payloadContexto,
          contextoConversacion,
          historialReciente,
        },
        { signal: controller.signal },
      );

      if (res.contextoActualizado) {
        setContextoConversacion(res.contextoActualizado);
      }

      const detalleExpandible: DetalleCapacidadExpandible | null =
        res.datosEstructurados?.resumenCapacidadExpandible?.items?.length
          ? res.datosEstructurados.resumenCapacidadExpandible
          : null;

      const msgAsistente: MensajeAsistenteUi = {
        id: res.identificadorSolicitud || `a-${Date.now()}`,
        role: 'assistant',
        contenido: res.respuesta,
        claseConsulta: res.claseConsulta,
        modoRespuesta: res.modoRespuesta,
        proveedorUtilizado: res.proveedorUtilizado,
        nombreProveedorUtilizado: res.nombreProveedorUtilizado,
        modeloUtilizado: res.modeloUtilizado,
        etiquetaProveedorModelo:
          res.etiquetaProveedorModelo || res.etiquetaModoVisible || 'Consulta local · Sin IA externa',
        huboFailover: res.huboFailover,
        motivoRespaldo: res.motivoRespaldo,
        rechazadoPorSeguridad: res.rechazadoPorSeguridad,
        acciones: res.acciones || [],
        resumenCapacidadExpandible: detalleExpandible,
        fechaIso: new Date().toISOString(),
      };
      setMensajes((prev) => [...prev, msgAsistente]);
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setMensajes((prev) => [
          ...prev,
          {
            id: `cancel-${Date.now()}`,
            role: 'assistant',
            contenido: 'Consulta cancelada por el usuario.',
            etiquetaProveedorModelo: 'Consulta local · Sin IA externa',
            modoRespuesta: 'deterministico_local',
            fechaIso: new Date().toISOString(),
          },
        ]);
      } else {
        setMensajes((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            contenido:
              err?.message || 'No fue posible completar la consulta logística en este momento.',
            etiquetaProveedorModelo: 'Consulta local · Sin IA externa',
            modoRespuesta: 'deterministico_local',
            fechaIso: new Date().toISOString(),
          },
        ]);
      }
    } finally {
      abortControllerRef.current = null;
      setEnviando(false);
      cargarEstado();
    }
  };

  const ejecutarAccion = (acc: AccionAsistenteDto) => {
    if (acc.tipo === 'ver_mapa_m03' || acc.tipo === 'enfocar_zona_m03') {
      const enM03 = pathname.startsWith('/inventario-deposito');
      if (enM03) {
        if (acc.tipo === 'enfocar_zona_m03' && acc.zonaId) {
          window.dispatchEvent(
            new CustomEvent('sgo-asistente-accion-m03', {
              detail: {
                tipo: 'ver_zona',
                almacenId: acc.almacenId,
                zonaId: acc.zonaId,
              },
            }),
          );
          return;
        }
        if (acc.movimientoId) {
          window.dispatchEvent(
            new CustomEvent('sgo-asistente-accion-m03', {
              detail: {
                tipo: 'ver_en_plano',
                almacenId: acc.almacenId,
                movimientoId: acc.movimientoId,
              },
            }),
          );
          return;
        }
      }

      const qp = new URLSearchParams();
      if (acc.almacenId) qp.set('almacenId', acc.almacenId);
      if (acc.pisoNumero) qp.set('piso', String(acc.pisoNumero));
      if (acc.movimientoId) qp.set('movimientoId', acc.movimientoId);
      if (acc.zonaId) qp.set('zonaId', acc.zonaId);
      router.push(`/inventario-deposito${qp.toString() ? `?${qp.toString()}` : ''}`);
      return;
    }

    if (acc.tipo === 'abrir_expediente_m06') {
      const qp = new URLSearchParams();
      if (acc.expedienteId) {
        qp.set('expedienteId', acc.expedienteId);
        qp.set('accion', 'consultar');
      }
      if (acc.busqueda) qp.set('busqueda', acc.busqueda);
      router.push(`/archivo-documental${qp.toString() ? `?${qp.toString()}` : ''}`);
      return;
    }

    if (acc.tipo === 'abrir_pdf_m06' && acc.documentoId) {
      setArchivoPdfVisor({
        documentoId: acc.documentoId,
        nombreArchivo: acc.nombreArchivo || 'documento-expediente.pdf',
        versionArchivo: acc.versionArchivo || '1',
        tamanoBytes: acc.tamanoBytes,
      });
    }
  };

  const sugerenciasRapidas = [
    '¿Qué puedes hacer?',
    '¿Cuánto espacio queda libre?',
    'Buscar espacio continuo de 3 × 4 m',
  ];

  // Nunca renderizar antes de hidratar ni en rutas públicas sin usuario
  if (!montado || !usuario || pathname.startsWith('/iniciar-sesion')) {
    return null;
  }

  const etiquetaContextoChip = (() => {
    const partes: string[] = [];
    if (pathname.startsWith('/inventario-deposito') && contextoVivo?.almacenNombre) {
      partes.push(contextoVivo.almacenNombre);
      if (contextoVivo.pisoNumero) partes.push(`Piso ${contextoVivo.pisoNumero}`);
      if (contextoVivo.zonaNombre) partes.push(contextoVivo.zonaNombre);
    } else if (contextoConversacion.ultimoAlmacenNombre) {
      partes.push(contextoConversacion.ultimoAlmacenNombre);
      if (contextoConversacion.ultimoPisoNumero) {
        partes.push(`Piso ${contextoConversacion.ultimoPisoNumero}`);
      }
    }
    if (contextoConversacion.ultimoIngresoCodigo) {
      partes.push(`Ingreso ${contextoConversacion.ultimoIngresoCodigo}`);
    }
    return partes;
  })();

  const ultimoMsgAsistente = [...mensajes].reverse().find((m) => m.role === 'assistant') || null;
  const iaActivaLive = Boolean(estadoPublico?.iaActiva);
  const tieneErrorIaLive = Boolean(estadoPublico?.tieneCredencialesConError);
  const modeloConfiguradoRef = estadoPublico?.nombreProveedorActivo
    ? `${estadoPublico.nombreProveedorActivo}${estadoPublico.modeloActivo ? ` · ${estadoPublico.modeloActivo}` : ''}`
    : null;
  const etiquetaEstadoIaLive = iaActivaLive
    ? estadoPublico?.etiquetaEstadoIa || 'IA Activa'
    : tieneErrorIaLive
      ? estadoPublico?.etiquetaEstadoIa || 'IA Inactiva · Respaldo local'
      : estadoPublico?.etiquetaEstadoIa || 'IA Inactiva · Modo local';
  const modeloEnUsoLive = iaActivaLive
    ? ultimoMsgAsistente?.modoRespuesta === 'ia_asistida' && ultimoMsgAsistente.modeloUtilizado
      ? `${ultimoMsgAsistente.nombreProveedorUtilizado || estadoPublico?.nombreProveedorActivo || 'IA'} · ${ultimoMsgAsistente.modeloUtilizado}`
      : estadoPublico?.etiquetaModeloEnUso || modeloConfiguradoRef || 'IA externa activa'
    : estadoPublico?.etiquetaModeloEnUso ||
      (modeloConfiguradoRef
        ? `${modeloConfiguradoRef} (Inactiva → Consulta local)`
        : 'Consulta local · Sin IA externa');

  const dimVentanaActiva =
    tamanoVentana === 'personalizado'
      ? dimensionesCustom
      : DIMENSIONES_TAMANO_ASISTENTE[tamanoVentana];

  const seleccionarTamanoPreset = (nuevoTamano: 'compacto' | 'estandar' | 'ampliado') => {
    setTamanoVentana(nuevoTamano);
    setDimensionesCustom({
      ancho: DIMENSIONES_TAMANO_ASISTENTE[nuevoTamano].ancho,
      alto: DIMENSIONES_TAMANO_ASISTENTE[nuevoTamano].alto,
    });
  };

  const alternarTamanoVentana = () => {
    const orden: Array<'compacto' | 'estandar' | 'ampliado'> = ['compacto', 'estandar', 'ampliado'];
    const actual = tamanoVentana === 'personalizado' ? 'estandar' : tamanoVentana;
    const siguiente = orden[(orden.indexOf(actual) + 1) % orden.length];
    seleccionarTamanoPreset(siguiente);
  };

  const iniciarArrastreTamano = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || typeof window === 'undefined') return;
    e.preventDefault();
    const rect = asideVentanaRef.current?.getBoundingClientRect();
    const anchoInicial = rect?.width || dimVentanaActiva.ancho;
    const altoInicial = rect?.height || dimVentanaActiva.alto;
    const inicioX = e.clientX;
    const inicioY = e.clientY;
    setArrastrandoTamano(true);

    const alMover = (ev: PointerEvent) => {
      const maxW = Math.min(760, Math.max(360, window.innerWidth - 32));
      const maxH = Math.min(820, Math.max(460, window.innerHeight - 88));
      const nuevoW = Math.round(Math.max(340, Math.min(maxW, anchoInicial + (inicioX - ev.clientX))));
      const nuevoH = Math.round(Math.max(420, Math.min(maxH, altoInicial + (inicioY - ev.clientY))));
      setTamanoVentana('personalizado');
      setDimensionesCustom({ ancho: nuevoW, alto: nuevoH });
    };

    const alSoltar = () => {
      setArrastrandoTamano(false);
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alSoltar);
      window.removeEventListener('pointercancel', alSoltar);
    };

    window.addEventListener('pointermove', alMover);
    window.addEventListener('pointerup', alSoltar);
    window.addEventListener('pointercancel', alSoltar);
  };

  return (
    <>
      {createPortal(
        <>
          {/* ESTADO CERRADO: Launcher flotante global minimalista en esquina inferior derecha */}
          {estadoVista === 'cerrado' && (
            <button
              ref={botonLauncherRef}
              id="btnAbrirAsistenteLosAndes"
              type="button"
              data-testid="btn-abrir-asistente"
              data-estado-asistente="cerrado"
              onClick={() => setEstadoVista('abierto')}
              aria-label="Abrir Asistente Logístico Los Andes"
              aria-expanded={false}
              className="fixed bottom-4 right-4 z-[35] inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0f1d35] px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#162a4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ring)] dark:border-slate-700 dark:bg-[#0c4a6e] dark:hover:bg-[#0e5a7a]"
              style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
            >
              <MessageSquare className="h-4 w-4 text-[#efb151]" aria-hidden="true" />
              <span>Asistente</span>
            </button>
          )}

          {/* ESTADO MINIMIZADO: Burbuja flotante compacta que preserva la conversación activa */}
          {estadoVista === 'minimizado' && (
            <div
              data-testid="burbuja-asistente-minimizado"
              data-estado-asistente="minimizado"
              className="fixed bottom-4 right-4 z-[35] flex items-center gap-1 rounded-full border border-white/15 bg-[#0f1d35] p-1 pl-3 text-xs font-semibold text-white shadow-xl dark:border-slate-700 dark:bg-[#0c4a6e]"
              style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
            >
              <button
                id="btnRestaurarAsistenteMinimizado"
                type="button"
                data-testid="btn-restaurar-asistente"
                onClick={() => setEstadoVista('abierto')}
                aria-label="Expandir conversación del Asistente Logístico"
                className="inline-flex items-center gap-2 pr-1.5 py-1 text-left hover:opacity-90 focus-visible:outline-2 focus-visible:outline-white rounded-full"
              >
                {enviando ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#efb151]" aria-hidden="true" />
                ) : (
                  <Bot className="h-4 w-4 text-[#efb151]" aria-hidden="true" />
                )}
                <span>Asistente Los Andes</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                    iaActivaLive ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-slate-200'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      iaActivaLive ? 'bg-emerald-400' : tieneErrorIaLive ? 'bg-amber-400' : 'bg-sky-400'
                    }`}
                    aria-hidden="true"
                  />
                  {iaActivaLive ? 'IA Activa' : 'Local'}
                </span>
                {mensajes.length > 0 && (
                  <span className="ds-tabular rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-bold">
                    {mensajes.length}
                  </span>
                )}
                <ChevronUp className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="btn-cerrar-burbuja-minimizada"
                onClick={() => setEstadoVista('cerrado')}
                aria-label="Cerrar asistente minimizado"
                title="Cerrar"
                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* ESTADO ABIERTO: Ventana flotante minimalista redimensionable (Desktop/Tablet abajo derecha, Móvil bottom sheet) */}
          {estadoVista === 'abierto' && (
            <aside
              ref={asideVentanaRef}
              role="dialog"
              aria-modal="false"
              aria-label="Asistente Logístico Los Andes"
              data-testid="panel-asistente-los-andes"
              data-estado-asistente="abierto"
              data-tamano-asistente={tamanoVentana}
              className={`fixed bottom-2 inset-x-2 sm:inset-x-auto sm:bottom-4 sm:right-4 z-[45] flex h-[min(82dvh,600px)] sm:w-[min(var(--asistente-w,400px),calc(100vw-2rem))] sm:h-[min(var(--asistente-h,600px),calc(100vh-5.5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl ${
                arrastrandoTamano ? 'select-none transition-none' : 'transition-[box-shadow,border-color,width,height] duration-150'
              }`}
              style={
                {
                  marginBottom: 'env(safe-area-inset-bottom, 0px)',
                  '--asistente-w': `${dimVentanaActiva.ancho}px`,
                  '--asistente-h': `${dimVentanaActiva.alto}px`,
                } as React.CSSProperties
              }
            >
              {/* Borde interactivo superior izquierdo para redimensionar arrastrando (solo desktop/tablet) */}
              <button
                type="button"
                data-testid="handle-resize-asistente"
                onPointerDown={iniciarArrastreTamano}
                title="Arrastra para ajustar el tamaño de la ventana"
                aria-label="Arrastrar para cambiar el tamaño del asistente"
                className="hidden sm:flex absolute left-0 top-0 z-20 h-4 w-4 cursor-nwse-resize items-center justify-center rounded-tl-2xl text-white/55 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                <svg width="8" height="8" viewBox="0 0 8 8" fill="none" aria-hidden="true">
                  <path d="M1.5 6.5L6.5 1.5M1.5 3.5L3.5 1.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
                </svg>
              </button>

              {/* Encabezado corporativo */}
              <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0f1d35] px-4 py-3 text-white dark:bg-[#0b1322]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#efb151]">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-xs font-bold leading-tight text-white">
                      Asistente Logístico «Los Andes»
                    </h2>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          iaActivaLive ? 'bg-emerald-400' : tieneErrorIaLive ? 'bg-amber-400' : 'bg-sky-400'
                        }`}
                        aria-hidden="true"
                      />
                      <p
                        data-testid="badge-modo-asistente"
                        className="truncate text-[10px] text-slate-300"
                      >
                        {estadoPublico?.etiquetaModoVisible || 'En línea · Solo lectura operativa'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    id="btnLimpiarChatAsistente"
                    type="button"
                    data-testid="btn-limpiar-chat-asistente"
                    onClick={nuevaConversacion}
                    title="Nueva conversación"
                    aria-label="Nueva conversación"
                    className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    id="btnCambiarTamanoAsistente"
                    type="button"
                    data-testid="btn-cambiar-tamano-asistente"
                    onClick={alternarTamanoVentana}
                    title="Cambiar tamaño de ventana (Compacto / Estándar / Ampliado)"
                    aria-label="Cambiar tamaño de la ventana del asistente"
                    className="hidden sm:inline-flex rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
                  >
                    {tamanoVentana === 'ampliado' ? (
                      <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    id="btnMinimizarAsistente"
                    type="button"
                    data-testid="btn-minimizar-asistente"
                    onClick={() => setEstadoVista('minimizado')}
                    title="Minimizar"
                    aria-label="Minimizar asistente"
                    className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    id="btnCerrarAsistente"
                    type="button"
                    data-testid="btn-cerrar-asistente"
                    onClick={() => {
                      setEstadoVista('cerrado');
                      setTimeout(() => botonLauncherRef.current?.focus(), 40);
                    }}
                    title="Cerrar (Esc)"
                    aria-label="Cerrar asistente"
                    className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Barra transparente de modelo IA en uso, estado activo/inactivo y selector rápido de tamaño */}
              <div
                data-testid="barra-estado-modelo-ia"
                className="flex items-center justify-between gap-2 border-b border-border bg-muted/50 px-3.5 py-1.5 text-[11px] dark:bg-slate-900/80"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    data-testid="badge-estado-ia-activa"
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      iaActivaLive
                        ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200'
                        : tieneErrorIaLive
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200'
                          : 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        iaActivaLive ? 'bg-emerald-600 dark:bg-emerald-400' : tieneErrorIaLive ? 'bg-amber-600 dark:bg-amber-400' : 'bg-sky-600 dark:bg-sky-400'
                      }`}
                      aria-hidden="true"
                    />
                    {etiquetaEstadoIaLive}
                  </span>
                  <span
                    data-testid="texto-modelo-ia-en-uso"
                    title={`Modelo en uso: ${modeloEnUsoLive}`}
                    className="truncate font-medium text-foreground/90 ds-tabular"
                  >
                    {modeloEnUsoLive}
                  </span>
                </div>

                <div
                  role="group"
                  aria-label="Tamaño de ventana del asistente"
                  className="hidden sm:inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-border bg-background/80 p-0.5"
                >
                  {(['compacto', 'estandar', 'ampliado'] as const).map((preset) => {
                    const conf = DIMENSIONES_TAMANO_ASISTENTE[preset];
                    const activo = tamanoVentana === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        data-testid={`btn-tamano-${preset}`}
                        onClick={() => seleccionarTamanoPreset(preset)}
                        title={`Tamaño ${conf.etiqueta} (${conf.ancho}×${conf.alto} px)`}
                        aria-label={`Tamaño ${conf.etiqueta}`}
                        aria-pressed={activo}
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                          activo
                            ? 'bg-[#0f4c81] text-white dark:bg-[#0c4a6e]'
                            : 'text-foreground/75 hover:bg-muted hover:text-foreground'
                        }`}
                      >
                        {conf.sigla}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Barra discreta de contexto vivo (M03 o entidad en seguimiento) */}
              {etiquetaContextoChip.length > 0 && (
                <div
                  data-testid="chip-contexto-espacial-asistente"
                  className="flex flex-wrap items-center gap-1.5 border-b border-border bg-[var(--ds-petroleo-50)] px-3.5 py-1.5 text-[11px] text-[var(--ds-petroleo-800)] dark:bg-[#082032] dark:text-sky-200"
                >
                  <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {etiquetaContextoChip.map((item, i) => (
                    <span
                      key={i}
                      className="rounded border border-border/60 bg-background/80 px-1.5 py-0.5 font-medium ds-tabular"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              )}

              {/* Área de conversación */}
              <div
                ref={listaScrollRef}
                onScroll={manejarScrollLista}
                role="log"
                aria-live="polite"
                aria-relevant="additions"
                data-testid="mensajes-asistente-los-andes"
                className="flex-1 space-y-3 overflow-y-auto bg-[var(--ds-superficie-sutil)] p-3.5 text-[13px] dark:bg-[#0d1422]"
              >
                {mensajes.length === 0 ? (
                  <div className="space-y-3 rounded-xl border border-border bg-card p-3.5 shadow-2xs">
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Consulta en tiempo real ubicación de ingresos, saldos, salidas parciales,
                      capacidad libre por piso o zona y expedientes M06. Operación estrictamente en{' '}
                      <strong className="text-foreground">solo lectura</strong>.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {sugerenciasRapidas.map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => enviarConsulta(sug)}
                          className="rounded-lg border border-border bg-muted/60 px-2.5 py-1.5 text-left text-[11px] font-medium text-foreground transition-colors hover:border-[var(--color-acento)] hover:bg-[var(--color-acento-fondo)]"
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  mensajes.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'
                        }`}
                    >
                      <div
                        data-testid={
                          m.role === 'assistant'
                            ? 'burbuja-asistente-respuesta'
                            : 'burbuja-asistente-usuario'
                        }
                        className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs ${m.role === 'user'
                          ? 'bg-[#0f4c81] text-white shadow-xs dark:bg-[#1e3a61]'
                          : m.rechazadoPorSeguridad
                            ? 'border border-amber-300 bg-amber-50 text-amber-950 shadow-2xs dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100'
                            : 'border border-border bg-card text-foreground shadow-2xs'
                          }`}
                      >
                        {m.role === 'user' ? (
                          <div className="whitespace-pre-wrap leading-relaxed">{m.contenido}</div>
                        ) : (
                          <div className="space-y-1.5">{renderTextoFormateado(m.contenido)}</div>
                        )}

                        {/* Detalles expandibles discretos para métricas de capacidad */}
                        {m.role === 'assistant' && m.resumenCapacidadExpandible && (
                          <details className="mt-2.5 rounded-lg border border-border/80 bg-muted/40 px-2.5 py-1.5 text-[11px]">
                            <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-foreground">
                              <span>{m.resumenCapacidadExpandible.titulo}</span>
                              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                            </summary>
                            <div className="mt-2 space-y-1 border-t border-border/60 pt-1.5 ds-tabular">
                              {m.resumenCapacidadExpandible.items.map((it, idxIt) => (
                                <div key={idxIt} className="flex items-center justify-between gap-2">
                                  <span className="text-muted-foreground">{it.etiqueta}:</span>
                                  <span className="font-semibold text-foreground">{it.valor}</span>
                                </div>
                              ))}
                            </div>
                          </details>
                        )}

                        {/* Botones de acción contextual hacia M03 / M06 / PDF */}
                        {m.acciones && m.acciones.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-border/70 pt-2">
                            {m.acciones.map((acc, idx) => (
                              <button
                                key={`${m.id}-acc-${idx}`}
                                type="button"
                                data-testid={`btn-accion-asistente-${acc.tipo}`}
                                onClick={() => ejecutarAccion(acc)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--ds-petroleo-700)]/25 bg-[var(--ds-petroleo-50)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ds-petroleo-800)] transition-colors hover:bg-[var(--ds-petroleo-100)] dark:border-sky-800/50 dark:bg-sky-950/40 dark:text-sky-200 dark:hover:bg-sky-900/50"
                              >
                                {acc.tipo === 'ver_mapa_m03' && <MapPin className="h-3 w-3" aria-hidden="true" />}
                                {acc.tipo === 'enfocar_zona_m03' && <LocateFixed className="h-3 w-3" aria-hidden="true" />}
                                {acc.tipo === 'abrir_expediente_m06' && <ExternalLink className="h-3 w-3" aria-hidden="true" />}
                                {acc.tipo === 'abrir_pdf_m06' && <FileText className="h-3 w-3" aria-hidden="true" />}
                                <span>{acc.etiqueta}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Insignia obligatoria de transparencia de proveedor y modelo real utilizado */}
                        {m.role === 'assistant' && m.etiquetaProveedorModelo && (
                          <div className="mt-2 border-t border-border/60 pt-1.5">
                            <div
                              data-testid="badge-proveedor-modelo-mensaje"
                              className={`inline-flex items-center gap-1.5 text-[10px] font-semibold ${m.modoRespuesta === 'ia_asistida'
                                ? 'text-[var(--ds-petroleo-700)] dark:text-sky-300'
                                : 'text-muted-foreground'
                                }`}
                            >
                              {m.modoRespuesta === 'ia_asistida' ? (
                                <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                              ) : (
                                <Cpu className="h-3 w-3 shrink-0" aria-hidden="true" />
                              )}
                              <span>{m.etiquetaProveedorModelo}</span>
                            </div>
                            {m.motivoRespaldo && m.modoRespuesta === 'deterministico_local' && (
                              <p
                                data-testid="nota-respaldo-mensaje"
                                className="mt-0.5 text-[10px] leading-snug text-muted-foreground"
                              >
                                {m.motivoRespaldo}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}

                {/* Estado cargando sutil con cancelación segura */}
                {enviando && (
                  <div
                    data-testid="indicador-carga-asistente"
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs text-muted-foreground shadow-2xs"
                  >
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--color-acento)]" aria-hidden="true" />
                      <span>Procesando consulta...</span>
                    </div>
                    <button
                      type="button"
                      data-testid="btn-cancelar-consulta-asistente"
                      onClick={cancelarConsultaEnVuelo}
                      aria-label="Cancelar consulta en curso"
                      className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-[10px] font-semibold text-foreground hover:bg-muted"
                    >
                      <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                      Cancelar
                    </button>
                  </div>
                )}
              </div>

              {/* Entrada multilínea accesible (Enter envía, Shift+Enter inserta salto de línea) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  enviarConsulta();
                }}
                className="border-t border-border bg-card p-3"
              >
                <div className="flex items-end gap-2">
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    data-testid="input-consulta-asistente"
                    aria-label="Escribe tu consulta logística"
                    value={consultaInput}
                    onChange={(e) => {
                      setConsultaInput(e.target.value);
                      ajustarAlturaTextarea(e.target);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        enviarConsulta();
                      }
                    }}
                    placeholder="Pregunta sobre ingresos, pisos, zonas o expedientes..."
                    disabled={enviando}
                    className="min-h-[38px] max-h-24 flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-[var(--color-acento)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    data-testid="btn-enviar-asistente"
                    disabled={enviando || !consultaInput.trim()}
                    aria-label="Enviar consulta"
                    title="Enviar (Enter)"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0f4c81] text-white transition-colors hover:bg-[#0a3958] disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="mt-1 hidden sm:flex items-center justify-between px-0.5 text-[10px] text-muted-foreground">
                  <span>Enter para enviar · Shift+Enter nueva línea</span>
                  <span>Solo lectura</span>
                </div>
              </form>
            </aside>
          )}
        </>,
        document.body,
      )}

      {/* Visor PDF directo desde acciones del asistente */}
      <VisorPdfModal
        abierto={Boolean(archivoPdfVisor)}
        archivo={archivoPdfVisor}
        onCerrar={() => setArchivoPdfVisor(null)}
      />
    </>
  );
}
