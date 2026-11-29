import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  ActiveMissionState,
  GameMode,
  GamePhase,
  HudSnapshot,
  MissionDef,
  RemotePlayerState,
  ShopDef,
  TimePreset,
  VehicleType,
  WeaponType,
} from '../types/game';
import { GameAudio, RADIO_STATIONS } from './audio';
import {
  createCharacterModel,
  createVehicleModel,
  poseCharacterSeated,
  type CharacterRig,
  type VehicleRig,
} from './models';
import { createTextureBundle, type TextureBundle } from './textures';
import { buildDhakaWorld, ROAD_CENTERS, type BoxCollider, type WorldData } from './world';

// Pre-allocated math helpers (Zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();

const VEHICLE_STATS: Record<
  Exclude<VehicleType, 'foot'>,
  { label: string; maxSpeed: number; accel: number; turnRate: number; radius: number }
> = {
  rickshaw: { label: 'Bangla Rickshaw', maxSpeed: 13, accel: 11, turnRate: 2.6, radius: 1.3 },
  cng: { label: 'Dhaka CNG', maxSpeed: 23, accel: 18, turnRate: 2.4, radius: 1.4 },
  bus: { label: 'Lal-Sobuj Bus', maxSpeed: 21, accel: 10, turnRate: 1.5, radius: 2.6 },
  sedan: { label: 'Dhaka Sedan', maxSpeed: 32, accel: 22, turnRate: 2.1, radius: 1.8 },
  supercar: { label: 'Gulshan GT', maxSpeed: 46, accel: 34, turnRate: 2.3, radius: 1.8 },
  police: { label: 'Dhaka Police', maxSpeed: 36, accel: 26, turnRate: 2.2, radius: 1.8 },
};

const SHOPKEEPER_CHA_LINES = [
  'ভাই গরম দুধ চা এক কাপ দিই?',
  'আসেন মামা, চা আর বিস্কুট রেডি!',
  'স্পেশাল ঝাল ফুচকা বানিয়ে দিচ্ছি!',
  'আজকে চা খুব জমেছে, খেয়ে যান!',
];
const SHOPKEEPER_BAZAR_LINES = [
  'দাদা একদম তাজা সবজি, দেখে নিন!',
  'নদীর তাজা মাছ আর ফলমূল আছে!',
  'দাম একদম কম রাখবো ভাই, নেন!',
  'গরম কাচ্চি বিরিয়ানি রেডি আছে!',
];
const SHOPPER_LINES = [
  'মামা এক কেজি পেঁয়াজ ও আলু দিন!',
  'আজকে বাজারে অনেক ভিড় দেখছি!',
  'দাদা দামটা একটু কম রাখেন না!',
  'বাজার শেষ, এবার বাসায় যাই!',
];
const DRIVER_LINES = [
  'এই যে খালি রিকশা! কোথায় যাবেন?',
  'ভাই একটু সাইড দেন, যাচ্ছি!',
  'সিএনজি মিটারে যাবেন মামা?',
  'ফার্মগেট! শাহবাগ! তাড়াতাড়ি ওঠেন!',
];
const COMMUTER_LINES = [
  'ঢাকা শহরে আজকে দারুণ বাতাস!',
  'শহীদ মিনারের আড্ডাটা জমে উঠেছে!',
  'কেমন আছেন ভাই? সব ভালো তো?',
  'হাতিরঝিলে বিকেলে হাঁটতে খুব ভালো!',
];

interface WorldVehicle {
  id: string;
  type: Exclude<VehicleType, 'foot'>;
  color: number;
  rig: VehicleRig;
  driverRig?: CharacterRig;
  x: number;
  z: number;
  rotY: number;
  speed: number;
  isAi: boolean;
  isPolice: boolean;
  aiAxis: 'x' | 'z';
  aiDir: 1 | -1;
  aiLaneCoord: number;
  aiTargetSpeed: number;
  speechCooldown: number;
  voiceSeed: number;
}

type NpcRole = 'shopkeeper' | 'shopper' | 'commuter';

interface PedestrianNpc {
  rig: CharacterRig;
  role: NpcRole;
  labelBn: string;
  x: number;
  z: number;
  rotY: number;
  speed: number;
  walkPhase: number;
  panicTimer: number;
  state: 'walk' | 'browse' | 'chat';
  stateTimer: number;
  targetShop: ShopDef | null;
  homeShop: ShopDef | null;
  shopSpotX: number;
  shopSpotZ: number;
  speechCooldown: number;
  voiceSeed: number;
}

interface SpeechBubbleItem {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  targetObj: THREE.Object3D | null;
  yOffset: number;
  life: number;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface RemoteActorVisual {
  id: string;
  name: string;
  avatarColor: number;
  vehicleType: VehicleType;
  vehicleColor: number;
  charRig: CharacterRig;
  vehicleRig: VehicleRig | null;
  x: number;
  y: number;
  z: number;
  rotY: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetRotY: number;
  speed: number;
  walkPhase: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onEmitPlayerState?: (payload: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    speed: number;
    vehicleType: VehicleType;
    vehicleColor: number;
    hp: number;
    wanted: number;
  }) => void;
  onEmitHorn?: () => void;
}

