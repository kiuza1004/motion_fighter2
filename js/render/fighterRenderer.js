/**
 * MOTION FIGHTER 2 — 사실적·세련된 2D 격투 캐릭터 렌더러 (오리지널 디자인 6종)
 * - 2-Bone IK 관절 계산 + 해부학적 테이퍼드 세그먼트(근육/의상 볼륨 그라데이션 + 림 라이트 + 잉크 외곽선)
 * - 가라데(류) / 복싱(아이언) / 태권도(태양) / 마법사(아르카나) / 캥거루(루) / 호랑이(호령)
 * - 각 캐릭터 체형(인간형/마도사/유대류/맹수 사족)에 맞춘 전용 액션 포즈 및 VFX
 */

import { getCharacterById } from "../config/characters.js?v=4.4.0";

const _shadeCache = new Map();
const _spriteCache = new Map();

/**
 * Offscreen 2x Sprite Atlas Helper:
 * Pre-bakes complex faces, gloves, shields, and projectiles ONCE into an offscreen canvas,
 * then stamps them with a single GPU-accelerated ctx.drawImage() at 60fps!
 */
function stampSprite(ctx, key, w, h, ox, oy, bakeFn) {
  if (typeof document === "undefined") {
    bakeFn(ctx);
    return;
  }
  let sprite = _spriteCache.get(key);
  if (!sprite) {
    if (_spriteCache.size > 120) _spriteCache.clear();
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

/* =========================================================================
 * ANATOMY, SHADING & 2-BONE IK UTILITIES
 * ========================================================================= */
function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * 2-Bone Inverse Kinematics: returns mid-joint (elbow/knee) position
 * bendDir: +1 or -1 determines knee/elbow bend direction
 */
function solveIK(x1, y1, x2, y2, len1, len2, bendDir = 1) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.max(2, Math.min(len1 + len2 - 0.5, Math.hypot(dx, dy)));
  const a = (len1 * len1 - len2 * len2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, len1 * len1 - a * a));
  const mx = x1 + (a * dx) / dist;
  const my = y1 + (a * dy) / dist;
  return {
    x: mx + (bendDir * (-dy) * h) / dist,
    y: my + (bendDir * dx * h) / dist
  };
}

/**
 * High-speed cel-shaded anatomical limb segment (ZERO per-frame CanvasGradient allocation!)
 * Preserves full 3-tone realistic muscle/cloth volume + rim highlight + dark-ink outline at 5x speed!
 */
function drawSculptedSegment(ctx, x1, y1, x2, y2, r1, r2, lightCol, baseCol, darkCol, outline = "#161925") {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);

  const midBulge = (r1 + r2) * 0.58;
  ctx.fillStyle = baseCol;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;

  ctx.beginPath();
  ctx.arc(0, 0, r1, Math.PI * 0.5, Math.PI * 1.5);
  ctx.quadraticCurveTo(len * 0.42, -midBulge, len, -r2);
  ctx.arc(len, 0, r2, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.quadraticCurveTo(len * 0.45, midBulge * 0.92, 0, r1);
  ctx.closePath();
  ctx.fill();

  // Fast cel-shaded core shadow along bottom contour
  ctx.strokeStyle = darkCol;
  ctx.lineWidth = Math.max(2, (r1 + r2) * 0.24);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(len * 0.12, r1 * 0.52);
  ctx.quadraticCurveTo(len * 0.46, midBulge * 0.62, len * 0.86, r2 * 0.48);
  ctx.stroke();

  // Crisp upper rim highlight
  ctx.strokeStyle = lightCol;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(len * 0.14, -r1 * 0.58);
  ctx.quadraticCurveTo(len * 0.48, -midBulge * 0.68, len * 0.84, -r2 * 0.54);
  ctx.stroke();

  // Outer ink contour
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, r1, Math.PI * 0.5, Math.PI * 1.5);
  ctx.quadraticCurveTo(len * 0.42, -midBulge, len, -r2);
  ctx.arc(len, 0, r2, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.quadraticCurveTo(len * 0.45, midBulge * 0.92, 0, r1);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

function shadeHex(hex, amount) {
  const key = `${hex}_${amount}`;
  const hit = _shadeCache.get(key);
  if (hit) return hit;
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
  const out = `rgb(${r},${g},${b})`;
  _shadeCache.set(key, out);
  return out;
}

function drawRealisticFace(ctx, {
  skin, skinLight, skinDark, hair, hairLight, eyeColor = "#1a1f2c",
  headbandColor = null, timeSec = 0, hairStyle = "spiky", intense = false
}) {
  // Fluttering Headband Ribbons (dynamic animation behind cached head sprite!)
  if (headbandColor) {
    const wave1 = Math.sin(timeSec * 12) * 8;
    const wave2 = Math.cos(timeSec * 14) * 7;
    ctx.strokeStyle = shadeHex(headbandColor, -35);
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-12, -13);
    ctx.quadraticCurveTo(-29, -15 + wave1, -46, -5 + wave1);
    ctx.stroke();

    ctx.strokeStyle = headbandColor;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-12, -13);
    ctx.quadraticCurveTo(-28, -14 + wave1, -45, -6 + wave1);
    ctx.moveTo(-12, -11);
    ctx.quadraticCurveTo(-25, -3 + wave2, -38, 7 + wave2);
    ctx.stroke();
  }

  // Pre-baked 2x HiDPI Head Sprite (1 drawImage per frame instead of 15 paths + 2 gradients!)
  const key = `face_${skin}_${hair}_${eyeColor}_${headbandColor || ""}_${hairStyle}_${intense ? 1 : 0}`;
  stampSprite(ctx, key, 64, 64, 30, 38, (sctx) => {
    sctx.fillStyle = shadeHex(hair, -18);
    sctx.strokeStyle = "#121520";
    sctx.lineWidth = 1.6;
    if (hairStyle === "spiky") {
      sctx.beginPath();
      sctx.moveTo(-13, -10); sctx.lineTo(-22, -16); sctx.lineTo(-15, -22);
      sctx.lineTo(-20, -28); sctx.lineTo(-6, -27); sctx.lineTo(2, -31);
      sctx.lineTo(12, -23); sctx.lineTo(17, -14); sctx.lineTo(-10, -2);
      sctx.closePath(); sctx.fill(); sctx.stroke();
    } else if (hairStyle === "swept") {
      sctx.beginPath();
      sctx.moveTo(-14, -6); sctx.quadraticCurveTo(-24, -18, -12, -28);
      sctx.quadraticCurveTo(4, -33, 18, -16); sctx.lineTo(-8, 2);
      sctx.closePath(); sctx.fill(); sctx.stroke();
    }

    const faceGrad = sctx.createLinearGradient(-10, -18, 16, 14);
    faceGrad.addColorStop(0, skinLight); faceGrad.addColorStop(0.55, skin); faceGrad.addColorStop(1, skinDark);
    sctx.fillStyle = faceGrad; sctx.strokeStyle = "#181a24"; sctx.lineWidth = 1.7;
    sctx.beginPath();
    sctx.moveTo(-11, -16); sctx.quadraticCurveTo(4, -21, 14, -12);
    sctx.lineTo(16, -2); sctx.lineTo(18, 2); sctx.lineTo(15, 5);
    sctx.lineTo(14, 13); sctx.lineTo(2, 16); sctx.lineTo(-11, 10);
    sctx.quadraticCurveTo(-16, -2, -11, -16);
    sctx.closePath(); sctx.fill(); sctx.stroke();

    sctx.fillStyle = "rgba(0,0,0,0.14)";
    sctx.beginPath(); sctx.moveTo(-4, 4); sctx.lineTo(8, 7); sctx.lineTo(2, 14); sctx.closePath(); sctx.fill();

    sctx.fillStyle = skin; sctx.strokeStyle = "#181a24"; sctx.lineWidth = 1.4;
    sctx.beginPath(); sctx.ellipse(-8, 1, 3.5, 5.5, -0.15, 0, Math.PI * 2); sctx.fill(); sctx.stroke();

    sctx.fillStyle = "#ffffff";
    sctx.beginPath(); sctx.moveTo(4, -4); sctx.lineTo(13, -4.5); sctx.lineTo(12, -1); sctx.lineTo(5, -1); sctx.closePath(); sctx.fill();
    sctx.fillStyle = eyeColor;
    sctx.beginPath(); sctx.arc(9.5, -2.8, 2.1, 0, Math.PI * 2); sctx.fill();
    sctx.fillStyle = "#fff"; sctx.fillRect(10.2, -3.8, 1.1, 1.1);

    sctx.strokeStyle = "#14161e"; sctx.lineWidth = 2.4;
    sctx.beginPath(); sctx.moveTo(3, -8.5); sctx.lineTo(14.5, -5.8); sctx.stroke();

    sctx.strokeStyle = "#5c2d24"; sctx.lineWidth = 1.6;
    sctx.beginPath();
    if (intense) {
      sctx.fillStyle = "#4d1414";
      sctx.ellipse(10.5, 9, 4.2, 2.5, 0, 0, Math.PI * 2); sctx.fill(); sctx.stroke();
    } else {
      sctx.moveTo(6.5, 9.5); sctx.lineTo(13.5, 9); sctx.stroke();
    }

    sctx.fillStyle = hair; sctx.strokeStyle = "#121520"; sctx.lineWidth = 1.4;
    if (hairStyle === "flatTop") {
      sctx.beginPath();
      sctx.moveTo(-14, -8); sctx.lineTo(-15, -21); sctx.lineTo(14, -22);
      sctx.lineTo(15, -13); sctx.lineTo(-4, -12); sctx.lineTo(-10, -2);
      sctx.closePath(); sctx.fill(); sctx.stroke();
    } else if (hairStyle === "spiky" || hairStyle === "swept") {
      sctx.beginPath();
      sctx.moveTo(-13, -10); sctx.lineTo(-10, -23); sctx.lineTo(2, -26);
      sctx.lineTo(15, -19); sctx.lineTo(16, -12); sctx.lineTo(7, -14);
      sctx.lineTo(2, -9); sctx.lineTo(-4, -13); sctx.lineTo(-10, -3);
      sctx.closePath(); sctx.fill(); sctx.stroke();

      sctx.strokeStyle = hairLight; sctx.lineWidth = 1.5;
      sctx.beginPath(); sctx.moveTo(-6, -21); sctx.quadraticCurveTo(3, -22, 10, -17); sctx.stroke();
    }

    if (headbandColor) {
      const bGrad = sctx.createLinearGradient(0, -17, 0, -10);
      bGrad.addColorStop(0, shadeHex(headbandColor, 28)); bGrad.addColorStop(1, shadeHex(headbandColor, -30));
      sctx.fillStyle = bGrad; sctx.strokeStyle = "#161820"; sctx.lineWidth = 1.4;
      sctx.beginPath();
      sctx.moveTo(-14, -15.5); sctx.lineTo(15.5, -14.5); sctx.lineTo(15.5, -9.5); sctx.lineTo(-14, -10.5);
      sctx.closePath(); sctx.fill(); sctx.stroke();
    }
  });
}

