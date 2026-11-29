import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { InGamePhone } from './components/InGamePhone';
import { MobileControls } from './components/MobileControls';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { DhakaGameEngine } from './game/engine';
import { MultiplayerClient } from './game/multiplayer';
import type {
  ChatMessage,
  GameMode,
  HudSnapshot,
  RadioStationId,
  TimePreset,
  VehicleType,
  WeaponType,
} from './types/game';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'offline',
  hp: 100,
  cash: 500,
  wanted: 0,
  speedKmh: 0,
  vehicleType: 'foot',
  vehicleLabel: 'On Foot',
  weapon: 'pistol',
  districtName: 'শহীদ মিনার চত্বর · Shaheed Minar',
  timeOfDay: 0.72,
  timeLabel: '05:16 PM',
  headlightsOn: true,
  radioStation: 0,
  radioLabel: 'Radio Off',
  interactPrompt: null,
  activeMission: null,
  toastMessage: null,
  nearbySpeech: null,
  missionsCompleted: 0,
  onlineCount: 1,
  roomId: 'DHAKA-1',
  wsConnected: false,
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    window.innerWidth < 900
  );
}

function getViewportSize(): { w: number; h: number } {
  if (typeof window === 'undefined') return { w: 1280, h: 720 };
  return { w: window.innerWidth, h: window.innerHeight };
}

