/**
 * 4종 스테이지 2D Canvas 렌더러 (v2.6.0 — 오프스크린 정적 레이어 캐싱 적용)
 * - 정적 배경(하늘·산·건물·관중·석주·바닥)을 Offscreen Canvas에 최초 1회만 그려두고
 *   매 프레임 drawImage 1회 + 가벼운 동적 포인트(등불/스포트라이트/회전 마법진/새)만 렌더링 -> 10배 고속화!
 */

const stageCache = new Map();

function getStaticStageCanvas(stageId, W, H, floorY) {
  const key = `${stageId}_${W}_${H}_${floorY}`;
  if (stageCache.has(key)) return stageCache.get(key);
  if (typeof document === "undefined") return null;

  const off = document.createElement("canvas");
  off.width = W;
  off.height = H;
  const octx = off.getContext("2d");

  switch (stageId) {
    case "ring":    paintRingStatic(octx, W, H, floorY); break;
    case "sanctum": paintSanctumStatic(octx, W, H, floorY); break;
    case "savanna": paintSavannaStatic(octx, W, H, floorY); break;
    case "dojo":
    default:        paintDojoStatic(octx, W, H, floorY); break;
  }

  // Limit cache size cleanly
  if (stageCache.size > 8) stageCache.clear();
  stageCache.set(key, off);
  return off;
}

export function drawStage(ctx, stageId, arenaW, arenaH, floorY, timeSec) {
  const cached = getStaticStageCanvas(stageId, arenaW, arenaH, floorY);
  if (cached) {
    ctx.drawImage(cached, 0, 0);
  }

  // Lightweight animated foreground accents only
  switch (stageId) {
    case "ring":    drawRingAnim(ctx, arenaW, floorY, timeSec); break;
    case "sanctum": drawSanctumAnim(ctx, arenaW, floorY, timeSec); break;
    case "savanna": drawSavannaAnim(ctx, arenaW, timeSec); break;
    case "dojo":
    default:        drawDojoAnim(ctx, arenaW, timeSec); break;
  }
}

/* ==================== 1. SUNSET DOJO ==================== */
function paintDojoStatic(ctx, W, H, floorY) {
  const sky = ctx.createLinearGradient(0, 0, 0, floorY - 50);
  sky.addColorStop(0, "#191638");
  sky.addColorStop(0.52, "#6c2c4e");
  sky.addColorStop(0.85, "#d65a31");
  sky.addColorStop(1, "#f7b731");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, floorY);

  const sunGrad = ctx.createRadialGradient(W * 0.5, 235, 18, W * 0.5, 235, 120);
  sunGrad.addColorStop(0, "rgba(255, 246, 190, 0.95)");
  sunGrad.addColorStop(0.6, "rgba(255, 168, 1, 0.55)");
  sunGrad.addColorStop(1, "rgba(255, 100, 50, 0)");
  ctx.fillStyle = sunGrad;
  ctx.beginPath(); ctx.arc(W * 0.5, 235, 120, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "#2b1c3b";
  ctx.beginPath();
  ctx.moveTo(0, floorY - 40);
  ctx.lineTo(W * 0.14, 265); ctx.lineTo(W * 0.32, 340); ctx.lineTo(W * 0.5, 235);
  ctx.lineTo(W * 0.69, 335); ctx.lineTo(W * 0.86, 250); ctx.lineTo(W, 330);
  ctx.lineTo(W, floorY); ctx.lineTo(0, floorY);
  ctx.closePath(); ctx.fill();

  ctx.fillStyle = "#191229";
  ctx.fillRect(105, 285, 84, 130);
  ctx.beginPath(); ctx.moveTo(80, 290); ctx.lineTo(147, 252); ctx.lineTo(214, 290); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(92, 252); ctx.lineTo(147, 222); ctx.lineTo(202, 252); ctx.closePath(); ctx.fill();

  ctx.fillStyle = "#35211c";
  ctx.fillRect(0, floorY - 44, W, 10);
  for (let x = 35; x < W; x += 95) ctx.fillRect(x, floorY - 46, 12, 46);

  const floorGrad = ctx.createLinearGradient(0, floorY - 8, 0, H);
  floorGrad.addColorStop(0, "#6d462b");
  floorGrad.addColorStop(0.5, "#4b2e1b");
  floorGrad.addColorStop(1, "#2b190f");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY - 8, W, H - floorY + 8);

  ctx.strokeStyle = "rgba(0,0,0,0.32)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, floorY - 8); ctx.lineTo(W, floorY - 8);
  for (let i = -6; i <= 6; i++) {
    ctx.moveTo(W / 2 + i * 75, floorY - 8);
    ctx.lineTo(W / 2 + i * 130, H);
  }
  ctx.stroke();
}

