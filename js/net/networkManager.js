/**
 * 2~4인 멀티플레이 네트워크 매니저
 * - 기본: WebRTC P2P DataChannel (무료 PeerJS 공용 시그널링 + 무료 Google STUN 서버, 방 코드 기반)
 * - 보조: 같은 브라우저 다중 탭 즉시 테스트용 BroadcastChannel 모드 지원 (오프라인/로컬 검증)
 * - 호스트 권위(Host-Authoritative Star Topology): 호스트 1명 + 게스트 최대 3명 = 총 2~4인
 */

const ROOM_PREFIX = "mf2-room-";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateRoomCode() {
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export class NetworkManager {
  constructor() {
    this.transport = "webrtc"; // "webrtc" (PeerJS) | "local" (BroadcastChannel)
    this.role = "offline";     // "offline" | "host" | "client"
    this.roomCode = "";
    this.localPeerId = "";
    this.localSlot = 0;

    this.peer = null;
    this.connections = new Map(); // host: peerId -> DataConnection; client: "host" -> DataConnection
    this.bc = null;               // BroadcastChannel fallback for local multi-tab

    this.lobby = {
      matchMode: "1v1", // 1v1 | ffa | 2v2
      stageId: "dojo",
      slots: [],
      spectators: []
    };
    this.activeMatchConfig = null;

    this.onStatus = null;
    this.onLobbyUpdate = null;
    this.onStartMatch = null;
    this.onRemoteInput = null;
    this.onRemoteGuard = null;
    this.onStateSnapshot = null;
    this.onReturnLobby = null;
  }

  _setStatus(msg, isError = false) {
    this.onStatus?.(msg, isError);
  }

  disconnect() {
    if (this.peer) {
      try { this.peer.destroy(); } catch {}
      this.peer = null;
    }
    this.connections.clear();
    if (this.bc) {
      try { this.bc.close(); } catch {}
      this.bc = null;
    }
    this.role = "offline";
    this.roomCode = "";
    this.localSlot = 0;
    this.lobby.slots = [];
    this.lobby.spectators = [];
    this.activeMatchConfig = null;
  }

  maxPlayersForMode(mode) {
    return mode === "1v1" ? 2 : 4;
  }

  /* ==================== CREATE ROOM (HOST) ==================== */
  async createRoom({ transport = "webrtc", matchMode = "1v1", stageId = "dojo", charId = "elena", playerName = "방장" }) {
    this.disconnect();
    this.transport = transport;
    this.role = "host";
    this.roomCode = generateRoomCode();
    this.localSlot = 0;

    this.lobby = {
      matchMode,
      stageId,
      slots: [
        {
          slotIndex: 0,
          peerId: "host",
          name: playerName || "P1 (방장)",
          charId,
          team: "red",
          isHost: true,
          isCpu: false
        }
      ],
      spectators: []
    };
    this.activeMatchConfig = null;

    if (transport === "local") {
      this.localPeerId = "host";
      this._initBroadcastChannel();
      this._setStatus(`로컬 멀티 방 [${this.roomCode}] 개설 완료 (새 탭에서 같은 코드로 참가 가능)`);
      this.onLobbyUpdate?.(this.getLobbyView());
      return true;
    }

    // Real Internet WebRTC P2P via PeerJS
    if (typeof window.Peer === "undefined") {
      this._setStatus("PeerJS 라이브러리 로드 실패 — 네트워크를 확인하거나 '같은 PC 탭 테스트' 모드를 사용하세요.", true);
      return false;
    }

    this._setStatus(`WebRTC P2P 방 [${this.roomCode}] 생성 중...`);
    return new Promise((resolve) => {
      const peerId = ROOM_PREFIX + this.roomCode;
      const peer = new window.Peer(peerId, {
        debug: 1,
        config: {
          iceServers: [
            { urls: "stun:stun.l.google.com:19302" },
            { urls: "stun:stun1.l.google.com:19302" }
          ]
        }
      });
      this.peer = peer;

      const timeout = setTimeout(() => {
        if (!peer.open) {
          this._setStatus("시그널링 서버 응답 지연 — 다시 시도하거나 '같은 PC 탭 테스트' 모드를 이용하세요.", true);
          resolve(false);
        }
      }, 9000);

      peer.on("open", (id) => {
        clearTimeout(timeout);
        this.localPeerId = id;
        this.lobby.slots[0].peerId = id;
        this._setStatus(`WebRTC 방 [${this.roomCode}] 개설 완료! 친구에게 방 코드를 공유하세요.`);
        this.onLobbyUpdate?.(this.getLobbyView());
        resolve(true);
      });

      peer.on("connection", (conn) => {
        this._bindHostPeerConnection(conn);
      });

      peer.on("error", (err) => {
        clearTimeout(timeout);
        console.error("PeerJS host error:", err);
        this._setStatus(`WebRTC 오류: ${err.type || err.message}`, true);
        resolve(false);
      });
    });
  }

  _bindHostPeerConnection(conn) {
    conn.on("open", () => {
      this.connections.set(conn.peer, conn);
    });
    conn.on("data", (msg) => {
      this._handleHostMessage(conn.peer, msg, (reply) => conn.open && conn.send(reply));
    });
    conn.on("close", () => {
      this.connections.delete(conn.peer);
      this._removeGuestByPeerId(conn.peer);
    });
  }

  /* ==================== JOIN ROOM (GUEST OR SPECTATOR) ==================== */
  async joinRoom({ transport = "webrtc", roomCode, charId = "elena", playerName = "도전자", spectate = false }) {
    this.disconnect();
    const cleanCode = (roomCode || "").trim().toUpperCase();
    if (cleanCode.length < 4) {
      this._setStatus("4자리 방 코드를 입력하세요.", true);
      return false;
    }

    this.transport = transport;
    this.role = spectate ? "spectator" : "client";
    this.localSlot = spectate ? -1 : 0;
    this.roomCode = cleanCode;

    if (transport === "local") {
      this.localPeerId = "local-" + Math.random().toString(36).slice(2, 8);
      this._initBroadcastChannel();
      this._sendToHost({ t: "join", peerId: this.localPeerId, name: playerName, charId, spectate });
      this._setStatus(`로컬 방 [${cleanCode}] ${spectate ? "관전" : "참가"} 요청 전송...`);
      return true;
    }

    if (typeof window.Peer === "undefined") {
      this._setStatus("PeerJS 라이브러리 로드 실패 — 네트워크를 확인하세요.", true);
      return false;
    }

    this._setStatus(`WebRTC 방 [${cleanCode}] ${spectate ? "관전" : ""} 연결 중...`);
    return new Promise((resolve) => {
      const peer = new window.Peer({
        debug: 1,
        config: {
          iceServers: [
            { urls: "stun:stun.l.google.com:19302" },
            { urls: "stun:stun1.l.google.com:19302" }
          ]
        }
      });
      this.peer = peer;

      const timeout = setTimeout(() => {
        this._setStatus(`방 [${cleanCode}]을 찾을 수 없거나 연결 시간이 초과되었습니다.`, true);
        resolve(false);
      }, 10000);

      peer.on("open", (id) => {
        this.localPeerId = id;
        const conn = peer.connect(ROOM_PREFIX + cleanCode, { reliable: true });
        this.connections.set("host", conn);

        conn.on("open", () => {
          clearTimeout(timeout);
          this._setStatus(
            spectate
              ? `방 [${cleanCode}] 👁️ 관전 연결 성공! 대전이 시작되면 실시간 중계가 표시됩니다.`
              : `방 [${cleanCode}] 연결 성공! 방장이 시작할 때까지 대기하세요.`
          );
          conn.send({ t: "join", peerId: id, name: playerName, charId, spectate });
          resolve(true);
        });

        conn.on("data", (msg) => this._handleClientMessage(msg));

        conn.on("close", () => {
          this._setStatus("방장과의 연결이 종료되었습니다.", true);
          this.onReturnLobby?.();
        });

        conn.on("error", (err) => {
          clearTimeout(timeout);
          this._setStatus(`연결 실패: ${err.message || err.type}`, true);
          resolve(false);
        });
      });

      peer.on("error", (err) => {
        clearTimeout(timeout);
        this._setStatus(`방 접속 오류: ${err.type || err.message}`, true);
        resolve(false);
      });
    });
  }

  /* ==================== BROADCAST CHANNEL (LOCAL MULTI-TAB) ==================== */
  _initBroadcastChannel() {
    if (typeof BroadcastChannel === "undefined") {
      this._setStatus("이 브라우저는 BroadcastChannel을 지원하지 않습니다.", true);
      return;
    }
    this.bc = new BroadcastChannel(ROOM_PREFIX + this.roomCode);
    this.bc.onmessage = (e) => {
      const msg = e.data;
      if (!msg || msg._from === this.localPeerId) return;
      if (this.role === "host") {
        this._handleHostMessage(msg._from, msg, (reply) => {
          this.bc?.postMessage({ ...reply, _from: this.localPeerId, _to: msg._from });
        });
      } else if (this.role === "client" || this.role === "spectator") {
        if (msg._to && msg._to !== this.localPeerId) return;
        this._handleClientMessage(msg);
      }
    };
  }

  /* ==================== HOST MESSAGE HANDLER ==================== */
  _handleHostMessage(fromPeerId, msg, replyFn) {
    if (!msg) return;

    if (msg.t === "join") {
      // Spectator join: never occupies fighter slots & supports live mid-match spectating!
      if (msg.spectate) {
        if (!this.lobby.spectators.some(s => s.peerId === fromPeerId)) {
          this.lobby.spectators.push({
            peerId: fromPeerId,
            name: msg.name || `관전자 ${this.lobby.spectators.length + 1}`
          });
        }
        replyFn({ t: "joined", slotIndex: -1, spectate: true });
        this._broadcastLobby();
        if (this.activeMatchConfig) {
          replyFn({ t: "startMatch", config: this.activeMatchConfig });
        }
        return;
      }

      const maxP = this.maxPlayersForMode(this.lobby.matchMode);
      // Remove any CPU slot if room needs space for a real player
      if (this.lobby.slots.length >= maxP) {
        const cpuIdx = this.lobby.slots.findIndex(s => s.isCpu);
        if (cpuIdx >= 0) this.lobby.slots.splice(cpuIdx, 1);
      }
      if (this.lobby.slots.length >= maxP) {
        replyFn({ t: "error", msg: "방 정원이 가득 찼습니다." });
        return;
      }

      const usedSlots = new Set(this.lobby.slots.map(s => s.slotIndex));
      let nextSlot = 0;
      while (usedSlots.has(nextSlot)) nextSlot++;

      const redCount = this.lobby.slots.filter(s => s.team === "red").length;
      const blueCount = this.lobby.slots.filter(s => s.team === "blue").length;

      this.lobby.slots.push({
        slotIndex: nextSlot,
        peerId: fromPeerId,
        name: msg.name || `P${nextSlot + 1}`,
        charId: msg.charId || "elena",
        team: redCount <= blueCount ? "red" : "blue",
        isHost: false,
        isCpu: false
      });

      this.lobby.slots.sort((a, b) => a.slotIndex - b.slotIndex);
      replyFn({ t: "joined", slotIndex: nextSlot });
      this._broadcastLobby();
    } else if (msg.t === "updateProfile") {
      const slot = this.lobby.slots.find(s => s.peerId === fromPeerId);
      if (slot) {
        if (msg.charId) slot.charId = msg.charId;
        if (msg.team) slot.team = msg.team;
        this._broadcastLobby();
      }
    } else if (msg.t === "input") {
      const slot = this.lobby.slots.find(s => s.peerId === fromPeerId);
      if (slot) this.onRemoteInput?.(slot.slotIndex, msg.action);
    } else if (msg.t === "guard") {
      const slot = this.lobby.slots.find(s => s.peerId === fromPeerId);
      if (slot) this.onRemoteGuard?.(slot.slotIndex, !!msg.active);
    }
  }

  _removeGuestByPeerId(peerId) {
    let changed = false;
    const idx = this.lobby.slots.findIndex(s => s.peerId === peerId);
    if (idx >= 0) {
      this.lobby.slots.splice(idx, 1);
      changed = true;
    }
    const sIdx = this.lobby.spectators.findIndex(s => s.peerId === peerId);
    if (sIdx >= 0) {
      this.lobby.spectators.splice(sIdx, 1);
      changed = true;
    }
    if (changed) this._broadcastLobby();
  }

  /* ==================== CLIENT / SPECTATOR MESSAGE HANDLER ==================== */
  _handleClientMessage(msg) {
    if (!msg) return;
    if (msg.t === "error") {
      this._setStatus(msg.msg, true);
    } else if (msg.t === "joined") {
      this.localSlot = msg.slotIndex;
      this._setStatus(
        msg.spectate
          ? `방 [${this.roomCode}] 👁️ 관전자로 입장 완료!`
          : `방 [${this.roomCode}] 입장 완료 (슬롯 P${msg.slotIndex + 1})`
      );
    } else if (msg.t === "lobby") {
      this.lobby = msg.lobby;
      this.onLobbyUpdate?.(this.getLobbyView());
    } else if (msg.t === "startMatch") {
      this.onStartMatch?.(msg.config);
    } else if (msg.t === "state") {
      this.onStateSnapshot?.(msg.snap);
    } else if (msg.t === "returnLobby") {
      this.onReturnLobby?.();
    }
  }

  /* ==================== LOBBY ACTIONS ==================== */
  getLobbyView() {
    return {
      role: this.role,
      transport: this.transport,
      roomCode: this.roomCode,
      localSlot: this.localSlot,
      matchMode: this.lobby.matchMode,
      stageId: this.lobby.stageId,
      slots: this.lobby.slots.map(s => ({ ...s })),
      spectators: (this.lobby.spectators || []).map(s => ({ ...s }))
    };
  }

  updateHostSettings({ matchMode, stageId }) {
    if (this.role !== "host") return;
    if (matchMode) {
      this.lobby.matchMode = matchMode;
      const maxP = this.maxPlayersForMode(matchMode);
      if (this.lobby.slots.length > maxP) {
        this.lobby.slots = this.lobby.slots.slice(0, maxP);
      }
    }
    if (stageId) this.lobby.stageId = stageId;
    this._broadcastLobby();
  }

  updateMyProfile({ charId, team }) {
    if (this.role === "host") {
      const me = this.lobby.slots.find(s => s.slotIndex === 0);
      if (me) {
        if (charId) me.charId = charId;
        if (team) me.team = team;
        this._broadcastLobby();
      }
    } else if (this.role === "client") {
      this._sendToHost({ t: "updateProfile", charId, team });
    }
  }

  fillWithCpuBots(defaultCharPool) {
    if (this.role !== "host") return;
    const maxP = this.maxPlayersForMode(this.lobby.matchMode);
    const usedSlots = new Set(this.lobby.slots.map(s => s.slotIndex));
    let idx = 0;
    while (this.lobby.slots.length < maxP) {
      while (usedSlots.has(idx)) idx++;
      usedSlots.add(idx);
      const redCount = this.lobby.slots.filter(s => s.team === "red").length;
      const blueCount = this.lobby.slots.filter(s => s.team === "blue").length;
      const charId = defaultCharPool[idx % defaultCharPool.length] || "tigerking";
      this.lobby.slots.push({
        slotIndex: idx,
        peerId: `cpu-${idx}`,
        name: `CPU ${idx + 1}`,
        charId,
        team: redCount <= blueCount ? "red" : "blue",
        isHost: false,
        isCpu: true
      });
    }
    this.lobby.slots.sort((a, b) => a.slotIndex - b.slotIndex);
    this._broadcastLobby();
  }

  removeCpuBots() {
    if (this.role !== "host") return;
    this.lobby.slots = this.lobby.slots.filter(s => !s.isCpu);
    this._broadcastLobby();
  }

  hostStartMatch() {
    if (this.role !== "host") return null;
    if (this.lobby.slots.length < 2) {
      this._setStatus("최소 2명 이상 필요합니다. 친구가 들어오거나 'CPU 봇 채우기'를 눌러주세요.", true);
      return null;
    }

    const config = {
      matchMode: this.lobby.matchMode,
      stageId: this.lobby.stageId,
      roster: this.lobby.slots.map(s => ({
        slotIndex: s.slotIndex,
        charId: s.charId,
        label: s.name,
        isCpu: s.isCpu,
        team: s.team
      }))
    };

    this.activeMatchConfig = config;
    this._broadcastAll({ t: "startMatch", config });
    return config;
  }

  hostBroadcastState(snap) {
    if (this.role !== "host") return;
    this._broadcastAll({ t: "state", snap });
  }

  hostReturnToLobby() {
    if (this.role !== "host") return;
    this.activeMatchConfig = null;
    this._broadcastAll({ t: "returnLobby" });
  }

  sendClientInput(action) {
    if (this.role !== "client") return;
    this._sendToHost({ t: "input", action });
  }

  sendClientGuard(active) {
    if (this.role !== "client") return;
    this._sendToHost({ t: "guard", active: !!active });
  }

  _broadcastLobby() {
    this.onLobbyUpdate?.(this.getLobbyView());
    this._broadcastAll({ t: "lobby", lobby: this.lobby });
  }

  _broadcastAll(payload) {
    if (this.transport === "local") {
      this.bc?.postMessage({ ...payload, _from: this.localPeerId });
      return;
    }
    for (const conn of this.connections.values()) {
      if (conn.open) {
        try { conn.send(payload); } catch {}
      }
    }
  }

  _sendToHost(payload) {
    if (this.transport === "local") {
      this.bc?.postMessage({ ...payload, _from: this.localPeerId });
      return;
    }
    const conn = this.connections.get("host");
    if (conn && conn.open) {
      try { conn.send(payload); } catch {}
    }
  }
}
