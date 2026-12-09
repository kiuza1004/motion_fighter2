/**
 * MOTION FIGHTER 2 — 9종 아케이드 픽셀아트 스프라이트 렌더러 (v6.0.0)
 * - 전 캐릭터 9종(엘레나·하루카·발키리아·제피르·잭·오데트·포우·건우·타이거킹) 통합 60fps 렌더러
 * - 발바닥 바닥 고정 호흡·체중이동 + 공격 선딜/임팩트/회수 곡선 + 캐릭터별 9종 전용 초필살기 & 45종 연계필살기 VFX
 * - 2x HiDPI 오프스크린 스프라이트 캐싱(stampSprite / _spriteCache) + 프리베이크 히트플래시/미러전 Alt 팔레트
 */

import { getCharacterById } from "../config/characters.js?v=6.0.0";

const _spriteCache = new Map();
const _imgSheetCache = new Map();
const _imgLoadListeners = new Set();

export function onSpriteAssetLoad(fn) {
  _imgLoadListeners.add(fn);
  return () => _imgLoadListeners.delete(fn);
}

/**
 * Offscreen 2x Sprite Atlas Helper:
 * Pre-bakes shields and projectiles ONCE into an offscreen canvas,
 * then stamps them with a single GPU-accelerated ctx.drawImage() at 60fps!
 */
function stampSprite(ctx, key, w, h, ox, oy, bakeFn) {
  if (typeof document === "undefined") {
    bakeFn(ctx);
    return;
  }
  let sprite = _spriteCache.get(key);
  if (!sprite) {
    if (_spriteCache.size > 160) _spriteCache.clear();
    const scale = 2;
    sprite = document.createElement("canvas");
    sprite.width = Math.ceil(w * scale);
    sprite.height = Math.ceil(h * scale);
    const sctx = sprite.getContext("2d");
    sctx.scale(scale, scale);
    sctx.translate(ox, oy);
    bakeFn(sctx);
    _spriteCache.set(key, sprite);
  }
  ctx.drawImage(sprite, -ox, -oy, w, h);
}

function getSpriteAsset(src, altTintColor = null) {
  if (typeof Image === "undefined" || !src) return null;
  let entry = _imgSheetCache.get(src);
  if (!entry) {
    entry = { img: new Image(), ready: false, flashCanvas: null, altMap: new Map() };
    entry.img.onload = () => {
      entry.ready = true;
      if (typeof document !== "undefined") {
        const fc = document.createElement("canvas");
        fc.width = entry.img.naturalWidth;
        fc.height = entry.img.naturalHeight;
        const fctx = fc.getContext("2d");
        fctx.drawImage(entry.img, 0, 0);
        fctx.globalCompositeOperation = "source-in";
        fctx.fillStyle = "#ffffff";
        fctx.fillRect(0, 0, fc.width, fc.height);
        entry.flashCanvas = fc;
      }
      for (const cb of [..._imgLoadListeners]) {
        try { cb(src); } catch {}
      }
    };
    entry.img.src = src;
    _imgSheetCache.set(src, entry);
  }
  if (!entry.ready) return null;

  if (altTintColor && typeof document !== "undefined" && !entry.altMap.has(altTintColor)) {
    const ac = document.createElement("canvas");
    ac.width = entry.img.naturalWidth;
    ac.height = entry.img.naturalHeight;
    const actx = ac.getContext("2d");
    actx.drawImage(entry.img, 0, 0);
    actx.globalCompositeOperation = "source-atop";
    actx.fillStyle = altTintColor;
    actx.globalAlpha = 0.28;
    actx.fillRect(0, 0, ac.width, ac.height);
    actx.globalAlpha = 1;
    entry.altMap.set(altTintColor, ac);
  }
  return entry;
}

/* =========================================================================
 * COMPATIBLE DRAWING & ANIMATION CURVE UTILITIES
 * ========================================================================= */
function drawRoundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

/**
 * Fighting-game anticipation -> explosive impact snap -> active hold -> smooth recovery
 */
function windupSnap(p, windEnd = 0.14, snapEnd = 0.28, holdEnd = 0.68) {
  if (p <= 0) return 0;
  if (p < windEnd) {
    return -0.22 * Math.sin((p / windEnd) * Math.PI * 0.5);
  }
  if (p < snapEnd) {
    const t = (p - windEnd) / Math.max(0.01, snapEnd - windEnd);
    const e = 1 - (1 - t) * (1 - t) * (1 - t);
    return -0.22 + 1.22 * e;
  }
  if (p < holdEnd) return 1;
  const t = Math.min(1, (p - holdEnd) / Math.max(0.01, 1 - holdEnd));
  return 1 - t * t * (3 - 2 * t);
}

function drawMotionSmear(ctx, cx, cy, radius, startAng, endAng, outerCol, innerCol, maxWidth = 15) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = outerCol;
  ctx.lineWidth = maxWidth;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAng, endAng);
  ctx.stroke();

  ctx.strokeStyle = innerCol;
  ctx.lineWidth = maxWidth * 0.44;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 1.5, startAng + (endAng - startAng) * 0.14, endAng);
  ctx.stroke();
  ctx.restore();
}

