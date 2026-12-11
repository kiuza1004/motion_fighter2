/**
 * 2~4인 통합 격투 전투 엔진 (60fps Decoupled Loop)
 * - 지원 모드: 1v1 대전 / 3~4인 난투전(ffa) / 2:2 팀전(2v2)
 * - 지원 네트워크 역할: offline | host (권위 시뮬레이션) | client (스냅샷 보간 렌더)
 * - 6종 캐릭터별 고유 프레임 데이터, 리치, 투사체(부메랑/파이어볼/포효파/선풍각), 낙뢰 오프셋 반영
 */

import { getCharacterById } from "../config/characters.js?v=6.0.0";
import { ComboChainTracker } from "../config/combos.js?v=6.0.0";
import { drawStage } from "../render/stageRenderer.js?v=6.0.0";
import { drawFighterCharacter, drawProjectile } from "../render/fighterRenderer.js?v=6.0.0";

export const FLOOR_Y = 468;
export const ARENA_H = 540;

export class BattleEngine {
  constructor(canvas, sound, onGameOver, onHudUpdate) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d", { alpha: false }) : null;
    this.sound = sound;
    this.onGameOver = onGameOver;
    this.onHudUpdate = onHudUpdate;

    // Cached backing canvas dimensions + Dynamic Resolution Scaling (DRS)
    this._cw = 0;
    this._ch = 0;
    this.dprCap = 1.5;
    this._lowFpsStreak = 0;
    this._highFpsStreak = 0;
    this._bindCanvasResize();

    this.arenaW = 960;
    this.matchMode = "1v1"; // 1v1 | ffa | 2v2 | training
    this.stageId = "dojo";
    this.netRole = "offline"; // offline | host | client | spectator
    this.localSlot = 0;

    // Fast arcade combat speed multiplier (1.0 | 1.25 | 1.5)
    this.gameSpeed = 1.25;

    // Dynamic Close-Up Camera (wide at standoff -> zooms in smoothly during close combat!)
    this.dynamicCamEnabled = true;
    this.camX = 480;
    this.camY = ARENA_H * 0.5;
    this.camZoom = 1.0;
    this.combatFocusTimer = 0;
    this.combatFocusX = 480;

    // Training / Solo Practice Mode settings
    this.isTraining = false;
    this.trainingDummyMode = "stand"; // stand | guard | attack
    this.trainingAutoSuper = true;
    this.trainingHealTimer = 0;
    this.trainingLastMove = "";
    this.trainingComboDmg = 0;

    this.paused = false;
    this.running = false;
    this.phase = "intro"; // intro | fight | ko | over
    this.phaseTimer = 0;
    this.roundTimer = 99;
    this.hitstop = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.superFlashTimer = 0;
    this.slowMoTimer = 0;

    this.fighters = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.afterimages = [];
    this.netEventQueue = [];

    this.stats = { maxCombo: 0, justGuards: 0, perfectDodges: 0 };
    this.localCombo = 0;
    this.localComboTimer = 0;

    // Local player guard hold states (touch / keyboard / motion separated)
    this.guardHoldTouch = false;
    this.guardHoldKey = false;
    this.guardHoldMotion = false;
    this.guardHoldRemote = false;

