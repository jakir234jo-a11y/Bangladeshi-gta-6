import React, { useEffect, useState } from 'react';
import { Globe, Play, RotateCw, Users, WifiOff } from 'lucide-react';
import type { GameMode, RoomListing } from '../types/game';

interface TitleScreenProps {
  isRotated: boolean;
  onToggleRotate: () => void;
  onStart: (mode: GameMode, roomId: string, playerName: string) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ isRotated, onToggleRotate, onStart }) => {
  const [mode, setMode] = useState<GameMode>('offline');
  const [roomId, setRoomId] = useState('DHAKA-1');
  const [playerName, setPlayerName] = useState('Tariq_BD');
  const [rooms, setRooms] = useState<RoomListing[]>([]);

  useEffect(() => {
    if (mode !== 'multiplayer') return;
    let active = true;
    fetch('/api/rooms')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.rooms)) {
          setRooms(data.rooms);
        }
      })
      .catch(() => {
        // Offline fallback gracefully ignored
      });
    return () => {
      active = false;
    };
  }, [mode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart(mode, roomId, playerName);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, roomId, playerName, onStart]);

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-6 md:p-10 overflow-y-auto pointer-events-none select-none">
      {/* Subtle dark edge vignette so live 3D Dhaka skyline shines in the center */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(9,13,26,0.88) 0%, rgba(9,13,26,0.45) 45%, rgba(9,13,26,0.08) 100%)',
        }}
      />

      {/* Top-Right Landscape Rotate Button */}
      <div className="absolute top-3 right-3 z-20 pointer-events-auto">
        <button
          type="button"
          onClick={onToggleRotate}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
            isRotated
              ? 'bg-amber-500 border-amber-300 text-slate-950'
              : 'bg-slate-950/90 border-slate-700 text-slate-200'
          }`}
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>{isRotated ? 'Rotated' : 'Landscape'}</span>
        </button>
      </div>

      {/* Top-left Bespoke Inline SVG Title Lockup + Mode Panel */}
      <div className="relative z-10 max-w-md pointer-events-auto my-auto sm:mt-4">
        <svg
          viewBox="0 0 460 148"
          className="w-full max-w-[270px] sm:max-w-[380px] h-auto drop-shadow-lg"
          aria-label="Dhaka Vice VI"
        >
          <defs>
            <linearGradient id="viceGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#fde047" />
            </linearGradient>
            <linearGradient id="bdGreen" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#059669" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
          </defs>
          <circle cx="385" cy="68" r="44" fill="#dc2626" opacity="0.92" />
          <rect x="10" y="18" width="236" height="24" rx="4" fill="url(#bdGreen)" />
          <text
            x="22"
            y="34"
            fill="#ecfdf5"
            fontSize="13"
            fontWeight="700"
            letterSpacing="2"
            fontFamily="sans-serif"
          >
            ঢাকা ভাইস · BANGLA OPEN WORLD
          </text>
          <text
            x="8"
            y="92"
            fill="url(#viceGrad)"
            fontSize="60"
            fontWeight="900"
            fontStyle="italic"
            letterSpacing="-2"
            fontFamily="sans-serif"
          >
            DHAKA
          </text>
          <text
            x="12"
            y="136"
            fill="#f8fafc"
            fontSize="44"
            fontWeight="900"
            letterSpacing="4"
            fontFamily="sans-serif"
          >
            VICE
          </text>
          <text
            x="352"
            y="84"
            fill="#fef08a"
            fontSize="48"
            fontWeight="900"
            fontStyle="italic"
            fontFamily="serif"
          >
            VI
          </text>
        </svg>

        <p className="mt-1 text-xs sm:text-sm text-slate-200 leading-snug max-w-sm">
          Explore Old Dhaka shops, Shaheed Minar &amp; Hatirjheel Bridges. Drive Rickshaws, CNGs, Buses &amp; Supercars with Phone &amp; Guns.
        </p>

        {/* Mode Switcher Card */}
        <div className="mt-2.5 sm:mt-4 rounded-xl bg-slate-950/92 border border-slate-700/80 p-3 sm:p-4 shadow-2xl">
          <div className="grid grid-cols-2 gap-2 mb-2.5 sm:mb-3">
            <button
              type="button"
              onClick={() => setMode('offline')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'offline'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <WifiOff className="w-4 h-4" />
              <span>Offline Free Roam</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('multiplayer')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'multiplayer'
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>Multiplayer Room</span>
            </button>
          </div>

          {mode === 'multiplayer' ? (
            <div className="space-y-2 mb-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                    Player Name
                  </label>
                  <input
                    type="text"
                    value={playerName}
                    maxLength={18}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs sm:text-sm text-white focus:outline-none focus:border-rose-500"
                    placeholder="Your Name"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                    Room Code
                  </label>
                  <input
                    type="text"
                    value={roomId}
                    maxLength={14}
                    onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs sm:text-sm text-white uppercase focus:outline-none focus:border-rose-500"
                    placeholder="DHAKA-1"
                  />
                </div>
              </div>

              {rooms.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-400 flex items-center gap-1 mr-1">
                    <Users className="w-3 h-3" /> Active:
                  </span>
                  {rooms.slice(0, 4).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRoomId(r.id)}
                      className={`text-xs px-2 py-0.5 rounded border cursor-pointer ${
                        roomId === r.id
                          ? 'bg-rose-600/30 border-rose-500 text-rose-200'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {r.id} ({r.players})
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-[11px] sm:text-xs text-emerald-300/90 mb-2.5">
              অফলাইন মোড · Plays 100% locally with AI traffic, Dhaka shops, Guns, Phone &amp; FM Songs.
            </p>
          )}

          <button
            type="button"
            onClick={() => onStart(mode, roomId, playerName)}
            className="w-full flex items-center justify-center gap-2 py-2.5 sm:py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm sm:text-base tracking-wide transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-slate-950" />
            <span>{mode === 'offline' ? 'ENTER DHAKA (OFFLINE)' : `JOIN ROOM ${roomId || 'DHAKA-1'}`}</span>
          </button>
        </div>
      </div>

      {/* Single Flat Control-Hint Line */}
      <div className="relative z-10 text-[10px] sm:text-xs text-slate-300/90 font-medium tracking-wide pt-1">
        WASD Move/Drive · P Phone · G Shoot · 1/2/3 Guns · E Car/Shop · H Horn · R Dhaka FM Songs · Esc Pause
      </div>
    </div>
  );
};
