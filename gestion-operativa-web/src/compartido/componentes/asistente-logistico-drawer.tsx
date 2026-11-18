'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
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
  ShieldCheck,
  Loader2,
  LocateFixed,
} from 'lucide-react';
import { ClienteApi } from '@/compartido/cliente-api';
import { VisorPdfModal, ArchivoPdfInfo } from '@/compartido/componentes/visor-pdf-modal';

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

interface MensajeAsistenteUi {
  id: string;
  role: 'user' | 'assistant';
  contenido: string;
  etiquetaModo?: string;
  modoRespuesta?: 'ia_asistida' | 'deterministico_local';
  rechazadoPorSeguridad?: boolean;
  acciones?: AccionAsistenteDto[];
  fechaIso: string;
}

interface EstadoAsistentePublico {
  disponible: boolean;
  tieneIaConfigurada: boolean;
  modoOperacion: 'ia_asistida' | 'deterministico_local';
  etiquetaModoVisible: string;
}

interface RespuestaAsistenteApi {
  ok: boolean;
  rechazadoPorSeguridad: boolean;
  modoRespuesta: 'ia_asistida' | 'deterministico_local';
  etiquetaModoVisible: string;
  respuesta: string;
  herramientasEjecutadas: string[];
  acciones: AccionAsistenteDto[];
}

