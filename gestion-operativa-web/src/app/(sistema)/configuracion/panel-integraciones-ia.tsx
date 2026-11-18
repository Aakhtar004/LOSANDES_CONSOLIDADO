'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Sparkles,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  RefreshCw,
  Cpu,
  ShieldCheck,
  ShieldAlert,
  Save,
  Trash2,
  Play,
  Zap,
  Plus,
  ArrowUp,
  ArrowDown,
  Pause,
  Gauge,
  Activity,
  History,
  Layers,
  Info,
  GripVertical,
} from 'lucide-react';
import { ClienteApi } from '@/compartido/cliente-api';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';

export type CodigoProveedorIa = 'google' | 'openai' | 'anthropic';
export type FuncionalidadIa = 'chatbot' | 'extraccion_m06';
export type PestanaIa = 'credenciales' | 'modelos' | 'prioridades' | 'limites' | 'auditoria';

export interface ModeloIaDisponible {
  id: string;
  nombre: string;
  proveedor: CodigoProveedorIa;
  soportaExtraccionEstructurada: boolean;
  soportaDocumentos: boolean;
  soportaTexto?: boolean;
  soportaHerramientas?: boolean;
  soportaRespuestasEstructuradas?: boolean;
  limiteContextoTokens?: number | null;
  estadoObsolescencia?: 'activo' | 'heredado' | 'obsoleto';
  costoEntradaPorMillonUsd?: number | null;
  costoSalidaPorMillonUsd?: number | null;
  recomendado?: boolean;
  descripcion?: string;
}

export interface LimitesCredencialIa {
  presupuestoMaximoUsd?: number | null;
  limiteDiarioSolicitudes?: number | null;
  limiteMensualSolicitudes?: number | null;
  solicitudesMaximasTotal?: number | null;
  tokensMaximosTotal?: number | null;
  umbralAdvertenciaPorcentaje?: number | null;
  paradaEstrictaPresupuesto?: boolean;
  enfriamientoSegundosRateLimit?: number;
}

export interface ConsumoCredencialIa {
  solicitudesRealizadas: number;
  solicitudesCorrectas: number;
  solicitudesFallidas: number;
  solicitudesHoy: number;
  fechaUltimaSolicitudDia: string | null;
  solicitudesMes: number;
  fechaUltimoMes: string | null;
  tokensEntrada: number;
  tokensSalida: number;
  costoEstimadoAcumuladoUsd: number;
  latenciaPromedioMs: number;
  ultimaLlamadaIso: string | null;
  ultimoErrorIso: string | null;
  numeroFailovers: number;
}

export interface ConfiguracionCredencialIa {
  id: string;
  organizacionId: string;
  alias: string;
  proveedor: CodigoProveedorIa;
  nombreProveedor: string;
  mascaraVisible: string;
  tieneCredencial: boolean;
  modeloPrincipal: string | null;
  modelosAlternativos: string[];
  modelosDeshabilitados: string[];
  modelosDisponibles: ModeloIaDisponible[];
  fechaCatalogoModelos: string | null;
  prioridad: number;
  habilitado: boolean;
  autorizadoDatosEmpresariales: boolean;
  funcionesAutorizadas: FuncionalidadIa[];
  estadoConexion: 'sin_configurar' | 'configurado' | 'validado' | 'error';
  estadoSalud: string;
  ultimoMensajeValidacion: string | null;
  ultimoError: string | null;
  fechaUltimaValidacion: string | null;
  enfriamientoHastaIso: string | null;
  limites: LimitesCredencialIa;
  consumo: ConsumoCredencialIa;
  saldoExternoDisponible: false;
  notaSaldoExterno: string;
  administradorResponsableId: string;
  administradorResponsableNombre: string;
  fechaCreacion: string;
  fechaModificacion: string;
  versionFila: number;
}

export interface EventoAuditoriaIa {
  id: string;
  fechaIso: string;
  categoria: 'administrativo' | 'operativo';
  tipoEvento: string;
  configuracionId?: string;
  aliasConfiguracion?: string;
  proveedor?: CodigoProveedorIa;
  modelo?: string;
  actorId?: string;
  actorNombre?: string;
  resultado: 'exitoso' | 'fallido' | 'failover' | 'recuperado' | 'bloqueado';
  latenciaMs?: number;
  tokensEntrada?: number;
  tokensSalida?: number;
  costoEstimadoUsd?: number;
  detalle: string;
}

export interface EstadoConfiguracionProveedorIa {
  proveedor: CodigoProveedorIa;
  nombreProveedor: string;
  habilitado: boolean;
  tieneCredencial: boolean;
  mascaraVisible: string | null;
  modeloSeleccionado: string | null;
  modelosDisponibles: ModeloIaDisponible[];
  estadoConexion: 'sin_configurar' | 'configurado' | 'validado' | 'error';
  estadoSalud?: string;
  prioridadPrincipal?: number | null;
  funcionesAutorizadas?: FuncionalidadIa[];
  ultimoMensajeValidacion: string | null;
  fechaUltimaValidacion: string | null;
  versionFila: number;
}

interface DeteccionFormatoRespuesta {
  proveedorSugerido: CodigoProveedorIa | null;
  proveedoresPosibles: CodigoProveedorIa[];
  confianza: 'alta' | 'media' | 'no_concluyente';
  estado: 'sugerido_pendiente_confirmacion' | 'pendiente_confirmacion';
  motivo: string;
}

interface ValidacionPreviaRespuesta {
  proveedorValidado: CodigoProveedorIa;
  nombreProveedor: string;
  mascaraSugerida: string;
  valido: boolean;
  estadoConexion: 'validado' | 'error';
  clasificacionValidacion: string;
  mensaje: string;
  modelosDisponibles: ModeloIaDisponible[];
  modeloRecomendado: string | null;
  notaSaldoExterno: string;
}