export class DhakaGameEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private callbacks: EngineCallbacks;
  public audio: GameAudio;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private headlightSpot: THREE.SpotLight;
  private textures: TextureBundle;
  private world: WorldData;

  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private lastHudPush = 0;
  private lastMinimapPush = 0;
  private lastNetPush = 0;

  // Game State
  private phase: GamePhase = 'title';
  private mode: GameMode = 'offline';
  private roomId = 'DHAKA-1';
  private wsConnected = false;
  private onlineCount = 1;
  private timeOfDay = 0.72; // Start at iconic GTA-6 Dhaka Sunset

  // Player State
  private playerRig: CharacterRig;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 22;
  private playerVy = 0;
  private playerRotY = Math.PI;
  private playerWalkPhase = 0;
  private hp = 100;
  private cash = 500;
  private wanted = 0;
  private wantedDecayTimer = 0;
  private headlightsOn = true;
  private missionsCompleted = 0;
  private activeVehicle: WorldVehicle | null = null;
  private weapon: WeaponType = 'pistol';
  private fireCooldown = 0;
  private aimTimer = 0;
  private cssRotated = false;

  // Missions & Beacons
  private activeMission: ActiveMissionState | null = null;
  private missionBeacons: Map<string, THREE.Mesh> = new Map();
  private targetBeacon: THREE.Mesh;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private nearbySpeech: { speaker: string; text: string } | null = null;
  private nearbySpeechTimer = 0;

  // Camera
  private camYaw = Math.PI;
  private camPitch = 0.34;
  private camDist = 9.5;
  private camTargetPos = new THREE.Vector3(0, 2, 22);
  private draggingCam = false;
  private camPointerId: number | null = null;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  // Entities
  private vehicles: WorldVehicle[] = [];
  private pedestrians: PedestrianNpc[] = [];
  private particles: ParticleItem[] = [];
  private bulletTracers: Array<{ mesh: THREE.Mesh; vx: number; vz: number; life: number }> = [];
  private speechBubbles: SpeechBubbleItem[] = [];
  private remoteActors: Map<string, RemoteActorVisual> = new Map();

  // Inputs
  private heldKeys: Set<string> = new Set();
  private justPressed: Set<string> = new Set();
  private analogX = 0;
  private analogY = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.audio = new GameAudio();

    // Load offline saved cash/missions
    try {
      const saved = localStorage.getItem('dhaka_vice_save');
      if (saved) {
        const parsed = JSON.parse(saved) as { cash?: number; missions?: number };
        if (typeof parsed.cash === 'number') this.cash = Math.max(200, parsed.cash);
        if (typeof parsed.missions === 'number') this.missionsCompleted = parsed.missions;
      }
    } catch {
      // Ignore storage errors
    }

    // 1. Software WebGL Guard
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xfb7185, 0.0032);

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.3,
      460,
    );

    // 2. Mandatory Studio Environment Reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3. Lighting Rig (Warm Sun Key + Cool Hemisphere Fill)
    this.hemiLight = new THREE.HemisphereLight(0xf472b6, 0x1e293b, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffedd5, 1.35);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const sd = 75;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight, this.sunLight.target);

    this.headlightSpot = new THREE.SpotLight(0xfef9c3, 0, 42, Math.PI / 5, 0.45, 1.4);
    this.scene.add(this.headlightSpot, this.headlightSpot.target);

    // 4. Procedural Textures & Dhaka World
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createTextureBundle(maxAniso);
    this.world = buildDhakaWorld(this.textures, this.isSoftwareGl);
    this.scene.add(this.world.worldGroup);

    // 5. Player Character
    this.playerRig = createCharacterModel(this.textures, {
      shirtColor: 0x059669, // Vibrant Bangladeshi emerald Panjabi
      lowerColor: 0x1e293b,
      hasCap: false,
    });
    this.playerRig.pistolGroup.visible = true;
    this.playerRig.group.position.set(this.playerX, 0, this.playerZ);
    this.scene.add(this.playerRig.group);

    // 6. Mission Start Beacons & Target Marker
    this.targetBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.4, 12, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.targetBeacon.visible = false;
    this.scene.add(this.targetBeacon);

    for (const m of this.world.missions) {
      const marker = new THREE.Mesh(
        new THREE.CylinderGeometry(1.8, 1.8, 7.5, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      marker.position.set(m.startX, 3.75, m.startZ);
      this.scene.add(marker);
      this.missionBeacons.set(m.id, marker);
    }

    // 7. Spawn Bangladeshi Vehicles, AI Traffic, Pedestrians & Particle Pool
    this.spawnInitialTrafficAndVehicles();
    this.spawnPedestrians();
    this.initParticlePool();

    this.world.updateLighting(
      this.timeOfDay,
      this.scene,
      this.sunLight,
      this.hemiLight,
      this.playerX,
      this.playerZ,
    );

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTimeMs = performance.now();
    this.tick();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  public startGame(mode: GameMode, roomId = 'DHAKA-1'): void {
    this.audio.unlock();
    this.mode = mode;
    this.roomId = roomId;
    this.phase = 'playing';
    this.hp = 100;
    this.wanted = 0;
    if (this.activeVehicle) {
      this.exitVehicle();
    }
    this.playerX = 0;
    this.playerZ = 22;
    this.playerY = 0;
    this.playerRotY = 0;
    this.camYaw = Math.PI;
    this.showToast(
      mode === 'multiplayer'
        ? `Room ${roomId} · Tap any Rickshaw/CNG/Car or press USE/E to ride!`
        : 'Rickshaw & CNG right ahead! Tap a vehicle or press USE / [E] to drive.',
    );
    this.pushHud(true);
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase === 'playing') {
      this.audio.unlock();
    }
    this.pushHud(true);
  }

  public setTimePreset(preset: TimePreset): void {
    const map: Record<TimePreset, number> = {
      dawn: 0.28,
      noon: 0.5,
      sunset: 0.74,
      night: 0.96,
    };
    this.timeOfDay = map[preset];
    this.pushHud(true);
  }

  public setNetworkMeta(connected: boolean, onlineCount: number, serverTime?: number): void {
    this.wsConnected = connected;
    this.onlineCount = Math.max(1, onlineCount);
    if (typeof serverTime === 'number') {
      this.timeOfDay = serverTime;
    }
    this.pushHud(true);
  }

  public syncRemotePlayers(players: RemotePlayerState[], selfId: string): void {
    const activeIds = new Set<string>();
    for (const rp of players) {
      if (rp.id === selfId) continue;
      activeIds.add(rp.id);
      let actor = this.remoteActors.get(rp.id);
      if (!actor) {
        const charRig = createCharacterModel(this.textures, {
          shirtColor: rp.avatarColor || 0x38bdf8,
          lowerColor: 0x0f172a,
          hasCap: true,
        });
        this.scene.add(charRig.group);
        actor = {
          id: rp.id,
          name: rp.name,
          avatarColor: rp.avatarColor || 0x38bdf8,
          vehicleType: 'foot',
          vehicleColor: rp.vehicleColor || 0x10b981,
          charRig,
          vehicleRig: null,
          x: rp.x,
          y: rp.y,
          z: rp.z,
          rotY: rp.rotY,
          targetX: rp.x,
          targetY: rp.y,
          targetZ: rp.z,
          targetRotY: rp.rotY,
          speed: rp.speed,
          walkPhase: 0,
        };
        this.remoteActors.set(rp.id, actor);
      }

      if (actor.vehicleType !== rp.vehicleType) {
        if (actor.vehicleRig) {
          this.scene.remove(actor.vehicleRig.group);
          actor.vehicleRig = null;
        }
        actor.vehicleType = rp.vehicleType;
        if (rp.vehicleType !== 'foot') {
          actor.vehicleRig = createVehicleModel(
            rp.vehicleType,
            this.textures,
            rp.vehicleColor || 0x10b981,
            this.isSoftwareGl,
          );
          this.scene.add(actor.vehicleRig.group);
          actor.charRig.group.visible = false;
        } else {
          actor.charRig.group.visible = true;
        }
      }

      actor.targetX = rp.x;
      actor.targetY = rp.y;
      actor.targetZ = rp.z;
      actor.targetRotY = rp.rotY;
      actor.speed = rp.speed;
    }

    for (const [id, actor] of this.remoteActors.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(actor.charRig.group);
        if (actor.vehicleRig) this.scene.remove(actor.vehicleRig.group);
        this.remoteActors.delete(id);
      }
    }
  }

  public clearRemotePlayers(): void {
    for (const actor of this.remoteActors.values()) {
      this.scene.remove(actor.charRig.group);
      if (actor.vehicleRig) this.scene.remove(actor.vehicleRig.group);
    }
    this.remoteActors.clear();
  }

  public setVirtualKey(code: string, down: boolean): void {
    if (down) {
      if (!this.heldKeys.has(code)) {
        this.justPressed.add(code);
      }
      this.heldKeys.add(code);
    } else {
      this.heldKeys.delete(code);
    }
  }

  public setAnalogMove(x: number, y: number): void {
    this.analogX = THREE.MathUtils.clamp(x, -1, 1);
    this.analogY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setCssRotated(rotated: boolean): void {
    this.cssRotated = rotated;
    window.setTimeout(() => this.onResize(), 30);
  }

  public setWeapon(weapon: WeaponType): void {
    this.weapon = weapon;
    this.playerRig.pistolGroup.visible = weapon === 'pistol';
    this.playerRig.smgGroup.visible = weapon === 'smg';
    this.showToast(
      weapon === 'unarmed' ? 'Unarmed' : weapon === 'pistol' ? 'Equipped 9mm Pistol' : 'Equipped Dhaka SMG',
      2.0,
    );
    this.pushHud(true);
  }

  public getMissionsList(): MissionDef[] {
    return this.world.missions;
  }

  public startMissionById(id: string): void {
    const m = this.world.missions.find((item) => item.id === id);
    if (m) {
      this.startMission(m);
      this.pushHud(true);
    }
  }

  public spawnAndBoardVehicle(type: Exclude<VehicleType, 'foot'>): void {
    if (this.activeVehicle) {
      this.exitVehicle();
    }
    const sx = THREE.MathUtils.clamp(this.playerX + Math.sin(this.playerRotY) * 3.5, -210, 210);
    const sz = THREE.MathUtils.clamp(this.playerZ + Math.cos(this.playerRotY) * 3.5, -180, 180);
    const colorMap: Record<Exclude<VehicleType, 'foot'>, number> = {
      rickshaw: 0xbe185d,
      cng: 0x059669,
      bus: 0x047857,
      sedan: 0x0284c7,
      supercar: 0xf43f5e,
      police: 0xf8fafc,
    };
    const rig = createVehicleModel(type, this.textures, colorMap[type], this.isSoftwareGl);
    rig.group.position.set(sx, 0, sz);
    rig.group.rotation.y = this.playerRotY;
    this.scene.add(rig.group);
    const spawned: WorldVehicle = {
      id: `phone_${Date.now()}`,
      type,
      color: colorMap[type],
      rig,
      x: sx,
      z: sz,
      rotY: this.playerRotY,
      speed: 0,
      isAi: false,
      isPolice: false,
      aiAxis: 'z',
      aiDir: 1,
      aiLaneCoord: sx,
      aiTargetSpeed: 0,
      speechCooldown: 8,
      voiceSeed: 1,
    };
    this.vehicles.push(spawned);
    this.enterVehicle(spawned);
    this.pushHud(true);
  }

  public orderFoodHeal(): boolean {
    if (this.cash < 100) {
      this.showToast('Need ৳100 to order Kacchi Biryani!');
      return false;
    }
    this.cash -= 100;
    this.hp = 100;
    this.audio.playPickup();
    this.spawnBurst(this.playerX, 1.5, this.playerZ, 0x10b981, 12);
    this.showToast('Kacchi Delivered via Phone! HP Full!');
    this.saveOfflineProgress();
    this.pushHud(true);
    return true;
  }

  public bribePolice(): boolean {
    if (this.wanted === 0) {
      this.showToast('No active Police Wanted level!');
      return false;
    }
    if (this.cash < 200) {
      this.showToast('Need ৳200 to clear Wanted stars!');
      return false;
    }
    this.cash -= 200;
    this.wanted = 0;
    this.vehicles = this.vehicles.filter((v) => {
      if (v.isPolice) {
        this.scene.remove(v.rig.group);
        return false;
      }
      return true;
    });
    this.audio.playPickup();
    this.showToast('Wanted Stars Cleared!');
    this.pushHud(true);
    return true;
  }

  public triggerAction(action: 'interact' | 'horn' | 'radio' | 'lights' | 'shoot'): void {
    if (action === 'interact') this.justPressed.add('KeyE');
    if (action === 'horn') this.justPressed.add('KeyH');
    if (action === 'radio') this.justPressed.add('KeyR');
    if (action === 'lights') this.justPressed.add('KeyL');
    if (action === 'shoot') this.justPressed.add('KeyG');
  }

  public showToast(msg: string, duration = 3.6): void {
    this.toastMessage = msg;
    this.toastTimer = duration;
  }

  private spawnInitialTrafficAndVehicles(): void {
    // Hero parked vehicles near Shaheed Minar Chowk & Avenues so player can immediately drive anything!
    const parkedSpecs: Array<{
      type: Exclude<VehicleType, 'foot'>;
      x: number;
      z: number;
      rotY: number;
      color: number;
    }> = [
      { type: 'rickshaw', x: -5.5, z: 27, rotY: Math.PI / 4, color: 0xbe185d },
      { type: 'cng', x: 5.5, z: 27, rotY: -Math.PI / 4, color: 0x059669 },
      { type: 'supercar', x: 0, z: 35, rotY: Math.PI / 2, color: 0xf43f5e },
      { type: 'sedan', x: -38, z: 12, rotY: 0, color: 0x0284c7 },
      { type: 'bus', x: -42, z: -25, rotY: 0, color: 0x047857 },
      { type: 'cng', x: 48, z: -20, rotY: Math.PI, color: 0x059669 },
      { type: 'supercar', x: 122, z: 18, rotY: -Math.PI / 2, color: 0xf59e0b },
      { type: 'rickshaw', x: 145, z: 8, rotY: Math.PI / 2, color: 0xbe185d },
      { type: 'sedan', x: 208, z: -40, rotY: 0, color: 0x8b5cf6 },
      { type: 'cng', x: -120, z: 60, rotY: 0, color: 0x059669 },
    ];

    parkedSpecs.forEach((spec, idx) => {
      const rig = createVehicleModel(spec.type, this.textures, spec.color, this.isSoftwareGl);
      rig.group.position.set(spec.x, 0, spec.z);
      rig.group.rotation.y = spec.rotY;
      this.scene.add(rig.group);
      this.vehicles.push({
        id: `parked_${idx}`,
        type: spec.type,
        color: spec.color,
        rig,
        x: spec.x,
        z: spec.z,
        rotY: spec.rotY,
        speed: 0,
        isAi: false,
        isPolice: false,
        aiAxis: 'z',
        aiDir: 1,
        aiLaneCoord: spec.x,
        aiTargetSpeed: 0,
        speechCooldown: 8,
        voiceSeed: idx,
      });
    });

    // AI City Traffic roaming Dhaka avenues with visible seated human drivers!
    const aiTypes: Array<Exclude<VehicleType, 'foot'>> = ['rickshaw', 'cng', 'cng', 'sedan', 'bus', 'rickshaw', 'sedan'];
    const carColors = [0x0ea5e9, 0xe11d48, 0xf59e0b, 0xf8fafc, 0x10b981, 0x6366f1];
    const driverShirts = [0xf8fafc, 0x059669, 0x0284c7, 0xd97706, 0x7c3aed];

    for (let i = 0; i < 14; i++) {
      const vType = aiTypes[i % aiTypes.length];
      const color = carColors[i % carColors.length];
      const aiAxis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      const aiDir: 1 | -1 = i % 3 === 0 ? -1 : 1;
      const laneBase = ROAD_CENTERS[i % ROAD_CENTERS.length];
      const laneOffset = aiDir === 1 ? 3.2 : -3.2;
      const posAlong = -110 + ((i * 39) % 220);

      const x = aiAxis === 'z' ? laneBase + laneOffset : posAlong;
      const z = aiAxis === 'z' ? posAlong : laneBase + laneOffset;
      const rotY = aiAxis === 'z' ? (aiDir === 1 ? 0 : Math.PI) : aiDir === 1 ? Math.PI / 2 : -Math.PI / 2;

      const rig = createVehicleModel(vType, this.textures, color, this.isSoftwareGl);
      rig.group.position.set(x, 0, z);
      rig.group.rotation.y = rotY;

      // Seat realistic human driver inside AI vehicle
      const driverRig = createCharacterModel(this.textures, {
        shirtColor: driverShirts[i % driverShirts.length],
        lowerColor: 0x1e293b,
        hasCap: i % 2 === 0,
      });
      driverRig.group.scale.setScalar(0.92);
      poseCharacterSeated(driverRig, vType === 'rickshaw' || vType === 'cng');
      if (vType === 'rickshaw') {
        driverRig.group.position.set(0, 0.34, 0.28);
      } else if (vType === 'cng') {
        driverRig.group.position.set(0, 0.12, 0.56);
      } else if (vType === 'bus') {
        driverRig.group.position.set(0.58, 0.72, 2.95);
      } else {
        driverRig.group.position.set(-0.42, 0.18, 0.08);
      }
      rig.group.add(driverRig.group);
      this.scene.add(rig.group);

      const maxV = VEHICLE_STATS[vType].maxSpeed * 0.48;
      this.vehicles.push({
        id: `ai_${i}`,
        type: vType,
        color,
        rig,
        driverRig,
        x,
        z,
        rotY,
        speed: maxV,
        isAi: true,
        isPolice: false,
        aiAxis,
        aiDir,
        aiLaneCoord: laneBase + laneOffset,
        aiTargetSpeed: maxV,
        speechCooldown: 3 + (i % 6),
        voiceSeed: i + 10,
      });
    }
  }

  private spawnPedestrians(): void {
    const shirts = [0xf8fafc, 0x10b981, 0xf59e0b, 0xe11d48, 0x0284c7, 0x9333ea, 0x14b8a6];
    const lowers = [0x1e293b, 0x166534, 0x7c2d12, 0x334155, 0x991b1b];
    const shops = this.world.shops;

    // 1. Dedicated Shopkeepers tending every Cha Stall, Fuchka Cart, Kacha Bazar & Street Shop
    shops.forEach((shop, idx) => {
      const rig = createCharacterModel(this.textures, {
        shirtColor: shop.category === 'cha' ? 0xfef3c7 : shop.category === 'grocery' ? 0x059669 : 0xf8fafc,
        lowerColor: 0x7c2d12,
        hasCap: idx % 2 === 0,
        hasBeard: idx % 2 === 1,
      });
      const angleToCenter = Math.atan2(-shop.x, -shop.z);
      const sx = THREE.MathUtils.clamp(shop.x - Math.sin(angleToCenter) * 0.9, -145, 145);
      const sz = THREE.MathUtils.clamp(shop.z - Math.cos(angleToCenter) * 0.9, -145, 145);
      rig.group.position.set(sx, 0, sz);
      rig.group.rotation.y = angleToCenter;
      this.scene.add(rig.group);
      this.pedestrians.push({
        rig,
        role: 'shopkeeper',
        labelBn: shop.nameBn,
        x: sx,
        z: sz,
        rotY: angleToCenter,
        speed: 0,
        walkPhase: idx * 0.8,
        panicTimer: 0,
        state: 'browse',
        stateTimer: 999,
        targetShop: null,
        homeShop: shop,
        shopSpotX: sx,
        shopSpotZ: sz,
        speechCooldown: 2 + (idx % 5),
        voiceSeed: idx + 1,
      });
    });

    // 2. Autonomous Market Shoppers carrying Bazar bags & walking shop-to-shop
    for (let i = 0; i < 16; i++) {
      const isSaree = i % 3 === 0;
      const rig = createCharacterModel(this.textures, {
        shirtColor: shirts[i % shirts.length],
        lowerColor: lowers[i % lowers.length],
        isSaree,
        hasBag: true,
        hasCap: !isSaree && i % 4 === 0,
      });
      const initialShop = shops[i % Math.max(1, shops.length)] ?? null;
      const baseX = initialShop ? initialShop.x + (i % 2 === 0 ? 1.8 : -1.8) : Math.cos(i) * 24;
      const baseZ = initialShop ? initialShop.z + 1.8 : Math.sin(i) * 24;
      const [sx, sz] = this.resolveCollisions(baseX, baseZ, 0.5);
      rig.group.position.set(sx, 0, sz);
      this.scene.add(rig.group);
      const nextShop = shops[(i + 3) % Math.max(1, shops.length)] ?? null;
      this.pedestrians.push({
        rig,
        role: 'shopper',
        labelBn: isSaree ? 'ক্রেতা আপা' : 'ক্রেতা ভাই',
        x: sx,
        z: sz,
        rotY: Math.random() * Math.PI * 2,
        speed: 1.7 + (i % 3) * 0.35,
        walkPhase: i * 0.6,
        panicTimer: 0,
        state: i % 2 === 0 ? 'browse' : 'walk',
        stateTimer: 3 + (i % 4),
        targetShop: nextShop,
        homeShop: null,
        shopSpotX: sx,
        shopSpotZ: sz,
        speechCooldown: 2.5 + (i % 7),
        voiceSeed: i + 25,
      });
    }

    // 3. Street Commuters & Shaheed Minar / Lakeside Visitors walking & chatting in Dhaka
    for (let i = 0; i < 16; i++) {
      const isSaree = i % 4 === 0;
      const rig = createCharacterModel(this.textures, {
        shirtColor: shirts[(i + 2) % shirts.length],
        lowerColor: lowers[(i + 1) % lowers.length],
        isSaree,
        hasCap: !isSaree && i % 4 === 1,
        hasBeard: !isSaree && i % 5 === 0,
      });
      const angle = (i / 16) * Math.PI * 2;
      const dist = i < 8 ? 17 + (i % 3) * 4.5 : 36 + (i % 5) * 16;
      const [x, z] = this.resolveCollisions(Math.cos(angle) * dist, Math.sin(angle) * dist, 0.5);
      rig.group.position.set(x, 0, z);
      this.scene.add(rig.group);
      this.pedestrians.push({
        rig,
        role: 'commuter',
        labelBn: isSaree ? 'পথচারী আপা' : 'ঢাকাবাসী',
        x,
        z,
        rotY: angle + Math.PI / 2,
        speed: 1.85 + (i % 3) * 0.4,
        walkPhase: i * 0.7,
        panicTimer: 0,
        state: 'walk',
        stateTimer: 0,
        targetShop: null,
        homeShop: null,
        shopSpotX: x,
        shopSpotZ: z,
        speechCooldown: 3 + (i % 6),
        voiceSeed: i + 45,
      });
    }
  }

  private initParticlePool(): void {
    const geo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    for (let i = 0; i < 42; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5 });
    }
    const bulletGeo = new THREE.BoxGeometry(0.09, 0.09, 0.9);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    for (let i = 0; i < 16; i++) {
      const mesh = new THREE.Mesh(bulletGeo, bulletMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.bulletTracers.push({ mesh, vx: 0, vz: 0, life: 0 });
    }

    // Pooled 3D Overhead Bengali Speech Bubbles
    for (let i = 0; i < 5; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 360;
      canvas.height = 84;
      const ctx = canvas.getContext('2d')!;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(3.8, 0.9, 1);
      sprite.visible = false;
      this.scene.add(sprite);
      this.speechBubbles.push({ sprite, canvas, ctx, tex, targetObj: null, yOffset: 2.55, life: 0 });
    }
  }

  private showSpeechBubble(
    targetObj: THREE.Object3D,
    speaker: string,
    text: string,
    voiceSeed: number,
    distToPlayer: number,
    yOffset = 2.55,
  ): void {
    // Reuse existing bubble for same speaker if active, or pick an expired/oldest slot
    let slot = this.speechBubbles.find((b) => b.life > 0 && b.targetObj === targetObj);
    if (!slot) {
      slot = this.speechBubbles.find((b) => b.life <= 0) ?? this.speechBubbles[0];
    }
    if (!slot) return;

    const { ctx, canvas, tex, sprite } = slot;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Rounded pill speech bubble
    ctx.fillStyle = 'rgba(9, 18, 30, 0.92)';
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 6, canvas.width - 12, canvas.height - 16, 18);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 16px "Noto Sans Bengali", sans-serif';
    ctx.fillText(speaker, canvas.width / 2, 28, canvas.width - 28);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 20px "Noto Sans Bengali", sans-serif';
    ctx.fillText(text, canvas.width / 2, 57, canvas.width - 24);

    tex.needsUpdate = true;
    slot.targetObj = targetObj;
    slot.yOffset = yOffset;
    slot.life = 3.6;
    sprite.visible = true;
    sprite.position.set(targetObj.position.x, targetObj.position.y + yOffset, targetObj.position.z);

    if (this.phase === 'playing') {
      this.nearbySpeech = { speaker, text };
      this.nearbySpeechTimer = 3.6;
      this.audio.speakBengali(text, voiceSeed, distToPlayer);
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count = 8): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.life <= 0) {
        p.mesh.position.set(x, y, z);
        (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9;
        p.mesh.visible = true;
        p.vx = (Math.random() - 0.5) * 9;
        p.vy = 2 + Math.random() * 5;
        p.vz = (Math.random() - 0.5) * 9;
        p.life = 0.45 + Math.random() * 0.25;
        p.maxLife = p.life;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private spawnPolicePursuit(): void {
    const currentPolice = this.vehicles.filter((v) => v.isPolice).length;
    if (currentPolice >= Math.min(3, this.wanted)) return;
    const angle = Math.random() * Math.PI * 2;
    const px = THREE.MathUtils.clamp(this.playerX + Math.cos(angle) * 65, -145, 145);
    const pz = THREE.MathUtils.clamp(this.playerZ + Math.sin(angle) * 65, -145, 145);
    const rig = createVehicleModel('police', this.textures, 0xf8fafc, this.isSoftwareGl);
    const driverRig = createCharacterModel(this.textures, {
      shirtColor: 0x1e3a5f,
      lowerColor: 0x0f172a,
      isPolice: true,
    });
    driverRig.group.scale.setScalar(0.92);
    poseCharacterSeated(driverRig, false);
    driverRig.group.position.set(-0.42, 0.18, 0.08);
    rig.group.add(driverRig.group);
    rig.group.position.set(px, 0, pz);
    this.scene.add(rig.group);
    this.vehicles.push({
      id: `police_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      type: 'police',
      color: 0xf8fafc,
      rig,
      driverRig,
      x: px,
      z: pz,
      rotY: 0,
      speed: 14,
      isAi: true,
      isPolice: true,
      aiAxis: 'z',
      aiDir: 1,
      aiLaneCoord: px,
      aiTargetSpeed: 28,
      speechCooldown: 6,
      voiceSeed: 99,
    });
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    // Ignore typing in chat input
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

    if (e.code === 'Escape' && (this.phase === 'playing' || this.phase === 'paused')) {
      this.setPhase(this.phase === 'playing' ? 'paused' : 'playing');
      return;
    }

    if (!this.heldKeys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.heldKeys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private onBlur = (): void => {
    this.heldKeys.clear();
    this.analogX = 0;
    this.analogY = 0;
    this.draggingCam = false;
    this.camPointerId = null;
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if (this.camPointerId !== null) return;
    this.draggingCam = true;
    this.camPointerId = e.pointerId;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.draggingCam || e.pointerId !== this.camPointerId || this.phase !== 'playing') return;
    const rawDx = e.clientX - this.lastPointerX;
    const rawDy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const dx = this.cssRotated ? rawDy : rawDx;
    const dy = this.cssRotated ? -rawDx : rawDy;
    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, 0.12, 0.95);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.camPointerId || this.camPointerId === null) {
      const moved = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
      this.draggingCam = false;
      this.camPointerId = null;
      // Quick tap on a vehicle boards it directly!
      if (this.phase === 'playing' && !this.activeVehicle && moved < 10) {
        this.tryTapBoardVehicle(e.clientX, e.clientY);
      }
    }
  };

  private tryTapBoardVehicle(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (this.cssRotated) {
      this.pointerNdc.x = ((clientY - rect.top) / rect.height) * 2 - 1;
      this.pointerNdc.y = ((clientX - rect.left) / rect.width) * 2 - 1;
    } else {
      this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    }
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const groups = this.vehicles.map((v) => v.rig.group);
    const hits = this.raycaster.intersectObjects(groups, true);
    if (hits.length === 0) return;

    let hitObj: THREE.Object3D | null = hits[0].object;
    while (hitObj && !groups.includes(hitObj as THREE.Group)) {
      hitObj = hitObj.parent;
    }
    const tappedVehicle = this.vehicles.find((v) => v.rig.group === hitObj);
    if (!tappedVehicle) return;

    const dist = Math.hypot(tappedVehicle.x - this.playerX, tappedVehicle.z - this.playerZ);
    if (dist < 16) {
      this.enterVehicle(tappedVehicle);
    } else {
      this.showToast('Walk closer to tap & ride this vehicle!', 2.2);
    }
  }

  private onWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.006, 5.5, 18);
  };

  private resolveCollisions(x: number, z: number, radius: number): [number, number, boolean] {
    let nx = THREE.MathUtils.clamp(x, -225, 225);
    let nz = THREE.MathUtils.clamp(z, -195, 195);
    let hit = false;

    // Keep out of Hatirjheel Lake unless on one of the 3 Arch Bridges (z = -120, 0, 120)
    const onBridge =
      Math.abs(nz) <= 6.2 || Math.abs(nz - 120) <= 6.2 || Math.abs(nz + 120) <= 6.2;
    if (nx > 147 && nx < 197 && !onBridge) {
      if (nx < 172) nx = 147;
      else nx = 197;
      hit = true;
    }

    for (const c of this.world.colliders) {
      const closestX = Math.max(c.minX, Math.min(nx, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(nz, c.maxZ));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        hit = true;
        const dist = Math.sqrt(distSq) || 0.001;
        const push = radius - dist;
        nx += (dx / dist) * push;
        nz += (dz / dist) * push;
      }
    }
    return [nx, nz, hit];
  }

  private findNearestInteractable(): {
    prompt: string | null;
    vehicle: WorldVehicle | null;
    shop: ShopDef | null;
    mission: MissionDef | null;
  } {
    if (this.activeVehicle) {
      return { prompt: '[E] Exit Vehicle', vehicle: null, shop: null, mission: null };
    }

    let bestVehicle: WorldVehicle | null = null;
    let bestVDist = 100;
    for (const v of this.vehicles) {
      const limit = v.type === 'bus' ? 9.5 : 7.5;
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      if (d < limit && d < bestVDist) {
        bestVDist = d;
        bestVehicle = v;
      }
    }
    if (bestVehicle) {
      return {
        prompt: `Drive ${VEHICLE_STATS[bestVehicle.type].label} [E]`,
        vehicle: bestVehicle,
        shop: null,
        mission: null,
      };
    }

    for (const s of this.world.shops) {
      const d = Math.hypot(s.x - this.playerX, s.z - this.playerZ);
      if (d < 5.2) {
        return {
          prompt: `${s.nameBn} — Heal +${s.healAmount} HP (৳${s.cost}) [E]`,
          vehicle: null,
          shop: s,
          mission: null,
        };
      }
    }

    if (!this.activeMission) {
      for (const m of this.world.missions) {
        const d = Math.hypot(m.startX - this.playerX, m.startZ - this.playerZ);
        if (d < 5.5) {
          return {
            prompt: `Start Job: ${m.titleBn} (৳${m.reward}) [E]`,
            vehicle: null,
            shop: null,
            mission: m,
          };
        }
      }
    }

    return { prompt: null, vehicle: null, shop: null, mission: null };
  }

  private enterVehicle(v: WorldVehicle): void {
    if (v.driverRig) {
      // Eject AI driver cleanly onto the street as a live commuter!
      const ejected = v.driverRig;
      v.driverRig = undefined;
      v.rig.group.remove(ejected.group);
      ejected.group.scale.setScalar(1);
      ejected.leftLeg.rotation.x = 0;
      ejected.rightLeg.rotation.x = 0;
      ejected.leftArm.rotation.x = 0;
      ejected.rightArm.rotation.x = 0;
      const ex = v.x + Math.cos(v.rotY) * (VEHICLE_STATS[v.type].radius + 1.4);
      const ez = v.z - Math.sin(v.rotY) * (VEHICLE_STATS[v.type].radius + 1.4);
      ejected.group.position.set(ex, 0, ez);
      this.scene.add(ejected.group);
      this.pedestrians.push({
        rig: ejected,
        role: 'commuter',
        labelBn: 'চালক ভাই',
        x: ex,
        z: ez,
        rotY: v.rotY + Math.PI / 2,
        speed: 2.2,
        walkPhase: 0,
        panicTimer: 3.0,
        state: 'walk',
        stateTimer: 0,
        targetShop: null,
        homeShop: null,
        shopSpotX: ex,
        shopSpotZ: ez,
        speechCooldown: 8,
        voiceSeed: v.voiceSeed,
      });
      this.showSpeechBubble(ejected.group, 'চালক ভাই', 'আরে ভাই, গাড়ি নিলেন নাকি!', v.voiceSeed, 2.5);
    }

    this.activeVehicle = v;
    v.isAi = false;
    // Keep driver visible seated on open Rickshaw or CNG!
    const isOpenRider = v.type === 'rickshaw' || v.type === 'cng';
    this.playerRig.group.visible = isOpenRider;
    this.camDist = v.type === 'bus' ? 14.5 : 10.2;
    this.audio.playEnterVehicle();
    this.showToast(`Driving ${VEHICLE_STATS[v.type].label} · Explore all of Dhaka!`);
  }

  private exitVehicle(): void {
    if (!this.activeVehicle) return;
    const v = this.activeVehicle;
    this.playerX = v.x - Math.cos(v.rotY) * (VEHICLE_STATS[v.type].radius + 1.4);
    this.playerZ = v.z + Math.sin(v.rotY) * (VEHICLE_STATS[v.type].radius + 1.4);
    this.playerY = 0;
    this.playerRotY = v.rotY;
    this.activeVehicle = null;
    this.playerRig.group.visible = true;
    this.playerRig.leftLeg.rotation.x = 0;
    this.playerRig.rightLeg.rotation.x = 0;
    this.playerRig.leftArm.rotation.x = 0;
    this.playerRig.rightArm.rotation.x = 0;
    this.camDist = 8.2;
    this.audio.playEnterVehicle();
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = (nowMs - this.lastTimeMs) / 1000;
    this.lastTimeMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.elapsedSec += dt;
    this.world.waterUniforms.uTime.value = this.elapsedSec;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }
    if (this.nearbySpeechTimer > 0) {
      this.nearbySpeechTimer -= dt;
      if (this.nearbySpeechTimer <= 0) this.nearbySpeech = null;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderFrame();
      this.scheduleNextTick();
      return;
    }

    if (this.phase === 'title') {
      // Live GTA-6 Style Dhaka Aerial Pan
      const panAngle = this.elapsedSec * 0.14;
      this.camera.position.set(Math.cos(panAngle) * 58, 22 + Math.sin(this.elapsedSec * 0.3) * 3, Math.sin(panAngle) * 58);
      this.camera.lookAt(0, 5, -4);
      this.updateTrafficAndPeds(dt);
      this.world.updateLighting(this.timeOfDay, this.scene, this.sunLight, this.hemiLight, 0, 0);
      this.renderFrame();
      this.scheduleNextTick();
      return;
    }

    if (this.phase === 'playing') {
      // Slow natural day/night cycle in offline mode
      if (this.mode === 'offline') {
        this.timeOfDay = (this.timeOfDay + dt * 0.0022) % 1;
      }

      this.handleActions();
      this.updatePlayerOrVehicle(dt);
      this.updateTrafficAndPeds(dt);
      this.updateMissions(dt);
      this.updateWantedSystem(dt);
      this.updateParticles(dt);
      this.updateRemoteActors(dt);
      this.updateCamera(dt);

      this.world.updateLighting(
        this.timeOfDay,
        this.scene,
        this.sunLight,
        this.hemiLight,
        this.playerX,
        this.playerZ,
      );

      if (this.elapsedSec - this.lastHudPush > 0.08) {
        this.pushHud(false);
      }
      if (this.elapsedSec - this.lastMinimapPush > 0.07) {
        this.drawMinimap();
        this.lastMinimapPush = this.elapsedSec;
      }
      if (this.mode === 'multiplayer' && this.wsConnected && this.elapsedSec - this.lastNetPush > 0.066) {
        this.lastNetPush = this.elapsedSec;
        this.callbacks.onEmitPlayerState?.({
          x: this.playerX,
          y: this.playerY,
          z: this.playerZ,
          rotY: this.activeVehicle ? this.activeVehicle.rotY : this.playerRotY,
          speed: this.activeVehicle ? this.activeVehicle.speed : 0,
          vehicleType: this.activeVehicle ? this.activeVehicle.type : 'foot',
          vehicleColor: this.activeVehicle ? this.activeVehicle.color : 0x059669,
          hp: this.hp,
          wanted: this.wanted,
        });
      }
    } else {
      this.updateCamera(dt);
    }

    this.justPressed.clear();
    this.renderFrame();
    this.scheduleNextTick();
  };

  private fireWeapon(): void {
    if (this.weapon === 'unarmed') {
      this.setWeapon('pistol');
    }
    const w = this.weapon === 'smg' ? 'smg' : 'pistol';
    if (this.fireCooldown > 0) return;
    this.fireCooldown = w === 'smg' ? 0.11 : 0.3;
    this.aimTimer = 0.45;

    // Aim along camera look direction on foot, or vehicle heading while driving
    let dirX = -Math.sin(this.camYaw);
    let dirZ = -Math.cos(this.camYaw);
    if (this.activeVehicle) {
      dirX = Math.sin(this.activeVehicle.rotY);
      dirZ = Math.cos(this.activeVehicle.rotY);
    } else {
      this.playerRotY = Math.atan2(dirX, dirZ);
    }

    this.audio.playGunshot(w);
    this.shakeIntensity = Math.max(this.shakeIntensity, w === 'smg' ? 0.12 : 0.22);

    const muzzleX = this.playerX + dirX * 1.05;
    const muzzleZ = this.playerZ + dirZ * 1.05;
    this.spawnBurst(muzzleX, 1.35, muzzleZ, 0xfbbf24, 4);

    for (const b of this.bulletTracers) {
      if (b.life <= 0) {
        b.mesh.position.set(muzzleX, 1.32, muzzleZ);
        b.mesh.rotation.y = Math.atan2(dirX, dirZ);
        b.vx = dirX * 95;
        b.vz = dirZ * 95;
        b.life = 0.48;
        b.mesh.visible = true;
        break;
      }
    }

    // Immediate hit check along shot ray (up to 42m)
    let hitAny = false;
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v === this.activeVehicle) continue;
      const toX = v.x - this.playerX;
      const toZ = v.z - this.playerZ;
      const proj = toX * dirX + toZ * dirZ;
      if (proj > 0 && proj < 42) {
        const perp = Math.abs(toX * dirZ - toZ * dirX);
        if (perp < VEHICLE_STATS[v.type].radius + 0.5) {
          hitAny = true;
          this.spawnBurst(v.x, 1.1, v.z, 0xf97316, 10);
          this.audio.playImpact(0.8);
          v.speed *= 0.25;
          if (v.isPolice) {
            this.cash += 100;
            this.scene.remove(v.rig.group);
            this.vehicles.splice(i, 1);
            this.showToast('Police Cruiser Disabled! +৳100');
          } else {
            this.raiseWanted(1);
          }
          break;
        }
      }
    }

    if (!hitAny) {
      for (const p of this.pedestrians) {
        const toX = p.x - this.playerX;
        const toZ = p.z - this.playerZ;
        const proj = toX * dirX + toZ * dirZ;
        if (proj > 0 && proj < 35) {
          const perp = Math.abs(toX * dirZ - toZ * dirX);
          if (perp < 0.85) {
            p.panicTimer = 5.0;
            p.rotY = Math.atan2(dirX, dirZ);
            this.spawnBurst(p.x, 1.2, p.z, 0xfef08a, 5);
            this.raiseWanted(1);
            break;
          }
        }
      }
    }
  }

  private handleActions(): void {
    if (this.justPressed.has('KeyG') || this.heldKeys.has('KeyG')) {
      if (this.justPressed.has('KeyG') || this.weapon === 'smg') {
        this.fireWeapon();
      }
    }

    if (this.justPressed.has('Digit1')) this.setWeapon('unarmed');
    if (this.justPressed.has('Digit2')) this.setWeapon('pistol');
    if (this.justPressed.has('Digit3')) this.setWeapon('smg');

    if (this.justPressed.has('KeyH')) {
      const vt: VehicleType = this.activeVehicle ? this.activeVehicle.type : 'foot';
      this.audio.playHorn(vt);
      this.callbacks.onEmitHorn?.();
      // Scatter nearby pedestrians
      for (const p of this.pedestrians) {
        if (Math.hypot(p.x - this.playerX, p.z - this.playerZ) < 16) {
          p.panicTimer = 3.0;
        }
      }
    }

    if (this.justPressed.has('KeyR')) {
      const next = this.audio.cycleRadio();
      const label = RADIO_STATIONS.find((r) => r.id === next)?.label ?? 'Radio';
      this.showToast(`📻 ${label}`, 2.4);
    }

    if (this.justPressed.has('KeyL')) {
      this.headlightsOn = !this.headlightsOn;
      this.showToast(this.headlightsOn ? 'Headlights ON' : 'Headlights OFF', 1.8);
    }

    if (this.justPressed.has('KeyE') || this.justPressed.has('KeyF')) {
      if (this.activeVehicle) {
        this.exitVehicle();
      } else {
        const near = this.findNearestInteractable();
        if (near.vehicle) {
          this.enterVehicle(near.vehicle);
        } else if (near.shop) {
          if (this.cash >= near.shop.cost) {
            this.cash -= near.shop.cost;
            this.hp = Math.min(100, this.hp + near.shop.healAmount);
            this.audio.playPickup();
            this.spawnBurst(this.playerX, 1.5, this.playerZ, 0x10b981, 10);
            this.showToast(`Enjoyed ${near.shop.nameBn}! +${near.shop.healAmount} HP`);
            this.saveOfflineProgress();
          } else {
            this.showToast(`Need ৳${near.shop.cost} for ${near.shop.nameBn}!`);
          }
        } else if (near.mission) {
          this.startMission(near.mission);
        } else {
          this.showToast('Walk near a Rickshaw, CNG, Bus, Car, or Shop to use!', 2.2);
        }
      }
    }
  }

  private startMission(m: MissionDef): void {
    this.activeMission = {
      def: m,
      timeLeft: m.timeLimit,
      checkpointsHit: 0,
      totalCheckpoints: 1,
      targetX: m.targetX,
      targetZ: m.targetZ,
    };
    this.targetBeacon.position.set(m.targetX, 6, m.targetZ);
    this.targetBeacon.visible = true;
    this.audio.playPickup();
    this.showToast(`${m.titleBn}: ${m.description}`, 5);
  }

  private updateMissions(dt: number): void {
    // Animate start beacons
    for (const [id, mesh] of this.missionBeacons.entries()) {
      mesh.visible = !this.activeMission;
      mesh.rotation.y += dt * 1.4;
      const scalePulse = 1 + Math.sin(this.elapsedSec * 3 + id.length) * 0.08;
      mesh.scale.set(scalePulse, 1, scalePulse);
    }

    if (!this.activeMission) return;
    this.activeMission.timeLeft -= dt;
    this.targetBeacon.rotation.y += dt * 2.4;

    const dist = Math.hypot(this.activeMission.targetX - this.playerX, this.activeMission.targetZ - this.playerZ);
    if (dist < 6.5) {
      const reward = this.activeMission.def.reward;
      this.cash += reward;
      this.missionsCompleted += 1;
      this.audio.playPickup();
      this.spawnBurst(this.playerX, 2, this.playerZ, 0xfacc15, 16);
      this.showToast(`Mission Complete! +৳${reward} Taka earned!`, 4.5);
      this.activeMission = null;
      this.targetBeacon.visible = false;
      this.saveOfflineProgress();
      return;
    }

    if (this.activeMission.timeLeft <= 0) {
      this.showToast('Time Up! Mission failed — try again!', 3.5);
      this.activeMission = null;
      this.targetBeacon.visible = false;
    }
  }

  private updatePlayerOrVehicle(dt: number): void {
    const keyFwd = (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
    const keyTurn = (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0) -
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0);
    const fwd = THREE.MathUtils.clamp(keyFwd + this.analogY, -1, 1);
    const turn = THREE.MathUtils.clamp(keyTurn - this.analogX, -1, 1);

    if (this.activeVehicle) {
      const v = this.activeVehicle;
      const stats = VEHICLE_STATS[v.type];
      const handbrake = this.heldKeys.has('Space');

      if (fwd !== 0) {
        v.speed += fwd * stats.accel * dt;
      } else {
        v.speed *= Math.exp(-2.4 * dt);
      }
      if (handbrake) {
        v.speed *= Math.exp(-5.5 * dt);
      }
      v.speed = THREE.MathUtils.clamp(v.speed, -stats.maxSpeed * 0.4, stats.maxSpeed);

      if (Math.abs(v.speed) > 0.6) {
        const dirSign = v.speed >= 0 ? 1 : -1;
        const speedFactor = Math.min(1, Math.abs(v.speed) / 8);
        v.rotY += turn * stats.turnRate * speedFactor * dirSign * dt;
      }

      const vx = Math.sin(v.rotY) * v.speed;
      const vz = Math.cos(v.rotY) * v.speed;
      const [nx, nz, hitWall] = this.resolveCollisions(v.x + vx * dt, v.z + vz * dt, stats.radius);

      if (hitWall && Math.abs(v.speed) > 10) {
        this.audio.playImpact(Math.abs(v.speed) / 25);
        this.shakeIntensity = Math.min(0.65, Math.abs(v.speed) * 0.018);
        this.hitstopTimer = 0.04;
        this.spawnBurst(nx, 0.9, nz, 0xfbbf24, 8);
        v.speed *= -0.35;
      }

      v.x = nx;
      v.z = nz;
      v.rig.group.position.set(v.x, 0, v.z);
      v.rig.group.rotation.y = v.rotY;
      // Subtle suspension body roll on cornering
      v.rig.group.rotation.z = THREE.MathUtils.damp(
        v.rig.group.rotation.z,
        turn * (v.speed / stats.maxSpeed) * 0.08,
        10,
        dt,
      );

      for (const w of v.rig.wheels) {
        w.rotation.x += v.speed * dt * 1.8;
      }

      this.playerX = v.x;
      this.playerZ = v.z;
      this.playerY = 0;

      // Seat human driver inside open Rickshaw / CNG
      if (v.type === 'rickshaw' || v.type === 'cng') {
        const seatOffset = v.type === 'rickshaw' ? 0.25 : 0.35;
        this.playerRig.group.position.set(
          v.x + Math.sin(v.rotY) * seatOffset,
          v.type === 'rickshaw' ? 0.32 : 0.12,
          v.z + Math.cos(v.rotY) * seatOffset,
        );
        this.playerRig.group.rotation.y = v.rotY;
        this.playerRig.leftLeg.rotation.x = -1.1;
        this.playerRig.rightLeg.rotation.x = -1.1;
        this.playerRig.leftArm.rotation.x = -0.85;
        this.playerRig.rightArm.rotation.x = -0.85;
      }

      // Vehicle headlight beam
      const isDark = this.timeOfDay > 0.7 || this.timeOfDay < 0.25;
      this.headlightSpot.intensity = this.headlightsOn && isDark ? 65 : 0;
      this.headlightSpot.position.set(v.x + Math.sin(v.rotY) * 1.5, 1.1, v.z + Math.cos(v.rotY) * 1.5);
      this.headlightSpot.target.position.set(v.x + Math.sin(v.rotY) * 16, 0.2, v.z + Math.cos(v.rotY) * 16);
      this.headlightSpot.target.updateMatrixWorld();

      // Auto-align camera softly behind moving vehicle unless dragging
      if (!this.draggingCam && Math.abs(v.speed) > 4) {
        const desiredYaw = v.rotY + Math.PI;
        let diff = desiredYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * (1 - Math.exp(-2.8 * dt));
      }
      return;
    }

    // On-Foot Movement (camera-relative)
    this.headlightSpot.intensity = 0;
    const keyRight = (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0) -
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0);
    const right = THREE.MathUtils.clamp(keyRight + this.analogX, -1, 1);

    const analogMag = Math.hypot(this.analogX, this.analogY);
    const sprint = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || analogMag > 0.85;
    const moveSpeed = sprint ? 11.2 : 6.4;

    let moveX = 0;
    let moveZ = 0;
    if (Math.abs(fwd) > 0.05 || Math.abs(right) > 0.05) {
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      // Camera looks toward -sinY, -cosY
      const forwardX = -sinY;
      const forwardZ = -cosY;
      const rightX = cosY;
      const rightZ = -sinY;

      moveX = forwardX * fwd + rightX * right;
      moveZ = forwardZ * fwd + rightZ * right;
      const len = Math.hypot(moveX, moveZ) || 1;
      moveX /= len;
      moveZ /= len;

      const targetRot = Math.atan2(moveX, moveZ);
      let dRot = targetRot - this.playerRotY;
      while (dRot > Math.PI) dRot -= Math.PI * 2;
      while (dRot < -Math.PI) dRot += Math.PI * 2;
      this.playerRotY += dRot * (1 - Math.exp(-14 * dt));

      const [nx, nz] = this.resolveCollisions(
        this.playerX + moveX * moveSpeed * dt,
        this.playerZ + moveZ * moveSpeed * dt,
        0.55,
      );
      this.playerX = nx;
      this.playerZ = nz;
      this.playerWalkPhase += dt * (sprint ? 14 : 9);
    } else {
      this.playerWalkPhase = 0;
    }

    // Jump physics
    if (this.justPressed.has('Space') && this.playerY <= 0.02) {
      this.playerVy = 7.4;
    }
    this.playerVy -= 20 * dt;
    this.playerY = Math.max(0, this.playerY + this.playerVy * dt);
    if (this.playerY === 0 && this.playerVy < 0) this.playerVy = 0;

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.aimTimer > 0) this.aimTimer -= dt;

    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerRotY;
    const swing = Math.sin(this.playerWalkPhase) * 0.65;
    this.playerRig.leftLeg.rotation.x = swing;
    this.playerRig.rightLeg.rotation.x = -swing;
    this.playerRig.leftArm.rotation.x = -swing * 0.8;
    this.playerRig.rightArm.rotation.x = this.aimTimer > 0 ? -Math.PI * 0.48 : swing * 0.8;
  }

  private updateTrafficAndPeds(dt: number): void {
    const pRadius = this.activeVehicle ? VEHICLE_STATS[this.activeVehicle.type].radius : 0.7;

    for (const v of this.vehicles) {
      if (v === this.activeVehicle) continue;

      if (v.isPolice && this.wanted > 0 && this.phase === 'playing') {
        // Police chase logic
        const dx = this.playerX - v.x;
        const dz = this.playerZ - v.z;
        const dist = Math.hypot(dx, dz) || 1;
        const desiredRot = Math.atan2(dx, dz);
        let dRot = desiredRot - v.rotY;
        while (dRot > Math.PI) dRot -= Math.PI * 2;
        while (dRot < -Math.PI) dRot += Math.PI * 2;
        v.rotY += dRot * (1 - Math.exp(-3.8 * dt));
        v.speed = dist > 6 ? Math.min(30, 16 + this.wanted * 3) : 6;
        const [nx, nz] = this.resolveCollisions(
          v.x + Math.sin(v.rotY) * v.speed * dt,
          v.z + Math.cos(v.rotY) * v.speed * dt,
          1.8,
        );
        v.x = nx;
        v.z = nz;
        // Flashing police lights
        const flash = Math.floor(this.elapsedSec * 9) % 2 === 0;
        if (v.rig.lightBarRed) {
          (v.rig.lightBarRed.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 3 : 0.2;
        }
        if (v.rig.lightBarBlue) {
          (v.rig.lightBarBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.2 : 3;
        }
        if (dist < 40) {
          this.audio.maybePlayPoliceSiren(this.elapsedSec);
        }
      } else if (v.isAi) {
        // Road-lane AI traffic with polite stops & driver dialogue
        const distToPlayer = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
        const targetV = distToPlayer < 8.5 ? 0 : v.aiTargetSpeed;
        v.speed = THREE.MathUtils.damp(v.speed, targetV, 4, dt);

        if (v.speechCooldown > 0) v.speechCooldown -= dt;
        if (this.phase === 'playing' && distToPlayer < 14 && v.speechCooldown <= 0) {
          v.speechCooldown = 9 + Math.random() * 6;
          const line = DRIVER_LINES[(v.voiceSeed + Math.floor(this.elapsedSec)) % DRIVER_LINES.length];
          const label = VEHICLE_STATS[v.type].label;
          if (distToPlayer < 9 && Math.random() < 0.55) {
            this.audio.playHorn(v.type);
          }
          this.showSpeechBubble(v.rig.group, label, line, v.voiceSeed, distToPlayer, 2.75);
        }

        if (v.aiAxis === 'z') {
          v.z += v.aiDir * v.speed * dt;
          if (v.z > 155) v.z = -155;
          if (v.z < -155) v.z = 155;
        } else {
          v.x += v.aiDir * v.speed * dt;
          if (v.x > 155) v.x = -155;
          if (v.x < -155) v.x = 155;
        }
      } else {
        // Parked vehicle friction
        v.speed *= Math.exp(-3.5 * dt);
        v.x += Math.sin(v.rotY) * v.speed * dt;
        v.z += Math.cos(v.rotY) * v.speed * dt;
      }

      v.rig.group.position.set(v.x, 0, v.z);
      v.rig.group.rotation.y = v.rotY;
      for (const w of v.rig.wheels) {
        w.rotation.x += v.speed * dt * 1.5;
      }

      // Collision between player/playerVehicle and world vehicle
      if (this.phase === 'playing') {
        const minDist = pRadius + VEHICLE_STATS[v.type].radius;
        const dx = this.playerX - v.x;
        const dz = this.playerZ - v.z;
        const d = Math.hypot(dx, dz);
        if (d < minDist && d > 0.001) {
          const push = (minDist - d) * 0.6;
          const nx = dx / d;
          const nz = dz / d;
          v.x -= nx * push;
          v.z -= nz * push;

          const impactSpeed = this.activeVehicle ? Math.abs(this.activeVehicle.speed) : 3;
          if (impactSpeed > 12) {
            this.audio.playImpact(impactSpeed / 26);
            this.shakeIntensity = Math.min(0.7, impactSpeed * 0.02);
            this.hitstopTimer = 0.045;
            this.spawnBurst((this.playerX + v.x) / 2, 1.0, (this.playerZ + v.z) / 2, 0xfef08a, 10);
            if (this.activeVehicle) this.activeVehicle.speed *= 0.45;
            this.raiseWanted(1);
          }

          if (v.isPolice && this.wanted > 0) {
            this.takeDamage(12);
          }
        }
      }
    }

    // Autonomous Dhaka Citizens: Shopkeepers, Bazar Shoppers & Street Commuters
    const shops = this.world.shops;
    let speechCandidate: { npc: PedestrianNpc; dist: number } | null = null;

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.panicTimer > 0) p.panicTimer -= dt;
      if (p.speechCooldown > 0) p.speechCooldown -= dt;

      const dToPlayer = Math.hypot(p.x - this.playerX, p.z - this.playerZ);

      if (dToPlayer < 2.2 && this.activeVehicle && Math.abs(this.activeVehicle.speed) > 9 && this.phase === 'playing') {
        p.panicTimer = 4.0;
        p.rotY = Math.atan2(p.x - this.playerX, p.z - this.playerZ);
        p.x += Math.sin(p.rotY) * 2.5;
        p.z += Math.cos(p.rotY) * 2.5;
        this.audio.playImpact(0.7);
        this.raiseWanted(1);
      }

      if (p.role === 'shopkeeper') {
        // Stay at home stall, turn toward nearby player or shopper, animate tending counter
        const targetAngle = dToPlayer < 6 ? Math.atan2(this.playerX - p.x, this.playerZ - p.z) : Math.atan2(-p.x, -p.z);
        let dRot = targetAngle - p.rotY;
        while (dRot > Math.PI) dRot -= Math.PI * 2;
        while (dRot < -Math.PI) dRot += Math.PI * 2;
        p.rotY += dRot * (1 - Math.exp(-5 * dt));

        p.rig.group.position.set(p.shopSpotX, 0, p.shopSpotZ);
        p.rig.group.rotation.y = p.rotY;
        p.rig.leftLeg.rotation.x = 0;
        p.rig.rightLeg.rotation.x = 0;
        const tendWave = Math.sin(this.elapsedSec * 2.6 + p.voiceSeed) * 0.25;
        p.rig.leftArm.rotation.x = -0.55 + tendWave;
        p.rig.rightArm.rotation.x = -0.65 - tendWave;
      } else {
        // Shoppers & Commuters autonomous tasks
        if (p.panicTimer <= 0 && p.state !== 'walk') {
          p.stateTimer -= dt;
          if (p.stateTimer <= 0) {
            p.state = 'walk';
            if (p.role === 'shopper' && shops.length > 0) {
              p.targetShop = shops[Math.floor(Math.random() * shops.length)];
            } else {
              p.rotY += (Math.random() - 0.5) * 1.6;
            }
          }
        }

        if (p.state === 'walk' || p.panicTimer > 0) {
          if (p.role === 'shopper' && p.targetShop && p.panicTimer <= 0) {
            const dx = p.targetShop.x - p.x;
            const dz = p.targetShop.z - p.z;
            const distShop = Math.hypot(dx, dz);
            if (distShop < 2.2) {
              p.state = 'browse';
              p.stateTimer = 4.5 + Math.random() * 4.0;
              p.rotY = Math.atan2(dx, dz);
            } else {
              const desired = Math.atan2(dx, dz);
              let dRot = desired - p.rotY;
              while (dRot > Math.PI) dRot -= Math.PI * 2;
              while (dRot < -Math.PI) dRot += Math.PI * 2;
              p.rotY += dRot * (1 - Math.exp(-3.5 * dt));
            }
          } else if (p.role === 'commuter' && p.panicTimer <= 0) {
            // Commuters occasionally stop to chat with a nearby pedestrian
            if (Math.random() < 0.008) {
              for (let j = i + 1; j < this.pedestrians.length; j++) {
                const other = this.pedestrians[j];
                const dd = Math.hypot(other.x - p.x, other.z - p.z);
                if (dd < 2.5 && other.state === 'walk' && other.panicTimer <= 0) {
                  p.state = 'chat';
                  p.stateTimer = 3.5 + Math.random() * 2.5;
                  p.rotY = Math.atan2(other.x - p.x, other.z - p.z);
                  other.state = 'chat';
                  other.stateTimer = p.stateTimer;
                  other.rotY = Math.atan2(p.x - other.x, p.z - other.z);
                  break;
                }
              }
            }
          }

          const spd = p.panicTimer > 0 ? p.speed * 2.4 : p.speed;
          const [nx, nz, hit] = this.resolveCollisions(
            p.x + Math.sin(p.rotY) * spd * dt,
            p.z + Math.cos(p.rotY) * spd * dt,
            0.5,
          );
          if (hit || Math.abs(nx) > 150 || Math.abs(nz) > 150) {
            p.rotY += Math.PI * 0.55;
          }
          p.x = nx;
          p.z = nz;
          p.walkPhase += dt * spd * 3.2;

          p.rig.group.position.set(p.x, 0, p.z);
          p.rig.group.rotation.y = p.rotY;
          const s = Math.sin(p.walkPhase) * 0.55;
          p.rig.leftLeg.rotation.x = s;
          p.rig.rightLeg.rotation.x = -s;
          p.rig.leftArm.rotation.x = -s * 0.7;
          p.rig.rightArm.rotation.x = s * 0.7;
        } else {
          // Browsing market stall or chatting face-to-face
          p.rig.group.position.set(p.x, 0, p.z);
          p.rig.group.rotation.y = p.rotY;
          p.rig.leftLeg.rotation.x = 0;
          p.rig.rightLeg.rotation.x = 0;
          const gesture = Math.sin(this.elapsedSec * 3.4 + p.voiceSeed) * 0.35;
          p.rig.leftArm.rotation.x = -0.35;
          p.rig.rightArm.rotation.x = -0.65 + gesture;
        }
      }

      if (
        this.phase === 'playing' &&
        dToPlayer < 16 &&
        p.speechCooldown <= 0 &&
        p.panicTimer <= 0 &&
        (!speechCandidate || dToPlayer < speechCandidate.dist)
      ) {
        speechCandidate = { npc: p, dist: dToPlayer };
      }
    }

    if (speechCandidate) {
      const { npc, dist } = speechCandidate;
      npc.speechCooldown = 8.5 + Math.random() * 5;
      let pool = COMMUTER_LINES;
      if (npc.role === 'shopkeeper') {
        const isCha = npc.homeShop?.category === 'cha' || npc.homeShop?.category === 'fuchka';
        pool = isCha ? SHOPKEEPER_CHA_LINES : SHOPKEEPER_BAZAR_LINES;
      } else if (npc.role === 'shopper') {
        pool = SHOPPER_LINES;
      }
      const line = pool[(npc.voiceSeed + Math.floor(this.elapsedSec)) % pool.length];
      this.showSpeechBubble(npc.rig.group, npc.labelBn, line, npc.voiceSeed, dist, 2.45);
    }
  }

  private raiseWanted(amount: number): void {
    const prev = this.wanted;
    this.wanted = Math.min(5, this.wanted + amount);
    this.wantedDecayTimer = 18;
    if (this.wanted > prev) {
      this.spawnPolicePursuit();
      this.showToast(`★ Wanted Level ${this.wanted}! Dhaka Police alerted!`);
    }
  }

  private takeDamage(amount: number): void {
    if (this.phase !== 'playing') return;
    this.hp = Math.max(0, this.hp - amount);
    this.shakeIntensity = 0.55;
    if (this.hp <= 0) {
      this.phase = 'wasted';
      this.wanted = 0;
      this.activeMission = null;
      this.targetBeacon.visible = false;
      this.pushHud(true);
    }
  }

  private updateWantedSystem(dt: number): void {
    if (this.wanted <= 0) return;
    this.wantedDecayTimer -= dt;
    if (this.wantedDecayTimer <= 0) {
      this.wanted = Math.max(0, this.wanted - 1);
      this.wantedDecayTimer = 15;
      if (this.wanted === 0) {
        // Despawn police pursuit cars
        this.vehicles = this.vehicles.filter((v) => {
          if (v.isPolice) {
            this.scene.remove(v.rig.group);
            return false;
          }
          return true;
        });
        this.showToast('Police lost your trail! Wanted cleared.');
      }
    }
  }

  private updateParticles(dt: number): void {
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.aimTimer > 0) this.aimTimer = Math.max(0, this.aimTimer - dt);

    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = p.life / p.maxLife;
    }

    for (const b of this.bulletTracers) {
      if (b.life <= 0) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.mesh.visible = false;
        continue;
      }
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.z += b.vz * dt;
    }

    for (const sb of this.speechBubbles) {
      if (sb.life <= 0) continue;
      sb.life -= dt;
      if (sb.life <= 0 || !sb.targetObj) {
        sb.sprite.visible = false;
        sb.targetObj = null;
        continue;
      }
      sb.sprite.position.set(
        sb.targetObj.position.x,
        sb.targetObj.position.y + sb.yOffset,
        sb.targetObj.position.z,
      );
      sb.sprite.material.opacity = sb.life < 0.5 ? sb.life * 2 : 1;
    }
  }

  private updateRemoteActors(dt: number): void {
    for (const actor of this.remoteActors.values()) {
      actor.x = THREE.MathUtils.damp(actor.x, actor.targetX, 12, dt);
      actor.y = THREE.MathUtils.damp(actor.y, actor.targetY, 12, dt);
      actor.z = THREE.MathUtils.damp(actor.z, actor.targetZ, 12, dt);
      let dRot = actor.targetRotY - actor.rotY;
      while (dRot > Math.PI) dRot -= Math.PI * 2;
      while (dRot < -Math.PI) dRot += Math.PI * 2;
      actor.rotY += dRot * (1 - Math.exp(-12 * dt));

      if (actor.vehicleRig) {
        actor.vehicleRig.group.position.set(actor.x, 0, actor.z);
        actor.vehicleRig.group.rotation.y = actor.rotY;
        for (const w of actor.vehicleRig.wheels) {
          w.rotation.x += actor.speed * dt * 1.6;
        }
      } else {
        actor.charRig.group.position.set(actor.x, actor.y, actor.z);
        actor.charRig.group.rotation.y = actor.rotY;
        const moving = Math.hypot(actor.targetX - actor.x, actor.targetZ - actor.z) > 0.05;
        if (moving) {
          actor.walkPhase += dt * 10;
          const s = Math.sin(actor.walkPhase) * 0.6;
          actor.charRig.leftLeg.rotation.x = s;
          actor.charRig.rightLeg.rotation.x = -s;
        } else {
          actor.charRig.leftLeg.rotation.x = 0;
          actor.charRig.rightLeg.rotation.x = 0;
        }
      }
    }
  }

  private updateCamera(dt: number): void {
    _v1.set(this.playerX, this.playerY + (this.activeVehicle ? 1.8 : 1.5), this.playerZ);
    this.camTargetPos.lerp(_v1, 1 - Math.exp(-10 * dt));

    const horiz = Math.cos(this.camPitch) * this.camDist;
    const vert = Math.sin(this.camPitch) * this.camDist;
    _v2.set(
      this.camTargetPos.x + Math.sin(this.camYaw) * horiz,
      Math.max(1.2, this.camTargetPos.y + vert),
      this.camTargetPos.z + Math.cos(this.camYaw) * horiz,
    );

    if (this.shakeIntensity > 0.01) {
      _v2.x += (Math.random() - 0.5) * this.shakeIntensity;
      _v2.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-8 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.lerp(_v2, 1 - Math.exp(-12 * dt));
    _v3.copy(this.camTargetPos);
    this.camera.lookAt(_v3);
  }

  private drawMinimap(): void {
    const canvas = this.minimapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scale = 0.52;
    const cx = w / 2;
    const cy = h / 2;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    const toMapX = (wx: number) => cx + (wx - this.playerX) * scale;
    const toMapY = (wz: number) => cy + (wz - this.playerZ) * scale;

    // Hatirjheel Lake
    ctx.fillStyle = '#0e7490';
    ctx.fillRect(toMapX(146), 0, 56 * scale, h);

    // Roads
    ctx.fillStyle = '#334155';
    for (const rx of ROAD_CENTERS) {
      ctx.fillRect(toMapX(rx) - 3.5, 0, 7, h);
    }
    for (const rz of ROAD_CENTERS) {
      ctx.fillRect(0, toMapY(rz) - 3.5, w, 7);
    }
    // Bridge road
    ctx.fillRect(toMapX(120), toMapY(0) - 3, 95 * scale, 6);

    // Shaheed Minar Landmark
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(toMapX(0), toMapY(-4), 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Shops (cyan dots)
    ctx.fillStyle = '#22d3ee';
    for (const s of this.world.shops) {
      ctx.fillRect(toMapX(s.x) - 1.5, toMapY(s.z) - 1.5, 3, 3);
    }

    // Mission Target or Available Starts
    if (this.activeMission) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(toMapX(this.activeMission.targetX), toMapY(this.activeMission.targetZ), 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#10b981';
      for (const m of this.world.missions) {
        ctx.beginPath();
        ctx.arc(toMapX(m.startX), toMapY(m.startZ), 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Remote Multiplayer Players
    ctx.fillStyle = '#a855f7';
    for (const rp of this.remoteActors.values()) {
      ctx.beginPath();
      ctx.arc(toMapX(rp.x), toMapY(rp.z), 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Arrow at Center
    ctx.save();
    ctx.translate(cx, cy);
    const heading = this.activeVehicle ? this.activeVehicle.rotY : this.playerRotY;
    ctx.rotate(-heading + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private formatTimeOfDay(t: number): string {
    const totalMinutes = Math.floor(((t % 1) + 1) % 1 * 24 * 60);
    const h24 = Math.floor(totalMinutes / 60);
    const min = totalMinutes % 60;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${ampm}`;
  }

  private pushHud(force: boolean): void {
    if (!force && this.elapsedSec - this.lastHudPush < 0.08) return;
    this.lastHudPush = this.elapsedSec;

    const near = this.phase === 'playing' ? this.findNearestInteractable() : { prompt: null };
    const vType: VehicleType = this.activeVehicle ? this.activeVehicle.type : 'foot';
    const speedKmh = this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.4) : 0;
    const rId = this.audio.getRadioStation();
    const rLabel = RADIO_STATIONS.find((r) => r.id === rId)?.label ?? 'Radio Off';

    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      hp: Math.round(this.hp),
      cash: Math.round(this.cash),
      wanted: this.wanted,
      speedKmh,
      vehicleType: vType,
      vehicleLabel: vType === 'foot' ? 'On Foot' : VEHICLE_STATS[vType].label,
      weapon: this.weapon,
      districtName: this.world.getDistrictName(this.playerX, this.playerZ),
      timeOfDay: this.timeOfDay,
      timeLabel: this.formatTimeOfDay(this.timeOfDay),
      headlightsOn: this.headlightsOn,
      radioStation: rId,
      radioLabel: rLabel,
      interactPrompt: near.prompt,
      activeMission: this.activeMission
        ? {
            titleEn: this.activeMission.def.titleEn,
            titleBn: this.activeMission.def.titleBn,
            timeLeft: Math.ceil(this.activeMission.timeLeft),
            distanceM: Math.round(
              Math.hypot(this.activeMission.targetX - this.playerX, this.activeMission.targetZ - this.playerZ),
            ),
            reward: this.activeMission.def.reward,
            stepLabel: this.activeMission.def.description,
          }
        : null,
      toastMessage: this.toastMessage,
      nearbySpeech: this.nearbySpeech,
      missionsCompleted: this.missionsCompleted,
      onlineCount: this.onlineCount,
      roomId: this.roomId,
      wsConnected: this.wsConnected,
    });
  }

  private saveOfflineProgress(): void {
    if (this.mode !== 'offline') return;
    try {
      localStorage.setItem(
        'dhaka_vice_save',
        JSON.stringify({ cash: this.cash, missions: this.missionsCompleted }),
      );
    } catch {
      // Ignore storage errors
    }
  }

  private renderFrame(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);

    for (const sb of this.speechBubbles) {
      sb.tex.dispose();
      sb.sprite.material.dispose();
    }
    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
