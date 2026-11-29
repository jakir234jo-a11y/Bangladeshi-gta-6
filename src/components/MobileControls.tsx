import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  Crosshair,
  Footprints,
  Smartphone,
  Volume2,
} from 'lucide-react';
import type { VehicleType, WeaponType } from '../types/game';

interface MobileControlsProps {
  vehicleType: VehicleType;
  weapon: WeaponType;
  cssRotated: boolean;
  hasInteractPrompt: boolean;
  onAnalogMove: (x: number, y: number) => void;
  onVirtualKey: (code: string, down: boolean) => void;
  onAction: (action: 'interact' | 'horn' | 'shoot') => void;
  onOpenPhone: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  vehicleType,
  weapon,
  cssRotated,
  hasInteractPrompt,
  onAnalogMove,
  onVirtualKey,
  onAction,
  onOpenPhone,
}) => {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const isDriving = vehicleType !== 'foot';
  const maxRadius = 38;

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    // Map screen pointer delta into clockwise-90deg rotated local container coordinates
    let dx = cssRotated ? rawDy : rawDx;
    let dy = cssRotated ? -rawDx : rawDy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobPos({ x: dx, y: dy });
    // +X = right, +Y = forward (up on rotated screen is negative dy)
    onAnalogMove(dx / maxRadius, -dy / maxRadius);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnobPos({ x: 0, y: 0 });
    onAnalogMove(0, 0);
  };

  const bindKeyButton = (code: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      onVirtualKey(code, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.stopPropagation();
      onVirtualKey(code, false);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      e.stopPropagation();
      onVirtualKey(code, false);
    },
  });

  return (
    <div className="absolute inset-x-0 bottom-3 z-20 pointer-events-none flex items-end justify-between px-4 md:px-6 select-none">
      {/* Left Thumb Zone: Analog Stick (On Foot) or Steer Left/Right (Driving) */}
      <div className="pointer-events-auto">
        {!isDriving ? (
          <div
            ref={stickRef}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (pointerIdRef.current !== null) return;
              pointerIdRef.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateStick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (pointerIdRef.current !== e.pointerId) return;
              updateStick(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (pointerIdRef.current === e.pointerId) resetStick();
            }}
            onPointerCancel={(e) => {
              if (pointerIdRef.current === e.pointerId) resetStick();
            }}
            className="relative w-26 h-26 rounded-full bg-slate-950/70 border-2 border-slate-500/75 flex items-center justify-center touch-none shadow-xl"
          >
            <div
              className="w-11 h-11 rounded-full bg-emerald-500/90 border-2 border-white/80 shadow-md pointer-events-none"
              style={{
                transform: `translate3d(${knobPos.x}px, ${knobPos.y}px, 0)`,
              }}
            />
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              {...bindKeyButton('KeyA')}
              aria-label="Steer Left"
              className="w-15 h-15 rounded-2xl bg-slate-950/80 active:bg-emerald-600 border-2 border-slate-500/80 flex items-center justify-center text-white touch-none shadow-xl"
            >
              <ArrowLeft className="w-7 h-7" />
            </button>
            <button
              type="button"
              {...bindKeyButton('KeyD')}
              aria-label="Steer Right"
              className="w-15 h-15 rounded-2xl bg-slate-950/80 active:bg-emerald-600 border-2 border-slate-500/80 flex items-center justify-center text-white touch-none shadow-xl"
            >
              <ArrowRight className="w-7 h-7" />
            </button>
          </div>
        )}
      </div>

      {/* Right Thumb Zone: Phone + Shoot + Interact + Gas/Brake/Jump */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {/* Secondary Action Row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onOpenPhone();
            }}
            aria-label="Open Phone"
            className="w-11 h-11 rounded-full bg-slate-950/85 active:bg-emerald-600 border border-emerald-400/70 flex items-center justify-center text-emerald-300 touch-none shadow-lg"
          >
            <Smartphone className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAction('horn');
            }}
            aria-label="Horn"
            className="w-11 h-11 rounded-full bg-slate-950/80 active:bg-amber-500 border border-slate-500/80 flex items-center justify-center text-amber-300 touch-none shadow-lg"
          >
            <Volume2 className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAction('interact');
            }}
            aria-label="Enter or Interact"
            className={`h-11 px-3.5 rounded-full border-2 flex items-center gap-1.5 font-extrabold text-xs touch-none shadow-lg ${
              hasInteractPrompt || isDriving
                ? 'bg-emerald-600 border-emerald-300 text-white'
                : 'bg-slate-950/80 border-slate-500/80 text-slate-200'
            }`}
          >
            {isDriving ? <Footprints className="w-4 h-4" /> : <Car className="w-4 h-4" />}
            <span>{isDriving ? 'EXIT' : 'CAR / USE'}</span>
          </button>
        </div>

        {/* Primary Thumb Row */}
        {!isDriving ? (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              {...bindKeyButton('ShiftLeft')}
              className="w-12 h-12 rounded-full bg-slate-950/80 active:bg-amber-500 border-2 border-slate-500/80 text-[11px] font-extrabold text-slate-100 touch-none shadow-xl"
            >
              RUN
            </button>
            <button
              type="button"
              {...bindKeyButton('KeyG')}
              aria-label="Shoot Weapon"
              className="w-15 h-15 rounded-full bg-rose-600/95 active:bg-rose-400 border-2 border-rose-200 flex flex-col items-center justify-center text-white touch-none shadow-xl"
            >
              <Crosshair className="w-6 h-6" />
              <span className="text-[9px] font-black uppercase">
                {weapon === 'unarmed' ? 'FIRE' : weapon}
              </span>
            </button>
            <button
              type="button"
              {...bindKeyButton('Space')}
              className="w-14 h-14 rounded-full bg-amber-500/90 active:bg-amber-400 border-2 border-white/80 text-xs font-black text-slate-950 touch-none shadow-xl"
            >
              JUMP
            </button>
          </div>
        ) : (
          <div className="flex items-end gap-2">
            <button
              type="button"
              {...bindKeyButton('KeyG')}
              aria-label="Shoot"
              className="w-12 h-12 rounded-xl bg-rose-700/90 active:bg-rose-500 border border-rose-300/80 flex items-center justify-center text-white touch-none shadow-xl"
            >
              <Crosshair className="w-5 h-5" />
            </button>
            <button
              type="button"
              {...bindKeyButton('Space')}
              className="w-12 h-12 rounded-xl bg-slate-950/80 active:bg-amber-600 border border-slate-500/80 text-[10px] font-bold text-amber-300 touch-none shadow-xl"
            >
              DRIFT
            </button>
            <button
              type="button"
              {...bindKeyButton('KeyS')}
              aria-label="Brake or Reverse"
              className="w-14 h-15 rounded-2xl bg-rose-700/90 active:bg-rose-500 border-2 border-rose-300/80 flex flex-col items-center justify-center text-white touch-none shadow-xl"
            >
              <ArrowDown className="w-5 h-5" />
              <span className="text-[9px] font-extrabold">BRAKE</span>
            </button>
            <button
              type="button"
              {...bindKeyButton('KeyW')}
              aria-label="Accelerate"
              className="w-15 h-18 rounded-2xl bg-emerald-600/95 active:bg-emerald-400 border-2 border-emerald-200/90 flex flex-col items-center justify-center text-white touch-none shadow-xl"
            >
              <ArrowUp className="w-6 h-6" />
              <span className="text-[10px] font-black">GAS</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
