/**
 * MOTION FIGHTER 2 — 고품질 아케이드 2D 격투 캐릭터 렌더러 (v5.2.0, 오리지널 6종 + 아케이드 스프라이트 3종 = 총 9종)
 * - 척추 연동 Forward Kinematics + 클램프 2-Bone IK (어깨/머리 이탈 및 팔다리 고무줄 늘어남 완벽 제거)
 * - 이음새 없는 통합 관절 외곽선(Zero-Seam Articulated Limbs) + 3톤 셀 셰이딩 + 안쪽 관절 주름
 * - 아케이드 픽셀아트 스프라이트 캐릭터 지원(엘레나 / 하루카 / 발키리아) + 프로시저럴 호흡·돌진·잔상·히트플래시
 * - 선딜·임팩트·회수 타격감 곡선 + 모션 스미어 잔상 + 2x HiDPI 오프스크린 스프라이트 캐싱(60fps)
 */

import { getCharacterById } from "../config/characters.js?v=5.2.0";

const _shadeCache = new Map();
const _spriteCache = new Map();
const _imgSheetCache = new Map();
const _imgLoadListeners = new Set();
const INK = "#141722";

export function onSpriteAssetLoad(fn) {
  _imgLoadListeners.add(fn);
  return () => _imgLoadListeners.delete(fn);
}

