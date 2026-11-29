import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Gamepad2,
  Lightbulb,
  MessageSquare,
  Pause,
  Radio,
  RotateCw,
  Send,
  Smartphone,
  Star,
  Sun,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ChatMessage, HudSnapshot, TimePreset } from '../types/game';

interface GameHudProps {
  hud: HudSnapshot;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  muted: boolean;
  touchEnabled: boolean;
  isRotated: boolean;
  onToggleTouch: () => void;
  onToggleRotate: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenPhone: () => void;
  onAction: (action: 'interact' | 'horn' | 'radio' | 'lights' | 'shoot') => void;
  onTimePreset: (preset: TimePreset) => void;
  chatMessages: ChatMessage[];
  onSendChat: (text: string) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  minimapRef,
  muted,
  touchEnabled,
  isRotated,
  onToggleTouch,
  onToggleRotate,
  onToggleMute,
  onPause,
  onOpenPhone,
  onAction,
  onTimePreset,
  chatMessages,
  onSendChat,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyT' && hud.mode === 'multiplayer') {
        e.preventDefault();
        setChatOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.mode]);

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  return (
    <div className="absolute inset-0 z-10 pointer-events-none select-none flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: When touchEnabled, show compact Minimap here to free bottom-left for thumbstick */}
        <div className="flex flex-col gap-1.5">
          {touchEnabled && (
            <div className="flex flex-col gap-1">
              <div className="rounded-xl overflow-hidden border-2 border-slate-700/90 bg-slate-950 shadow-xl w-[84px] h-[84px] sm:w-[104px] sm:h-[104px]">
                <canvas ref={minimapRef} width={140} height={140} className="block w-full h-full" />
              </div>
              <div className="rounded-md bg-slate-950/90 border border-slate-700/80 px-2 py-0.5 flex items-center justify-between gap-1 text-[10px]">
                <span className="text-slate-200 font-semibold truncate max-w-[76px]">{hud.districtName}</span>
                {hud.vehicleType !== 'foot' && (
                  <span className="text-amber-400 font-bold tabular-nums">{hud.speedKmh}</span>
                )}
              </div>
            </div>
          )}

          {!touchEnabled && (
            <div className="pointer-events-auto flex items-center gap-2 rounded-lg bg-slate-950/85 border border-slate-700/80 px-3 py-1.5 text-xs text-slate-200">
              <span className="font-bold text-emerald-400">ঢাকা ভাইস</span>
              <span className="text-slate-500">|</span>
              {hud.mode === 'multiplayer' ? (
                <span className="flex items-center gap-1.5 text-rose-300 font-semibold">
                  <Users className="w-3.5 h-3.5" />
                  <span>{hud.roomId}</span>
                  <span className="tabular-nums text-slate-300">({hud.onlineCount})</span>
                </span>
              ) : (
                <span className="text-slate-300 font-medium">Offline Story</span>
              )}
            </div>
          )}
        </div>

        {/* Top-Center Active Mission or Toast */}
        <div className="flex flex-col items-center gap-1.5 max-w-[210px] sm:max-w-md text-center">
          {hud.activeMission && (
            <div className="rounded-lg bg-slate-950/90 border border-amber-500/70 px-2.5 sm:px-4 py-1.5 shadow-lg">
              <div className="flex items-center justify-center gap-2 text-[10px] sm:text-xs font-bold text-amber-400 uppercase tracking-wider">
                <span className="truncate max-w-[95px] sm:max-w-none">{hud.activeMission.titleBn}</span>
                <span className="tabular-nums text-white">{hud.activeMission.timeLeft}s</span>
                <span className="tabular-nums text-emerald-400">{hud.activeMission.distanceM}m</span>
              </div>
              <p className="hidden sm:block text-xs text-slate-200 mt-0.5">{hud.activeMission.stepLabel}</p>
            </div>
          )}

          {hud.toastMessage && (
            <div className="rounded-md bg-slate-950/90 border border-emerald-500/60 px-2.5 py-1 text-[11px] sm:text-xs font-medium text-emerald-200 shadow">
              {hud.toastMessage}
            </div>
          )}

          {hud.nearbySpeech && (
            <div className="rounded-lg bg-slate-950/92 border border-amber-400/55 px-3 py-1 text-[11px] sm:text-xs text-slate-100 shadow-lg">
              <span className="font-bold text-amber-300">{hud.nearbySpeech.speaker}: </span>
              <span>“{hud.nearbySpeech.text}”</span>
            </div>
          )}
        </div>

        {/* Top-Right GTA Stats Cluster */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            <div className="rounded-lg bg-slate-950/90 border border-slate-700/80 px-2.5 py-1 text-right">
              <div className="text-sm sm:text-base font-extrabold text-emerald-400 tabular-nums leading-none">
                ৳{hud.cash.toLocaleString()}
              </div>
              <div className="text-[9px] sm:text-[10px] text-slate-400 tabular-nums mt-0.5">{hud.timeLabel}</div>
            </div>

            <button
              type="button"
              onClick={onOpenPhone}
              title="Open Dhaka Phone [P]"
              className="p-2 rounded-lg bg-emerald-700/90 hover:bg-emerald-600 border border-emerald-400/70 text-white cursor-pointer"
            >
              <Smartphone className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onAction('radio')}
              title={`Radio: ${hud.radioLabel} [R]`}
              className="p-2 rounded-lg bg-slate-950/90 border border-slate-700/80 text-amber-300 cursor-pointer"
            >
              <Radio className="w-4 h-4" />
            </button>

            {touchEnabled && hud.mode === 'multiplayer' && (
              <button
                type="button"
                onClick={() => setChatOpen((o) => !o)}
                title="Multiplayer Chat"
                className="p-2 rounded-lg bg-rose-700/90 border border-rose-500/80 text-white cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleRotate}
              title={isRotated ? 'Exit Forced Landscape Rotation' : 'Rotate Screen to Landscape'}
              className={`p-2 rounded-lg border cursor-pointer ${
                isRotated
                  ? 'bg-amber-600/90 border-amber-400 text-slate-950'
                  : 'bg-slate-950/90 border-slate-700/80 text-slate-200'
              }`}
            >
              <RotateCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleTouch}
              title={touchEnabled ? 'Hide Touch Pad' : 'Show Phone Touch Pad'}
              className={`p-2 rounded-lg border cursor-pointer ${
                touchEnabled
                  ? 'bg-emerald-700/90 border-emerald-500 text-white'
                  : 'bg-slate-950/90 border-slate-700/80 text-slate-300'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
              className="p-2 rounded-lg bg-slate-950/90 border border-slate-700/80 text-slate-200 hover:text-white cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              title="Pause (Esc)"
              className="p-2 rounded-lg bg-slate-950/90 border border-slate-700/80 text-slate-200 hover:text-white cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Health Bar, Weapon Badge & Wanted Stars */}
          <div className="flex items-center gap-2 rounded-lg bg-slate-950/88 border border-slate-700/75 px-2.5 py-1">
            <div className="w-16 sm:w-24 h-2 rounded-sm bg-slate-800 overflow-hidden">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${hud.hp}%`,
                  backgroundColor: hud.hp > 40 ? '#10b981' : '#ef4444',
                }}
              />
            </div>
            <span className="text-[11px] font-bold text-slate-200 tabular-nums">{hud.hp}</span>

            <span className="text-[10px] font-extrabold uppercase text-amber-300 pl-1 border-l border-slate-700">
              {hud.weapon}
            </span>

            <div className="flex items-center gap-0.5 pl-1 border-l border-slate-700">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                    n <= hud.wanted ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Mobile Chat Drawer under top-right */}
          {touchEnabled && hud.mode === 'multiplayer' && chatOpen && (
            <div className="w-56 rounded-xl bg-slate-950/95 border border-slate-700/80 p-2 shadow-xl">
              <div className="max-h-24 overflow-y-auto space-y-1 text-[11px] mb-1.5">
                {chatMessages.length === 0 ? (
                  <div className="text-slate-500 italic">Room {hud.roomId} ({hud.onlineCount})</div>
                ) : (
                  chatMessages.slice(-6).map((c) => (
                    <div key={c.id}>
                      <span className="font-bold text-rose-400">{c.name}: </span>
                      <span className="text-slate-200">{c.text}</span>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handleChatSubmit} className="flex gap-1">
                <input
                  type="text"
                  value={chatInput}
                  maxLength={140}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Chat..."
                  className="flex-1 min-w-0 rounded bg-slate-900 border border-slate-700 px-2 py-1 text-xs text-white"
                />
                <button type="submit" className="p-1.5 rounded bg-rose-600 text-white">
                  <Send className="w-3 h-3" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Contextual Prompt */}
      <div className="flex flex-col items-center gap-2 mt-auto mb-20 sm:mb-3">
        {hud.interactPrompt && (
          <button
            type="button"
            onClick={() => onAction('interact')}
            className="pointer-events-auto rounded-lg bg-slate-950/92 border border-amber-400/80 px-3.5 py-1.5 text-xs sm:text-sm font-bold text-amber-300 shadow-lg cursor-pointer"
          >
            {hud.interactPrompt}
          </button>
        )}
      </div>

      {/* Desktop Bottom Row (hidden when Touch Pad is active so thumb zones stay clean) */}
      {!touchEnabled && (
        <div className="flex items-end justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="rounded-xl overflow-hidden border-2 border-slate-700/90 bg-slate-950 shadow-xl w-[140px] h-[140px]">
              <canvas ref={minimapRef} width={140} height={140} className="block w-full h-full" />
            </div>
            <div className="rounded-md bg-slate-950/88 border border-slate-700/80 px-2.5 py-1 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-200 font-semibold truncate max-w-[115px]">{hud.districtName}</span>
              {hud.vehicleType !== 'foot' && (
                <span className="text-amber-400 font-bold tabular-nums">{hud.speedKmh} km/h</span>
              )}
            </div>
          </div>

          <div className="pointer-events-auto flex flex-col items-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="flex items-center gap-1 rounded-t-lg bg-slate-950/90 border border-b-0 border-slate-700/80 px-3 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{dockCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
            </button>

            {!dockCollapsed && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-slate-950/92 border border-slate-700/80 px-3 py-2 shadow-2xl">
                <button
                  type="button"
                  onClick={onOpenPhone}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-xs font-bold text-white cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>[P] Phone</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAction('shoot')}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-700 hover:bg-rose-600 text-xs font-bold text-white cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>[G] Shoot</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAction('interact')}
                  className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-bold text-emerald-300 cursor-pointer"
                >
                  [E] {hud.vehicleType === 'foot' ? 'Car / Use' : 'Exit'}
                </button>
                <button
                  type="button"
                  onClick={() => onAction('horn')}
                  className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 cursor-pointer"
                >
                  [H] Horn
                </button>
                <button
                  type="button"
                  onClick={() => onAction('radio')}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-300 cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>{hud.radioLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAction('lights')}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    hud.headlightsOn ? 'bg-amber-600/30 text-amber-200 border border-amber-500/40' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>[L]</span>
                </button>
                <div className="flex items-center gap-1 pl-1 border-l border-slate-700">
                  <Sun className="w-3.5 h-3.5 text-amber-400 mr-0.5" />
                  {(['dawn', 'noon', 'sunset', 'night'] as TimePreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onTimePreset(p)}
                      className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-[11px] capitalize text-slate-300 cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
                {hud.mode === 'multiplayer' && (
                  <button
                    type="button"
                    onClick={() => setChatOpen((o) => !o)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-700 hover:bg-rose-600 text-xs font-semibold text-white cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Chat [T]</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col items-end gap-2 w-[230px]">
            {hud.mode === 'multiplayer' && chatOpen && (
              <div className="pointer-events-auto w-full rounded-xl bg-slate-950/92 border border-slate-700/80 p-2.5 shadow-xl">
                <div className="max-h-32 overflow-y-auto space-y-1 text-xs mb-2">
                  {chatMessages.length === 0 ? (
                    <div className="text-slate-500 italic">Say Salam to Dhaka players...</div>
                  ) : (
                    chatMessages.slice(-8).map((c) => (
                      <div key={c.id} className="leading-snug">
                        <span className="font-bold text-rose-400">{c.name}: </span>
                        <span className="text-slate-200">{c.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handleChatSubmit} className="flex gap-1">
                  <input
                    type="text"
                    value={chatInput}
                    maxLength={140}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type message..."
                    className="flex-1 min-w-0 rounded bg-slate-900 border border-slate-700 px-2 py-1 text-xs text-white focus:outline-none focus:border-rose-500"
                  />
                  <button
                    type="submit"
                    className="p-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}

            <div className="rounded-lg bg-slate-950/85 border border-slate-700/80 px-3 py-1.5 text-right">
              <div className="text-xs font-bold text-slate-100">{hud.vehicleLabel}</div>
              <div className="text-[10px] text-slate-400 tabular-nums">Jobs Done: {hud.missionsCompleted}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