function drawDojoAnim(ctx, W, timeSec) {
  const sway = Math.sin(timeSec * 2.1) * 4;
  for (const lx of [165, W - 165]) {
    ctx.strokeStyle = "#111"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx + sway, 105); ctx.stroke();
    ctx.fillStyle = "#ff6348";
    ctx.beginPath(); ctx.ellipse(lx + sway, 122, 16, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd32a";
    ctx.beginPath(); ctx.ellipse(lx + sway, 122, 8, 13, 0, 0, Math.PI * 2); ctx.fill();
  }
}

/* ==================== 2. CHAMPION BOXING RING ==================== */
function paintRingStatic(ctx, W, H, floorY) {
  const bg = ctx.createLinearGradient(0, 0, 0, floorY);
  bg.addColorStop(0, "#090c1a");
  bg.addColorStop(0.65, "#151d3b");
  bg.addColorStop(1, "#1e2749");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, floorY);

  ctx.fillStyle = "#101628"; ctx.strokeStyle = "#3c6382"; ctx.lineWidth = 3;
  ctx.fillRect(W * 0.5 - 110, 18, 220, 48);
  ctx.strokeRect(W * 0.5 - 110, 18, 220, 48);
  ctx.fillStyle = "#ffd32a"; ctx.font = "900 18px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("CHAMPIONSHIP ARENA", W * 0.5, 48);

  // Crowd silhouettes pre-baked!
  ctx.fillStyle = "#0e1326";
  ctx.fillRect(0, floorY - 140, W, 140);
  for (let x = 14; x < W; x += 26) {
    ctx.fillStyle = (x % 52 === 14) ? "#161f3d" : "#121933";
    ctx.beginPath(); ctx.arc(x, floorY - 108, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - 10, floorY - 98, 20, 48);
  }

  ctx.fillStyle = "#d63031"; ctx.fillRect(28, floorY - 172, 24, 172);
  ctx.fillStyle = "#0984e3"; ctx.fillRect(W - 52, floorY - 172, 24, 172);

  const ropeColors = ["#ff4757", "#f5f6fa", "#1e90ff"];
  [floorY - 148, floorY - 104, floorY - 60].forEach((ry, idx) => {
    ctx.strokeStyle = ropeColors[idx]; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(40, ry); ctx.lineTo(W - 40, ry); ctx.stroke();
  });

  const matGrad = ctx.createLinearGradient(0, floorY - 10, 0, H);
  matGrad.addColorStop(0, "#3867d6");
  matGrad.addColorStop(0.25, "#2b50aa");
  matGrad.addColorStop(1, "#182c61");
  ctx.fillStyle = matGrad;
  ctx.fillRect(0, floorY - 10, W, H - floorY + 10);

  ctx.fillStyle = "#f5f6fa";
  ctx.fillRect(0, floorY - 10, W, 5);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(W * 0.5, floorY + 26, 130, 22, 0, 0, Math.PI * 2); ctx.stroke();
}

function drawRingAnim(ctx, W, floorY, timeSec) {
  const sweep1 = Math.sin(timeSec * 0.9) * 140;
  const sweep2 = Math.cos(timeSec * 0.75) * 140;
  ctx.fillStyle = "rgba(116, 185, 255, 0.10)";
  ctx.beginPath();
  ctx.moveTo(W * 0.25 - 20, 0); ctx.lineTo(W * 0.25 + 20, 0);
  ctx.lineTo(W * 0.45 + sweep1 + 110, floorY); ctx.lineTo(W * 0.45 + sweep1 - 110, floorY);
  ctx.closePath(); ctx.fill();

  ctx.fillStyle = "rgba(255, 118, 117, 0.10)";
  ctx.beginPath();
  ctx.moveTo(W * 0.75 - 20, 0); ctx.lineTo(W * 0.75 + 20, 0);
  ctx.lineTo(W * 0.55 + sweep2 + 110, floorY); ctx.lineTo(W * 0.55 + sweep2 - 110, floorY);
  ctx.closePath(); ctx.fill();
}

/* ==================== 3. ARCANE SANCTUM ==================== */
function paintSanctumStatic(ctx, W, H, floorY) {
  const sky = ctx.createLinearGradient(0, 0, 0, floorY);
  sky.addColorStop(0, "#0c0724");
  sky.addColorStop(0.5, "#1f124d");
  sky.addColorStop(1, "#3c1d73");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, floorY);

  ctx.fillStyle = "rgba(223, 249, 251, 0.7)";
  for (let i = 0; i < 40; i++) {
    ctx.fillRect((i * 137.5) % W, (i * 59.3) % (floorY - 120), 2.5, 2.5);
  }

  const pGrad = ctx.createRadialGradient(W * 0.5, 180, 15, W * 0.5, 180, 125);
  pGrad.addColorStop(0, "rgba(224, 86, 253, 0.85)");
  pGrad.addColorStop(0.45, "rgba(104, 109, 224, 0.45)");
  pGrad.addColorStop(1, "rgba(72, 52, 212, 0)");
  ctx.fillStyle = pGrad;
  ctx.beginPath(); ctx.arc(W * 0.5, 180, 125, 0, Math.PI * 2); ctx.fill();

  const fl = ctx.createLinearGradient(0, floorY - 8, 0, H);
  fl.addColorStop(0, "#2d1f59");
  fl.addColorStop(1, "#120c2b");
  ctx.fillStyle = fl;
  ctx.fillRect(0, floorY - 8, W, H - floorY + 8);
}

