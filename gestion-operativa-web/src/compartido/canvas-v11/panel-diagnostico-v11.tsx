/**
 * HAL-076: PanelDiagnosticoV11 (Fase N)
 * HUD flotante de métricas de telemetría y switches de diagnóstico experimental
 * Sistema de Gestión Operativa — Los Andes de América
 */

import React, { useState } from 'react';
import { MetricTelemetryV11 } from './motor-capas-v11';

interface PanelDiagnosticoV11Props {
  telemetria: MetricTelemetryV11;
  onToggleBatching: (activo: boolean) => void;
  onToggleDirtyRendering: (activo: boolean) => void;
  onToggleTiling: (activo: boolean) => void;
  onToggleCulling: (activo: boolean) => void;
}

export const PanelDiagnosticoV11: React.FC<PanelDiagnosticoV11Props> = ({
  telemetria,
  onToggleBatching,
  onToggleDirtyRendering,
  onToggleTiling,
  onToggleCulling,
}) => {
  const [colapsado, setColapsado] = useState(false);

  const nombresLod: Record<number, string> = {
    0: '0 - Panorámico (5m)',
    1: '1 - Medio (1m)',
    2: '2 - Operativo (50cm)',
    3: '3 - Precisión (10cm)',
  };

  return (
    <div
      data-testid="hud-diagnostico-v11"
      className="fixed bottom-4 left-4 z-50 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-lg p-3 text-xs text-slate-100 shadow-2xl max-w-sm transition-all"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-700/60 pb-2 mb-2">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-semibold text-slate-200 uppercase tracking-wider text-[11px]">
            Motor Canvas CAD V11
          </span>
        </div>
        <button
          onClick={() => setColapsado(!colapsado)}
          data-testid="btn-colapsar-hud"
          className="text-slate-400 hover:text-white px-1.5 py-0.5 rounded text-[10px] bg-slate-800"
        >
          {colapsado ? 'Expandir' : 'Ocultar'}
        </button>
      </div>

      {!colapsado && (
        <div className="space-y-2">
          {/* Métricas de Cuadro y FPS reales */}
          <div className="grid grid-cols-2 gap-2 bg-slate-800/60 p-2 rounded">
            <div>
              <span className="text-slate-400 block text-[10px]">FPS Real / Estado:</span>
              <span
                data-testid="hud-metric-fps"
                className={`font-mono font-bold text-sm ${
                  telemetria.isIdle
                    ? 'text-slate-300'
                    : telemetria.fps >= 50
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                }`}
              >
                {telemetria.isIdle
                  ? 'En reposo (0 FPS)'
                  : `${telemetria.fps.toFixed(1)} FPS`}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">Frame Time:</span>
              <span
                data-testid="hud-metric-frametime"
                className="font-mono font-bold text-sm text-sky-400"
              >
                {telemetria.frameTimeMs.toFixed(2)} ms
              </span>
            </div>
          </div>

          {/* Métricas Gráficas y Memoria verificadas */}
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] pt-1">
            <div>
              <span className="text-slate-400">Draw Calls:</span>{' '}
              <span data-testid="hud-metric-drawcalls" className="font-mono font-semibold">
                {telemetria.drawCallsEfectivas}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Macro 50cm (vista/piso):</span>{' '}
              <span data-testid="hud-metric-macro-cells" className="font-mono">
                {(telemetria.macroceldasVisibles ?? 0).toLocaleString()} / {(telemetria.totalMacroAlmacen ?? 0).toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Micro 10cm (vista/piso):</span>{' '}
              <span data-testid="hud-metric-viewport-cells" className="font-mono">
                {telemetria.celdasLogicasVisibles.toLocaleString()} / {(telemetria.totalMicroAlmacen ?? 0).toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Escala real:</span>{' '}
              <span data-testid="hud-metric-scale" className="font-mono">
                {(telemetria.scalePxPorMetro ?? 0).toFixed(1)} px/m
              </span>
            </div>
            <div>
              <span className="text-slate-400">Tiles Visibles:</span>{' '}
              <span className="font-mono">{telemetria.tilesVisibles}</span>
            </div>
            <div>
              <span className="text-slate-400">Caché Base:</span>{' '}
              <span
                data-testid="hud-metric-cache"
                className={`font-mono ${telemetria.cacheSinMuestras ? 'text-slate-400' : 'text-emerald-400'}`}
              >
                {telemetria.cacheSinMuestras
                  ? 'Sin muestras'
                  : `${telemetria.cacheHitRatio.toFixed(1)}% (${telemetria.cacheHits ?? 0}/${(telemetria.cacheHits ?? 0) + (telemetria.cacheMisses ?? 0)})`}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Memoria JS:</span>{' '}
              <span className="font-mono text-slate-300">
                ~{telemetria.memoriaAproxMb.toFixed(1)} MB
              </span>
            </div>
            <div>
              <span className="text-slate-400">Nivel LOD:</span>{' '}
              <span className="font-mono text-indigo-300">
                {nombresLod[telemetria.nivelLod] || telemetria.nivelLod}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Rebuild Capa:</span>{' '}
              <span data-testid="hud-metric-rebuild" className="font-mono text-cyan-300">
                {(telemetria.tiempoReconstruccionCapaMs ?? 0).toFixed(2)} ms
              </span>
            </div>
            {telemetria.errorAnclajePx !== undefined && (
              <div>
                <span className="text-slate-400">Anclaje Zoom:</span>{' '}
                <span data-testid="hud-metric-anchor-error" className="font-mono text-emerald-300">
                  {telemetria.errorAnclajePx.toFixed(2)} px
                </span>
              </div>
            )}
          </div>

          {/* Interruptores de Diagnóstico A/B */}
          <div className="border-t border-slate-700/60 pt-2 space-y-1 text-[11px]">
            <label className="flex items-center justify-between cursor-pointer hover:bg-slate-800/40 px-1 py-0.5 rounded">
              <span className="text-slate-300">Run-Length Batching 2D</span>
              <input
                type="checkbox"
                data-testid="toggle-batching"
                checked={telemetria.batchingActivo}
                onChange={(e) => onToggleBatching(e.target.checked)}
                className="accent-indigo-500 rounded"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer hover:bg-slate-800/40 px-1 py-0.5 rounded">
              <span className="text-slate-300">Dirty Rendering & Scheduler</span>
              <input
                type="checkbox"
                data-testid="toggle-dirty-rendering"
                checked={telemetria.dirtyRenderingActivo}
                onChange={(e) => onToggleDirtyRendering(e.target.checked)}
                className="accent-indigo-500 rounded"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer hover:bg-slate-800/40 px-1 py-0.5 rounded">
              <span className="text-slate-300">Spatial Tiling</span>
              <input
                type="checkbox"
                data-testid="toggle-tiling"
                checked={telemetria.tilingActivo}
                onChange={(e) => onToggleTiling(e.target.checked)}
                className="accent-indigo-500 rounded"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