/* =========================================================================
 * MAIN DISPATCHER
 * ========================================================================= */
export function drawFighterCharacter(ctx, f, timeSec) {
  const charDef = getCharacterById(f.charId);
  const pal = f.useAltPalette ? charDef.altPalette : charDef.palette;

  ctx.save();
  ctx.translate(f.x, f.y);

  if (f.label) {
    drawPlayerBadge(ctx, f);
  }

  // Fast Soft Ground Shadow (no per-frame radialGradient!)
  ctx.save();
  const jumpHeight = Math.max(0, (f.groundY ?? f.y) - f.y);
  const isAirborne = jumpHeight > 8 || (f.state === "Attack" && (f.moveType === "super" || f.moveType === "kick"));
  const shScale = Math.max(0.42, (isAirborne ? 0.85 : 1) - jumpHeight * 0.0028);
  const shAlpha = Math.max(0.16, 0.46 - jumpHeight * 0.0020);
  ctx.fillStyle = `rgba(0, 0, 0, ${shAlpha.toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(0, 4 + jumpHeight, 44 * shScale, 11 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.scale(f.facing, 1);

  // Subtle agile knee-tuck & forward tilt when airborne in Idle
  if (jumpHeight > 14 && f.state === "Idle") {
    ctx.translate(0, -4);
    ctx.rotate(0.12);
  }

  drawAuraAndTelegraph(ctx, f, pal, timeSec);

  if (charDef.archetype === "wizard" && f.state === "Dodge") {
    const p = f.stateProgress || 0;
    ctx.globalAlpha = 0.22 + Math.abs(p - 0.5) * 1.45;
  }

  switch (charDef.archetype) {
    case "boxing":
      drawBoxer(ctx, f, pal, timeSec);
      break;
    case "taekwondo":
      drawTaekwondo(ctx, f, pal, timeSec);
      break;
    case "wizard":
      drawWizard(ctx, f, pal, timeSec);
      break;
    case "kangaroo":
      drawKangaroo(ctx, f, pal, timeSec);
      break;
    case "tiger":
      drawTiger(ctx, f, pal, timeSec);
      break;
    case "karate":
    default:
      drawKarate(ctx, f, pal, timeSec);
      break;
  }

  if (f.state === "Guard") {
    drawGuardShield(ctx, charDef.archetype, pal, timeSec);
  }

  ctx.restore();
}

function drawPlayerBadge(ctx, f) {
  ctx.save();
  const y = -188;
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
  if (f.state === "Attack" && f.moveType === "super") {
    const pulse = 1 + Math.sin(timeSec * 30) * 0.14;
    const grad = ctx.createRadialGradient(0, -76, 10, 0, -76, 104 * pulse);
    grad.addColorStop(0, "rgba(255, 246, 160, 0.78)");
    grad.addColorStop(0.5, `${pal.superColor}66`);
    grad.addColorStop(1, "rgba(255, 71, 87, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -76, 104 * pulse, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.telegraphTimer > 0) {
    const flash = 0.55 + Math.sin(timeSec * 44) * 0.45;
    const ringR = 30 + (f.telegraphTimer / 0.45) * 68;
    ctx.strokeStyle = `rgba(255, 45, 65, ${flash})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -78, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.scale(f.facing, 1);
    ctx.fillStyle = "#ff2e44";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.font = "900 32px sans-serif";
    ctx.textAlign = "center";
    ctx.strokeText("!", 0, -162);
    ctx.fillText("!", 0, -162);
    ctx.restore();
  }
}

function drawGuardShield(ctx, archetype, pal, timeSec) {
  ctx.save();
  if (archetype === "wizard") {
    ctx.translate(34, -88);
    ctx.rotate(timeSec * 0.5);
    stampSprite(ctx, "shield_wizard", 104, 104, 52, 52, (sctx) => {
      sctx.strokeStyle = "#a29bfe";
      sctx.fillStyle = "rgba(108, 92, 231, 0.34)";
      sctx.lineWidth = 3;
      sctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const rx = Math.cos(a) * 46;
        const ry = Math.sin(a) * 46;
        if (i === 0) sctx.moveTo(rx, ry);
        else sctx.lineTo(rx, ry);
      }
      sctx.closePath(); sctx.fill(); sctx.stroke();
    });
  } else {
    ctx.translate(30, -84);
    stampSprite(ctx, "shield_martial", 120, 120, 60, 60, (sctx) => {
      const shieldGrad = sctx.createRadialGradient(4, 0, 6, 4, 0, 56);
      shieldGrad.addColorStop(0, "rgba(112, 161, 255, 0.12)");
      shieldGrad.addColorStop(0.75, "rgba(30, 144, 255, 0.46)");
      shieldGrad.addColorStop(1, "rgba(0, 210, 255, 0.85)");
      sctx.fillStyle = shieldGrad;
      sctx.strokeStyle = "#70a1ff";
      sctx.lineWidth = 3;
      sctx.beginPath();
      sctx.arc(0, 0, 50, -Math.PI * 0.45, Math.PI * 0.45);
      sctx.stroke(); sctx.fill();
    });
  }
  ctx.restore();
}

function drawLeatherBoxingGlove(ctx, x, y, color, cuff, r) {
  ctx.save();
  ctx.translate(x, y);
  const rr = Math.round(r);
  const size = rr * 3 + 12;
  stampSprite(ctx, `bglove_${color}_${cuff}_${rr}`, size, size, size / 2, size / 2, (sctx) => {
    sctx.fillStyle = "#f1f2f6";
    sctx.strokeStyle = "#161925";
    sctx.lineWidth = 1.6;
    drawRoundedRect(sctx, -r - 5, -r * 0.48, 9, r * 0.96, 3);
    sctx.fill(); sctx.stroke();

    const g = sctx.createRadialGradient(r * 0.2, -r * 0.3, r * 0.15, 0, 0, r * 1.15);
    g.addColorStop(0, shadeHex(color, 52));
    g.addColorStop(0.55, color);
    g.addColorStop(1, shadeHex(color, -55));
    sctx.fillStyle = g;
    sctx.beginPath(); sctx.ellipse(2, 0, r * 1.08, r * 0.92, 0, 0, Math.PI * 2); sctx.fill(); sctx.stroke();

    sctx.fillStyle = shadeHex(color, -20);
    sctx.beginPath(); sctx.ellipse(2, r * 0.56, r * 0.56, r * 0.34, -0.15, 0, Math.PI * 2); sctx.fill(); sctx.stroke();

    sctx.fillStyle = "rgba(255,255,255,0.42)";
    sctx.beginPath(); sctx.ellipse(r * 0.24, -r * 0.36, r * 0.38, r * 0.18, -0.3, 0, Math.PI * 2); sctx.fill();

    sctx.fillStyle = cuff;
    sctx.fillRect(-r - 3, -r * 0.4, 4, r * 0.8);
  });
  ctx.restore();
}

function drawMartialGlove(ctx, x, y, color, skin) {
  ctx.save();
  ctx.translate(x, y);
  stampSprite(ctx, `mglove_${color}_${skin}`, 32, 32, 16, 16, (sctx) => {
    const g = sctx.createRadialGradient(2, -3, 2, 0, 0, 11);
    g.addColorStop(0, shadeHex(color, 40)); g.addColorStop(0.65, color); g.addColorStop(1, shadeHex(color, -45));
    sctx.fillStyle = g; sctx.strokeStyle = "#161925"; sctx.lineWidth = 1.6;
    sctx.beginPath(); sctx.ellipse(1, 0, 10.5, 9, 0, 0, Math.PI * 2); sctx.fill(); sctx.stroke();
    sctx.fillStyle = skin;
    sctx.beginPath(); sctx.arc(7, 2, 3.2, 0, Math.PI * 2); sctx.fill();
  });
  ctx.restore();
}

function drawBareFoot(ctx, x, y, skin, skinDark, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = skin;
  ctx.strokeStyle = "#161925";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-8, -5);
  ctx.quadraticCurveTo(4, -7, 15, -1);
  ctx.quadraticCurveTo(16, 4, 10, 4);
  ctx.lineTo(-9, 4);
  ctx.quadraticCurveTo(-12, 0, -8, -5);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