function getSpriteAsset(src, altTintColor = null) {
  if (typeof Image === "undefined" || !src) return null;
  let entry = _imgSheetCache.get(src);
  if (!entry) {
    entry = { img: new Image(), ready: false, flashCanvas: null, altMap: new Map() };
    entry.img.onload = () => {
      entry.ready = true;
      // Pre-bake crisp white hit-flash silhouette once on load (zero per-frame overhead)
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

/* =========================================================================
 * ANATOMY, KINEMATICS, EASING & ZERO-SEAM 2-BONE LIMB ENGINE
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

function shadeHex(hex, amount) {
  const key = `${hex}_${amount}`;
  const hit = _shadeCache.get(key);
  if (hit) return hit;
  if (!hex || hex[0] !== "#") return hex || "#888888";
  const clean = hex.slice(1);
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
  const out = `rgb(${r},${g},${b})`;
  _shadeCache.set(key, out);
  return out;
}

/**
 * Fighting-game snappy impact curve: fast ease-out snap -> strong active hold -> smooth recovery
 */
function snapEase(p, snapEnd = 0.24, holdEnd = 0.62) {
  if (p <= 0) return 0;
  if (p < snapEnd) {
    const t = p / snapEnd;
    return 1 - (1 - t) * (1 - t) * (1 - t);
  }
  if (p < holdEnd) return 1;
  const t = Math.min(1, (p - holdEnd) / Math.max(0.01, 1 - holdEnd));
  return 1 - t * t * (3 - 2 * t);
}

/**
 * Fighting-game windup -> explosive snap -> hold -> recovery curve (returns [-0.24 .. 1.0])
 */
function windupSnap(p, windEnd = 0.16, snapEnd = 0.30, holdEnd = 0.64) {
  if (p <= 0) return 0;
  if (p < windEnd) {
    return -0.24 * Math.sin((p / windEnd) * Math.PI * 0.5);
  }
  if (p < snapEnd) {
    const t = (p - windEnd) / Math.max(0.01, snapEnd - windEnd);
    const e = 1 - (1 - t) * (1 - t) * (1 - t);
    return -0.24 + 1.24 * e;
  }
  if (p < holdEnd) return 1;
  const t = Math.min(1, (p - holdEnd) / Math.max(0.01, 1 - holdEnd));
  return 1 - t * t * (3 - 2 * t);
}

/**
 * Forward Kinematics: maps torso-local coordinates (lx, ly) into character space
 * so shoulders, neck, and head NEVER detach when torso leans!
 */
function torsoToChar(hipX, hipY, lean, lx, ly) {
  const c = Math.cos(lean);
  const s = Math.sin(lean);
  return {
    x: hipX + lx * c - ly * s,
    y: hipY + lx * s + ly * c
  };
}

/**
 * Exact Clamped 2-Bone Inverse Kinematics.
 * Strictly preserves bone lengths (len1, len2) and returns clamped wrist/ankle (ex, ey),
 * exact elbow/knee (mx, my), and segment angles (a1, a2).
 */
function solveIKClamped(x1, y1, tx, ty, len1, len2, bendDir = 1) {
  const dx = tx - x1;
  const dy = ty - y1;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = len1 + len2 - 0.8;
  const minReach = Math.abs(len1 - len2) + 2.5;
  const dist = Math.max(minReach, Math.min(maxReach, rawDist || 0.001));
  const ux = rawDist > 0.001 ? dx / rawDist : 1;
  const uy = rawDist > 0.001 ? dy / rawDist : 0;
  const ex = x1 + ux * dist;
  const ey = y1 + uy * dist;

  const a = (len1 * len1 - len2 * len2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, len1 * len1 - a * a));
  const px = x1 + a * ux;
  const py = y1 + a * uy;
  const mx = px + bendDir * (-uy) * h;
  const my = py + bendDir * ux * h;

  return {
    mx, my, ex, ey,
    a1: Math.atan2(my - y1, mx - x1),
    a2: Math.atan2(ey - my, ex - mx)
  };
}

/**
 * Traces a sculpted anatomical bone silhouette in local space along +X (length = len)
 */
function traceBonePath(ctx, len, r1, r2, bulge = 0.18) {
  const midTop = (r1 * 0.56 + r2 * 0.44) * (1 + bulge);
  const midBot = (r1 * 0.54 + r2 * 0.46) * (1 + bulge * 0.72);
  ctx.beginPath();
  ctx.arc(0, 0, r1, Math.PI * 0.5, Math.PI * 1.5);
  ctx.quadraticCurveTo(len * 0.38, -midTop, len, -r2);
  ctx.arc(len, 0, r2, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.quadraticCurveTo(len * 0.44, midBot, 0, r1);
  ctx.closePath();
}

/**
 * Zero-Seam 2-Bone Articulated Limb Renderer:
 * Pass 1: Unified outer ink stroke across bone 1 + joint + bone 2
 * Pass 2: Seamless anatomical fill covering internal overlap (ZERO black rings at elbows/knees!)
 * Pass 3: Continuous cel-shaded core shadow + crisp upper rim highlight
 * Pass 4: Delicate concave inner joint crease + optional sleeve cuff / wrist wrap / shin guard
 */
function drawArticulatedLimb(
  ctx, x1, y1, tx, ty, len1, len2, bendDir,
  r0, rMid, r2, lightCol, baseCol, darkCol, opts = null
) {
  const ik = solveIKClamped(x1, y1, tx, ty, len1, len2, bendDir);
  const { mx, my, ex, ey, a1, a2 } = ik;
  const l1 = Math.hypot(mx - x1, my - y1);
  const l2 = Math.hypot(ex - mx, ey - my);
  if (l1 < 1 || l2 < 1) return ik;

  const outline = (opts && opts.outline) || INK;
  const outlineW = (opts && opts.outlineW) || 1.9;
  const bulge1 = (opts && opts.bulge1 !== undefined) ? opts.bulge1 : 0.22;
  const bulge2 = (opts && opts.bulge2 !== undefined) ? opts.bulge2 : 0.16;

  // --- PASS 1: Continuous Unified Outer Ink Silhouette ---
  ctx.strokeStyle = outline;
  ctx.lineWidth = outlineW * 2;
  ctx.lineJoin = "round";

  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(a1);
  traceBonePath(ctx, l1, r0, rMid, bulge1);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(a2);
  traceBonePath(ctx, l2, rMid, r2, bulge2);
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(mx, my, rMid, 0, Math.PI * 2);
  ctx.stroke();

  // --- PASS 2: Seamless Anatomical Base Fill (erases all interior seam rings!) ---
  ctx.fillStyle = baseCol;

  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(a1);
  traceBonePath(ctx, l1, r0, rMid, bulge1);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(a2);
  traceBonePath(ctx, l2, rMid, r2, bulge2);
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(mx, my, rMid + 0.35, 0, Math.PI * 2);
  ctx.fill();

  // --- PASS 3: Continuous 3-Tone Cel Shading (Core Shadow + Rim Highlight) ---
  // Bone 1 shading
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(a1);
  ctx.lineCap = "round";
  ctx.strokeStyle = darkCol;
  ctx.lineWidth = Math.max(2.2, (r0 + rMid) * 0.24);
  ctx.beginPath();
  ctx.moveTo(l1 * 0.12, r0 * 0.50);
  ctx.quadraticCurveTo(l1 * 0.48, ((r0 + rMid) * 0.52) * (1 + bulge1 * 0.55), l1 * 0.90, rMid * 0.46);
  ctx.stroke();

  ctx.strokeStyle = lightCol;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(l1 * 0.14, -r0 * 0.56);
  ctx.quadraticCurveTo(l1 * 0.42, -((r0 + rMid) * 0.55) * (1 + bulge1 * 0.65), l1 * 0.82, -rMid * 0.52);
  ctx.stroke();
  ctx.restore();

  // Bone 2 shading
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(a2);
  ctx.lineCap = "round";
  ctx.strokeStyle = darkCol;
  ctx.lineWidth = Math.max(2.0, (rMid + r2) * 0.23);
  ctx.beginPath();
  ctx.moveTo(l2 * 0.08, rMid * 0.46);
  ctx.quadraticCurveTo(l2 * 0.46, ((rMid + r2) * 0.50) * (1 + bulge2 * 0.5), l2 * 0.88, r2 * 0.45);
  ctx.stroke();

  ctx.strokeStyle = lightCol;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(l2 * 0.14, -rMid * 0.52);
  ctx.quadraticCurveTo(l2 * 0.44, -((rMid + r2) * 0.52) * (1 + bulge2 * 0.6), l2 * 0.84, -r2 * 0.48);
  ctx.stroke();

  // Optional distal cuff / wrist tape / shin guard aligned to bone 2
  if (opts && opts.cuffColor) {
    const cLen = opts.cuffLen || 9;
    ctx.fillStyle = opts.cuffColor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    drawRoundedRect(ctx, l2 - cLen, -r2 - 1.2, cLen + 1, (r2 + 1.2) * 2, 2.5);
    ctx.fill();
    ctx.stroke();
  }
  if (opts && opts.shinGuardColor) {
    ctx.fillStyle = opts.shinGuardColor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    drawRoundedRect(ctx, l2 * 0.22, -rMid * 0.78, l2 * 0.66, (rMid + r2) * 0.78, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.fillRect(l2 * 0.28, -rMid * 0.55, l2 * 0.50, 2.2);
  }
  if (opts && opts.stripesColor) {
    ctx.fillStyle = opts.stripesColor;
    for (let s = 0.25; s <= 0.72; s += 0.24) {
      const sx = l2 * s;
      ctx.beginPath();
      ctx.moveTo(sx - 2, -rMid * 0.68);
      ctx.lineTo(sx + 2, -rMid * 0.68);
      ctx.lineTo(sx - 1, r2 * 0.22);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // --- PASS 4: Subtle Anatomical Inner Joint Fold Crease (ONLY when visibly bent) ---
  const u1x = (x1 - mx) / l1;
  const u1y = (y1 - my) / l1;
  const u2x = (ex - mx) / l2;
  const u2y = (ey - my) / l2;
  const dot = u1x * u2x + u1y * u2y; // -1 = straight, > -0.82 = bent
  if (dot > -0.86) {
    const bx = u1x + u2x;
    const by = u1y + u2y;
    const bLen = Math.hypot(bx, by);
    if (bLen > 0.01) {
      const nx = bx / bLen;
      const ny = by / bLen;
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 1.7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(mx + nx * rMid * 0.15, my + ny * rMid * 0.15);
      ctx.lineTo(mx + nx * rMid * 0.78, my + ny * rMid * 0.78);
      ctx.stroke();

      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(mx + nx * rMid * 0.45, my + ny * rMid * 0.45);
      ctx.lineTo(mx + nx * rMid * 0.92, my + ny * rMid * 0.92);
      ctx.stroke();
    }
  }

  return ik;
}

/**
 * Welds head naturally to torso with muscular neck, trapezius taper, and jaw cast shadow
 */
function drawNeckAndTraps(ctx, neckBase, headPos, skinLight, skin, skinDark, outline = INK) {
  const dx = headPos.x - neckBase.x;
  const dy = headPos.y - neckBase.y;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(neckBase.x, neckBase.y);
  ctx.rotate(ang);

  ctx.fillStyle = skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-2, -10.5);
  ctx.quadraticCurveTo(len * 0.45, -7.2, len * 0.85, -6.5);
  ctx.lineTo(len * 0.85, 6.5);
  ctx.quadraticCurveTo(len * 0.45, 7.2, -2, 10.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jaw cast shadow & sternocleidomastoid line
  ctx.fillStyle = skinDark;
  ctx.beginPath();
  ctx.moveTo(len * 0.28, -5.5);
  ctx.lineTo(len * 0.82, -5.5);
  ctx.lineTo(len * 0.82, 5.5);
  ctx.lineTo(len * 0.48, 4.5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = skinLight;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(2, -5.2);
  ctx.lineTo(len * 0.52, -4.4);
  ctx.stroke();

  ctx.restore();
}

/**
 * Fighting-game tapered crescent motion smear for crisp punches, kicks, and slashes
 */
function drawMotionSmear(ctx, cx, cy, radius, startAng, endAng, outerCol, innerCol, maxWidth = 16) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = outerCol;
  ctx.lineWidth = maxWidth;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAng, endAng);
  ctx.stroke();

  ctx.strokeStyle = innerCol;
  ctx.lineWidth = maxWidth * 0.45;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 1.5, startAng + (endAng - startAng) * 0.14, endAng);
  ctx.stroke();
  ctx.restore();
}

/* =========================================================================
 * UPGRADED 2x HiDPI ANIME/ARCADE FIGHTER FACE & GEAR SPRITES
 * ========================================================================= */
function drawRealisticFace(ctx, {
  skin, skinLight, skinDark, hair, hairLight, eyeColor = "#1a1f2c",
  headbandColor = null, timeSec = 0, hairStyle = "spiky", intense = false, glowingEyes = false
}) {
  // Dynamic fluttering headband ribbons behind cached head sprite
  if (headbandColor) {
    const wave1 = Math.sin(timeSec * 13) * 8.5;
    const wave2 = Math.cos(timeSec * 15) * 7.5;
    const darkBand = shadeHex(headbandColor, -40);
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.4;
    ctx.beginPath();
    ctx.moveTo(-12, -13);
    ctx.quadraticCurveTo(-29, -15 + wave1, -48, -5 + wave1);
    ctx.stroke();

    ctx.strokeStyle = darkBand;
    ctx.lineWidth = 5.6;
    ctx.beginPath();
    ctx.moveTo(-12, -10.5);
    ctx.quadraticCurveTo(-25, -2 + wave2, -39, 8 + wave2);
    ctx.stroke();

    ctx.strokeStyle = headbandColor;
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(-12, -13);
    ctx.quadraticCurveTo(-28, -14 + wave1, -47, -6 + wave1);
    ctx.stroke();

    ctx.strokeStyle = shadeHex(headbandColor, 34);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-14, -14.5);
    ctx.quadraticCurveTo(-28, -15.5 + wave1, -43, -8 + wave1);
    ctx.stroke();
    ctx.restore();
  }

  const key = `face51_${skin}_${hair}_${eyeColor}_${headbandColor || ""}_${hairStyle}_${intense ? 1 : 0}_${glowingEyes ? 1 : 0}`;
  stampSprite(ctx, key, 72, 72, 34, 42, (sctx) => {
    // 1. Back hair volume
    sctx.fillStyle = shadeHex(hair, -22);
    sctx.strokeStyle = INK;
    sctx.lineWidth = 1.7;
    sctx.lineJoin = "round";
    if (hairStyle === "spiky") {
      sctx.beginPath();
      sctx.moveTo(-14, -7);
      sctx.lineTo(-25, -14); sctx.lineTo(-17, -20);
      sctx.lineTo(-24, -28); sctx.lineTo(-9, -27);
      sctx.lineTo(-1, -34); sctx.lineTo(8, -26);
      sctx.lineTo(18, -22); sctx.lineTo(17, -12);
      sctx.lineTo(-10, 2);
      sctx.closePath();
      sctx.fill(); sctx.stroke();
    } else if (hairStyle === "swept") {
      sctx.beginPath();
      sctx.moveTo(-15, -4);
      sctx.quadraticCurveTo(-27, -16, -15, -28);
      sctx.quadraticCurveTo(2, -35, 19, -18);
      sctx.lineTo(15, -9);
      sctx.lineTo(-10, 4);
      sctx.closePath();
      sctx.fill(); sctx.stroke();
    }

    // 2. Sculpted Athletic Jaw & Head Profile
    const faceGrad = sctx.createLinearGradient(-11, -18, 17, 15);
    faceGrad.addColorStop(0, skinLight);
    faceGrad.addColorStop(0.55, skin);
    faceGrad.addColorStop(1, skinDark);
    sctx.fillStyle = faceGrad;
    sctx.strokeStyle = INK;
    sctx.lineWidth = 1.85;
    sctx.beginPath();
    sctx.moveTo(-12, -16);
    sctx.quadraticCurveTo(3, -22, 14.5, -12);
    sctx.lineTo(16, -4);
    sctx.lineTo(19, 1.5); // Sharp nose tip
    sctx.lineTo(15.5, 4.2);
    sctx.lineTo(15.2, 8.2);
    sctx.lineTo(13.5, 13.5); // Strong chin
    sctx.lineTo(3, 16.5); // Crisp jawline
    sctx.lineTo(-10.5, 10.5);
    sctx.quadraticCurveTo(-16, -2, -12, -16);
    sctx.closePath();
    sctx.fill(); sctx.stroke();

    // Cheekbone & under-jaw cel shadow
    sctx.fillStyle = "rgba(45, 18, 12, 0.16)";
    sctx.beginPath();
    sctx.moveTo(-6, 5);
    sctx.lineTo(9, 7.5);
    sctx.lineTo(3, 15.5);
    sctx.lineTo(-9.5, 10);
    sctx.closePath();
    sctx.fill();

    // Nose bridge highlight
    sctx.strokeStyle = skinLight;
    sctx.lineWidth = 1.3;
    sctx.beginPath();
    sctx.moveTo(14.5, -3.5);
    sctx.lineTo(17.5, 1.2);
    sctx.stroke();

    // Sculpted Ear + Inner Concha
    sctx.fillStyle = skin;
    sctx.strokeStyle = INK;
    sctx.lineWidth = 1.5;
    sctx.beginPath();
    sctx.ellipse(-9, 1.5, 3.6, 5.6, -0.15, 0, Math.PI * 2);
    sctx.fill(); sctx.stroke();
    sctx.strokeStyle = skinDark;
    sctx.lineWidth = 1.2;
    sctx.beginPath();
    sctx.arc(-8.8, 1.5, 2.0, -1.2, 1.4);
    sctx.stroke();

    // 3. Intense Anime/Arcade Fighting Eye
    if (glowingEyes) {
      sctx.fillStyle = "#00f5ff";
      sctx.beginPath();
      sctx.moveTo(3.5, -5.2); sctx.lineTo(14.5, -5.2); sctx.lineTo(13, -1); sctx.lineTo(4.5, -1);
      sctx.closePath();
      sctx.fill();
      sctx.fillStyle = "#ffffff";
      sctx.beginPath(); sctx.ellipse(9.5, -3, 3.5, 1.3, 0, 0, Math.PI * 2); sctx.fill();
    } else {
      sctx.fillStyle = "#ffffff";
      sctx.beginPath();
      sctx.moveTo(3.5, -4.6); sctx.lineTo(14.2, -5.0); sctx.lineTo(12.8, -0.8); sctx.lineTo(4.8, -0.8);
      sctx.closePath();
      sctx.fill();
      // Upper lash liner
      sctx.strokeStyle = INK;
      sctx.lineWidth = 1.9;
      sctx.beginPath(); sctx.moveTo(3, -4.6); sctx.lineTo(14.6, -5.2); sctx.stroke();
      // Iris + Pupil + Specular glint
      sctx.fillStyle = eyeColor;
      sctx.beginPath(); sctx.arc(9.8, -2.7, 2.3, 0, Math.PI * 2); sctx.fill();
      sctx.fillStyle = "#0b0d14";
      sctx.beginPath(); sctx.arc(10.2, -2.7, 1.15, 0, Math.PI * 2); sctx.fill();
      sctx.fillStyle = "#ffffff";
      sctx.fillRect(10.6, -4.0, 1.25, 1.25);
    }

    // Sharp Determined Brow
    sctx.strokeStyle = INK;
    sctx.lineWidth = 2.6;
    sctx.lineCap = "round";
    sctx.beginPath();
    sctx.moveTo(2.5, intense ? -9.2 : -8.2);
    sctx.lineTo(15.2, intense ? -5.6 : -6.2);
    sctx.stroke();

    // 4. Expressive Mouth (Battle Shout / Gritted Teeth / Focused)
    if (intense) {
      sctx.fillStyle = "#4d1216";
      sctx.strokeStyle = INK;
      sctx.lineWidth = 1.4;
      sctx.beginPath();
      sctx.moveTo(6.5, 7.6);
      sctx.lineTo(14.8, 7.2);
      sctx.quadraticCurveTo(14.2, 12.2, 10.2, 12.0);
      sctx.quadraticCurveTo(6.8, 11.4, 6.5, 7.6);
      sctx.closePath();
      sctx.fill(); sctx.stroke();
      // Upper teeth strip
      sctx.fillStyle = "#ffffff";
      sctx.fillRect(7.4, 7.8, 6.4, 1.6);
    } else {
      sctx.strokeStyle = "#4a231c";
      sctx.lineWidth = 1.7;
      sctx.lineCap = "round";
      sctx.beginPath();
      sctx.moveTo(6.8, 9.4);
      sctx.lineTo(14.0, 8.8);
      sctx.stroke();
    }

    // 5. Layered Front Hair + Cel Specular Band
    sctx.fillStyle = hair;
    sctx.strokeStyle = INK;
    sctx.lineWidth = 1.6;
    sctx.lineJoin = "round";
    if (hairStyle === "flatTop") {
      sctx.beginPath();
      sctx.moveTo(-14.5, -7);
      sctx.lineTo(-15.5, -22);
      sctx.lineTo(14.5, -23.5);
      sctx.lineTo(16, -13);
      sctx.lineTo(-4, -12);
      sctx.lineTo(-9, -6);
      sctx.lineTo(-11, 0);
      sctx.closePath();
      sctx.fill(); sctx.stroke();

      sctx.strokeStyle = hairLight;
      sctx.lineWidth = 1.6;
      sctx.beginPath();
      sctx.moveTo(-12, -20.5); sctx.lineTo(12, -21.5);
      sctx.stroke();
    } else if (hairStyle === "spiky") {
      sctx.beginPath();
      sctx.moveTo(-14, -9);
      sctx.lineTo(-11, -24);
      sctx.lineTo(2, -28);
      sctx.lineTo(16.5, -20);
      sctx.lineTo(18, -11);
      sctx.lineTo(9, -14.5);
      sctx.lineTo(4, -8.5);
      sctx.lineTo(-2, -13.5);
      sctx.lineTo(-8, -7);
      sctx.lineTo(-11, -1);
      sctx.closePath();
      sctx.fill(); sctx.stroke();

      sctx.strokeStyle = hairLight;
      sctx.lineWidth = 1.8;
      sctx.beginPath();
      sctx.moveTo(-8, -21);
      sctx.quadraticCurveTo(3, -24, 12, -17.5);
      sctx.stroke();
    } else {
      // Swept dynamic strands
      sctx.beginPath();
      sctx.moveTo(-14, -7);
      sctx.quadraticCurveTo(-13, -25, 3, -27);
      sctx.quadraticCurveTo(16, -24, 18.5, -12);
      sctx.lineTo(10, -14);
      sctx.lineTo(5, -7.5);
      sctx.lineTo(-1, -13);
      sctx.lineTo(-8, -5);
      sctx.lineTo(-11, 1);
      sctx.closePath();
      sctx.fill(); sctx.stroke();

      sctx.strokeStyle = hairLight;
      sctx.lineWidth = 1.8;
      sctx.beginPath();
      sctx.moveTo(-9, -19);
      sctx.quadraticCurveTo(3, -24, 13, -17);
      sctx.stroke();
    }

    // 6. Headband Wrap across forehead
    if (headbandColor) {
      const bGrad = sctx.createLinearGradient(0, -17, 0, -9);
      bGrad.addColorStop(0, shadeHex(headbandColor, 34));
      bGrad.addColorStop(0.55, headbandColor);
      bGrad.addColorStop(1, shadeHex(headbandColor, -38));
      sctx.fillStyle = bGrad;
      sctx.strokeStyle = INK;
      sctx.lineWidth = 1.5;
      sctx.beginPath();
      sctx.moveTo(-14.5, -16);
      sctx.lineTo(16.2, -14.8);
      sctx.lineTo(16.2, -9.6);
      sctx.lineTo(-14.5, -10.8);
      sctx.closePath();
      sctx.fill(); sctx.stroke();
    }
  });
}

function drawLeatherBoxingGlove(ctx, x, y, color, cuff, r, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const rr = Math.round(r);
  const size = rr * 3 + 16;
  stampSprite(ctx, `bglove51_${color}_${cuff}_${rr}`, size, size, size / 2, size / 2, (sctx) => {
    // Taped Wrist Cuff
    sctx.fillStyle = "#f1f2f6";
    sctx.strokeStyle = INK;
    sctx.lineWidth = 1.8;
    drawRoundedRect(sctx, -r - 6, -r * 0.52, 10, r * 1.04, 3);
    sctx.fill(); sctx.stroke();
    sctx.fillStyle = cuff;
    sctx.fillRect(-r - 4, -r * 0.44, 4.5, r * 0.88);

    // Sculpted Pro Leather Glove Body
    const g = sctx.createRadialGradient(r * 0.25, -r * 0.35, r * 0.14, 2, 0, r * 1.2);
    g.addColorStop(0, shadeHex(color, 58));
    g.addColorStop(0.52, color);
    g.addColorStop(1, shadeHex(color, -60));
    sctx.fillStyle = g;
    sctx.strokeStyle = INK;
    sctx.lineWidth = 1.9;
    sctx.beginPath();
    sctx.ellipse(2.5, 0, r * 1.12, r * 0.94, 0, 0, Math.PI * 2);
    sctx.fill(); sctx.stroke();

    // Anatomical Thumb Pad
    sctx.fillStyle = shadeHex(color, -18);
    sctx.beginPath();
    sctx.ellipse(1.5, r * 0.58, r * 0.58, r * 0.35, -0.18, 0, Math.PI * 2);
    sctx.fill(); sctx.stroke();

    // Glossy Leather Highlight
    sctx.fillStyle = "rgba(255,255,255,0.46)";
    sctx.beginPath();
    sctx.ellipse(r * 0.28, -r * 0.38, r * 0.42, r * 0.19, -0.25, 0, Math.PI * 2);
    sctx.fill();
  });
  ctx.restore();
}

function drawMartialFist(ctx, x, y, gloveColor, skin, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  stampSprite(ctx, `mfist51_${gloveColor}_${skin}`, 38, 34, 18, 17, (sctx) => {
    // Wrist strap
    sctx.fillStyle = "#f1f2f6";
    sctx.strokeStyle = INK;
    sctx.lineWidth = 1.5;
    drawRoundedRect(sctx, -9, -6, 7, 12, 2);
    sctx.fill(); sctx.stroke();

    // Fingerless Martial Glove
    const g = sctx.createLinearGradient(-3, -9, 9, 9);
    g.addColorStop(0, shadeHex(gloveColor, 42));
    g.addColorStop(0.55, gloveColor);
    g.addColorStop(1, shadeHex(gloveColor, -48));
    sctx.fillStyle = g;
    sctx.strokeStyle = INK;
    sctx.lineWidth = 1.7;
    drawRoundedRect(sctx, -4, -8.5, 13.5, 16.5, 5);
    sctx.fill(); sctx.stroke();

    // Exposed Knuckles & Thumb
    sctx.fillStyle = skin;
    sctx.beginPath();
    sctx.arc(8.5, -3.5, 3.0, 0, Math.PI * 2);
    sctx.arc(9.0, 1.5, 3.0, 0, Math.PI * 2);
    sctx.fill(); sctx.stroke();

    sctx.fillStyle = shadeHex(skin, -14);
    sctx.beginPath();
    sctx.ellipse(3.5, 6.5, 4.8, 3.0, -0.2, 0, Math.PI * 2);
    sctx.fill(); sctx.stroke();
  });
  ctx.restore();
}

function drawBareFist(ctx, x, y, skin, skinDark, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, -6, -6.5, 14, 13, 4.5);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = skinDark;
  ctx.beginPath();
  ctx.ellipse(1, 5.2, 4.5, 2.5, -0.15, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawBareFoot(ctx, x, y, skin, skinDark, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-9, -6);
  ctx.quadraticCurveTo(3, -8, 16, -1.5);
  ctx.quadraticCurveTo(18, 3.8, 11, 4.2);
  ctx.lineTo(-9.5, 4.2);
  ctx.quadraticCurveTo(-12.5, 0, -9, -6);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Sole shadow
  ctx.strokeStyle = skinDark;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-8, 2.2); ctx.lineTo(13, 2.2);
  ctx.stroke();
  ctx.restore();
}

function drawInstepFoot(ctx, x, y, guardColor, skin, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Base foot
  ctx.fillStyle = skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-9, -5.5);
  ctx.quadraticCurveTo(4, -7.5, 16.5, -1);
  ctx.quadraticCurveTo(18, 4, 11, 4.2);
  ctx.lineTo(-9.5, 4.2);
  ctx.quadraticCurveTo(-12, 0, -9, -5.5);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Armored Taekwondo Instep Protector
  ctx.fillStyle = guardColor;
  ctx.beginPath();
  ctx.moveTo(-7, -6.2);
  ctx.quadraticCurveTo(4, -8.5, 12.5, -2.2);
  ctx.lineTo(8, 2.2);
  ctx.lineTo(-7, 2.0);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(-3, -5, 9, 2.2);
  ctx.restore();
}

function drawBoxingBoot(ctx, x, y, color, trim, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-8.5, -19);
  ctx.lineTo(7.5, -19);
  ctx.lineTo(9.5, -5.5);
  ctx.lineTo(19, -2.5);
  ctx.quadraticCurveTo(20, 3.5, 15, 4);
  ctx.lineTo(-10, 4);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Trim & Laces
  ctx.fillStyle = trim;
  ctx.fillRect(-7.8, -18, 14.5, 3.6);
  ctx.fillStyle = "#e8edf5";
  ctx.fillRect(-9.5, 1.5, 28, 2.5);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(4, -13); ctx.lineTo(8.5, -13);
  ctx.moveTo(4.5, -9.5); ctx.lineTo(9, -9.5);
  ctx.moveTo(5.5, -6); ctx.lineTo(10, -6);
  ctx.stroke();
  ctx.restore();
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

  // Crisp Ground Contact Shadow (scales naturally with jump height)
  ctx.save();
  const jumpHeight = Math.max(0, (f.groundY ?? f.y) - f.y);
  const isAirborne = jumpHeight > 8 || (f.state === "Attack" && (f.moveType === "super" || f.moveType === "kick"));
  const shScale = Math.max(0.42, (isAirborne ? 0.86 : 1) - jumpHeight * 0.0028);
  const shAlpha = Math.max(0.16, 0.48 - jumpHeight * 0.0020);
  ctx.fillStyle = `rgba(0, 0, 0, ${shAlpha.toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(0, 4 + jumpHeight, 46 * shScale, 11 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.scale(f.facing, 1);

  if (jumpHeight > 14 && f.state === "Idle") {
    ctx.translate(0, -4);
    ctx.rotate(0.11);
  }

  drawAuraAndTelegraph(ctx, f, pal, timeSec);

  if (charDef.archetype === "wizard" && f.state === "Dodge") {
    const p = f.stateProgress || 0;
    ctx.globalAlpha = 0.24 + Math.abs(p - 0.5) * 1.45;
  }

  switch (charDef.archetype) {
    case "sprite":
      drawSpriteFighter(ctx, f, charDef, pal, timeSec);
      break;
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
  const y = -192;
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
    const grad = ctx.createRadialGradient(0, -78, 10, 0, -78, 108 * pulse);
    grad.addColorStop(0, "rgba(255, 246, 170, 0.82)");
    grad.addColorStop(0.5, `${pal.superColor}66`);
    grad.addColorStop(1, "rgba(255, 71, 87, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -78, 108 * pulse, 0, Math.PI * 2);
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
    ctx.strokeText("!", 0, -166);
    ctx.fillText("!", 0, -166);
    ctx.restore();
  }
}

function drawGuardShield(ctx, archetype, pal, timeSec) {
  ctx.save();
  if (archetype === "wizard") {
    ctx.translate(36, -90);
    ctx.rotate(timeSec * 0.55);
    stampSprite(ctx, "shield_wizard51", 108, 108, 54, 54, (sctx) => {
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
      sctx.strokeStyle = "rgba(0, 245, 255, 0.65)";
      sctx.lineWidth = 1.6;
      sctx.beginPath(); sctx.arc(0, 0, 32, 0, Math.PI * 2); sctx.stroke();
    });
  } else {
    ctx.translate(32, -86);
    stampSprite(ctx, "shield_martial51", 120, 120, 60, 60, (sctx) => {
      const shieldGrad = sctx.createRadialGradient(4, 0, 6, 4, 0, 56);
      shieldGrad.addColorStop(0, "rgba(112, 161, 255, 0.12)");
      shieldGrad.addColorStop(0.75, "rgba(30, 144, 255, 0.46)");
      shieldGrad.addColorStop(1, "rgba(0, 210, 255, 0.88)");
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

/* =========================================================================
 * 1. KARATE (류 — 척추 연동 근육질 정통 무도가, 이음새 없는 관절·도복 주름·검은띠)
 * ========================================================================= */
function drawKarate(ctx, f, pal, timeSec) {
  const breath = Math.sin(timeSec * 5.2 + f.slotIndex);
  const sway = Math.cos(timeSec * 2.6 + f.slotIndex) * 2.2;
  const p = f.stateProgress || 0;

  let hipX = sway;
  let hipY = -72 + breath * 2.4;
  let torsoLean = 0.08 + breath * 0.025;
  let fHand = { x: 34 + sway, y: -112 + breath * 2.8 };
  let bHand = { x: -12 + sway, y: -104 + breath * 2.2 };
  let fFoot = { x: 30, y: -4 };
  let bFoot = { x: -28, y: -4 };
  let kickActive = false;

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      const ext = windupSnap(p, 0.14, 0.28, 0.60);
      hipX = 5 * Math.max(0, ext);
      torsoLean = 0.28 * ext;
      fHand = { x: 30 + 66 * ext, y: -114 - 4 * ext };
      bHand = { x: -20 - 10 * Math.max(0, ext), y: -98 };
      fFoot = { x: 36, y: -4 };
    } else if (f.moveType === "kick") {
      const ext = snapEase(p, 0.24, 0.62);
      kickActive = ext > 0.35;
      hipX = -4 * ext;
      hipY = -78 - 3 * ext;
      torsoLean = -0.34 * ext;
      fFoot = { x: 24 + 78 * ext, y: -6 - 102 * ext };
      bFoot = { x: -16, y: -4 };
      fHand = { x: -24 * ext + 12 * (1 - ext), y: -108 };
      bHand = { x: 16, y: -94 };
    } else if (f.moveType === "hadoken") {
      const push = p < 0.38 ? -1 + (p / 0.38) * 0.15 : snapEase((p - 0.38) / 0.62, 0.28, 0.72);
      hipX = push > 0 ? 10 * push : -6;
      hipY = -66;
      torsoLean = push > 0 ? 0.30 * push : -0.14;
      fHand = { x: push > 0 ? 18 + 56 * push : -16, y: -102 };
      bHand = { x: push > 0 ? 12 + 48 * push : -24, y: -94 };
      fFoot = { x: 38, y: -4 };
      bFoot = { x: -34, y: -4 };
    } else if (f.moveType === "super") {
      const blast = p > 0.30 ? snapEase((p - 0.30) / 0.70, 0.22, 0.80) : 0;
      hipX = blast > 0 ? 14 * blast : -8;
      hipY = -65;
      torsoLean = blast > 0 ? 0.36 * blast : -0.20;
      fHand = { x: blast > 0 ? 20 + 60 * blast : -20, y: -104 };
      bHand = { x: blast > 0 ? 14 + 52 * blast : -28, y: -95 };
      fFoot = { x: 42, y: -4 };
      bFoot = { x: -38, y: -4 };
    }
  } else if (f.state === "Guard") {
    hipY = -64; torsoLean = -0.10;
    fHand = { x: 28, y: -120 }; bHand = { x: 14, y: -104 };
    fFoot = { x: 22, y: -4 }; bFoot = { x: -32, y: -4 };
  } else if (f.state === "Dodge") {
    const d = f.dodgeDir * f.facing;
    hipX = d * 10; hipY = -56; torsoLean = d * 0.38;
    fHand = { x: 30 + d * 8, y: -88 }; bHand = { x: -22 + d * 8, y: -90 };
    fFoot = { x: 38, y: -6 }; bFoot = { x: -40, y: -4 };
  } else if (f.state === "Hitstun") {
    hipX = -8; hipY = -70; torsoLean = -0.38;
    fHand = { x: -8, y: -124 }; bHand = { x: -32, y: -106 };
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
    hipX = 0; hipY = -72; torsoLean = 0;
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const giBase = isTeleFlash ? "#ff6b6b" : pal.primary;
  const giLight = shadeHex(giBase, 26);
  const giDark = isTeleFlash ? "#c0392b" : pal.secondary;
  const skin = f.state === "Hitstun" && Math.sin(timeSec * 60) > 0 ? "#ffffff" : pal.skin;
  const skinLight = shadeHex(skin, 28);
  const skinDark = shadeHex(skin, -36);

  // Spine-locked anchors (ZERO shoulder/head detachment!)
  const bHip = torsoToChar(hipX, hipY, torsoLean, -9, 2);
  const fHip = torsoToChar(hipX, hipY, torsoLean, 9, 2);
  const bSh = torsoToChar(hipX, hipY, torsoLean, -13, -46);
  const fSh = torsoToChar(hipX, hipY, torsoLean, 14, -46);
  const neckBase = torsoToChar(hipX, hipY, torsoLean, 1, -51);
  const headPos = torsoToChar(hipX, hipY, torsoLean, 3, -71);

  // 1. Back Leg (Zero-Seam 2-Bone Gi Pants)
  const bLeg = drawArticulatedLimb(
    ctx, bHip.x, bHip.y, bFoot.x, bFoot.y - 4, 39, 37, -1,
    12.5, 10.2, 8.2, giBase, giDark, shadeHex(giDark, -26), { bulge1: 0.24, bulge2: 0.14 }
  );
  drawBareFoot(ctx, bLeg.ex, bLeg.ey + 3, skin, skinDark, 0);

  // 2. Back Arm (Zero-Seam Muscular Arm + Martial Glove)
  const bArm = drawArticulatedLimb(
    ctx, bSh.x, bSh.y, bHand.x, bHand.y, 28, 27, 1,
    9.2, 7.6, 6.2, skin, skinDark, shadeHex(skinDark, -18), { bulge1: 0.25, bulge2: 0.2 }
  );
  drawMartialFist(ctx, bArm.ex, bArm.ey, pal.glove, skin, bArm.a2);

  // 3. Front Leg (Zero-Seam 2-Bone Gi Pants)
  const fLeg = drawArticulatedLimb(
    ctx, fHip.x, fHip.y, fFoot.x, fFoot.y - 4, 40, 38, -1,
    13.2, 10.6, 8.4, giLight, giBase, giDark, { bulge1: 0.24, bulge2: 0.14 }
  );
  drawBareFoot(ctx, fLeg.ex, fLeg.ey + 3, skin, skinDark, kickActive ? fLeg.a2 + 0.12 : 0);

  // 4. Sculpted Neck & Trapezius (welds head cleanly to torso)
  drawNeckAndTraps(ctx, neckBase, headPos, skinLight, skin, skinDark);

  // 5. Athletic Gi Torso (Broad V-taper + Chest Pec V-opening + Lapels + Knotted Obi)
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(torsoLean);
  const tGrad = ctx.createLinearGradient(-22, -54, 24, 10);
  tGrad.addColorStop(0, giLight);
  tGrad.addColorStop(0.55, giBase);
  tGrad.addColorStop(1, giDark);
  ctx.fillStyle = tGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-18, 12);
  ctx.lineTo(-24, -52);
  ctx.quadraticCurveTo(0, -58, 24, -52);
  ctx.lineTo(19, 12);
  ctx.quadraticCurveTo(0, 15, -18, 12);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Exposed Sculpted Chest V-neck
  const chGrad = ctx.createLinearGradient(-5, -52, 11, -22);
  chGrad.addColorStop(0, skinLight);
  chGrad.addColorStop(1, skinDark);
  ctx.fillStyle = chGrad;
  ctx.beginPath();
  ctx.moveTo(-7, -53); ctx.lineTo(12, -53); ctx.lineTo(4, -22); ctx.closePath();
  ctx.fill();
  // Subtle pec line
  ctx.strokeStyle = "rgba(60, 25, 14, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-2, -37); ctx.quadraticCurveTo(4, -34, 9, -38); ctx.stroke();

  // Overlapping Gi Lapels & Fabric Fold Shading
  ctx.fillStyle = giLight;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-13, -53); ctx.lineTo(-5.5, -53); ctx.lineTo(9, -11); ctx.lineTo(1.5, -11);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.strokeStyle = giDark;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-14, -26); ctx.lineTo(-4, -18);
  ctx.moveTo(15, -30); ctx.lineTo(7, -21);
  ctx.stroke();

  // Knotted Black Obi Belt + Dynamic Fluttering Ends
  const bWave = Math.sin(timeSec * 9.5) * 6.5;
  ctx.fillStyle = "#1a1d29";
  ctx.strokeStyle = "#090b10";
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, -20, -10, 40, 10, 3);
  ctx.fill(); ctx.stroke();

  ctx.strokeStyle = "#1a1d29"; ctx.lineWidth = 5.5; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(6, -1); ctx.quadraticCurveTo(17 + bWave, 15, 22 + bWave, 28);
  ctx.moveTo(1, -1); ctx.quadraticCurveTo(-7 + bWave * 0.6, 17, -4 + bWave, 30);
  ctx.stroke();
  ctx.fillStyle = "#222738";
  ctx.strokeStyle = "#090b10";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(4.5, -5, 6.5, 5.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();

  // 6. Sculpted Head (counter-tilts slightly to keep eyes locked on opponent)
  ctx.save();
  ctx.translate(headPos.x, headPos.y);
  ctx.rotate(torsoLean * 0.35);
  drawRealisticFace(ctx, {
    skin, skinLight, skinDark,
    hair: pal.hair, hairLight: shadeHex(pal.hair, 48),
    headbandColor: pal.accent, timeSec, hairStyle: "spiky",
    intense: f.state === "Attack",
    glowingEyes: f.state === "Attack" && f.moveType === "super"
  });
  ctx.restore();

  // 7. Front Muscular Arm (Zero-Seam + Torn Gi Deltoid Cap + Aligned Glove)
  const fArm = drawArticulatedLimb(
    ctx, fSh.x, fSh.y, fHand.x, fHand.y, 31, 30, 1,
    10.0, 8.2, 6.6, skinLight, skin, skinDark, { bulge1: 0.28, bulge2: 0.22 }
  );
  // Torn sleeveless Gi shoulder cap
  ctx.save();
  ctx.translate(fSh.x, fSh.y);
  ctx.rotate(torsoLean - 0.15);
  ctx.fillStyle = giBase;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-11, -8);
  ctx.quadraticCurveTo(2, -13, 12, -5);
  ctx.lineTo(13, 6);
  ctx.lineTo(6, 3);
  ctx.lineTo(1, 8);
  ctx.lineTo(-5, 4);
  ctx.lineTo(-11, 7);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  drawMartialFist(ctx, fArm.ex, fArm.ey, pal.glove, skin, fArm.a2);

  // 8. Karate Attack VFX & Motion Smears
  if (f.state === "Attack") {
    if (f.moveType === "hadoken" && p < 0.52) {
      const cx = (fArm.ex + bArm.ex) * 0.5 + 8;
      const cy = (fArm.ey + bArm.ey) * 0.5;
      const er = 16 + p * 18;
      const eg = ctx.createRadialGradient(cx, cy, 2, cx, cy, er);
      eg.addColorStop(0, "#ffffff");
      eg.addColorStop(0.5, pal.energy);
      eg.addColorStop(1, "rgba(0,210,255,0)");
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.arc(cx, cy, er, 0, Math.PI * 2); ctx.fill();
    } else if (f.moveType === "jab" && p > 0.18 && p < 0.68) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(fArm.ex - 54, fArm.ey - 5); ctx.lineTo(fArm.ex + 20, fArm.ey);
      ctx.strokeStyle = "rgba(255, 211, 42, 0.75)";
      ctx.lineWidth = 2.8;
      ctx.moveTo(fArm.ex - 42, fArm.ey + 8); ctx.lineTo(fArm.ex + 14, fArm.ey + 4);
      ctx.stroke();
      ctx.restore();
    } else if (f.moveType === "kick" && p > 0.18 && p < 0.70) {
      drawMotionSmear(ctx, hipX + 6, hipY - 4, 86, -0.82, 0.32, "rgba(255, 211, 42, 0.72)", "#ffffff", 14);
    } else if (f.moveType === "super" && p > 0.32) {
      const beamW = 390 * Math.min(1, (p - 0.32) / 0.22);
      const beamH = 46 + Math.sin(timeSec * 50) * 8;
      const bGrad = ctx.createLinearGradient(fArm.ex, fArm.ey - beamH, fArm.ex, fArm.ey + beamH);
      bGrad.addColorStop(0, "rgba(255, 71, 87, 0)");
      bGrad.addColorStop(0.22, "rgba(255, 165, 2, 0.94)");
      bGrad.addColorStop(0.5, "#ffffff");
      bGrad.addColorStop(0.78, "rgba(255, 165, 2, 0.94)");
      bGrad.addColorStop(1, "rgba(255, 71, 87, 0)");
      ctx.fillStyle = bGrad;
      ctx.fillRect(fArm.ex + 6, fArm.ey - beamH, beamW, beamH * 2);
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(fArm.ex + 10, fArm.ey, beamH * 0.72, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/* =========================================================================
 * 2. BOXING (아이언 — 헤비급 챔피언, 척추 연동 근육·이음새 없는 팔다리·가죽 글러브)
 * ========================================================================= */
function drawBoxer(ctx, f, pal, timeSec) {
  const bob = Math.abs(Math.sin(timeSec * 8.5 + f.slotIndex));
  const weave = Math.sin(timeSec * 4.25 + f.slotIndex) * 4;
  const p = f.stateProgress || 0;

  let hipX = weave;
  let hipY = -72 - bob * 3.5;
  let torsoLean = 0.14 + weave * 0.012;
  let fHand = { x: 30 + weave, y: -124 - bob * 3 };
  let bHand = { x: 10 + weave, y: -118 - bob * 2.5 };
  let fFoot = { x: 28, y: -4 };
  let bFoot = { x: -26, y: -4 };

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      const isSecond = p > 0.46;
      const ext = snapEase(isSecond ? (p - 0.46) / 0.54 : p / 0.46, 0.25, 0.56);
      hipX = 6 * ext;
      torsoLean = 0.28 * ext;
      if (!isSecond) {
        fHand = { x: 28 + 66 * ext, y: -120 };
        bHand = { x: 8, y: -122 };
      } else {
        fHand = { x: 16, y: -122 };
        bHand = { x: 18 + 72 * ext, y: -114 };
      }
    } else if (f.moveType === "kick") {
      // Heavyweight Sky Uppercut
      const crouch = p < 0.30 ? snapEase(p / 0.30, 0.6, 1.0) : 0;
      const rise = p < 0.30 ? 0 : snapEase((p - 0.30) / 0.70, 0.24, 0.66);
      hipX = 4 * rise;
      hipY = -72 + crouch * 18 - rise * 18;
      torsoLean = crouch > 0 ? 0.28 * crouch : -0.18 * rise;
      fHand = {
        x: 28 + 26 * rise,
        y: crouch > 0 ? -76 : -174 * rise - 92 * (1 - rise)
      };
      bHand = { x: -12, y: -106 };
    } else if (f.moveType === "hadoken") {
      const swing = windupSnap(p, 0.16, 0.34, 0.64);
      hipX = 10 * Math.max(0, swing);
      hipY = -64;
      torsoLean = 0.36 * swing;
      fHand = { x: 26 + 68 * swing, y: -108 + Math.sin(p * Math.PI * 2) * 10 };
      bHand = { x: -10, y: -112 };
    } else if (f.moveType === "super") {
      const rapid = Math.sin(timeSec * 62);
      hipX = 8;
      torsoLean = 0.32;
      fHand = { x: 52 + rapid * 32, y: -118 + Math.cos(timeSec * 52) * 12 };
      bHand = { x: 46 - rapid * 32, y: -106 - Math.cos(timeSec * 52) * 12 };
    }
  } else if (f.state === "Guard") {
    hipY = -64; torsoLean = 0.12;
    fHand = { x: 24, y: -132 }; bHand = { x: 10, y: -130 };
  } else if (f.state === "Dodge") {
    const d = f.dodgeDir * f.facing;
    hipX = d * 12; hipY = -52; torsoLean = d * 0.44;
    fHand = { x: 24 + d * 10, y: -96 }; bHand = { x: 4 + d * 10, y: -94 };
  } else if (f.state === "Hitstun") {
    hipX = -8; hipY = -70; torsoLean = -0.38;
    fHand = { x: -8, y: -132 }; bHand = { x: -24, y: -112 };
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
    hipX = 0; hipY = -72; torsoLean = 0;
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const skin = f.state === "Hitstun" && Math.sin(timeSec * 60) > 0 ? "#ffffff" : pal.skin;
  const skinLight = shadeHex(skin, 30);
  const skinDark = shadeHex(skin, -42);
  const trunk = isTeleFlash ? "#ff4757" : pal.primary;

  // Spine-locked anchors
  const bHip = torsoToChar(hipX, hipY, torsoLean, -9, 4);
  const fHip = torsoToChar(hipX, hipY, torsoLean, 10, 4);
  const bSh = torsoToChar(hipX, hipY, torsoLean, -14, -47);
  const fSh = torsoToChar(hipX, hipY, torsoLean, 15, -47);
  const neckBase = torsoToChar(hipX, hipY, torsoLean, 2, -52);
  const headPos = torsoToChar(hipX, hipY, torsoLean, 4, -71);

  // 1. Athletic Legs + Laced High-Top Boots (Zero-Seam 2-Bone IK)
  const bLeg = drawArticulatedLimb(
    ctx, bHip.x, bHip.y, bFoot.x, bFoot.y - 12, 37, 34, -1,
    12.5, 9.5, 7.2, skin, skinDark, shadeHex(skinDark, -20), { bulge1: 0.28, bulge2: 0.22 }
  );
  drawBoxingBoot(ctx, bLeg.ex, bLeg.ey + 12, pal.secondary, pal.accent, 0);

  const fLeg = drawArticulatedLimb(
    ctx, fHip.x, fHip.y, fFoot.x, fFoot.y - 12, 38, 35, -1,
    13.2, 10.0, 7.6, skinLight, skin, skinDark, { bulge1: 0.28, bulge2: 0.22 }
  );
  drawBoxingBoot(ctx, fLeg.ex, fLeg.ey + 12, pal.secondary, pal.accent, 0);

  // 2. Back Muscular Arm + Glossy Glove
  const bArm = drawArticulatedLimb(
    ctx, bSh.x, bSh.y, bHand.x, bHand.y, 30, 29, 1,
    10.8, 8.8, 7.0, skin, skinDark, shadeHex(skinDark, -20), { bulge1: 0.30, bulge2: 0.22 }
  );
  drawLeatherBoxingGlove(ctx, bArm.ex, bArm.ey, pal.glove, pal.accent, 14.5, bArm.a2);

  // 3. Muscular Neck & Traps
  drawNeckAndTraps(ctx, neckBase, headPos, skinLight, skin, skinDark);

  // 4. Sculpted Heavyweight Torso (Deltoid Trap Shelf + Pecs + Abs + Satin Trunks)
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(torsoLean);
  const chestG = ctx.createLinearGradient(-24, -56, 26, 4);
  chestG.addColorStop(0, skinLight);
  chestG.addColorStop(0.55, skin);
  chestG.addColorStop(1, skinDark);
  ctx.fillStyle = chestG;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-18, -6);
  ctx.lineTo(-27, -50);
  ctx.quadraticCurveTo(0, -61, 27, -50);
  ctx.lineTo(18, -6);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Anatomical Pecs, Serratus & Six-Pack Shading
  ctx.strokeStyle = "rgba(40, 18, 10, 0.38)";
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-15, -34); ctx.quadraticCurveTo(-2, -29, 3, -34);
  ctx.moveTo(4, -34); ctx.quadraticCurveTo(12, -29, 18, -35);
  ctx.moveTo(3, -33); ctx.lineTo(2, -11);
  ctx.moveTo(-7, -23); ctx.lineTo(11, -23);
  ctx.moveTo(-6, -15); ctx.lineTo(10, -15);
  ctx.stroke();

  // Satin Championship Trunks + Gold Belt Waistband
  const trG = ctx.createLinearGradient(-22, -10, 22, 18);
  trG.addColorStop(0, shadeHex(trunk, 36));
  trG.addColorStop(0.5, trunk);
  trG.addColorStop(1, shadeHex(trunk, -46));
  ctx.fillStyle = trG;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  drawRoundedRect(ctx, -21, -10, 42, 27, 4);
  ctx.fill(); ctx.stroke();
  // Gold championship waistband
  ctx.fillStyle = pal.accent;
  ctx.fillRect(-20, -9, 40, 7.5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-20, -9, 40, 7.5);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillRect(-19, 11.5, 38, 2.8);
  ctx.restore();

  // 5. Head
  ctx.save();
  ctx.translate(headPos.x, headPos.y);
  ctx.rotate(torsoLean * 0.35);
  drawRealisticFace(ctx, {
    skin, skinLight, skinDark,
    hair: pal.hair, hairLight: "#555",
    hairStyle: "flatTop", intense: f.state === "Attack",
    glowingEyes: f.state === "Attack" && f.moveType === "super"
  });
  ctx.restore();

  // 6. Front Sculpted Arm + Heavyweight Leather Glove
  const fArm = drawArticulatedLimb(
    ctx, fSh.x, fSh.y, fHand.x, fHand.y, 31, 30, 1,
    11.8, 9.2, 7.4, skinLight, skin, skinDark, { bulge1: 0.32, bulge2: 0.24 }
  );
  drawLeatherBoxingGlove(ctx, fArm.ex, fArm.ey, pal.glove, pal.accent, 16, fArm.a2);

  // 7. Boxing VFX
  if (f.state === "Attack") {
    if (f.moveType === "jab" && p > 0.14 && p < 0.85) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(255, 234, 167, 0.92)"; ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(32, -120); ctx.lineTo(104, -118);
      ctx.moveTo(28, -108); ctx.lineTo(94, -110);
      ctx.stroke();
      ctx.restore();
    } else if (f.moveType === "kick" && p > 0.32 && p < 0.80) {
      drawMotionSmear(ctx, 26, -118, 64, -1.65, 0.42, "rgba(255, 165, 2, 0.88)", "#ffffff", 16);
    } else if (f.moveType === "super" && p > 0.16 && p < 0.88) {
      for (let i = 0; i < 6; i++) {
        const px = 70 + ((i * 29 + Math.floor(timeSec * 380)) % 145);
        const py = -142 + (i % 4) * 20 + Math.sin(timeSec * 50 + i) * 6;
        ctx.save();
        ctx.globalAlpha = 0.72;
        drawLeatherBoxingGlove(ctx, px, py, i % 2 === 0 ? "#ff9f43" : "#ff4757", "#fff", 14, 0);
        ctx.restore();
      }
    }
  }
}

/* =========================================================================
 * 3. TAEKWONDO (태양 — 날렵한 국가대표 사범, 척추 연동 하이킥·보호대·회전차기)
 * ========================================================================= */
function drawTaekwondo(ctx, f, pal, timeSec) {
  const step = Math.sin(timeSec * 7.2 + f.slotIndex);
  const p = f.stateProgress || 0;

  let hipX = step * 2.5;
  let hipY = -75 + Math.abs(step) * 2.6;
  let torsoLean = 0.06;
  let liftY = 0;
  let spinRot = 0;
  let fHand = { x: 32 + step * 2, y: -112 + step * 2.5 };
  let bHand = { x: -10, y: -100 - step * 2 };
  let fFoot = { x: 30, y: -4 };
  let bFoot = { x: -26, y: -4 };
  let kickActive = false;

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      const ext = snapEase(p, 0.22, 0.58);
      kickActive = ext > 0.3;
      torsoLean = -0.24 * ext;
      fFoot = { x: 28 + 76 * ext, y: -4 - 84 * ext };
      bFoot = { x: -18, y: -4 };
      fHand = { x: -12 * ext + 20 * (1 - ext), y: -108 };
    } else if (f.moveType === "kick") {
      const air = Math.sin(p * Math.PI);
      kickActive = true;
      liftY = -50 * air;
      spinRot = p * Math.PI * 2;
      fFoot = { x: 82, y: -92 };
      bFoot = { x: -32, y: -26 };
      fHand = { x: -22, y: -108 };
      bHand = { x: 22, y: -104 };
    } else if (f.moveType === "hadoken") {
      const ext = snapEase(p, 0.24, 0.62);
      kickActive = ext > 0.3;
      torsoLean = -0.30 * ext;
      fFoot = { x: 30 + 74 * ext, y: -4 - 108 * ext };
      bFoot = { x: -20, y: -4 };
    } else if (f.moveType === "super") {
      const air = Math.sin(p * Math.PI);
      kickActive = true;
      liftY = -66 * air;
      spinRot = p * Math.PI * 6;
      fFoot = { x: 84, y: -78 };
      bFoot = { x: -42, y: -42 };
    }
  } else if (f.state === "Guard") {
    hipY = -68; torsoLean = -0.10;
    fHand = { x: 26, y: -122 }; bHand = { x: 10, y: -100 };
  } else if (f.state === "Dodge") {
    const air = Math.sin(p * Math.PI);
    liftY = -30 * air;
    torsoLean = f.dodgeDir * f.facing * 0.26;
  } else if (f.state === "Hitstun") {
    hipX = -8; torsoLean = -0.38;
    fHand = { x: -12, y: -124 }; bHand = { x: -28, y: -106 };
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
    hipX = 0; hipY = -75; torsoLean = 0;
  }

  ctx.save();
  ctx.translate(0, liftY);
  if (spinRot !== 0) {
    ctx.translate(0, -84);
    ctx.rotate(spinRot);
    ctx.translate(0, 84);
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const dobok = isTeleFlash ? "#ff6b6b" : pal.primary;
  const dobokDark = isTeleFlash ? "#c0392b" : "#cdd6e2";
  const skin = f.state === "Hitstun" && Math.sin(timeSec * 60) > 0 ? "#ffffff" : pal.skin;
  const skinLight = shadeHex(skin, 26);
  const skinDark = shadeHex(skin, -36);

  // Spine-locked anchors
  const bHip = torsoToChar(hipX, hipY, torsoLean, -8, 2);
  const fHip = torsoToChar(hipX, hipY, torsoLean, 9, 2);
  const bSh = torsoToChar(hipX, hipY, torsoLean, -11, -46);
  const fSh = torsoToChar(hipX, hipY, torsoLean, 12, -46);
  const neckBase = torsoToChar(hipX, hipY, torsoLean, 1, -51);
  const headPos = torsoToChar(hipX, hipY, torsoLean, 3, -71);

  // 1. Back Leg + Shin/Instep Protector
  const bLeg = drawArticulatedLimb(
    ctx, bHip.x, bHip.y, bFoot.x, bFoot.y - 4, 41, 39, -1,
    11.5, 9.2, 7.2, dobok, dobokDark, "#a4b0be",
    { bulge1: 0.20, bulge2: 0.14, shinGuardColor: shadeHex(pal.accent, -25) }
  );
  drawInstepFoot(ctx, bLeg.ex, bLeg.ey + 3, shadeHex(pal.accent, -25), skin, 0);

  // 2. Front Leg + Shin/Instep Protector
  const fLeg = drawArticulatedLimb(
    ctx, fHip.x, fHip.y, fFoot.x, fFoot.y - 4, 42, 40, -1,
    12.2, 9.6, 7.5, "#ffffff", dobok, dobokDark,
    { bulge1: 0.20, bulge2: 0.14, shinGuardColor: pal.accent }
  );
  drawInstepFoot(ctx, fLeg.ex, fLeg.ey + 3, pal.accent, skin, kickActive ? fLeg.a2 + 0.10 : 0);

  // 3. Back Arm
  const bArm = drawArticulatedLimb(
    ctx, bSh.x, bSh.y, bHand.x, bHand.y, 26, 25, 1,
    8.6, 7.0, 5.8, dobok, dobokDark, "#a4b0be"
  );
  drawBareFist(ctx, bArm.ex, bArm.ey, skin, skinDark, bArm.a2);

  // 4. Neck & Traps
  drawNeckAndTraps(ctx, neckBase, headPos, skinLight, skin, skinDark);

  // 5. Sleek V-Neck Dobok Torso
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(torsoLean);
  const dGrad = ctx.createLinearGradient(-20, -54, 22, 10);
  dGrad.addColorStop(0, "#ffffff");
  dGrad.addColorStop(0.58, dobok);
  dGrad.addColorStop(1, dobokDark);
  ctx.fillStyle = dGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.85;
  ctx.beginPath();
  ctx.moveTo(-18, 12);
  ctx.lineTo(-22, -52);
  ctx.quadraticCurveTo(0, -56, 22, -52);
  ctx.lineTo(18, 12);
  ctx.quadraticCurveTo(0, 15, -18, 12);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Iconic Black V-Collar
  ctx.strokeStyle = pal.secondary;
  ctx.lineWidth = 6.2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-11, -52); ctx.lineTo(2, -26); ctx.lineTo(14, -52);
  ctx.stroke();

  // Chest Accent Stripe & Flowing Black Belt
  ctx.fillStyle = pal.accent;
  ctx.fillRect(-19, -20, 38, 4);
  ctx.fillStyle = "#151822";
  ctx.strokeStyle = "#090b10";
  ctx.lineWidth = 1.4;
  drawRoundedRect(ctx, -20, -9, 40, 9, 2.5);
  ctx.fill(); ctx.stroke();

  const bw = Math.sin(timeSec * 10) * 6;
  ctx.strokeStyle = "#151822"; ctx.lineWidth = 4.8; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(4, -2); ctx.quadraticCurveTo(14 + bw, 14, 18 + bw, 25);
  ctx.moveTo(-1, -2); ctx.quadraticCurveTo(-8 + bw * 0.5, 14, -6 + bw, 24);
  ctx.stroke();
  ctx.restore();

  // 6. Head
  ctx.save();
  ctx.translate(headPos.x, headPos.y);
  ctx.rotate(torsoLean * 0.35);
  drawRealisticFace(ctx, {
    skin, skinLight, skinDark,
    hair: pal.hair, hairLight: "#576574",
    hairStyle: "swept", intense: f.state === "Attack",
    glowingEyes: f.state === "Attack" && f.moveType === "super"
  });
  ctx.restore();

  // 7. Front Arm
  const fArm = drawArticulatedLimb(
    ctx, fSh.x, fSh.y, fHand.x, fHand.y, 28, 27, 1,
    9.2, 7.4, 6.0, "#ffffff", dobok, dobokDark
  );
  // Subtle dobok shoulder seam crease for clean silhouette separation
  ctx.strokeStyle = "#95a5bc";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(fSh.x - 1, fSh.y, 8.5, Math.PI * 0.75, Math.PI * 1.45);
  ctx.stroke();
  drawBareFist(ctx, fArm.ex, fArm.ey, skin, skinDark, fArm.a2);

  ctx.restore();

  // 8. Taekwondo Wind VFX
  if (f.state === "Attack") {
    if (f.moveType === "jab" && p > 0.18 && p < 0.72) {
      drawMotionSmear(ctx, 14, -72, 80, -0.55, 0.36, "rgba(24, 220, 255, 0.75)", "#ffffff", 13);
    } else if (f.moveType === "kick" && p > 0.18 && p < 0.85) {
      ctx.strokeStyle = "rgba(24, 220, 255, 0.92)"; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.ellipse(24, -98 + liftY, 96, 28, -0.18, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(24, -98 + liftY, 92, 24, -0.18, 0, Math.PI * 1.4); ctx.stroke();
    } else if (f.moveType === "super" && p > 0.15 && p < 0.88) {
      for (let i = 0; i < 6; i++) {
        const y = -18 - i * 33;
        const rx = 46 + i * 16 + Math.sin(timeSec * 30 + i) * 10;
        ctx.strokeStyle = i % 2 === 0 ? "rgba(24, 220, 255, 0.86)" : "rgba(255, 255, 255, 0.88)";
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(24, y, rx, 14, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }
}

/* =========================================================================
 * 4. WIZARD (아르카나 — 관절 팔·지팡이 파지·부유 마법진·다층 로브 대마도사)
 * ========================================================================= */
function drawWizard(ctx, f, pal, timeSec) {
  const hover = Math.sin(timeSec * 3.8 + f.slotIndex) * 5.5;
  const p = f.stateProgress || 0;
  let liftY = hover - 7;
  let torsoLean = 0.04;
  let staffAngle = 0.22;
  let fHand = { x: 26, y: -92 };
  let bHand = { x: -16, y: -96 + Math.cos(timeSec * 4.2) * 4 };

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      const ext = snapEase(p, 0.24, 0.60);
      torsoLean = 0.18 * ext;
      staffAngle = 0.22 + ext * 1.15;
      fHand = { x: 26 + 24 * ext, y: -94 - 6 * ext };
      bHand = { x: -20, y: -102 };
    } else if (f.moveType === "kick") {
      const ext = snapEase(p, 0.26, 0.65);
      liftY -= 16 * ext;
      torsoLean = -0.14 * ext;
      staffAngle = -0.38 * ext;
      fHand = { x: 20, y: -116 - 18 * ext };
      bHand = { x: 18 * ext - 10, y: -124 * ext - 90 * (1 - ext) };
    } else if (f.moveType === "hadoken") {
      const ext = snapEase(p, 0.24, 0.64);
      torsoLean = 0.22 * ext;
      staffAngle = 1.25 * ext;
      fHand = { x: 26 + 32 * ext, y: -98 };
      bHand = { x: 14 + 34 * ext, y: -90 };
    } else if (f.moveType === "super") {
      const rise = Math.sin(Math.min(1, p * 1.35) * Math.PI * 0.5);
      liftY = -54 * rise;
      torsoLean = -0.16 * rise;
      staffAngle = -0.24;
      fHand = { x: 24, y: -134 };
      bHand = { x: -26, y: -136 };
    }
  } else if (f.state === "Guard") {
    torsoLean = -0.08;
    fHand = { x: 26, y: -104 };
    bHand = { x: 14, y: -96 };
    staffAngle = 0.05;
  } else if (f.state === "Hitstun") {
    torsoLean = -0.28;
    fHand = { x: 8, y: -106 };
    bHand = { x: -28, y: -104 };
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const robe = isTeleFlash ? "#ff4757" : pal.primary;
  const robeLight = shadeHex(robe, 36);
  const robeDark = isTeleFlash ? "#c0392b" : pal.secondary;
  const skin = f.state === "Hitstun" && Math.sin(timeSec * 60) > 0 ? "#ffffff" : pal.skin;
  const skinLight = shadeHex(skin, 24);
  const skinDark = shadeHex(skin, -30);

  ctx.save();
  ctx.translate(0, liftY);

  // Spine-locked anchors
  const hipX = 0;
  const hipY = -68;
  const bSh = torsoToChar(hipX, hipY, torsoLean, -13, -46);
  const fSh = torsoToChar(hipX, hipY, torsoLean, 14, -46);
  const neckBase = torsoToChar(hipX, hipY, torsoLean, 1, -50);
  const headPos = torsoToChar(hipX, hipY, torsoLean, 3, -69);

  // 1. Floating Arcane Halo behind Archmage
  ctx.save();
  ctx.translate(headPos.x - 4, headPos.y + 4);
  ctx.rotate(timeSec * 0.9);
  ctx.strokeStyle = "rgba(0, 245, 255, 0.32)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.fillStyle = pal.accent;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 32, Math.sin(a) * 32, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // 2. Flowing Starlight Cloak
  const capeWave = Math.sin(timeSec * 6.2) * 10;
  const capeG = ctx.createLinearGradient(-48, -122, 12, -8);
  capeG.addColorStop(0, robeDark);
  capeG.addColorStop(1, shadeHex(robeDark, -34));
  ctx.fillStyle = capeG;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(bSh.x, bSh.y - 6);
  ctx.quadraticCurveTo(-54 + capeWave, -64, -42 + capeWave, -6);
  ctx.lineTo(14, -10);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 3. Back Articulated Spell-Weaving Arm (2-Bone IK + Bell Sleeve)
  const bArm = drawArticulatedLimb(
    ctx, bSh.x, bSh.y, bHand.x, bHand.y, 26, 25, 1,
    9.5, 8.5, 9.0, robe, robeDark, shadeHex(robeDark, -24),
    { cuffColor: pal.accent, cuffLen: 5 }
  );
  drawBareFist(ctx, bArm.ex, bArm.ey, skin, skinDark, bArm.a2);
  // Floating arcane spark on casting hand
  ctx.fillStyle = pal.energy;
  ctx.beginPath();
  ctx.arc(bArm.ex + 4, bArm.ey - 4, 4.5 + Math.sin(timeSec * 12) * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(bArm.ex + 4, bArm.ey - 4, 2.0, 0, Math.PI * 2);
  ctx.fill();

  // 4. Layered Archmage Velvet Robe + Pleats + Gold Tabard
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(torsoLean);
  const rGrad = ctx.createLinearGradient(-22, -52, 28, 66);
  rGrad.addColorStop(0, robeLight);
  rGrad.addColorStop(0.55, robe);
  rGrad.addColorStop(1, robeDark);
  ctx.fillStyle = rGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-19, -50);
  ctx.lineTo(19, -50);
  ctx.quadraticCurveTo(26, 12, 33, 64);
  ctx.quadraticCurveTo(0, 72, -31, 64);
  ctx.quadraticCurveTo(-24, 12, -19, -50);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Gold Center Tabard & Waist Sash
  ctx.fillStyle = robeDark;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-7, -48); ctx.lineTo(11, -48); ctx.lineTo(15, 62); ctx.lineTo(-10, 62);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = pal.accent;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  drawRoundedRect(ctx, -20, -10, 40, 8, 2.5);
  ctx.fill(); ctx.stroke();

  // Armored Shoulder Mantle
  ctx.fillStyle = robeLight;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -49, 26, 10, 0, Math.PI, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.restore();

  // 5. Neck + Sculpted Face + Luminous Mystic Eyes + Pointed Archmage Hat
  drawNeckAndTraps(ctx, neckBase, headPos, skinLight, skin, skinDark);
  ctx.save();
  ctx.translate(headPos.x, headPos.y);
  ctx.rotate(torsoLean * 0.35);
  drawRealisticFace(ctx, {
    skin, skinLight, skinDark,
    hair: pal.hair, hairLight: "#ffffff",
    eyeColor: "#00f5ff", hairStyle: "swept",
    intense: f.state === "Attack",
    glowingEyes: true
  });

  // Ornate Archmage Hat welded to head!
  const hatG = ctx.createLinearGradient(-28, -62, 22, -10);
  hatG.addColorStop(0, robeLight);
  hatG.addColorStop(1, robeDark);
  ctx.fillStyle = hatG;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, -12, 35, 8.2, -0.06, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-20, -13);
  ctx.quadraticCurveTo(-18, -42, -26, -58);
  ctx.quadraticCurveTo(2, -48, 20, -13);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Hat Gem Clasp
  ctx.fillStyle = "#00f5ff";
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(10, -18, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();

  // 6. Front Articulated Staff-Gripping Arm (2-Bone IK + Ornate Crystal Staff locked to hand!)
  const fArm = drawArticulatedLimb(
    ctx, fSh.x, fSh.y, fHand.x, fHand.y, 26, 26, 1,
    10.0, 9.0, 9.5, robeLight, robe, robeDark,
    { cuffColor: pal.accent, cuffLen: 5.5 }
  );

  // Ornate Staff welded directly to front hand (fArm.ex, fArm.ey)!
  ctx.save();
  ctx.translate(fArm.ex, fArm.ey);
  ctx.rotate(staffAngle);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9.5;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 56); ctx.lineTo(0, -64); ctx.stroke();
  ctx.strokeStyle = "#6c3f18";
  ctx.lineWidth = 6.2;
  ctx.beginPath(); ctx.moveTo(0, 55); ctx.lineTo(0, -63); ctx.stroke();
  // Gold rings & crescent cradle
  ctx.fillStyle = pal.accent;
  ctx.fillRect(-4.5, -52, 9, 4);
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(0, -76, 13.5, 0.35, Math.PI - 0.35); ctx.stroke();
  // Levitating Faceted Crystal Orb
  const cPulse = 1 + Math.sin(timeSec * 8) * 0.1;
  const orbGrad = ctx.createRadialGradient(0, -78, 2, 0, -78, 18 * cPulse);
  orbGrad.addColorStop(0, "#ffffff");
  orbGrad.addColorStop(0.45, pal.energy);
  orbGrad.addColorStop(1, "rgba(162, 155, 254, 0)");
  ctx.fillStyle = orbGrad;
  ctx.beginPath(); ctx.arc(0, -78, 18 * cPulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, -89); ctx.lineTo(6.5, -78); ctx.lineTo(0, -67); ctx.lineTo(-6.5, -78); ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Hand gripping staff on top
  drawBareFist(ctx, fArm.ex, fArm.ey, skin, skinDark, fArm.a2);

  ctx.restore();

  // 7. Wizard Spell VFX
  if (f.state === "Attack") {
    if (f.moveType === "jab" && p > 0.22 && p < 0.78) {
      const bx = 98, by = -100;
      const g = ctx.createRadialGradient(bx, by, 5, bx, by, 52);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.45, pal.energy);
      g.addColorStop(1, "rgba(162, 155, 254, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by, 52, 0, Math.PI * 2); ctx.fill();
    } else if (f.moveType === "kick" && p > 0.26 && p < 0.85) {
      const tx = 185;
      ctx.save();
      ctx.strokeStyle = "rgba(0, 245, 255, 0.42)"; ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(tx - 10, -340); ctx.lineTo(tx + 18, -240);
      ctx.lineTo(tx - 16, -155); ctx.lineTo(tx + 14, -75); ctx.lineTo(tx, 0);
      ctx.stroke();
      ctx.strokeStyle = "#fff200"; ctx.lineWidth = 8; ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "rgba(255, 242, 0, 0.5)";
      ctx.beginPath(); ctx.ellipse(tx, 0, 52, 14, 0, 0, Math.PI * 2); ctx.fill();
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
 * 5. KANGAROO (루 — 척추 연동 근육질 아웃백 캥거루, 이음새 없는 뒷다리·꼬리 지탱 킥)
 * ========================================================================= */
function drawKangaroo(ctx, f, pal, timeSec) {
  const hop = Math.abs(Math.sin(timeSec * 6.5 + f.slotIndex)) * 6;
  const p = f.stateProgress || 0;
  let bodyLiftY = -hop;
  let bodyRot = 0.08;
  let tailPlant = false;
  let kickExt = 0;
  let fHand = { x: 32, y: -106 };
  let bHand = { x: 12, y: -102 };

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      const ext = snapEase(p, 0.22, 0.58);
      const isSecond = p > 0.48;
      fHand = { x: 28 + (!isSecond ? 68 * ext : 12), y: -108 };
      bHand = { x: 16 + (isSecond ? 68 * ext : 4), y: -102 };
      bodyRot = 0.22 * ext;
    } else if (f.moveType === "kick") {
      tailPlant = true;
      kickExt = snapEase(p, 0.24, 0.68);
      bodyLiftY = -36 * kickExt;
      bodyRot = -0.34 * kickExt;
      fHand = { x: -10, y: -120 };
      bHand = { x: -22, y: -110 };
    } else if (f.moveType === "hadoken") {
      const ext = snapEase(p, 0.24, 0.62);
      fHand = { x: 24 + 50 * ext, y: -114 };
      bodyRot = 0.24 * ext;
    } else if (f.moveType === "super") {
      const arc = Math.sin(p * Math.PI);
      bodyLiftY = -136 * arc;
      kickExt = p > 0.34 ? 1 : 0;
      bodyRot = p < 0.5 ? -0.28 : 0.34;
    }
  } else if (f.state === "Guard") {
    bodyLiftY = 6; bodyRot = -0.10;
    fHand = { x: 26, y: -116 }; bHand = { x: 14, y: -112 };
  } else if (f.state === "Dodge") {
    bodyLiftY = -50 * Math.sin(p * Math.PI);
    bodyRot = f.dodgeDir * f.facing * 0.24;
  } else if (f.state === "Hitstun") {
    bodyRot = -0.38;
  } else if (f.state === "KO") {
    ctx.translate(0, -14); ctx.rotate(-Math.PI * 0.48);
  }

  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  const fur = isTeleFlash ? "#ff6b6b" : pal.primary;
  const furLight = shadeHex(fur, 36);
  const furDark = isTeleFlash ? "#c0392b" : pal.secondary;
  const belly = pal.accent;

  ctx.save();
  ctx.translate(0, bodyLiftY);

  // Spine-locked Kangaroo anchors
  const hipX = 0;
  const hipY = -66;
  const bSh = torsoToChar(hipX, hipY, bodyRot, -4, -38);
  const fSh = torsoToChar(hipX, hipY, bodyRot, 10, -37);
  const headPos = torsoToChar(hipX, hipY, bodyRot, 8, -64);

  // 1. Thick Shaded Muscular Kangaroo Tail
  ctx.save();
  const tailG = ctx.createLinearGradient(-70, -64, -8, -10);
  tailG.addColorStop(0, fur);
  tailG.addColorStop(1, furDark);
  ctx.fillStyle = tailG;
  ctx.strokeStyle = "#1a1410";
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-10, -52);
  if (tailPlant) {
    ctx.quadraticCurveTo(-54, -32, -26, -bodyLiftY - 2);
    ctx.lineTo(-14, -bodyLiftY - 2);
    ctx.quadraticCurveTo(-34, -28, -4, -64);
  } else {
    const wag = Math.sin(timeSec * 6) * 8;
    ctx.quadraticCurveTo(-52, -38 + wag, -76, -14 + wag);
    ctx.quadraticCurveTo(-52, -16 + wag, -6, -66);
  }
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();

  // 2. Seamless 2-Bone Muscular Marsupial Hind Legs
  if (kickExt > 0.05) {
    const kx = 28 + 80 * kickExt;
    const ky = -56 - 24 * kickExt;
    const bl = drawArticulatedLimb(ctx, -8, -58, kx - 8, ky + 10, 36, 38, -1, 15.5, 10.5, 7.2, fur, furDark, shadeHex(furDark, -22), { outline: "#1a1410" });
    drawKangarooFoot(ctx, bl.ex + 10, bl.ey, furDark, -0.22);
    const fl = drawArticulatedLimb(ctx, 4, -55, kx, ky, 37, 39, -1, 16.5, 11.0, 7.6, furLight, fur, furDark, { outline: "#1a1410" });
    drawKangarooFoot(ctx, fl.ex + 12, fl.ey, fur, -0.22);
  } else {
    const bl = drawArticulatedLimb(ctx, -10, -60, -14, -7, 34, 30, 1, 15.0, 10.2, 7.0, fur, furDark, shadeHex(furDark, -22), { outline: "#1a1410" });
    drawKangarooFoot(ctx, bl.ex + 12, bl.ey + 2, furDark, 0);
    const fl = drawArticulatedLimb(ctx, 6, -58, 10, -7, 35, 30, 1, 16.0, 10.8, 7.4, furLight, fur, furDark, { outline: "#1a1410" });
    drawKangarooFoot(ctx, fl.ex + 14, fl.ey + 2, fur, 0);
  }

  // 3. Back Muscular Arm + Pro Boxing Glove (Spine-Locked!)
  const bArm = drawArticulatedLimb(
    ctx, bSh.x, bSh.y, bHand.x, bHand.y, 24, 22, 1,
    8.5, 6.8, 5.6, fur, furDark, shadeHex(furDark, -20), { outline: "#1a1410" }
  );
  drawLeatherBoxingGlove(ctx, bArm.ex, bArm.ey, pal.glove, "#fff", 12, bArm.a2);

  // 4. Sculpted Muscular Kangaroo Torso + Cream Chest & Pouch
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(bodyRot);
  const tG = ctx.createLinearGradient(-22, -46, 24, 18);
  tG.addColorStop(0, furLight);
  tG.addColorStop(0.55, fur);
  tG.addColorStop(1, furDark);
  ctx.fillStyle = tG;
  ctx.strokeStyle = "#1a1410";
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-16, 18);
  ctx.quadraticCurveTo(-26, -12, -16, -46);
  ctx.quadraticCurveTo(4, -56, 20, -38);
  ctx.quadraticCurveTo(26, -4, 16, 18);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Cream belly fur + pouch
  ctx.fillStyle = belly;
  ctx.beginPath(); ctx.ellipse(9, -6, 12.5, 26, 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = furDark; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(9, 4, 10, 0.15, Math.PI - 0.15); ctx.stroke();
  ctx.restore();

  // 5. Detailed Sculpted Kangaroo Head (Spine-Locked + Twitching Ears)
  ctx.save();
  ctx.translate(headPos.x, headPos.y);
  ctx.rotate(bodyRot * 0.45);
  const earTwitch = Math.sin(timeSec * 8) * 0.08;

  // Back Ear
  ctx.save(); ctx.rotate(-0.38 + earTwitch);
  ctx.fillStyle = furDark; ctx.strokeStyle = "#1a1410"; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.ellipse(-6, -24, 6.5, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  // Front Ear + Pink Inner Ear
  ctx.save(); ctx.rotate(-0.12 - earTwitch);
  ctx.fillStyle = fur; ctx.strokeStyle = "#1a1410"; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.ellipse(0, -26, 7.2, 21.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#e6a69c";
  ctx.beginPath(); ctx.ellipse(1, -25, 3.6, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Skull & Snout
  const hG = ctx.createLinearGradient(-12, -14, 28, 12);
  hG.addColorStop(0, furLight); hG.addColorStop(0.6, fur); hG.addColorStop(1, furDark);
  ctx.fillStyle = hG;
  ctx.strokeStyle = "#1a1410"; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.quadraticCurveTo(-8, -17, 10, -13);
  ctx.lineTo(29, -4);
  ctx.quadraticCurveTo(33, 3, 25, 9);
  ctx.lineTo(10, 12);
  ctx.quadraticCurveTo(-12, 13, -14, -4);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Nose, Fierce Eye, Brow
  ctx.fillStyle = "#1b1715";
  ctx.beginPath(); ctx.ellipse(29, -1, 4.4, 3.2, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd32a";
  ctx.beginPath(); ctx.ellipse(8.5, -5, 4.6, 3.1, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#111"; ctx.fillRect(9.5, -6.5, 2.2, 3.2);
  ctx.fillStyle = "#fff"; ctx.fillRect(10.5, -6.2, 1.1, 1.1);
  ctx.strokeStyle = "#1a1410"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(3, -9.2); ctx.lineTo(14.5, -6.4); ctx.stroke();
  ctx.restore();

  // 6. Front Muscular Arm + Pro Boxing Glove (Spine-Locked!)
  const fArm = drawArticulatedLimb(
    ctx, fSh.x, fSh.y, fHand.x, fHand.y, 27, 25, 1,
    9.0, 7.2, 6.0, furLight, fur, furDark, { outline: "#1a1410" }
  );
  drawLeatherBoxingGlove(ctx, fArm.ex, fArm.ey, pal.glove, "#fff", 13.5, fArm.a2);

  if (f.state === "Attack" && f.moveType === "jab" && p > 0.16 && p < 0.80) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255, 240, 180, 0.88)"; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(fArm.ex - 42, fArm.ey - 5); ctx.lineTo(fArm.ex + 18, fArm.ey - 2);
    ctx.moveTo(fArm.ex - 34, fArm.ey + 7); ctx.lineTo(fArm.ex + 12, fArm.ey + 5);
    ctx.stroke();
    ctx.restore();
  }
  if (f.state === "Attack" && f.moveType === "kick" && kickExt > 0.65) {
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

function drawKangarooFoot(ctx, x, y, color, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.strokeStyle = "#1a1410";
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 7, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  // Claws
  ctx.fillStyle = "#f5f0e6";
  ctx.beginPath();
  ctx.moveTo(18, -2); ctx.lineTo(26, 1); ctx.lineTo(18, 3.5); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

/* =========================================================================
 * 6. TIGER (호령 — 맹수 호랑이, 이음새 없는 사족 관절·유기적 호피 무늬·송곳니·발톱)
 * ========================================================================= */
function drawTiger(ctx, f, pal, timeSec) {
  const prowl = Math.sin(timeSec * 5.5 + f.slotIndex) * 3.5;
  const p = f.stateProgress || 0;
  let liftY = 0;
  let bodyPitch = 0.04;
  let pawReach = 0;
  let mouthOpen = 0;

  if (f.state === "Attack") {
    if (f.moveType === "jab") {
      pawReach = snapEase(p, 0.24, 0.58);
      bodyPitch = -0.18 * pawReach;
      mouthOpen = 0.65;
    } else if (f.moveType === "kick") {
      const arc = Math.sin(p * Math.PI);
      liftY = -62 * arc;
      bodyPitch = p < 0.5 ? -0.26 : 0.26;
      pawReach = arc;
      mouthOpen = 1;
    } else if (f.moveType === "hadoken") {
      bodyPitch = -0.32 * snapEase(p, 0.26, 0.66);
      mouthOpen = 1;
    } else if (f.moveType === "super") {
      liftY = -28 * Math.abs(Math.sin(p * Math.PI * 3));
      bodyPitch = -0.16;
      pawReach = 1;
      mouthOpen = 1;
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

  // 1. Muscular S-Curved Striped Tiger Tail
  const wag = Math.sin(timeSec * 7) * 14;
  ctx.strokeStyle = "#141414"; ctx.lineWidth = 12.5; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-44, -58);
  ctx.bezierCurveTo(-76, -66 + wag, -88, -100 - wag, -70, -118 + wag * 0.5);
  ctx.stroke();
  ctx.strokeStyle = fur; ctx.lineWidth = 8.8;
  ctx.stroke();
  ctx.strokeStyle = stripe; ctx.lineWidth = 4.2; ctx.setLineDash([5, 8]);
  ctx.stroke(); ctx.setLineDash([]);

  // 2. Far Hind & Front Legs (Zero-Seam 2-Bone IK, Depth Shaded)
  const farHind = drawArticulatedLimb(
    ctx, -34, -50, -40, -6, 28, 28, 1,
    13.5, 9.2, 7.0, fur, furDark, shadeHex(furDark, -20), { outline: "#181410" }
  );
  drawTigerPaw(ctx, farHind.ex, farHind.ey + 2, shadeHex(belly, -22), false, 0);

  const farFront = drawArticulatedLimb(
    ctx, 18, -54, 18, -6, 28, 26, -1,
    12.5, 8.8, 7.0, fur, furDark, shadeHex(furDark, -20), { outline: "#181410" }
  );
  drawTigerPaw(ctx, farFront.ex, farFront.ey + 2, shadeHex(belly, -22), false, 0);

  // 3. Sculpted Big-Cat Muscular Torso (Shoulder Ridge + Tapered Flank + Stripes)
  const bG = ctx.createLinearGradient(-46, -88, 36, -28);
  bG.addColorStop(0, furLight);
  bG.addColorStop(0.55, fur);
  bG.addColorStop(1, furDark);
  ctx.fillStyle = bG;
  ctx.strokeStyle = "#181410";
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-48, -56);
  ctx.quadraticCurveTo(-34, -84, -8, -82);
  ctx.quadraticCurveTo(18, -88, 42, -76);
  ctx.quadraticCurveTo(47, -46, 24, -36);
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
    ctx.moveTo(sx - 3.5, -81);
    ctx.lineTo(sx + 3.2, -81);
    ctx.lineTo(sx - 3.5, -51);
    ctx.lineTo(sx - 7.5, -56);
    ctx.closePath();
    ctx.fill();
  }

  // 4. Near Muscular Hind Leg (Zero-Seam + Stripes)
  const nearHind = drawArticulatedLimb(
    ctx, -24, -48, -16, -6, 29, 28, 1,
    15.5, 10.2, 7.6, furLight, fur, furDark,
    { outline: "#181410", stripesColor: stripe }
  );
  drawTigerPaw(ctx, nearHind.ex + 2, nearHind.ey + 2, belly, false, 0);

  // 5. Near Muscular Foreleg + Retractable Ivory Claws (Zero-Seam + Stripes)
  const fPawX = 34 + pawReach * 54;
  const fPawY = -6 - pawReach * 68;
  const nearFront = drawArticulatedLimb(
    ctx, 26, -56, fPawX, fPawY, 33, 33, -1,
    14.5, 10.2, 8.2, furLight, fur, furDark,
    { outline: "#181410", stripesColor: stripe }
  );
  drawTigerPaw(ctx, nearFront.ex, nearFront.ey + (pawReach > 0.2 ? 0 : 2), belly, pawReach > 0.2, pawReach > 0.2 ? -0.35 : 0);

  // 6. Detailed Sculpted Predator Tiger Head
  ctx.save();
  ctx.translate(46, -80);
  // Rounded Predator Ears
  ctx.fillStyle = stripe; ctx.strokeStyle = "#181410"; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.ellipse(-10, -21, 7, 8, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(4, -22, 7.5, 8.5, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#e8b4a8";
  ctx.beginPath(); ctx.ellipse(4, -21, 4, 4.5, 0.2, 0, Math.PI * 2); ctx.fill();

  // Skull + Cheek Ruff
  const headG = ctx.createLinearGradient(-16, -20, 26, 18);
  headG.addColorStop(0, furLight); headG.addColorStop(0.55, fur); headG.addColorStop(1, furDark);
  ctx.fillStyle = headG; ctx.strokeStyle = "#181410"; ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-18, -10);
  ctx.quadraticCurveTo(0, -26, 20, -12);
  ctx.lineTo(29, -2);
  ctx.quadraticCurveTo(30, 8, 21, 12);
  ctx.lineTo(6, 17);
  ctx.lineTo(-10, 16);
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
  ctx.beginPath(); ctx.ellipse(11, -6, 6.6, 3.9, -0.22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd32a";
  ctx.beginPath(); ctx.ellipse(11.5, -6, 4.9, 2.8, -0.22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#000"; ctx.fillRect(11.5, -8, 1.8, 4);
  ctx.fillStyle = "#fff"; ctx.fillRect(12.6, -7.4, 1.1, 1.1);

  // Tiger Nose + Whiskers
  ctx.fillStyle = "#c44569";
  ctx.beginPath(); ctx.moveTo(26, -3); ctx.lineTo(30, 1); ctx.lineTo(25, 3); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(19, 6); ctx.lineTo(34, 4);
  ctx.moveTo(18, 8); ctx.lineTo(33, 9);
  ctx.stroke();

  // Roaring Jaws & Canine Fangs
  if (mouthOpen > 0.2) {
    ctx.fillStyle = "#5c0914";
    ctx.strokeStyle = "#181410"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(18, 13, 10, 8.5 * mouthOpen, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.moveTo(21, 6); ctx.lineTo(23, 14); ctx.lineTo(26, 6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(18, 20); ctx.lineTo(20, 13); ctx.lineTo(22, 20); ctx.fill();
  }
  ctx.restore();

  ctx.restore();

  // 7. Tiger Claw & Roar VFX
  if (f.state === "Attack") {
    if ((f.moveType === "jab" || f.moveType === "kick") && p > 0.16 && p < 0.78) {
      ctx.save();
      for (let i = -1; i <= 1; i++) {
        drawMotionSmear(ctx, 48, -72 + i * 14, 65, -0.85, 0.55, "rgba(255, 71, 87, 0.36)", pal.energy, 11);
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

function drawTigerPaw(ctx, x, y, color, showClaws, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.strokeStyle = "#181410";
  ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.ellipse(4, 0, 11.5, 7.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (showClaws) {
    ctx.fillStyle = "#fffef5";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(12, i * 4.5 - 1.5);
      ctx.quadraticCurveTo(23.5, i * 5.5, 21.5, i * 6 + 4);
      ctx.lineTo(12, i * 4.5 + 2);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}

/* =========================================================================
 * 7. ARCADE PIXEL-ART SPRITE FIGHTERS (엘레나 / 하루카 / 발키리아)
 *    - 누끼 보정 완료된 고선명 PNG(idle + attack) 기반
 *    - 호흡 스쿼시/스트레치, 공격 선딜·돌진·기울기, 잔상 회피, 화이트 히트플래시, 전용 VFX
 * ========================================================================= */
function drawSpriteFighter(ctx, f, charDef, pal, timeSec) {
  const sp = charDef.sprite;
  if (!sp) return;

  const altTint = f.useAltPalette ? pal.primary : null;
  const idleEntry = getSpriteAsset(sp.idleSrc, altTint);
  const atkEntry = getSpriteAsset(sp.attackSrc, altTint);

  const p = f.stateProgress || 0;
  const breath = Math.sin(timeSec * 5.2 + (f.slotIndex || 0));
  const useAttackPose = f.state === "Attack" && p > 0.11 && p < 0.88;
  const activeEntry = (useAttackPose && atkEntry) ? atkEntry : idleEntry;

  if (!activeEntry) {
    // Clean minimal silhouette placeholder while PNG loads (first ~50ms)
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.ellipse(0, -82, 24, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const baseH = sp.height || 176;
  const drawSrc = (f.useAltPalette && altTint && activeEntry.altMap.get(altTint)) || activeEntry.img;
  const natW = activeEntry.img.naturalWidth || 300;
  const natH = activeEntry.img.naturalHeight || 360;
  const aspect = natW / natH;

  let sx = 1;
  let sy = 1;
  let tx = useAttackPose ? (sp.attackOffsetX || 0) : (sp.idleOffsetX || 0);
  let ty = 0;
  let rot = 0;
  let drawAfterimage = false;

  if (f.state === "Idle") {
    sy = 1 + breath * 0.022;
    sx = 1 - breath * 0.014;
    tx += Math.cos(timeSec * 2.6 + (f.slotIndex || 0)) * 2.0;
  } else if (f.state === "Attack") {
    const ext = windupSnap(p, 0.12, 0.26, 0.66);
    const scaleBoost = sp.attackScale || 1.04;
    if (f.moveType === "jab") {
      tx += 16 * ext;
      sx = scaleBoost + 0.04 * Math.max(0, ext);
      sy = scaleBoost - 0.02 * Math.max(0, ext);
      rot = 0.05 * ext;
    } else if (f.moveType === "kick") {
      tx += 26 * ext;
      ty -= 12 * Math.max(0, Math.sin(p * Math.PI));
      sx = scaleBoost + 0.06 * Math.max(0, ext);
      sy = scaleBoost + 0.02 * Math.max(0, ext);
      rot = 0.09 * ext;
      drawAfterimage = ext > 0.35;
    } else if (f.moveType === "hadoken") {
      tx += 18 * ext;
      sx = scaleBoost + 0.04 * Math.max(0, ext);
      sy = scaleBoost;
      rot = 0.04 * ext;
    } else if (f.moveType === "super") {
      tx += 30 * Math.max(0, ext);
      ty -= 10 * Math.sin(p * Math.PI);
      sx = scaleBoost + 0.08 * Math.max(0, ext);
      sy = scaleBoost + 0.05 * Math.max(0, ext);
      rot = 0.08 * Math.max(0, ext);
      drawAfterimage = p > 0.16 && p < 0.86;
    }
  } else if (f.state === "Guard") {
    tx -= 6;
    sx = 1.04;
    sy = 0.94;
    rot = -0.07;
  } else if (f.state === "Dodge") {
    const d = (f.dodgeDir || 1) * (f.facing || 1);
    tx += d * 12;
    ty -= 6 * Math.sin(p * Math.PI);
    sx = 1.05;
    sy = 0.95;
    rot = d * 0.20;
    drawAfterimage = true;
  } else if (f.state === "Hitstun") {
    tx -= 12 + Math.sin(timeSec * 70) * 3.5;
    rot = -0.22;
    sx = 0.96;
    sy = 1.04;
  } else if (f.state === "KO") {
    ty = -14;
    rot = -Math.PI * 0.46;
  }

  const drawH = baseH;
  const drawW = drawH * aspect;

  // Translucent speed afterimage for dashes, heavy kicks & supers
  if (drawAfterimage) {
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.translate(tx - 24, ty);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    ctx.drawImage(drawSrc, -drawW * 0.5, -drawH, drawW, drawH);
    ctx.restore();
  }

  // Main Crisp Sprite Render (feet firmly anchored at y = 0!)
  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(rot);
  ctx.scale(sx, sy);
  ctx.drawImage(drawSrc, -drawW * 0.5, -drawH, drawW, drawH);

  // Arcade white hit-flash / telegraph pulse using pre-baked silhouette
  const isHitFlash = f.state === "Hitstun" && Math.sin(timeSec * 60) > 0;
  const isTeleFlash = f.telegraphTimer > 0 && Math.sin(timeSec * 45) > 0;
  if ((isHitFlash || isTeleFlash) && activeEntry.flashCanvas) {
    ctx.globalAlpha = isHitFlash ? 0.72 : 0.42;
    ctx.drawImage(activeEntry.flashCanvas, -drawW * 0.5, -drawH, drawW, drawH);
  }
  ctx.restore();

  // Character-Specific Attack VFX overlays
  if (f.state === "Attack" && p > 0.16 && p < 0.86) {
    const style = sp.vfxStyle;
    if (style === "jadeWind") {
      if (f.moveType === "kick") {
        drawMotionSmear(ctx, 42, -92, 86, -0.95, 0.55, "rgba(29, 209, 161, 0.72)", "#ffffff", 15);
      } else if (f.moveType === "super") {
        for (let i = 0; i < 5; i++) {
          const y = -24 - i * 36;
          const rx = 54 + i * 18 + Math.sin(timeSec * 28 + i) * 12;
          ctx.strokeStyle = i % 2 === 0 ? "rgba(29, 209, 161, 0.88)" : "rgba(247, 201, 72, 0.85)";
          ctx.lineWidth = 6.5;
          ctx.beginPath(); ctx.ellipse(58, y, rx, 15, -0.06, 0, Math.PI * 2); ctx.stroke();
        }
      }
    } else if (style === "shadowKunai") {
      if (f.moveType === "jab" || f.moveType === "kick") {
        ctx.save();
        ctx.lineCap = "round";
        ctx.strokeStyle = "rgba(165, 94, 234, 0.75)"; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(10, -108); ctx.lineTo(132, -96); ctx.stroke();
        ctx.strokeStyle = "#ff4757"; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(22, -94); ctx.lineTo(126, -90); ctx.stroke();
        ctx.restore();
      } else if (f.moveType === "super") {
        ctx.save();
        for (let i = 0; i < 4; i++) {
          const sxp = 84 + i * 72;
          const syp = -94 + (i % 2 === 0 ? -18 : 18);
          ctx.beginPath();
          ctx.moveTo(sxp - 44, syp - 44); ctx.lineTo(sxp + 44, syp + 44);
          ctx.moveTo(sxp + 44, syp - 44); ctx.lineTo(sxp - 44, syp + 44);
          ctx.strokeStyle = "rgba(165, 94, 234, 0.45)"; ctx.lineWidth = 15; ctx.stroke();
          ctx.strokeStyle = "#ff4757"; ctx.lineWidth = 6; ctx.stroke();
        }
        ctx.restore();
      }
    } else if (style === "goldenShock") {
      if (f.moveType === "kick") {
        drawMotionSmear(ctx, 44, -104, 72, -1.1, 0.55, "rgba(255, 211, 42, 0.85)", "#ffffff", 16);
      } else if (f.moveType === "super") {
        for (let i = 0; i < 4; i++) {
          const r = 36 + ((p * 260 + i * 48) % 150);
          ctx.strokeStyle = `rgba(255, 211, 42, ${Math.max(0.15, 1 - r / 170).toFixed(2)})`;
          ctx.lineWidth = 8;
          ctx.beginPath(); ctx.arc(92, -104, r, -0.75, 0.75); ctx.stroke();
        }
      }
    }
  }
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
  } else if (kind === "jadeFanWave") {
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
      // Blazing crimson-violet ninja ribbon trail
      const tr = sctx.createLinearGradient(-76, 0, -6, 0);
      tr.addColorStop(0, "rgba(165, 94, 234, 0)");
      tr.addColorStop(0.55, "rgba(238, 82, 83, 0.78)");
      tr.addColorStop(1, "#ff4757");
      sctx.fillStyle = tr;
      sctx.beginPath();
      sctx.moveTo(-76, -3); sctx.lineTo(-8, -9); sctx.lineTo(-8, 9); sctx.lineTo(-76, 3);
      sctx.closePath(); sctx.fill();
      // Ring pommel
      sctx.strokeStyle = "#dfe6e9"; sctx.lineWidth = 3;
      sctx.beginPath(); sctx.arc(-14, 0, 5.5, 0, Math.PI * 2); sctx.stroke();
      // Sharp steel kunai blade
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
