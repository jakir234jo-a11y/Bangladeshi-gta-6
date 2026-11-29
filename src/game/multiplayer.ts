import type { ChatMessage, RemotePlayerState, VehicleType } from '../types/game';

export interface MultiplayerCallbacks {
  onStatusChange: (connected: boolean, count: number, serverTime?: number) => void;
  onPlayersSync: (players: RemotePlayerState[], selfId: string) => void;
  onChatMessage: (msg: ChatMessage) => void;
  onRemoteHorn: (vehicleType: VehicleType) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private selfId = '';
  private roomId = 'DHAKA-1';
  private playerName = 'DhakaRider';
  private avatarColor = 0x059669;
  private players: Map<string, RemotePlayerState> = new Map();
  private callbacks: MultiplayerCallbacks;
  private shouldStayConnected = false;
  private reconnectTimer: number | null = null;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(roomId: string, name: string, avatarColor: number): void {
    this.disconnect();
    this.roomId = roomId.trim().toUpperCase() || 'DHAKA-1';
    this.playerName = name.trim() || 'DhakaRider';
    this.avatarColor = avatarColor;
    this.shouldStayConnected = true;
    this.openSocket();
  }

  private openSocket(): void {
    if (!this.shouldStayConnected || typeof window === 'undefined') return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'join',
          roomId: this.roomId,
          name: this.playerName,
          avatarColor: this.avatarColor,
        }),
      );
    };

    ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }

      const type = String(msg.type || '');
      if (type === 'room:init') {
        this.selfId = String(msg.selfId || '');
        this.players.clear();
        const list = Array.isArray(msg.players) ? (msg.players as RemotePlayerState[]) : [];
        for (const p of list) {
          this.players.set(p.id, p);
        }
        const serverTime = typeof msg.timeOfDay === 'number' ? msg.timeOfDay : undefined;
        this.callbacks.onStatusChange(true, this.players.size, serverTime);
        this.callbacks.onPlayersSync(Array.from(this.players.values()), this.selfId);
      } else if (type === 'player:joined') {
        const p = msg.player as RemotePlayerState | undefined;
        if (!p || !p.id) return;
        // Idempotent duplicate guard
        this.players.set(p.id, p);
        this.callbacks.onStatusChange(true, this.players.size);
        this.callbacks.onPlayersSync(Array.from(this.players.values()), this.selfId);
      } else if (type === 'player:left') {
        const id = String(msg.id || '');
        if (this.players.has(id)) {
          this.players.delete(id);
          this.callbacks.onStatusChange(true, this.players.size);
          this.callbacks.onPlayersSync(Array.from(this.players.values()), this.selfId);
        }
      } else if (type === 'player:state') {
        const p = msg.player as RemotePlayerState | undefined;
        if (!p || !p.id) return;
        this.players.set(p.id, p);
        this.callbacks.onPlayersSync(Array.from(this.players.values()), this.selfId);
      } else if (type === 'world:chat') {
        this.callbacks.onChatMessage({
          id: String(msg.id || Date.now()),
          playerId: String(msg.playerId || ''),
          name: String(msg.name || 'Player'),
          text: String(msg.text || ''),
          timestamp: Number(msg.timestamp || Date.now()),
        });
      } else if (type === 'world:horn') {
        const vt = String(msg.vehicleType || 'sedan') as VehicleType;
        this.callbacks.onRemoteHorn(vt);
      } else if (type === 'world:time') {
        if (typeof msg.timeOfDay === 'number') {
          this.callbacks.onStatusChange(true, this.players.size, msg.timeOfDay);
        }
      }
    };

    ws.onclose = () => {
      this.callbacks.onStatusChange(false, 1);
      if (this.shouldStayConnected) {
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), 2000);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  public sendState(payload: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    speed: number;
    vehicleType: VehicleType;
    vehicleColor: number;
    hp: number;
    wanted: number;
  }): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'state', ...payload }));
    }
  }

  public sendChat(text: string): void {
    const clean = text.trim();
    if (!clean) return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'chat', text: clean }));
    }
  }

  public sendHorn(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'horn' }));
    }
  }

  public sendTimeChange(timeOfDay: number): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'time', timeOfDay }));
    }
  }

  public disconnect(): void {
    this.shouldStayConnected = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.players.clear();
    this.selfId = '';
    this.callbacks.onStatusChange(false, 1);
  }
}