function renderTextoFormateado(texto: string) {
  const lineas = texto.split('\n');
  return lineas.map((linea, idx) => {
    const partes = linea.split(/(\*\*[^*]+\*\*)/g);
    const nodos = partes.map((parte, j) => {
      if (parte.startsWith('**') && parte.endsWith('**')) {
        return (
          <strong key={j} className="font-semibold text-slate-900">
            {parte.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={j}>{parte}</React.Fragment>;
    });
    if (!linea.trim()) {
      return <div key={idx} className="h-1.5" />;
    }
    return (
      <div key={idx} className="leading-relaxed">
        {nodos}
      </div>
    );
  });
}

export function AsistenteLogisticoDrawer() {
  const router = useRouter();
  const pathname = usePathname();

  const [montado, setMontado] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [estadoPublico, setEstadoPublico] = useState<EstadoAsistentePublico | null>(null);
  const [contextoVivo, setContextoVivo] = useState<ContextoEspacialVivo | null>(null);
  const [mensajes, setMensajes] = useState<MensajeAsistenteUi[]>([]);
  const [consultaInput, setConsultaInput] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [archivoPdfVisor, setArchivoPdfVisor] = useState<ArchivoPdfInfo | null>(null);

  const finListaRef = useRef<HTMLDivElement | null>(null);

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

  const cargarEstado = useCallback(async () => {
    try {
      const est = await ClienteApi.get<EstadoAsistentePublico>('/asistente-logistico/estado');
      setEstadoPublico(est);
    } catch {
      setEstadoPublico({
        disponible: true,
        tieneIaConfigurada: false,
        modoOperacion: 'deterministico_local',
        etiquetaModoVisible: 'Modo estructurado local',
      });
    }
  }, []);

  useEffect(() => {
    if (abierto) {
      cargarEstado();
    }
  }, [abierto, cargarEstado]);

  useEffect(() => {
    if (abierto) {
      finListaRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [mensajes, abierto]);

  const enviarConsulta = async (textoPregunta?: string) => {
    const consulta = (textoPregunta ?? consultaInput).trim();
    if (!consulta || enviando) return;

    const msgUsuario: MensajeAsistenteUi = {
      id: `u-${Date.now()}`,
      role: 'user',
      contenido: consulta,
      fechaIso: new Date().toISOString(),
    };

    setMensajes((prev) => [...prev, msgUsuario]);
    if (!textoPregunta) {
      setConsultaInput('');
    }
    setEnviando(true);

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

      const historialReciente = mensajes.slice(-4).map((m) => ({
        role: m.role,
        content: m.contenido,
      }));

      const res = await ClienteApi.post<RespuestaAsistenteApi>('/asistente-logistico/consultar', {
        consulta,
        contextoEspacial: payloadContexto,
        historialReciente,
      });

      const msgAsistente: MensajeAsistenteUi = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        contenido: res.respuesta,
        etiquetaModo: res.etiquetaModoVisible,
        modoRespuesta: res.modoRespuesta,
        rechazadoPorSeguridad: res.rechazadoPorSeguridad,
        acciones: res.acciones || [],
        fechaIso: new Date().toISOString(),
      };
      setMensajes((prev) => [...prev, msgAsistente]);
    } catch (err: any) {
      setMensajes((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          contenido:
            err?.message ||
            'No fue posible completar la consulta logística en este momento.',
          etiquetaModo: 'Modo estructurado local',
          modoRespuesta: 'deterministico_local',
          fechaIso: new Date().toISOString(),
        },
      ]);
    } finally {
      setEnviando(false);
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
    'Capacidad total del complejo actual',
    'Estado de Estiba Sup. SC',
    'Buscar espacio continuo de 3 x 4 m',
  ];

  return (
    <>
      {/* Botón en barra superior de cabecera (M00–M08) */}
      <button
        id="btnAbrirAsistenteLosAndes"
        type="button"
        data-testid="btn-abrir-asistente"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-label="Abrir Asistente Logístico Los Andes"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
          abierto
            ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
        }`}
      >
        <Bot className="h-4 w-4 text-indigo-600" />
        <span className="hidden sm:inline">Asistente</span>
      </button>

      {/* Drawer lateral colapsable NO bloqueante montado en body via portal */}
      {montado &&
        abierto &&
        createPortal(
          <aside
            data-testid="panel-asistente-los-andes"
            aria-label="Asistente Logístico Los Andes"
            className="fixed bottom-3 right-3 top-16 z-40 flex w-[395px] max-w-[92vw] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Cabecera del asistente */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-200">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-xs font-bold leading-tight">
                    Asistente Logístico «Los Andes»
                  </h2>
                  <p
                    data-testid="badge-modo-asistente"
                    className="mt-0.5 text-[10px] text-slate-300"
                  >
                    {estadoPublico?.etiquetaModoVisible || 'Solo lectura · Modo estructurado local'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  id="btnLimpiarChatAsistente"
                  type="button"
                  data-testid="btn-limpiar-chat-asistente"
                  onClick={() => setMensajes([])}
                  title="Limpiar conversación"
                  aria-label="Limpiar conversación"
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  data-testid="btn-cerrar-asistente"
                  onClick={() => setAbierto(false)}
                  title="Cerrar asistente"
                  aria-label="Cerrar asistente"
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Contexto espacial sincronizado desde M03 */}
            {pathname.startsWith('/inventario-deposito') && contextoVivo?.almacenNombre && (
              <div
                data-testid="chip-contexto-espacial-asistente"
                className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-indigo-50/70 px-3.5 py-2 text-[11px] text-indigo-900"
              >
                <Compass className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                <span className="font-semibold">{contextoVivo.almacenNombre}</span>
                {contextoVivo.pisoNumero && (
                  <span className="rounded bg-white px-1.5 py-0.5 font-medium text-slate-700 border border-indigo-100">
                    Piso {contextoVivo.pisoNumero}
                  </span>
                )}
                {contextoVivo.zonaNombre && (
                  <span className="rounded bg-white px-1.5 py-0.5 font-medium text-indigo-800 border border-indigo-200">
                    {contextoVivo.zonaNombre}
                  </span>
                )}
              </div>
            )}

            {/* Historial de mensajes */}
            <div
              data-testid="mensajes-asistente-los-andes"
              className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-3.5 text-xs"
            >
              {mensajes.length === 0 ? (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <div className="flex items-start gap-2 text-slate-700">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <p className="leading-relaxed">
                      Consulte ubicaciones activas o históricas, saldos, capacidad real CAD vs{' '}
                      <strong>0,25 m²</strong>, búsqueda de espacios continuos, expedientes M06 o PDFs.
                      Opera exclusivamente en <strong>solo lectura</strong>.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Consultas rápidas:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {sugerenciasRapidas.map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => enviarConsulta(sug)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                mensajes.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      data-testid={m.role === 'assistant' ? 'burbuja-asistente-respuesta' : 'burbuja-asistente-usuario'}
                      className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                        m.role === 'user'
                          ? 'bg-slate-900 text-white'
                          : m.rechazadoPorSeguridad
                          ? 'border border-amber-300 bg-amber-50 text-amber-950'
                          : 'border border-slate-200 bg-white text-slate-800'
                      }`}
                    >
                      {m.role === 'user' ? (
                        <span>{m.contenido}</span>
                      ) : (
                        <div className="space-y-1">{renderTextoFormateado(m.contenido)}</div>
                      )}

                      {m.role === 'assistant' && m.etiquetaModo && (
                        <div className="mt-2 border-t border-slate-100 pt-1 text-[10px] font-medium text-slate-400">
                          {m.etiquetaModo}
                        </div>
                      )}

                      {m.acciones && m.acciones.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                          {m.acciones.map((acc, idx) => (
                            <button
                              key={`${m.id}-acc-${idx}`}
                              type="button"
                              data-testid={`btn-accion-asistente-${acc.tipo}`}
                              onClick={() => ejecutarAccion(acc)}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100"
                            >
                              {acc.tipo === 'ver_mapa_m03' && <MapPin className="h-3 w-3" />}
                              {acc.tipo === 'enfocar_zona_m03' && <LocateFixed className="h-3 w-3" />}
                              {acc.tipo === 'abrir_expediente_m06' && <ExternalLink className="h-3 w-3" />}
                              {acc.tipo === 'abrir_pdf_m06' && <FileText className="h-3 w-3" />}
                              <span>{acc.etiqueta}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {enviando && (
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 shadow-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                  <span>Consultando datos reales verificados...</span>
                </div>
              )}
              <div ref={finListaRef} />
            </div>

            {/* Formulario de entrada */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                enviarConsulta();
              }}
              className="border-t border-slate-200 bg-white p-3"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  data-testid="input-consulta-asistente"
                  value={consultaInput}
                  onChange={(e) => setConsultaInput(e.target.value)}
                  placeholder="Consulte ingreso, espacio continuo, zona o PDF..."
                  disabled={enviando}
                  className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  data-testid="btn-enviar-asistente"
                  disabled={enviando || !consultaInput.trim()}
                  aria-label="Enviar consulta"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          </aside>,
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
