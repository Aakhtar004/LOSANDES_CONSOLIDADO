'use client';

import React, { useEffect, useState, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { ClienteApi } from '@/compartido/cliente-api';
import {
  Boxes,
  ArrowLeft,
  Plus,
  Save,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Maximize2,
  Minimize2,
  RotateCw,
  Trash2,
  Eye,
  Box,
  Compass,
  Grid,
  ShieldCheck,
  Building,
  Info,
  Check,
  X,
  Sparkles,
  Sliders,
  FileCheck2,
  Table,
  Cpu,
} from 'lucide-react';

interface AlmacenItem {
  id: string;
  codigo: string;
  nombre: string;
  direccion: string | null;
}

interface NivelEdificioItem {
  id: string;
  codigo: string;
  nombre: string;
}

interface NivelPlanoItem {
  id: string;
  nivelEdificioId: string;
  elevacionM: number;
  alturaLibreM: number;
  contorno: { x: number; y: number }[];
  cargaMaximaKg: number | null;
}

interface ZonaItem {
  id: string;
  codigo: string;
  nombre: string;
  finalidad: string;
}

interface EstanteriaItem {
  id: string;
  codigo: string;
  nombre: string;
}

interface ElementoPlano {
  id?: string;
  nivelEdificioId: string;
  tipo: 'zona' | 'ubicacion' | 'estanteria' | 'muro' | 'puerta' | 'columna' | 'escalera' | 'vacio' | 'anotacion';
  zonaId?: string;
  ubicacionId?: string;
  estanteriaId?: string;
  etiqueta?: string;
  poligono: { x: number; y: number }[];
  cotaZM: number;
  alturaM?: number;
  rotacionGrados: number;
  apariencia?: Record<string, any>;
}

interface VersionPlano {
  id: string;
  almacenId: string;
  numeroRevision: number;
  estado: 'borrador' | 'publicado' | 'archivado';
  observaciones: string | null;
  informeValidacion: any | null;
  fechaPublicacion: string | null;
}

interface PlanoCompleto {
  versionPlano: VersionPlano;
  almacen: AlmacenItem;
  nivelesEdificio: NivelEdificioItem[];
  nivelesPlano: NivelPlanoItem[];
  zonas: ZonaItem[];
  estanterias: EstanteriaItem[];
  ubicaciones: any[];
  elementos: ElementoPlano[];
}

export default function PaginaEditorPlano() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const almacenIdParam = searchParams.get('almacenId');

  const [almacenes, setAlmacenes] = useState<AlmacenItem[]>([]);
  const [almacenSeleccionadoId, setAlmacenSeleccionadoId] = useState<string>(almacenIdParam || '');
  const [versiones, setVersiones] = useState<VersionPlano[]>([]);
  const [versionSeleccionadaId, setVersionSeleccionadaId] = useState<string>('');

  const [plano, setPlano] = useState<PlanoCompleto | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // Modo de visualización: 2D cenital o 3D isométrico
  const [modoVista, setModoVista] = useState<'2d' | '3d'>('2d');
  const [nivelActivoId, setNivelActivoId] = useState<string>('');

  // Herramienta activa
  const [herramientaActiva, setHerramientaActiva] = useState<'select' | 'zona' | 'estanteria' | 'puerta' | 'columna'>('select');
  const [elementoSeleccionadoIdx, setElementoSeleccionadoIdx] = useState<number | null>(null);

  // Zoom & Pan
  const [zoom, setZoom] = useState(12); // pixeles por metro
  const [pan, setPan] = useState({ x: 80, y: 80 });
  const [estaArrastrandoPan, setEstaArrastrandoPan] = useState(false);
  const [posicionInicioPan, setPosicionInicioPan] = useState({ x: 0, y: 0 });

  // Modales
  const [modalValidacionAbierto, setModalValidacionAbierto] = useState(false);
  const [informeValidacion, setInformeValidacion] = useState<any | null>(null);
  const [modalMatrizAbierto, setModalMatrizAbierto] = useState(false);
  const [modalNuevaRevisionAbierto, setModalNuevaRevisionAbierto] = useState(false);
  const [modalCrearZonaAbierto, setModalCrearZonaAbierto] = useState(false);
  const [modalCrearEstanteriaAbierto, setModalCrearEstanteriaAbierto] = useState(false);

  // Formulario matriz ubicaciones
  const [matrizZonaId, setMatrizZonaId] = useState('');
  const [matrizEstanteriaId, setMatrizEstanteriaId] = useState('');
  const [matrizPrefijo, setMatrizPrefijo] = useState('');
  const [matrizColumnas, setMatrizColumnas] = useState(5);
  const [matrizNiveles, setMatrizNiveles] = useState(4);
  const [generandoMatriz, setGenerandoMatriz] = useState(false);

  // Formulario nueva zona
  const [nuevaZonaCodigo, setNuevaZonaCodigo] = useState('');
  const [nuevaZonaNombre, setNuevaZonaNombre] = useState('');
  const [nuevaZonaFinalidad, setNuevaZonaFinalidad] = useState<'almacenamiento' | 'recepcion' | 'despacho' | 'inspeccion' | 'inmovilizacion'>('almacenamiento');

  // Formulario nueva estantería
  const [nuevaEstCodigo, setNuevaEstCodigo] = useState('');
  const [nuevaEstNombre, setNuevaEstNombre] = useState('');

  // 1. Cargar Almacenes
  useEffect(() => {
    const cargar = async () => {
      try {
        const alms = await ClienteApi.get<AlmacenItem[]>('/almacenes');
        setAlmacenes(alms || []);
        if (alms && alms.length > 0) {
          const actual = alms.find((a) => a.id === almacenIdParam) || alms[0];
          setAlmacenSeleccionadoId(actual.id);
        }
      } catch (err: any) {
        setMensajeError(err.message || 'Error cargando almacenes');
      }
    };
    cargar();
  }, [almacenIdParam]);

  // 2. Cargar Versiones del Almacén Seleccionado
  useEffect(() => {
    if (!almacenSeleccionadoId) return;

    const cargarVersiones = async () => {
      try {
        const data = await ClienteApi.get<VersionPlano[]>(`/almacenes/${almacenSeleccionadoId}/planos`);
        setVersiones(data || []);
        if (data && data.length > 0) {
          // Seleccionar el borrador más reciente o el publicado
          setVersionSeleccionadaId(data[0].id);
        } else {
          // Crear automáticamente la primera versión borrador
          const nueva = await ClienteApi.post<VersionPlano>(`/almacenes/${almacenSeleccionadoId}/planos`, {
            observaciones: 'Versión inicial de plano',
          });
          setVersiones([nueva]);
          setVersionSeleccionadaId(nueva.id);
        }
      } catch (err: any) {
        setMensajeError(err.message);
      }
    };
    cargarVersiones();
  }, [almacenSeleccionadoId]);

  // 3. Cargar Detalle Completo del Plano
  const cargarPlano = async (vId: string) => {
    if (!vId) return;
    setCargando(true);
    try {
      const data = await ClienteApi.get<PlanoCompleto>(`/planos/${vId}`);
      setPlano(data);
      if (data.nivelesEdificio.length > 0) {
        setNivelActivoId(data.nivelesEdificio[0].id);
      }
    } catch (err: any) {
      setMensajeError(err.message || 'Error cargando plano');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (versionSeleccionadaId) {
      cargarPlano(versionSeleccionadaId);
    }
  }, [versionSeleccionadaId]);

  // Guardar Cambios (Sincronizar)
  const guardarCambios = async () => {
    if (!plano) return;
    setGuardando(true);
    setMensajeExito(null);
    setMensajeError(null);

    try {
      const dto = {
        nivelesPlanos: plano.nivelesPlano.map((np) => ({
          nivelEdificioId: np.nivelEdificioId,
          elevacionM: np.elevacionM,
          alturaLibreM: np.alturaLibreM,
          contorno: np.contorno,
          cargaMaximaKg: np.cargaMaximaKg || undefined,
        })),
        elementos: plano.elementos.map((el) => ({
          id: el.id,
          nivelEdificioId: el.nivelEdificioId,
          tipo: el.tipo,
          zonaId: el.zonaId,
          ubicacionId: el.ubicacionId,
          estanteriaId: el.estanteriaId,
          etiqueta: el.etiqueta,
          poligono: el.poligono,
          cotaZM: el.cotaZM,
          alturaM: el.alturaM,
          rotacionGrados: el.rotacionGrados,
          apariencia: el.apariencia,
        })),
        observaciones: plano.versionPlano.observaciones || undefined,
      };

      const actualizado = await ClienteApi.put<PlanoCompleto>(`/planos/${plano.versionPlano.id}`, dto);
      setPlano(actualizado);
      setMensajeExito('Plano guardado exitosamente.');
      setTimeout(() => setMensajeExito(null), 4000);
    } catch (err: any) {
      setMensajeError(err.message || 'Error guardando plano');
    } finally {
      setGuardando(false);
    }
  };

  // Validar Geometría del Plano
  const validarGeometria = async () => {
    if (!plano) return;
    try {
      const inf = await ClienteApi.post<any>(`/planos/${plano.versionPlano.id}/validar`, {});
      setInformeValidacion(inf);
      setModalValidacionAbierto(true);
    } catch (err: any) {
      setMensajeError(err.message || 'Error validando geometría');
    }
  };

  // Publicar Plano
  const publicarPlano = async () => {
    if (!plano) return;
    setGuardando(true);
    setMensajeError(null);

    try {
      const pub = await ClienteApi.post<VersionPlano>(`/planos/${plano.versionPlano.id}/publicar`, {});
      setMensajeExito(`¡Plano publicado exitosamente como Revisión #${pub.numeroRevision}!`);
      setModalValidacionAbierto(false);
      cargarPlano(plano.versionPlano.id);
    } catch (err: any) {
      setMensajeError(err.message || 'Error publicando plano');
    } finally {
      setGuardando(false);
    }
  };

  // Crear Nueva Revisión
  const crearNuevaRevision = async () => {
    if (!almacenSeleccionadoId) return;
    try {
      const nueva = await ClienteApi.post<VersionPlano>(`/almacenes/${almacenSeleccionadoId}/planos`, {
        observaciones: 'Nueva revisión de plano',
      });
      setVersiones([nueva, ...versiones]);
      setVersionSeleccionadaId(nueva.id);
      setModalNuevaRevisionAbierto(false);
    } catch (err: any) {
      setMensajeError(err.message);
    }
  };

  // Crear Zona
  const crearZona = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevaZonaCodigo.trim() || !nuevaZonaNombre.trim()) return;
    try {
      const z = await ClienteApi.post<ZonaItem>(`/almacenes/${almacenSeleccionadoId}/zonas`, {
        codigo: nuevaZonaCodigo.toUpperCase().trim(),
        nombre: nuevaZonaNombre.trim(),
        finalidad: nuevaZonaFinalidad,
      });
      if (plano) {
        setPlano({ ...plano, zonas: [...plano.zonas, z] });
      }
      setModalCrearZonaAbierto(false);
      setNuevaZonaCodigo('');
      setNuevaZonaNombre('');
    } catch (err: any) {
      setMensajeError(err.message);
    }
  };

  // Crear Estantería
  const crearEstanteria = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevaEstCodigo.trim() || !nuevaEstNombre.trim()) return;
    try {
      const est = await ClienteApi.post<EstanteriaItem>(`/almacenes/${almacenSeleccionadoId}/estanterias`, {
        codigo: nuevaEstCodigo.toUpperCase().trim(),
        nombre: nuevaEstNombre.trim(),
      });
      if (plano) {
        setPlano({ ...plano, estanterias: [...plano.estanterias, est] });
      }
      setModalCrearEstanteriaAbierto(false);
      setNuevaEstCodigo('');
      setNuevaEstNombre('');
    } catch (err: any) {
      setMensajeError(err.message);
    }
  };

  // Generar Matriz de Ubicaciones
  const generarMatrizUbicaciones = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matrizZonaId || !matrizPrefijo.trim()) return;
    setGenerandoMatriz(true);
    try {
      const ubs = await ClienteApi.post<any[]>(`/almacenes/${almacenSeleccionadoId}/ubicaciones/generar-matriz`, {
        zonaId: matrizZonaId,
        estanteriaId: matrizEstanteriaId || undefined,
        prefijoCodigo: matrizPrefijo.toUpperCase().trim(),
        numeroColumnas: Number(matrizColumnas),
        numeroNiveles: Number(matrizNiveles),
      });
      setMensajeExito(`¡Se generaron ${ubs.length} ubicaciones estándar exitosamente!`);
      setModalMatrizAbierto(false);
    } catch (err: any) {
      setMensajeError(err.message || 'Error generando matriz de ubicaciones');
    } finally {
      setGenerandoMatriz(false);
    }
  };

  // Agregar elemento rápido al canvas
  const agregarElementoCanvas = (tipo: 'zona' | 'estanteria' | 'puerta' | 'columna') => {
    if (!plano || !nivelActivoId) return;
    if (plano.versionPlano.estado !== 'borrador') {
      setMensajeError('No se puede editar un plano publicado');
      return;
    }

    let nuevoEl: ElementoPlano;
    const x = 10 + Math.random() * 20;
    const y = 10 + Math.random() * 15;

    if (tipo === 'zona') {
      const zonaObj = plano.zonas[0];
      nuevoEl = {
        nivelEdificioId: nivelActivoId,
        tipo: 'zona',
        zonaId: zonaObj ? zonaObj.id : undefined,
        etiqueta: zonaObj ? `Zona ${zonaObj.codigo}` : 'Nueva Zona',
        poligono: [
          { x, y },
          { x: x + 25, y },
          { x: x + 25, y: y + 20 },
          { x, y: y + 20 },
        ],
        cotaZM: 0,
        alturaM: 8.5,
        rotacionGrados: 0,
        apariencia: { color: '#10B981', opacidad: 0.35, finalidad: 'almacenamiento' },
      };
    } else if (tipo === 'estanteria') {
      const estObj = plano.estanterias[0];
      nuevoEl = {
        nivelEdificioId: nivelActivoId,
        tipo: 'estanteria',
        estanteriaId: estObj ? estObj.id : undefined,
        etiqueta: estObj ? `Rack ${estObj.codigo}` : 'Rack Industrial',
        poligono: [
          { x, y },
          { x: x + 12, y },
          { x: x + 12, y: y + 2.5 },
          { x, y: y + 2.5 },
        ],
        cotaZM: 0,
        alturaM: 6.0,
        rotacionGrados: 0,
        apariencia: { color: '#F59E0B', columnas: 5, niveles: 4 },
      };
    } else if (tipo === 'puerta') {
      nuevoEl = {
        nivelEdificioId: nivelActivoId,
        tipo: 'puerta',
        etiqueta: 'Muelle de Carga',
        poligono: [
          { x: 0, y: 10 },
          { x: 1, y: 10 },
          { x: 1, y: 15 },
          { x: 0, y: 15 },
        ],
        cotaZM: 0,
        alturaM: 4.5,
        rotacionGrados: 0,
        apariencia: { color: '#6366F1', tipo: 'muelle' },
      };
    } else {
      nuevoEl = {
        nivelEdificioId: nivelActivoId,
        tipo: 'columna',
        etiqueta: 'Columna Estructural',
        poligono: [
          { x, y },
          { x: x + 1, y },
          { x: x + 1, y: y + 1 },
          { x, y: y + 1 },
        ],
        cotaZM: 0,
        alturaM: 8.5,
        rotacionGrados: 0,
        apariencia: { color: '#64748B' },
      };
    }

    const nuevosElementos = [...plano.elementos, nuevoEl];
    setPlano({ ...plano, elementos: nuevosElementos });
    setElementoSeleccionadoIdx(nuevosElementos.length - 1);
    setHerramientaActiva('select');
  };

  // Eliminar elemento seleccionado
  const eliminarElementoSeleccionado = () => {
    if (!plano || elementoSeleccionadoIdx === null) return;
    if (plano.versionPlano.estado !== 'borrador') return;
    const filtrados = plano.elementos.filter((_, i) => i !== elementoSeleccionadoIdx);
    setPlano({ ...plano, elementos: filtrados });
    setElementoSeleccionadoIdx(null);
  };

  // Manejo de Pan
  const onMouseDownCanvas = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget || e.button === 1 || e.shiftKey) {
      setEstaArrastrandoPan(true);
      setPosicionInicioPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const onMouseMoveCanvas = (e: React.MouseEvent) => {
    if (estaArrastrandoPan) {
      setPan({ x: e.clientX - posicionInicioPan.x, y: e.clientY - posicionInicioPan.y });
    }
  };

  const onMouseUpCanvas = () => {
    setEstaArrastrandoPan(false);
  };

  const nivelActualPlano = plano?.nivelesPlano.find((n) => n.nivelEdificioId === nivelActivoId) || plano?.nivelesPlano[0];
  const contornoNivel = nivelActualPlano?.contorno || [
    { x: 0, y: 0 },
    { x: 80, y: 0 },
    { x: 80, y: 50 },
    { x: 0, y: 50 },
  ];

  const elementoSeleccionado = elementoSeleccionadoIdx !== null && plano ? plano.elementos[elementoSeleccionadoIdx] : null;

  if (cargando) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="text-sm font-semibold text-slate-500">Cargando editor de distribución espacial...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-5rem)] flex-col -m-6 overflow-hidden bg-slate-950 text-slate-100">
      {/* 1. BARRA SUPERIOR DE CONTROL */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900/90 px-4 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Link
            href="/inventario-deposito"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="flex items-center gap-2 border-r border-slate-800 pr-3">
            <Boxes className="h-5 w-5 text-blue-500" />
            <select
              value={almacenSeleccionadoId}
              onChange={(e) => setAlmacenSeleccionadoId(e.target.value)}
              className="bg-transparent text-sm font-bold text-white focus:outline-none cursor-pointer"
            >
              {almacenes.map((a) => (
                <option key={a.id} value={a.id} className="bg-slate-900 text-white">
                  [{a.codigo}] {a.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={versionSeleccionadaId}
              onChange={(e) => setVersionSeleccionadaId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200 focus:outline-none"
            >
              {versiones.map((v) => (
                <option key={v.id} value={v.id}>
                  Rev. #{v.numeroRevision} ({v.estado.toUpperCase()})
                </option>
              ))}
            </select>

            <button
              onClick={() => setModalNuevaRevisionAbierto(true)}
              title="Crear Nueva Revisión de Plano"
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white transition"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>

            {plano && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  plano.versionPlano.estado === 'publicado'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}
              >
                {plano.versionPlano.estado === 'publicado' ? (
                  <>
                    <ShieldCheck className="h-3 w-3" />
                    <span>Publicado Inmutable</span>
                  </>
                ) : (
                  <>
                    <Sliders className="h-3 w-3" />
                    <span>Borrador Editable</span>
                  </>
                )}
              </span>
            )}
          </div>
        </div>

        {/* Notificaciones de éxito / error */}
        {mensajeExito && (
          <div className="flex items-center gap-1.5 rounded-lg bg-emerald-950/80 border border-emerald-500/40 px-3 py-1 text-xs text-emerald-300">
            <Check className="h-3.5 w-3.5" />
            <span>{mensajeExito}</span>
          </div>
        )}
        {mensajeError && (
          <div className="flex items-center gap-1.5 rounded-lg bg-red-950/80 border border-red-500/40 px-3 py-1 text-xs text-red-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{mensajeError}</span>
          </div>
        )}

        {/* Acciones principales */}
        <div className="flex items-center gap-2">
          {/* Conmutador 2D / 3D */}
          <div className="flex rounded-xl bg-slate-800 p-0.5 border border-slate-700">
            <button
              onClick={() => setModoVista('2d')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                modoVista === '2d' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>2D Cenital</span>
            </button>
            <button
              onClick={() => setModoVista('3d')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                modoVista === '3d' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              <span>3D Isométrico</span>
            </button>
          </div>

          {plano?.versionPlano.estado === 'borrador' && (
            <>
              <button
                onClick={guardarCambios}
                disabled={guardando}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5 text-blue-400" />
                <span>Guardar</span>
              </button>

              <button
                onClick={validarGeometria}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition"
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                <span>Validar</span>
              </button>

              <button
                onClick={validarGeometria}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-blue-600/30 hover:bg-blue-500 transition"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Publicar Plano</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* 2. ÁREA DE TRABAJO PRINCIPAL */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* BARRA LATERAL DE HERRAMIENTAS IZQUIERDA */}
        <aside className="flex w-14 shrink-0 flex-col items-center gap-3 border-r border-slate-800 bg-slate-900/95 py-4">
          <button
            onClick={() => setHerramientaActiva('select')}
            title="Seleccionar y Mover Elemento"
            className={`rounded-xl p-2.5 transition ${
              herramientaActiva === 'select'
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Compass className="h-5 w-5" />
          </button>

          {plano?.versionPlano.estado === 'borrador' && (
            <>
              <div className="h-px w-8 bg-slate-800 my-1" />

              <button
                onClick={() => agregarElementoCanvas('zona')}
                title="Colocar Zona de Almacenamiento / Operativa"
                className="rounded-xl p-2.5 text-emerald-400 hover:bg-emerald-950/50 transition hover:scale-105"
              >
                <Layers className="h-5 w-5" />
              </button>

              <button
                onClick={() => agregarElementoCanvas('estanteria')}
                title="Colocar Rack / Estantería Industrial"
                className="rounded-xl p-2.5 text-amber-400 hover:bg-amber-950/50 transition hover:scale-105"
              >
                <Boxes className="h-5 w-5" />
              </button>

              <button
                onClick={() => agregarElementoCanvas('puerta')}
                title="Colocar Muelle de Carga / Puerta"
                className="rounded-xl p-2.5 text-indigo-400 hover:bg-indigo-950/50 transition hover:scale-105"
              >
                <Building className="h-5 w-5" />
              </button>

              <button
                onClick={() => agregarElementoCanvas('columna')}
                title="Colocar Columna Estructural"
                className="rounded-xl p-2.5 text-slate-400 hover:bg-slate-800 transition hover:scale-105"
              >
                <Box className="h-5 w-5" />
              </button>

              <div className="h-px w-8 bg-slate-800 my-1" />

              <button
                onClick={() => setModalMatrizAbierto(true)}
                title="Generador de Matriz de Ubicaciones"
                className="rounded-xl p-2.5 text-purple-400 hover:bg-purple-950/50 transition hover:scale-105"
              >
                <Table className="h-5 w-5" />
              </button>
            </>
          )}

          <div className="mt-auto flex flex-col gap-2">
            <button
              onClick={() => setZoom((z) => Math.min(z + 3, 30))}
              title="Acercar Zoom"
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(z - 3, 5))}
              title="Alejar Zoom"
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <Minimize2 className="h-4 w-4" />
            </button>
            <button
              onClick={() => {
                setZoom(12);
                setPan({ x: 80, y: 80 });
              }}
              title="Restablecer Vista"
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <RotateCw className="h-4 w-4" />
            </button>
          </div>
        </aside>

        {/* CANVAS INTERACTIVO CENTRAL */}
        <div
          className="flex-1 overflow-hidden relative cursor-crosshair select-none bg-slate-950"
          onMouseDown={onMouseDownCanvas}
          onMouseMove={onMouseMoveCanvas}
          onMouseUp={onMouseUpCanvas}
        >
          {/* RULERS & GRID */}
          <svg className="w-full h-full absolute inset-0">
            <defs>
              <pattern id="grid-pattern" width={zoom} height={zoom} patternUnits="userSpaceOnUse">
                <path d={`M ${zoom} 0 L 0 0 0 ${zoom}`} fill="none" stroke="#1e293b" strokeWidth="0.5" />
              </pattern>
              <pattern id="grid-major" width={zoom * 5} height={zoom * 5} patternUnits="userSpaceOnUse">
                <rect width={zoom * 5} height={zoom * 5} fill="url(#grid-pattern)" />
                <path d={`M ${zoom * 5} 0 L 0 0 0 ${zoom * 5}`} fill="none" stroke="#334155" strokeWidth="1" />
              </pattern>
            </defs>

            <rect width="100%" height="100%" fill="url(#grid-major)" />

            {/* GRUPO TRANSFORMADO CON PAN Y ZOOM */}
            <g transform={`translate(${pan.x}, ${pan.y})`}>
              {modoVista === '2d' ? (
                /* === RENDER 2D CENITAL === */
                <>
                  {/* 1. Contorno Perimetral del Almacén */}
                  {contornoNivel.length >= 3 && (
                    <polygon
                      points={contornoNivel.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
                      fill="#0f172a"
                      stroke="#3b82f6"
                      strokeWidth="3"
                      strokeDasharray="6 4"
                      className="transition-all"
                    />
                  )}

                  {/* Cotas Métricas Perimetrales */}
                  {contornoNivel.length >= 3 && (
                    <g className="text-[10px] fill-slate-400 font-mono">
                      <text x="5" y="-8">
                        0m ──────── Ancho: 80m ──────── 80m
                      </text>
                      <text x="-35" y="25" transform="rotate(-90 -35 25)">
                        Largo: 50m
                      </text>
                    </g>
                  )}

                  {/* 2. Zonas Operativas */}
                  {plano?.elementos
                    .filter((e) => e.tipo === 'zona')
                    .map((el, idx) => {
                      const esSeleccionado = elementoSeleccionadoIdx === idx;
                      const pts = el.poligono.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ');
                      const centroX = (el.poligono.reduce((acc, p) => acc + p.x, 0) / el.poligono.length) * zoom;
                      const centroY = (el.poligono.reduce((acc, p) => acc + p.y, 0) / el.poligono.length) * zoom;

                      return (
                        <g
                          key={idx}
                          onClick={(e) => {
                            e.stopPropagation();
                            setElementoSeleccionadoIdx(idx);
                          }}
                          className="cursor-pointer"
                        >
                          <polygon
                            points={pts}
                            fill={el.apariencia?.color || '#10b981'}
                            fillOpacity={el.apariencia?.opacidad || 0.35}
                            stroke={esSeleccionado ? '#ffffff' : el.apariencia?.color || '#10b981'}
                            strokeWidth={esSeleccionado ? 3 : 1.5}
                            className="transition hover:fill-opacity-50"
                          />
                          <text
                            x={centroX}
                            y={centroY}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fill="#ffffff"
                            fontSize="11"
                            fontWeight="bold"
                            className="pointer-events-none drop-shadow"
                          >
                            {el.etiqueta || 'Zona'}
                          </text>
                        </g>
                      );
                    })}

                  {/* 3. Estanterías / Racks */}
                  {plano?.elementos
                    .filter((e) => e.tipo === 'estanteria')
                    .map((el, idx) => {
                      const realIdx = plano.elementos.indexOf(el);
                      const esSeleccionado = elementoSeleccionadoIdx === realIdx;
                      const pts = el.poligono.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ');
                      const minX = Math.min(...el.poligono.map((p) => p.x)) * zoom;
                      const minY = Math.min(...el.poligono.map((p) => p.y)) * zoom;
                      const maxX = Math.max(...el.poligono.map((p) => p.x)) * zoom;
                      const maxY = Math.max(...el.poligono.map((p) => p.y)) * zoom;
                      const w = maxX - minX;
                      const h = maxY - minY;
                      const cols = el.apariencia?.columnas || 5;

                      return (
                        <g
                          key={realIdx}
                          onClick={(e) => {
                            e.stopPropagation();
                            setElementoSeleccionadoIdx(realIdx);
                          }}
                          className="cursor-pointer"
                        >
                          <polygon
                            points={pts}
                            fill="#d97706"
                            fillOpacity="0.8"
                            stroke={esSeleccionado ? '#ffffff' : '#f59e0b'}
                            strokeWidth={esSeleccionado ? 3 : 1.5}
                          />

                          {/* Subdivisión de Bahías del Rack */}
                          {Array.from({ length: cols - 1 }).map((_, cIdx) => {
                            const segX = minX + (w / cols) * (cIdx + 1);
                            return (
                              <line
                                key={cIdx}
                                x1={segX}
                                y1={minY}
                                x2={segX}
                                y2={maxY}
                                stroke="#78350f"
                                strokeWidth="1"
                                strokeDasharray="2 2"
                              />
                            );
                          })}

                          <text
                            x={minX + w / 2}
                            y={minY + h / 2}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fill="#ffffff"
                            fontSize="10"
                            fontWeight="bold"
                            className="pointer-events-none drop-shadow"
                          >
                            {el.etiqueta || 'Rack'}
                          </text>
                        </g>
                      );
                    })}

                  {/* 4. Elementos Arquitectónicos (Puertas, Columnas, etc.) */}
                  {plano?.elementos
                    .filter((e) => !['zona', 'estanteria'].includes(e.tipo))
                    .map((el, idx) => {
                      const realIdx = plano.elementos.indexOf(el);
                      const esSeleccionado = elementoSeleccionadoIdx === realIdx;
                      const pts = el.poligono.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ');
                      const centroX = (el.poligono.reduce((acc, p) => acc + p.x, 0) / el.poligono.length) * zoom;
                      const centroY = (el.poligono.reduce((acc, p) => acc + p.y, 0) / el.poligono.length) * zoom;

                      return (
                        <g
                          key={realIdx}
                          onClick={(e) => {
                            e.stopPropagation();
                            setElementoSeleccionadoIdx(realIdx);
                          }}
                          className="cursor-pointer"
                        >
                          <polygon
                            points={pts}
                            fill={el.apariencia?.color || '#6366f1'}
                            fillOpacity="0.9"
                            stroke={esSeleccionado ? '#ffffff' : '#4338ca'}
                            strokeWidth={esSeleccionado ? 2.5 : 1}
                          />
                          <text
                            x={centroX}
                            y={centroY}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fill="#ffffff"
                            fontSize="9"
                            className="pointer-events-none drop-shadow"
                          >
                            {el.etiqueta || el.tipo}
                          </text>
                        </g>
                      );
                    })}
                </>
              ) : (
                /* === RENDER 3D ISOMÉTRICO (PROYECCIÓN AXONOMÉTRICA 2.5D) === */
                <g transform="scale(1, 0.58) rotate(-30)">
                  {/* Piso 3D */}
                  {contornoNivel.length >= 3 && (
                    <polygon
                      points={contornoNivel.map((p) => `${p.x * zoom * 1.4},${p.y * zoom * 1.4}`).join(' ')}
                      fill="#0f172a"
                      stroke="#3b82f6"
                      strokeWidth="3"
                    />
                  )}

                  {/* Zonas proyectadas */}
                  {plano?.elementos
                    .filter((e) => e.tipo === 'zona')
                    .map((el, idx) => {
                      const pts = el.poligono.map((p) => `${p.x * zoom * 1.4},${p.y * zoom * 1.4}`).join(' ');
                      return (
                        <polygon
                          key={idx}
                          points={pts}
                          fill={el.apariencia?.color || '#10b981'}
                          fillOpacity="0.35"
                          stroke={el.apariencia?.color || '#10b981'}
                          strokeWidth="1.5"
                        />
                      );
                    })}

                  {/* Racks 3D con extrusión vertical */}
                  {plano?.elementos
                    .filter((e) => e.tipo === 'estanteria')
                    .map((el, idx) => {
                      const basePts = el.poligono.map((p) => ({ x: p.x * zoom * 1.4, y: p.y * zoom * 1.4 }));
                      const hOffset = (el.alturaM || 6.0) * zoom * 1.2;
                      const topPts = basePts.map((p) => ({ x: p.x, y: p.y - hOffset }));

                      return (
                        <g key={idx}>
                          {/* Caras laterales extruidas */}
                          <polygon
                            points={`${basePts[0].x},${basePts[0].y} ${basePts[1].x},${basePts[1].y} ${topPts[1].x},${topPts[1].y} ${topPts[0].x},${topPts[0].y}`}
                            fill="#b45309"
                            stroke="#78350f"
                            strokeWidth="1"
                          />
                          <polygon
                            points={`${basePts[1].x},${basePts[1].y} ${basePts[2].x},${basePts[2].y} ${topPts[2].x},${topPts[2].y} ${topPts[1].x},${topPts[1].y}`}
                            fill="#92400e"
                            stroke="#78350f"
                            strokeWidth="1"
                          />
                          {/* Techo del rack */}
                          <polygon
                            points={topPts.map((p) => `${p.x},${p.y}`).join(' ')}
                            fill="#f59e0b"
                            stroke="#b45309"
                            strokeWidth="1.5"
                          />
                        </g>
                      );
                    })}
                </g>
              )}
            </g>
          </svg>

          {/* HUD de coordenadas y escala inferior */}
          <div className="absolute bottom-4 left-4 flex items-center gap-3 rounded-xl bg-slate-900/80 px-3 py-1.5 text-xs text-slate-400 backdrop-blur-md border border-slate-800">
            <span>Escala: {zoom} px/m</span>
            <span>·</span>
            <span>Nivel: {plano?.nivelesEdificio.find((n) => n.id === nivelActivoId)?.nombre || 'Planta General'}</span>
            <span>·</span>
            <span>Elementos: {plano?.elementos.length || 0}</span>
          </div>
        </div>

        {/* 3. PANEL LATERAL DERECHO (INSPECTOR DE PROPIEDADES & ESTADÍSTICAS) */}
        <aside className="w-80 shrink-0 border-l border-slate-800 bg-slate-900 flex flex-col overflow-y-auto">
          {elementoSeleccionado ? (
            /* INSPECTOR DE ELEMENTO SELECCIONADO */
            <div className="p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-3 w-3 rounded-full ${
                      elementoSeleccionado.tipo === 'zona'
                        ? 'bg-emerald-500'
                        : elementoSeleccionado.tipo === 'estanteria'
                        ? 'bg-amber-500'
                        : 'bg-indigo-500'
                    }`}
                  />
                  <h3 className="text-sm font-bold text-white uppercase">{elementoSeleccionado.tipo}</h3>
                </div>
                {plano?.versionPlano.estado === 'borrador' && (
                  <button
                    onClick={eliminarElementoSeleccionado}
                    className="rounded-lg p-1 text-red-400 hover:bg-red-950/40 hover:text-red-300 transition"
                    title="Eliminar elemento"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase">Etiqueta / Nombre</label>
                <input
                  type="text"
                  disabled={plano?.versionPlano.estado !== 'borrador'}
                  value={elementoSeleccionado.etiqueta || ''}
                  onChange={(e) => {
                    const nuevos = [...plano!.elementos];
                    nuevos[elementoSeleccionadoIdx!].etiqueta = e.target.value;
                    setPlano({ ...plano!, elementos: nuevos });
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              {elementoSeleccionado.tipo === 'zona' && (
                <div>
                  <label className="text-[11px] font-semibold text-slate-400 uppercase">Vincular a Zona</label>
                  <select
                    disabled={plano?.versionPlano.estado !== 'borrador'}
                    value={elementoSeleccionado.zonaId || ''}
                    onChange={(e) => {
                      const nuevos = [...plano!.elementos];
                      nuevos[elementoSeleccionadoIdx!].zonaId = e.target.value || undefined;
                      setPlano({ ...plano!, elementos: nuevos });
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">Seleccione Zona...</option>
                    {plano?.zonas.map((z) => (
                      <option key={z.id} value={z.id}>
                        [{z.codigo}] {z.nombre} ({z.finalidad})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {elementoSeleccionado.tipo === 'estanteria' && (
                <>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 uppercase">Vincular a Rack</label>
                    <select
                      disabled={plano?.versionPlano.estado !== 'borrador'}
                      value={elementoSeleccionado.estanteriaId || ''}
                      onChange={(e) => {
                        const nuevos = [...plano!.elementos];
                        nuevos[elementoSeleccionadoIdx!].estanteriaId = e.target.value || undefined;
                        setPlano({ ...plano!, elementos: nuevos });
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                    >
                      <option value="">Seleccione Rack...</option>
                      {plano?.estanterias.map((est) => (
                        <option key={est.id} value={est.id}>
                          [{est.codigo}] {est.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 uppercase">Columnas / Bahías</label>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        disabled={plano?.versionPlano.estado !== 'borrador'}
                        value={elementoSeleccionado.apariencia?.columnas || 5}
                        onChange={(e) => {
                          const nuevos = [...plano!.elementos];
                          nuevos[elementoSeleccionadoIdx!].apariencia = {
                            ...nuevos[elementoSeleccionadoIdx!].apariencia,
                            columnas: Number(e.target.value),
                          };
                          setPlano({ ...plano!, elementos: nuevos });
                        }}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 uppercase">Niveles Verticales</label>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        disabled={plano?.versionPlano.estado !== 'borrador'}
                        value={elementoSeleccionado.apariencia?.niveles || 4}
                        onChange={(e) => {
                          const nuevos = [...plano!.elementos];
                          nuevos[elementoSeleccionadoIdx!].apariencia = {
                            ...nuevos[elementoSeleccionadoIdx!].apariencia,
                            niveles: Number(e.target.value),
                          };
                          setPlano({ ...plano!, elementos: nuevos });
                        }}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase">Altura Libre (m)</label>
                <input
                  type="number"
                  step="0.5"
                  disabled={plano?.versionPlano.estado !== 'borrador'}
                  value={elementoSeleccionado.alturaM || 6.0}
                  onChange={(e) => {
                    const nuevos = [...plano!.elementos];
                    nuevos[elementoSeleccionadoIdx!].alturaM = Number(e.target.value);
                    setPlano({ ...plano!, elementos: nuevos });
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="rounded-xl bg-slate-800/60 p-3 border border-slate-800 text-xs text-slate-400">
                <p className="font-semibold text-slate-300">Vértices Geométricos (m):</p>
                <div className="mt-1.5 font-mono text-[10px] space-y-0.5">
                  {elementoSeleccionado.poligono.map((p, i) => (
                    <div key={i}>
                      P{i + 1}: (X: {p.x.toFixed(2)}m, Y: {p.y.toFixed(2)}m)
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* RESUMEN DE ZONAS, RACKS Y ESTADÍSTICAS GLOBALES */
            <div className="p-4 space-y-5">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Zonas Registradas ({plano?.zonas.length || 0})</h3>
                  <button
                    onClick={() => setModalCrearZonaAbierto(true)}
                    className="text-xs font-semibold text-blue-400 hover:text-blue-300"
                  >
                    + Zona
                  </button>
                </div>
                <div className="mt-2 space-y-1.5">
                  {plano?.zonas.map((z) => (
                    <div key={z.id} className="flex items-center justify-between rounded-lg bg-slate-800/80 px-2.5 py-1.5 text-xs">
                      <span className="font-mono font-bold text-emerald-400">[{z.codigo}]</span>
                      <span className="truncate text-slate-300">{z.nombre}</span>
                      <span className="text-[10px] uppercase text-slate-500">{z.finalidad}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Estanterías / Racks ({plano?.estanterias.length || 0})</h3>
                  <button
                    onClick={() => setModalCrearEstanteriaAbierto(true)}
                    className="text-xs font-semibold text-blue-400 hover:text-blue-300"
                  >
                    + Rack
                  </button>
                </div>
                <div className="mt-2 space-y-1.5">
                  {plano?.estanterias.map((est) => (
                    <div key={est.id} className="flex items-center justify-between rounded-lg bg-slate-800/80 px-2.5 py-1.5 text-xs">
                      <span className="font-mono font-bold text-amber-400">[{est.codigo}]</span>
                      <span className="truncate text-slate-300">{est.nombre}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tarjeta de Métricas Espaciales */}
              <div className="rounded-2xl bg-slate-800/50 p-4 border border-slate-800 space-y-2.5">
                <h4 className="text-xs font-bold text-white uppercase flex items-center gap-1.5">
                  <Cpu className="h-3.5 w-3.5 text-blue-400" />
                  <span>Capacidad y Espacio</span>
                </h4>

                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">Área Perimetral:</span>
                  <span className="font-mono font-semibold text-white">4,000.00 m²</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">Altura Libre:</span>
                  <span className="font-mono font-semibold text-white">8.50 m</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">Volumen Útil:</span>
                  <span className="font-mono font-semibold text-white">34,000 m³</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">Racks en Planta:</span>
                  <span className="font-mono font-semibold text-amber-400">
                    {plano?.elementos.filter((e) => e.tipo === 'estanteria').length || 0}
                  </span>
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* MODAL DE VALIDACIÓN Y PUBLICACIÓN DE PLANO */}
      {modalValidacionAbierto && informeValidacion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-5 w-5 text-blue-500" />
                <h2 className="text-base font-bold text-white">Informe de Validación Geométrica</h2>
              </div>
              <button
                onClick={() => setModalValidacionAbierto(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div
                className={`flex items-center gap-3 rounded-xl p-3.5 border ${
                  informeValidacion.resultado === 'valido'
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                    : 'bg-red-950/60 border-red-500/40 text-red-300'
                }`}
              >
                {informeValidacion.resultado === 'valido' ? (
                  <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="h-6 w-6 text-red-400 shrink-0" />
                )}
                <div>
                  <p className="text-sm font-bold">
                    {informeValidacion.resultado === 'valido'
                      ? 'Geometría Espacial Válida para Publicación'
                      : 'Se encontraron inconsistencias espaciales'}
                  </p>
                  <p className="text-xs opacity-80">
                    {informeValidacion.resultado === 'valido'
                      ? 'Todos los elementos cumplen con límites perimetrales y no presentan colisiones.'
                      : 'Corrija los errores listados antes de proceder a la publicación inmutable.'}
                  </p>
                </div>
              </div>

              {/* Estadísticas de validación */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-800 p-3">
                  <span className="text-slate-400">Área Total:</span>
                  <p className="text-sm font-bold font-mono text-white">
                    {informeValidacion.estadisticas.areaTotalPlanoM2} m²
                  </p>
                </div>
                <div className="rounded-xl bg-slate-800 p-3">
                  <span className="text-slate-400">Ocupación:</span>
                  <p className="text-sm font-bold font-mono text-emerald-400">
                    {informeValidacion.estadisticas.porcentajeOcupacion}%
                  </p>
                </div>
              </div>

              {/* Lista de Errores si existen */}
              {informeValidacion.errores.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-red-400 uppercase">Errores detectados:</h4>
                  {informeValidacion.errores.map((err: any, i: number) => (
                    <div key={i} className="rounded-lg bg-red-950/40 border border-red-500/30 p-2.5 text-xs text-red-300">
                      [{err.codigo}] {err.mensaje}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => setModalValidacionAbierto(false)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                Cerrar
              </button>
              {informeValidacion.resultado === 'valido' && (
                <button
                  type="button"
                  onClick={publicarPlano}
                  disabled={guardando}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/30 hover:bg-blue-500"
                >
                  {guardando ? 'Publicando...' : 'Confirmar y Publicar Plano'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL GENERADOR DE MATRIZ DE UBICACIONES */}
      {modalMatrizAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Table className="h-5 w-5 text-purple-400" />
                <h2 className="text-base font-bold text-white">Generador de Matriz de Ubicaciones</h2>
              </div>
              <button
                onClick={() => setModalMatrizAbierto(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <form onSubmit={generarMatrizUbicaciones} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300">Zona de Almacenamiento *</label>
                <select
                  required
                  value={matrizZonaId}
                  onChange={(e) => {
                    setMatrizZonaId(e.target.value);
                    const z = plano?.zonas.find((x) => x.id === e.target.value);
                    if (z) setMatrizPrefijo(z.codigo);
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:outline-none"
                >
                  <option value="">Seleccione Zona...</option>
                  {plano?.zonas.map((z) => (
                    <option key={z.id} value={z.id}>
                      [{z.codigo}] {z.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300">Rack / Estantería (Opcional)</label>
                <select
                  value={matrizEstanteriaId}
                  onChange={(e) => {
                    setMatrizEstanteriaId(e.target.value);
                    const est = plano?.estanterias.find((x) => x.id === e.target.value);
                    if (est && matrizPrefijo) setMatrizPrefijo(`${matrizPrefijo}-${est.codigo}`);
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:outline-none"
                >
                  <option value="">Ninguno / Almacenamiento de piso</option>
                  {plano?.estanterias.map((est) => (
                    <option key={est.id} value={est.id}>
                      [{est.codigo}] {est.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300">Prefijo de Código *</label>
                <input
                  type="text"
                  required
                  placeholder="ZON-A-EST01"
                  value={matrizPrefijo}
                  onChange={(e) => setMatrizPrefijo(e.target.value.toUpperCase())}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-mono uppercase text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300">Columnas / Bahías</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={matrizColumnas}
                    onChange={(e) => setMatrizColumnas(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-300">Niveles Verticales</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={matrizNiveles}
                    onChange={(e) => setMatrizNiveles(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-purple-950/30 border border-purple-500/30 p-3 text-xs text-purple-300">
                Se generarán automáticamente <span className="font-bold text-white">{matrizColumnas * matrizNiveles}</span> ubicaciones estándar (Ej: {matrizPrefijo || 'COD'}-N01-C01 ... {matrizPrefijo || 'COD'}-N{String(matrizNiveles).padStart(2,'0')}-C{String(matrizColumnas).padStart(2,'0')}).
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalMatrizAbierto(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={generandoMatriz}
                  className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-purple-600/30 hover:bg-purple-500"
                >
                  {generandoMatriz ? 'Generando...' : 'Generar Ubicaciones'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CREAR ZONA */}
      {modalCrearZonaAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-base font-bold text-white border-b border-slate-800 pb-3">Nueva Zona Operativa</h2>
            <form onSubmit={crearZona} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300">Código de Zona *</label>
                <input
                  type="text"
                  required
                  placeholder="ZON-ALM-B"
                  value={nuevaZonaCodigo}
                  onChange={(e) => setNuevaZonaCodigo(e.target.value.toUpperCase())}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-mono uppercase text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300">Nombre de la Zona *</label>
                <input
                  type="text"
                  required
                  placeholder="Almacenamiento Productos Secos"
                  value={nuevaZonaNombre}
                  onChange={(e) => setNuevaZonaNombre(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300">Finalidad Operativa</label>
                <select
                  value={nuevaZonaFinalidad}
                  onChange={(e) => setNuevaZonaFinalidad(e.target.value as any)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:outline-none"
                >
                  <option value="almacenamiento">Almacenamiento General</option>
                  <option value="recepcion">Recepción y Descarga</option>
                  <option value="despacho">Despacho y Preparación</option>
                  <option value="inspeccion">Inspección Técnica</option>
                  <option value="inmovilizacion">Inmovilizado / Cuarentena</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalCrearZonaAbierto(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-emerald-600/30 hover:bg-emerald-500"
                >
                  Guardar Zona
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CREAR ESTANTERIA */}
      {modalCrearEstanteriaAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-base font-bold text-white border-b border-slate-800 pb-3">Nuevo Rack / Estantería</h2>
            <form onSubmit={crearEstanteria} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300">Código de Estantería *</label>
                <input
                  type="text"
                  required
                  placeholder="RACK-03"
                  value={nuevaEstCodigo}
                  onChange={(e) => setNuevaEstCodigo(e.target.value.toUpperCase())}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-mono uppercase text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300">Nombre del Rack *</label>
                <input
                  type="text"
                  required
                  placeholder="Estantería de Paletización R-03"
                  value={nuevaEstNombre}
                  onChange={(e) => setNuevaEstNombre(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalCrearEstanteriaAbierto(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-amber-600/30 hover:bg-amber-500"
                >
                  Guardar Rack
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL NUEVA REVISIÓN */}
      {modalNuevaRevisionAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-base font-bold text-white border-b border-slate-800 pb-3">Nueva Revisión de Plano</h2>
            <p className="mt-3 text-xs text-slate-400 leading-relaxed">
              Se creará un nuevo borrador mutable con el siguiente número de revisión consecutivo. Podrá modelar y validar geometrías libremente.
            </p>
            <div className="mt-6 flex justify-end gap-3 border-t border-slate-800 pt-3">
              <button
                onClick={() => setModalNuevaRevisionAbierto(false)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                onClick={crearNuevaRevision}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/30 hover:bg-blue-500"
              >
                Crear Borrador
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
