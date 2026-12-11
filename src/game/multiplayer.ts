import type { GameMode, RemotePlayerPacket } from './types';

interface MqttEntry {
  publish: (payload: unknown) => void;
  close: () => void;
}

interface PeerConnectionLike {
  peer: string;
  open: boolean;
  disconnected?: boolean;
  send: (data: unknown) => void;
  on: (event: string, cb: (data?: unknown) => void) => void;
  close: () => void;
}

interface PeerLike {
  open: boolean;
  on: (event: string, cb: (arg?: unknown) => void) => void;
  connect: (id: string, opts: { reliable: boolean }) => PeerConnectionLike;
  destroy: () => void;
}

const MQTT_BROKERS = [
  { name: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
  { name: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
];

const STUN_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function encodeMqttString(str: string): Uint8Array<ArrayBuffer> {
  const bytes = new TextEncoder().encode(str);
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function encodeMqttRemainingLength(len: number): Uint8Array<ArrayBuffer> {
  const bytes: number[] = [];
  let x = len;
  do {
    let encodedByte = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encodedByte |= 128;
    bytes.push(encodedByte);
  } while (x > 0);
  return new Uint8Array(bytes);
}

function buildMqttPacket(fixedHeaderByte: number, bodyBytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const lenBytes = encodeMqttRemainingLength(bodyBytes.length);
  const packet = new Uint8Array(1 + lenBytes.length + bodyBytes.length);
  packet[0] = fixedHeaderByte;
  packet.set(lenBytes, 1);
  packet.set(bodyBytes, 1 + lenBytes.length);
  return packet;
}

function buildMqttConnect(clientId: string, keepAliveSec = 30): Uint8Array<ArrayBuffer> {
  const proto = encodeMqttString('MQTT');
  const cid = encodeMqttString(clientId);
  const body = new Uint8Array(proto.length + 4 + cid.length);
  let offset = 0;
  body.set(proto, offset);
  offset += proto.length;
  body[offset++] = 0x04;
  body[offset++] = 0x02;
  body[offset++] = (keepAliveSec >> 8) & 0xff;
  body[offset++] = keepAliveSec & 0xff;
  body.set(cid, offset);
  return buildMqttPacket(0x10, body);
}

function buildMqttSubscribe(topic: string, packetId = 1): Uint8Array<ArrayBuffer> {
  const tBytes = encodeMqttString(topic);
  const body = new Uint8Array(2 + tBytes.length + 1);
  body[0] = (packetId >> 8) & 0xff;
  body[1] = packetId & 0xff;
  body.set(tBytes, 2);
  body[2 + tBytes.length] = 0x00;
  return buildMqttPacket(0x82, body);
}

function buildMqttPublish(topic: string, payloadStr: string): Uint8Array<ArrayBuffer> {
  const tBytes = encodeMqttString(topic);
  const pBytes = new TextEncoder().encode(payloadStr);
  const body = new Uint8Array(tBytes.length + pBytes.length);
  body.set(tBytes, 0);
  body.set(pBytes, tBytes.length);
  return buildMqttPacket(0x30, body);
}

function parseMqttStreamBuffer(
  chunks: Uint8Array[],
  onMessage: (topic: string, payload: string) => void,
): void {
  let totalLen = 0;
  for (const c of chunks) totalLen += c.length;
  const buf = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    buf.set(c, pos);
    pos += c.length;
  }
  chunks.length = 0;

  let cursor = 0;
  while (cursor + 2 <= buf.length) {
    const typeByte = buf[cursor];
    let multiplier = 1;
    let remLen = 0;
    let lenBytesCount = 0;
    let completeLen = false;

    for (let b = 1; b <= 4 && cursor + b < buf.length; b++) {
      const enc = buf[cursor + b];
      remLen += (enc & 127) * multiplier;
      multiplier *= 128;
      lenBytesCount = b;
      if ((enc & 128) === 0) {
        completeLen = true;
        break;
      }
    }
    if (!completeLen) break;

    const packetStart = cursor + 1 + lenBytesCount;
    const packetEnd = packetStart + remLen;
    if (packetEnd > buf.length) break;

    const pktType = (typeByte >> 4) & 0x0f;
    if (pktType === 3 && remLen >= 2) {
      const topicLen = (buf[packetStart] << 8) | buf[packetStart + 1];
      const topicStart = packetStart + 2;
      const payloadStart = topicStart + topicLen;
      if (payloadStart <= packetEnd) {
        const topic = new TextDecoder().decode(buf.subarray(topicStart, topicStart + topicLen));
        const payload = new TextDecoder().decode(buf.subarray(payloadStart, packetEnd));
        onMessage(topic, payload);
      }
    }
    cursor = packetEnd;
  }

  if (cursor < buf.length) {
    chunks.push(buf.slice(cursor));
  }
}

export interface LocalSnapshotSource {
  playerName: string;
  bikeIndex: number;
  bikeId: string;
  helmet: number;
  trickId: number;
  worldX: number;
  speed: number;
  mph: number;
  wheelAngle: number;
  stoppieAngle: number;
  normalRider: boolean;
  handDrag: number;
  footDrag?: number;
  superman?: number;
  seatStand: number;
  score: number;
  mode: GameMode;
}

export class MultiplayerClient {
  public mqttSockets: MqttEntry[] = [];
  public mqttConnectedCount = 0;
  public peer: PeerLike | null = null;
  public hostConn: PeerConnectionLike | null = null;
  public clientConns = new Map<string, PeerConnectionLike>();
  public bc: BroadcastChannel | null = null;
  public lsPollTimer: ReturnType<typeof setInterval> | null = null;
  public localId = 'r_' + Math.random().toString(36).slice(2, 10);
  public roomCode: string | null = null;
  public isHost = false;
  public playerName = 'RIDER';
  public remotePlayers: Record<string, RemotePlayerPacket> = {};
  public statusText = '';
  private kickedIds: Record<string, number> = {};
  private lastSyncTime = 0;
  private generation = 0;
  private onUiChange: () => void;
  private onToast: (msg: string, cls?: string) => void;
  private getLocalSnapshot: () => LocalSnapshotSource;

  constructor(opts: {
    initialName: string;
    getLocalSnapshot: () => LocalSnapshotSource;
    onUiChange: () => void;
    onToast: (msg: string, cls?: string) => void;
  }) {
    this.playerName = opts.initialName || 'RIDER';
    this.getLocalSnapshot = opts.getLocalSnapshot;
    this.onUiChange = opts.onUiChange;
    this.onToast = opts.onToast;
  }

  public isRelayLive(): boolean {
    return this.mqttConnectedCount > 0 || !!(this.peer && this.peer.open);
  }

  public generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  public buildLocalPacket(eventType = 'state'): RemotePlayerPacket {
    const s = this.getLocalSnapshot();
    const nowTs = Date.now();
    return {
      type: eventType,
      id: this.localId,
      name: this.playerName || 'RIDER',
      bikeIndex: s.bikeIndex,
      bikeId: s.bikeId,
      helmet: s.helmet,
      trickId: s.trickId,
      worldX: s.worldX,
      speed: s.speed,
      mph: s.mph,
      wheelAngle: s.wheelAngle,
      stoppieAngle: s.stoppieAngle,
      normalRider: s.normalRider,
      handDrag: s.handDrag,
      footDrag: s.footDrag,
      superman: s.superman,
      seatStand: s.seatStand,
      score: Math.floor(s.score),
      mode: s.mode,
      ts: nowTs,
      updatedAt: nowTs,
      renderWorldX: s.worldX,
      renderWheelAngle: s.wheelAngle,
      renderSeatStand: s.seatStand,
      renderWheelRot: 0,
    };
  }

  private handleKickSignal(targetId: string, byName?: string): boolean {
    if (targetId === this.localId) {
      this.onToast(
        byName ? `KICKED BY ${byName}!` : 'YOU WERE KICKED FROM THE SERVER!',
        'text-red-400',
      );
      this.teardown();
      return true;
    }
    this.kickedIds[targetId] = Date.now();
    if (this.remotePlayers[targetId]) {
      delete this.remotePlayers[targetId];
      this.onUiChange();
    }
    return false;
  }

  public kickPlayer(targetId: string): void {
    if (!this.roomCode || !targetId || targetId === this.localId) return;
    const targetName = this.remotePlayers[targetId]?.name || 'PLAYER';
    this.kickedIds[targetId] = Date.now();
    delete this.remotePlayers[targetId];

    const kickMsg = { type: 'kick', id: targetId, by: this.playerName };
    this.mqttSockets.forEach((s) => s.publish(kickMsg));
    if (this.bc) {
      try {
        this.bc.postMessage(kickMsg);
      } catch {
        // ignore
      }
    }
    if (this.isHost) {
      this.clientConns.forEach((conn) => {
        if (conn && conn.open) {
          try {
            conn.send(kickMsg);
          } catch {
            // ignore
          }
        }
      });
    } else if (this.hostConn && this.hostConn.open) {
      try {
        this.hostConn.send(kickMsg);
      } catch {
        // ignore
      }
    }

    try {
      const kickedKey = `uwg_room_kicked_${this.roomCode}`;
      const rawKicked = localStorage.getItem(kickedKey);
      const kickedMap = rawKicked ? (JSON.parse(rawKicked) as Record<string, number>) : {};
      kickedMap[targetId] = Date.now();
      localStorage.setItem(kickedKey, JSON.stringify(kickedMap));

      const lsKey = `uwg_room_peers_${this.roomCode}`;
      const rawPeers = localStorage.getItem(lsKey);
      if (rawPeers) {
        const peersMap = JSON.parse(rawPeers) as Record<string, RemotePlayerPacket>;
        delete peersMap[targetId];
        localStorage.setItem(lsKey, JSON.stringify(peersMap));
      }
    } catch {
      // ignore
    }

    this.onToast(`KICKED ${targetName}!`, 'text-rose-300');
    this.onUiChange();
  }

  private upsertRemotePlayer(data: Partial<RemotePlayerPacket>): void {
    if (!data || !data.id || data.id === this.localId) return;
    const kickedAt = this.kickedIds[data.id];
    if (kickedAt && Date.now() - kickedAt < 12000) return;
    const existing = this.remotePlayers[data.id];
    if (!existing) {
      this.remotePlayers[data.id] = {
        ...(data as RemotePlayerPacket),
        renderWorldX: typeof data.worldX === 'number' ? data.worldX : this.getLocalSnapshot().worldX,
        renderWheelAngle: typeof data.wheelAngle === 'number' ? data.wheelAngle : 0,
        renderSeatStand: typeof data.seatStand === 'number' ? data.seatStand : data.trickId === 1 ? 1 : 0,
        renderWheelRot: 0,
        updatedAt: Date.now(),
      };
      this.onUiChange();
    } else {
      Object.assign(existing, data, { updatedAt: Date.now() });
    }
  }

  public pruneStalePlayers(): void {
    const now = Date.now();
    let changed = false;
    for (const id of Object.keys(this.remotePlayers)) {
      if (now - (this.remotePlayers[id].updatedAt || 0) > 6000) {
        delete this.remotePlayers[id];
        changed = true;
      }
    }
    if (changed) this.onUiChange();
  }

  private connectMqttRoom(code: string, gen: number): void {
    const topic = `uwg/v1/room/${code}/riders`;
    this.mqttConnectedCount = 0;

    MQTT_BROKERS.forEach((broker, idx) => {
      const clientId = `uwg_${code}_${this.localId}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
      let ws: WebSocket | null = null;
      let pingTimer: ReturnType<typeof setInterval> | null = null;
      let isOpen = false;
      const streamChunks: Uint8Array[] = [];

      const entry: MqttEntry = {
        publish: (payloadObj) => {
          if (!isOpen || !ws || ws.readyState !== WebSocket.OPEN) return;
          try {
            ws.send(buildMqttPublish(topic, JSON.stringify(payloadObj)));
          } catch {
            // ignore transient ws send errors
          }
        },
        close: () => {
          if (pingTimer) {
            clearInterval(pingTimer);
            pingTimer = null;
          }
          if (ws) {
            try {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(new Uint8Array([0xe0, 0x00]));
              }
              ws.close();
            } catch {
              // ignore
            }
            ws = null;
          }
        },
      };

      this.mqttSockets.push(entry);

      const onCloseOrErr = () => {
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        if (isOpen) {
          isOpen = false;
          this.mqttConnectedCount = Math.max(0, this.mqttConnectedCount - 1);
          if (this.generation === gen && this.roomCode === code) {
            this.onUiChange();
          }
        }
      };

      try {
        ws = new WebSocket(broker.url, ['mqtt']);
        ws.binaryType = 'arraybuffer';

        ws.onopen = () => {
          if (this.generation !== gen || this.roomCode !== code || !ws) {
            entry.close();
            return;
          }
          try {
            ws.send(buildMqttConnect(clientId, 30));
            ws.send(buildMqttSubscribe(topic, 1));
            isOpen = true;
            this.mqttConnectedCount += 1;
            this.statusText = `Connected live · Room ${code} ready across devices!`;
            this.onUiChange();
            entry.publish(this.buildLocalPacket('hello'));
            pingTimer = setInterval(() => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                try {
                  ws.send(new Uint8Array([0xc0, 0x00]));
                } catch {
                  // ignore
                }
              }
            }, 15000);
          } catch {
            // ignore
          }
        };

        ws.onmessage = (ev) => {
          if (this.generation !== gen || this.roomCode !== code) return;
          try {
            const rawBytes =
              ev.data instanceof ArrayBuffer
                ? new Uint8Array(ev.data)
                : new TextEncoder().encode(String(ev.data));
            streamChunks.push(rawBytes);
            parseMqttStreamBuffer(streamChunks, (_t, payloadStr) => {
              const data = JSON.parse(payloadStr) as Partial<RemotePlayerPacket> & { by?: string };
              if (!data || !data.id) return;
              if (data.type === 'kick') {
                this.handleKickSignal(data.id, data.by);
                return;
              }
              if (data.id === this.localId) return;
              if (data.type === 'leave') {
                delete this.remotePlayers[data.id];
                this.onUiChange();
                return;
              }
              const isNew = !this.remotePlayers[data.id];
              this.upsertRemotePlayer(data);
              if (isNew && !this.kickedIds[data.id]) {
                this.onToast(`${data.name || 'RIDER'} JOINED!`, 'text-emerald-300');
                entry.publish(this.buildLocalPacket('hello'));
              }
            });
          } catch {
            // ignore malformed packet
          }
        };

        ws.onclose = onCloseOrErr;
        ws.onerror = onCloseOrErr;
      } catch {
        onCloseOrErr();
      }
    });
  }

  private connectPeerBackup(code: string, asHost: boolean, gen: number): void {
    const PeerCtor = (window as unknown as { Peer?: new (id: string | undefined, opts: unknown) => PeerLike }).Peer;
    if (!PeerCtor) return;
    try {
      const peerId = asHost ? `uwg-room-${code}` : undefined;
      const peer = new PeerCtor(peerId, { debug: 0, config: STUN_CONFIG });
      this.peer = peer;

      peer.on('open', () => {
        if (this.generation !== gen || this.roomCode !== code) return;
        this.onUiChange();
        if (asHost) {
          peer.on('connection', (rawConn) => {
            const conn = rawConn as PeerConnectionLike;
            this.clientConns.set(conn.peer, conn);
            conn.on('data', (rawMsg) => {
              const msg = rawMsg as { type?: string; id?: string; by?: string; player?: RemotePlayerPacket };
              if (!msg) return;
              if (msg.type === 'kick' && msg.id) {
                if (!this.handleKickSignal(msg.id, msg.by)) {
                  this.clientConns.forEach((c) => {
                    if (c && c.open) {
                      try {
                        c.send(msg);
                      } catch {
                        // ignore
                      }
                    }
                  });
                }
                return;
              }
              if ((msg.type === 'client_state' || msg.type === 'join') && msg.player) {
                this.upsertRemotePlayer(msg.player);
              }
            });
            const onDrop = () => this.clientConns.delete(conn.peer);
            conn.on('close', onDrop);
            conn.on('error', onDrop);
          });
        } else {
          const conn = peer.connect(`uwg-room-${code}`, { reliable: false });
          this.hostConn = conn;
          conn.on('open', () => {
            try {
              conn.send({ type: 'join', player: this.buildLocalPacket('hello') });
            } catch {
              // ignore
            }
          });
          conn.on('data', (rawMsg) => {
            const msg = rawMsg as { type?: string; id?: string; by?: string; players?: RemotePlayerPacket[] };
            if (!msg) return;
            if (msg.type === 'kick' && msg.id) {
              this.handleKickSignal(msg.id, msg.by);
              return;
            }
            if (msg.type === 'room_roster' && Array.isArray(msg.players)) {
              msg.players.forEach((p) => this.upsertRemotePlayer(p));
            }
          });
        }
      });

      peer.on('error', () => {
        this.onUiChange();
      });
    } catch {
      // ignore PeerJS fallback errors
    }
  }

  private startLocalChannelRelay(code: string): void {
    this.stopLocalChannelRelay();
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.bc = new BroadcastChannel(`uwg_room_${code}`);
        this.bc.onmessage = (ev) => {
          const msg = ev.data as { type?: string; player?: RemotePlayerPacket; id?: string; by?: string };
          if (!msg) return;
          if (msg.type === 'kick' && msg.id) {
            this.handleKickSignal(msg.id, msg.by);
          } else if (msg.type === 'state' && msg.player) {
            this.upsertRemotePlayer(msg.player);
          } else if (msg.type === 'leave' && msg.id) {
            delete this.remotePlayers[msg.id];
            this.onUiChange();
          }
        };
      }
    } catch {
      // ignore
    }

    const lsKey = `uwg_room_peers_${code}`;
    const kickedKey = `uwg_room_kicked_${code}`;
    this.lsPollTimer = setInterval(() => {
      if (!this.roomCode) return;
      try {
        const now = Date.now();
        const rawKicked = localStorage.getItem(kickedKey);
        if (rawKicked) {
          const kickedMap = JSON.parse(rawKicked) as Record<string, number>;
          if (kickedMap[this.localId] && now - kickedMap[this.localId] < 15000) {
            delete kickedMap[this.localId];
            localStorage.setItem(kickedKey, JSON.stringify(kickedMap));
            this.handleKickSignal(this.localId);
            return;
          }
        }
        const raw = localStorage.getItem(lsKey);
        const map = raw ? (JSON.parse(raw) as Record<string, RemotePlayerPacket>) : {};
        map[this.localId] = this.buildLocalPacket('state');
        for (const id of Object.keys(map)) {
          if (now - (map[id].updatedAt || 0) > 6000) {
            delete map[id];
          } else if (id !== this.localId) {
            this.upsertRemotePlayer(map[id]);
          }
        }
        localStorage.setItem(lsKey, JSON.stringify(map));
        this.pruneStalePlayers();
      } catch {
        // ignore
      }
    }, 120);
  }

  private stopLocalChannelRelay(): void {
    if (this.roomCode) {
      try {
        if (this.bc) this.bc.postMessage({ type: 'leave', id: this.localId });
        const lsKey = `uwg_room_peers_${this.roomCode}`;
        const raw = localStorage.getItem(lsKey);
        if (raw) {
          const map = JSON.parse(raw) as Record<string, RemotePlayerPacket>;
          delete map[this.localId];
          localStorage.setItem(lsKey, JSON.stringify(map));
        }
      } catch {
        // ignore
      }
    }
    if (this.bc) {
      try {
        this.bc.close();
      } catch {
        // ignore
      }
      this.bc = null;
    }
    if (this.lsPollTimer) {
      clearInterval(this.lsPollTimer);
      this.lsPollTimer = null;
    }
  }

  public teardown(): void {
    this.generation += 1;
    if (this.roomCode) {
      const leavePkt = this.buildLocalPacket('leave');
      this.mqttSockets.forEach((s) => s.publish(leavePkt));
    }
    this.mqttSockets.forEach((s) => s.close());
    this.mqttSockets = [];
    this.mqttConnectedCount = 0;

    this.stopLocalChannelRelay();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    this.clientConns.forEach((conn) => {
      try {
        conn.close();
      } catch {
        // ignore
      }
    });
    this.clientConns.clear();
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.roomCode = null;
    this.isHost = false;
    this.remotePlayers = {};
    this.kickedIds = {};
    this.onUiChange();
  }

  public activateRoom(code: string, isHost: boolean, statusMsg: string): void {
    this.teardown();
    const gen = this.generation;
    this.roomCode = code;
    this.isHost = isHost;
    this.statusText = statusMsg;
    this.startLocalChannelRelay(code);
    this.connectMqttRoom(code, gen);
    this.connectPeerBackup(code, isHost, gen);
    this.onUiChange();
    this.pushState(true);
  }

  public pushState(force = false): void {
    if (!this.roomCode) return;
    const now = performance.now();
    if (!force && now - this.lastSyncTime < 55) return;
    this.lastSyncTime = now;

    const pkt = this.buildLocalPacket('state');
    this.mqttSockets.forEach((s) => s.publish(pkt));

    if (this.bc) {
      try {
        this.bc.postMessage({ type: 'state', player: pkt });
      } catch {
        // ignore
      }
    }

    if (this.isHost) {
      const roster = [pkt, ...Object.values(this.remotePlayers)];
      const payload = { type: 'room_roster', players: roster };
      this.clientConns.forEach((conn, peerId) => {
        if (conn && conn.open) {
          try {
            conn.send(payload);
          } catch {
            // ignore
          }
        } else if (!conn || conn.disconnected) {
          this.clientConns.delete(peerId);
        }
      });
    } else if (this.hostConn && this.hostConn.open) {
      try {
        this.hostConn.send({ type: 'client_state', player: pkt });
      } catch {
        // ignore
      }
    }
  }
}
