/**
 * 6종 캐릭터 전용 2D Canvas 렌더러
 * - 가라데(karate), 복싱(boxing), 태권도(taekwondo), 마법사(wizard), 캥거루(kangaroo), 호랑이(tiger)
 * - 캐릭터별 고유 신체 구조(동물형 꼬리/귀/사족 포함)와 각 기술별 맞춤 애니메이션·VFX 구현
 */

import { getCharacterById } from "../config/characters.js";

export function drawFighterCharacter(ctx, f, timeSec) {
  const charDef = getCharacterById(f.charId);
  const pal = f.useAltPalette ? charDef.altPalette : charDef.palette;

  ctx.save();
  ctx.translate(f.x, f.y);

  // Player / Team / Slot Badge above fighter (unflipped)
  if (f.label) {
    drawPlayerBadge(ctx, f);
  }

  // Ground shadow
  ctx.save();
  const shadowScale = f.state === "Attack" && (f.moveType === "super" || f.moveType === "kick") ? 0.85 : 1;
  ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
  ctx.beginPath();
  ctx.ellipse(0, 4, 44 * shadowScale, 11 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Facing flip (+1 faces right, -1 faces left)
  ctx.scale(f.facing, 1);

  // Super Aura or Telegraph Warning Ring
  drawAuraAndTelegraph(ctx, f, pal, timeSec);

  // Blink teleport alpha for Wizard Dodge
  if (charDef.archetype === "wizard" && f.state === "Dodge") {
    const p = f.stateProgress || 0;
    ctx.globalAlpha = 0.25 + Math.abs(p - 0.5) * 1.4;
  }

  // Dispatch to archetype-specific body & move renderer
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

  // Guard Shield VFX (customized for wizard vs martial vs beast)
  if (f.state === "Guard") {
    drawGuardShield(ctx, charDef.archetype, pal, timeSec);
  }

  ctx.restore();
}

function drawPlayerBadge(ctx, f) {
  ctx.save();
  const y = -182;
  const badgeColor =
    f.team === "red" ? "#ff4757" :
    f.team === "blue" ? "#1e90ff" :
    f.isLocalPlayer ? "#2ed573" : "#ffa502";

  ctx.font = "900 13px sans-serif";
  ctx.textAlign = "center";
  const text = f.label;
  const w = Math.max(44, ctx.measureText(text).width + 14);
  ctx.fillStyle = "rgba(10, 14, 28, 0.85)";
  ctx.strokeStyle = badgeColor;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, -w / 2, y - 14, w, 20, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = badgeColor;
  ctx.fillText(text, 0, y);

  // Downward pointer triangle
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
    const grad = ctx.createRadialGradient(0, -72, 10, 0, -72, 98 * pulse);
    grad.addColorStop(0, "rgba(255, 242, 0, 0.72)");
    grad.addColorStop(0.5, `${pal.superColor}66`);
    grad.addColorStop(1, "rgba(255, 71, 87, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -72, 98 * pulse, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.telegraphTimer > 0) {
    const flash = 0.55 + Math.sin(timeSec * 44) * 0.45;
    const ringR = 30 + (f.telegraphTimer / 0.45) * 65;
    ctx.strokeStyle = `rgba(255, 45, 65, ${flash})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -75, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.scale(f.facing, 1);
    ctx.fillStyle = "#ff2e44";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.font = "900 32px sans-serif";
    ctx.textAlign = "center";
    ctx.strokeText("!", 0, -158);
    ctx.fillText("!", 0, -158);
    ctx.restore();
  }
}

function drawGuardShield(ctx, archetype, pal, timeSec) {
  ctx.save();
  if (archetype === "wizard") {
    // Hexagonal Arcane Rune Barrier
    const pulse = 1 + Math.sin(timeSec * 14) * 0.05;
    ctx.strokeStyle = "#a29bfe";
    ctx.fillStyle = "rgba(108, 92, 231, 0.34)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + timeSec * 0.5;
      const rx = 32 + Math.cos(a) * 44 * pulse;
      const ry = -84 + Math.sin(a) * 44 * pulse;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const shieldGrad = ctx.createRadialGradient(34, -82, 6, 34, -82, 54);
    shieldGrad.addColorStop(0, "rgba(112, 161, 255, 0.12)");
    shieldGrad.addColorStop(0.75, "rgba(30, 144, 255, 0.48)");
    shieldGrad.addColorStop(1, "rgba(0, 210, 255, 0.85)");
    ctx.fillStyle = shieldGrad;
    ctx.strokeStyle = "#70a1ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(28, -82, 48, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.fill();
  }
  ctx.restore();
}

/* =========================================================================
 * 1. KARATE (류 — 정통 가라데 무도가)
 * ========================================================================= */
function drawKarate(ctx, f, pal, timeSec) {
  const breath = Math.sin(timeSec * 5 + f.slotIndex) * 3;
  const p = f.stateProgress || 0;
  let torsoLean = 0.06;
  let hipY = -66 + breath * 0.5;
  let fHand = { x: 26, y: -96 + breath };
  let bHand = { x: -16, y: -92 + breath };
  let fFoot = { x: 24, y: 0 };
  let bFoot = { x: -26, y: 0 };
  let headOff = { x: 4, y: -128 + breath * 0.6 };

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      const ext = p < 0.28 ? p / 0.28 : (p < 0.62 ? 1 : 1 - (p - 0.62) / 0.38);
      torsoLean = 0.22 * ext;
      fHand = { x: 26 + 56 * ext, y: -102 };
      bHand = { x: -24, y: -94 };
      fFoot = { x: 34, y: 0 };
    } else if (f.moveType === "kick") {
      const ext = p < 0.32 ? p / 0.32 : (p < 0.66 ? 1 : 1 - (p - 0.66) / 0.34);
      torsoLean = -0.34 * ext;
      hipY = -72;
      fFoot = { x: 24 + 68 * ext, y: -88 * ext };
      bFoot = { x: -16, y: 0 };
      fHand = { x: -22, y: -96 };
      bHand = { x: 14, y: -84 };
      headOff = { x: -16 * ext, y: -124 };
    } else if (f.moveType === "hadoken") {
      const push = p < 0.4 ? -1 + (p / 0.4) * 0.2 : Math.min(1, (p - 0.4) / 0.22);
      torsoLean = push > 0 ? 0.28 : -0.1;
      fHand = { x: push > 0 ? 58 : -16, y: -90 };
      bHand = { x: push > 0 ? 50 : -24, y: -82 };
      fFoot = { x: 34, y: 0 };
      bFoot = { x: -32, y: 0 };
      if (p < 0.55) {
        ctx.fillStyle = `${pal.energy}cc`;
        ctx.beginPath();
        ctx.arc(fHand.x + 6, fHand.y + 4, 14 + p * 12, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (f.moveType === "super") {
      const blast = p > 0.32;
      torsoLean = blast ? 0.35 : -0.18;
      fHand = { x: blast ? 66 : -20, y: -94 };
      bHand = { x: blast ? 58 : -28, y: -84 };
      fFoot = { x: 40, y: 0 };
      bFoot = { x: -38, y: 0 };
      headOff = { x: blast ? 16 : -6, y: -124 };
    }
  } else if (f.state === "Guard") {
    torsoLean = -0.14; hipY = -60;
    fHand = { x: 22, y: -108 }; bHand = { x: 14, y: -92 };
    fFoot = { x: 18, y: 0 }; bFoot = { x: -30, y: 0 };
  } else if (f.state === "Dodge") {
    const dashDir = f.dodgeDir * f.facing;
    torsoLean = dashDir * 0.38; hipY = -52;
    fHand = { x: 30, y: -74 }; bHand = { x: -24, y: -78 };
    fFoot = { x: 36, y: -6 }; bFoot = { x: -38, y: 0 };
    headOff = { x: dashDir * 14, y: -112 };
  } else if (f.state === "Hitstun") {
    torsoLean = -0.42; hipY = -66;
    fHand = { x: -10, y: -118 }; bHand = { x: -30, y: -100 };
    fFoot = { x: 14, y: -8 }; bFoot = { x: -24, y: 0 };
    headOff = { x: -20, y: -120 };
  } else if (f.state === "KO") {
    ctx.translate(0, -14);
    ctx.rotate(-Math.PI * 0.48);
    torsoLean = 0;
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const giColor = isTeleFlash ? "#ff6b6b" : pal.primary;
  const giShade = isTeleFlash ? "#ff3838" : pal.secondary;
  const skinColor = f.state === "Hitstun" && Math.sin(timeSec * 60) > 0 ? "#ffffff" : pal.skin;

  drawHumanoidLimb(ctx, -6, hipY, (bFoot.x - 10) * 0.6, hipY * 0.5, bFoot.x, bFoot.y - 6, giShade, 18);
  ctx.fillStyle = skinColor;
  ctx.beginPath(); ctx.ellipse(bFoot.x + 4, bFoot.y - 4, 11, 5, 0, 0, Math.PI * 2); ctx.fill();

  drawHumanoidLimb(ctx, -4, hipY - 42, (bHand.x - 8) * 0.55, (hipY - 42 + bHand.y) * 0.5 + 8, bHand.x, bHand.y, skinColor, 13);
  ctx.fillStyle = pal.glove;
  ctx.beginPath(); ctx.arc(bHand.x, bHand.y, 9, 0, Math.PI * 2); ctx.fill();

  drawHumanoidLimb(ctx, 8, hipY, (fFoot.x + 14) * 0.55, (hipY + fFoot.y) * 0.52, fFoot.x, fFoot.y - 6, giColor, 19);
  ctx.fillStyle = skinColor;
  ctx.beginPath(); ctx.ellipse(fFoot.x + 5, fFoot.y - 5, 12, 6, f.moveType === "kick" ? -0.35 : 0, 0, Math.PI * 2); ctx.fill();

  // Gi Torso
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoLean);
  ctx.fillStyle = giColor;
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, 4); ctx.lineTo(-22, -48); ctx.lineTo(22, -48); ctx.lineTo(20, 4);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.fillStyle = skinColor;
  ctx.beginPath(); ctx.moveTo(-7, -48); ctx.lineTo(10, -48); ctx.lineTo(4, -26); ctx.closePath(); ctx.fill();

  ctx.strokeStyle = giShade; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-8, -48); ctx.lineTo(6, -14);
  ctx.moveTo(11, -48); ctx.lineTo(1, -24);
  ctx.stroke();

  // Black belt
  ctx.fillStyle = "#11131a";
  ctx.fillRect(-21, -8, 42, 9);
  const beltWave = Math.sin(timeSec * 9) * 5;
  ctx.strokeStyle = "#11131a"; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(6, -2); ctx.quadraticCurveTo(14 + beltWave, 14, 18 + beltWave, 24);
  ctx.moveTo(0, -2); ctx.quadraticCurveTo(-8 + beltWave * 0.6, 16, -6 + beltWave, 26);
  ctx.stroke();
  ctx.restore();

  // Head + Headband
  ctx.save();
  ctx.translate(headOff.x, headOff.y);
  ctx.fillStyle = pal.hair;
  ctx.beginPath(); ctx.arc(-1, -4, 18, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
  ctx.fillStyle = skinColor;
  ctx.beginPath(); ctx.arc(1, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#111"; ctx.fillRect(6, -3, 4, 3);
  ctx.strokeStyle = "#111"; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(4, -6); ctx.lineTo(12, -4); ctx.stroke();

  ctx.fillStyle = pal.accent;
  ctx.fillRect(-15, -12, 31, 6);
  const wave1 = Math.sin(timeSec * 11) * 7;
  const wave2 = Math.cos(timeSec * 13) * 6;
  ctx.strokeStyle = pal.accent; ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-14, -9); ctx.quadraticCurveTo(-28, -12 + wave1, -40, -4 + wave1);
  ctx.moveTo(-14, -8); ctx.quadraticCurveTo(-26, -3 + wave2, -36, 6 + wave2);
  ctx.stroke();
  ctx.restore();

  // Front Arm
  drawHumanoidLimb(ctx, 8, hipY - 40, (fHand.x + 8) * 0.55, (hipY - 40 + fHand.y) * 0.5 + 6, fHand.x, fHand.y, skinColor, 14);
  ctx.fillStyle = pal.glove;
  ctx.beginPath(); ctx.arc(fHand.x, fHand.y, 10.5, 0, Math.PI * 2); ctx.fill();

  // VFX
  if (f.state === "Attack" && p > 0.22 && p < 0.78) {
    if (f.moveType === "jab") {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)"; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fHand.x - 42, fHand.y - 6); ctx.lineTo(fHand.x + 14, fHand.y);
      ctx.moveTo(fHand.x - 36, fHand.y + 8); ctx.lineTo(fHand.x + 8, fHand.y + 4);
      ctx.stroke();
    } else if (f.moveType === "kick") {
      ctx.strokeStyle = "rgba(255, 211, 42, 0.88)"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(10, -68, 78, -0.75, 0.35); ctx.stroke();
    } else if (f.moveType === "super" && p > 0.34) {
      const beamW = 380 * Math.min(1, (p - 0.34) / 0.22);
      const beamH = 44 + Math.sin(timeSec * 50) * 8;
      const bGrad = ctx.createLinearGradient(fHand.x, fHand.y - beamH, fHand.x, fHand.y + beamH);
      bGrad.addColorStop(0, "rgba(255, 71, 87, 0)");
      bGrad.addColorStop(0.22, "rgba(255, 165, 2, 0.92)");
      bGrad.addColorStop(0.5, "#ffffff");
      bGrad.addColorStop(0.78, "rgba(255, 165, 2, 0.92)");
      bGrad.addColorStop(1, "rgba(255, 71, 87, 0)");
      ctx.fillStyle = bGrad;
      ctx.fillRect(fHand.x + 6, fHand.y - beamH, beamW, beamH * 2);
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(fHand.x + 10, fHand.y, beamH * 0.72, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/* =========================================================================
 * 2. BOXING (아이언 — 리듬감 풋워크, 원투잽, 어퍼컷, 메테오 연타 러시)
 * ========================================================================= */
function drawBoxer(ctx, f, pal, timeSec) {
  const bounce = Math.abs(Math.sin(timeSec * 9 + f.slotIndex)) * 6;
  const p = f.stateProgress || 0;
  let torsoLean = 0.14;
  let hipY = -66 - bounce * 0.4;
  let fHand = { x: 24, y: -112 - bounce * 0.5 };
  let bHand = { x: 6, y: -108 - bounce * 0.5 };
  let fFoot = { x: 26, y: 0 };
  let bFoot = { x: -24, y: 0 };
  let headOff = { x: 8, y: -128 - bounce * 0.4 };

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      // Rapid 1-2 alternating punch!
      const isSecond = p > 0.45;
      const ext = Math.sin((isSecond ? (p - 0.45) / 0.55 : p / 0.45) * Math.PI);
      torsoLean = 0.28 * ext;
      if (!isSecond) {
        fHand = { x: 24 + 62 * ext, y: -108 };
        bHand = { x: 4, y: -112 };
      } else {
        fHand = { x: 14, y: -112 };
        bHand = { x: 16 + 68 * ext, y: -104 };
      }
    } else if (f.moveType === "kick") {
      // Explosive Dragon Uppercut!
      const rise = p < 0.35 ? 0 : Math.min(1, (p - 0.35) / 0.25);
      const crouch = p < 0.35 ? p / 0.35 : 0;
      hipY = -66 + crouch * 18 - rise * 22;
      torsoLean = crouch > 0 ? 0.25 : -0.18 * rise;
      fHand = { x: 26 + 24 * rise, y: crouch > 0 ? -74 : -156 * rise - 85 * (1 - rise) };
      bHand = { x: -16, y: -92 };
      headOff = { x: 6, y: hipY - 60 };
    } else if (f.moveType === "hadoken") {
      // Dempsey Rush Hook!
      const swing = Math.sin(p * Math.PI);
      torsoLean = 0.38 * swing;
      hipY = -58;
      fHand = { x: 22 + 66 * swing, y: -96 + Math.sin(p * Math.PI * 2) * 14 };
      bHand = { x: -14, y: -100 };
    } else if (f.moveType === "super") {
      // Meteor Rush Barrage
      const rapid = Math.sin(timeSec * 65);
      torsoLean = 0.32;
      fHand = { x: 48 + rapid * 32, y: -106 + Math.cos(timeSec * 52) * 14 };
      bHand = { x: 44 - rapid * 32, y: -96 - Math.cos(timeSec * 52) * 14 };
    }
  } else if (f.state === "Guard") {
    // Peek-a-boo tight high guard
    torsoLean = 0.1; hipY = -58;
    fHand = { x: 18, y: -120 }; bHand = { x: 8, y: -118 };
  } else if (f.state === "Dodge") {
    // Deep boxing ducking/weaving
    const d = f.dodgeDir * f.facing;
    torsoLean = d * 0.45; hipY = -44;
    headOff = { x: d * 18, y: -96 };
    fHand = { x: 20, y: -88 }; bHand = { x: 0, y: -86 };
  } else if (f.state === "Hitstun") {
    torsoLean = -0.4; hipY = -64;
    fHand = { x: -12, y: -122 }; bHand = { x: -24, y: -102 };
    headOff = { x: -18, y: -122 };
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const skinColor = f.state === "Hitstun" && Math.sin(timeSec * 60) > 0 ? "#ffffff" : pal.skin;
  const trunkColor = isTeleFlash ? "#ff4757" : pal.primary;

  // Legs + Boxing Boots
  drawHumanoidLimb(ctx, -8, hipY, bFoot.x - 4, hipY * 0.48, bFoot.x, bFoot.y - 6, skinColor, 15);
  ctx.fillStyle = pal.secondary;
  ctx.fillRect(bFoot.x - 10, bFoot.y - 16, 22, 16);

  drawHumanoidLimb(ctx, 8, hipY, fFoot.x + 6, hipY * 0.48, fFoot.x, fFoot.y - 6, skinColor, 16);
  ctx.fillStyle = pal.secondary;
  ctx.fillRect(fFoot.x - 10, fFoot.y - 16, 24, 16);

  // Back Arm + Big Boxing Glove
  drawHumanoidLimb(ctx, -6, hipY - 40, (bHand.x - 10) * 0.55, (hipY - 40 + bHand.y) * 0.5 + 8, bHand.x, bHand.y, skinColor, 14);
  drawBoxingGlove(ctx, bHand.x, bHand.y, pal.glove, pal.accent, 14);

  // Muscular Torso + Boxing Trunks
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoLean);
  // Bare muscular chest
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.moveTo(-18, -6); ctx.lineTo(-24, -50); ctx.lineTo(24, -50); ctx.lineTo(18, -6);
  ctx.closePath(); ctx.fill();
  // Boxing shorts with gold waistband
  ctx.fillStyle = trunkColor;
  ctx.fillRect(-20, -10, 40, 24);
  ctx.fillStyle = pal.accent;
  ctx.fillRect(-20, -10, 40, 7);
  ctx.restore();

  // Head (Flat-top boxer hair)
  ctx.save();
  ctx.translate(headOff.x, headOff.y);
  ctx.fillStyle = skinColor;
  ctx.beginPath(); ctx.arc(1, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.hair;
  ctx.fillRect(-14, -18, 28, 9);
  ctx.fillStyle = "#111"; ctx.fillRect(6, -3, 4, 3);
  ctx.strokeStyle = "#111"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(3, -6); ctx.lineTo(13, -4); ctx.stroke();
  ctx.restore();

  // Front Arm + Big Boxing Glove
  drawHumanoidLimb(ctx, 10, hipY - 40, (fHand.x + 10) * 0.55, (hipY - 40 + fHand.y) * 0.5 + 6, fHand.x, fHand.y, skinColor, 15);
  drawBoxingGlove(ctx, fHand.x, fHand.y, pal.glove, pal.accent, 15.5);

  // Boxing Action VFX
  if (f.state === "Attack") {
    if (f.moveType === "jab" && p > 0.15 && p < 0.85) {
      ctx.strokeStyle = "rgba(255, 234, 167, 0.9)"; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(30, -108); ctx.lineTo(96, -106);
      ctx.moveTo(26, -98); ctx.lineTo(86, -100);
      ctx.stroke();
    } else if (f.moveType === "kick" && p > 0.34 && p < 0.82) {
      // Rising Dragon Uppercut Flame Crescent
      const g = ctx.createLinearGradient(25, -50, 55, -180);
      g.addColorStop(0, "rgba(255, 71, 87, 0.2)");
      g.addColorStop(0.5, "rgba(255, 165, 2, 0.95)");
      g.addColorStop(1, "#ffffff");
      ctx.strokeStyle = g;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(24, -105, 58, 0.4, -1.65, true);
      ctx.stroke();
    } else if (f.moveType === "super" && p > 0.18 && p < 0.86) {
      // Phantom Flurry of 7 Glowing Gloves!
      for (let i = 0; i < 7; i++) {
        const px = 65 + ((i * 29 + Math.floor(timeSec * 380)) % 145);
        const py = -132 + (i % 4) * 20 + Math.sin(timeSec * 50 + i) * 6;
        ctx.save();
        ctx.globalAlpha = 0.72;
        drawBoxingGlove(ctx, px, py, i % 2 === 0 ? "#ff9f43" : "#ff4757", "#fff", 14);
        ctx.restore();
      }
    }
  }
}

function drawBoxingGlove(ctx, x, y, color, cuff, r) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath(); ctx.arc(x + r * 0.25, y - r * 0.25, r * 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = cuff;
  ctx.fillRect(x - r - 2, y - 5, 7, 10);
  ctx.restore();
}

/* =========================================================================
 * 3. TAEKWONDO (태양 — 앞차기, 540° 공중 회전킥, 선풍각, 720° 회오리)
 * ========================================================================= */
function drawTaekwondo(ctx, f, pal, timeSec) {
  const step = Math.sin(timeSec * 7.5 + f.slotIndex) * 4;
  const p = f.stateProgress || 0;
  let torsoLean = 0.05;
  let liftY = 0;
  let spinRot = 0;
  let hipY = -68 + step * 0.4;
  let fHand = { x: 22, y: -92 + step };
  let bHand = { x: -16, y: -96 - step };
  let fFoot = { x: 28, y: 0 };
  let bFoot = { x: -26, y: 0 };
  let headOff = { x: 4, y: -130 + step * 0.4 };

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      // Snap Front Kick!
      const ext = Math.sin(p * Math.PI);
      torsoLean = -0.22 * ext;
      fFoot = { x: 28 + 68 * ext, y: -74 * ext };
      bFoot = { x: -18, y: 0 };
    } else if (f.moveType === "kick") {
      // Airborne 540° Spinning Hook Kick!
      const air = Math.sin(p * Math.PI);
      liftY = -46 * air;
      spinRot = p * Math.PI * 2;
      fFoot = { x: 78, y: -84 };
      bFoot = { x: -34, y: -24 };
      fHand = { x: -24, y: -98 };
      bHand = { x: 24, y: -94 };
    } else if (f.moveType === "hadoken") {
      const ext = Math.sin(p * Math.PI);
      torsoLean = -0.28 * ext;
      fFoot = { x: 30 + 66 * ext, y: -96 * ext };
      bFoot = { x: -20, y: 0 };
    } else if (f.moveType === "super") {
      // 720° Sky Dragon Tornado!
      const air = Math.sin(p * Math.PI);
      liftY = -65 * air;
      spinRot = p * Math.PI * 6;
      fFoot = { x: 82, y: -70 };
      bFoot = { x: -45, y: -40 };
    }
  } else if (f.state === "Guard") {
    torsoLean = -0.1; hipY = -62;
    fHand = { x: 24, y: -112 }; bHand = { x: 8, y: -88 };
  } else if (f.state === "Dodge") {
    const air = Math.sin(p * Math.PI);
    liftY = -28 * air;
    torsoLean = f.dodgeDir * f.facing * 0.25;
  } else if (f.state === "Hitstun") {
    torsoLean = -0.4; headOff = { x: -18, y: -120 };
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
  }

  ctx.save();
  ctx.translate(0, liftY);
  if (spinRot !== 0) {
    ctx.translate(0, -76);
    ctx.rotate(spinRot);
    ctx.translate(0, 76);
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const dobok = isTeleFlash ? "#ff6b6b" : pal.primary;
  const skinColor = f.state === "Hitstun" && Math.sin(timeSec * 60) > 0 ? "#ffffff" : pal.skin;

  drawHumanoidLimb(ctx, -6, hipY, (bFoot.x - 8) * 0.55, (hipY + bFoot.y) * 0.5, bFoot.x, bFoot.y - 6, "#dfe4ea", 17);
  ctx.fillStyle = pal.accent;
  ctx.beginPath(); ctx.ellipse(bFoot.x + 5, bFoot.y - 5, 13, 6, 0, 0, Math.PI * 2); ctx.fill();

  drawHumanoidLimb(ctx, 8, hipY, (fFoot.x + 12) * 0.55, (hipY + fFoot.y) * 0.52, fFoot.x, fFoot.y - 6, dobok, 18);
  // Foot protector (blue/red)
  ctx.fillStyle = pal.accent;
  ctx.beginPath(); ctx.ellipse(fFoot.x + 6, fFoot.y - 5, 14, 7, -0.25, 0, Math.PI * 2); ctx.fill();

  // Back Arm
  drawHumanoidLimb(ctx, -4, hipY - 40, (bHand.x - 8) * 0.55, (hipY - 40 + bHand.y) * 0.5 + 8, bHand.x, bHand.y, dobok, 13);
  ctx.fillStyle = skinColor; ctx.beginPath(); ctx.arc(bHand.x, bHand.y, 7, 0, Math.PI * 2); ctx.fill();

  // V-Neck Taekwondo Dobok Torso
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoLean);
  ctx.fillStyle = dobok;
  ctx.strokeStyle = "rgba(0,0,0,0.28)"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-19, 6); ctx.lineTo(-21, -48); ctx.lineTo(21, -48); ctx.lineTo(19, 6);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // Iconic Black V-Collar!
  ctx.strokeStyle = pal.secondary; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-11, -48); ctx.lineTo(2, -26); ctx.lineTo(14, -48);
  ctx.stroke();

  // Black Belt
  ctx.fillStyle = "#111"; ctx.fillRect(-20, -6, 40, 8);
  ctx.restore();

  // Head
  ctx.save();
  ctx.translate(headOff.x, headOff.y);
  ctx.fillStyle = pal.hair;
  ctx.beginPath(); ctx.arc(-2, -6, 17, Math.PI * 0.75, Math.PI * 2.2); ctx.fill();
  ctx.fillStyle = skinColor;
  ctx.beginPath(); ctx.arc(1, 0, 14.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#111"; ctx.fillRect(6, -3, 4, 3);
  ctx.restore();

  // Front Arm
  drawHumanoidLimb(ctx, 8, hipY - 40, (fHand.x + 8) * 0.55, (hipY - 40 + fHand.y) * 0.5 + 6, fHand.x, fHand.y, dobok, 13);
  ctx.fillStyle = skinColor; ctx.beginPath(); ctx.arc(fHand.x, fHand.y, 7.5, 0, Math.PI * 2); ctx.fill();

  ctx.restore();

  // Taekwondo Wind Kick VFX
  if (f.state === "Attack") {
    if (f.moveType === "jab" && p > 0.2 && p < 0.75) {
      ctx.strokeStyle = pal.energy; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(16, -64, 72, -0.5, 0.35); ctx.stroke();
    } else if (f.moveType === "kick" && p > 0.2 && p < 0.85) {
      ctx.strokeStyle = "rgba(24, 220, 255, 0.9)"; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.ellipse(25, -92 + liftY, 92, 26, -0.18, 0, Math.PI * 2); ctx.stroke();
    } else if (f.moveType === "super" && p > 0.15 && p < 0.88) {
      // Giant Rising Cyclone Vortex!
      for (let i = 0; i < 6; i++) {
        const y = -18 - i * 32;
        const rx = 45 + i * 16 + Math.sin(timeSec * 30 + i) * 10;
        ctx.strokeStyle = i % 2 === 0 ? "rgba(24, 220, 255, 0.85)" : "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(25, y, rx, 14, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}

/* =========================================================================
 * 4. WIZARD (아르카나 — 지팡이, 낙뢰 기둥, 파이어볼, 메테오 스톰, 블링크)
 * ========================================================================= */
function drawWizard(ctx, f, pal, timeSec) {
  const hover = Math.sin(timeSec * 4 + f.slotIndex) * 5;
  const p = f.stateProgress || 0;
  let liftY = hover - 4;
  let staffAngle = 0.25;
  let staffTip = { x: 46, y: -115 };

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      const ext = Math.sin(p * Math.PI);
      staffAngle = 0.25 + ext * 1.1;
      staffTip = { x: 46 + ext * 38, y: -102 };
    } else if (f.moveType === "kick") {
      // Raise staff skyward for Thunder Strike!
      staffAngle = -0.5;
      staffTip = { x: 18, y: -175 };
      liftY -= 12 * Math.sin(p * Math.PI);
    } else if (f.moveType === "hadoken") {
      staffAngle = 1.25;
      staffTip = { x: 74, y: -92 };
    } else if (f.moveType === "super") {
      liftY = -48 * Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5);
      staffAngle = -0.2;
      staffTip = { x: 34, y: -176 + liftY };
    }
  } else if (f.state === "Hitstun") {
    ctx.rotate(-0.25);
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const robe = isTeleFlash ? "#ff4757" : pal.primary;
  const robeDark = isTeleFlash ? "#c0392b" : pal.secondary;

  ctx.save();
  ctx.translate(0, liftY);

  // Flowing Starlight Cape
  const capeWave = Math.sin(timeSec * 7) * 8;
  ctx.fillStyle = robeDark;
  ctx.beginPath();
  ctx.moveTo(-10, -110);
  ctx.quadraticCurveTo(-44 + capeWave, -55, -36 + capeWave, -4);
  ctx.lineTo(14, -8);
  ctx.closePath();
  ctx.fill();

  // Wizard Robe Body
  ctx.fillStyle = robe;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-18, -108);
  ctx.lineTo(18, -108);
  ctx.lineTo(28, -4);
  ctx.lineTo(-26, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold Sash & Mystic Emblem
  ctx.fillStyle = pal.accent;
  ctx.fillRect(-20, -68, 40, 8);

  // Head + Glowing Wizard Eyes + Beard/Hair
  ctx.fillStyle = pal.skin;
  ctx.beginPath(); ctx.arc(2, -124, 14, 0, Math.PI * 2); ctx.fill();
  // Mystical glowing eyes
  ctx.fillStyle = "#00f5ff";
  ctx.beginPath(); ctx.arc(8, -125, 3, 0, Math.PI * 2); ctx.fill();

  // Pointy Wizard Hat!
  ctx.fillStyle = robeDark;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -135, 30, 7, -0.06, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-18, -136);
  ctx.lineTo(-8, -182);
  ctx.lineTo(18, -136);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Magic Staff with Glowing Crystal Orb
  ctx.save();
  ctx.translate(22, -88);
  ctx.rotate(staffAngle);
  ctx.strokeStyle = "#8c5120";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 48);
  ctx.lineTo(0, -62);
  ctx.stroke();
  // Crystal Orb at tip
  const orbGrad = ctx.createRadialGradient(0, -70, 2, 0, -70, 14);
  orbGrad.addColorStop(0, "#ffffff");
  orbGrad.addColorStop(0.5, pal.energy);
  orbGrad.addColorStop(1, "rgba(162, 155, 254, 0)");
  ctx.fillStyle = orbGrad;
  ctx.beginPath(); ctx.arc(0, -70, 14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.restore();

  // Wizard Bespoke Spell VFX!
  if (f.state === "Attack") {
    if (f.moveType === "jab" && p > 0.25 && p < 0.78) {
      // Arcane Spark Burst ahead
      const bx = 95, by = -95;
      const g = ctx.createRadialGradient(bx, by, 5, bx, by, 48);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.45, pal.energy);
      g.addColorStop(1, "rgba(162, 155, 254, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by, 48, 0, Math.PI * 2); ctx.fill();
    } else if (f.moveType === "kick" && p > 0.28 && p < 0.85) {
      // THUNDER STRIKE COLUMN AT strikeOffset (185px ahead)!
      const tx = 185;
      ctx.save();
      ctx.strokeStyle = "#fff200";
      ctx.shadowColor = "#00f5ff";
      ctx.shadowBlur = 18;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(tx - 10, -340);
      ctx.lineTo(tx + 18, -240);
      ctx.lineTo(tx - 16, -155);
      ctx.lineTo(tx + 14, -75);
      ctx.lineTo(tx, 0);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.stroke();
      // Ground impact ring
      ctx.fillStyle = "rgba(255, 242, 0, 0.5)";
      ctx.beginPath(); ctx.ellipse(tx, 0, 48, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (f.moveType === "super" && p > 0.22) {
      // METEOR STORM: 4 Fiery Meteors raining diagonally!
      for (let i = 0; i < 4; i++) {
        const mp = (p - 0.22 - i * 0.1) * 2.2;
        if (mp < 0 || mp > 1.2) continue;
        const t = Math.min(1, mp);
        const mx = 70 + i * 95 + t * 45;
        const my = -360 + t * 355;
        // Fire tail
        const tg = ctx.createLinearGradient(mx - 40, my - 90, mx, my);
        tg.addColorStop(0, "rgba(255, 71, 87, 0)");
        tg.addColorStop(1, "rgba(255, 165, 2, 0.95)");
        ctx.strokeStyle = tg;
        ctx.lineWidth = 26;
        ctx.beginPath(); ctx.moveTo(mx - 42, my - 96); ctx.lineTo(mx, my); ctx.stroke();
        // Molten rock core
        ctx.fillStyle = "#ff4757";
        ctx.beginPath(); ctx.arc(mx, my, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff200";
        ctx.beginPath(); ctx.arc(mx + 4, my + 4, 11, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

/* =========================================================================
 * 5. KANGAROO (루 — 긴 귀, 꼬리 지탱 양발 드롭킥, 주머니, 복싱 글러브, 스프링 점프)
 * ========================================================================= */
function drawKangaroo(ctx, f, pal, timeSec) {
  const hop = Math.abs(Math.sin(timeSec * 6.5 + f.slotIndex)) * 6;
  const p = f.stateProgress || 0;
  let bodyLiftY = -hop;
  let bodyRot = 0.08;
  let tailPlant = false;
  let kickExt = 0;
  let fHand = { x: 26, y: -96 };
  let bHand = { x: 8, y: -92 };

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      // Fast Kangaroo Boxing Flurry
      const punch = Math.sin(p * Math.PI * 2);
      fHand = { x: 26 + Math.max(0, punch) * 56, y: -98 };
      bHand = { x: 14 + Math.max(0, -punch) * 56, y: -92 };
      bodyRot = 0.2;
    } else if (f.moveType === "kick") {
      // SIGNATURE TAIL-STAND DOUBLE DROPKICK!
      tailPlant = true;
      kickExt = p < 0.3 ? p / 0.3 : (p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3);
      bodyLiftY = -34 * kickExt;
      bodyRot = -0.35 * kickExt;
      fHand = { x: -8, y: -112 };
      bHand = { x: -20, y: -102 };
    } else if (f.moveType === "hadoken") {
      const ext = Math.sin(p * Math.PI);
      fHand = { x: 22 + 44 * ext, y: -104 };
      bodyRot = 0.24 * ext;
    } else if (f.moveType === "super") {
      // MEGA TAIL-SPRING STOMP!
      const arc = Math.sin(p * Math.PI);
      bodyLiftY = -135 * arc;
      kickExt = p > 0.35 ? 1 : 0;
      bodyRot = p < 0.5 ? -0.3 : 0.35;
    }
  } else if (f.state === "Guard") {
    bodyLiftY = 6; bodyRot = -0.1;
    fHand = { x: 24, y: -108 }; bHand = { x: 14, y: -104 };
  } else if (f.state === "Dodge") {
    // High Spring Hop!
    bodyLiftY = -48 * Math.sin(p * Math.PI);
    bodyRot = f.dodgeDir * f.facing * 0.22;
  } else if (f.state === "Hitstun") {
    bodyRot = -0.4;
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const fur = isTeleFlash ? "#ff6b6b" : pal.primary;
  const furDark = isTeleFlash ? "#ff3838" : pal.secondary;
  const belly = pal.accent;

  ctx.save();
  ctx.translate(0, bodyLiftY);

  // Thick Muscular Kangaroo Tail (plants on floor during Tail-Stand Kick!)
  ctx.strokeStyle = furDark;
  ctx.lineWidth = 17;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-12, -52);
  if (tailPlant) {
    ctx.quadraticCurveTo(-46, -24, -22, -bodyLiftY - 4);
  } else {
    const tailWag = Math.sin(timeSec * 6) * 8;
    ctx.quadraticCurveTo(-48, -32 + tailWag, -66, -12 + tailWag);
  }
  ctx.stroke();

  // Powerful Bent Hind Legs (BOTH kick forward during Tail-Stand Kick!)
  if (kickExt > 0.05) {
    // Both huge hind legs blasting forward!
    const kx = 24 + 78 * kickExt;
    const ky = -52 - 22 * kickExt;
    drawHumanoidLimb(ctx, -6, -54, 24, -44, kx - 8, ky + 10, furDark, 18);
    drawHumanoidLimb(ctx, 4, -50, 32, -48, kx, ky, fur, 19);
    // Big kangaroo feet
    ctx.fillStyle = furDark;
    ctx.beginPath(); ctx.ellipse(kx + 8, ky + 10, 18, 8, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fur;
    ctx.beginPath(); ctx.ellipse(kx + 12, ky, 19, 9, -0.2, 0, Math.PI * 2); ctx.fill();
  } else {
    // Standing springy hind legs
    drawHumanoidLimb(ctx, -8, -54, -22, -26, -16, -6, furDark, 16);
    ctx.fillStyle = furDark;
    ctx.beginPath(); ctx.ellipse(-6, -4, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
    drawHumanoidLimb(ctx, 6, -54, 2, -26, 12, -6, fur, 17);
    ctx.fillStyle = fur;
    ctx.beginPath(); ctx.ellipse(24, -4, 19, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Kangaroo Torso & Pouch
  ctx.save();
  ctx.translate(0, -64);
  ctx.rotate(bodyRot);
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(0, -14, 22, 36, 0.1, 0, Math.PI * 2);
  ctx.fill();
  // Cream Belly + Pouch line
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(7, -8, 13, 25, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = furDark; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(7, 0, 10, 0.15, Math.PI - 0.15); ctx.stroke();

  // Kangaroo Head (Snout + Long Twitching Ears!)
  ctx.save();
  ctx.translate(6, -60);
  const earTwitch = Math.sin(timeSec * 8) * 0.08;
  // Back & Front Long Ears
  ctx.fillStyle = furDark;
  ctx.save(); ctx.rotate(-0.35 + earTwitch);
  ctx.beginPath(); ctx.ellipse(-6, -24, 6, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.fillStyle = fur;
  ctx.save(); ctx.rotate(-0.1 - earTwitch);
  ctx.beginPath(); ctx.ellipse(0, -25, 6.5, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  // Head & Long Snout
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(2, 0, 16, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(16, 3, 12, 8, 0.1, 0, Math.PI * 2); ctx.fill();
  // Nose & Fierce Eye
  ctx.fillStyle = "#1e1e1e";
  ctx.beginPath(); ctx.arc(26, 1, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(6, -5, 4.5, 3.5);
  ctx.restore();
  ctx.restore();

  // Arms + Boxing Gloves
  drawHumanoidLimb(ctx, 2, -96, (bHand.x + 2) * 0.5, -86, bHand.x, bHand.y, furDark, 10);
  drawBoxingGlove(ctx, bHand.x, bHand.y, pal.glove, "#fff", 11);
  drawHumanoidLimb(ctx, 8, -96, (fHand.x + 8) * 0.5, -86, fHand.x, fHand.y, fur, 11);
  drawBoxingGlove(ctx, fHand.x, fHand.y, pal.glove, "#fff", 12);

  // Impact Shockwave for Tail-Stand Double Kick & Mega Stomp
  if (f.state === "Attack" && f.moveType === "kick" && kickExt > 0.7) {
    ctx.strokeStyle = "rgba(255, 211, 42, 0.9)";
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(115, -72, 16, 44, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();

  if (f.state === "Attack" && f.moveType === "super" && p > 0.62) {
    const waveR = (p - 0.62) * 420;
    ctx.strokeStyle = "rgba(255, 211, 42, 0.9)";
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(20, 0, waveR, 26, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

/* =========================================================================
 * 6. TIGER (호령 — 사족/반직립 맹수 호랑이, 발톱 할퀴기, 도약 덮치기, 포효, 맹호난무)
 * ========================================================================= */
function drawTiger(ctx, f, pal, timeSec) {
  const prowl = Math.sin(timeSec * 5.5 + f.slotIndex) * 4;
  const p = f.stateProgress || 0;
  let liftY = 0;
  let bodyPitch = 0.04;
  let pawReach = 0;
  let mouthOpen = 0;

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      // Savage Claw Swipe!
      pawReach = Math.sin(p * Math.PI);
      bodyPitch = -0.18 * pawReach;
      mouthOpen = 0.5;
    } else if (f.moveType === "kick") {
      // Predator Pounce Leap!
      const arc = Math.sin(p * Math.PI);
      liftY = -58 * arc;
      bodyPitch = p < 0.5 ? -0.25 : 0.25;
      pawReach = arc;
      mouthOpen = 1;
    } else if (f.moveType === "hadoken") {
      // Tiger Roar! Head tilts up, mouth wide open
      bodyPitch = -0.32 * Math.sin(p * Math.PI);
      mouthOpen = 1;
    } else if (f.moveType === "super") {
      // Feral Tiger Rampage!
      liftY = -24 * Math.abs(Math.sin(p * Math.PI * 3));
      bodyPitch = -0.15;
      pawReach = 1;
      mouthOpen = 1;
    }
  } else if (f.state === "Guard") {
    liftY = 12; // Low crouched beast guard
    bodyPitch = 0.12;
  } else if (f.state === "Dodge") {
    // Low four-legged Feral Dash!
    liftY = 10;
    bodyPitch = 0.08;
  } else if (f.state === "Hitstun") {
    bodyPitch = -0.35;
  } else if (f.state === "KO") {
    ctx.translate(0, -16); ctx.rotate(-Math.PI * 0.45);
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const fur = isTeleFlash ? "#ff4757" : pal.primary;
  const stripe = pal.secondary;
  const belly = pal.accent;

  ctx.save();
  ctx.translate(0, liftY + prowl * 0.3);
  ctx.rotate(bodyPitch);

  // Long Swishing Striped Tail
  const wag = Math.sin(timeSec * 7) * 14;
  ctx.strokeStyle = fur;
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-42, -54);
  ctx.bezierCurveTo(-72, -62 + wag, -84, -95 - wag, -68, -112 + wag * 0.5);
  ctx.stroke();

  // Hind Legs
  drawHumanoidLimb(ctx, -32, -46, -46, -22, -38, -4, fur, 16);
  drawHumanoidLimb(ctx, -20, -44, -26, -20, -14, -4, fur, 16);

  // Muscular Feline Torso (Horizontal Predator Silhouette!)
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(-4, -56, 46, 26, -0.08, 0, Math.PI * 2);
  ctx.fill();
  // White Belly
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(-2, -42, 34, 11, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Iconic Tiger Black Stripes on Body
  ctx.strokeStyle = stripe;
  ctx.lineWidth = 4.5;
  for (const sx of [-28, -14, 0, 14]) {
    ctx.beginPath();
    ctx.moveTo(sx, -79);
    ctx.lineTo(sx - 5, -54);
    ctx.stroke();
  }

  // Front Legs / Claws (Extends fiercely during Swipe/Pounce!)
  const fPawX = 32 + pawReach * 58;
  const fPawY = -4 - pawReach * 68;
  drawHumanoidLimb(ctx, 22, -52, 26 + pawReach * 24, -28 - pawReach * 28, fPawX, fPawY, fur, 16);
  // Sharp White Claws when attacking!
  if (pawReach > 0.2) {
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
    for (let c = -1; c <= 1; c++) {
      ctx.beginPath();
      ctx.moveTo(fPawX + 4, fPawY + c * 6);
      ctx.lineTo(fPawX + 19, fPawY + c * 9 + 4);
      ctx.stroke();
    }
  }

  // Tiger Head (Pointed Ears, Mane Ruff, Fangs, Fierce Eyes)
  ctx.save();
  ctx.translate(42, -74);
  // Ears
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(-18, -32); ctx.lineTo(-2, -22); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(2, -18); ctx.lineTo(6, -34); ctx.lineTo(14, -20); ctx.closePath(); ctx.fill();
  // Main Head
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
  // Cheek Fur (white)
  ctx.fillStyle = belly;
  ctx.beginPath(); ctx.ellipse(10, 8, 12, 9, 0, 0, Math.PI * 2); ctx.fill();
  // Forehead Stripes
  ctx.strokeStyle = stripe; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6, -18); ctx.lineTo(2, -10);
  ctx.moveTo(4, -19); ctx.lineTo(6, -10);
  ctx.stroke();
  // Glowing Fierce Eye
  ctx.fillStyle = "#ffd32a";
  ctx.beginPath(); ctx.ellipse(9, -6, 5, 3, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#000";
  ctx.fillRect(10, -7, 2, 3);
  // Snout & Roaring Jaws with Fangs
  ctx.fillStyle = "#ff7675";
  ctx.beginPath(); ctx.arc(20, 2, 3.5, 0, Math.PI * 2); ctx.fill();
  if (mouthOpen > 0.2) {
    ctx.fillStyle = "#6c0a16";
    ctx.beginPath(); ctx.ellipse(15, 11, 10, 8 * mouthOpen, 0.1, 0, Math.PI * 2); ctx.fill();
    // Fangs
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.moveTo(18, 5); ctx.lineTo(20, 12); ctx.lineTo(23, 5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(16, 17); ctx.lineTo(18, 11); ctx.lineTo(20, 17); ctx.fill();
  }
  ctx.restore();

  ctx.restore();

  // Tiger Bespoke Claw & Roar VFX!
  if (f.state === "Attack") {
    if ((f.moveType === "jab" || f.moveType === "kick") && p > 0.18 && p < 0.78) {
      // 3-Line Savage Claw Slash Arcs!
      ctx.save();
      ctx.strokeStyle = pal.energy;
      ctx.shadowColor = "#ff4757";
      ctx.shadowBlur = 10;
      ctx.lineWidth = 5;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(46, -68 + i * 14, 62, -0.85, 0.55);
        ctx.stroke();
      }
      ctx.restore();
    } else if (f.moveType === "hadoken" && p > 0.18 && p < 0.65) {
      // Expanding Roar Sonic Rings from Jaws
      for (let i = 0; i < 3; i++) {
        const r = 18 + ((p * 120 + i * 26) % 78);
        ctx.strokeStyle = `rgba(255, 159, 26, ${1 - r / 90})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(68, -72, r, -0.65, 0.65);
        ctx.stroke();
      }
    } else if (f.moveType === "super" && p > 0.2 && p < 0.88) {
      // FERAL TIGER RAMPAGE: Huge X-Shaped Blazing Claw Slashes!
      ctx.save();
      ctx.strokeStyle = "#ff4757";
      ctx.shadowColor = "#ffd32a";
      ctx.shadowBlur = 14;
      ctx.lineWidth = 8;
      for (let i = 0; i < 4; i++) {
        const sx = 80 + i * 72;
        const sy = -85 + (i % 2 === 0 ? -15 : 15);
        ctx.beginPath();
        ctx.moveTo(sx - 44, sy - 44); ctx.lineTo(sx + 44, sy + 44);
        ctx.moveTo(sx + 44, sy - 44); ctx.lineTo(sx - 44, sy + 44);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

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

function drawHumanoidLimb(ctx, x1, y1, cx, cy, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(cx, cy);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/* =========================================================================
 * CHARACTER-SPECIFIC PROJECTILE RENDERER
 * ========================================================================= */
export function drawProjectile(ctx, p, timeSec) {
  ctx.save();
  const dir = p.vx >= 0 ? 1 : -1;
  const kind = p.kind || "energyOrb";
  const color = p.color || "#00d2d3";

  if (kind === "fireball") {
    // Wizard Fireball
    const tail = ctx.createLinearGradient(p.x - dir * 82, p.y, p.x, p.y);
    tail.addColorStop(0, "rgba(255, 71, 87, 0)");
    tail.addColorStop(1, "#ff6b2b");
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.ellipse(p.x - dir * 32, p.y, 48, 22 + Math.sin(timeSec * 35) * 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.radius + 8);
    g.addColorStop(0, "#fffde7");
    g.addColorStop(0.45, "#ffa502");
    g.addColorStop(0.8, "#ff4757");
    g.addColorStop(1, "rgba(255, 71, 87, 0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + 8, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "windCrescent") {
    // Taekwondo Wind Slash Blade
    ctx.translate(p.x, p.y);
    ctx.scale(dir, 1);
    ctx.strokeStyle = "#18dcff";
    ctx.shadowColor = "#18dcff";
    ctx.shadowBlur = 12;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(-14, 0, 34, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (kind === "boomerang") {
    // Kangaroo Spinning Outback Boomerang
    ctx.translate(p.x, p.y);
    ctx.rotate(timeSec * 18 * dir);
    ctx.strokeStyle = "#ffd32a";
    ctx.shadowColor = "#ffa502";
    ctx.shadowBlur = 8;
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-22, -16);
    ctx.quadraticCurveTo(10, -4, -18, 20);
    ctx.stroke();
    ctx.strokeStyle = "#ff4757";
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (kind === "roarWave") {
    // Tiger Golden Roar Sonic Shockwave
    ctx.translate(p.x, p.y);
    ctx.scale(dir, 1);
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i === 0 ? "#fff200" : "#ff9f1a";
      ctx.lineWidth = 6 - i * 1.5;
      ctx.beginPath();
      ctx.arc(-i * 14, 0, 34 - i * 5, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    }
  } else if (kind === "shockwave") {
    // Boxer Shockwave Fist Wave
    ctx.translate(p.x, p.y);
    ctx.scale(dir, 1);
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(-8, 0, 26, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.stroke();
  } else {
    // Classic Hadoken Energy Orb
    const tailGrad = ctx.createLinearGradient(p.x - dir * 70, p.y, p.x, p.y);
    tailGrad.addColorStop(0, "rgba(30,144,255,0)");
    tailGrad.addColorStop(1, color);
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.ellipse(p.x - dir * 24, p.y, 44, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.radius + 8);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.5, color);
    g.addColorStop(1, "rgba(30,144,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