/* =========================================================================
 * MAIN CHARACTER RENDERER
 * ========================================================================= */
export function drawFighterCharacter(ctx, f, timeSec) {
  const charDef = getCharacterById(f.charId);
  const pal = f.useAltPalette ? charDef.altPalette : charDef.palette;

  ctx.save();
  ctx.translate(f.x, f.y);

  if (f.label) {
    drawPlayerBadge(ctx, f);
  }

  // Ground contact shadow (scales smoothly with jump / airborne moves)
  ctx.save();
  const jumpHeight = Math.max(0, (f.groundY ?? f.y) - f.y);
  const isAirMove = f.state === "Attack" && (
    f.moveType === "super" ||
    (f.moveType === "kick" && (charDef.id === "ballerina" || charDef.id === "taekwon"))
  );
  const shScale = Math.max(0.42, (isAirMove ? 0.86 : 1) - jumpHeight * 0.0028);
  const shAlpha = Math.max(0.16, 0.48 - jumpHeight * 0.0020);
  ctx.fillStyle = `rgba(0, 0, 0, ${shAlpha.toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(0, 4 + jumpHeight, 48 * shScale, 11 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.scale(f.facing, 1);

  if (jumpHeight > 14 && f.state === "Idle") {
    ctx.translate(0, -4);
    ctx.rotate(0.09);
  }

  drawAuraAndTelegraph(ctx, f, pal, timeSec);

  if (charDef.dodgeStyle === "blink" && f.state === "Dodge") {
    const p = f.stateProgress || 0;
    ctx.globalAlpha = 0.28 + Math.abs(p - 0.5) * 1.4;
  }

  drawSpriteFighter(ctx, f, charDef, pal, timeSec);

  if (f.state === "Guard") {
    drawGuardShield(ctx, charDef, pal, timeSec);
  }

  ctx.restore();
}

function drawPlayerBadge(ctx, f) {
  ctx.save();
  const y = -196;
  const badgeColor =
    f.team === "red" ? "#ff4757" :
    f.team === "blue" ? "#1e90ff" :
    f.isLocalPlayer ? "#2ed573" : "#ffa502";

  ctx.font = "900 13px sans-serif";
  ctx.textAlign = "center";
  const text = f.label;
  const w = Math.max(46, ctx.measureText(text).width + 16);
  ctx.fillStyle = "rgba(10, 14, 28, 0.88)";
  ctx.strokeStyle = badgeColor;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, -w / 2, y - 14, w, 20, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = badgeColor;
  ctx.fillText(text, 0, y);

  ctx.beginPath();
  ctx.moveTo(-5, y + 7);
  ctx.lineTo(5, y + 7);
  ctx.lineTo(0, y + 13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawAuraAndTelegraph(ctx, f, pal, timeSec) {
  if (f.state === "Attack" && (f.moveType === "super" || f.activeCombo)) {
    const isSuper = f.moveType === "super" && !f.activeCombo;
    const auraCol = f.activeCombo?.color || pal.superColor || "#ffa502";
    const pulse = 1 + Math.sin(timeSec * 30) * 0.14;
    const rad = (isSuper ? 112 : 88) * pulse;
    const grad = ctx.createRadialGradient(0, -84, 10, 0, -84, rad);
    grad.addColorStop(0, "rgba(255, 250, 200, 0.78)");
    grad.addColorStop(0.5, `${auraCol}66`);
    grad.addColorStop(1, "rgba(255, 71, 87, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -84, rad, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.telegraphTimer > 0) {
    const flash = 0.55 + Math.sin(timeSec * 44) * 0.45;
    const ringR = 30 + (f.telegraphTimer / 0.45) * 68;
    ctx.strokeStyle = `rgba(255, 45, 65, ${flash})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -84, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.scale(f.facing, 1);
    ctx.fillStyle = "#ff2e44";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.font = "900 32px sans-serif";
    ctx.textAlign = "center";
    ctx.strokeText("!", 0, -172);
    ctx.fillText("!", 0, -172);
    ctx.restore();
  }
}

function drawGuardShield(ctx, charDef, pal, timeSec) {
  ctx.save();
  if (charDef.id === "mage") {
    ctx.translate(42, -92);
    ctx.rotate(timeSec * 0.6);
    stampSprite(ctx, "shield_arcane60", 112, 112, 56, 56, (sctx) => {
      sctx.strokeStyle = "#a29bfe";
      sctx.fillStyle = "rgba(108, 92, 231, 0.34)";
      sctx.lineWidth = 3;
      sctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const rx = Math.cos(a) * 48;
        const ry = Math.sin(a) * 48;
        if (i === 0) sctx.moveTo(rx, ry);
        else sctx.lineTo(rx, ry);
      }
      sctx.closePath(); sctx.fill(); sctx.stroke();
      sctx.strokeStyle = "rgba(0, 245, 255, 0.72)";
      sctx.lineWidth = 1.8;
      sctx.beginPath(); sctx.arc(0, 0, 33, 0, Math.PI * 2); sctx.stroke();
    });
  } else {
    ctx.translate(38, -88);
    stampSprite(ctx, `shield_arc60_${pal.energy || "#70a1ff"}`, 122, 122, 61, 61, (sctx) => {
      const shieldGrad = sctx.createRadialGradient(4, 0, 6, 4, 0, 56);
      shieldGrad.addColorStop(0, "rgba(112, 161, 255, 0.12)");
      shieldGrad.addColorStop(0.74, "rgba(30, 144, 255, 0.44)");
      shieldGrad.addColorStop(1, "rgba(0, 210, 255, 0.88)");
      sctx.fillStyle = shieldGrad;
      sctx.strokeStyle = "#70a1ff";
      sctx.lineWidth = 3.2;
      sctx.beginPath();
      sctx.arc(0, 0, 50, -Math.PI * 0.45, Math.PI * 0.45);
      sctx.stroke(); sctx.fill();
    });
  }
  ctx.restore();
}

