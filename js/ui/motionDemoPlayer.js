/**
 * 60fps 반복 재생 동작 시범 영상 플레이어 (Canvas Live Motion Video Guide)
 * - 외부 동영상 파일/네트워크 비용 없이 21종(한손·1.2m·2.0m × 7동작) 시범 영상을 60fps로 부드럽게 재생
 * - 3단계 루프(1. 중립 대기 → 2. 동작 수행 + 인식 OK 강조 → 3. 중립 복귀) + 타임라인 진행바 표시
 */

const DEMO_META = {
  hand: {
    jab:     { title: "약공격 — 검지 1개 펴기",      tip: "주먹에서 검지만 위로 쭉 펴세요 (Pointing_Up)", color: "#2ed573" },
    kick:    { title: "강공격 — 브이(V) 표시",       tip: "검지·중지 2개를 V자로 펴세요 (Victory)",       color: "#ffa502" },
    hadoken: { title: "특수기 — 손바닥 활짝 펴기",    tip: "다섯 손가락을 모두 펴서 보여주세요 (Open_Palm)", color: "#00d2d3" },
    guard:   { title: "가드 — 주먹 꼭 쥐기",         tip: "주먹을 쥐고 있으면 가드가 유지됩니다 (Fist)",    color: "#70a1ff" },
    super:   { title: "필살기 — 엄지 척!",           tip: "엄지만 위로 세워 보여주세요 (Thumb_Up)",       color: "#ffd32a" },
    dodge:   { title: "좌/우 회피 — 고개 기울이기",   tip: "고개를 좌 또는 우로 기울였다 돌아오세요",       color: "#a29bfe" },
    jump:    { title: "점프 — 🤟 락 사인",           tip: "엄지·검지·새끼손가락을 펴세요 (ILoveYou)",      color: "#18dcff" }
  },
  upper: {
    jab:     { title: "약공격 — 한 팔 옆으로 쭉!",    tip: "한 팔만 어깨 높이로 옆(사이드)으로 뻗었다 내리세요", color: "#2ed573" },
    kick:    { title: "강공격 — 한 팔만 머리 위로!",  tip: "한 팔만 하늘로 쭉 들어 올렸다 내리세요",             color: "#ffa502" },
    hadoken: { title: "특수기 — 양팔 활짝 T자!",     tip: "양팔을 양옆으로 수평 T자 모양으로 활짝 펴세요",       color: "#00d2d3" },
    guard:   { title: "가드 — 가슴 앞 X자 교차!",    tip: "양팔을 가슴 앞에서 X자로 교차해 방어하세요",          color: "#70a1ff" },
    super:   { title: "필살기 — 양팔 높이 만세!",     tip: "양팔을 머리 위로 크게 Y자 만세하세요",               color: "#ffd32a" },
    dodge:   { title: "좌/우 회피 — 상체 스웨이",     tip: "초록 기준선에서 상체를 좌/우로 크게 이동하세요",      color: "#a29bfe" },
    jump:    { title: "점프 — 제자리 폴짝 점프!",     tip: "어깨와 머리가 기준선 위로 뜨게 폴짝 뛰세요",          color: "#18dcff" }
  },
  full: {
    jab:     { title: "약공격 — 한 팔 옆으로 쭉!",    tip: "한 팔만 어깨 높이로 옆(사이드)으로 뻗었다 내리세요", color: "#2ed573" },
    kick:    { title: "강공격 — 다리 옆/위로 킥!",    tip: "한쪽 무릎이나 다리를 옆·위로 높게 차올리세요",        color: "#ffa502" },
    hadoken: { title: "특수기 — 양팔 활짝 T자!",     tip: "양팔을 양옆으로 수평 T자 모양으로 활짝 펴세요",       color: "#00d2d3" },
    guard:   { title: "가드 — 가슴 앞 X자 교차!",    tip: "양팔을 가슴 앞에서 X자로 교차해 방어하세요",          color: "#70a1ff" },
    super:   { title: "필살기 — 양팔 높이 만세!",     tip: "양팔을 머리 위로 크게 Y자 만세하세요",               color: "#ffd32a" },
    dodge:   { title: "좌/우 회피 — 사이드 스텝",     tip: "초록 기준선에서 발을 옮겨 좌/우로 크게 이동하세요",   color: "#a29bfe" },
    jump:    { title: "점프 — 제자리 두 발 점프!",    tip: "두 발이 바닥에서 완전히 뜨도록 제자리 점프!",         color: "#18dcff" }
  }
};

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export class MotionDemoPlayer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.preset = "hand";
    this.action = "jab";
    this.playing = true;
    this.cycleSec = 2.4;
    this.elapsed = 0;
  }

  setTarget(preset, action) {
    this.preset = preset || "hand";
    this.action = action || "jab";
    this.elapsed = 0;
  }

  togglePlay() {
    this.playing = !this.playing;
    return this.playing;
  }

  getMeta() {
    return (DEMO_META[this.preset] || DEMO_META.hand)[this.action] || DEMO_META.hand.jab;
  }

  updateAndRender(dt) {
    if (!this.canvas || !this.ctx) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    // Crisp HiDPI backing buffer matching exact CSS size -> ZERO stretching or squashing!
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(rect.width * dpr);
    const ch = Math.round(rect.height * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }

    const w = 320, h = 240; // Logical 4:3 stage space

    if (this.playing) {
      this.elapsed = (this.elapsed + dt) % this.cycleSec;
    }

    const phase = this.elapsed / this.cycleSec; // 0..1
    let k = 0;
    let stepLabel = "1. 중립 자세";
    if (phase < 0.18) {
      k = 0;
      stepLabel = "1. 중립 대기";
    } else if (phase < 0.36) {
      k = easeInOut((phase - 0.18) / 0.18);
      stepLabel = "2. 동작 시작 →";
    } else if (phase < 0.68) {
      k = 1;
      stepLabel = "✓ 인식 구간!";
    } else if (phase < 0.86) {
      k = 1 - easeInOut((phase - 0.68) / 0.18);
      stepLabel = "3. 중립 복귀";
    } else {
      k = 0;
      stepLabel = "1. 중립 대기";
    }

    const meta = this.getMeta();
    const ctx = this.ctx;
    ctx.save();

    // Fill full HiDPI canvas backdrop seamlessly
    const fullBg = ctx.createLinearGradient(0, 0, 0, ch);
    fullBg.addColorStop(0, "#10172c");
    fullBg.addColorStop(1, "#090d1b");
    ctx.fillStyle = fullBg;
    ctx.fillRect(0, 0, cw, ch);

    // Uniform aspect-preserving transform (never stretches!)
    const scale = Math.min(cw / w, ch / h);
    const ox = (cw - w * scale) * 0.5;
    const oy = (ch - h * scale) * 0.5;
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Subtle studio grid
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    for (let x = 20; x < w; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 20; y < h; y += 28) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Render preset-specific live animation
    if (this.preset === "hand") {
      this._drawHandDemo(ctx, w, h, k, phase, meta.color);
    } else if (this.preset === "upper") {
      this._drawBodyDemo(ctx, w, h, k, phase, meta.color, false);
    } else {
      this._drawBodyDemo(ctx, w, h, k, phase, meta.color, true);
    }

    // Top-left REC / PLAY badge
    ctx.fillStyle = "rgba(0,0,0,0.68)";
    ctx.fillRect(8, 8, 128, 22);
    ctx.fillStyle = this.playing ? "#ff4757" : "#9aa4c2";
    ctx.beginPath(); ctx.arc(19, 19, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "800 11px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(this.playing ? "시범 영상 재생 중" : "일시정지됨", 28, 23);

    // Top-right step badge
    ctx.fillStyle = k > 0.85 ? "rgba(46, 213, 115, 0.92)" : "rgba(20, 28, 52, 0.85)";
    ctx.fillRect(w - 94, 8, 86, 22);
    ctx.fillStyle = k > 0.85 ? "#062111" : "#ffd32a";
    ctx.font = "800 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(stepLabel, w - 51, 23);

    // Bottom caption + video progress bar
    ctx.fillStyle = "rgba(5, 8, 18, 0.84)";
    ctx.fillRect(0, h - 36, w, 36);
    ctx.fillStyle = meta.color;
    ctx.font = "800 12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(meta.title, 10, h - 20);
    ctx.fillStyle = "#c5cde8";
    ctx.font = "600 10.5px sans-serif";
    ctx.fillText(meta.tip, 10, h - 6);

    // Video timeline scrubber bar
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(0, h - 38, w, 3);
    ctx.fillStyle = meta.color;
    ctx.fillRect(0, h - 38, w * phase, 3);

    ctx.restore();
  }

  /* ==================== ANIMATED HAND & HEAD DEMO (0.5m) ==================== */
  _drawHandDemo(ctx, w, h, k, phase, accent) {
    const cx = w * 0.5;
    const cy = h * 0.52;

    if (this.action === "dodge") {
      // Animated Head Tilt Left -> Center -> Right
      const tiltWave = Math.sin(phase * Math.PI * 2);
      const deg = tiltWave * 24;
      ctx.save();
      ctx.translate(cx, cy + 4);
      ctx.rotate((deg * Math.PI) / 180);
      ctx.fillStyle = "#f1c29b";
      ctx.strokeStyle = Math.abs(deg) > 15 ? "#2ed573" : accent;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Eyes + Eye Axis Line
      ctx.strokeStyle = Math.abs(deg) > 15 ? "#2ed573" : "#ffd32a";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-18, -4); ctx.lineTo(18, -4); ctx.stroke();
      ctx.fillStyle = "#182036";
      ctx.beginPath(); ctx.arc(-11, -4, 3.5, 0, Math.PI * 2); ctx.arc(11, -4, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Tilt direction arrows
      ctx.strokeStyle = "#ffd32a"; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 56, cy); ctx.lineTo(cx - 72, cy); ctx.lineTo(cx - 65, cy - 7);
      ctx.moveTo(cx + 56, cy); ctx.lineTo(cx + 72, cy); ctx.lineTo(cx + 65, cy - 7);
      ctx.stroke();
      return;
    }

    // Articulated 5-finger animated hand!
    // Target finger extension [thumb, index, middle, ring, pinky] (0 = curled, 1 = extended)
    const targets = {
      jab:     [0, 1, 0, 0, 0],
      kick:    [0, 1, 1, 0, 0],
      hadoken: [1, 1, 1, 1, 1],
      guard:   [0, 0, 0, 0, 0],
      super:   [1, 0, 0, 0, 0],
      jump:    [1, 1, 0, 0, 1]
    };
    const neutral = this.action === "guard" ? [1, 1, 1, 1, 1] : [0.2, 0.2, 0.2, 0.2, 0.2];
    const tgt = targets[this.action] || targets.jab;

    ctx.save();
    ctx.translate(cx, cy + 16);

    // Glow ring on recognition peak
    if (k > 0.85) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -16, 54, 0, Math.PI * 2); ctx.stroke();
    }

    // 4 Fingers (Index, Middle, Ring, Pinky)
    const fingerSpecs = [
      { bx: -18, len: 42, spread: -0.14 },
      { bx: -6,  len: 48, spread: -0.02 },
      { bx: 6,   len: 44, spread: 0.08 },
      { bx: 18,  len: 36, spread: 0.18 }
    ];
    fingerSpecs.forEach((fs, idx) => {
      const ext = lerp(neutral[idx + 1], tgt[idx + 1], k);
      const curLen = 10 + ext * fs.len;
      const tipX = fs.bx + Math.sin(fs.spread * ext) * curLen * 1.4;
      const tipY = -14 - curLen;
      ctx.strokeStyle = ext > 0.7 ? accent : "#e2ae84";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(fs.bx, -14);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    });

    // Thumb
    const tExt = lerp(neutral[0], tgt[0], k);
    ctx.strokeStyle = tExt > 0.7 ? accent : "#e2ae84";
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    ctx.beginPath();
    if (this.action === "super") {
      // Thumb straight up!
      ctx.moveTo(-24, -6);
      ctx.lineTo(-24, -12 - tExt * 38);
    } else {
      ctx.moveTo(-22, 0);
      ctx.lineTo(-22 - tExt * 24, -4 - tExt * 18);
    }
    ctx.stroke();

    // Palm
    ctx.fillStyle = "#f4c7a1";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  /* ==================== ANIMATED UPPER (1.2m) & FULL (2.0m) BODY DEMO ==================== */
  _drawBodyDemo(ctx, w, h, k, phase, accent, isFull) {
    const baseCx = w * 0.5;
    const floorY = h - 46;

    // Animated Body Pose Offsets
    let offsetX = 0;
    let jumpY = 0;
    if (this.action === "dodge") {
      // Sway left then right cleanly across center line!
      offsetX = Math.sin(phase * Math.PI * 2) * 58;
    } else if (this.action === "jump") {
      jumpY = -k * 34;
    }

    const cx = baseCx + offsetX;
    const scale = isFull ? 0.85 : 1.12;
    const hipY = isFull ? (floorY - 46 + jumpY) : (floorY + 12 + jumpY);
    const shY = hipY - 42 * scale;
    const headY = shY - 19 * scale;
    const shHalf = 19 * scale;

    // Reference Neutral Center Line & Floor
    ctx.save();
    ctx.strokeStyle = "rgba(46, 213, 115, 0.35)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(baseCx, 34); ctx.lineTo(baseCx, floorY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath(); ctx.moveTo(30, floorY); ctx.lineTo(w - 30, floorY); ctx.stroke();
    ctx.restore();

    // Target Joint Positions (Left = viewer's right, Right = viewer's left)
    const rSh = { x: cx - shHalf, y: shY };
    const lSh = { x: cx + shHalf, y: shY };

    // Default relaxed arms down at sides
    let rEl = { x: rSh.x - 10 * scale, y: shY + 22 * scale };
    let rWr = { x: rSh.x - 8 * scale,  y: shY + 42 * scale };
    let lEl = { x: lSh.x + 10 * scale, y: shY + 22 * scale };
    let lWr = { x: lSh.x + 8 * scale,  y: shY + 42 * scale };

    // Default standing legs (used in full 2.0m)
    const rHip = { x: cx - 10 * scale, y: hipY };
    const lHip = { x: cx + 10 * scale, y: hipY };
    let rKnee = { x: rHip.x - 4, y: hipY + 23 * scale };
    let rFoot = { x: rHip.x - 5, y: floorY + jumpY };
    let lKnee = { x: lHip.x + 4, y: hipY + 23 * scale };
    let lFoot = { x: lHip.x + 5, y: floorY + jumpY };

    // Interpolate target pose by k (0..1)
    if (this.action === "jab") {
      // ONE arm extends horizontally out to the SIDE!
      lEl = { x: lerp(lEl.x, lSh.x + 28 * scale, k), y: lerp(lEl.y, shY, k) };
      lWr = { x: lerp(lWr.x, lSh.x + 56 * scale, k), y: lerp(lWr.y, shY, k) };
      // Target side ring indicator
      this._drawTargetRing(ctx, lSh.x + 56 * scale, shY, accent, k);
    } else if (this.action === "hadoken") {
      // BOTH arms spread wide into horizontal T-POSE!
      lEl = { x: lerp(lEl.x, lSh.x + 28 * scale, k), y: lerp(lEl.y, shY, k) };
      lWr = { x: lerp(lWr.x, lSh.x + 55 * scale, k), y: lerp(lWr.y, shY, k) };
      rEl = { x: lerp(rEl.x, rSh.x - 28 * scale, k), y: lerp(rEl.y, shY, k) };
      rWr = { x: lerp(rWr.x, rSh.x - 55 * scale, k), y: lerp(rWr.y, shY, k) };
      this._drawTargetRing(ctx, lSh.x + 55 * scale, shY, accent, k);
      this._drawTargetRing(ctx, rSh.x - 55 * scale, shY, accent, k);
    } else if (this.action === "guard") {
      // BOTH arms cross into a big X in front of chest!
      lEl = { x: lerp(lEl.x, lSh.x + 8 * scale, k),  y: lerp(lEl.y, shY + 20 * scale, k) };
      lWr = { x: lerp(lWr.x, rSh.x + 4 * scale, k),  y: lerp(lWr.y, shY + 4 * scale, k) };
      rEl = { x: lerp(rEl.x, rSh.x - 8 * scale, k),  y: lerp(rEl.y, shY + 20 * scale, k) };
      rWr = { x: lerp(rWr.x, lSh.x - 4 * scale, k),  y: lerp(rWr.y, shY + 4 * scale, k) };
      if (k > 0.6) {
        ctx.strokeStyle = "rgba(112,161,255,0.65)";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, shY + 12 * scale, 26 * scale, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (this.action === "super") {
      // BOTH arms raised high above head (Y-Manse!)
      lEl = { x: lerp(lEl.x, lSh.x + 14 * scale, k), y: lerp(lEl.y, shY - 22 * scale, k) };
      lWr = { x: lerp(lWr.x, lSh.x + 22 * scale, k), y: lerp(lWr.y, headY - 28 * scale, k) };
      rEl = { x: lerp(rEl.x, rSh.x - 14 * scale, k), y: lerp(rEl.y, shY - 22 * scale, k) };
      rWr = { x: lerp(rWr.x, rSh.x - 22 * scale, k), y: lerp(rWr.y, headY - 28 * scale, k) };
      this._drawTargetRing(ctx, lSh.x + 22 * scale, headY - 28 * scale, accent, k);
      this._drawTargetRing(ctx, rSh.x - 22 * scale, headY - 28 * scale, accent, k);
    } else if (this.action === "kick") {
      if (!isFull) {
        // Upper-body 1.2m: ONE arm straight up above head!
        lEl = { x: lerp(lEl.x, lSh.x + 10 * scale, k), y: lerp(lEl.y, shY - 22 * scale, k) };
        lWr = { x: lerp(lWr.x, lSh.x + 14 * scale, k), y: lerp(lWr.y, headY - 30 * scale, k) };
        this._drawTargetRing(ctx, lSh.x + 14 * scale, headY - 30 * scale, accent, k);
      } else {
        // Full-body 2.0m: Side/High Leg Kick!
        lKnee = { x: lerp(lKnee.x, lHip.x + 26 * scale, k), y: lerp(lKnee.y, hipY - 8 * scale, k) };
        lFoot = { x: lerp(lFoot.x, lHip.x + 56 * scale, k), y: lerp(lFoot.y, hipY - 14 * scale, k) };
        this._drawTargetRing(ctx, lHip.x + 56 * scale, hipY - 14 * scale, accent, k);
      }
    } else if (this.action === "jump") {
      // Slight arm tuck + legs tucked on jump
      lEl = { x: lSh.x + 16 * scale, y: shY + 12 * scale };
      lWr = { x: lSh.x + 22 * scale, y: shY - 4 * scale * k };
      rEl = { x: rSh.x - 16 * scale, y: shY + 12 * scale };
      rWr = { x: rSh.x - 22 * scale, y: shY - 4 * scale * k };
      if (isFull) {
        lKnee.y -= 10 * k;
        rKnee.y -= 10 * k;
        lFoot.y -= 14 * k;
        rFoot.y -= 14 * k;
      }
      // Upward jump arrows
      ctx.strokeStyle = "#ffd32a"; ctx.lineWidth = 2.6;
      for (const ax of [cx - 48, cx + 48]) {
        ctx.beginPath();
        ctx.moveTo(ax, floorY - 10); ctx.lineTo(ax, floorY - 44);
        ctx.lineTo(ax - 6, floorY - 36);
        ctx.moveTo(ax, floorY - 44); ctx.lineTo(ax + 6, floorY - 36);
        ctx.stroke();
      }
    }

    // Draw Articulated Silhouette
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Legs (Full 2.0m)
    if (isFull) {
      ctx.strokeStyle = "#cbd5f5"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(rHip.x, rHip.y); ctx.lineTo(rKnee.x, rKnee.y); ctx.lineTo(rFoot.x, rFoot.y); ctx.stroke();
      ctx.strokeStyle = (this.action === "kick" && k > 0.3) ? accent : "#cbd5f5"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(lHip.x, lHip.y); ctx.lineTo(lKnee.x, lKnee.y); ctx.lineTo(lFoot.x, lFoot.y); ctx.stroke();
    }

    // Torso
    ctx.fillStyle = "rgba(112, 161, 255, 0.25)";
    ctx.strokeStyle = "#f5f7ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rSh.x, shY); ctx.lineTo(lSh.x, shY); ctx.lineTo(lHip.x, hipY); ctx.lineTo(rHip.x, hipY);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Head
    ctx.fillStyle = "#f5f7ff";
    ctx.beginPath(); ctx.arc(cx, headY, 12 * scale, 0, Math.PI * 2); ctx.fill();

    // Arms
    const activeArmCol = k > 0.35 ? accent : "#e2e8f0";
    ctx.strokeStyle = (this.action === "hadoken" || this.action === "guard" || this.action === "super") ? activeArmCol : "#cbd5f5";
    ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(rSh.x, rSh.y); ctx.lineTo(rEl.x, rEl.y); ctx.lineTo(rWr.x, rWr.y); ctx.stroke();

    ctx.strokeStyle = (this.action !== "kick" || !isFull) ? activeArmCol : "#cbd5f5";
    ctx.beginPath(); ctx.moveTo(lSh.x, lSh.y); ctx.lineTo(lEl.x, lEl.y); ctx.lineTo(lWr.x, lWr.y); ctx.stroke();

    // Highlight Wrist Nodes
    ctx.fillStyle = "#ffd32a";
    ctx.beginPath(); ctx.arc(rWr.x, rWr.y, 4.5, 0, Math.PI * 2); ctx.arc(lWr.x, lWr.y, 4.5, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }

  _drawTargetRing(ctx, x, y, color, k) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35 + k * 0.65;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(x, y, 13 + (1 - k) * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