    this.startMatch({
      matchMode: "1v1",
      stageId: "dojo",
      netRole: "offline",
      localSlot: 0,
      roster: [
        { slotIndex: 0, charId: "elena", label: "P1 (나)", isCpu: false, team: null },
        { slotIndex: 1, charId: "tigerking", label: "CPU", isCpu: true, team: null }
      ]
    });
  }

  _bindCanvasResize() {
    if (!this.canvas || typeof window === "undefined") return;
    const syncSize = () => {
      const w = this.canvas.clientWidth;
      const h = this.canvas.clientHeight;
      if (w === 0 || h === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, this.dprCap);
      const cw = Math.round(w * dpr);
      const ch = Math.round(h * dpr);
      if (this.canvas.width !== cw || this.canvas.height !== ch) {
        this.canvas.width = cw;
        this.canvas.height = ch;
      }
      this._cw = cw;
      this._ch = ch;
    };
    this._syncCanvasSize = syncSize;
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(syncSize).observe(this.canvas);
    } else {
      window.addEventListener("resize", syncSize);
    }
  }

  // Dynamic Resolution Scaling: automatically protects 60fps on budget/throttled devices!
  reportFps(fps) {
    if (fps < 48) {
      this._lowFpsStreak++;
      this._highFpsStreak = 0;
      if (this._lowFpsStreak >= 2 && this.dprCap > 0.85) {
        this.dprCap = this.dprCap > 1.0 ? 1.0 : 0.85;
        this._lowFpsStreak = 0;
        this._syncCanvasSize?.();
      }
    } else if (fps >= 57) {
      this._highFpsStreak++;
      this._lowFpsStreak = 0;
      if (this._highFpsStreak >= 8 && this.dprCap < 1.5) {
        this.dprCap = this.dprCap < 1.0 ? 1.0 : 1.5;
        this._highFpsStreak = 0;
        this._syncCanvasSize?.();
      }
    }
  }

  startMatch(config) {
    this.matchMode = config.matchMode || "1v1";
    this.isTraining = this.matchMode === "training" || !!config.isTraining;
    this.stageId = config.stageId || "dojo";
    this.netRole = config.netRole || "offline";
    this.localSlot = config.localSlot ?? 0;

    const roster = config.roster || [
      { slotIndex: 0, charId: "elena", label: "P1", isCpu: false, team: null },
      { slotIndex: 1, charId: "haruka", label: "CPU", isCpu: true, team: null }
    ];

    this.arenaW = roster.length > 2 ? 1120 : 960;
    this.camX = this.arenaW * 0.5;
    this.camY = ARENA_H * 0.5;
    this.camZoom = 1.0;
    this.combatFocusTimer = 0;
    this.combatFocusX = this.arenaW * 0.5;
    this.trainingHealTimer = 0;
    this.trainingLastMove = "";
    this.trainingComboDmg = 0;
    const spawnPositions = this._computeSpawns(roster.length);

    // Detect duplicate character IDs to toggle altPalette automatically
    const usedCharCount = {};
    this.fighters = roster.map((entry, idx) => {
      const charDef = getCharacterById(entry.charId);
      usedCharCount[charDef.id] = (usedCharCount[charDef.id] || 0) + 1;
      const useAlt = usedCharCount[charDef.id] > 1;
      const spawnX = spawnPositions[idx] ?? 480;
      const facing = spawnX <= this.arenaW * 0.5 ? 1 : -1;

      return {
        slotIndex: entry.slotIndex ?? idx,
        charId: charDef.id,
        useAltPalette: useAlt,
        label: entry.label || (entry.isCpu ? `CPU ${idx + 1}` : `P${idx + 1}`),
        isCpu: !!entry.isCpu,
        isLocalPlayer: (entry.slotIndex ?? idx) === this.localSlot,
        team: this.matchMode === "2v2" ? (entry.team || (idx < 2 ? "red" : "blue")) : null,
        x: spawnX,
        y: FLOOR_Y,
        groundY: FLOOR_Y,
        vx: 0,
        vy: 0,
        facing,
        hp: charDef.maxHp,
        maxHp: charDef.maxHp,
        superGauge: 0,
        state: "Idle", // Idle | Attack | Guard | Dodge | Hitstun | KO
        moveType: null,
        activeCombo: null,
        comboTracker: new ComboChainTracker(),
        stateTimer: 0,
        stateDuration: 0.1,
        stateProgress: 0,
        hasHitTargets: new Set(),
        spawnedProjectile: false,
        dodgeDir: 1,
        invincibleTimer: 0,
        perfectDodgeAwarded: false,
        guardInput: false,
        guardStartTime: 0,
        telegraphTimer: 0,
        queuedCpuMove: null,
        aiCooldown: 0.7 + idx * 0.25,
        aiStrafeDir: 0,
        aiStrafeTimer: 0
      };
    });

    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.afterimages = [];
    this.netEventQueue = [];
    this.roundTimer = this.isTraining ? 999 : (this.matchMode === "1v1" ? 99 : 120);
    this.phase = this.isTraining ? "fight" : "intro";
    this.phaseTimer = this.isTraining ? 0 : 0.92;
    this.hitstop = 0;
    this.shakeTime = 0;
    this.superFlashTimer = 0;
    this.slowMoTimer = 0;
    this.localCombo = 0;
    this.localComboTimer = 0;
    this.stats = { maxCombo: 0, justGuards: 0, perfectDodges: 0 };
    this.guardHoldTouch = false;
    this.guardHoldKey = false;
    this.guardHoldMotion = false;
    this.guardHoldRemote = false;
    this.paused = false;
    this.running = true;
    this._notifyHud();
  }

  _computeSpawns(count) {
    if (count === 2) return [280, this.arenaW - 280];
    if (count === 3) return [220, this.arenaW * 0.5, this.arenaW - 220];
    // 4 players: Red(0,1) on left side, Blue(2,3) on right side for 2v2; evenly spread for FFA
    if (this.matchMode === "2v2") {
      return [190, 340, this.arenaW - 340, this.arenaW - 190];
    }
    return [180, 420, this.arenaW - 420, this.arenaW - 180];
  }

  getLocalFighter() {
    return this.fighters.find(f => f.slotIndex === this.localSlot) || this.fighters[0];
  }

  isLocalGuardingInput() {
    return this.guardHoldTouch || this.guardHoldKey || this.guardHoldMotion || this.guardHoldRemote;
  }

  isEnemy(a, b) {
    if (!a || !b || a === b) return false;
    if (this.matchMode === "2v2" && a.team && b.team) {
      return a.team !== b.team;
    }
    return true;
  }

  handleLocalAction(action) {
    if (this.netRole === "client" || this.netRole === "spectator") {
      return;
    }
    this.handleFighterAction(this.localSlot, action);
  }

  setFighterGuard(slotIndex, isGuarding) {
    const f = this.fighters.find(x => x.slotIndex === slotIndex);
    if (f) f.guardInput = !!isGuarding;
  }

  handleFighterAction(slotIndex, action) {
    if (!this.running || this.paused || this.phase !== "fight") return;
    const f = this.fighters.find(x => x.slotIndex === slotIndex);
    if (!f) return;
    if (f.state === "Hitstun" || f.state === "KO") {
      return;
    }
    // Smooth fighting-game cancel window for chained combos (prevents dropped inputs without overlapping animations!)
    const isNormalAttackTail =
      f.state === "Attack" && !f.activeCombo && f.moveType !== "super" &&
      f.stateProgress >= 0.72 && (action === "jab" || action === "kick" || action === "hadoken");
    const isDodgeTail =
      f.state === "Dodge" && f.stateProgress >= 0.62 &&
      (action === "jab" || action === "kick" || action === "hadoken");
    if ((f.state === "Attack" && !isNormalAttackTail) || (f.state === "Dodge" && !isDodgeTail)) {
      return;
    }

    const charDef = getCharacterById(f.charId);

    if (action === "super") {
      if (f.superGauge < 100) {
        if (f.isLocalPlayer) {
          this.addFloatingText(f.x, f.y - 165, "기 게이지 부족!", "#9aa4c2", 18);
        }
        return;
      }
      f.superGauge = this.isTraining && this.trainingAutoSuper ? 100 : 0;
      this._startAttack(f, "super");
      this.superFlashTimer = 0.36;
      this.combatFocusTimer = 0.95;
      this.combatFocusX = f.x + f.facing * 90;
      this._emitSfx(charDef.moves.super.sfx || "super");
      this._emitText(f.x, f.y - 178, `${charDef.moves.super.name}!!`, "#ffd32a", 30);
      return;
    }

    if (action === "jump") {
      if (f.y < FLOOR_Y - 2) return; // Already airborne
      f.comboTracker?.push(f.charId, "jump", performance.now());
      this._startJump(f);
      return;
    }

    if (action === "jab" || action === "kick" || action === "hadoken") {
      const combo = !f.isCpu ? f.comboTracker?.push(f.charId, action, performance.now()) : null;
      if (combo) {
        this._startComboFinisher(f, combo);
      } else {
        this._startAttack(f, action);
      }
      return;
    }

    if (action === "dodgeLeft" || action === "dodgeRight") {
      f.comboTracker?.push(f.charId, action, performance.now());
      this._startDodge(f, action === "dodgeLeft" ? -1 : 1);
    }
  }

  _startJump(f) {
    const charDef = getCharacterById(f.charId);
    f.vy = charDef.jumpVel || -660;
    f.y = FLOOR_Y - 1;
    f.state = "Idle";
    f.moveType = null;
    this._emitSfx("jump");
    this._emitSparks(f.x, FLOOR_Y - 4, "#dfe6e9", 8);
  }

  _startAttack(f, moveType) {
    const charDef = getCharacterById(f.charId);
    const m = charDef.moves[moveType];
    f.state = "Attack";
    f.moveType = moveType;
    f.activeCombo = null;
    f.stateDuration = m.dur;
    f.stateTimer = m.dur;
    f.stateProgress = 0;
    f.hasHitTargets = new Set();
    f.spawnedProjectile = false;
    f.invincibleTimer = m.invincible ? m.dur : 0;

    if (m.lunge) {
      f.vx = f.facing * m.lunge;
    }
    if (moveType !== "super") {
      this._emitSfx(m.sfx || "whoosh");
    }
  }

  _startComboFinisher(f, combo) {
    f.state = "Attack";
    f.moveType = combo.baseMove || "super";
    f.activeCombo = combo;
    f.stateDuration = combo.dur || 0.44;
    f.stateTimer = f.stateDuration;
    f.stateProgress = 0;
    f.hasHitTargets = new Set();
    f.spawnedProjectile = false;
    f.invincibleTimer = 0.22;

    if (combo.lunge) {
      f.vx = f.facing * combo.lunge;
    }
    this.superFlashTimer = 0.20;
    this.combatFocusTimer = 0.85;
    this.combatFocusX = f.x + f.facing * 95;
    this.triggerShake(9, 0.18);
    this._emitSfx(combo.sfx || "super");
    this._emitSparks(f.x + f.facing * 40, f.y - 95, combo.color || "#ffd32a", 20);
    this._emitText(f.x, f.y - 188, `✨ ${combo.emoji} ${combo.name}!!`, combo.color || "#ffd32a", 28);
  }

  _startDodge(f, dir) {
    const charDef = getCharacterById(f.charId);
    f.state = "Dodge";
    f.moveType = null;
    f.dodgeDir = dir;
    f.stateDuration = charDef.dodgeDur || 0.34;
    f.stateTimer = f.stateDuration;
    f.stateProgress = 0;
    f.invincibleTimer = Math.min(0.28, f.stateDuration * 0.78);
    f.perfectDodgeAwarded = false;
    f.vx = dir * (charDef.dodgeSpeed || 560);
    this._emitSfx(charDef.dodgeStyle === "blink" ? "blink" : "dodge");
    if (charDef.dodgeStyle === "blink") {
      this._emitSparks(f.x, f.y - 80, "#a29bfe", 14);
    }
  }

  _emitSfx(name) {
    this.sound?.play(name);
    if (this.netRole === "host") {
      this.netEventQueue.push({ k: "sfx", v: name });
    }
  }

  _emitSparks(x, y, color, count = 12) {
    this.spawnSparks(x, y, color, count);
    if (this.netRole === "host") {
      this.netEventQueue.push({ k: "spk", x: Math.round(x), y: Math.round(y), c: color, n: count });
    }
  }

  _emitText(x, y, text, color = "#fff", size = 24) {
    this.addFloatingText(x, y, text, color, size);
    if (this.netRole === "host") {
      this.netEventQueue.push({ k: "txt", x: Math.round(x), y: Math.round(y), t: text, c: color, s: size });
    }
  }

  /**
   * Full-Body (2.0m) Exclusive Visual Impact Callout (fair in multiplayer: visual thrill only!)
   */
  triggerFullBodyCallout(fullStyle) {
    if (!fullStyle || this.phase !== "fight") return;
    const f = this.getLocalFighter();
    if (!f || f.state === "KO") return;
    const map = {
      legKick:    { text: "⚡ FULL BODY KICK!", color: "#ffa502", sparks: "#ffa502", size: 26 },
      squatGuard: { text: "🛡 SQUAT GUARD!",    color: "#70a1ff", sparks: "#70a1ff", size: 24 },
      fullJump:   { text: "⬆ FULL JUMP!",       color: "#18dcff", sparks: "#18dcff", size: 24 },
      tPose:      { text: "🌀 T-POSE BURST!",   color: "#00d2d3", sparks: "#00d2d3", size: 25 },
      starSuper:  { text: "★ STAR SUPER!",      color: "#ffd32a", sparks: "#ffd32a", size: 30 }
    };
    const spec = map[fullStyle];
    if (!spec) return;
    this.addFloatingText(f.x, f.y - 185, spec.text, spec.color, spec.size);
    this.spawnSparks(f.x, f.y - 95, spec.sparks, 12);
  }

  addFloatingText(x, y, text, color = "#fff", size = 24) {
    this.floatingTexts.push({ x, y, text, color, size, life: 0.95, maxLife: 0.95, vy: -52 });
  }

  spawnSparks(x, y, color, count = 12) {
    const allowed = Math.max(0, Math.min(count, 48 - this.particles.length));
    for (let i = 0; i < allowed; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 280;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        color,
        size: 3 + Math.random() * 5,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.5
      });
    }
  }

  triggerShake(intensity, duration = 0.18) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  /* ==================== NETWORK SERIALIZATION (Host <-> Client) ==================== */
  exportNetState() {
    return {
      phase: this.phase,
      phaseTimer: Number(this.phaseTimer.toFixed(2)),
      roundTimer: Number(this.roundTimer.toFixed(1)),
      superFlash: Number(this.superFlashTimer.toFixed(2)),
      fighters: this.fighters.map(f => ({
        s: f.slotIndex,
        x: Math.round(f.x),
        y: Math.round(f.y),
        fc: f.facing,
        hp: Math.round(f.hp),
        sg: Math.round(f.superGauge),
        st: f.state,
        mv: f.moveType,
        pr: Number((f.stateProgress || 0).toFixed(2)),
        dd: f.dodgeDir,
        tg: Number((f.telegraphTimer || 0).toFixed(2))
      })),
      projs: this.projectiles.map(p => ({
        x: Math.round(p.x),
        y: Math.round(p.y),
        vx: Math.round(p.vx),
        r: p.radius,
        k: p.kind,
        c: p.color
      })),
      ev: this.netEventQueue.splice(0)
    };
  }

  applyNetState(snap) {
    if (!snap) return;
    this.phase = snap.phase;
    this.phaseTimer = snap.phaseTimer;
    this.roundTimer = snap.roundTimer;
    this.superFlashTimer = snap.superFlash || 0;

    for (const sf of snap.fighters) {
      const f = this.fighters.find(x => x.slotIndex === sf.s);
      if (!f) continue;
      // Smooth interpolation on X & Y for silky 60fps client visuals
      f.x = f.x + (sf.x - f.x) * 0.55;
      f.y = f.y + (sf.y - f.y) * 0.68;
      f.facing = sf.fc;
      f.hp = sf.hp;
      f.superGauge = sf.sg;
      f.state = sf.st;
      f.moveType = sf.mv;
      f.stateProgress = sf.pr;
      f.dodgeDir = sf.dd;
      f.telegraphTimer = sf.tg;
    }

    this.projectiles = (snap.projs || []).map(p => ({
      x: p.x, y: p.y, vx: p.vx, radius: p.r, kind: p.k, color: p.c
    }));

    for (const ev of (snap.ev || [])) {
      if (ev.k === "sfx") this.sound?.play(ev.v);
      else if (ev.k === "spk") this.spawnSparks(ev.x, ev.y, ev.c, ev.n);
      else if (ev.k === "txt") this.addFloatingText(ev.x, ev.y, ev.t, ev.c, ev.s);
      else if (ev.k === "shake") this.triggerShake(ev.i, ev.d);
      else if (ev.k === "over") {
        this.running = false;
        this.phase = "over";
        this.onGameOver?.(ev.res);
      }
    }

    this._notifyHud();
  }

  /* ==================== MAIN SIMULATION UPDATE ==================== */
  update(rawDt, timeSec) {
    if (!this.running || this.paused) return;

    // Client & Spectator interpolate snapshots & update camera + visual effects smoothly at 60fps
    if (this.netRole === "client" || this.netRole === "spectator") {
      this._updateDynamicCamera(rawDt);
      this._updateVisualEffects(rawDt);
      return;
    }

    const scaledDt = rawDt * (this.gameSpeed || 1.25);

    if (this.hitstop > 0) {
      this.hitstop -= rawDt;
      this._updateDynamicCamera(rawDt);
      this._updateVisualEffects(rawDt);
      return;
    }
    let dt = scaledDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      dt = scaledDt * 0.34;
    }

    if (this.phase === "intro") {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = "fight";
        this._emitSfx("fight");
        this._emitText(this.arenaW / 2, ARENA_H * 0.4, "FIGHT!", "#ffd32a", 62);
      }
      this._updateVisualEffects(dt);
      return;
    }

    if (this.phase === "ko") {
      this.phaseTimer -= rawDt;
      for (const f of this.fighters) {
        this._updateFighterPhysics(f, dt, timeSec);
      }
      this._updateVisualEffects(dt);
      if (this.phaseTimer <= 0) {
        this.phase = "over";
        this.running = false;
        this._finishMatch();
      }
      return;
    }

    if (this.phase !== "fight") return;

    // Sync local player's guard input
    const localF = this.getLocalFighter();
    if (localF && !localF.isCpu) {
      localF.guardInput = this.isLocalGuardingInput();
    }

    // Round timer (infinite in Training Mode!)
    if (!this.isTraining) {
      this.roundTimer = Math.max(0, this.roundTimer - rawDt);
      if (this.roundTimer <= 0) {
        this._enterKO(true);
        return;
      }
    } else {
      // Training Mode auto-refill super & auto-heal dummy/player after brief pause
      const p0 = this.fighters[0];
      const p1 = this.fighters[1];
      if (p0 && this.trainingAutoSuper && p0.superGauge < 100) {
        p0.superGauge = Math.min(100, p0.superGauge + dt * 55);
      }
      if (this.trainingHealTimer > 0) {
        this.trainingHealTimer -= rawDt;
        if (this.trainingHealTimer <= 0) {
          if (p0) p0.hp = p0.maxHp;
          if (p1) { p1.hp = p1.maxHp; p1.state = "Idle"; }
          this.trainingComboDmg = 0;
        }
      }
    }

    if (this.localComboTimer > 0) {
      this.localComboTimer -= rawDt;
      if (this.localComboTimer <= 0) {
        this.localCombo = 0;
        this.trainingComboDmg = 0;
      }
    }

    // Per-fighter auto-face nearest alive enemy, Guard state, AI, and physics
    for (const f of this.fighters) {
      if (f.state === "KO") continue;

      const nearestEnemy = this._findNearestEnemy(f);
      if (nearestEnemy && (f.state === "Idle" || f.state === "Guard")) {
        f.facing = nearestEnemy.x >= f.x ? 1 : -1;
      }

      if (!f.isCpu) {
        if (f.guardInput && f.state === "Idle") {
          f.state = "Guard";
          f.guardStartTime = timeSec;
        } else if (!f.guardInput && f.state === "Guard") {
          f.state = "Idle";
        }
      } else {
        this._updateCpuAI(f, nearestEnemy, dt, timeSec);
      }

      this._updateFighterPhysics(f, dt, timeSec);
    }

    // Keep alive fighters from completely overlapping each other
    const minSep = 68;
    for (let i = 0; i < this.fighters.length; i++) {
      for (let j = i + 1; j < this.fighters.length; j++) {
        const a = this.fighters[i];
        const b = this.fighters[j];
        if (a.state === "KO" || b.state === "KO") continue;
        if (a.state === "Dodge" || b.state === "Dodge") continue;
        const dist = b.x - a.x;
        if (Math.abs(dist) < minSep) {
          const push = (minSep - Math.abs(dist)) * 0.5;
          const sign = dist >= 0 ? 1 : -1;
          a.x = Math.max(70, Math.min(this.arenaW - 70, a.x - sign * push));
          b.x = Math.max(70, Math.min(this.arenaW - 70, b.x + sign * push));
        }
      }
    }

    // Resolve melee attacks across all enemies
    for (const attacker of this.fighters) {
      if (attacker.state !== "Attack") continue;
      for (const defender of this.fighters) {
        if (defender.state === "KO" || !this.isEnemy(attacker, defender)) continue;
        this._resolveAttackHitbox(attacker, defender, timeSec);
      }
    }

    this._updateProjectiles(dt, timeSec);
    this._updateDynamicCamera(rawDt);
    this._updateVisualEffects(dt);
    if (!this.isTraining) {
      this._checkWinCondition();
    }
    this._notifyHud();
  }

  _updateDynamicCamera(dt) {
    if (!this.dynamicCamEnabled) {
      this.camZoom += (1.0 - this.camZoom) * Math.min(1, dt * 8);
      this.camX += (this.arenaW * 0.5 - this.camX) * Math.min(1, dt * 8);
      this.camY += (ARENA_H * 0.5 - this.camY) * Math.min(1, dt * 8);
      return;
    }

    if (this.combatFocusTimer > 0) this.combatFocusTimer -= dt;

    const alive = this.fighters.filter(f => f.state !== "KO");
    if (alive.length < 2) {
      this.camZoom += (1.05 - this.camZoom) * Math.min(1, dt * 5);
      return;
    }

    let minX = Infinity, maxX = -Infinity;
    let activeCombat = this.combatFocusTimer > 0;
    let focusX = this.combatFocusX;
    let superActive = false;

    for (const f of alive) {
      if (f.x < minX) minX = f.x;
      if (f.x > maxX) maxX = f.x;
      if (f.state === "Attack" || f.state === "Hitstun") {
        activeCombat = true;
        if (f.moveType === "super") {
          superActive = true;
          focusX = f.x + f.facing * 80;
        }
      }
    }

    const span = maxX - minX;
    const midX = (minX + maxX) * 0.5;

    // Standoff (far apart, no active melee) -> Wide full arena (1.0x)
    // Close combat / Attack / Hit -> Smooth cinematic close-up (1.18x ~ 1.35x)!
    let targetZoom = 1.0;
    let targetX = this.arenaW * 0.5;
    let targetY = ARENA_H * 0.5;

    if (superActive) {
      targetZoom = 1.34;
      targetX = focusX;
      targetY = FLOOR_Y - 130;
    } else if (span < 340 && activeCombat) {
      targetZoom = Math.min(1.30, 1.15 + (340 - span) / 1400);
      targetX = midX;
      targetY = FLOOR_Y - 120;
    } else if (span < 250) {
      targetZoom = 1.16;
      targetX = midX;
      targetY = FLOOR_Y - 135;
    }

    // Clamp camera target cleanly so we NEVER reveal empty space outside the arena!
    const halfViewW = (this.arenaW * 0.5) / targetZoom;
    const halfViewH = (ARENA_H * 0.5) / targetZoom;
    targetX = Math.max(halfViewW, Math.min(this.arenaW - halfViewW, targetX));
    targetY = Math.max(halfViewH, Math.min(ARENA_H - halfViewH, targetY));

    const speed = Math.min(1, dt * (superActive ? 9 : 6.2));
    this.camZoom += (targetZoom - this.camZoom) * speed;
    this.camX += (targetX - this.camX) * speed;
    this.camY += (targetY - this.camY) * speed;
  }

  _findNearestEnemy(f) {
    let best = null;
    let bestDist = Infinity;
    for (const other of this.fighters) {
      if (other.state === "KO" || !this.isEnemy(f, other)) continue;
      const d = Math.abs(other.x - f.x);
      if (d < bestDist) {
        bestDist = d;
        best = other;
      }
    }
    return best;
  }

  _updateFighterPhysics(f, dt, timeSec) {
    if (f.invincibleTimer > 0) f.invincibleTimer -= dt;
    const charDef = getCharacterById(f.charId);

    f.x += f.vx * dt;
    const friction = f.state === "Dodge" ? 0.88 : (f.y < FLOOR_Y - 2 ? 0.94 : 0.80);
    f.vx *= Math.pow(friction, dt * 60);
    if (Math.abs(f.vx) < 4) f.vx = 0;

    // Vertical Jump & Gravity Physics
    if (f.y < FLOOR_Y || f.vy < 0) {
      f.vy += (charDef.gravity || 1750) * dt;
      f.y += f.vy * dt;
      if (f.y >= FLOOR_Y) {
        f.y = FLOOR_Y;
        f.vy = 0;
      }
    }

    f.x = Math.max(72, Math.min(this.arenaW - 72, f.x));

    if (f.state === "Dodge" && this.afterimages.length < 18 && Math.random() < 0.45) {
      const charDef = getCharacterById(f.charId);
      this.afterimages.push({
        x: f.x, y: f.y,
        color: f.perfectDodgeAwarded ? "#ffd32a" : charDef.palette.energy,
        life: 0.20, maxLife: 0.20
      });
    }

    if (f.state === "Attack" || f.state === "Dodge" || f.state === "Hitstun") {
      f.stateTimer -= dt;
      f.stateProgress = Math.min(1, Math.max(0, 1 - f.stateTimer / f.stateDuration));

      // Spawn character projectile (including multi-shot combo finishers!) on active frame
      if (f.state === "Attack" && !f.spawnedProjectile) {
        const charDef = getCharacterById(f.charId);
        const m = f.activeCombo || charDef.moves[f.moveType];
        if (m?.projectile) {
          const elapsed = f.stateDuration - f.stateTimer;
          if (elapsed >= m.hitAt) {
            f.spawnedProjectile = true;
            const count = Math.max(1, m.projectile.count || 1);
            const perDmg = count > 1 ? Math.max(6, Math.round(m.dmg / count) + 2) : m.dmg;
            for (let k = 0; k < count; k++) {
              const px = f.x + f.facing * (64 - k * 36);
              const pyOffset = count === 1 ? 0 : (k === 0 ? -10 : k === 1 ? 14 : -26);
              this.projectiles.push({
                owner: f,
                x: px,
                startX: px,
                y: f.y - 86 + pyOffset,
                vx: f.facing * (m.projectile.speed + k * 40),
                radius: m.projectile.radius,
                kind: m.projectile.kind,
                color: m.projectile.color,
                maxDist: m.projectile.maxDist || 0,
                returnable: !!m.projectile.returnable,
                returned: false,
                dmg: perDmg,
                knock: m.knock,
                dodgedSet: new Set()
              });
            }
          }
        }
      }

      if (f.stateTimer <= 0) {
        f.state = "Idle";
        f.moveType = null;
        f.activeCombo = null;
        f.stateProgress = 0;
      }
    }
  }

  _updateCpuAI(cpu, target, dt, timeSec) {
    if (!target) return;

    // Training Mode Dummy Behavior Overrides!
    if (this.isTraining) {
      if (cpu.state === "Hitstun" || cpu.state === "Attack") return;
      if (this.trainingDummyMode === "stand") {
        cpu.state = "Idle";
        cpu.telegraphTimer = 0;
        return;
      }
      if (this.trainingDummyMode === "guard") {
        cpu.state = "Guard";
        cpu.telegraphTimer = 0;
        return;
      }
      // trainingDummyMode === "attack": steady rhythmic telegraphed attacks to practice Just Guard / Perfect Dodge!
      if (cpu.telegraphTimer > 0) {
        cpu.telegraphTimer -= dt;
        if (cpu.telegraphTimer <= 0 && cpu.queuedCpuMove) {
          const mv = cpu.queuedCpuMove;
          cpu.queuedCpuMove = null;
          this._startAttack(cpu, mv);
          cpu.aiCooldown = 1.15;
        }
        return;
      }
      const dx = target.x - cpu.x;
      const dist = Math.abs(dx);
      if (dist > 165) cpu.x += (dx >= 0 ? 1 : -1) * 185 * dt;
      cpu.aiCooldown -= dt;
      if (cpu.aiCooldown <= 0) {
        cpu.queuedCpuMove = dist > 200 ? "hadoken" : (Math.random() < 0.5 ? "jab" : "kick");
        cpu.telegraphTimer = 0.42;
        this._emitSfx("telegraph");
      }
      return;
    }

    if (cpu.state === "Hitstun" || cpu.state === "Attack" || cpu.state === "Dodge" || cpu.state === "KO") {
      cpu.telegraphTimer = 0;
      cpu.queuedCpuMove = null;
      return;
    }

    if (cpu.telegraphTimer > 0) {
      cpu.telegraphTimer -= dt;
      if (cpu.telegraphTimer <= 0 && cpu.queuedCpuMove) {
        const mv = cpu.queuedCpuMove;
        cpu.queuedCpuMove = null;
        this._startAttack(cpu, mv);
        cpu.aiCooldown = 0.55 + Math.random() * 0.45;
      }
      return;
    }

    if (cpu.state === "Guard") {
      cpu.stateTimer -= dt;
      if (cpu.stateTimer <= 0) cpu.state = "Idle";
      return;
    }

    const dx = target.x - cpu.x;
    const dist = Math.abs(dx);
    const dirToTarget = dx >= 0 ? 1 : -1;
    const charDef = getCharacterById(cpu.charId);

    // Reactive guard or jump over incoming projectile
    if (cpu.y >= FLOOR_Y - 2) {
      const incomingProj = this.projectiles.find(
        p => this.isEnemy(p.owner, cpu) && Math.abs(p.x - cpu.x) < 165 && ((p.vx > 0 && p.x < cpu.x) || (p.vx < 0 && p.x > cpu.x))
      );
      if (incomingProj && Math.random() < 0.08) {
        this._startJump(cpu);
        return;
      }
    }
    if (target.state === "Attack" && dist < 185 && Math.random() < 0.04) {
      cpu.state = "Guard";
      cpu.stateTimer = 0.44;
      return;
    }

    // Strafe & Spacing
    cpu.aiStrafeTimer -= dt;
    if (cpu.aiStrafeTimer <= 0) {
      cpu.aiStrafeTimer = 0.45 + Math.random() * 0.55;
      const prefDist = charDef.aiStyle === "ranged" ? 260 : 145;
      if (dist > prefDist + 70) cpu.aiStrafeDir = dirToTarget;
      else if (dist < prefDist - 55) cpu.aiStrafeDir = -dirToTarget;
      else cpu.aiStrafeDir = Math.random() < 0.65 ? dirToTarget : (Math.random() < 0.5 ? -dirToTarget : 0);
    }
    cpu.x += cpu.aiStrafeDir * (charDef.moveSpeed || 145) * dt;

    // Decide attack with 0.45s red Telegraph
    cpu.aiCooldown -= dt;
    if (cpu.aiCooldown <= 0) {
      let chosen = null;
      if (cpu.superGauge >= 100 && dist < charDef.moves.super.range && Math.random() < 0.45) {
        cpu.superGauge = 0;
        chosen = "super";
      } else if (dist <= charDef.moves.jab.range + 20) {
        chosen = Math.random() < 0.55 ? "jab" : "kick";
      } else if (dist <= charDef.moves.kick.range + 30 && Math.random() < 0.55) {
        chosen = "kick";
      } else if (dist > 195) {
        if (Math.random() < 0.65) chosen = "hadoken";
        else {
          cpu.aiCooldown = 0.4;
          cpu.aiStrafeDir = dirToTarget;
        }
      }

      if (chosen) {
        cpu.queuedCpuMove = chosen;
        cpu.telegraphTimer = 0.36;
        this._emitSfx("telegraph");
      }
    }
  }

  _resolveAttackHitbox(attacker, defender, timeSec) {
    if (attacker.hasHitTargets.has(defender.slotIndex)) return;
    const charDef = getCharacterById(attacker.charId);
    const m = attacker.activeCombo || charDef.moves[attacker.moveType];
    if (!m) return;
    // Pure projectile moves without melee range skip melee hitbox
    if (m.projectile && m.range <= 0) return;

    const elapsed = attacker.stateDuration - attacker.stateTimer;
    if (elapsed < m.hitAt || elapsed > m.hitEnd) return;

    const dx = (defender.x - attacker.x) * attacker.facing;

    // Wizard Thunder Strike checks around strikeOffset ahead
    if (m.strikeOffset) {
      if (Math.abs(dx - m.strikeOffset) > 90) return;
    } else {
      if (dx < -22 || dx > m.range) return;
    }

    if (defender.state === "Dodge" && defender.invincibleTimer > 0) {
      if (!defender.perfectDodgeAwarded) {
        defender.perfectDodgeAwarded = true;
        this._awardPerfectDodge(defender);
      }
      return;
    }

    if (defender.invincibleTimer > 0) return;

    attacker.hasHitTargets.add(defender.slotIndex);
    this._applyHit(attacker, defender, m.dmg, m.knock, m.heavy, m.superGain, timeSec);
  }

  _updateProjectiles(dt, timeSec) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p) continue;
      p.x += p.vx * dt;

      // Boomerang return arc (Kangaroo!)
      if (p.returnable && !p.returned && Math.abs(p.x - p.startX) > 340) {
        p.returned = true;
        p.vx = -p.vx * 0.85;
      } else if (p.returnable && p.returned && Math.abs(p.x - p.owner.x) < 40) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.maxDist > 0 && Math.abs(p.x - p.startX) > p.maxDist) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.x < -50 || p.x > this.arenaW + 50) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Projectile clash
      let clashed = false;
      for (let j = i - 1; j >= 0; j--) {
        const q = this.projectiles[j];
        if (this.isEnemy(p.owner, q.owner) && Math.abs(p.x - q.x) < 42) {
          this._emitSparks((p.x + q.x) / 2, p.y, "#00d2d3", 18);
          this._emitSfx("guard");
          this.projectiles.splice(i, 1);
          this.projectiles.splice(j, 1);
          i--;
          clashed = true;
          break;
        }
      }
      if (clashed) continue;

      // Check collision against any alive enemy (vertical height respected -> Jump over projectiles!)
      let consumed = false;
      for (const target of this.fighters) {
        if (target.state === "KO" || !this.isEnemy(p.owner, target)) continue;
        if (Math.abs(p.x - target.x) < 46) {
          // If target jumped high enough over projectile -> JUMP EVADE bonus!
          if (target.y < p.y - 22) {
            if (!p.dodgedSet.has(target.slotIndex)) {
              p.dodgedSet.add(target.slotIndex);
              target.superGauge = Math.min(100, target.superGauge + 10);
              this._emitSfx("dodge");
              this._emitText(target.x, target.y - 160, "JUMP EVADE!", "#18dcff", 22);
            }
            continue;
          }
          if (target.state === "Dodge" && target.invincibleTimer > 0) {
            if (!p.dodgedSet.has(target.slotIndex)) {
              p.dodgedSet.add(target.slotIndex);
              target.perfectDodgeAwarded = true;
              this._awardPerfectDodge(target);
            }
            continue;
          }
          if (target.invincibleTimer > 0) continue;

          this._applyHit(p.owner, target, p.dmg, p.knock || 48, false, 10, timeSec);
          this.projectiles.splice(i, 1);
          consumed = true;
          break;
        }
      }
      if (consumed) continue;
    }
  }

  _awardPerfectDodge(f) {
    f.superGauge = Math.min(100, f.superGauge + 26);
    if (f.isLocalPlayer) this.stats.perfectDodges++;
    this.slowMoTimer = 0.22;
    this._emitSfx("perfectDodge");
    this._emitSparks(f.x, f.y - 80, "#ffd32a", 16);
    this._emitText(f.x, f.y - 165, "PERFECT DODGE!", "#ffd32a", 28);
  }

  _applyHit(attacker, defender, rawDmg, knockback, isHeavy, superGain, timeSec) {
    const hitX = (attacker.x + defender.x) * 0.5;
    const hitY = defender.y - 92;

    if (defender.state === "Guard") {
      const isJustGuard = !defender.isCpu && (timeSec - defender.guardStartTime <= 0.28);
      if (isJustGuard) {
        defender.superGauge = Math.min(100, defender.superGauge + 24);
        if (defender.isLocalPlayer) this.stats.justGuards++;
        defender.vx = -defender.facing * 120;
        this.hitstop = 0.075;
        this._emitSfx("justGuard");
        this._emitSparks(hitX, hitY, "#00f5ff", 20);
        this._emitText(defender.x, defender.y - 165, "JUST GUARD!", "#00f5ff", 28);
        return;
      }

      const reduced = Math.max(1, Math.round(rawDmg * 0.2));
      defender.hp = Math.max(0, defender.hp - reduced);
      defender.vx = -defender.facing * (knockback * 2.1);
      defender.superGauge = Math.min(100, defender.superGauge + 6);
      attacker.superGauge = Math.min(100, attacker.superGauge + Math.round(superGain * 0.4));

      this.hitstop = 0.04;
      this.triggerShake(4, 0.1);
      if (this.netRole === "host") this.netEventQueue.push({ k: "shake", i: 4, d: 0.1 });
      this._emitSfx("guard");
      this._emitSparks(hitX, hitY, "#70a1ff", 10);
      this._emitText(defender.x, defender.y - 145, `GUARD -${reduced}`, "#70a1ff", 18);

      if (defender.hp <= 0) this._knockoutFighter(defender);
      return;
    }

    // Clean Hit (with gentle combo damage scaling so matches stay exciting & tactical!)
    const isCounter = defender.telegraphTimer > 0;
    const comboScale = (attacker.isLocalPlayer && this.localCombo >= 5) ? 0.72
      : (attacker.isLocalPlayer && this.localCombo >= 3) ? 0.85 : 1.0;
    const finalDmg = Math.max(1, Math.round(rawDmg * (isCounter ? 1.2 : 1.0) * comboScale));
    defender.hp = this.isTraining ? Math.max(1, defender.hp - finalDmg) : Math.max(0, defender.hp - finalDmg);
    defender.state = "Hitstun";
    defender.moveType = null;
    defender.activeCombo = null;
    defender.telegraphTimer = 0;
    defender.queuedCpuMove = null;
    defender.stateDuration = isHeavy ? 0.24 : 0.16;
    defender.stateTimer = defender.stateDuration;
    defender.vx = attacker.facing * (knockback * 3.6);

    // Trigger dynamic close-up camera focus on hit!
    this.combatFocusTimer = isHeavy ? 0.72 : 0.48;
    this.combatFocusX = hitX;

    attacker.superGauge = Math.min(100, attacker.superGauge + superGain);
    defender.superGauge = Math.min(100, defender.superGauge + 8);

    if (this.isTraining) {
      this.trainingHealTimer = 2.0;
      if (attacker.isLocalPlayer) {
        const cDef = getCharacterById(attacker.charId);
        const mvName = attacker.activeCombo
          ? `✨${attacker.activeCombo.name}`
          : (attacker.moveType ? (cDef.moves[attacker.moveType]?.name || "") : "투사체");
        this.trainingLastMove = `${mvName} (-${finalDmg})`;
        this.trainingComboDmg += finalDmg;
      }
    }

    if (attacker.isLocalPlayer) {
      this.localCombo++;
      this.localComboTimer = 1.45;
      if (this.localCombo > this.stats.maxCombo) this.stats.maxCombo = this.localCombo;
    } else if (defender.isLocalPlayer) {
      this.localCombo = 0;
    }

    this.hitstop = isHeavy ? 0.045 : 0.025;
    const shakeI = isHeavy ? 14 : 7;
    const shakeD = isHeavy ? 0.24 : 0.12;
    this.triggerShake(shakeI, shakeD);
    if (this.netRole === "host") this.netEventQueue.push({ k: "shake", i: shakeI, d: shakeD });

    this._emitSfx(isHeavy ? "hitHeavy" : "hitLight");
    this._emitSparks(hitX, hitY, isHeavy ? "#ffa502" : "#ff4757", isHeavy ? 22 : 12);

    if (isCounter) {
      this._emitText(hitX, hitY - 40, "COUNTER!", "#ffd32a", 26);
    }
    this._emitText(defender.x, defender.y - 138, `-${finalDmg}`, "#ff4757", isHeavy ? 26 : 20);

    if (defender.hp <= 0) {
      this._knockoutFighter(defender);
    }
  }

  _knockoutFighter(f) {
    f.hp = 0;
    f.state = "KO";
    f.vx = -f.facing * 260;
    this._emitSfx("ko");
    this._emitText(f.x, f.y - 150, "K.O.!", "#ff4757", 36);
  }

  _checkWinCondition() {
    if (this.phase !== "fight") return;

    const alive = this.fighters.filter(f => f.state !== "KO" && f.hp > 0);
    if (this.matchMode === "2v2") {
      const redAlive = alive.some(f => f.team === "red");
      const blueAlive = alive.some(f => f.team === "blue");
      if (!redAlive || !blueAlive) {
        this._enterKO(false);
      }
    } else {
      if (alive.length <= 1) {
        this._enterKO(false);
      }
    }
  }

  _enterKO(isTimeOver) {
    if (this.phase === "ko" || this.phase === "over") return;
    this.phase = "ko";
    this.phaseTimer = 1.75;
    this.slowMoTimer = 0.85;
    this.triggerShake(18, 0.35);
    this._emitSfx("ko");
    this._emitText(this.arenaW / 2, ARENA_H * 0.38, isTimeOver ? "TIME OVER!" : "K.O.!", "#ff4757", 72);
    this._notifyHud();
  }

  _finishMatch() {
    const localF = this.getLocalFighter();
    let headline = "MATCH OVER";
    let desc = "";
    let localWon = false;

    if (this.matchMode === "2v2") {
      const redHp = this.fighters.filter(f => f.team === "red").reduce((s, f) => s + f.hp, 0);
      const blueHp = this.fighters.filter(f => f.team === "blue").reduce((s, f) => s + f.hp, 0);
      const winTeam = redHp >= blueHp ? "red" : "blue";
      localWon = localF?.team === winTeam;
      headline = winTeam === "red" ? "🔴 RED TEAM WINS!" : "🔵 BLUE TEAM WINS!";
      desc = `RED 합계 HP ${Math.round(redHp)} vs BLUE 합계 HP ${Math.round(blueHp)}`;
    } else {
      const sorted = [...this.fighters].sort((a, b) => b.hp - a.hp);
      const winner = sorted[0];
      localWon = winner.slotIndex === this.localSlot;
      headline = localWon ? "🏆 YOU WIN!" : `💀 ${winner.label} WINS`;
      desc = localWon
        ? `남은 체력 ${Math.round(winner.hp)} HP로 최후의 승자가 되었습니다!`
        : `${winner.label} (${getCharacterById(winner.charId).name}) 승리!`;
    }

    const res = {
      localWon,
      headline,
      desc,
      stats: { ...this.stats }
    };
    if (this.netRole === "host") {
      this.netEventQueue.push({ k: "over", res });
    }
    this.onGameOver?.(res);
  }

  _updateVisualEffects(dt) {
    if (this.shakeTime > 0) this.shakeTime -= dt;
    if (this.superFlashTimer > 0) this.superFlashTimer -= dt;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 420 * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
  }

  _notifyHud() {
    this.onHudUpdate?.({
      matchMode: this.matchMode,
      isTraining: this.isTraining,
      roundTimer: this.roundTimer,
      fighters: this.fighters,
      localFighter: this.getLocalFighter(),
      trainingInfo: this.isTraining ? {
        lastMove: this.trainingLastMove,
        comboDmg: this.trainingComboDmg,
        comboHits: this.localCombo
      } : null
    });
  }

  /* ==================== 60FPS CANVAS RENDER ==================== */
  render(timeSec) {
    if (!this.canvas || !this.ctx) return;
    if (this._cw === 0 || this._ch === 0) {
      this._syncCanvasSize?.();
      if (this._cw === 0 || this._ch === 0) return;
    }
    const cw = this._cw;
    const ch = this._ch;

    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = "#0b0e1b";
    ctx.fillRect(0, 0, cw, ch);

    const scale = Math.min(cw / this.arenaW, ch / ARENA_H);
    const ox = (cw - this.arenaW * scale) * 0.5;
    const oy = (ch - ARENA_H * scale) * 0.5;

    let sx = 0, sy = 0;
    if (this.shakeTime > 0) {
      sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
    }

    ctx.translate(ox + sx * scale, oy + sy * scale);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.rect(0, 0, this.arenaW, ARENA_H);
    ctx.clip();

    // Apply Dynamic Close-Up Camera Transform inside stage clip!
    ctx.save();
    ctx.translate(this.arenaW * 0.5, ARENA_H * 0.5);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    drawStage(ctx, this.stageId, this.arenaW, ARENA_H, FLOOR_Y, timeSec);

    if (this.superFlashTimer > 0) {
      ctx.fillStyle = `rgba(5, 8, 22, ${Math.min(0.75, this.superFlashTimer * 1.8)})`;
      ctx.fillRect(0, 0, this.arenaW, ARENA_H);
    }

    // Dodge Afterimages
    for (const a of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = (a.life / a.maxLife) * 0.45;
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.ellipse(a.x, a.y - 72, 26, 62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw Fighters (KO'd behind alive, local player on top)
    const drawOrder = [...this.fighters].sort((a, b) => {
      if (a.state === "KO" && b.state !== "KO") return -1;
      if (b.state === "KO" && a.state !== "KO") return 1;
      if (a.isLocalPlayer) return 1;
      if (b.isLocalPlayer) return -1;
      return 0;
    });
    for (const f of drawOrder) {
      drawFighterCharacter(ctx, f, timeSec);
    }

    // Projectiles
    for (const p of this.projectiles) {
      drawProjectile(ctx, p, timeSec);
    }

    // Hit Sparks
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating Texts (inside world camera space)
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = `italic 900 ${ft.size}px sans-serif`;
      ctx.textAlign = "center";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = Math.max(4, ft.size * 0.16);
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Close dynamic camera transform so screen-space overlays (Combo/Intro) stay crisp!
    ctx.restore();

    // Combo Counter (screen-space)
    if (this.localCombo >= 2) {
      ctx.save();
      const pop = 1 + Math.min(0.25, this.localCombo * 0.04);
      ctx.translate(92, 118);
      ctx.scale(pop, pop);
      ctx.font = "italic 900 36px sans-serif";
      ctx.textAlign = "left";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 6;
      const label = `${this.localCombo} HITS!`;
      ctx.strokeText(label, 0, 0);
      ctx.fillStyle = "#ffd32a";
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }

    // Intro Banner (screen-space)
    if (this.phase === "intro") {
      ctx.save();
      ctx.font = "italic 900 58px sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 8;
      const modeTitle = this.matchMode === "2v2" ? "2 vs 2 TEAM" : this.matchMode === "ffa" ? "FREE FOR ALL" : "ROUND 1";
      const txt = this.phaseTimer > 0.36 ? modeTitle : "READY...";
      ctx.strokeText(txt, this.arenaW / 2, ARENA_H * 0.42);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(txt, this.arenaW / 2, ARENA_H * 0.42);
      ctx.restore();
    }

    ctx.restore();
  }
}