const ETIQUETAS_SALUD: Record<string, { texto: string; clase: string }> = {
  disponible: { texto: 'Disponible', clase: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  en_uso: { texto: 'En uso', clase: 'bg-blue-50 text-blue-700 border-blue-200' },
  validacion_pendiente: { texto: 'Validación pendiente', clase: 'bg-slate-100 text-slate-700 border-slate-300' },
  deshabilitado: { texto: 'Pausada / Deshabilitada', clase: 'bg-slate-100 text-slate-600 border-slate-200' },
  credencial_invalida: { texto: 'Credencial inválida', clase: 'bg-red-50 text-red-700 border-red-200' },
  modelo_incompatible: { texto: 'Modelo incompatible', clase: 'bg-amber-50 text-amber-800 border-amber-200' },
  limite_temporal_alcanzado: { texto: 'Rate limit temporal', clase: 'bg-amber-50 text-amber-800 border-amber-200' },
  cuota_agotada_confirmada: { texto: 'Cuota agotada (429/402)', clase: 'bg-red-50 text-red-700 border-red-200' },
  presupuesto_local_alcanzado: { texto: 'Límite local alcanzado', clase: 'bg-orange-50 text-orange-800 border-orange-200' },
  servicio_indisponible: { texto: 'Servicio indisponible', clase: 'bg-amber-50 text-amber-800 border-amber-200' },
  error_conexion: { texto: 'Error de conexión', clase: 'bg-red-50 text-red-700 border-red-200' },
  en_recuperacion: { texto: 'En enfriamiento / recuperación', clase: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
};

const NOMBRES_PROVEEDOR: Record<CodigoProveedorIa, string> = {
  google: 'Google Gemini',
  openai: 'OpenAI',
  anthropic: 'Anthropic Claude',
};

export function PanelIntegracionesIa() {
  const { usuario, organizacionActiva } = useAutenticacion();

  const [pestanaActiva, setPestanaActiva] = useState<PestanaIa>('credenciales');
  const [proveedores, setProveedores] = useState<EstadoConfiguracionProveedorIa[]>([]);
  const [credenciales, setCredenciales] = useState<ConfiguracionCredencialIa[]>([]);
  const [eventosAuditoria, setEventosAuditoria] = useState<EventoAuditoriaIa[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  // Estado legacy de tarjetas rápidas (M06)
  const [apiKeysInput, setApiKeysInput] = useState<Record<string, string>>({});
  const [mostrarKey, setMostrarKey] = useState<Record<string, boolean>>({});
  const [modelosSeleccionados, setModelosSeleccionados] = useState<Record<string, string>>({});
  const [habilitadosLocal, setHabilitadosLocal] = useState<Record<string, boolean>>({});
  const [procesandoProveedor, setProcesandoProveedor] = useState<Record<string, string | null>>({});

  // Estado Formulario Multi-Credencial (4 pasos)
  const [aliasNueva, setAliasNueva] = useState('');
  const [apiKeyNueva, setApiKeyNueva] = useState('');
  const [mostrarKeyNueva, setMostrarKeyNueva] = useState(false);
  const [deteccionLocal, setDeteccionLocal] = useState<DeteccionFormatoRespuesta | null>(null);
  const [proveedorNuevo, setProveedorNuevo] = useState<CodigoProveedorIa>('google');
  const [consentimientoRemoto, setConsentimientoRemoto] = useState(true);
  const [validacionPrevia, setValidacionPrevia] = useState<ValidacionPreviaRespuesta | null>(null);
  const [modeloPrincipalNuevo, setModeloPrincipalNuevo] = useState('');
  const [modelosAlternosNuevos, setModelosAlternosNuevos] = useState<string[]>([]);
  const [habilitadoNuevo, setHabilitadoNuevo] = useState(true);
  const [autorizaChatbotNuevo, setAutorizaChatbotNuevo] = useState(true);
  const [autorizaM06Nuevo, setAutorizaM06Nuevo] = useState(true);
  const [limiteDiarioNuevo, setLimiteDiarioNuevo] = useState('');
  const [presupuestoUsdNuevo, setPresupuestoUsdNuevo] = useState('');
  const [enfriamientoSegNuevo, setEnfriamientoSegNuevo] = useState('30');
  const [procesandoAlta, setProcesandoAlta] = useState<string | null>(null);

  // Estado edición límites / prioridades / drag-and-drop
  const [ordenBorrador, setOrdenBorrador] = useState<ConfiguracionCredencialIa[]>([]);
  const [prioridadesModificadas, setPrioridadesModificadas] = useState(false);
  const [idArrastrando, setIdArrastrando] = useState<string | null>(null);
  const [limitesEdicion, setLimitesEdicion] = useState<Record<string, Record<string, string>>>({});
  const [procesandoCredId, setProcesandoCredId] = useState<Record<string, string | null>>({});
  const [filtroAuditoria, setFiltroAuditoria] = useState<string>('todos');

  // RBAC estricto V09: solo rol Administración/Administrador o permiso transversal:configurar (Gerencia NO incluido)
  const roles = useMemo(
    () =>
      [...(usuario?.roles || []), ...(organizacionActiva?.roles || [])].map((r) =>
        r.toLowerCase(),
      ),
    [usuario?.roles, organizacionActiva?.roles],
  );
  const tienePermisoConfigurar = useMemo(
    () =>
      (usuario?.permisos || []).some(
        (p) => p.modulo === 'transversal' && p.accion === 'configurar',
      ),
    [usuario?.permisos],
  );
  const esAdmin =
    roles.includes('administracion') ||
    roles.includes('administrador') ||
    tienePermisoConfigurar;

  const inicializarLimitesFormulario = (lista: ConfiguracionCredencialIa[]) => {
    const mapa: Record<string, Record<string, string>> = {};
    for (const c of lista) {
      mapa[c.id] = {
        limiteDiarioSolicitudes: c.limites.limiteDiarioSolicitudes?.toString() || '',
        limiteMensualSolicitudes: c.limites.limiteMensualSolicitudes?.toString() || '',
        tokensMaximosTotal: c.limites.tokensMaximosTotal?.toString() || '',
        presupuestoMaximoUsd: c.limites.presupuestoMaximoUsd?.toString() || '',
        umbralAdvertenciaPorcentaje: String(c.limites.umbralAdvertenciaPorcentaje ?? 80),
        enfriamientoSegundosRateLimit: String(c.limites.enfriamientoSegundosRateLimit ?? 30),
        paradaEstrictaPresupuesto: c.limites.paradaEstrictaPresupuesto === false ? 'false' : 'true',
      };
    }
    setLimitesEdicion(mapa);
  };

  const cargarTodo = useCallback(async () => {
    if (!esAdmin) {
      setCargando(false);
      return;
    }
    setCargando(true);
    try {
      const [legacyData, multiData] = await Promise.all([
        ClienteApi.get<EstadoConfiguracionProveedorIa[]>('/configuracion/integraciones-ia'),
        ClienteApi.get<{
          configuraciones: ConfiguracionCredencialIa[];
          eventosAuditoria: EventoAuditoriaIa[];
        }>('/configuracion/integraciones-ia/credenciales'),
      ]);

      setProveedores(legacyData);
      const modSel: Record<string, string> = {};
      const habSel: Record<string, boolean> = {};
      for (const p of legacyData) {
        modSel[p.proveedor] = p.modeloSeleccionado || p.modelosDisponibles[0]?.id || '';
        habSel[p.proveedor] = p.habilitado;
      }
      setModelosSeleccionados(modSel);
      setHabilitadosLocal(habSel);

      const ordenadas = [...(multiData.configuraciones || [])].sort(
        (a, b) => a.prioridad - b.prioridad,
      );
      setCredenciales(ordenadas);
      setOrdenBorrador(ordenadas);
      setPrioridadesModificadas(false);
      setEventosAuditoria(multiData.eventosAuditoria || []);
      inicializarLimitesFormulario(ordenadas);
    } catch (err: any) {
      setErrorGeneral(err?.message || 'No se pudo cargar la configuración administrativa de IA.');
    } finally {
      setCargando(false);
    }
  }, [esAdmin]);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

  // Paso 1 automático local al escribir API key en formulario multi-credencial
  const manejarCambioApiKeyNueva = async (valor: string) => {
    setApiKeyNueva(valor);
    setValidacionPrevia(null);
    if (!valor.trim() || valor.trim().length < 4) {
      setDeteccionLocal(null);
      return;
    }
    try {
      const res = await ClienteApi.post<DeteccionFormatoRespuesta>(
        '/configuracion/integraciones-ia/detectar-formato',
        { apiKey: valor.trim() },
      );
      setDeteccionLocal(res);
      if (res.proveedorSugerido) {
        setProveedorNuevo(res.proveedorSugerido);
      }
    } catch {
      setDeteccionLocal(null);
    }
  };

  // Paso 2–3: Validar en HTTPS y descubrir modelos disponibles
  const ejecutarValidacionPrevia = async () => {
    setErrorGeneral(null);
    setMensajeExito(null);
    if (!apiKeyNueva.trim()) {
      setErrorGeneral('Ingrese la API Key antes de validar.');
      return;
    }
    if (!consentimientoRemoto) {
      setErrorGeneral(
        'Por seguridad, marque la confirmación explícita antes de enviar la clave al proveedor.',
      );
      return;
    }
    setProcesandoAlta('validando');
    try {
      const res = await ClienteApi.post<ValidacionPreviaRespuesta>(
        '/configuracion/integraciones-ia/validar-previa',
        {
          apiKey: apiKeyNueva.trim(),
          proveedor: proveedorNuevo,
          consentimientoVerificacionRemota: consentimientoRemoto,
        },
      );
      setValidacionPrevia(res);
      if (res.valido) {
        const sugerido = res.modeloRecomendado || res.modelosDisponibles[0]?.id || '';
        setModeloPrincipalNuevo(sugerido);
        const alt = res.modelosDisponibles
          .filter((m) => m.id !== sugerido && m.soportaTexto !== false)
          .slice(0, 2)
          .map((m) => m.id);
        setModelosAlternosNuevos(alt);
        setMensajeExito(
          `Conexión validada en ${res.nombreProveedor}: ${res.modelosDisponibles.length} modelo(s) detectado(s).`,
        );
      } else {
        setErrorGeneral(res.mensaje);
      }
    } catch (err: any) {
      setErrorGeneral(err?.message || 'Error al validar la credencial.');
    } finally {
      setProcesandoAlta(null);
    }
  };

  // Paso 4: Registrar credencial cifrada multi-key
  const registrarNuevaCredencial = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorGeneral(null);
    setMensajeExito(null);

    if (!aliasNueva.trim()) {
      setErrorGeneral('Ingrese un alias administrativo identificador (ej. «Gemini Producción 1»).');
      return;
    }
    if (!apiKeyNueva.trim()) {
      setErrorGeneral('Ingrese la API Key a cifrar y almacenar.');
      return;
    }

    const funciones: FuncionalidadIa[] = [];
    if (autorizaChatbotNuevo) funciones.push('chatbot');
    if (autorizaM06Nuevo) funciones.push('extraccion_m06');

    setProcesandoAlta('guardando');
    try {
      const limites: LimitesCredencialIa = {
        enfriamientoSegundosRateLimit: Math.max(1, Number(enfriamientoSegNuevo) || 30),
        paradaEstrictaPresupuesto: true,
        umbralAdvertenciaPorcentaje: 80,
      };
      if (limiteDiarioNuevo.trim()) {
        limites.limiteDiarioSolicitudes = Number(limiteDiarioNuevo);
      }
      if (presupuestoUsdNuevo.trim()) {
        limites.presupuestoMaximoUsd = Number(presupuestoUsdNuevo);
      }

      const creada = await ClienteApi.post<ConfiguracionCredencialIa>(
        '/configuracion/integraciones-ia/credenciales',
        {
          proveedor: proveedorNuevo,
          alias: aliasNueva.trim(),
          apiKey: apiKeyNueva.trim(),
          modeloPrincipal: modeloPrincipalNuevo || null,
          modelosAlternativos: modelosAlternosNuevos,
          habilitado: habilitadoNuevo,
          autorizadoDatosEmpresariales: autorizaChatbotNuevo || autorizaM06Nuevo,
          funcionesAutorizadas: funciones.length > 0 ? funciones : ['chatbot'],
          limites,
          validarAlGuardar: consentimientoRemoto,
          autorizacionValidacionExterna: consentimientoRemoto,
        },
      );

      setAliasNueva('');
      setApiKeyNueva('');
      setDeteccionLocal(null);
      setValidacionPrevia(null);
      setModeloPrincipalNuevo('');
      setModelosAlternosNuevos([]);
      setLimiteDiarioNuevo('');
      setPresupuestoUsdNuevo('');
      setMensajeExito(
        `Credencial «${creada.alias}» cifrada con AES-256-GCM y asignada con prioridad #${creada.prioridad}.`,
      );
      await cargarTodo();
    } catch (err: any) {
      setErrorGeneral(err?.message || 'No se pudo registrar la nueva credencial.');
    } finally {
      setProcesandoAlta(null);
    }
  };

  // Reordenamiento de prioridades (botones accesibles + drag & drop)
  const moverPrioridadLocal = (index: number, direccion: -1 | 1) => {
    const destino = index + direccion;
    if (destino < 0 || destino >= ordenBorrador.length) return;
    const copia = [...ordenBorrador];
    const [movido] = copia.splice(index, 1);
    copia.splice(destino, 0, movido);
    setOrdenBorrador(copia.map((item, i) => ({ ...item, prioridad: i + 1 })));
    setPrioridadesModificadas(true);
  };

  const soltarEnPrioridad = (indexDestino: number) => {
    if (!idArrastrando) return;
    const indexOrigen = ordenBorrador.findIndex((c) => c.id === idArrastrando);
    setIdArrastrando(null);
    if (indexOrigen === -1 || indexOrigen === indexDestino) return;
    const copia = [...ordenBorrador];
    const [movido] = copia.splice(indexOrigen, 1);
    copia.splice(indexDestino, 0, movido);
    setOrdenBorrador(copia.map((item, i) => ({ ...item, prioridad: i + 1 })));
    setPrioridadesModificadas(true);
  };

  const guardarOrdenPrioridades = async () => {
    setErrorGeneral(null);
    setMensajeExito(null);
    setProcesandoCredId((p) => ({ ...p, __prioridades: 'guardando' }));
    try {
      await ClienteApi.put('/configuracion/integraciones-ia/prioridades', {
        ordenCredencialesIds: ordenBorrador.map((c) => c.id),
      });
      setMensajeExito('Orden de prioridad y respaldo Multi-IA guardado correctamente.');
      await cargarTodo();
    } catch (err: any) {
      setErrorGeneral(err?.message || 'No se pudieron actualizar las prioridades.');
    } finally {
      setProcesandoCredId((p) => ({ ...p, __prioridades: null }));
    }
  };

  const alternarHabilitadoCredencial = async (cred: ConfiguracionCredencialIa) => {
    setErrorGeneral(null);
    setMensajeExito(null);
    setProcesandoCredId((p) => ({ ...p, [cred.id]: 'toggle' }));
    try {
      await ClienteApi.patch(`/configuracion/integraciones-ia/credenciales/${cred.id}`, {
        habilitado: !cred.habilitado,
      });
      setMensajeExito(
        `Credencial «${cred.alias}» ${!cred.habilitado ? 'activada' : 'pausada'} correctamente.`,
      );
      await cargarTodo();
    } catch (err: any) {
      setErrorGeneral(err?.message || 'No se pudo cambiar el estado de la credencial.');
    } finally {
      setProcesandoCredId((p) => ({ ...p, [cred.id]: null }));
    }
  };

  const probarCredencialPorId = async (cred: ConfiguracionCredencialIa) => {
    setErrorGeneral(null);
    setMensajeExito(null);
    setProcesandoCredId((p) => ({ ...p, [cred.id]: 'probar' }));
    try {
      const res = await ClienteApi.post<{
        disponible: boolean;
        mensaje: string;
      }>(`/configuracion/integraciones-ia/credenciales/${cred.id}/probar`, {
        modeloPrueba: cred.modeloPrincipal || undefined,
      });
      if (res.disponible) {
        setMensajeExito(`«${cred.alias}»: ${res.mensaje}`);
      } else {
        setErrorGeneral(`«${cred.alias}»: ${res.mensaje}`);
      }
      await cargarTodo();
    } catch (err: any) {
      setErrorGeneral(err?.message || 'Error al verificar la credencial.');
    } finally {
      setProcesandoCredId((p) => ({ ...p, [cred.id]: null }));
    }
  };

  const revocarCredencialPorId = async (cred: ConfiguracionCredencialIa) => {
    setErrorGeneral(null);
    setMensajeExito(null);
    setProcesandoCredId((p) => ({ ...p, [cred.id]: 'revocar' }));
    try {
      await ClienteApi.delete(`/configuracion/integraciones-ia/credenciales/${cred.id}`);
      setMensajeExito(`Credencial «${cred.alias}» (${cred.mascaraVisible}) revocada de la bóveda.`);
      await cargarTodo();
    } catch (err: any) {
      setErrorGeneral(err?.message || 'No se pudo revocar la credencial.');
    } finally {
      setProcesandoCredId((p) => ({ ...p, [cred.id]: null }));
    }
  };

  const actualizarModelosCredencial = async (
    cred: ConfiguracionCredencialIa,
    modeloPrincipal: string,
    modelosAlternativos: string[],
  ) => {
    setErrorGeneral(null);
    setMensajeExito(null);
    setProcesandoCredId((p) => ({ ...p, [cred.id]: 'modelos' }));
    try {
      await ClienteApi.patch(`/configuracion/integraciones-ia/credenciales/${cred.id}`, {
        modeloPrincipal: modeloPrincipal || null,
        modelosAlternativos,
      });
      setMensajeExito(`Modelos actualizados en «${cred.alias}».`);
      await cargarTodo();
    } catch (err: any) {
      setErrorGeneral(err?.message || 'No se pudieron guardar los modelos.');
    } finally {
      setProcesandoCredId((p) => ({ ...p, [cred.id]: null }));
    }
  };

  const guardarLimitesCredencial = async (cred: ConfiguracionCredencialIa) => {
    setErrorGeneral(null);
    setMensajeExito(null);
    const ed = limitesEdicion[cred.id] || {};
    setProcesandoCredId((p) => ({ ...p, [cred.id]: 'limites' }));
    try {
      const limitesPayload: LimitesCredencialIa = {
        limiteDiarioSolicitudes: ed.limiteDiarioSolicitudes?.trim()
          ? Number(ed.limiteDiarioSolicitudes)
          : null,
        limiteMensualSolicitudes: ed.limiteMensualSolicitudes?.trim()
          ? Number(ed.limiteMensualSolicitudes)
          : null,
        tokensMaximosTotal: ed.tokensMaximosTotal?.trim() ? Number(ed.tokensMaximosTotal) : null,
        presupuestoMaximoUsd: ed.presupuestoMaximoUsd?.trim()
          ? Number(ed.presupuestoMaximoUsd)
          : null,
        umbralAdvertenciaPorcentaje: ed.umbralAdvertenciaPorcentaje?.trim()
          ? Number(ed.umbralAdvertenciaPorcentaje)
          : 80,
        enfriamientoSegundosRateLimit: ed.enfriamientoSegundosRateLimit?.trim()
          ? Number(ed.enfriamientoSegundosRateLimit)
          : 30,
        paradaEstrictaPresupuesto: ed.paradaEstrictaPresupuesto !== 'false',
      };

      await ClienteApi.patch(`/configuracion/integraciones-ia/credenciales/${cred.id}`, {
        limites: limitesPayload,
      });
      setMensajeExito(`Límites locales guardados para «${cred.alias}».`);
      await cargarTodo();
    } catch (err: any) {
      setErrorGeneral(err?.message || 'Error al actualizar los límites.');
    } finally {
      setProcesandoCredId((p) => ({ ...p, [cred.id]: null }));
    }
  };

  // Acciones legacy compatibles por tarjeta de proveedor (M06 / tests existentes)
  const manejarGuardar = async (proveedor: CodigoProveedorIa) => {
    setErrorGeneral(null);
    setMensajeExito(null);
    setProcesandoProveedor((prev) => ({ ...prev, [proveedor]: 'guardando' }));
    try {
      const body: Record<string, any> = {
        habilitado: habilitadosLocal[proveedor] ?? false,
        modeloSeleccionado: modelosSeleccionados[proveedor] || null,
        validarAlGuardar: Boolean(apiKeysInput[proveedor]?.trim()),
      };
      if (apiKeysInput[proveedor]?.trim()) {
        body.apiKey = apiKeysInput[proveedor].trim();
      }
      await ClienteApi.put(`/configuracion/integraciones-ia/${proveedor}`, body);
      setApiKeysInput((prev) => ({ ...prev, [proveedor]: '' }));
      setMensajeExito(`Configuración de ${NOMBRES_PROVEEDOR[proveedor]} guardada y cifrada.`);
      await cargarTodo();
    } catch (err: any) {
      setErrorGeneral(err?.message || 'Error al guardar configuración del proveedor.');
    } finally {
      setProcesandoProveedor((prev) => ({ ...prev, [proveedor]: null }));
    }
  };

  const manejarValidar = async (proveedor: CodigoProveedorIa) => {
    setErrorGeneral(null);
    setMensajeExito(null);
    setProcesandoProveedor((prev) => ({ ...prev, [proveedor]: 'validando' }));
    try {
      const claveIngresada = apiKeysInput[proveedor]?.trim();
      const res = claveIngresada
        ? await ClienteApi.put<EstadoConfiguracionProveedorIa>(
          `/configuracion/integraciones-ia/${proveedor}`,
          {
            apiKey: claveIngresada,
            habilitado: habilitadosLocal[proveedor] ?? true,
            modeloSeleccionado: modelosSeleccionados[proveedor] || null,
            validarAlGuardar: true,
          },
        )
        : await ClienteApi.post<EstadoConfiguracionProveedorIa>(
          `/configuracion/integraciones-ia/${proveedor}/validar`,
          {},
        );

      if (claveIngresada) {
        setApiKeysInput((prev) => ({ ...prev, [proveedor]: '' }));
      }

      if (res.estadoConexion === 'validado') {
        setHabilitadosLocal((prev) => ({ ...prev, [proveedor]: res.habilitado }));
        setMensajeExito(res.ultimoMensajeValidacion || `Credencial de ${NOMBRES_PROVEEDOR[proveedor]} validada y sincronizada con la bóveda.`);
      } else {
        setErrorGeneral(res.ultimoMensajeValidacion || `Validación rechazada en ${NOMBRES_PROVEEDOR[proveedor]}.`);
      }
      await cargarTodo();
    } catch (err: any) {
      setErrorGeneral(err?.message || 'Error al validar la API key.');
    } finally {
      setProcesandoProveedor((prev) => ({ ...prev, [proveedor]: null }));
    }
  };

  const manejarProbar = async (proveedor: CodigoProveedorIa) => {
    setErrorGeneral(null);
    setMensajeExito(null);
    setProcesandoProveedor((prev) => ({ ...prev, [proveedor]: 'probando' }));
    try {
      const res = await ClienteApi.post<any>(
        `/configuracion/integraciones-ia/${proveedor}/probar`,
        { modelo: modelosSeleccionados[proveedor] },
      );
      if (res.disponible) {
        setMensajeExito(res.mensaje);
      } else {
        setErrorGeneral(res.mensaje);
      }
      await cargarTodo();
    } catch (err: any) {
      setErrorGeneral(err?.message || 'Error al verificar disponibilidad del modelo.');
    } finally {
      setProcesandoProveedor((prev) => ({ ...prev, [proveedor]: null }));
    }
  };

  const manejarEliminar = async (proveedor: CodigoProveedorIa) => {
    setErrorGeneral(null);
    setMensajeExito(null);
    setProcesandoProveedor((prev) => ({ ...prev, [proveedor]: 'eliminando' }));
    try {
      await ClienteApi.delete(`/configuracion/integraciones-ia/${proveedor}/credencial`);
      setApiKeysInput((prev) => ({ ...prev, [proveedor]: '' }));
      setMensajeExito(`Credenciales de ${NOMBRES_PROVEEDOR[proveedor]} revocadas y eliminadas.`);
      await cargarTodo();
    } catch (err: any) {
      setErrorGeneral(err?.message || 'No se pudo eliminar la credencial.');
    } finally {
      setProcesandoProveedor((prev) => ({ ...prev, [proveedor]: null }));
    }
  };

  const renderBadgeEstado = (estado: EstadoConfiguracionProveedorIa['estadoConexion']) => {
    switch (estado) {
      case 'validado':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Validado
          </span>
        );
      case 'configurado':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
            <KeyRound className="h-3.5 w-3.5" /> Configurado
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
            <AlertTriangle className="h-3.5 w-3.5" /> Error de clave / cuota
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            Sin configurar
          </span>
        );
    }
  };

  // Métricas globales consolidadas (16 indicadores requeridos en bloque límites/consumo)
  const resumenMetricas = useMemo(() => {
    let totalCredenciales = credenciales.length;
    let disponibles = 0;
    let enRecuperacion = 0;
    let bloqueadasOInactivas = 0;
    let solicitudesTotal = 0;
    let solicitudesExitosas = 0;
    let solicitudesFallidas = 0;
    let solicitudesHoy = 0;
    let solicitudesMes = 0;
    let tokensEntrada = 0;
    let tokensSalida = 0;
    let costoUsd = 0;
    let sumaLatencia = 0;
    let credConLatencia = 0;
    let totalFailovers = 0;
    let alertasAuditoria = eventosAuditoria.filter(
      (e) => e.resultado === 'failover' || e.resultado === 'fallido' || e.resultado === 'bloqueado',
    ).length;

    for (const c of credenciales) {
      if (c.habilitado && (c.estadoSalud === 'disponible' || c.estadoSalud === 'en_uso')) {
        disponibles++;
      } else if (c.estadoSalud === 'en_recuperacion' || c.estadoSalud === 'limite_temporal_alcanzado') {
        enRecuperacion++;
      } else {
        bloqueadasOInactivas++;
      }
      solicitudesTotal += c.consumo.solicitudesRealizadas;
      solicitudesExitosas += c.consumo.solicitudesCorrectas;
      solicitudesFallidas += c.consumo.solicitudesFallidas;
      solicitudesHoy += c.consumo.solicitudesHoy;
      solicitudesMes += c.consumo.solicitudesMes;
      tokensEntrada += c.consumo.tokensEntrada;
      tokensSalida += c.consumo.tokensSalida;
      costoUsd += c.consumo.costoEstimadoAcumuladoUsd;
      if (c.consumo.latenciaPromedioMs > 0) {
        sumaLatencia += c.consumo.latenciaPromedioMs;
        credConLatencia++;
      }
      totalFailovers += c.consumo.numeroFailovers;
    }

    const tasaExitoPct =
      solicitudesTotal > 0 ? Math.round((solicitudesExitosas / solicitudesTotal) * 100) : 100;
    const latenciaPromedio =
      credConLatencia > 0 ? Math.round(sumaLatencia / credConLatencia) : 0;

    return {
      totalCredenciales,
      disponibles,
      enRecuperacion,
      bloqueadasOInactivas,
      solicitudesTotal,
      solicitudesExitosas,
      solicitudesFallidas,
      tasaExitoPct,
      solicitudesHoy,
      solicitudesMes,
      tokensEntrada,
      tokensSalida,
      tokensTotales: tokensEntrada + tokensSalida,
      costoUsd,
      latenciaPromedio,
      totalFailovers,
      alertasAuditoria,
    };
  }, [credenciales, eventosAuditoria]);

  const eventosFiltrados = useMemo(() => {
    if (filtroAuditoria === 'todos') return eventosAuditoria;
    return eventosAuditoria.filter((e) => e.resultado === filtroAuditoria || e.categoria === filtroAuditoria);
  }, [eventosAuditoria, filtroAuditoria]);

  // Bloqueo absoluto de acceso a no-administradores
  if (!esAdmin) {
    return (
      <div className="space-y-4" data-testid="panel-integraciones-ia">
        <div
          className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-amber-950 shadow-sm"
          data-testid="alerta-solo-admin-ia"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" />
            <div>
              <h2 className="text-base font-bold">
                Acceso exclusivo del rol de Administración
              </h2>
              <p className="mt-1 text-sm text-amber-900">
                Únicamente el administrador autorizado puede gestionar proveedores, API keys
                cifradas, prioridades de failover, presupuestos o métricas de consumo de IA.
                Los operadores de depósito y archivo siguen utilizando el sistema con seguridad y
                auditoría automática.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="panel-integraciones-ia">
      {/* Cabecera de gobernanza criptográfica y failover */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Centro Administrativo Multi-IA, Bóveda Cifrada y Orquestador de Prioridades
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Administre múltiples API keys por proveedor, modelos alternos, orden de failover
                automático <span className="font-mono font-semibold">1..N</span> y límites locales.
                Toda clave se cifra con <strong>AES-256-GCM</strong> en el servidor y se redacta en auditoría.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={cargarTodo}
            disabled={cargando}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar estado
          </button>
        </div>

        {/* Navegación por pestañas del Centro Multi-IA */}
        <div
          className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-200 pt-3"
          role="tablist"
          aria-label="Secciones de administración de Inteligencia Artificial"
        >
          {[
            { id: 'credenciales' as PestanaIa, etiqueta: `Proveedores y API Keys (${credenciales.length})`, icono: KeyRound },
            { id: 'modelos' as PestanaIa, etiqueta: 'Modelos y Compatibilidad', icono: Cpu },
            { id: 'prioridades' as PestanaIa, etiqueta: 'Prioridades y Failover', icono: Layers },
            { id: 'limites' as PestanaIa, etiqueta: 'Límites y Consumo (16 métricas)', icono: Gauge },
            { id: 'auditoria' as PestanaIa, etiqueta: `Registro y Auditoría (${eventosAuditoria.length})`, icono: History },
          ].map((tab) => {
            const Icono = tab.icono;
            const activa = pestanaActiva === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activa}
                data-testid={`tab-ia-${tab.id}`}
                onClick={() => setPestanaActiva(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${activa
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
              >
                <Icono className="h-3.5 w-3.5" />
                {tab.etiqueta}
              </button>
            );
          })}
        </div>
      </div>

      {errorGeneral && (
        <div
          className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
          data-testid="ia-mensaje-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorGeneral}</span>
        </div>
      )}

      {mensajeExito && (
        <div
          className="flex items-start gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          data-testid="ia-mensaje-exito"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{mensajeExito}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PESTAÑA 1: PROVEEDORES Y API KEYS (MULTI-KEY 4 PASOS + ACCESO M06)    */}
      {/* ===================================================================== */}
      {pestanaActiva === 'credenciales' && (
        <div className="space-y-6">
          {/* Formulario Agregar API Key con flujo transparente de 4 pasos */}
          <form
            onSubmit={registrarNuevaCredencial}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            data-testid="form-v9-agregar-credencial"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Plus className="h-4 w-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Agregar Nueva API Key (Múltiples credenciales por proveedor)
                </h3>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                Flujo guiado: Análisis local → Consentimiento → Validación HTTPS → Registro cifrado
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  1. Alias administrativo *
                </label>
                <input
                  type="text"
                  data-testid="input-v9-alias-credencial"
                  value={aliasNueva}
                  onChange={(e) => setAliasNueva(e.target.value)}
                  placeholder="Ej. Gemini Principal Operaciones"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="md:col-span-5">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  API Key del proveedor *
                </label>
                <div className="relative flex items-center">
                  <input
                    type={mostrarKeyNueva ? 'text' : 'password'}
                    data-testid="input-v9-apikey-credencial"
                    value={apiKeyNueva}
                    onChange={(e) => manejarCambioApiKeyNueva(e.target.value)}
                    placeholder="AIza..., sk-proj-..., sk-ant-... o credencial controlada"
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-9 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarKeyNueva((v) => !v)}
                    aria-label="Mostrar u ocultar clave ingresada"
                    className="absolute right-2.5 text-slate-400 hover:text-slate-700"
                  >
                    {mostrarKeyNueva ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {deteccionLocal && (
                  <p
                    data-testid="badge-v9-deteccion-formato"
                    className="mt-1 text-[11px] font-medium text-indigo-700"
                  >
                    Análisis local ({deteccionLocal.confianza}): {deteccionLocal.motivo}
                  </p>
                )}
              </div>

              <div className="md:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  2. Proveedor confirmado *
                </label>
                <select
                  data-testid="select-v9-proveedor-credencial"
                  value={proveedorNuevo}
                  onChange={(e) => {
                    setProveedorNuevo(e.target.value as CodigoProveedorIa);
                    setValidacionPrevia(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="google">Google Gemini</option>
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic Claude</option>
                </select>
              </div>
            </div>

            {/* Paso 2–3: Consentimiento y Validación + Descubrimiento de Modelos */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  data-testid="check-v9-consentimiento-remoto"
                  checked={consentimientoRemoto}
                  onChange={(e) => setConsentimientoRemoto(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>
                  Autorizo verificar esta API key por HTTPS contra{' '}
                  <strong>{NOMBRES_PROVEEDOR[proveedorNuevo]}</strong> para detectar sus modelos reales.
                </span>
              </label>

              <button
                type="button"
                data-testid="btn-v9-validar-detectar"
                disabled={Boolean(procesandoAlta) || !apiKeyNueva.trim()}
                onClick={ejecutarValidacionPrevia}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              >
                <Zap className="h-3.5 w-3.5" />
                {procesandoAlta === 'validando'
                  ? 'Validando...'
                  : 'Validar y detectar modelos'}
              </button>
            </div>

            {validacionPrevia && (
              <div
                data-testid="badge-v9-resultado-validacion"
                className={`mt-3 rounded-lg border px-3 py-2 text-xs ${validacionPrevia.valido
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-800'
                  }`}
              >
                <strong>{validacionPrevia.valido ? 'Validada:' : 'Observación:'}</strong>{' '}
                {validacionPrevia.mensaje} — <em>{validacionPrevia.notaSaldoExterno}</em>
              </div>
            )}

            {/* Paso 3–4: Selección de modelos, funciones, límites iniciales y registro */}
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  3. Modelo principal
                </label>
                {validacionPrevia && validacionPrevia.modelosDisponibles.length > 0 ? (
                  <select
                    data-testid="select-v9-modelo-principal"
                    value={modeloPrincipalNuevo}
                    onChange={(e) => setModeloPrincipalNuevo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    {validacionPrevia.modelosDisponibles.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nombre} {m.recomendado ? '(Recomendado)' : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    data-testid="select-v9-modelo-principal"
                    value={modeloPrincipalNuevo}
                    onChange={(e) => setModeloPrincipalNuevo(e.target.value)}
                    placeholder="Opcional o tras validar modelos"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                )}
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Límite diario (req)
                </label>
                <input
                  type="number"
                  min={1}
                  value={limiteDiarioNuevo}
                  onChange={(e) => setLimiteDiarioNuevo(e.target.value)}
                  placeholder="Sin límite"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Presupuesto USD
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={presupuestoUsdNuevo}
                  onChange={(e) => setPresupuestoUsdNuevo(e.target.value)}
                  placeholder="Ej. 25.00"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="md:col-span-4 flex flex-col justify-end gap-1.5">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={autorizaChatbotNuevo}
                      onChange={(e) => setAutorizaChatbotNuevo(e.target.checked)}
                    />
                    Asistente Logístico
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={autorizaM06Nuevo}
                      onChange={(e) => setAutorizaM06Nuevo(e.target.checked)}
                    />
                    Extracción PDF M06
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={habilitadoNuevo}
                      onChange={(e) => setHabilitadoNuevo(e.target.checked)}
                    />
                    Activa al guardar
                  </label>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <Info className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Enfriamiento por Rate Limit (s):
                </span>
                <input
                  type="number"
                  min={1}
                  max={86400}
                  value={enfriamientoSegNuevo}
                  onChange={(e) => setEnfriamientoSegNuevo(e.target.value)}
                  className="w-16 rounded border border-slate-300 px-1.5 py-0.5 text-xs text-slate-800"
                />
              </div>

              <button
                type="submit"
                data-testid="btn-v9-registrar-credencial"
                disabled={Boolean(procesandoAlta)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {procesandoAlta === 'guardando'
                  ? 'Cifrando y guardando...'
                  : '4. Registrar credencial cifrada'}
              </button>
            </div>
          </form>

          {/* Resumen rápido de credenciales multi-key registradas */}
          {credenciales.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Credenciales Registradas en Bóveda ({credenciales.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setPestanaActiva('prioridades')}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Administrar prioridades y failover →
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Prio.</th>
                      <th className="py-2 pr-3 font-semibold">Alias / Proveedor</th>
                      <th className="py-2 pr-3 font-semibold">Máscara</th>
                      <th className="py-2 pr-3 font-semibold">Modelo Principal</th>
                      <th className="py-2 pr-3 font-semibold">Salud</th>
                      <th className="py-2 pr-3 font-semibold">Consumo</th>
                      <th className="py-2 font-semibold text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {credenciales.map((c) => {
                      const badge = ETIQUETAS_SALUD[c.estadoSalud] || {
                        texto: c.estadoSalud,
                        clase: 'bg-slate-100 text-slate-700 border-slate-200',
                      };
                      return (
                        <tr key={c.id} className="border-b border-slate-100 last:border-0">
                          <td className="py-2.5 pr-3 font-mono font-bold text-slate-900">
                            #{c.prioridad}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="font-semibold text-slate-900">{c.alias}</div>
                            <div className="text-[11px] text-slate-500">{c.nombreProveedor}</div>
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-700">
                            {c.mascaraVisible}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-700">
                            {c.modeloPrincipal || 'Sin asignar'}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.clase}`}>
                              {badge.texto}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 text-[11px] text-slate-600">
                            {c.consumo.solicitudesRealizadas} req ·{' '}
                            {(c.consumo.tokensEntrada + c.consumo.tokensSalida).toLocaleString('es-PE')} tok
                          </td>
                          <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => probarCredencialPorId(c)}
                              className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Probar
                            </button>
                            <button
                              type="button"
                              onClick={() => alternarHabilitadoCredencial(c)}
                              className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {c.habilitado ? 'Pausar' : 'Activar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => revocarCredencialPorId(c)}
                              className="rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                            >
                              Revocar
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tarjetas rápidas compatibles con M06 / pruebas E2E existentes */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Configuración Directa por Proveedor (Extracción Documental M06 y Compatibilidad)
              </h3>
              <span className="text-xs text-slate-500">
                Sincronizado con la credencial principal de cada proveedor
              </span>
            </div>

            {proveedores.map((p) => {
              const accionActual = procesandoProveedor[p.proveedor];
              const ocupado = Boolean(accionActual);
              const valorKey = apiKeysInput[p.proveedor] || '';
              const mostrar = Boolean(mostrarKey[p.proveedor]);

              return (
                <div
                  key={p.proveedor}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                  data-testid={`tarjeta-proveedor-ia-${p.proveedor}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                        <Sparkles className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-bold text-slate-900">{p.nombreProveedor}</h4>
                          <span data-testid={`estado-proveedor-ia-${p.proveedor}`}>
                            {renderBadgeEstado(p.estadoConexion)}
                          </span>
                          {p.estadoSalud && ETIQUETAS_SALUD[p.estadoSalud] && p.estadoSalud !== 'disponible' && p.tieneCredencial && (
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${ETIQUETAS_SALUD[p.estadoSalud].clase}`}
                            >
                              {ETIQUETAS_SALUD[p.estadoSalud].texto}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {p.tieneCredencial ? (
                            <>
                              Fuente única Bóveda{p.prioridadPrincipal ? ` #${p.prioridadPrincipal}` : ''}:{' '}
                              <span
                                className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700"
                                data-testid={`mascara-key-${p.proveedor}`}
                              >
                                {p.mascaraVisible || 'Configurada'}
                              </span>
                              <span className="ml-2 text-[11px] text-slate-500">
                                · Ámbitos: Asistente Logístico + M06
                              </span>
                            </>
                          ) : (
                            'Sin credencial registrada.'
                          )}
                        </p>
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        checked={habilitadosLocal[p.proveedor] ?? false}
                        onChange={(e) =>
                          setHabilitadosLocal((prev) => ({
                            ...prev,
                            [p.proveedor]: e.target.checked,
                          }))
                        }
                        data-testid={`toggle-habilitado-${p.proveedor}`}
                      />
                      Habilitar proveedor
                    </label>
                  </div>

                  {p.ultimoMensajeValidacion && (
                    <div
                      className={`mt-3 rounded-lg border px-3 py-2 text-xs ${p.estadoConexion === 'error'
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      data-testid={`mensaje-validacion-${p.proveedor}`}
                    >
                      {p.ultimoMensajeValidacion}
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        {p.tieneCredencial ? 'Actualizar API Key (dejar vacío para conservar)' : 'API Key'}
                      </label>
                      <div className="relative flex items-center">
                        <input
                          type={mostrar ? 'text' : 'password'}
                          value={valorKey}
                          onChange={(e) =>
                            setApiKeysInput((prev) => ({
                              ...prev,
                              [p.proveedor]: e.target.value,
                            }))
                          }
                          placeholder={p.tieneCredencial ? '••••••••••••••••••••••••••••' : 'Ingrese API Key'}
                          autoComplete="new-password"
                          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm font-mono text-slate-800 focus:border-blue-500 focus:outline-none"
                          data-testid={`input-apikey-${p.proveedor}`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setMostrarKey((prev) => ({
                              ...prev,
                              [p.proveedor]: !prev[p.proveedor],
                            }))
                          }
                          className="absolute right-2.5 text-slate-400 hover:text-slate-600"
                          title={mostrar ? 'Ocultar' : 'Mostrar'}
                        >
                          {mostrar ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Modelo IA seleccionado
                      </label>
                      <div className="relative flex items-center">
                        <Cpu className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
                        <select
                          value={modelosSeleccionados[p.proveedor] || ''}
                          onChange={(e) =>
                            setModelosSeleccionados((prev) => ({
                              ...prev,
                              [p.proveedor]: e.target.value,
                            }))
                          }
                          disabled={p.modelosDisponibles.length === 0}
                          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-blue-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                          data-testid={`select-modelo-${p.proveedor}`}
                        >
                          {p.modelosDisponibles.length === 0 ? (
                            <option value="">Valide primero su API Key para cargar modelos</option>
                          ) : (
                            p.modelosDisponibles.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.nombre} {m.recomendado ? '(Recomendado)' : ''}
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => manejarGuardar(p.proveedor)}
                        disabled={ocupado}
                        data-testid={`btn-guardar-ia-${p.proveedor}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {accionActual === 'guardando' ? 'Guardando...' : 'Guardar configuración'}
                      </button>

                      <button
                        type="button"
                        onClick={() => manejarValidar(p.proveedor)}
                        disabled={ocupado || (!p.tieneCredencial && !valorKey.trim())}
                        data-testid={`btn-validar-ia-${p.proveedor}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Zap className="h-3.5 w-3.5 text-amber-500" />
                        {accionActual === 'validando' ? 'Validando...' : 'Validar API Key'}
                      </button>

                      {p.tieneCredencial && (
                        <button
                          type="button"
                          onClick={() => manejarProbar(p.proveedor)}
                          disabled={ocupado}
                          data-testid={`btn-probar-ia-${p.proveedor}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                        >
                          <Play className="h-3.5 w-3.5" />
                          {accionActual === 'probando' ? 'Probando...' : 'Probar modelo'}
                        </button>
                      )}
                    </div>

                    {p.tieneCredencial && (
                      <button
                        type="button"
                        onClick={() => manejarEliminar(p.proveedor)}
                        disabled={ocupado}
                        data-testid={`btn-eliminar-ia-${p.proveedor}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {accionActual === 'eliminando' ? 'Revocando...' : 'Eliminar credencial'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PESTAÑA 2: MODELOS Y COMPATIBILIDAD                                   */}
      {/* ===================================================================== */}
      {pestanaActiva === 'modelos' && (
        <div className="space-y-4">
          {credenciales.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
              Registre al menos una credencial en «Proveedores y API Keys» para gestionar modelos principales y alternos.
            </div>
          ) : (
            credenciales.map((c) => {
              const disponibles = c.modelosDisponibles || [];
              return (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        #{c.prioridad} · {c.alias} ({c.nombreProveedor})
                      </h3>
                      <p className="text-xs text-slate-500">
                        Credencial {c.mascaraVisible} · {disponibles.length} modelo(s) en catálogo
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => probarCredencialPorId(c)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Refrescar modelos reales
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Modelo Principal
                      </label>
                      <select
                        value={c.modeloPrincipal || ''}
                        onChange={(e) =>
                          actualizarModelosCredencial(c, e.target.value, c.modelosAlternativos)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                      >
                        {disponibles.length === 0 && (
                          <option value={c.modeloPrincipal || ''}>
                            {c.modeloPrincipal || 'Sin catálogo cargado'}
                          </option>
                        )}
                        {disponibles.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nombre} {m.recomendado ? '(Recomendado)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Modelos Alternativos (fallback intra-credencial)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {disponibles
                          .filter((m) => m.id !== c.modeloPrincipal)
                          .map((m) => {
                            const marcado = c.modelosAlternativos.includes(m.id);
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  const nuevos = marcado
                                    ? c.modelosAlternativos.filter((x) => x !== m.id)
                                    : [...c.modelosAlternativos, m.id];
                                  actualizarModelosCredencial(c, c.modeloPrincipal || '', nuevos);
                                }}
                                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${marcado
                                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                                  : 'border-slate-200 bg-slate-50 text-slate-600'
                                  }`}
                              >
                                {marcado ? '✓ ' : '+ '}
                                {m.nombre}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  </div>

                  {disponibles.length > 0 && (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full border-collapse text-left text-[11px]">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-1.5 pr-3">ID Modelo</th>
                            <th className="py-1.5 pr-3">Capacidades</th>
                            <th className="py-1.5 pr-3">Contexto</th>
                            <th className="py-1.5">Vigencia</th>
                          </tr>
                        </thead>
                        <tbody>
                          {disponibles.map((m) => (
                            <tr key={m.id} className="border-b border-slate-100 last:border-0">
                              <td className="py-1.5 pr-3 font-mono font-semibold text-slate-800">
                                {m.id}
                              </td>
                              <td className="py-1.5 pr-3 space-x-1">
                                {m.soportaTexto !== false && (
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">Texto</span>
                                )}
                                {m.soportaDocumentos && (
                                  <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700">Documentos</span>
                                )}
                                {m.soportaExtraccionEstructurada && (
                                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">Estructurado</span>
                                )}
                                {m.soportaHerramientas && (
                                  <span className="rounded bg-purple-50 px-1.5 py-0.5 text-purple-700">Herramientas</span>
                                )}
                              </td>
                              <td className="py-1.5 pr-3 text-slate-600">
                                {m.limiteContextoTokens
                                  ? `${m.limiteContextoTokens.toLocaleString('es-PE')} tok`
                                  : 'N/D'}
                              </td>
                              <td className="py-1.5 text-slate-600 capitalize">
                                {m.estadoObsolescencia || 'activo'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PESTAÑA 3: PRIORIDADES Y FAILOVER                                     */}
      {/* ===================================================================== */}
      {pestanaActiva === 'prioridades' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Cola de Prioridades y Failover Automático (1..N)
              </h3>
              <p className="text-xs text-slate-600">
                El orquestador evalúa siempre desde la Prioridad #1 hacia abajo. Arrastre las filas
                o use los botones de subida/bajada y guarde el orden.
              </p>
            </div>
            <button
              type="button"
              data-testid="btn-v9-guardar-prioridades"
              disabled={!prioridadesModificadas || Boolean(procesandoCredId.__prioridades)}
              onClick={guardarOrdenPrioridades}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
            >
              <Save className="h-3.5 w-3.5" />
              {procesandoCredId.__prioridades ? 'Guardando orden...' : 'Guardar prioridades'}
            </button>
          </div>

          {ordenBorrador.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-500">
              No hay credenciales configuradas todavía.
            </p>
          ) : (
            <div className="space-y-2.5">
              {ordenBorrador.map((c, idx) => {
                const badge = ETIQUETAS_SALUD[c.estadoSalud] || {
                  texto: c.estadoSalud,
                  clase: 'bg-slate-100 text-slate-700 border-slate-200',
                };
                return (
                  <div
                    key={c.id}
                    draggable
                    onDragStart={() => setIdArrastrando(c.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => soltarEnPrioridad(idx)}
                    data-testid={`fila-v9-credencial-${c.id}`}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${idArrastrando === c.id
                      ? 'border-indigo-400 bg-indigo-50/40'
                      : 'border-slate-200 bg-slate-50/60'
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <GripVertical className="h-4 w-4 cursor-grab text-slate-400" />
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 font-mono text-xs font-bold text-white">
                        #{idx + 1}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{c.alias}</span>
                          <span className="text-xs text-slate-500">({c.nombreProveedor})</span>
                          <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-600 border border-slate-200">
                            {c.mascaraVisible}
                          </span>
                          <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.clase}`}>
                            {badge.texto}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                          <span>Modelo: <strong>{c.modeloPrincipal || 'N/A'}</strong></span>
                          <span>Failovers: <strong>{c.consumo.numeroFailovers}</strong></span>
                          <span>Latencia prom: <strong>{c.consumo.latenciaPromedioMs} ms</strong></span>
                          {c.ultimoError && (
                            <span className="text-red-700">Último error: {c.ultimoError}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`btn-v9-subir-prio-${c.id}`}
                        disabled={idx === 0}
                        onClick={() => moverPrioridadLocal(idx, -1)}
                        title="Subir prioridad"
                        className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        data-testid={`btn-v9-bajar-prio-${c.id}`}
                        disabled={idx === ordenBorrador.length - 1}
                        onClick={() => moverPrioridadLocal(idx, 1)}
                        title="Bajar prioridad"
                        className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        data-testid={`btn-v9-probar-cred-${c.id}`}
                        onClick={() => probarCredencialPorId(c)}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <Play className="h-3 w-3" />
                        Probar / Recuperar
                      </button>
                      <button
                        type="button"
                        data-testid={`btn-v9-toggle-cred-${c.id}`}
                        onClick={() => alternarHabilitadoCredencial(c)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Pause className="h-3 w-3" />
                        {c.habilitado ? 'Pausar' : 'Activar'}
                      </button>
                      <button
                        type="button"
                        data-testid={`btn-v9-revocar-cred-${c.id}`}
                        onClick={() => revocarCredencialPorId(c)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Revocar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PESTAÑA 4: LÍMITES Y CONSUMO (16 MÉTRICAS + AVISO DE SALDO EXTERNO)   */}
      {/* ===================================================================== */}
      {pestanaActiva === 'limites' && (
        <div className="space-y-4">
          <div
            data-testid="aviso-saldo-externo-no-disponible"
            className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
            <div>
              <strong>Transparencia de facturación externa:</strong>{' '}
              <span>Saldo externo no disponible para consulta automática</span>. Los proveedores
              públicos no exponen saldo financiero mediante API key operativa; el sistema controla
              presupuestos y topes locales exactos registrados por esta plataforma.
            </div>
          </div>

          {/* Grid de 16 métricas locales observables */}
          <div
            data-testid="metricas-v9-globales"
            className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4"
          >
            {[
              { label: '1. Credenciales totales', val: resumenMetricas.totalCredenciales },
              { label: '2. Credenciales disponibles', val: resumenMetricas.disponibles },
              { label: '3. En enfriamiento / recup.', val: resumenMetricas.enRecuperacion },
              { label: '4. Pausadas o con error', val: resumenMetricas.bloqueadasOInactivas },
              { label: '5. Solicitudes acumuladas', val: resumenMetricas.solicitudesTotal },
              { label: '6. Solicitudes exitosas', val: resumenMetricas.solicitudesExitosas },
              { label: '7. Solicitudes fallidas', val: resumenMetricas.solicitudesFallidas },
              { label: '8. Tasa de éxito (%)', val: `${resumenMetricas.tasaExitoPct}%` },
              { label: '9. Solicitudes hoy', val: resumenMetricas.solicitudesHoy },
              { label: '10. Solicitudes mes', val: resumenMetricas.solicitudesMes },
              { label: '11. Tokens de entrada', val: resumenMetricas.tokensEntrada.toLocaleString('es-PE') },
              { label: '12. Tokens de salida', val: resumenMetricas.tokensSalida.toLocaleString('es-PE') },
              { label: '13. Tokens totales', val: resumenMetricas.tokensTotales.toLocaleString('es-PE') },
              { label: '14. Costo estimado (USD)', val: `$${resumenMetricas.costoUsd.toFixed(4)}` },
              { label: '15. Latencia media (ms)', val: `${resumenMetricas.latenciaPromedio} ms` },
              { label: '16. Failovers / Alertas', val: `${resumenMetricas.totalFailovers} / ${resumenMetricas.alertasAuditoria}` },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm"
              >
                <div className="text-[11px] font-medium text-slate-500">{m.label}</div>
                <div className="mt-0.5 text-base font-bold text-slate-900">{m.val}</div>
              </div>
            ))}
          </div>

          {/* Controles de límites locales por credencial */}
          {credenciales.map((c) => {
            const ed = limitesEdicion[c.id] || {};
            return (
              <div
                key={c.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      #{c.prioridad} · {c.alias} ({c.nombreProveedor})
                    </h4>
                    <p className="text-xs text-slate-500">
                      Consumo actual: {c.consumo.solicitudesHoy} req hoy ·{' '}
                      {c.consumo.solicitudesMes} req mes · $
                      {c.consumo.costoEstimadoAcumuladoUsd.toFixed(4)} USD · {c.notaSaldoExterno}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid={`btn-v9-guardar-limites-${c.id}`}
                    disabled={procesandoCredId[c.id] === 'limites'}
                    onClick={() => guardarLimitesCredencial(c)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Guardar límites
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-6">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Límite diario (req)
                    </label>
                    <input
                      type="number"
                      min={1}
                      data-testid={`input-v9-limite-diario-${c.id}`}
                      value={ed.limiteDiarioSolicitudes || ''}
                      onChange={(e) =>
                        setLimitesEdicion((p) => ({
                          ...p,
                          [c.id]: { ...p[c.id], limiteDiarioSolicitudes: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Límite mensual (req)
                    </label>
                    <input
                      type="number"
                      min={1}
                      data-testid={`input-v9-limite-mensual-${c.id}`}
                      value={ed.limiteMensualSolicitudes || ''}
                      onChange={(e) =>
                        setLimitesEdicion((p) => ({
                          ...p,
                          [c.id]: { ...p[c.id], limiteMensualSolicitudes: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Tokens máx. total
                    </label>
                    <input
                      type="number"
                      min={1}
                      data-testid={`input-v9-limite-tokens-${c.id}`}
                      value={ed.tokensMaximosTotal || ''}
                      onChange={(e) =>
                        setLimitesEdicion((p) => ({
                          ...p,
                          [c.id]: { ...p[c.id], tokensMaximosTotal: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Presupuesto USD
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      data-testid={`input-v9-presupuesto-usd-${c.id}`}
                      value={ed.presupuestoMaximoUsd || ''}
                      onChange={(e) =>
                        setLimitesEdicion((p) => ({
                          ...p,
                          [c.id]: { ...p[c.id], presupuestoMaximoUsd: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Enfriamiento 429 (s)
                    </label>
                    <input
                      type="number"
                      min={1}
                      data-testid={`input-v9-cooldown-${c.id}`}
                      value={ed.enfriamientoSegundosRateLimit || '30'}
                      onChange={(e) =>
                        setLimitesEdicion((p) => ({
                          ...p,
                          [c.id]: { ...p[c.id], enfriamientoSegundosRateLimit: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Parada estricta
                    </label>
                    <select
                      value={ed.paradaEstrictaPresupuesto || 'true'}
                      onChange={(e) =>
                        setLimitesEdicion((p) => ({
                          ...p,
                          [c.id]: { ...p[c.id], paradaEstrictaPresupuesto: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                    >
                      <option value="true">Sí (failover al tope)</option>
                      <option value="false">Solo advertencia</option>
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PESTAÑA 5: REGISTRO Y AUDITORÍA                                       */}
      {/* ===================================================================== */}
      {pestanaActiva === 'auditoria' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-slate-700" />
              <h3 className="text-sm font-bold text-slate-900">
                Bitácora de Orquestación, Failover y Eventos Administrativos IA
              </h3>
            </div>
            <select
              value={filtroAuditoria}
              onChange={(e) => setFiltroAuditoria(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800"
            >
              <option value="todos">Todos los eventos</option>
              <option value="exitoso">Exitosos</option>
              <option value="failover">Failovers</option>
              <option value="recuperado">Recuperaciones</option>
              <option value="fallido">Fallidos</option>
              <option value="bloqueado">Bloqueados por límite</option>
              <option value="administrativo">Solo administrativos</option>
            </select>
          </div>

          <div className="overflow-x-auto" data-testid="tabla-v9-auditoria-ia">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Fecha / Hora</th>
                  <th className="py-2 pr-3">Evento</th>
                  <th className="py-2 pr-3">Credencial / Modelo</th>
                  <th className="py-2 pr-3">Resultado</th>
                  <th className="py-2 pr-3">Métricas</th>
                  <th className="py-2">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {eventosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No hay eventos registrados para el filtro seleccionado.
                    </td>
                  </tr>
                ) : (
                  eventosFiltrados.map((ev) => (
                    <tr key={ev.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 pr-3 whitespace-nowrap font-mono text-[11px] text-slate-600">
                        {new Date(ev.fechaIso).toLocaleString('es-PE')}
                      </td>
                      <td className="py-2 pr-3 font-semibold text-slate-800">{ev.tipoEvento}</td>
                      <td className="py-2 pr-3 text-slate-700">
                        <div>{ev.aliasConfiguracion || ev.proveedor || '-'}</div>
                        {ev.modelo && (
                          <div className="font-mono text-[10px] text-slate-500">{ev.modelo}</div>
                        )}
                      </td>
                      <td className="py-2 pr-3">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${ev.resultado === 'exitoso' || ev.resultado === 'recuperado'
                            ? 'bg-emerald-50 text-emerald-700'
                            : ev.resultado === 'failover'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-red-50 text-red-700'
                            }`}
                        >
                          {ev.resultado}
                        </span>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap text-[11px] text-slate-600">
                        {ev.latenciaMs ? `${ev.latenciaMs}ms` : '-'}{' '}
                        {ev.tokensEntrada || ev.tokensSalida
                          ? `· ${(ev.tokensEntrada || 0) + (ev.tokensSalida || 0)} tok`
                          : ''}
                      </td>
                      <td className="py-2 text-slate-700">{ev.detalle}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