/* =========================================================================
 * NATURAL SPRITE ANIMATION ENGINE + 9 UNIQUE SUPER & 45 COMBO VFX
 * ========================================================================= */
function drawSpriteFighter(ctx, f, charDef, pal, timeSec) {
  const sp = charDef.sprite;
  if (!sp) return;

  const altTint = f.useAltPalette ? pal.primary : null;
  const idleEntry = getSpriteAsset(sp.idleSrc, altTint);
  const atkEntry = getSpriteAsset(sp.attackSrc, altTint);

  const p = f.stateProgress || 0;
  const phase = (f.slotIndex || 0) * 1.1;
  const breath = Math.sin(timeSec * 5.0 + phase);
  const useAttackPose = f.state === "Attack" && p >= 0.12 && p <= 0.88;
  const activeEntry = (useAttackPose && atkEntry) ? atkEntry : idleEntry;

  if (!activeEntry) {
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.ellipse(0, -84, 24, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const drawSrc = (f.useAltPalette && altTint && activeEntry.altMap.get(altTint)) || activeEntry.img;
  const natW = activeEntry.img.naturalWidth || 320;
  const natH = activeEntry.img.naturalHeight || 360;
  const aspect = natW / natH;

  const drawH = useAttackPose ? (sp.attackHeight || sp.height || 176) : (sp.height || 176);
  const drawW = drawH * aspect;

  let sx = 1;
  let sy = 1;
  let tx = useAttackPose ? (sp.attackOffsetX || 0) : (sp.idleOffsetX || 0);
  let ty = useAttackPose ? (sp.attackLiftY || 0) : 0;
  let rot = 0;
  let spinRot = 0;
  let afterimageCount = 0;

  if (f.state === "Idle") {
    const style = sp.idleStyle || "agile";
    if (style === "boxer") {
      const bob = Math.abs(Math.sin(timeSec * 7.6 + phase));
      sy = 1 - bob * 0.032;
      sx = 1 + bob * 0.020;
      tx += Math.sin(timeSec * 3.8 + phase) * 3.4;
      rot = Math.sin(timeSec * 3.8 + phase) * 0.025;
    } else if (style === "mystic") {
      const hover = Math.sin(timeSec * 3.6 + phase);
      ty = -4 + hover * 3.8;
      sy = 1 + hover * 0.015;
      sx = 1 - hover * 0.010;
    } else if (style === "graceful") {
      const sway = Math.sin(timeSec * 3.4 + phase);
      sy = 1 + breath * 0.022;
      sx = 1 - breath * 0.012;
      tx += sway * 2.5;
      rot = sway * 0.026;
    } else if (style === "heavy" || style === "grounded") {
      const heave = Math.sin(timeSec * 3.9 + phase);
      sy = 1 + heave * 0.026;
      sx = 1 - heave * 0.018;
    } else {
      const hop = Math.abs(Math.sin(timeSec * 6.4 + phase));
      sy = 1 + breath * 0.022 - hop * 0.016;
      sx = 1 - breath * 0.012 + hop * 0.012;
      tx += Math.cos(timeSec * 3.2 + phase) * 2.4;
    }
  } else if (f.state === "Attack") {
    const ext = windupSnap(p, 0.12, 0.26, 0.68);
    const arc = Math.sin(p * Math.PI);
    const isSuper = f.moveType === "super" && !f.activeCombo;
    const isCombo = !!f.activeCombo;

    if (p < 0.12) {
      // Natural anticipation pull-back right before attack swap
      const w = p / 0.12;
      tx -= 8 * w;
      sx = 0.94 + 0.06 * (1 - w);
      sy = 1.04 - 0.04 * (1 - w);
      rot = -0.055 * w;
    } else if (f.moveType === "jab" && !isCombo) {
      tx += 18 * Math.max(0, ext);
      sx = 1 + 0.055 * Math.max(0, ext);
      sy = 1 - 0.025 * Math.max(0, ext);
      rot = 0.045 * ext;
    } else if (f.moveType === "kick" && !isCombo) {
      tx += 28 * Math.max(0, ext);
      const lift = (charDef.id === "ballerina" || charDef.id === "taekwon") ? 34 : (charDef.id === "roo" ? 20 : 12);
      ty -= lift * arc;
      sx = 1 + 0.065 * Math.max(0, ext);
      sy = 1 + 0.025 * Math.max(0, ext);
      rot = (charDef.id === "roo" ? -0.06 : 0.075) * ext;
      afterimageCount = ext > 0.35 ? 1 : 0;
    } else if (f.moveType === "hadoken" && !isCombo) {
      tx += 18 * Math.max(0, ext);
      sx = 1 + 0.045 * Math.max(0, ext);
      sy = 1 - 0.015 * Math.max(0, ext);
      rot = 0.035 * ext;
    } else if (isSuper) {
      tx += 32 * Math.max(0, ext);
      sx = 1 + 0.08 * Math.max(0, ext);
      sy = 1 + 0.05 * Math.max(0, ext);
      afterimageCount = p > 0.14 && p < 0.86 ? 2 : 0;
      if (sp.vfxStyle === "arcaneStorm") {
        ty -= 46 * Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5);
      } else if (sp.vfxStyle === "dragonCyclone") {
        ty -= 54 * arc;
        spinRot = p * Math.PI * 4;
      } else if (sp.vfxStyle === "swanFinale") {
        ty -= 44 * arc;
        rot = Math.sin(p * Math.PI * 3) * 0.16;
      } else if (sp.vfxStyle === "infernoUpper") {
        ty -= 62 * arc;
        rot = -0.10 * arc;
      } else if (sp.vfxStyle === "championSplash") {
        ty -= 66 * arc;
        rot = p < 0.45 ? -0.16 : 0.18;
      } else {
        ty -= 10 * arc;
        rot = 0.07 * Math.max(0, ext);
      }
    } else if (isCombo) {
      // Clean non-tangled combo finisher motion curve
      tx += 28 * Math.max(0, ext);
      const vk = f.activeCombo.vfxKind;
      if (vk === "risingWave" || vk === "tornadoRush") {
        ty -= 32 * arc;
      } else if (vk === "groundSlam") {
        ty -= 36 * Math.sin(Math.min(1, p * 1.5) * Math.PI);
      }
      sx = 1 + 0.07 * Math.max(0, ext);
      sy = 1 + 0.03 * Math.max(0, ext);
      rot = 0.07 * Math.max(0, ext);
      afterimageCount = p > 0.16 && p < 0.84 ? 2 : 0;
    }
  } else if (f.state === "Guard") {
    tx -= 7;
    sx = 1.04;
    sy = 0.94;
    rot = -0.07;
  } else if (f.state === "Dodge") {
    const d = (f.dodgeDir || 1) * (f.facing || 1);
    tx += d * 14;
    ty -= (charDef.dodgeStyle === "springHop" || charDef.dodgeStyle === "hopStep" ? 26 : 8) * Math.sin(p * Math.PI);
    sx = 1.05;
    sy = 0.95;
    rot = d * 0.18;
    afterimageCount = 2;
  } else if (f.state === "Hitstun") {
    tx -= 12 + Math.sin(timeSec * 70) * 3.5;
    rot = -0.20;
    sx = 0.96;
    sy = 1.04;
  } else if (f.state === "KO") {
    ty = -14;
    rot = -Math.PI * 0.46;
  }

  // Translucent kinetic afterimages (clean spacing, never obscures main sprite)
  for (let i = afterimageCount; i >= 1; i--) {
    ctx.save();
    ctx.globalAlpha = 0.30 / i;
    ctx.translate(tx - i * 22, ty);
    if (spinRot !== 0) {
      ctx.translate(0, -drawH * 0.5);
      ctx.rotate(spinRot - i * 0.35);
      ctx.translate(0, drawH * 0.5);
    } else {
      ctx.rotate(rot);
    }
    ctx.scale(sx, sy);
    ctx.drawImage(drawSrc, -drawW * 0.5, -drawH, drawW, drawH);
    ctx.restore();
  }

  // Main Crisp Sprite (feet anchored at y = 0)
  ctx.save();
  ctx.translate(tx, ty);
  if (spinRot !== 0) {
    ctx.translate(0, -drawH * 0.5);
    ctx.rotate(spinRot);
    ctx.translate(0, drawH * 0.5);
  } else {
    ctx.rotate(rot);
  }
  ctx.scale(sx, sy);
  ctx.drawImage(drawSrc, -drawW * 0.5, -drawH, drawW, drawH);

  // Arcade white hit-flash / telegraph pulse using pre-baked silhouette
  const isHitFlash = f.state === "Hitstun" && Math.sin(timeSec * 60) > 0;
  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  if ((isHitFlash || isTeleFlash) && activeEntry.flashCanvas) {
    ctx.globalAlpha = isHitFlash ? 0.72 : 0.40;
    ctx.drawImage(activeEntry.flashCanvas, -drawW * 0.5, -drawH, drawW, drawH);
  }
  ctx.restore();

  // Render EITHER Combo Finisher VFX OR Standard/Super VFX (strictly mutually exclusive -> ZERO visual tangling!)
  if (f.state === "Attack" && p > 0.14 && p < 0.88) {
    if (f.activeCombo) {
      drawComboFinisherVfx(ctx, f.activeCombo, p, timeSec);
    } else {
      drawCharacterAttackVfx(ctx, charDef, f.moveType, pal, p, ty, timeSec);
    }
  }
}

function drawComboFinisherVfx(ctx, combo, p, timeSec) {
  const col = combo.color || "#ffd32a";
  const vk = combo.vfxKind || "risingWave";
  ctx.save();
  if (vk === "beamBurst") {
    const beamW = 360 * Math.min(1, p / 0.35);
    const beamH = 34 + Math.sin(timeSec * 48) * 6;
    const g = ctx.createLinearGradient(45, -96 - beamH, 45, -96 + beamH);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.25, col);
    g.addColorStop(0.5, "#ffffff");
    g.addColorStop(0.75, col);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(48, -96 - beamH, beamW, beamH * 2);
  } else if (vk === "thunderBurst") {
    const tx = 175;
    ctx.strokeStyle = col; ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(tx - 10, -340); ctx.lineTo(tx + 16, -240);
    ctx.lineTo(tx - 16, -150); ctx.lineTo(tx + 12, -70); ctx.lineTo(tx, 0);
    ctx.stroke();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5; ctx.stroke();
  } else if (vk === "tornadoRush") {
    for (let i = 0; i < 4; i++) {
      const y = -26 - i * 38;
      const rx = 48 + i * 16 + Math.sin(timeSec * 30 + i) * 8;
      ctx.strokeStyle = i % 2 === 0 ? col : "#ffffff";
      ctx.lineWidth = 5.5;
      ctx.beginPath(); ctx.ellipse(42, y, rx, 14, -0.05, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (vk === "groundSlam") {
    const waveR = 45 + p * 260;
    ctx.strokeStyle = col; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(38, 0, waveR, 22, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(38, 0, waveR * 0.72, 14, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (vk === "rushFlurry") {
    for (let i = 0; i < 4; i++) {
      const rx = 62 + ((i * 38 + Math.floor(timeSec * 360)) % 140);
      const ry = -126 + (i % 3) * 26;
      ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(rx - 36, ry); ctx.lineTo(rx + 28, ry); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(rx + 28, ry, 7, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    drawMotionSmear(ctx, 42, -96, 84, -1.25, 0.55, col, "#ffffff", 16);
  }
  ctx.restore();
}

function drawCharacterAttackVfx(ctx, charDef, moveType, pal, p, liftY, timeSec) {
  const style = charDef.sprite?.vfxStyle;

  // Normal Jab & Kick crisp character-tuned smears
  if (moveType === "jab") {
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = pal.energy || "#ffffff";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(28, -104); ctx.lineTo(118, -98);
    ctx.strokeStyle = "rgba(255,255,255,0.88)";
    ctx.lineWidth = 2.6;
    ctx.moveTo(42, -92); ctx.lineTo(112, -90);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (moveType === "kick") {
    if (style === "arcaneStorm" && p > 0.24 && p < 0.85) {
      // Mage Thunder Strike from sky at strikeOffset!
      const tx = 185;
      ctx.save();
      ctx.strokeStyle = "rgba(0, 245, 255, 0.42)"; ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(tx - 10, -340); ctx.lineTo(tx + 18, -240);
      ctx.lineTo(tx - 16, -155); ctx.lineTo(tx + 14, -75); ctx.lineTo(tx, 0);
      ctx.stroke();
      ctx.strokeStyle = "#fff200"; ctx.lineWidth = 7.5; ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "rgba(255, 242, 0, 0.52)";
      ctx.beginPath(); ctx.ellipse(tx, 0, 52, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (style === "infernoUpper") {
      drawMotionSmear(ctx, 38, -112, 74, -1.7, 0.35, "rgba(255, 107, 43, 0.88)", "#fff3a0", 16);
    } else if (style === "swanFinale") {
      drawMotionSmear(ctx, 32, -88 + liftY, 92, -0.75, 0.45, "rgba(255, 71, 87, 0.82)", "#ffd32a", 14);
    } else if (style === "championSplash") {
      drawMotionSmear(ctx, 44, -96, 86, -0.85, 0.45, "rgba(255, 159, 26, 0.86)", "#ffffff", 16);
    } else {
      drawMotionSmear(ctx, 42, -94 + liftY * 0.4, 84, -0.95, 0.50, pal.energy || "#18dcff", "#ffffff", 15);
    }
    return;
  }

  if (moveType !== "super") return;

  // ==================== 9 UNIQUE BESPOKE SUPER CINEMATICS ====================
  ctx.save();
  if (style === "jadeTempest") {
    // 1. Elena: 5-tier Jade & Gold Fan Tempest
    for (let i = 0; i < 5; i++) {
      const y = -22 - i * 36;
      const rx = 56 + i * 18 + Math.sin(timeSec * 28 + i) * 12;
      ctx.strokeStyle = i % 2 === 0 ? "rgba(29, 209, 161, 0.90)" : "rgba(247, 201, 72, 0.88)";
      ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.ellipse(62, y, rx, 15, -0.06, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (style === "shadowSlash") {
    // 2. Haruka: Crimson-Violet X-Blade Shadow Slashes
    for (let i = 0; i < 4; i++) {
      const sxp = 84 + i * 74;
      const syp = -94 + (i % 2 === 0 ? -18 : 18);
      ctx.beginPath();
      ctx.moveTo(sxp - 44, syp - 44); ctx.lineTo(sxp + 44, syp + 44);
      ctx.moveTo(sxp + 44, syp - 44); ctx.lineTo(sxp - 44, syp + 44);
      ctx.strokeStyle = "rgba(165, 94, 234, 0.48)"; ctx.lineWidth = 15; ctx.stroke();
      ctx.strokeStyle = "#ff4757"; ctx.lineWidth = 6; ctx.stroke();
    }
  } else if (style === "valkyrieRush") {
    // 3. Valkyria: Blazing Golden Shockwave Ripples
    for (let i = 0; i < 4; i++) {
      const r = 38 + ((p * 270 + i * 48) % 155);
      ctx.strokeStyle = `rgba(255, 211, 42, ${Math.max(0.18, 1 - r / 175).toFixed(2)})`;
      ctx.lineWidth = 8.5;
      ctx.beginPath(); ctx.arc(92, -104, r, -0.78, 0.78); ctx.stroke();
    }
  } else if (style === "arcaneStorm") {
    // 4. Zephyr (Battle Mage): 4 Staggered Sky-to-Ground Arcane Lightning Pillars!
    for (let i = 0; i < 4; i++) {
      const mp = (p - 0.18 - i * 0.11) * 2.4;
      if (mp < 0 || mp > 1.2) continue;
      const lx = 105 + i * 92;
      ctx.strokeStyle = "rgba(162, 155, 254, 0.48)"; ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(lx - 14, -360); ctx.lineTo(lx + 16, -245);
      ctx.lineTo(lx - 18, -140); ctx.lineTo(lx + 12, -62); ctx.lineTo(lx, 0);
      ctx.stroke();
      ctx.strokeStyle = "#00f5ff"; ctx.lineWidth = 8; ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "rgba(0, 245, 255, 0.45)";
      ctx.beginPath(); ctx.ellipse(lx, 0, 44, 13, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (style === "infernoUpper") {
    // 5. Jack (Boxing Kangaroo): Rising Fire Spiral & Flame Column
    for (let i = 0; i < 5; i++) {
      const fy = -18 - i * 44;
      const fx = 54 + Math.sin(timeSec * 36 + i * 1.4) * 22;
      const fr = 24 + (4 - i) * 5;
      const g = ctx.createRadialGradient(fx, fy, 3, fx, fy, fr);
      g.addColorStop(0, "#fffde7");
      g.addColorStop(0.45, "#ffa502");
      g.addColorStop(1, "rgba(255, 71, 87, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
    }
    drawMotionSmear(ctx, 46, -120, 88, -1.75, 0.35, "rgba(255, 71, 87, 0.85)", "#fff200", 18);
  } else if (style === "swanFinale") {
    // 6. Odette (Combat Ballerina): Crimson-Gold Feather Waltz Rings
    for (let i = 0; i < 3; i++) {
      const r = 68 + i * 24;
      ctx.strokeStyle = i % 2 === 0 ? "rgba(255, 71, 87, 0.85)" : "rgba(255, 211, 42, 0.9)";
      ctx.lineWidth = 6 - i;
      ctx.beginPath();
      ctx.ellipse(42, -96 + liftY * 0.5, r, r * 0.36, -0.22 + i * 0.22, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let k = 0; k < 8; k++) {
      const a = timeSec * 12 + k * 0.785;
      const px = 44 + Math.cos(a) * 105;
      const py = -96 + Math.sin(a) * 48;
      ctx.fillStyle = k % 2 === 0 ? "#ff4757" : "#ffd32a";
      ctx.beginPath(); ctx.ellipse(px, py, 9, 3.5, a, 0, Math.PI * 2); ctx.fill();
    }
  } else if (style === "taijiBeam") {
    // 7. Po (Kungfu Panda): Full-Width Cyan-White Taiji Chi Beam!
    const beamW = 410 * Math.min(1, Math.max(0, (p - 0.18) / 0.24));
    const beamH = 44 + Math.sin(timeSec * 52) * 8;
    const bGrad = ctx.createLinearGradient(70, -96 - beamH, 70, -96 + beamH);
    bGrad.addColorStop(0, "rgba(24, 220, 255, 0)");
    bGrad.addColorStop(0.22, "rgba(24, 220, 255, 0.94)");
    bGrad.addColorStop(0.5, "#ffffff");
    bGrad.addColorStop(0.78, "rgba(24, 220, 255, 0.94)");
    bGrad.addColorStop(1, "rgba(24, 220, 255, 0)");
    ctx.fillStyle = bGrad;
    ctx.fillRect(72, -96 - beamH, beamW, beamH * 2);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(76, -96, beamH * 0.72, 0, Math.PI * 2); ctx.fill();
  } else if (style === "dragonCyclone") {
    // 8. Geonwoo (Taekwondo): Towering 720° Blue Tornado Cyclone
    for (let i = 0; i < 6; i++) {
      const y = -18 - i * 33;
      const rx = 46 + i * 16 + Math.sin(timeSec * 30 + i) * 10;
      ctx.strokeStyle = i % 2 === 0 ? "rgba(24, 220, 255, 0.88)" : "rgba(255, 255, 255, 0.90)";
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(32, y, rx, 14, 0, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (style === "championSplash") {
    // 9. Tiger King (Wrestling Tiger): Ground Shockwave + Blazing Champion X-Claw Barrage
    for (let i = 0; i < 3; i++) {
      const sxp = 90 + i * 82;
      const syp = -94 + (i % 2 === 0 ? -16 : 16);
      ctx.beginPath();
      ctx.moveTo(sxp - 46, syp - 46); ctx.lineTo(sxp + 46, syp + 46);
      ctx.moveTo(sxp + 46, syp - 46); ctx.lineTo(sxp - 46, syp + 46);
      ctx.strokeStyle = "rgba(255, 211, 42, 0.45)"; ctx.lineWidth = 16; ctx.stroke();
      ctx.strokeStyle = "#ff3838"; ctx.lineWidth = 7; ctx.stroke();
    }
    if (p > 0.5) {
      const waveR = (p - 0.5) * 480;
      ctx.strokeStyle = "rgba(255, 159, 26, 0.92)"; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.ellipse(42, 0, waveR, 24, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
}

/* =========================================================================
 * CHARACTER-SPECIFIC PROJECTILE RENDERER (Pre-Baked 2x Offscreen Sprites!)
 * ========================================================================= */
export function drawProjectile(ctx, p, timeSec) {
  ctx.save();
  const dir = p.vx >= 0 ? 1 : -1;
  const kind = p.kind || "energyOrb";
  const color = p.color || "#00d2d3";
  const r = Math.round(p.radius || 26);

  ctx.translate(p.x, p.y);
  if (kind === "boomerang") {
    ctx.rotate(timeSec * 18 * dir);
    stampSprite(ctx, `proj_boom_${color}`, 72, 72, 36, 36, (sctx) => {
      sctx.lineCap = "round";
      sctx.beginPath(); sctx.moveTo(-22, -16); sctx.quadraticCurveTo(10, -4, -18, 20);
      sctx.strokeStyle = "rgba(255, 165, 2, 0.38)"; sctx.lineWidth = 14; sctx.stroke();
      sctx.strokeStyle = "#ffd32a"; sctx.lineWidth = 8; sctx.stroke();
      sctx.strokeStyle = "#ff4757"; sctx.lineWidth = 3; sctx.stroke();
    });
    ctx.restore();
    return;
  }

  ctx.scale(dir, 1);
  if (kind === "jadeFanWave") {
    stampSprite(ctx, `proj_jade_${r}`, 108, 108, 54, 54, (sctx) => {
      sctx.lineCap = "round";
      sctx.beginPath(); sctx.arc(-16, 0, 38, -Math.PI * 0.44, Math.PI * 0.44);
      sctx.strokeStyle = "rgba(29, 209, 161, 0.36)"; sctx.lineWidth = 18; sctx.stroke();
      sctx.strokeStyle = "#1dd1a1"; sctx.lineWidth = 9; sctx.stroke();
      sctx.strokeStyle = "#f7c948"; sctx.lineWidth = 3.5; sctx.stroke();
      sctx.beginPath(); sctx.arc(-28, 0, 26, -Math.PI * 0.38, Math.PI * 0.38);
      sctx.strokeStyle = "#ffffff"; sctx.lineWidth = 3; sctx.stroke();
    });
  } else if (kind === "kunai") {
    stampSprite(ctx, "proj_kunai", 130, 56, 84, 28, (sctx) => {
      const tr = sctx.createLinearGradient(-76, 0, -6, 0);
      tr.addColorStop(0, "rgba(165, 94, 234, 0)");
      tr.addColorStop(0.55, "rgba(238, 82, 83, 0.78)");
      tr.addColorStop(1, "#ff4757");
      sctx.fillStyle = tr;
      sctx.beginPath();
      sctx.moveTo(-76, -3); sctx.lineTo(-8, -9); sctx.lineTo(-8, 9); sctx.lineTo(-76, 3);
      sctx.closePath(); sctx.fill();
      sctx.strokeStyle = "#dfe6e9"; sctx.lineWidth = 3;
      sctx.beginPath(); sctx.arc(-14, 0, 5.5, 0, Math.PI * 2); sctx.stroke();
      sctx.fillStyle = "#ecf0f1"; sctx.strokeStyle = "#141722"; sctx.lineWidth = 1.8;
      sctx.beginPath();
      sctx.moveTo(-6, -2.5); sctx.lineTo(8, -8); sctx.lineTo(36, 0); sctx.lineTo(8, 8); sctx.lineTo(-6, 2.5);
      sctx.closePath(); sctx.fill(); sctx.stroke();
      sctx.strokeStyle = "#ffffff"; sctx.lineWidth = 1.5;
      sctx.beginPath(); sctx.moveTo(8, -3); sctx.lineTo(30, 0); sctx.stroke();
    });
  } else if (kind === "goldShock") {
    stampSprite(ctx, `proj_gshock_${r}`, 104, 104, 52, 52, (sctx) => {
      sctx.lineCap = "round";
      sctx.beginPath(); sctx.arc(-14, 0, 34, -Math.PI * 0.44, Math.PI * 0.44);
      sctx.strokeStyle = "rgba(255, 165, 2, 0.42)"; sctx.lineWidth = 18; sctx.stroke();
      sctx.strokeStyle = "#ffd32a"; sctx.lineWidth = 9; sctx.stroke();
      sctx.strokeStyle = "#ffffff"; sctx.lineWidth = 3.8; sctx.stroke();
    });
  } else if (kind === "arcaneBolt") {
    stampSprite(ctx, `proj_arcane_${r}`, 156, 84, 104, 42, (sctx) => {
      const tail = sctx.createLinearGradient(-84, 0, 10, 0);
      tail.addColorStop(0, "rgba(162, 155, 254, 0)");
      tail.addColorStop(0.6, "rgba(0, 245, 255, 0.72)");
      tail.addColorStop(1, "#ffffff");
      sctx.strokeStyle = tail; sctx.lineWidth = 12; sctx.lineCap = "round";
      sctx.beginPath();
      sctx.moveTo(-80, 0); sctx.lineTo(-46, -12); sctx.lineTo(-22, 10); sctx.lineTo(8, 0);
      sctx.stroke();
      const g = sctx.createRadialGradient(8, 0, 3, 8, 0, r + 6);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.45, "#00f5ff");
      g.addColorStop(0.8, "#6c5ce7"); g.addColorStop(1, "rgba(108, 92, 231, 0)");
      sctx.fillStyle = g;
      sctx.beginPath(); sctx.arc(8, 0, r + 6, 0, Math.PI * 2); sctx.fill();
    });
  } else if (kind === "petalBlade") {
    stampSprite(ctx, `proj_petal_${r}`, 112, 88, 60, 44, (sctx) => {
      sctx.lineCap = "round";
      sctx.beginPath(); sctx.arc(-16, 0, 34, -Math.PI * 0.42, Math.PI * 0.42);
      sctx.strokeStyle = "rgba(255, 71, 87, 0.40)"; sctx.lineWidth = 17; sctx.stroke();
      sctx.strokeStyle = "#ff4757"; sctx.lineWidth = 8.5; sctx.stroke();
      sctx.strokeStyle = "#ffd32a"; sctx.lineWidth = 3.2; sctx.stroke();
    });
  } else if (kind === "chiWave") {
    stampSprite(ctx, `proj_chi_${r}`, 152, 92, 98, 46, (sctx) => {
      for (let i = 0; i < 3; i++) {
        sctx.strokeStyle = i === 0 ? "#ffffff" : "rgba(24, 220, 255, 0.85)";
        sctx.lineWidth = 7 - i * 1.5;
        sctx.beginPath();
        sctx.ellipse(-i * 18, 0, 12 + i * 2, 30 - i * 4, 0, 0, Math.PI * 2);
        sctx.stroke();
      }
      const g = sctx.createRadialGradient(8, 0, 4, 8, 0, r + 6);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.55, "#18dcff"); g.addColorStop(1, "rgba(24, 220, 255, 0)");
      sctx.fillStyle = g;
      sctx.beginPath(); sctx.arc(8, 0, r + 6, 0, Math.PI * 2); sctx.fill();
    });
  } else if (kind === "windCrescent") {
    stampSprite(ctx, "proj_wind", 88, 96, 44, 48, (sctx) => {
      sctx.beginPath(); sctx.arc(-14, 0, 34, -Math.PI * 0.42, Math.PI * 0.42);
      sctx.strokeStyle = "rgba(24, 220, 255, 0.35)"; sctx.lineWidth = 15; sctx.stroke();
      sctx.strokeStyle = "#18dcff"; sctx.lineWidth = 8; sctx.stroke();
      sctx.strokeStyle = "#ffffff"; sctx.lineWidth = 3.5; sctx.stroke();
    });
  } else if (kind === "roarWave") {
    stampSprite(ctx, "proj_roar", 104, 96, 62, 48, (sctx) => {
      for (let i = 0; i < 3; i++) {
        sctx.strokeStyle = i === 0 ? "#fff200" : "#ff9f1a";
        sctx.lineWidth = 6 - i * 1.5;
        sctx.beginPath(); sctx.arc(-i * 14, 0, 34 - i * 5, -Math.PI * 0.45, Math.PI * 0.45); sctx.stroke();
      }
    });
  } else {
    stampSprite(ctx, `proj_orb_${color}_${r}`, 144, 80, 96, 40, (sctx) => {
      const tailGrad = sctx.createLinearGradient(-70, 0, 0, 0);
      tailGrad.addColorStop(0, "rgba(30,144,255,0)"); tailGrad.addColorStop(1, color);
      sctx.fillStyle = tailGrad;
      sctx.beginPath(); sctx.ellipse(-24, 0, 44, 18, 0, 0, Math.PI * 2); sctx.fill();
      const g = sctx.createRadialGradient(0, 0, 4, 0, 0, r + 8);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.5, color); g.addColorStop(1, "rgba(30,144,255,0)");
      sctx.fillStyle = g;
      sctx.beginPath(); sctx.arc(0, 0, r + 8, 0, Math.PI * 2); sctx.fill();
    });
  }
  ctx.restore();
}