/* =========================================================================
 * 1. KARATE (류 — 근육질 정통 가라데 무도가, 도복 주름·검은띠·머리띠)
 * ========================================================================= */
function drawKarate(ctx, f, pal, timeSec) {
  const breath = Math.sin(timeSec * 5 + f.slotIndex) * 2.8;
  const p = f.stateProgress || 0;
  let torsoLean = 0.07;
  let hipY = -72 + breath * 0.4;
  let fHand = { x: 28, y: -106 + breath };
  let bHand = { x: -16, y: -102 + breath };
  let fFoot = { x: 28, y: -4 };
  let bFoot = { x: -28, y: -4 };
  let headOff = { x: 4, y: -140 + breath * 0.5 };

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      const ext = p < 0.28 ? p / 0.28 : (p < 0.62 ? 1 : 1 - (p - 0.62) / 0.38);
      torsoLean = 0.24 * ext;
      fHand = { x: 28 + 60 * ext, y: -112 };
      bHand = { x: -24, y: -102 };
      fFoot = { x: 36, y: -4 };
    } else if (f.moveType === "kick") {
      const ext = p < 0.32 ? p / 0.32 : (p < 0.66 ? 1 : 1 - (p - 0.66) / 0.34);
      torsoLean = -0.34 * ext;
      hipY = -78;
      fFoot = { x: 26 + 72 * ext, y: -98 * ext };
      bFoot = { x: -16, y: -4 };
      fHand = { x: -22, y: -106 };
      bHand = { x: 14, y: -92 };
      headOff = { x: -18 * ext, y: -136 };
    } else if (f.moveType === "hadoken") {
      const push = p < 0.4 ? -1 + (p / 0.4) * 0.2 : Math.min(1, (p - 0.4) / 0.22);
      torsoLean = push > 0 ? 0.28 : -0.1;
      fHand = { x: push > 0 ? 62 : -18, y: -100 };
      bHand = { x: push > 0 ? 52 : -26, y: -92 };
      fFoot = { x: 36, y: -4 };
      bFoot = { x: -34, y: -4 };
      if (p < 0.55) {
        const eg = ctx.createRadialGradient(fHand.x + 6, fHand.y + 4, 2, fHand.x + 6, fHand.y + 4, 16 + p * 14);
        eg.addColorStop(0, "#fff");
        eg.addColorStop(0.5, pal.energy);
        eg.addColorStop(1, "rgba(0,210,255,0)");
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.arc(fHand.x + 6, fHand.y + 4, 16 + p * 14, 0, Math.PI * 2); ctx.fill();
      }
    } else if (f.moveType === "super") {
      const blast = p > 0.32;
      torsoLean = blast ? 0.35 : -0.18;
      fHand = { x: blast ? 70 : -22, y: -104 };
      bHand = { x: blast ? 60 : -30, y: -94 };
      fFoot = { x: 42, y: -4 };
      bFoot = { x: -40, y: -4 };
      headOff = { x: blast ? 16 : -6, y: -136 };
    }
  } else if (f.state === "Guard") {
    torsoLean = -0.12; hipY = -66;
    fHand = { x: 24, y: -118 }; bHand = { x: 14, y: -102 };
    fFoot = { x: 20, y: -4 }; bFoot = { x: -32, y: -4 };
  } else if (f.state === "Dodge") {
    const dashDir = f.dodgeDir * f.facing;
    torsoLean = dashDir * 0.36; hipY = -58;
    fHand = { x: 30, y: -86 }; bHand = { x: -24, y: -88 };
    fFoot = { x: 38, y: -8 }; bFoot = { x: -40, y: -4 };
    headOff = { x: dashDir * 14, y: -124 };
  } else if (f.state === "Hitstun") {
    torsoLean = -0.4; hipY = -72;
    fHand = { x: -10, y: -124 }; bHand = { x: -30, y: -106 };
    headOff = { x: -20, y: -132 };
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48); torsoLean = 0;
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const giBase = isTeleFlash ? "#ff6b6b" : pal.primary;
  const giLight = shadeHex(giBase, 24);
  const giDark = isTeleFlash ? "#c0392b" : pal.secondary;
  const skin = f.state === "Hitstun" && Math.sin(timeSec * 60) > 0 ? "#ffffff" : pal.skin;
  const skinLight = shadeHex(skin, 26);
  const skinDark = shadeHex(skin, -36);

  // Back Leg (2-Bone IK!)
  const bKnee = solveIK(-8, hipY, bFoot.x, bFoot.y, 40, 38, -1);
  drawSculptedSegment(ctx, -8, hipY, bKnee.x, bKnee.y, 12, 9.5, giBase, giDark, shadeHex(giDark, -24));
  drawSculptedSegment(ctx, bKnee.x, bKnee.y, bFoot.x, bFoot.y - 4, 9.5, 7.5, giBase, giDark, shadeHex(giDark, -28));
  drawBareFoot(ctx, bFoot.x, bFoot.y, skin, skinDark);

  // Back Arm (2-Bone IK!)
  const bSh = { x: -8, y: hipY - 46 };
  const bEl = solveIK(bSh.x, bSh.y, bHand.x, bHand.y, 28, 28, 1);
  drawSculptedSegment(ctx, bSh.x, bSh.y, bEl.x, bEl.y, 9, 7.5, skinLight, skin, skinDark);
  drawSculptedSegment(ctx, bEl.x, bEl.y, bHand.x, bHand.y, 7.5, 6.2, skinLight, skin, skinDark);
  drawMartialGlove(ctx, bHand.x, bHand.y, pal.glove, skin);

  // Front Leg (2-Bone IK!)
  const fKnee = solveIK(8, hipY, fFoot.x, fFoot.y, 41, 39, -1);
  drawSculptedSegment(ctx, 8, hipY, fKnee.x, fKnee.y, 13, 10.5, giLight, giBase, giDark);
  drawSculptedSegment(ctx, fKnee.x, fKnee.y, fFoot.x, fFoot.y - 4, 10.5, 8, giLight, giBase, giDark);
  drawBareFoot(ctx, fFoot.x, fFoot.y, skin, skinDark, f.moveType === "kick" ? -0.35 : 0);

  // Sculpted Gi Torso (Broad athletic shoulders + folds + knotted black belt)
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoLean);
  const tGrad = ctx.createLinearGradient(-22, -52, 24, 6);
  tGrad.addColorStop(0, giLight);
  tGrad.addColorStop(0.55, giBase);
  tGrad.addColorStop(1, giDark);
  ctx.fillStyle = tGrad;
  ctx.strokeStyle = "#161925";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-18, 8);
  ctx.lineTo(-24, -52);
  ctx.quadraticCurveTo(0, -58, 24, -52);
  ctx.lineTo(19, 8);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Exposed Sculpted Chest V-neck
  const chGrad = ctx.createLinearGradient(-4, -52, 10, -24);
  chGrad.addColorStop(0, skinLight);
  chGrad.addColorStop(1, skinDark);
  ctx.fillStyle = chGrad;
  ctx.beginPath();
  ctx.moveTo(-7, -52); ctx.lineTo(11, -52); ctx.lineTo(4, -24); ctx.closePath();
  ctx.fill();

  // Crisp Gi Lapel Collar & Fabric Folds
  ctx.strokeStyle = "#161925"; ctx.lineWidth = 2;
  ctx.fillStyle = giLight;
  ctx.beginPath();
  ctx.moveTo(-12, -52); ctx.lineTo(-5, -52); ctx.lineTo(8, -12); ctx.lineTo(1, -12); ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Obi Black Belt + Knot + Fluttering Ends
  const bWave = Math.sin(timeSec * 9.5) * 6;
  ctx.fillStyle = "#1a1d29";
  ctx.strokeStyle = "#090b10";
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, -20, -10, 40, 10, 3);
  ctx.fill(); ctx.stroke();
  // Knot
  ctx.beginPath(); ctx.ellipse(4, -5, 6.5, 5.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "#1a1d29"; ctx.lineWidth = 5.5; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(6, -1); ctx.quadraticCurveTo(16 + bWave, 15, 20 + bWave, 27);
  ctx.moveTo(1, -1); ctx.quadraticCurveTo(-7 + bWave * 0.6, 17, -4 + bWave, 29);
  ctx.stroke();
  ctx.restore();

  // Sculpted Realistic Head + Headband
  ctx.save();
  ctx.translate(headOff.x, headOff.y);
  drawRealisticFace(ctx, {
    skin, skinLight, skinDark,
    hair: pal.hair, hairLight: shadeHex(pal.hair, 45),
    headbandColor: pal.accent, timeSec, hairStyle: "spiky",
    intense: f.state === "Attack"
  });
  ctx.restore();

  // Front Muscular Arm (2-Bone IK + Deltoid Cap)
  const fSh = { x: 10, y: hipY - 45 };
  const fEl = solveIK(fSh.x, fSh.y, fHand.x, fHand.y, 29, 29, 1);
  // Torn Gi Sleeve shoulder cap
  ctx.fillStyle = giBase; ctx.strokeStyle = "#161925"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(fSh.x, fSh.y, 11, 9, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  drawSculptedSegment(ctx, fSh.x, fSh.y, fEl.x, fEl.y, 9.5, 8, skinLight, skin, skinDark);
  drawSculptedSegment(ctx, fEl.x, fEl.y, fHand.x, fHand.y, 8, 6.6, skinLight, skin, skinDark);
  drawMartialGlove(ctx, fHand.x, fHand.y, pal.glove, skin);

  // Karate Attack VFX
  if (f.state === "Attack" && p > 0.22 && p < 0.78) {
    if (f.moveType === "jab") {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.9)"; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fHand.x - 46, fHand.y - 6); ctx.lineTo(fHand.x + 18, fHand.y);
      ctx.moveTo(fHand.x - 38, fHand.y + 8); ctx.lineTo(fHand.x + 12, fHand.y + 4);
      ctx.stroke();
    } else if (f.moveType === "kick") {
      ctx.strokeStyle = "rgba(255, 211, 42, 0.9)"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(10, -76, 82, -0.78, 0.38); ctx.stroke();
    } else if (f.moveType === "super" && p > 0.34) {
      const beamW = 390 * Math.min(1, (p - 0.34) / 0.22);
      const beamH = 46 + Math.sin(timeSec * 50) * 8;
      const bGrad = ctx.createLinearGradient(fHand.x, fHand.y - beamH, fHand.x, fHand.y + beamH);
      bGrad.addColorStop(0, "rgba(255, 71, 87, 0)");
      bGrad.addColorStop(0.22, "rgba(255, 165, 2, 0.94)");
      bGrad.addColorStop(0.5, "#ffffff");
      bGrad.addColorStop(0.78, "rgba(255, 165, 2, 0.94)");
      bGrad.addColorStop(1, "rgba(255, 71, 87, 0)");
      ctx.fillStyle = bGrad;
      ctx.fillRect(fHand.x + 6, fHand.y - beamH, beamW, beamH * 2);
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(fHand.x + 10, fHand.y, beamH * 0.72, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/* =========================================================================
 * 2. BOXING (아이언 — 헤비급 챔피언, 해부학적 근육·광택 가죽 글러브·어퍼컷·연타)
 * ========================================================================= */
function drawBoxer(ctx, f, pal, timeSec) {
  const bounce = Math.abs(Math.sin(timeSec * 9 + f.slotIndex)) * 6;
  const p = f.stateProgress || 0;
  let torsoLean = 0.14;
  let hipY = -72 - bounce * 0.4;
  let fHand = { x: 28, y: -122 - bounce * 0.5 };
  let bHand = { x: 8, y: -116 - bounce * 0.5 };
  let fFoot = { x: 28, y: -4 };
  let bFoot = { x: -26, y: -4 };
  let headOff = { x: 8, y: -140 - bounce * 0.4 };

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      const isSecond = p > 0.45;
      const ext = Math.sin((isSecond ? (p - 0.45) / 0.55 : p / 0.45) * Math.PI);
      torsoLean = 0.28 * ext;
      if (!isSecond) {
        fHand = { x: 28 + 66 * ext, y: -118 };
        bHand = { x: 6, y: -120 };
      } else {
        fHand = { x: 14, y: -120 };
        bHand = { x: 18 + 72 * ext, y: -112 };
      }
    } else if (f.moveType === "kick") {
      const rise = p < 0.35 ? 0 : Math.min(1, (p - 0.35) / 0.25);
      const crouch = p < 0.35 ? p / 0.35 : 0;
      hipY = -72 + crouch * 18 - rise * 22;
      torsoLean = crouch > 0 ? 0.25 : -0.18 * rise;
      fHand = { x: 28 + 26 * rise, y: crouch > 0 ? -80 : -168 * rise - 92 * (1 - rise) };
      bHand = { x: -16, y: -102 };
      headOff = { x: 6, y: hipY - 66 };
    } else if (f.moveType === "hadoken") {
      const swing = Math.sin(p * Math.PI);
      torsoLean = 0.38 * swing;
      hipY = -64;
      fHand = { x: 24 + 70 * swing, y: -106 + Math.sin(p * Math.PI * 2) * 14 };
      bHand = { x: -12, y: -110 };
    } else if (f.moveType === "super") {
      const rapid = Math.sin(timeSec * 65);
      torsoLean = 0.32;
      fHand = { x: 52 + rapid * 34, y: -116 + Math.cos(timeSec * 52) * 14 };
      bHand = { x: 46 - rapid * 34, y: -104 - Math.cos(timeSec * 52) * 14 };
    }
  } else if (f.state === "Guard") {
    torsoLean = 0.1; hipY = -64;
    fHand = { x: 20, y: -130 }; bHand = { x: 8, y: -128 };
  } else if (f.state === "Dodge") {
    const d = f.dodgeDir * f.facing;
    torsoLean = d * 0.45; hipY = -50;
    headOff = { x: d * 18, y: -106 };
    fHand = { x: 22, y: -96 }; bHand = { x: 0, y: -94 };
  } else if (f.state === "Hitstun") {
    torsoLean = -0.4; hipY = -70;
    fHand = { x: -10, y: -132 }; bHand = { x: -24, y: -112 };
    headOff = { x: -18, y: -132 };
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const skin = f.state === "Hitstun" && Math.sin(timeSec * 60) > 0 ? "#ffffff" : pal.skin;
  const skinLight = shadeHex(skin, 30);
  const skinDark = shadeHex(skin, -42);
  const trunk = isTeleFlash ? "#ff4757" : pal.primary;

  // Athletic Legs + Laced High-Top Boxing Boots
  const bKnee = solveIK(-8, hipY, bFoot.x, bFoot.y, 40, 38, -1);
  drawSculptedSegment(ctx, -8, hipY, bKnee.x, bKnee.y, 12, 9, skin, skinDark, shadeHex(skinDark, -18));
  drawSculptedSegment(ctx, bKnee.x, bKnee.y, bFoot.x, bFoot.y - 14, 9, 7, skin, skinDark, shadeHex(skinDark, -22));
  drawBoxingBoot(ctx, bFoot.x, bFoot.y, pal.secondary, pal.accent);

  const fKnee = solveIK(9, hipY, fFoot.x, fFoot.y, 41, 39, -1);
  drawSculptedSegment(ctx, 9, hipY, fKnee.x, fKnee.y, 13, 9.5, skinLight, skin, skinDark);
  drawSculptedSegment(ctx, fKnee.x, fKnee.y, fFoot.x, fFoot.y - 14, 9.5, 7.2, skinLight, skin, skinDark);
  drawBoxingBoot(ctx, fFoot.x, fFoot.y, pal.secondary, pal.accent);

  // Back Muscular Arm + Glossy Glove
  const bSh = { x: -8, y: hipY - 46 };
  const bEl = solveIK(bSh.x, bSh.y, bHand.x, bHand.y, 28, 28, 1);
  drawSculptedSegment(ctx, bSh.x, bSh.y, bEl.x, bEl.y, 10, 8.5, skin, skinDark, shadeHex(skinDark, -18));
  drawSculptedSegment(ctx, bEl.x, bEl.y, bHand.x, bHand.y, 8.5, 7, skin, skinDark, shadeHex(skinDark, -18));
  drawLeatherBoxingGlove(ctx, bHand.x, bHand.y, pal.glove, pal.accent, 14.5);

  // Sculpted Muscular Torso (Pectorals, Abs, Satin Boxing Trunks)
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoLean);
  const chestG = ctx.createLinearGradient(-22, -54, 24, 0);
  chestG.addColorStop(0, skinLight);
  chestG.addColorStop(0.55, skin);
  chestG.addColorStop(1, skinDark);
  ctx.fillStyle = chestG;
  ctx.strokeStyle = "#161925";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-18, -6);
  ctx.lineTo(-27, -50);
  ctx.quadraticCurveTo(0, -60, 27, -50);
  ctx.lineTo(18, -6);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Pectoral & Ab Definition Lines
  ctx.strokeStyle = "rgba(40, 20, 10, 0.34)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-14, -34); ctx.quadraticCurveTo(0, -28, 16, -34);
  ctx.moveTo(2, -32); ctx.lineTo(1, -12);
  ctx.moveTo(-8, -22); ctx.lineTo(10, -22);
  ctx.stroke();

  // Satin Championship Trunks + Gold Belt Waistband
  const trG = ctx.createLinearGradient(-22, -10, 22, 18);
  trG.addColorStop(0, shadeHex(trunk, 32));
  trG.addColorStop(0.5, trunk);
  trG.addColorStop(1, shadeHex(trunk, -44));
  ctx.fillStyle = trG;
  ctx.strokeStyle = "#161925";
  ctx.lineWidth = 1.8;
  drawRoundedRect(ctx, -21, -10, 42, 27, 4);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.accent;
  ctx.fillRect(-21, -10, 42, 7.5);
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.fillRect(-20, 11, 40, 3);
  ctx.restore();

  // Head
  ctx.save();
  ctx.translate(headOff.x, headOff.y);
  drawRealisticFace(ctx, {
    skin, skinLight, skinDark,
    hair: pal.hair, hairLight: "#555",
    hairStyle: "flatTop", intense: f.state === "Attack"
  });
  ctx.restore();

  // Front Sculpted Arm + Heavyweight Leather Glove
  const fSh = { x: 11, y: hipY - 46 };
  const fEl = solveIK(fSh.x, fSh.y, fHand.x, fHand.y, 29, 29, 1);
  drawSculptedSegment(ctx, fSh.x, fSh.y, fEl.x, fEl.y, 11, 9, skinLight, skin, skinDark);
  drawSculptedSegment(ctx, fEl.x, fEl.y, fHand.x, fHand.y, 9, 7.5, skinLight, skin, skinDark);
  drawLeatherBoxingGlove(ctx, fHand.x, fHand.y, pal.glove, pal.accent, 16);

  // Boxing VFX
  if (f.state === "Attack") {
    if (f.moveType === "jab" && p > 0.15 && p < 0.85) {
      ctx.strokeStyle = "rgba(255, 234, 167, 0.9)"; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(32, -118); ctx.lineTo(100, -116);
      ctx.moveTo(28, -106); ctx.lineTo(90, -108);
      ctx.stroke();
    } else if (f.moveType === "kick" && p > 0.34 && p < 0.82) {
      const g = ctx.createLinearGradient(25, -50, 58, -195);
      g.addColorStop(0, "rgba(255, 71, 87, 0.2)");
      g.addColorStop(0.5, "rgba(255, 165, 2, 0.95)");
      g.addColorStop(1, "#ffffff");
      ctx.strokeStyle = g;
      ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(24, -115, 62, 0.4, -1.65, true); ctx.stroke();
    } else if (f.moveType === "super" && p > 0.18 && p < 0.86) {
      for (let i = 0; i < 7; i++) {
        const px = 68 + ((i * 29 + Math.floor(timeSec * 380)) % 150);
        const py = -142 + (i % 4) * 20 + Math.sin(timeSec * 50 + i) * 6;
        ctx.save();
        ctx.globalAlpha = 0.72;
        drawLeatherBoxingGlove(ctx, px, py, i % 2 === 0 ? "#ff9f43" : "#ff4757", "#fff", 14);
        ctx.restore();
      }
    }
  }
}

function drawBoxingBoot(ctx, x, y, color, trim) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = "#121520";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-9, -20);
  ctx.lineTo(7, -20);
  ctx.lineTo(9, -6);
  ctx.lineTo(18, -3);
  ctx.lineTo(18, 3);
  ctx.lineTo(-10, 3);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = trim;
  ctx.fillRect(-8, -19, 15, 3.5);
  ctx.restore();
}

