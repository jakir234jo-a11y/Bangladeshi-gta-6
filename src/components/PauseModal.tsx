import React from 'react';
import { Home, Play, RotateCcw, Radio, Sun } from 'lucide-react';
import { RADIO_STATIONS } from '../game/audio';
import type { GamePhase, RadioStationId, TimePreset } from '../types/game';

interface PauseModalProps {
  phase: Extract<GamePhase, 'paused' | 'wasted'>;
  radioStation: RadioStationId;
  onResume: () => void;
  onRespawn: () => void;
  onMainMenu: () => void;
  onTimePreset: (preset: TimePreset) => void;
  onSelectRadio: (id: RadioStationId) => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  phase,
  radioStation,
  onResume,
  onRespawn,
  onMainMenu,
  onTimePreset,
  onSelectRadio,
}) => {
  const isWasted = phase === 'wasted';

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 overflow-y-auto">
      <div className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 p-5 shadow-2xl">
        <div className="text-center mb-5">
          <div className="text-xs font-bold uppercase tracking-widest text-emerald-400">
            {isWasted ? 'Dhaka Medical Center' : 'Dhaka Vice VI · Paused'}
          </div>
          <h2
            className={`text-3xl font-black italic mt-1 ${
              isWasted ? 'text-rose-500' : 'text-amber-400'
            }`}
          >
            {isWasted ? 'WASTED · আহত' : 'GAME PAUSED'}
          </h2>
          {isWasted && (
            <p className="text-xs text-slate-300 mt-1">
              You were patched up at Dhaka Medical. Ready to hit the streets again?
            </p>
          )}
        </div>

        {!isWasted && (
          <div className="space-y-4 mb-6">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-2">
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>Time of Day Atmosphere</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(['dawn', 'noon', 'sunset', 'night'] as TimePreset[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onTimePreset(p)}
                    className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold capitalize text-slate-200 cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-2">
                <Radio className="w-3.5 h-3.5 text-emerald-400" />
                <span>Dhaka FM Radio</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {RADIO_STATIONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onSelectRadio(r.id)}
                    className={`py-2 px-2.5 rounded-lg text-xs font-semibold text-left transition-colors cursor-pointer ${
                      radioStation === r.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={isWasted ? onRespawn : onResume}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer"
          >
            {isWasted ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4 fill-slate-950" />}
            <span>{isWasted ? 'RESPAWN IN DHAKA' : 'RESUME GAME'}</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>MAIN MENU (OFFLINE / MULTIPLAYER)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
