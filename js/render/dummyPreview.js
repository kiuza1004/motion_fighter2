/**
 * 캘리브레이션 연습용 더미 + 캐릭터 선택 카드 미니 프리뷰 렌더러
 */

import { getCharacterById } from "../config/characters.js?v=5.3.0";
import { drawFighterCharacter, drawProjectile, onSpriteAssetLoad } from "./fighterRenderer.js?v=5.3.0";

export class DummyPreview {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.fighter = {
      isLocalPlayer: true,
      slotIndex: 0,
      charId: "karate",
      useAltPalette: false,
      x: 150,
      y: 185,
      baseX: 150,
      groundY: 185,
      vy: 0,
      facing: 1,
      state: "Idle",
      moveType: null,
      stateTimer: 0,
      stateDuration: 0.5,
      stateProgress: 0,
      dodgeDir: 1,
      telegraphTimer: 0
    };
    this.projectiles = [];
    this.comboBurst = null;
    this.actionLabel = "모션을 취해보세요";
  }

  setCharacter(charId) {
    this.fighter.charId = charId;
    this.projectiles = [];
  }

  triggerCombo(combo) {
    if (!combo) return;
    const f = this.fighter;
    f.x = f.baseX;
    f.state = "Attack";
    f.moveType = combo.baseMove || "super";
    f.stateDuration = Math.max(0.55, combo.dur || 0.55);
    f.stateTimer = f.stateDuration;
    this.actionLabel = `✨ ${combo.emoji} ${combo.name}!!`;
    this.comboBurst = {
      color: combo.color || "#ffd32a",
      kind: combo.vfxKind || "beamBurst",
      life: 0.60,
      maxLife: 0.60
    };
    if (combo.vfxKind === "risingWave" || combo.vfxKind === "tornadoRush") {
      f.vy = -420;
      f.y = f.groundY - 1;
    }
    if (combo.projectile) {
      const cnt = Math.max(1, combo.projectile.count || 2);
      for (let i = 0; i < cnt; i++) {
        this.projectiles.push({
          x: f.baseX + 55 - i * 28,
          y: f.y - 84 + (i === 0 ? -8 : i === 1 ? 12 : -22),
          vx: 340 + i * 30,
          radius: (combo.projectile.radius || 28) * 0.72,
          kind: combo.projectile.kind,
          color: combo.projectile.color || combo.color,
          life: 0.80
        });
      }
    }
  }

  trigger(action) {
    const f = this.fighter;
    const charDef = getCharacterById(f.charId);
    f.x = f.baseX;
    if (action === "jab" || action === "kick" || action === "hadoken" || action === "super") {
      const m = charDef.moves[action];
      f.state = "Attack";
      f.moveType = action;
      f.stateDuration = Math.max(0.36, m.dur);
      f.stateTimer = f.stateDuration;
      this.actionLabel = `${m.name}!`;
      if (m.projectile) {
        this.projectiles.push({
          x: f.baseX + 55,
          y: f.y - 84,
          vx: 310,
          radius: m.projectile.radius * 0.75,
          kind: m.projectile.kind,
          color: m.projectile.color,
          life: 0.75
        });
      }
    } else if (action === "guard") {
      f.state = "Guard";
      f.moveType = null;
      f.stateDuration = 0.6;
      f.stateTimer = 0.6;
      this.actionLabel = "가드 방어!";
    } else if (action === "dodgeLeft" || action === "dodgeRight") {
      f.state = "Dodge";
      f.moveType = null;
      f.dodgeDir = action === "dodgeLeft" ? -1 : 1;
      f.stateDuration = 0.38;
      f.stateTimer = 0.38;
      this.actionLabel = action === "dodgeLeft" ? "⬅ 좌 회피!" : "우 회피 ➡!";
    } else if (action === "jump") {
      f.vy = -520;
      f.y = f.groundY - 1;
      this.actionLabel = "⬆ 점프!";
    }
  }

  updateAndRender(dt, timeSec) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    // Match exact CSS pixel dimensions * DPR so the fighter NEVER stretches or squashes!
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(rect.width * dpr);
    const ch = Math.round(rect.height * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }

    const w = 320, h = 240; // Logical 4:3 scene coordinates
    const ctx = this.ctx;
    const f = this.fighter;

    if (f.y < f.groundY || f.vy < 0) {
      f.vy += 1500 * dt;
      f.y += f.vy * dt;
      if (f.y >= f.groundY) {
        f.y = f.groundY;
        f.vy = 0;
      }
    }

    if (f.stateTimer > 0) {
      f.stateTimer -= dt;
      f.stateProgress = Math.min(1, 1 - f.stateTimer / f.stateDuration);
      if (f.state === "Dodge") {
        const offset = Math.sin(f.stateProgress * Math.PI) * 58 * f.dodgeDir;
        f.x = f.baseX + offset;
      }
      if (f.stateTimer <= 0) {
        f.state = "Idle";
        f.moveType = null;
        f.x = f.baseX;
      }
    }

    ctx.save();
    // Seamless full-box background (no black bars!)
    const bg = ctx.createLinearGradient(0, 0, 0, ch);
    bg.addColorStop(0, "#1c2541");
    bg.addColorStop(0.78, "#2b2d42");
    bg.addColorStop(0.78, "#4a3728");
    bg.addColorStop(1, "#2c1e16");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cw, ch);

    // Uniform aspect-preserving scale centered inside box
    const scale = Math.min(cw / w, ch / h);
    const ox = (cw - w * scale) * 0.5;
    const oy = (ch - h * scale) * 0.5;
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    ctx.save();
    ctx.translate(10, 14);
    ctx.scale(0.92, 0.92);
    if (this.comboBurst) {
      this.comboBurst.life -= dt;
      const a = Math.max(0, this.comboBurst.life / this.comboBurst.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.55;
      ctx.fillStyle = this.comboBurst.color;
      ctx.beginPath();
      ctx.arc(f.x + 12, f.y - 86, 46 + (1 - a) * 58, 0, Math.PI * 2);
      ctx.fill();
      if (this.comboBurst.kind === "beamBurst" || this.comboBurst.kind === "thunderBurst") {
        ctx.fillRect(f.x + 28, f.y - 108, 220 * (1.2 - a * 0.5), 34);
      }
      ctx.restore();
      if (this.comboBurst.life <= 0) this.comboBurst = null;
    }
    drawFighterCharacter(ctx, f, timeSec);
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.life -= dt;
      drawProjectile(ctx, p, timeSec);
      if (p.life <= 0 || p.x > w + 40) this.projectiles.splice(i, 1);
    }
    ctx.restore();

    ctx.restore();

    // Crisp bottom label bar across full width
    const barH = Math.round(24 * dpr);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, ch - barH, cw, barH);
    ctx.fillStyle = "#fff";
    ctx.font = `700 ${Math.round(12 * dpr)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(this.actionLabel, cw / 2, ch - Math.round(8 * dpr));
  }
}

export function renderCharacterPortrait(canvas, charId, timeSec = 0) {
  if (!canvas) return;
  const charDef = getCharacterById(charId);
  if (charDef.archetype === "sprite" && !canvas._spriteHooked) {
    canvas._spriteHooked = true;
    onSpriteAssetLoad(() => {
      if (canvas.isConnected) renderCharacterPortrait(canvas, charId, timeSec);
    });
  }
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const f = {
    isLocalPlayer: true,
    slotIndex: 0,
    charId,
    useAltPalette: false,
    x: w * 0.5,
    y: h * 0.9,
    facing: 1,
    state: "Idle",
    moveType: null,
    stateProgress: 0,
    dodgeDir: 1,
    telegraphTimer: 0
  };
  ctx.save();
  const s = Math.min(w / 182, h / 212);
  ctx.translate(w * 0.5, h * 0.90);
  ctx.scale(s, s);
  f.x = 0;
  f.y = 0;
  drawFighterCharacter(ctx, f, timeSec);
  ctx.restore();
}
