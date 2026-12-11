/**
 * MOTION FIGHTER 2 — TV 연결 & 무선 스마트폰 모션 컨트롤러 매니저 (v6.1.0)
 * - 기존 NetworkManager(2~4인 온라인 멀티플레이)와 완전 분리된 독립 모듈 (기존 기능 무영향!)
 * - 무료 PeerJS 공용 시그널링 + Google STUN (비용 0원) 및 같은 PC 탭 테스트(BroadcastChannel) 지원
 * - TV 1대에 스마트폰 1~4대 동시 연결: 1P vs CPU / 1P 연습장 / 2~4P 거실 로컬 대전 모두 지원
 * - 양방향 저지연 통신: 폰(IMU/버튼 입력·캐릭터 선택·원격 리모컨) <-> TV(실시간 HP·기 게이지·진동 햅틱)
 */

const TV_PREFIX = "mf2-tv-";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateTvCode() {
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export class TvLinkManager {
  constructor() {
    this.role = "idle";        // "idle" | "tvHost" | "controller"
    this.transport = "webrtc"; // "webrtc" | "local"
    this.roomCode = "";
    this.localPeerId = "";
    this.localSlot = 0;        // Controller's assigned player slot (0..3)

    this.peer = null;
    this.connections = new Map(); // tvHost: peerId -> conn; controller: "tv" -> conn
    this.bc = null;

    // TV Host state
    this.matchMode = "1v1"; // 1v1 | ffa | 2v2 | training
    this.stageId = "dojo";
    this.controllers = [];  // [{ slotIndex, peerId, name, charId, team, connectedAt }]

    // Controller live telemetry from TV
    this.pingMs = null;
    this._pingTimer = null;

    // Callbacks
    this.onStatus = null;           // (msg, isError) => void
    this.onControllersUpdate = null;// (view) => void
    this.onControllerInput = null;  // (slotIndex, action, source) => void
    this.onControllerGuard = null;  // (slotIndex, active) => void
    this.onRemoteCommand = null;    // (slotIndex, cmd, payload) => void
    this.onHudSync = null;          // (hudPayload) => void
    this.onHaptic = null;           // (pattern) => void
    this.onConnectedToTv = null;    // (welcomeInfo) => void
    this.onDisconnected = null;     // (reason) => void
  }

  isHostActive() {
    return this.role === "tvHost";
  }

  isControllerActive() {
    return this.role === "controller";
  }

  getConnectedCount() {
    return this.controllers.length;
  }

  getView() {
    return {
      role: this.role,
      transport: this.transport,
      roomCode: this.roomCode,
      localSlot: this.localSlot,
      matchMode: this.matchMode,
      stageId: this.stageId,
      pingMs: this.pingMs,
      controllers: this.controllers.map(c => ({ ...c }))
    };
  }

  _setStatus(msg, isError = false) {
    this.onStatus?.(msg, isError);
  }

  disconnect(silent = false) {
    if (this._pingTimer) {
      clearInterval(this._pingTimer);
      this._pingTimer = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch {}
      this.peer = null;
    }
    this.connections.clear();
    if (this.bc) {
      try { this.bc.close(); } catch {}
      this.bc = null;
    }
    const prevRole = this.role;
    this.role = "idle";
    this.roomCode = "";
    this.localPeerId = "";
    this.localSlot = 0;
    this.controllers = [];
    this.pingMs = null;
    if (!silent && prevRole !== "idle") {
      this.onControllersUpdate?.(this.getView());
    }
  }

  /* ==================== TV HOST: OPEN PAIRING ROOM ==================== */
  async startTvHost({ transport = "webrtc", matchMode = "1v1", stageId = "dojo" } = {}) {
    this.disconnect(true);
    this.transport = transport;
    this.role = "tvHost";
    this.roomCode = generateTvCode();
    this.matchMode = matchMode;
    this.stageId = stageId;
    this.controllers = [];

    if (transport === "local") {
      this.localPeerId = "tv-host";
      this._initBroadcastChannel();
      this._setStatus(`📺 TV 로컬 연결 대기 중 [${this.roomCode}] — 새 탭에서 코드 입력해 테스트하세요.`);
      this.onControllersUpdate?.(this.getView());
      return true;
    }

    if (typeof window === "undefined" || typeof window.Peer === "undefined") {
      this._setStatus("PeerJS 로드 실패 — 네트워크를 확인하거나 '같은 PC 탭 테스트'를 사용하세요.", true);
      this.role = "idle";
      return false;
    }

    this._setStatus(`📺 TV 연결 코드 [${this.roomCode}] 준비 중...`);
    return new Promise((resolve) => {
      const peerId = TV_PREFIX + this.roomCode;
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
          this._setStatus("TV 시그널링 응답 지연 — 다시 시도하거나 같은 PC 탭 테스트를 이용하세요.", true);
          this.disconnect(true);
          resolve(false);
        }
      }, 9000);

      peer.on("open", (id) => {
        clearTimeout(timeout);
        this.localPeerId = id;
        this._setStatus(`📺 TV 연결 준비 완료! 스마트폰으로 QR 스캔 또는 코드 [${this.roomCode}] 입력`);
        this.onControllersUpdate?.(this.getView());
        resolve(true);
      });

      peer.on("connection", (conn) => {
        this._bindHostConn(conn);
      });

      peer.on("error", (err) => {
        clearTimeout(timeout);
        console.error("TvLink host error:", err);
        this._setStatus(`TV 연결 오류: ${err.type || err.message}`, true);
        resolve(false);
      });
    });
  }

  _bindHostConn(conn) {
    conn.on("open", () => {
      this.connections.set(conn.peer, conn);
    });
    conn.on("data", (msg) => {
      this._handleHostMsg(conn.peer, msg, (reply) => conn.open && conn.send(reply));
    });
    conn.on("close", () => {
      this.connections.delete(conn.peer);
      this._removeController(conn.peer);
    });
  }

  /* ==================== PHONE CONTROLLER: CONNECT TO TV ==================== */
  async connectController({ transport = "webrtc", roomCode, name = "폰 파이터", charId = "elena" }) {
    this.disconnect(true);
    const clean = (roomCode || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length < 4) {
      this._setStatus("TV 화면의 4자리 연결 코드를 입력하세요.", true);
      return false;
    }

    this.transport = transport;
    this.role = "controller";
    this.roomCode = clean;

    if (transport === "local") {
      this.localPeerId = "ctrl-" + Math.random().toString(36).slice(2, 8);
      this._initBroadcastChannel();
      this._sendToTv({ t: "ctrlJoin", peerId: this.localPeerId, name, charId });
      this._startPingLoop();
      this._setStatus(`📱 로컬 TV [${clean}] 연결 요청 전송...`);
      return true;
    }

    if (typeof window === "undefined" || typeof window.Peer === "undefined") {
      this._setStatus("PeerJS 로드 실패 — 인터넷 연결을 확인하세요.", true);
      this.role = "idle";
      return false;
    }

    this._setStatus(`📱 TV [${clean}]에 무선 연결 중...`);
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
        this._setStatus(`TV [${clean}]을 찾을 수 없습니다. TV 화면이 열려 있는지 코드를 확인하세요.`, true);
        this.disconnect(true);
        resolve(false);
      }, 10000);

      peer.on("open", (id) => {
        this.localPeerId = id;
        const conn = peer.connect(TV_PREFIX + clean, { reliable: true });
        this.connections.set("tv", conn);

        conn.on("open", () => {
          clearTimeout(timeout);
          conn.send({ t: "ctrlJoin", peerId: id, name, charId });
          this._startPingLoop();
          this._setStatus(`📱 TV [${clean}] 연결 성공! 움직임 센서를 켜고 플레이하세요.`);
          resolve(true);
        });

        conn.on("data", (msg) => this._handleControllerMsg(msg));

        conn.on("close", () => {
          this._setStatus("TV와의 연결이 종료되었습니다.", true);
          this.disconnect(true);
          this.onDisconnected?.("closed");
        });

        conn.on("error", (err) => {
          clearTimeout(timeout);
          this._setStatus(`TV 연결 실패: ${err.message || err.type}`, true);
          resolve(false);
        });
      });

      peer.on("error", (err) => {
        clearTimeout(timeout);
        this._setStatus(`무선 연결 오류: ${err.type || err.message}`, true);
        resolve(false);
      });
    });
  }

  _startPingLoop() {
    if (this._pingTimer) clearInterval(this._pingTimer);
    this._pingTimer = setInterval(() => {
      if (this.role === "controller") {
        this._sendToTv({ t: "ping", ts: Date.now() });
      }
    }, 2500);
  }

  /* ==================== BROADCAST CHANNEL (LOCAL MULTI-TAB TEST) ==================== */
  _initBroadcastChannel() {
    if (typeof BroadcastChannel === "undefined") {
      this._setStatus("이 브라우저는 로컬 탭 테스트(BroadcastChannel)를 지원하지 않습니다.", true);
      return;
    }
    this.bc = new BroadcastChannel(TV_PREFIX + this.roomCode);
    this.bc.onmessage = (e) => {
      const msg = e.data;
      if (!msg || msg._from === this.localPeerId) return;
      if (this.role === "tvHost") {
        this._handleHostMsg(msg._from, msg, (reply) => {
          this.bc?.postMessage({ ...reply, _from: this.localPeerId, _to: msg._from });
        });
      } else if (this.role === "controller") {
        if (msg._to && msg._to !== this.localPeerId) return;
        this._handleControllerMsg(msg);
      }
    };
  }

  /* ==================== HOST MESSAGE HANDLER ==================== */
  _handleHostMsg(fromPeerId, msg, replyFn) {
    if (!msg) return;

    if (msg.t === "ctrlJoin") {
      let existing = this.controllers.find(c => c.peerId === fromPeerId);
      if (!existing) {
        if (this.controllers.length >= 4) {
          replyFn({ t: "ctrlError", msg: "TV에 최대 4대의 컨트롤러까지만 연결할 수 있습니다." });
          return;
        }
        const used = new Set(this.controllers.map(c => c.slotIndex));
        let slot = 0;
        while (used.has(slot)) slot++;
        const redCount = this.controllers.filter(c => c.team === "red").length;
        const blueCount = this.controllers.filter(c => c.team === "blue").length;
        existing = {
          slotIndex: slot,
          peerId: fromPeerId,
          name: (msg.name || "").trim() || `P${slot + 1} 폰`,
          charId: msg.charId || "elena",
          team: redCount <= blueCount ? "red" : "blue"
        };
        this.controllers.push(existing);
        this.controllers.sort((a, b) => a.slotIndex - b.slotIndex);
      }
      replyFn({
        t: "ctrlWelcome",
        slotIndex: existing.slotIndex,
        roomCode: this.roomCode,
        matchMode: this.matchMode,
        stageId: this.stageId,
        controllers: this.controllers.map(c => ({ ...c }))
      });
      this._broadcastHostLobby();
      this._setStatus(`📱 ${existing.name} (P${existing.slotIndex + 1}) 연결됨! (총 ${this.controllers.length}대)`);
    } else if (msg.t === "ctrlProfile") {
      const ctrl = this.controllers.find(c => c.peerId === fromPeerId);
      if (ctrl) {
        if (msg.charId) ctrl.charId = msg.charId;
        if (msg.team) ctrl.team = msg.team;
        if (msg.name) ctrl.name = msg.name;
        this._broadcastHostLobby();
      }
    } else if (msg.t === "ctrlInput") {
      const ctrl = this.controllers.find(c => c.peerId === fromPeerId);
      if (ctrl && msg.action) {
        this.onControllerInput?.(ctrl.slotIndex, msg.action, msg.source || "imu");
      }
    } else if (msg.t === "ctrlGuard") {
      const ctrl = this.controllers.find(c => c.peerId === fromPeerId);
      if (ctrl) {
        this.onControllerGuard?.(ctrl.slotIndex, !!msg.active);
      }
    } else if (msg.t === "ctrlCmd") {
      const ctrl = this.controllers.find(c => c.peerId === fromPeerId);
      if (ctrl && msg.cmd) {
        this.onRemoteCommand?.(ctrl.slotIndex, msg.cmd, msg.payload || null);
      }
    } else if (msg.t === "ping") {
      replyFn({ t: "pong", ts: msg.ts });
    } else if (msg.t === "ctrlLeave") {
      this._removeController(fromPeerId);
    }
  }

  _removeController(peerId) {
    const idx = this.controllers.findIndex(c => c.peerId === peerId);
    if (idx < 0) return;
    const removed = this.controllers.splice(idx, 1)[0];
    // Safety: immediately release guard on disconnected fighter so they never freeze in guard!
    this.onControllerGuard?.(removed.slotIndex, false);
    this._broadcastHostLobby();
    this._setStatus(`📱 ${removed.name} (P${removed.slotIndex + 1}) 연결 해제됨 (남은 컨트롤러 ${this.controllers.length}대)`);
  }

  /* ==================== CONTROLLER MESSAGE HANDLER ==================== */
  _handleControllerMsg(msg) {
    if (!msg) return;
    if (msg.t === "ctrlError") {
      this._setStatus(msg.msg, true);
    } else if (msg.t === "ctrlWelcome") {
      this.localSlot = msg.slotIndex ?? 0;
      this.matchMode = msg.matchMode || "1v1";
      this.stageId = msg.stageId || "dojo";
      this.controllers = msg.controllers || [];
      this.onConnectedToTv?.(msg);
      this.onControllersUpdate?.(this.getView());
    } else if (msg.t === "ctrlLobby") {
      this.matchMode = msg.matchMode || this.matchMode;
      this.stageId = msg.stageId || this.stageId;
      this.controllers = msg.controllers || [];
      this.onControllersUpdate?.(this.getView());
    } else if (msg.t === "ctrlHud") {
      this.onHudSync?.(msg);
    } else if (msg.t === "haptic") {
      this.onHaptic?.(msg.pattern || "hit");
    } else if (msg.t === "pong") {
      if (typeof msg.ts === "number") {
        this.pingMs = Math.max(1, Math.min(999, Math.round((Date.now() - msg.ts) / 2)));
        this.onControllersUpdate?.(this.getView());
      }
    }
  }

  /* ==================== HOST SETTINGS & BROADCASTS ==================== */
  updateTvSettings({ matchMode, stageId }) {
    if (this.role !== "tvHost") return;
    if (matchMode) this.matchMode = matchMode;
    if (stageId) this.stageId = stageId;
    this._broadcastHostLobby();
  }

  /**
   * Builds a BattleEngine match config for TV mode using connected smartphone controllers
   * and auto-filling remaining slots with CPU fighters.
   */
  buildTvMatchConfig(defaultCharPool = ["elena", "haruka", "valkyria", "tigerking", "roo", "panda"]) {
    const mode = this.matchMode || "1v1";
    const isTraining = mode === "training";
    const targetCount = (mode === "1v1" || isTraining) ? 2 : 4;
    const roster = [];

    const activeCtrls = this.controllers.slice(0, targetCount);
    const usedCharIds = new Set();

    for (const ctrl of activeCtrls) {
      usedCharIds.add(ctrl.charId);
      roster.push({
        slotIndex: ctrl.slotIndex,
        charId: ctrl.charId,
        label: `${ctrl.name}`,
        isCpu: false,
        team: mode === "2v2" ? ctrl.team : null
      });
    }

    // If 0 controllers connected yet (e.g. TV user starts match first), P1 defaults to local keyboard/player
    if (roster.length === 0) {
      const firstChar = defaultCharPool[0] || "elena";
      usedCharIds.add(firstChar);
      roster.push({
        slotIndex: 0,
        charId: firstChar,
        label: "P1 (TV)",
        isCpu: false,
        team: mode === "2v2" ? "red" : null
      });
    }

    // Fill remaining slots with CPU bots
    const usedSlots = new Set(roster.map(r => r.slotIndex));
    let nextSlot = 0;
    let poolIdx = 0;
    while (roster.length < targetCount) {
      while (usedSlots.has(nextSlot)) nextSlot++;
      usedSlots.add(nextSlot);
      let pick = defaultCharPool[poolIdx % defaultCharPool.length] || "tigerking";
      for (let tries = 0; tries < defaultCharPool.length; tries++) {
        const cand = defaultCharPool[(poolIdx + tries) % defaultCharPool.length];
        if (!usedCharIds.has(cand)) { pick = cand; break; }
      }
      poolIdx++;
      usedCharIds.add(pick);
      const redCount = roster.filter(r => r.team === "red").length;
      const blueCount = roster.filter(r => r.team === "blue").length;
      roster.push({
        slotIndex: nextSlot,
        charId: pick,
        label: isTraining ? "연습 상대" : `CPU ${nextSlot + 1}`,
        isCpu: true,
        team: mode === "2v2" ? (redCount <= blueCount ? "red" : "blue") : null
      });
    }

    roster.sort((a, b) => a.slotIndex - b.slotIndex);

    return {
      matchMode: mode,
      isTraining,
      isTvMode: true,
      stageId: this.stageId,
      netRole: "offline",
      localSlot: 0,
      roster
    };
  }

  sendHudToController(slotIndex, hudPayload) {
    if (this.role !== "tvHost") return;
    const ctrl = this.controllers.find(c => c.slotIndex === slotIndex);
    if (!ctrl) return;
    this._sendToPeer(ctrl.peerId, { t: "ctrlHud", ...hudPayload });
  }

  sendHapticToController(slotIndex, pattern) {
    if (this.role !== "tvHost") return;
    const ctrl = this.controllers.find(c => c.slotIndex === slotIndex);
    if (!ctrl) return;
    this._sendToPeer(ctrl.peerId, { t: "haptic", pattern });
  }

  /* ==================== CONTROLLER SEND API ==================== */
  sendAction(action, source = "imu") {
    if (this.role !== "controller") return;
    this._sendToTv({ t: "ctrlInput", action, source });
  }

  sendGuard(active) {
    if (this.role !== "controller") return;
    this._sendToTv({ t: "ctrlGuard", active: !!active });
  }

  sendProfile({ charId, team, name }) {
    if (this.role !== "controller") return;
    this._sendToTv({ t: "ctrlProfile", charId, team, name });
  }

  sendCommand(cmd, payload = null) {
    if (this.role !== "controller") return;
    this._sendToTv({ t: "ctrlCmd", cmd, payload });
  }

  leaveController() {
    if (this.role === "controller") {
      this._sendToTv({ t: "ctrlLeave" });
    }
    this.disconnect();
  }

  /* ==================== LOW-LEVEL TRANSPORT HELPERS ==================== */
  _broadcastHostLobby() {
    this.onControllersUpdate?.(this.getView());
    const payload = {
      t: "ctrlLobby",
      matchMode: this.matchMode,
      stageId: this.stageId,
      controllers: this.controllers.map(c => ({ ...c }))
    };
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

  _sendToPeer(peerId, payload) {
    if (this.transport === "local") {
      this.bc?.postMessage({ ...payload, _from: this.localPeerId, _to: peerId });
      return;
    }
    const conn = this.connections.get(peerId);
    if (conn && conn.open) {
      try { conn.send(payload); } catch {}
    }
  }

  _sendToTv(payload) {
    if (this.transport === "local") {
      this.bc?.postMessage({ ...payload, _from: this.localPeerId });
      return;
    }
    const conn = this.connections.get("tv");
    if (conn && conn.open) {
      try { conn.send(payload); } catch {}
    }
  }
}
