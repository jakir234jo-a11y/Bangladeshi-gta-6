export type GameMode = 'offline' | 'multiplayer';
export type GamePhase = 'title' | 'playing' | 'paused' | 'wasted';
export type VehicleType = 'foot' | 'rickshaw' | 'cng' | 'bus' | 'sedan' | 'supercar' | 'police';
export type WeaponType = 'unarmed' | 'pistol' | 'smg';
export type TimePreset = 'dawn' | 'noon' | 'sunset' | 'night';
export type RadioStationId = 0 | 1 | 2 | 3 | 4;

export interface ShopDef {
  id: string;
  nameBn: string;
  nameEn: string;
  category: 'cha' | 'biryani' | 'pharmacy' | 'fashion' | 'grocery' | 'fuchka';
  x: number;
  z: number;
  healAmount: number;
  cost: number;
}

export interface MissionDef {
  id: string;
  titleBn: string;
  titleEn: string;
  description: string;
  type: 'delivery' | 'cng_fare' | 'race' | 'escape';
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  reward: number;
  timeLimit: number;
}

export interface ActiveMissionState {
  def: MissionDef;
  timeLeft: number;
  checkpointsHit: number;
  totalCheckpoints: number;
  targetX: number;
  targetZ: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  hp: number;
  cash: number;
  wanted: number;
  speedKmh: number;
  vehicleType: VehicleType;
  vehicleLabel: string;
  weapon: WeaponType;
  districtName: string;
  timeOfDay: number;
  timeLabel: string;
  headlightsOn: boolean;
  radioStation: RadioStationId;
  radioLabel: string;
  interactPrompt: string | null;
  activeMission: {
    titleEn: string;
    titleBn: string;
    timeLeft: number;
    distanceM: number;
    reward: number;
    stepLabel: string;
  } | null;
  toastMessage: string | null;
  nearbySpeech: { speaker: string; text: string } | null;
  missionsCompleted: number;
  onlineCount: number;
  roomId: string;
  wsConnected: boolean;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  avatarColor: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  vehicleType: VehicleType;
  vehicleColor: number;
  hp: number;
  wanted: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  name: string;
  text: string;
  timestamp: number;
}

export interface RoomListing {
  id: string;
  players: number;
}
