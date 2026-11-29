import React, { useState } from 'react';
import {
  Briefcase,
  Car,
  Crosshair,
  Heart,
  Music,
  ShieldOff,
  Smartphone,
  X,
} from 'lucide-react';
import { RADIO_STATIONS } from '../game/audio';
import type { MissionDef, RadioStationId, VehicleType, WeaponType } from '../types/game';

interface InGamePhoneProps {
  cash: number;
  hp: number;
  wanted: number;
  weapon: WeaponType;
  radioStation: RadioStationId;
  missions: MissionDef[];
  hasActiveMission: boolean;
  onClose: () => void;
  onCallVehicle: (type: Exclude<VehicleType, 'foot'>) => void;
  onSelectWeapon: (weapon: WeaponType) => void;
  onSelectRadio: (station: RadioStationId) => void;
  onStartMission: (missionId: string) => void;
  onOrderHeal: () => void;
  onBribePolice: () => void;
}

type PhoneTab = 'ride' | 'guns' | 'songs' | 'jobs';

const CALL_VEHICLES: Array<{ type: Exclude<VehicleType, 'foot'>; label: string; sub: string }> = [
  { type: 'rickshaw', label: 'Bangla Rickshaw', sub: 'রিকশা · Easy turn' },
  { type: 'cng', label: 'Green CNG Auto', sub: 'সিএনজি · Agile' },
  { type: 'sedan', label: 'Dhaka Sedan', sub: 'কার · Fast street' },
  { type: 'bus', label: 'Lal-Sobuj Bus', sub: 'বাস · Heavy ram' },
  { type: 'supercar', label: 'Gulshan GT', sub: 'সুপারকার · Max speed' },
];

const WEAPONS: Array<{ id: WeaponType; label: string; sub: string }> = [
  { id: 'pistol', label: '9mm Pistol', sub: 'পিস্তল · Accurate single shot' },
  { id: 'smg', label: 'Dhaka SMG', sub: 'এসএমজি · Rapid auto-fire' },
  { id: 'unarmed', label: 'Unarmed', sub: 'খালি হাত · Put weapon away' },
];