/* =========================================================================
 * 3. TAEKWONDO (태양 — 날렵한 국가대표 사범, V넥 도복 + 발등보호대 + 회전발차기)
 * ========================================================================= */
function drawTaekwondo(ctx, f, pal, timeSec) {
  const step = Math.sin(timeSec * 7.5 + f.slotIndex) * 4;
  const p = f.stateProgress || 0;
  let torsoLean = 0.05;
  let liftY = 0;
  let spinRot = 0;
  let hipY = -74 + step * 0.4;
  let fHand = { x: 24, y: -102 + step };
  let bHand = { x: -16, y: -106 - step };
  let fFoot = { x: 30, y: -4 };
  let bFoot = { x: -26, y: -4 };
  let headOff = { x: 4, y: -142 + step * 0.4 };

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      const ext = Math.sin(p * Math.PI);
      torsoLean = -0.22 * ext;
      fFoot = { x: 30 + 72 * ext, y: -82 * ext };
      bFoot = { x: -18, y: -4 };
    } else if (f.moveType === "kick") {
      const air = Math.sin(p * Math.PI);
      liftY = -48 * air;
      spinRot = p * Math.PI * 2;
      fFoot = { x: 82, y: -92 };
      bFoot = { x: -34, y: -24 };
      fHand = { x: -24, y: -108 };
      bHand = { x: 24, y: -104 };
    } else if (f.moveType === "hadoken") {
      const ext = Math.sin(p * Math.PI);
      torsoLean = -0.28 * ext;
      fFoot = { x: 32 + 70 * ext, y: -104 * ext };
      bFoot = { x: -20, y: -4 };
    } else if (f.moveType === "super") {
      const air = Math.sin(p * Math.PI);
      liftY = -66 * air;
      spinRot = p * Math.PI * 6;
      fFoot = { x: 86, y: -76 };
      bFoot = { x: -45, y: -42 };
    }
  } else if (f.state === "Guard") {
    torsoLean = -0.1; hipY = -68;
    fHand = { x: 24, y: -122 }; bHand = { x: 8, y: -98 };
  } else if (f.state === "Dodge") {
    const air = Math.sin(p * Math.PI);
    liftY = -30 * air;
    torsoLean = f.dodgeDir * f.facing * 0.24;
  } else if (f.state === "Hitstun") {
    torsoLean = -0.4; headOff = { x: -18, y: -132 };
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
  }

  ctx.save();
  ctx.translate(0, liftY);
  if (spinRot !== 0) {
    ctx.translate(0, -82);
    ctx.rotate(spinRot);
    ctx.translate(0, 82);
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const dobok = isTeleFlash ? "#ff6b6b" : pal.primary;
  const dobokDark = isTeleFlash ? "#c0392b" : "#ced6e0";
  const skin = f.state === "Hitstun" && Math.sin(timeSec * 60) > 0 ? "#ffffff" : pal.skin;
  const skinLight = shadeHex(skin, 24);
  const skinDark = shadeHex(skin, -36);

  // Back Leg + Foot Protector
  const bKnee = solveIK(-6, hipY, bFoot.x, bFoot.y, 42, 40, -1);
  drawSculptedSegment(ctx, -6, hipY, bKnee.x, bKnee.y, 11.5, 9, dobok, dobokDark, "#a4b0be");
  drawSculptedSegment(ctx, bKnee.x, bKnee.y, bFoot.x, bFoot.y - 4, 9, 7.2, dobok, dobokDark, "#a4b0be");
  drawBareFoot(ctx, bFoot.x, bFoot.y, pal.accent, shadeHex(pal.accent, -45));

  // Front Leg + Instep Guard
  const fKnee = solveIK(8, hipY, fFoot.x, fFoot.y, 43, 41, -1);
  drawSculptedSegment(ctx, 8, hipY, fKnee.x, fKnee.y, 12, 9.5, "#ffffff", dobok, dobokDark);
  drawSculptedSegment(ctx, fKnee.x, fKnee.y, fFoot.x, fFoot.y - 4, 9.5, 7.5, "#ffffff", dobok, dobokDark);
  drawBareFoot(ctx, fFoot.x, fFoot.y, pal.accent, shadeHex(pal.accent, -45), f.state === "Attack" ? -0.3 : 0);

  // Back Arm
  const bSh = { x: -6, y: hipY - 46 };
  const bEl = solveIK(bSh.x, bSh.y, bHand.x, bHand.y, 27, 26, 1);
  drawSculptedSegment(ctx, bSh.x, bSh.y, bEl.x, bEl.y, 8.5, 7.2, dobok, dobokDark, "#a4b0be");
  drawSculptedSegment(ctx, bEl.x, bEl.y, bHand.x, bHand.y, 7.2, 5.8, dobok, dobokDark, "#a4b0be");
  ctx.fillStyle = skin; ctx.strokeStyle = "#161925"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(bHand.x, bHand.y, 6.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Sleek V-Neck Dobok Torso
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoLean);
  const dGrad = ctx.createLinearGradient(-20, -52, 22, 8);
  dGrad.addColorStop(0, "#ffffff");
  dGrad.addColorStop(0.6, dobok);
  dGrad.addColorStop(1, dobokDark);
  ctx.fillStyle = dGrad;
  ctx.strokeStyle = "#161925"; ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-18, 10); ctx.lineTo(-22, -52); ctx.quadraticCurveTo(0, -56, 22, -52); ctx.lineTo(18, 10);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // Iconic Black V-Collar
  ctx.strokeStyle = pal.secondary; ctx.lineWidth = 6; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(-11, -52); ctx.lineTo(2, -26); ctx.lineTo(14, -52); ctx.stroke();

  // Chest Accent Stripe & Black Belt
  ctx.fillStyle = pal.accent;
  ctx.fillRect(-19, -20, 38, 4);
  ctx.fillStyle = "#151822";
  drawRoundedRect(ctx, -20, -9, 40, 9, 2);
  ctx.fill();
  ctx.restore();

  // Head
  ctx.save();
  ctx.translate(headOff.x, headOff.y);
  drawRealisticFace(ctx, {
    skin, skinLight, skinDark,
    hair: pal.hair, hairLight: "#576574",
    hairStyle: "swept", intense: f.state === "Attack"
  });
  ctx.restore();

  // Front Arm
  const fSh = { x: 9, y: hipY - 46 };
  const fEl = solveIK(fSh.x, fSh.y, fHand.x, fHand.y, 28, 27, 1);
  drawSculptedSegment(ctx, fSh.x, fSh.y, fEl.x, fEl.y, 9, 7.5, "#ffffff", dobok, dobokDark);
  drawSculptedSegment(ctx, fEl.x, fEl.y, fHand.x, fHand.y, 7.5, 6, "#ffffff", dobok, dobokDark);
  ctx.fillStyle = skin; ctx.strokeStyle = "#161925"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(fHand.x, fHand.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  ctx.restore();

  // Taekwondo Wind VFX
  if (f.state === "Attack") {
    if (f.moveType === "jab" && p > 0.2 && p < 0.75) {
      ctx.strokeStyle = pal.energy; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(16, -70, 76, -0.5, 0.35); ctx.stroke();
    } else if (f.moveType === "kick" && p > 0.2 && p < 0.85) {
      ctx.strokeStyle = "rgba(24, 220, 255, 0.9)"; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.ellipse(25, -98 + liftY, 96, 28, -0.18, 0, Math.PI * 2); ctx.stroke();
    } else if (f.moveType === "super" && p > 0.15 && p < 0.88) {
      for (let i = 0; i < 6; i++) {
        const y = -18 - i * 33;
        const rx = 46 + i * 16 + Math.sin(timeSec * 30 + i) * 10;
        ctx.strokeStyle = i % 2 === 0 ? "rgba(24, 220, 255, 0.85)" : "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(25, y, rx, 14, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }
}

/* =========================================================================
 * 4. WIZARD (아르카나 — 대마도사, 다층 벨벳 로브·금장 자수·부유 크리스탈 지팡이)
 * ========================================================================= */
function drawWizard(ctx, f, pal, timeSec) {
  const hover = Math.sin(timeSec * 3.8 + f.slotIndex) * 5;
  const p = f.stateProgress || 0;
  let liftY = hover - 6;
  let staffAngle = 0.22;

  if (f.state === "Attack") {
    if (f.moveType === "jab") staffAngle = 0.22 + Math.sin(p * Math.PI) * 1.15;
    else if (f.moveType === "kick") { staffAngle = -0.45; liftY -= 14 * Math.sin(p * Math.PI); }
    else if (f.moveType === "hadoken") staffAngle = 1.25;
    else if (f.moveType === "super") {
      liftY = -52 * Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5);
      staffAngle = -0.22;
    }
  } else if (f.state === "Hitstun") {
    ctx.rotate(-0.24);
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const robe = isTeleFlash ? "#ff4757" : pal.primary;
  const robeDark = isTeleFlash ? "#c0392b" : pal.secondary;
  const skin = pal.skin;

  ctx.save();
  ctx.translate(0, liftY);

  // Flowing Starlight Cloak with layered shadow
  const capeWave = Math.sin(timeSec * 6.5) * 9;
  const capeG = ctx.createLinearGradient(-46, -120, 12, -8);
  capeG.addColorStop(0, robeDark);
  capeG.addColorStop(1, shadeHex(robeDark, -32));
  ctx.fillStyle = capeG;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-12, -122);
  ctx.quadraticCurveTo(-52 + capeWave, -64, -40 + capeWave, -6);
  ctx.lineTo(14, -10);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Layered Archmage Robe + Gold Arcane Trim
  const rGrad = ctx.createLinearGradient(-22, -118, 28, -4);
  rGrad.addColorStop(0, shadeHex(robe, 36));
  rGrad.addColorStop(0.55, robe);
  rGrad.addColorStop(1, robeDark);
  ctx.fillStyle = rGrad;
  ctx.strokeStyle = "#121520";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-19, -118);
  ctx.lineTo(19, -118);
  ctx.lineTo(31, -4);
  ctx.quadraticCurveTo(0, 3, -29, -4);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Gold Center Tabard & Emblem
  ctx.fillStyle = robeDark;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-7, -114); ctx.lineTo(11, -114); ctx.lineTo(14, -6); ctx.lineTo(-10, -6);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Armored Shoulder Mantle
  ctx.fillStyle = shadeHex(robe, 20);
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -116, 26, 10, 0, Math.PI, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Sculpted Face + Luminous Mystic Eyes + Silver Hair
  ctx.save();
  ctx.translate(2, -135);
  drawRealisticFace(ctx, {
    skin, skinLight: shadeHex(skin, 22), skinDark: shadeHex(skin, -30),
    hair: pal.hair, hairLight: "#ffffff",
    eyeColor: "#00f5ff", hairStyle: "swept", intense: f.state === "Attack"
  });
  ctx.restore();

  // Ornate Archmage Pointed Hat with Curved Tip & Gem Clasp
  const hatG = ctx.createLinearGradient(-28, -195, 22, -142);
  hatG.addColorStop(0, shadeHex(robe, 30));
  hatG.addColorStop(1, robeDark);
  ctx.fillStyle = hatG;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, -146, 34, 8, -0.06, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-20, -147);
  ctx.quadraticCurveTo(-18, -176, -24, -192);
  ctx.quadraticCurveTo(0, -182, 20, -147);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Hat Gem
  ctx.fillStyle = "#00f5ff";
  ctx.beginPath(); ctx.arc(10, -152, 4, 0, Math.PI * 2); ctx.fill();

  // Ornate Staff with Faceted Levitating Crystal
  ctx.save();
  ctx.translate(24, -96);
  ctx.rotate(staffAngle);
  ctx.strokeStyle = "#5c3614";
  ctx.lineWidth = 6.5;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 54); ctx.lineTo(0, -64); ctx.stroke();
  // Gold crescent cradle
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -76, 13, 0.4, Math.PI - 0.4); ctx.stroke();
  // Faceted Crystal Orb
  const cPulse = 1 + Math.sin(timeSec * 8) * 0.1;
  const orbGrad = ctx.createRadialGradient(0, -78, 2, 0, -78, 17 * cPulse);
  orbGrad.addColorStop(0, "#ffffff");
  orbGrad.addColorStop(0.45, pal.energy);
  orbGrad.addColorStop(1, "rgba(162, 155, 254, 0)");
  ctx.fillStyle = orbGrad;
  ctx.beginPath(); ctx.arc(0, -78, 17 * cPulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, -88); ctx.lineTo(6, -78); ctx.lineTo(0, -68); ctx.lineTo(-6, -78); ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // Wizard Spell VFX
  if (f.state === "Attack") {
    if (f.moveType === "jab" && p > 0.25 && p < 0.78) {
      const bx = 98, by = -100;
      const g = ctx.createRadialGradient(bx, by, 5, bx, by, 50);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.45, pal.energy);
      g.addColorStop(1, "rgba(162, 155, 254, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by, 50, 0, Math.PI * 2); ctx.fill();
    } else if (f.moveType === "kick" && p > 0.28 && p < 0.85) {
      const tx = 185;
      ctx.save();
      ctx.strokeStyle = "rgba(0, 245, 255, 0.42)";
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(tx - 10, -340); ctx.lineTo(tx + 18, -240);
      ctx.lineTo(tx - 16, -155); ctx.lineTo(tx + 14, -75); ctx.lineTo(tx, 0);
      ctx.stroke();
      ctx.strokeStyle = "#fff200";
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "rgba(255, 242, 0, 0.5)";
      ctx.beginPath(); ctx.ellipse(tx, 0, 50, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (f.moveType === "super" && p > 0.22) {
      for (let i = 0; i < 4; i++) {
        const mp = (p - 0.22 - i * 0.1) * 2.2;
        if (mp < 0 || mp > 1.2) continue;
        const t = Math.min(1, mp);
        const mx = 70 + i * 95 + t * 45;
        const my = -360 + t * 355;
        const tg = ctx.createLinearGradient(mx - 40, my - 90, mx, my);
        tg.addColorStop(0, "rgba(255, 71, 87, 0)");
        tg.addColorStop(1, "rgba(255, 165, 2, 0.95)");
        ctx.strokeStyle = tg; ctx.lineWidth = 26;
        ctx.beginPath(); ctx.moveTo(mx - 42, my - 96); ctx.lineTo(mx, my); ctx.stroke();
        ctx.fillStyle = "#ff4757"; ctx.beginPath(); ctx.arc(mx, my, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff200"; ctx.beginPath(); ctx.arc(mx + 4, my + 4, 11, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

/* =========================================================================
 * 5. KANGAROO (루 — 사실적 근육질 아웃백 캥거루, 해부학적 뒷다리·꼬리 지탱 양발킥)
 * ========================================================================= */
function drawKangaroo(ctx, f, pal, timeSec) {
  const hop = Math.abs(Math.sin(timeSec * 6.5 + f.slotIndex)) * 6;
  const p = f.stateProgress || 0;
  let bodyLiftY = -hop;
  let bodyRot = 0.08;
  let tailPlant = false;
  let kickExt = 0;
  let fHand = { x: 30, y: -104 };
  let bHand = { x: 10, y: -100 };

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      const punch = Math.sin(p * Math.PI * 2);
      fHand = { x: 28 + Math.max(0, punch) * 60, y: -106 };
      bHand = { x: 16 + Math.max(0, -punch) * 60, y: -100 };
      bodyRot = 0.2;
    } else if (f.moveType === "kick") {
      tailPlant = true;
      kickExt = p < 0.3 ? p / 0.3 : (p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3);
      bodyLiftY = -36 * kickExt;
      bodyRot = -0.34 * kickExt;
      fHand = { x: -8, y: -120 };
      bHand = { x: -20, y: -110 };
    } else if (f.moveType === "hadoken") {
      const ext = Math.sin(p * Math.PI);
      fHand = { x: 24 + 48 * ext, y: -112 };
      bodyRot = 0.24 * ext;
    } else if (f.moveType === "super") {
      const arc = Math.sin(p * Math.PI);
      bodyLiftY = -138 * arc;
      kickExt = p > 0.35 ? 1 : 0;
      bodyRot = p < 0.5 ? -0.3 : 0.35;
    }
  } else if (f.state === "Guard") {
    bodyLiftY = 6; bodyRot = -0.1;
    fHand = { x: 26, y: -116 }; bHand = { x: 14, y: -112 };
  } else if (f.state === "Dodge") {
    bodyLiftY = -50 * Math.sin(p * Math.PI);
    bodyRot = f.dodgeDir * f.facing * 0.22;
  } else if (f.state === "Hitstun") {
    bodyRot = -0.4;
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const fur = isTeleFlash ? "#ff6b6b" : pal.primary;
  const furLight = shadeHex(fur, 34);
  const furDark = isTeleFlash ? "#c0392b" : pal.secondary;
  const belly = pal.accent;

  ctx.save();
  ctx.translate(0, bodyLiftY);

  // Thick Sculpted Muscular Kangaroo Tail
  ctx.save();
  ctx.fillStyle = furDark;
  ctx.strokeStyle = "#1a1410";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-10, -52);
  if (tailPlant) {
    ctx.quadraticCurveTo(-52, -32, -26, -bodyLiftY - 2);
    ctx.lineTo(-14, -bodyLiftY - 2);
    ctx.quadraticCurveTo(-34, -28, -4, -64);
  } else {
    const wag = Math.sin(timeSec * 6) * 8;
    ctx.quadraticCurveTo(-52, -38 + wag, -74, -14 + wag);
    ctx.quadraticCurveTo(-52, -16 + wag, -6, -66);
  }
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();

  // Powerful Bent Marsupial Hind Legs
  if (kickExt > 0.05) {
    const kx = 28 + 80 * kickExt;
    const ky = -56 - 24 * kickExt;
    drawSculptedSegment(ctx, -6, -58, 26, -46, 16, 11, fur, furDark, shadeHex(furDark, -20));
    drawSculptedSegment(ctx, 26, -46, kx - 8, ky + 10, 10, 7, fur, furDark, shadeHex(furDark, -20));
    drawSculptedSegment(ctx, 4, -54, 36, -50, 17, 11.5, furLight, fur, furDark);
    drawSculptedSegment(ctx, 36, -50, kx, ky, 10.5, 7.2, furLight, fur, furDark);
    // Long clawed kangaroo feet
    ctx.fillStyle = furDark; ctx.strokeStyle = "#1a1410"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(kx + 12, ky + 10, 20, 7.5, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = fur;
    ctx.beginPath(); ctx.ellipse(kx + 15, ky, 21, 8, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    drawSculptedSegment(ctx, -10, -60, -24, -26, 15, 10, fur, furDark, shadeHex(furDark, -20));
    drawSculptedSegment(ctx, -24, -26, -16, -6, 9, 6.5, fur, furDark, shadeHex(furDark, -20));
    ctx.fillStyle = furDark; ctx.strokeStyle = "#1a1410"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(-2, -4, 21, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    drawSculptedSegment(ctx, 6, -58, -4, -24, 16, 10.5, furLight, fur, furDark);
    drawSculptedSegment(ctx, -4, -24, 10, -6, 9.5, 7, furLight, fur, furDark);
    ctx.fillStyle = fur;
    ctx.beginPath(); ctx.ellipse(24, -4, 22, 6.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Sculpted Muscular Kangaroo Torso + Cream Chest/Pouch
  ctx.save();
  ctx.translate(0, -70);
  ctx.rotate(bodyRot);
  const tG = ctx.createLinearGradient(-22, -44, 24, 18);
  tG.addColorStop(0, furLight);
  tG.addColorStop(0.55, fur);
  tG.addColorStop(1, furDark);
  ctx.fillStyle = tG;
  ctx.strokeStyle = "#1a1410";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-16, 18);
  ctx.quadraticCurveTo(-26, -12, -16, -46);
  ctx.quadraticCurveTo(4, -56, 20, -38);
  ctx.quadraticCurveTo(26, -4, 16, 18);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Cream belly fur + pouch
  ctx.fillStyle = belly;
  ctx.beginPath(); ctx.ellipse(9, -6, 12, 26, 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = furDark; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(9, 4, 10, 0.15, Math.PI - 0.15); ctx.stroke();

  // Detailed Realistic Kangaroo Head (Tall Sculpted Ears + Long Snout + Fur Shading)
  ctx.save();
  ctx.translate(6, -64);
  const earTwitch = Math.sin(timeSec * 8) * 0.08;
  // Back Ear
  ctx.save(); ctx.rotate(-0.38 + earTwitch);
  ctx.fillStyle = furDark; ctx.strokeStyle = "#1a1410"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(-6, -24, 6.5, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  // Front Ear with inner pink
  ctx.save(); ctx.rotate(-0.12 - earTwitch);
  ctx.fillStyle = fur; ctx.strokeStyle = "#1a1410"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, -26, 7, 21, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#e6a69c";
  ctx.beginPath(); ctx.ellipse(1, -25, 3.6, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Contoured Kangaroo Skull & Muzzle
  const hG = ctx.createLinearGradient(-12, -14, 28, 12);
  hG.addColorStop(0, furLight); hG.addColorStop(0.6, fur); hG.addColorStop(1, furDark);
  ctx.fillStyle = hG;
  ctx.strokeStyle = "#1a1410"; ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.quadraticCurveTo(-8, -17, 10, -13);
  ctx.lineTo(28, -4);
  ctx.quadraticCurveTo(32, 3, 25, 9);
  ctx.lineTo(10, 12);
  ctx.quadraticCurveTo(-12, 13, -14, -4);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Leather Nose + Fierce Eye + Brow
  ctx.fillStyle = "#1b1715";
  ctx.beginPath(); ctx.ellipse(28, -1, 4.2, 3.2, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd32a";
  ctx.beginPath(); ctx.ellipse(8, -5, 4.5, 3, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#111"; ctx.fillRect(9, -6.5, 2, 3);
  ctx.strokeStyle = "#1a1410"; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(3, -9); ctx.lineTo(14, -6.5); ctx.stroke();
  ctx.restore();
  ctx.restore();

  // Muscular Forearms + Pro Leather Boxing Gloves
  const bEl = solveIK(0, -104, bHand.x, bHand.y, 24, 22, 1);
  drawSculptedSegment(ctx, 0, -104, bEl.x, bEl.y, 8, 6.5, fur, furDark, shadeHex(furDark, -18));
  drawSculptedSegment(ctx, bEl.x, bEl.y, bHand.x, bHand.y, 6.5, 5.5, fur, furDark, shadeHex(furDark, -18));
  drawLeatherBoxingGlove(ctx, bHand.x, bHand.y, pal.glove, "#fff", 12);

  const fEl = solveIK(8, -102, fHand.x, fHand.y, 25, 23, 1);
  drawSculptedSegment(ctx, 8, -102, fEl.x, fEl.y, 8.5, 7, furLight, fur, furDark);
  drawSculptedSegment(ctx, fEl.x, fEl.y, fHand.x, fHand.y, 7, 6, furLight, fur, furDark);
  drawLeatherBoxingGlove(ctx, fHand.x, fHand.y, pal.glove, "#fff", 13);

  if (f.state === "Attack" && f.moveType === "kick" && kickExt > 0.7) {
    ctx.strokeStyle = "rgba(255, 211, 42, 0.92)"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(122, -76, 18, 46, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();

  if (f.state === "Attack" && f.moveType === "super" && p > 0.62) {
    const waveR = (p - 0.62) * 430;
    ctx.strokeStyle = "rgba(255, 211, 42, 0.92)"; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(20, 0, waveR, 26, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

/* =========================================================================
 * 6. TIGER (호령 — 사실적 맹수 호랑이, 견갑골 근육·유기적 호피 무늬·송곳니·발톱)
 * ========================================================================= */
function drawTiger(ctx, f, pal, timeSec) {
  const prowl = Math.sin(timeSec * 5.5 + f.slotIndex) * 3.5;
  const p = f.stateProgress || 0;
  let liftY = 0;
  let bodyPitch = 0.04;
  let pawReach = 0;
  let mouthOpen = 0;

  if (f.state === "Attack") {
    if (f.moveType === "jab") { pawReach = Math.sin(p * Math.PI); bodyPitch = -0.18 * pawReach; mouthOpen = 0.55; }
    else if (f.moveType === "kick") {
      const arc = Math.sin(p * Math.PI);
      liftY = -60 * arc; bodyPitch = p < 0.5 ? -0.25 : 0.25; pawReach = arc; mouthOpen = 1;
    } else if (f.moveType === "hadoken") {
      bodyPitch = -0.32 * Math.sin(p * Math.PI); mouthOpen = 1;
    } else if (f.moveType === "super") {
      liftY = -26 * Math.abs(Math.sin(p * Math.PI * 3)); bodyPitch = -0.15; pawReach = 1; mouthOpen = 1;
    }
  } else if (f.state === "Guard") { liftY = 12; bodyPitch = 0.12; }
  else if (f.state === "Dodge") { liftY = 10; bodyPitch = 0.08; }
  else if (f.state === "Hitstun") { bodyPitch = -0.35; }
  else if (f.state === "KO") { ctx.translate(0, -16); ctx.rotate(-Math.PI * 0.45); }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const fur = isTeleFlash ? "#ff4757" : pal.primary;
  const furLight = shadeHex(fur, 38);
  const furDark = shadeHex(fur, -42);
  const stripe = pal.secondary;
  const belly = pal.accent;

  ctx.save();
  ctx.translate(0, liftY + prowl * 0.3);
  ctx.rotate(bodyPitch);

  // Muscular S-Curved Striped Tiger Tail
  const wag = Math.sin(timeSec * 7) * 14;
  ctx.strokeStyle = "#141414"; ctx.lineWidth = 12; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-44, -58); ctx.bezierCurveTo(-76, -66 + wag, -88, -100 - wag, -70, -118 + wag * 0.5);
  ctx.stroke();
  ctx.strokeStyle = fur; ctx.lineWidth = 8.5;
  ctx.stroke();
  // Tail stripes
  ctx.strokeStyle = stripe; ctx.lineWidth = 4; ctx.setLineDash([5, 8]);
  ctx.stroke(); ctx.setLineDash([]);

  // Back Hind & Front Legs (Shadowed)
  const bhK = solveIK(-34, -50, -42, -5, 28, 28, 1);
  drawSculptedSegment(ctx, -34, -50, bhK.x, bhK.y, 13, 9, fur, furDark, shadeHex(furDark, -18));
  drawSculptedSegment(ctx, bhK.x, bhK.y, -40, -6, 8.5, 7, fur, furDark, shadeHex(furDark, -18));

  const bfK = solveIK(18, -54, 16, -6, 28, 26, -1);
  drawSculptedSegment(ctx, 18, -54, bfK.x, bfK.y, 12, 8.5, fur, furDark, shadeHex(furDark, -18));
  drawSculptedSegment(ctx, bfK.x, bfK.y, 18, -6, 8, 7, fur, furDark, shadeHex(furDark, -18));

  // Sculpted Big-Cat Muscular Torso (Shoulder Ridge + Tapered Flank)
  const bG = ctx.createLinearGradient(-46, -88, 36, -28);
  bG.addColorStop(0, furLight);
  bG.addColorStop(0.55, fur);
  bG.addColorStop(1, furDark);
  ctx.fillStyle = bG;
  ctx.strokeStyle = "#181410";
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-48, -56);
  ctx.quadraticCurveTo(-34, -84, -8, -82);
  ctx.quadraticCurveTo(18, -88, 42, -76);
  ctx.quadraticCurveTo(46, -46, 24, -36);
  ctx.quadraticCurveTo(-6, -34, -26, -40);
  ctx.quadraticCurveTo(-48, -42, -48, -56);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Cream Underbelly & Chest Ruff
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(2, -40, 34, 11, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Organic Tapered Tiger Stripes along Spine & Flanks
  ctx.fillStyle = stripe;
  const stripePositions = [-34, -21, -8, 6, 19];
  for (const sx of stripePositions) {
    ctx.beginPath();
    ctx.moveTo(sx - 3, -81);
    ctx.lineTo(sx + 3, -81);
    ctx.lineTo(sx - 4, -52);
    ctx.lineTo(sx - 7, -56);
    ctx.closePath();
    ctx.fill();
  }

  // Near Hind Leg (Haunch + Hock)
  const nhK = solveIK(-24, -48, -18, -5, 29, 28, 1);
  drawSculptedSegment(ctx, -24, -48, nhK.x, nhK.y, 15, 10, furLight, fur, furDark);
  drawSculptedSegment(ctx, nhK.x, nhK.y, -16, -6, 9.5, 7.5, furLight, fur, furDark);
  drawTigerPaw(ctx, -14, -4, belly, false);

  // Near Muscular Foreleg + Retractable Ivory Claws!
  const fPawX = 34 + pawReach * 62;
  const fPawY = -5 - pawReach * 72;
  const fEl = solveIK(26, -56, fPawX, fPawY, 32, 32, -1);
  drawSculptedSegment(ctx, 26, -56, fEl.x, fEl.y, 14, 10, furLight, fur, furDark);
  drawSculptedSegment(ctx, fEl.x, fEl.y, fPawX, fPawY, 9.5, 8, furLight, fur, furDark);
  drawTigerPaw(ctx, fPawX, fPawY, belly, pawReach > 0.2);

  // Detailed Realistic Predator Tiger Head!
  ctx.save();
  ctx.translate(46, -80);
  // Rounded Predator Ears with dark back
  ctx.fillStyle = stripe; ctx.strokeStyle = "#181410"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(-10, -21, 7, 8, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(4, -22, 7.5, 8.5, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#e8b4a8";
  ctx.beginPath(); ctx.ellipse(4, -21, 4, 4.5, 0.2, 0, Math.PI * 2); ctx.fill();

  // Main Sculpted Skull + Cheek Ruff
  const headG = ctx.createLinearGradient(-16, -20, 26, 18);
  headG.addColorStop(0, furLight); headG.addColorStop(0.55, fur); headG.addColorStop(1, furDark);
  ctx.fillStyle = headG; ctx.strokeStyle = "#181410"; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-18, -10);
  ctx.quadraticCurveTo(0, -26, 20, -12);
  ctx.lineTo(29, -2);
  ctx.quadraticCurveTo(30, 8, 21, 12);
  ctx.lineTo(6, 17);
  ctx.lineTo(-10, 16); // Cheek ruff
  ctx.lineTo(-18, 6);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // White Cheek Fur & Muzzle Pads
  ctx.fillStyle = belly;
  ctx.beginPath(); ctx.ellipse(8, 9, 13, 8.5, 0.08, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(20, 4, 8, 6, 0, 0, Math.PI * 2); ctx.fill();

  // Forehead & Cheek Stripes
  ctx.fillStyle = stripe;
  ctx.beginPath(); ctx.moveTo(-6, -19); ctx.lineTo(0, -19); ctx.lineTo(2, -9); ctx.lineTo(-3, -10); ctx.fill();
  ctx.beginPath(); ctx.moveTo(5, -20); ctx.lineTo(10, -18); ctx.lineTo(8, -10); ctx.lineTo(4, -11); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-13, 3); ctx.lineTo(-2, 7); ctx.lineTo(-4, 11); ctx.lineTo(-15, 7); ctx.fill();

  // Fierce Glowing Amber Eye
  ctx.fillStyle = "#121212";
  ctx.beginPath(); ctx.ellipse(11, -6, 6.5, 3.8, -0.22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd32a";
  ctx.beginPath(); ctx.ellipse(11.5, -6, 4.8, 2.7, -0.22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#000"; ctx.fillRect(11.5, -8, 1.8, 4);

  // Pink/Dark Tiger Nose + Whiskers
  ctx.fillStyle = "#c44569";
  ctx.beginPath(); ctx.moveTo(26, -3); ctx.lineTo(30, 1); ctx.lineTo(25, 3); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.72)"; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(19, 6); ctx.lineTo(34, 4);
  ctx.moveTo(18, 8); ctx.lineTo(33, 9);
  ctx.stroke();

  // Roaring Jaws & Canine Fangs
  if (mouthOpen > 0.2) {
    ctx.fillStyle = "#5c0914";
    ctx.strokeStyle = "#181410"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(18, 13, 10, 8.5 * mouthOpen, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.moveTo(21, 6); ctx.lineTo(23, 14); ctx.lineTo(26, 6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(18, 20); ctx.lineTo(20, 13); ctx.lineTo(22, 20); ctx.fill();
  }
  ctx.restore();

  ctx.restore();

  // Tiger Claw & Roar VFX
  if (f.state === "Attack") {
    if ((f.moveType === "jab" || f.moveType === "kick") && p > 0.18 && p < 0.78) {
      ctx.save();
      for (let i = -1; i <= 1; i++) {
        ctx.strokeStyle = "rgba(255, 71, 87, 0.35)"; ctx.lineWidth = 11;
        ctx.beginPath(); ctx.arc(48, -72 + i * 14, 65, -0.85, 0.55); ctx.stroke();
        ctx.strokeStyle = pal.energy; ctx.lineWidth = 5;
        ctx.stroke();
      }
      ctx.restore();
    } else if (f.moveType === "hadoken" && p > 0.18 && p < 0.65) {
      for (let i = 0; i < 3; i++) {
        const r = 20 + ((p * 125 + i * 26) % 82);
        ctx.strokeStyle = `rgba(255, 159, 26, ${1 - r / 95})`; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.arc(72, -76, r, -0.65, 0.65); ctx.stroke();
      }
    } else if (f.moveType === "super" && p > 0.2 && p < 0.88) {
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const sx = 82 + i * 74;
        const sy = -88 + (i % 2 === 0 ? -15 : 15);
        ctx.beginPath();
        ctx.moveTo(sx - 46, sy - 46); ctx.lineTo(sx + 46, sy + 46);
        ctx.moveTo(sx + 46, sy - 46); ctx.lineTo(sx - 46, sy + 46);
        ctx.strokeStyle = "rgba(255, 211, 42, 0.38)"; ctx.lineWidth = 15; ctx.stroke();
        ctx.strokeStyle = "#ff4757"; ctx.lineWidth = 7; ctx.stroke();
      }
      ctx.restore();
    }
  }
}

function drawTigerPaw(ctx, x, y, color, showClaws) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = "#181410";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(4, 0, 11, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (showClaws) {
    ctx.fillStyle = "#fffef5";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(12, i * 4.5 - 1.5);
      ctx.quadraticCurveTo(23, i * 5.5, 21, i * 6 + 4);
      ctx.lineTo(12, i * 4.5 + 2);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}

/* =========================================================================
 * CHARACTER-SPECIFIC PROJECTILE RENDERER (Pre-Baked Offscreen Sprites!)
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
      sctx.strokeStyle = "rgba(255, 165, 2, 0.35)"; sctx.lineWidth = 14; sctx.stroke();
      sctx.strokeStyle = "#ffd32a"; sctx.lineWidth = 8; sctx.stroke();
      sctx.strokeStyle = "#ff4757"; sctx.lineWidth = 3; sctx.stroke();
    });
    ctx.restore();
    return;
  }

  ctx.scale(dir, 1);
  if (kind === "fireball") {
    stampSprite(ctx, `proj_fire_${r}`, 160, 88, 108, 44, (sctx) => {
      const tail = sctx.createLinearGradient(-82, 0, 0, 0);
      tail.addColorStop(0, "rgba(255, 71, 87, 0)"); tail.addColorStop(1, "#ff6b2b");
      sctx.fillStyle = tail;
      sctx.beginPath(); sctx.ellipse(-32, 0, 48, 22, 0, 0, Math.PI * 2); sctx.fill();
      const g = sctx.createRadialGradient(0, 0, 4, 0, 0, r + 8);
      g.addColorStop(0, "#fffde7"); g.addColorStop(0.45, "#ffa502");
      g.addColorStop(0.8, "#ff4757"); g.addColorStop(1, "rgba(255, 71, 87, 0)");
      sctx.fillStyle = g;
      sctx.beginPath(); sctx.arc(0, 0, r + 8, 0, Math.PI * 2); sctx.fill();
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
  } else if (kind === "shockwave") {
    stampSprite(ctx, `proj_shock_${color}`, 72, 76, 36, 38, (sctx) => {
      sctx.strokeStyle = color; sctx.lineWidth = 7;
      sctx.beginPath(); sctx.arc(-8, 0, 26, -Math.PI * 0.4, Math.PI * 0.4); sctx.stroke();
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