function drawSanctumAnim(ctx, W, floorY, timeSec) {
  ctx.save();
  ctx.translate(W * 0.5, 180);
  ctx.rotate(timeSec * 0.35);
  ctx.strokeStyle = "rgba(162, 155, 254, 0.55)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  const pillars = [W * 0.14, W * 0.31, W * 0.69, W * 0.86];
  pillars.forEach((px, idx) => {
    const bob = Math.sin(timeSec * 1.8 + idx * 1.5) * 9;
    ctx.fillStyle = "#221b47"; ctx.strokeStyle = "#6c5ce7"; ctx.lineWidth = 2;
    ctx.fillRect(px - 22, 190 + bob, 44, 210);
    ctx.strokeRect(px - 22, 190 + bob, 44, 210);
    ctx.fillStyle = "#00d2d3";
    ctx.beginPath(); ctx.arc(px, 250 + bob, 7, 0, Math.PI * 2); ctx.fill();
  });

  const glow = 0.45 + Math.sin(timeSec * 3) * 0.22;
  ctx.strokeStyle = `rgba(0, 210, 211, ${glow})`; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(W * 0.5, floorY + 28, 220, 28, 0, 0, Math.PI * 2); ctx.stroke();
}

/* ==================== 4. WILD SAVANNA ==================== */
function paintSavannaStatic(ctx, W, H, floorY) {
  const sky = ctx.createLinearGradient(0, 0, 0, floorY);
  sky.addColorStop(0, "#2c1654");
  sky.addColorStop(0.35, "#b33939");
  sky.addColorStop(0.72, "#ff793f");
  sky.addColorStop(1, "#ffda79");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, floorY);

  ctx.fillStyle = "rgba(255, 245, 195, 0.92)";
  ctx.beginPath(); ctx.arc(W * 0.52, 275, 76, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "#6f2c27";
  ctx.beginPath();
  ctx.moveTo(0, floorY - 25); ctx.lineTo(120, 315); ctx.lineTo(320, 315);
  ctx.lineTo(380, floorY - 40); ctx.lineTo(620, floorY - 40);
  ctx.lineTo(690, 290); ctx.lineTo(880, 290); ctx.lineTo(W, 345);
  ctx.lineTo(W, floorY); ctx.lineTo(0, floorY);
  ctx.closePath(); ctx.fill();

  const drawAcacia = (tx, scale) => {
    ctx.fillStyle = "#2b1615";
    ctx.fillRect(tx - 6 * scale, floorY - 125 * scale, 12 * scale, 125 * scale);
    ctx.beginPath();
    ctx.moveTo(tx, floorY - 95 * scale);
    ctx.lineTo(tx - 48 * scale, floorY - 135 * scale);
    ctx.lineTo(tx + 54 * scale, floorY - 130 * scale);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(tx, floorY - 135 * scale, 82 * scale, 18 * scale, 0, 0, Math.PI * 2); ctx.fill();
  };
  drawAcacia(135, 1.0);
  drawAcacia(W - 145, 0.82);

  const fl = ctx.createLinearGradient(0, floorY - 8, 0, H);
  fl.addColorStop(0, "#b86b2d");
  fl.addColorStop(0.5, "#87471e");
  fl.addColorStop(1, "#4d2510");
  ctx.fillStyle = fl;
  ctx.fillRect(0, floorY - 8, W, H - floorY + 8);

  ctx.fillStyle = "#5c3317";
  for (let x = 20; x < W; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, floorY - 8); ctx.lineTo(x + 6, floorY - 22); ctx.lineTo(x + 12, floorY - 8); ctx.fill();
  }
}

function drawSavannaAnim(ctx, W, timeSec) {
  ctx.strokeStyle = "#2b1615"; ctx.lineWidth = 2.2;
  for (let i = 0; i < 4; i++) {
    const bx = ((timeSec * 42 + i * 185) % (W + 80)) - 40;
    const by = 110 + (i % 2) * 32 + Math.sin(timeSec * 4 + i) * 6;
    const wing = Math.sin(timeSec * 10 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 10, by + wing);
    ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 4, bx + 10, by + wing);
    ctx.stroke();
  }
}
