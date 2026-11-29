import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const WORLD_LIMIT = 225;

interface PlayerState {
  id: string;
  name: string;
  roomId: string;
  avatarColor: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  vehicleType: string;
  vehicleColor: number;
  hp: number;
  cash: number;
  wanted: number;
  updatedAt: number;
}

interface RoomState {
  id: string;
  players: Map<string, PlayerState>;
  sockets: Map<string, WebSocket>;
  timeOfDay: number;
  createdAt: number;
}

const rooms = new Map<string, RoomState>();

function clampCoord(v: unknown): number {
  const num = typeof v === 'number' && Number.isFinite(v) ? v : 0;
  return Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, num));
}

function sanitizeRoomId(raw: unknown): string {
  const cleaned = String(raw || 'DHAKA-1')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 14);
  return cleaned || 'DHAKA-1';
}

function sanitizeName(raw: unknown): string {
  const cleaned = String(raw || 'DhakaRider')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 18);
  return cleaned || 'DhakaRider';
}

function getOrCreateRoom(roomId: string): RoomState {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      id: roomId,
      players: new Map(),
      sockets: new Map(),
      timeOfDay: 0.72, // Iconic Dhaka Golden Sunset default
      createdAt: Date.now(),
    };
    rooms.set(roomId, room);
  }
  return room;
}

function broadcastToRoom(room: RoomState, payload: unknown, excludeId?: string): void {
  const encoded = JSON.stringify(payload);
  for (const [pid, sock] of room.sockets.entries()) {
    if (pid === excludeId) continue;
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(encoded);
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: 'dhaka-vice-multiplayer', rooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    const list: Array<{ id: string; players: number }> = [];
    for (const room of rooms.values()) {
      if (room.players.size > 0) {
        list.push({ id: room.id, players: room.players.size });
      }
    }
    if (!list.some((r) => r.id === 'DHAKA-1')) {
      list.unshift({ id: 'DHAKA-1', players: 0 });
    }
    res.json({ rooms: list });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    let playerId = '';
    let currentRoomId = '';

    ws.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(rawData));
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'join') {
        const nextRoomId = sanitizeRoomId(msg.roomId);
        const name = sanitizeName(msg.name);
        const avatarColor =
          typeof msg.avatarColor === 'number' && Number.isFinite(msg.avatarColor)
            ? msg.avatarColor
            : 0x00b894;

        if (playerId && currentRoomId) {
          const oldRoom = rooms.get(currentRoomId);
          if (oldRoom) {
            oldRoom.players.delete(playerId);
            oldRoom.sockets.delete(playerId);
            broadcastToRoom(oldRoom, { type: 'player:left', id: playerId });
            if (oldRoom.players.size === 0) rooms.delete(currentRoomId);
          }
        }

        playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
        currentRoomId = nextRoomId;
        const room = getOrCreateRoom(nextRoomId);

        const spawnAngle = (room.players.size * 1.4) % (Math.PI * 2);
        const playerState: PlayerState = {
          id: playerId,
          name,
          roomId: nextRoomId,
          avatarColor,
          x: Math.cos(spawnAngle) * 14,
          y: 0,
          z: 22 + Math.sin(spawnAngle) * 8,
          rotY: 0,
          speed: 0,
          vehicleType: 'foot',
          vehicleColor: 0x00a86b,
          hp: 100,
          cash: 500,
          wanted: 0,
          updatedAt: Date.now(),
        };

        room.players.set(playerId, playerState);
        room.sockets.set(playerId, ws);

        ws.send(
          JSON.stringify({
            type: 'room:init',
            selfId: playerId,
            roomId: nextRoomId,
            timeOfDay: room.timeOfDay,
            players: Array.from(room.players.values()),
          }),
        );

        broadcastToRoom(
          room,
          {
            type: 'player:joined',
            player: playerState,
          },
          playerId,
        );
        return;
      }

      if (!playerId || !currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (!room) return;
      const player = room.players.get(playerId);
      if (!player) return;

      if (type === 'state') {
        player.x = clampCoord(msg.x);
        player.y = typeof msg.y === 'number' && Number.isFinite(msg.y) ? Math.max(0, Math.min(20, msg.y)) : 0;
        player.z = clampCoord(msg.z);
        player.rotY = typeof msg.rotY === 'number' && Number.isFinite(msg.rotY) ? msg.rotY : 0;
        player.speed = typeof msg.speed === 'number' && Number.isFinite(msg.speed) ? Math.max(-50, Math.min(80, msg.speed)) : 0;
        player.vehicleType = String(msg.vehicleType || 'foot').slice(0, 16);
        player.vehicleColor =
          typeof msg.vehicleColor === 'number' && Number.isFinite(msg.vehicleColor)
            ? msg.vehicleColor
            : 0x00a86b;
        player.hp = typeof msg.hp === 'number' ? Math.max(0, Math.min(100, msg.hp)) : 100;
        player.wanted = typeof msg.wanted === 'number' ? Math.max(0, Math.min(5, msg.wanted)) : 0;
        player.updatedAt = Date.now();

        broadcastToRoom(
          room,
          {
            type: 'player:state',
            player,
          },
          playerId,
        );
      } else if (type === 'chat') {
        const text = String(msg.text || '')
          .replace(/[<>]/g, '')
          .trim()
          .slice(0, 160);
        if (!text) return;
        broadcastToRoom(room, {
          type: 'world:chat',
          id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          playerId,
          name: player.name,
          text,
          timestamp: Date.now(),
        });
      } else if (type === 'horn') {
        broadcastToRoom(
          room,
          {
            type: 'world:horn',
            playerId,
            vehicleType: player.vehicleType,
            x: player.x,
            z: player.z,
          },
          playerId,
        );
      } else if (type === 'time') {
        if (typeof msg.timeOfDay === 'number' && Number.isFinite(msg.timeOfDay)) {
          room.timeOfDay = ((msg.timeOfDay % 1) + 1) % 1;
          broadcastToRoom(room, {
            type: 'world:time',
            timeOfDay: room.timeOfDay,
          });
        }
      }
    });

    ws.on('close', () => {
      if (playerId && currentRoomId) {
        const room = rooms.get(currentRoomId);
        if (room) {
          room.players.delete(playerId);
          room.sockets.delete(playerId);
          broadcastToRoom(room, { type: 'player:left', id: playerId });
          if (room.players.size === 0) {
            rooms.delete(currentRoomId);
          }
        }
      }
    });
  });

  // Periodic room time advancement for multiplayer rooms
  setInterval(() => {
    for (const room of rooms.values()) {
      room.timeOfDay = (room.timeOfDay + 0.0005) % 1;
    }
  }, 1000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Dhaka Vice VI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