async function tryNativeLandscapeLock(): Promise<void> {
  try {
    const docEl = document.documentElement as HTMLElement & {
      requestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement && docEl.requestFullscreen) {
      await docEl.requestFullscreen().catch(() => {});
    }
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: 'landscape' | 'portrait') => Promise<void>;
    };
    if (orient?.lock) {
      await orient.lock('landscape').catch(() => {});
    }
  } catch {
    // Graceful fallback to CSS 90deg landscape container
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DhakaGameEngine | null>(null);
  const mpRef = useRef<MultiplayerClient | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [touchEnabled, setTouchEnabled] = useState<boolean>(detectTouchDevice);
  const [forceRotate, setForceRotate] = useState<boolean>(() => detectTouchDevice());
  const [viewport, setViewport] = useState<{ w: number; h: number }>(getViewportSize);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // Rotate game view 90deg into landscape whenever user holds a phone in portrait mode
  const isCssRotated = forceRotate && viewport.h > viewport.w;

  useEffect(() => {
    const handleResize = () => {
      setViewport(getViewportSize());
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const mp = new MultiplayerClient({
      onStatusChange: (connected, count, serverTime) => {
        engineRef.current?.setNetworkMeta(connected, count, serverTime);
      },
      onPlayersSync: (players, selfId) => {
        engineRef.current?.syncRemotePlayers(players, selfId);
      },
      onChatMessage: (msg) => {
        setChatMessages((prev) => [...prev.slice(-24), msg]);
      },
      onRemoteHorn: (vehicleType) => {
        engineRef.current?.audio.playHorn(vehicleType);
      },
    });
    mpRef.current = mp;

    const engine = new DhakaGameEngine(container, {
      onHudUpdate: (nextHud) => {
        setHud(nextHud);
      },
      onEmitPlayerState: (payload) => {
        mp.sendState(payload);
      },
      onEmitHorn: () => {
        mp.sendHorn();
      },
    });
    engineRef.current = engine;

    return () => {
      mp.disconnect();
      engine.dispose();
      engineRef.current = null;
      mpRef.current = null;
    };
  }, []);

  // Sync rotated coordinate mapping + resize renderer whenever rotation state changes
  useEffect(() => {
    engineRef.current?.setCssRotated(isCssRotated);
  }, [isCssRotated, viewport.w, viewport.h]);

  // Attach minimap canvas whenever playing HUD mounts or touch layout toggles
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setMinimapCanvas(hud.phase === 'playing' ? minimapRef.current : null);
    }
  }, [hud.phase, touchEnabled]);

  // Toggle In-Game Phone via P key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyP' && hud.phase === 'playing') {
        e.preventDefault();
        setPhoneOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.phase]);

  const handleToggleRotate = useCallback(() => {
    if (viewport.h > viewport.w) {
      setForceRotate((prev) => {
        const next = !prev;
        if (next) void tryNativeLandscapeLock();
        return next;
      });
    } else {
      void tryNativeLandscapeLock();
      engineRef.current?.showToast('Already in Landscape view!', 2.0);
    }
  }, [viewport.h, viewport.w]);

  const handleStart = useCallback(
    (mode: GameMode, roomId: string, playerName: string) => {
      const engine = engineRef.current;
      const mp = mpRef.current;
      if (!engine || !mp) return;

      if (touchEnabled || viewport.h > viewport.w) {
        void tryNativeLandscapeLock();
      }

      setPhoneOpen(false);
      setChatMessages([]);
      if (mode === 'multiplayer') {
        const cleanRoom = roomId.trim().toUpperCase() || 'DHAKA-1';
        mp.connect(cleanRoom, playerName || 'DhakaRider', 0x059669);
        engine.startGame('multiplayer', cleanRoom);
      } else {
        mp.disconnect();
        engine.clearRemotePlayers();
        engine.startGame('offline', 'OFFLINE');
      }
    },
    [touchEnabled, viewport.h, viewport.w],
  );

  const handleToggleMute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !engine.audio.isMuted();
    engine.audio.setMuted(next);
    setMuted(next);
  }, []);

  const handleAction = useCallback((action: 'interact' | 'horn' | 'radio' | 'lights' | 'shoot') => {
    engineRef.current?.triggerAction(action);
  }, []);

  const handleAnalogMove = useCallback((x: number, y: number) => {
    engineRef.current?.setAnalogMove(x, y);
  }, []);

  const handleVirtualKey = useCallback((code: string, down: boolean) => {
    engineRef.current?.setVirtualKey(code, down);
  }, []);

  const handleTimePreset = useCallback(
    (preset: TimePreset) => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.setTimePreset(preset);
      if (hud.mode === 'multiplayer') {
        const map: Record<TimePreset, number> = {
          dawn: 0.28,
          noon: 0.5,
          sunset: 0.74,
          night: 0.96,
        };
        mpRef.current?.sendTimeChange(map[preset]);
      }
    },
    [hud.mode],
  );

  const handleSelectRadio = useCallback((id: RadioStationId) => {
    engineRef.current?.audio.setRadioStation(id);
  }, []);

  const handleMainMenu = useCallback(() => {
    setPhoneOpen(false);
    mpRef.current?.disconnect();
    engineRef.current?.clearRemotePlayers();
    engineRef.current?.setPhase('title');
  }, []);

  const handleSendChat = useCallback((text: string) => {
    mpRef.current?.sendChat(text);
  }, []);

  const handleCallVehicle = useCallback((type: Exclude<VehicleType, 'foot'>) => {
    engineRef.current?.spawnAndBoardVehicle(type);
  }, []);

  const handleSelectWeapon = useCallback((weapon: WeaponType) => {
    engineRef.current?.setWeapon(weapon);
  }, []);

  const handleStartMission = useCallback((missionId: string) => {
    engineRef.current?.startMissionById(missionId);
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Rotatable Landscape Game Shell */}
      <div
        className={isCssRotated ? 'overflow-hidden bg-slate-950' : 'fixed inset-0 w-full h-full overflow-hidden bg-slate-950'}
        style={
          isCssRotated
            ? {
                position: 'fixed',
                top: '50%',
                left: '50%',
                width: `${viewport.h}px`,
                height: `${viewport.w}px`,
                transform: 'translate(-50%, -50%) rotate(90deg)',
                transformOrigin: 'center center',
              }
            : undefined
        }
      >
        {/* Isolated Three.js WebGL Mount */}
        <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

        {hud.phase === 'title' && (
          <TitleScreen
            isRotated={isCssRotated}
            onToggleRotate={handleToggleRotate}
            onStart={handleStart}
          />
        )}

        {hud.phase === 'playing' && (
          <>
            <GameHud
              hud={hud}
              minimapRef={minimapRef}
              muted={muted}
              touchEnabled={touchEnabled}
              isRotated={isCssRotated}
              onToggleTouch={() => setTouchEnabled((v) => !v)}
              onToggleRotate={handleToggleRotate}
              onToggleMute={handleToggleMute}
              onPause={() => {
                setPhoneOpen(false);
                engineRef.current?.setPhase('paused');
              }}
              onOpenPhone={() => setPhoneOpen((o) => !o)}
              onAction={handleAction}
              onTimePreset={handleTimePreset}
              chatMessages={chatMessages}
              onSendChat={handleSendChat}
            />
            {touchEnabled && !phoneOpen && (
              <MobileControls
                vehicleType={hud.vehicleType}
                weapon={hud.weapon}
                cssRotated={isCssRotated}
                hasInteractPrompt={Boolean(hud.interactPrompt)}
                onAnalogMove={handleAnalogMove}
                onVirtualKey={handleVirtualKey}
                onAction={handleAction}
                onOpenPhone={() => setPhoneOpen(true)}
              />
            )}
            {phoneOpen && (
              <InGamePhone
                cash={hud.cash}
                hp={hud.hp}
                wanted={hud.wanted}
                weapon={hud.weapon}
                radioStation={hud.radioStation}
                missions={engineRef.current?.getMissionsList() ?? []}
                hasActiveMission={Boolean(hud.activeMission)}
                onClose={() => setPhoneOpen(false)}
                onCallVehicle={handleCallVehicle}
                onSelectWeapon={handleSelectWeapon}
                onSelectRadio={handleSelectRadio}
                onStartMission={handleStartMission}
                onOrderHeal={() => engineRef.current?.orderFoodHeal()}
                onBribePolice={() => engineRef.current?.bribePolice()}
              />
            )}
          </>
        )}

        {(hud.phase === 'paused' || hud.phase === 'wasted') && (
          <PauseModal
            phase={hud.phase}
            radioStation={hud.radioStation}
            onResume={() => engineRef.current?.setPhase('playing')}
            onRespawn={() => engineRef.current?.startGame(hud.mode, hud.roomId)}
            onMainMenu={handleMainMenu}
            onTimePreset={handleTimePreset}
            onSelectRadio={handleSelectRadio}
          />
        )}
      </div>
    </div>
  );
}