export const InGamePhone: React.FC<InGamePhoneProps> = ({
  cash,
  hp,
  wanted,
  weapon,
  radioStation,
  missions,
  hasActiveMission,
  onClose,
  onCallVehicle,
  onSelectWeapon,
  onSelectRadio,
  onStartMission,
  onOrderHeal,
  onBribePolice,
}) => {
  const [tab, setTab] = useState<PhoneTab>('ride');

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-end p-3 sm:p-6 bg-slate-950/45 pointer-events-auto select-none"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Realistic Compact Smartphone Frame */}
      <div className="w-[310px] sm:w-[330px] max-h-[92%] flex flex-col rounded-[26px] bg-slate-950 border-[3px] border-slate-700 shadow-2xl overflow-hidden">
        {/* Top Phone Speaker & Status Bar */}
        <div className="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-800">
          <div className="flex items-center gap-1.5 text-emerald-400">
            <Smartphone className="w-3.5 h-3.5" />
            <span className="text-[11px] font-extrabold tracking-wide">ঢাকা ফোন · 5G</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-emerald-400 tabular-nums">৳{cash}</span>
            <span className="text-[11px] font-bold text-slate-300 tabular-nums">{hp} HP</span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Phone"
              className="p-1 rounded-full bg-slate-800 hover:bg-rose-600 text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* App Selector Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1.5 bg-slate-900/90 border-b border-slate-800">
          {(
            [
              { id: 'ride', label: 'গাড়ি', icon: Car },
              { id: 'guns', label: 'অস্ত্র', icon: Crosshair },
              { id: 'songs', label: 'গান', icon: Music },
              { id: 'jobs', label: 'কাজ', icon: Briefcase },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 mb-0.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* App Body */}
        <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
          {tab === 'ride' && (
            <>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold px-1">
                Pathao / Ride Call · গাড়ি ডাকুন
              </div>
              {CALL_VEHICLES.map((v) => (
                <button
                  key={v.type}
                  type="button"
                  onClick={() => {
                    onCallVehicle(v.type);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-900 hover:bg-emerald-950/70 border border-slate-800 hover:border-emerald-500/60 text-left transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-extrabold text-white">{v.label}</div>
                    <div className="text-[10px] text-slate-400">{v.sub}</div>
                  </div>
                  <span className="px-2 py-1 rounded-md bg-emerald-600 text-[10px] font-bold text-white">
                    CALL
                  </span>
                </button>
              ))}
            </>
          )}

          {tab === 'guns' && (
            <>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold px-1">
                Dhaka Armory · অস্ত্র বাছুন [Key 1 / 2 / 3]
              </div>
              {WEAPONS.map((w) => {
                const equipped = weapon === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      onSelectWeapon(w.id);
                    }}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      equipped
                        ? 'bg-amber-950/60 border-amber-400 text-white'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-600 text-slate-200'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-extrabold">{w.label}</div>
                      <div className="text-[10px] text-slate-400">{w.sub}</div>
                    </div>
                    <span
                      className={`px-2 py-1 rounded-md text-[10px] font-bold ${
                        equipped ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {equipped ? 'EQUIPPED' : 'EQUIP'}
                    </span>
                  </button>
                );
              })}
            </>
          )}

          {tab === 'songs' && (
            <>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold px-1">
                Dhaka FM Songs · গান শুনুন [Key R]
              </div>
              {RADIO_STATIONS.map((r) => {
                const playing = radioStation === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onSelectRadio(r.id)}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      playing
                        ? 'bg-emerald-950/70 border-emerald-400 text-white'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-600 text-slate-200'
                    }`}
                  >
                    <span className="text-xs font-bold">{r.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        playing ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {playing ? 'ON AIR' : 'PLAY'}
                    </span>
                  </button>
                );
              })}
            </>
          )}

          {tab === 'jobs' && (
            <>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold px-1">
                Emergency Services · জরুরি সেবা
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onOrderHeal}
                  className="flex flex-col items-start p-2.5 rounded-xl bg-slate-900 hover:bg-emerald-950/70 border border-slate-800 hover:border-emerald-500/60 cursor-pointer"
                >
                  <Heart className="w-4 h-4 text-emerald-400 mb-1" />
                  <span className="text-[11px] font-bold text-white">Kacchi Heal</span>
                  <span className="text-[10px] text-emerald-400 font-bold">৳100 · Full HP</span>
                </button>
                <button
                  type="button"
                  onClick={onBribePolice}
                  disabled={wanted === 0}
                  className={`flex flex-col items-start p-2.5 rounded-xl border ${
                    wanted > 0
                      ? 'bg-slate-900 hover:bg-amber-950/70 border-amber-500/60 cursor-pointer'
                      : 'bg-slate-900/50 border-slate-800 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <ShieldOff className="w-4 h-4 text-amber-400 mb-1" />
                  <span className="text-[11px] font-bold text-white">Clear Police</span>
                  <span className="text-[10px] text-amber-400 font-bold">৳200 · {wanted}★</span>
                </button>
              </div>

              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold px-1 pt-1">
                Dhaka Contracts · মিশন শুরু করুন
              </div>
              {missions.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={hasActiveMission}
                  onClick={() => {
                    onStartMission(m.id);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between p-2 rounded-xl border text-left ${
                    hasActiveMission
                      ? 'bg-slate-900/40 border-slate-800 opacity-55 cursor-not-allowed'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-800 hover:border-amber-500/60 cursor-pointer'
                  }`}
                >
                  <div className="pr-2">
                    <div className="text-[11px] font-bold text-white">{m.titleBn}</div>
                    <div className="text-[10px] text-slate-400">{m.titleEn}</div>
                  </div>
                  <span className="shrink-0 px-2 py-1 rounded bg-amber-500/20 border border-amber-500/50 text-[10px] font-extrabold text-amber-300">
                    ৳{m.reward}
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
