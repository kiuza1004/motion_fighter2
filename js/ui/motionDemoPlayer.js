/**
 * 60fps 자동 순차 재생 동작 시범 영상 플레이어 (v2.5.0)
 * - 기본 모드(자동 순차): 7개 동작(약→강→특수→가드→필살→회피→점프)을 1사이클씩 골고루 순차 시범 재생!
 * - 수동 탐색(◀/▶ 또는 카드 클릭): 원하는 동작으로 즉시 이동, 🔁 버튼으로 순차재생 ↔ 1개반복 전환 가능
 * - HiDPI 균등 스케일링으로 어떤 화면 비율에서도 찌그러짐 0%
 */

export const DEMO_ORDER = ["jab", "kick", "hadoken", "guard", "super", "dodge", "jump"];

const DEMO_META = {
  hand: {
    jab:     { title: "약공격 — 검지 1개 펴기",       tip: "주먹에서 검지만 위로 쭉 펴세요 (Pointing_Up)", color: "#2ed573" },
    kick:    { title: "강공격 — 브이(V) 표시",        tip: "검지·중지 2개를 V자로 펴세요 (Victory)",       color: "#ffa502" },
    hadoken: { title: "특수기 — 손바닥 활짝 펴기",     tip: "다섯 손가락을 모두 펴서 보여주세요 (Open_Palm)", color: "#00d2d3" },
    guard:   { title: "가드 — 주먹 꼭 쥐기",          tip: "주먹을 쥐고 있으면 가드가 유지됩니다 (Fist)",    color: "#70a1ff" },
    super:   { title: "필살기 — 엄지 척!",            tip: "엄지만 위로 세워 보여주세요 (Thumb_Up)",       color: "#ffd32a" },
    dodge:   { title: "좌/우 회피 — 고개 기울이기",    tip: "고개를 좌 또는 우로 기울였다 돌아오세요",       color: "#a29bfe" },
    jump:    { title: "점프 — 🤟 락 사인",            tip: "엄지·검지·새끼손가락을 펴세요 (ILoveYou)",      color: "#18dcff" }
  },
  upper: {
    jab:     { title: "약공격 — 왼손(초록) 가볍게 들기!",  tip: "왼손만 어깨 위로 가볍게 올렸다 내리세요 (오른손은 아래)", color: "#2ed573" },
    kick:    { title: "강공격 — 오른손(주황) 가볍게 들기!", tip: "오른손만 어깨 위로 가볍게 올렸다 내리세요 (왼손은 아래)", color: "#ffa502" },
    hadoken: { title: "특수기 — 양손 장풍 모으기!",        tip: "양손을 가슴·턱 앞에서 박수치듯 가까이 모으세요!",          color: "#00d2d3" },
    guard:   { title: "가드 — 가슴 앞 X자 교차!",          tip: "양팔을 가슴 앞에서 X자로 교차해 방어하세요",               color: "#70a1ff" },
    super:   { title: "필살기 — 양손 머리 위 만세!",        tip: "양손을 머리 위로 활짝 벌려 만세하세요",                    color: "#ffd32a" },
    dodge:   { title: "좌/우 회피 — 상체 스웨이",          tip: "초록 기준선에서 상체를 좌/우로 기울이세요",                color: "#a29bfe" },
    jump:    { title: "점프 — 고개 아래에서 위로 들기!",     tip: "고개를 살짝 숙였다가 위로 휙 들거나 턱을 위로 치켜드세요!", color: "#18dcff" }
  },
  full: {
    jab:     { title: "약공격 — 좌/우 사이드 펀치!",         tip: "한쪽 팔을 옆으로 쭉 뻗어 펀치하세요 (원-투 교대 연타!)", color: "#2ed573" },
    kick:    { title: "강공격 — 실제 다리 킥 전용!",          tip: "한쪽 무릎이나 다리를 옆·위로 높게 차올리세요!",          color: "#ffa502" },
    hadoken: { title: "특수기 — 양팔 T자 기폭발!",            tip: "양팔을 좌우 수평으로 끝까지 쭉 펼쳐 기를 폭발시키세요!", color: "#00d2d3" },
    guard:   { title: "가드 — 스쿼트 로우 가드!",             tip: "무릎을 굽혀 스쿼트 자세로 앉거나 가슴 앞 X자 가드!",     color: "#70a1ff" },
    super:   { title: "필살기 — ★ 전신 스타 포즈!",           tip: "양팔 만세 + 양다리 넓게 벌려 전신 대자(★) 포즈!",       color: "#ffd32a" },
    dodge:   { title: "좌/우 회피 — 진짜 사이드 스텝",        tip: "초록 기준선에서 발을 옮겨 좌/우로 크게 이동하세요",      color: "#a29bfe" },
    jump:    { title: "점프 — 두 발 제자리 점프!",            tip: "두 발이 바닥에서 뜨도록 제자리에서 점프하세요!",         color: "#18dcff" }
  }
};

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export class MotionDemoPlayer {
  constructor(canvas, onActionChanged = null) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.onActionChanged = onActionChanged;
    this.preset = "hand";
    this.action = "jab";
    this.playing = true;
    this.autoCycle = true; // Auto-advances through ALL 7 motions sequentially!
    this.cycleSec = 2.5;
    this.elapsed = 0;
  }

  setTarget(preset, action, keepAuto = true) {
    this.preset = preset || "hand";
    this.action = DEMO_ORDER.includes(action) ? action : "jab";
    this.autoCycle = keepAuto;
    this.elapsed = 0;
  }

  step(delta) {
    const idx = DEMO_ORDER.indexOf(this.action);
    const nextIdx = (idx + delta + DEMO_ORDER.length) % DEMO_ORDER.length;
    this.action = DEMO_ORDER[nextIdx];
    this.elapsed = 0;
    this.onActionChanged?.(this.action);
    return this.action;
  }

  togglePlay() {
    this.playing = !this.playing;
    return this.playing;
  }

  toggleAutoCycle() {
    this.autoCycle = !this.autoCycle;
    return this.autoCycle;
  }

  getMeta() {
    return (DEMO_META[this.preset] || DEMO_META.hand)[this.action] || DEMO_META.hand.jab;
  }

  updateAndRender(dt) {
    if (!this.canvas || !this.ctx) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(rect.width * dpr);
    const ch = Math.round(rect.height * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }

    if (this.playing) {
      this.elapsed += dt;
      if (this.elapsed >= this.cycleSec) {
        this.elapsed -= this.cycleSec;
        if (this.autoCycle) {
          this.step(1); // Automatically advance to next motion (1/7 -> 2/7 -> ... -> 7/7)!
        }
      }
    }

    const w = 320, h = 240;
    const phase = Math.min(1, this.elapsed / this.cycleSec);
    let k = 0;
    let stepLabel = "1. 중립 자세";
    if (phase < 0.16) {
      k = 0;
      stepLabel = "1. 중립 대기";
    } else if (phase < 0.34) {
      k = easeInOut((phase - 0.16) / 0.18);
      stepLabel = "2. 동작 시작 →";
    } else if (phase < 0.70) {
      k = 1;
      stepLabel = "✓ 인식 구간!";
    } else if (phase < 0.88) {
      k = 1 - easeInOut((phase - 0.70) / 0.18);
      stepLabel = "3. 중립 복귀";
    } else {
      k = 0;
      stepLabel = "다음 동작 준비";
    }

    const meta = this.getMeta();
    const idx = DEMO_ORDER.indexOf(this.action) + 1;
    const ctx = this.ctx;
    ctx.save();

    const fullBg = ctx.createLinearGradient(0, 0, 0, ch);
    fullBg.addColorStop(0, "#10172c");
    fullBg.addColorStop(1, "#090d1b");
    ctx.fillStyle = fullBg;
    ctx.fillRect(0, 0, cw, ch);

    const scale = Math.min(cw / w, ch / h);
    const ox = (cw - w * scale) * 0.5;
    const oy = (ch - h * scale) * 0.5;
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    for (let x = 20; x < w; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 20; y < h; y += 28) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    if (this.preset === "hand") {
      this._drawHandDemo(ctx, w, h, k, phase, meta.color);
    } else if (this.preset === "upper") {
      this._drawBodyDemo(ctx, w, h, k, phase, meta.color, false);
    } else {
      this._drawBodyDemo(ctx, w, h, k, phase, meta.color, true);
    }

    // Top-left Auto-Tour Badge (e.g. "순차 시범 3/7")
    ctx.fillStyle = "rgba(0,0,0,0.72)";
    ctx.fillRect(8, 8, 122, 22);
    ctx.fillStyle = this.playing ? (this.autoCycle ? "#2ed573" : "#ffa502") : "#9aa4c2";
    ctx.beginPath(); ctx.arc(19, 19, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "800 11px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`${this.autoCycle ? "순차 시범" : "반복 시범"} ${idx}/${DEMO_ORDER.length}`, 28, 23);

    // Top-right step badge
    ctx.fillStyle = k > 0.85 ? "rgba(46, 213, 115, 0.92)" : "rgba(20, 28, 52, 0.85)";
    ctx.fillRect(w - 94, 8, 86, 22);
    ctx.fillStyle = k > 0.85 ? "#062111" : "#ffd32a";
    ctx.font = "800 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(stepLabel, w - 51, 23);

    // Bottom caption + timeline progress
    ctx.fillStyle = "rgba(5, 8, 18, 0.86)";
    ctx.fillRect(0, h - 38, w, 38);
    ctx.fillStyle = meta.color;
    ctx.font = "800 12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(meta.title, 10, h - 22);
    ctx.fillStyle = "#c5cde8";
    ctx.font = "600 10.5px sans-serif";
    ctx.fillText(meta.tip, 10, h - 7);

    // 7-dot progress pills along scrubber
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(0, h - 41, w, 3);
    ctx.fillStyle = meta.color;
    ctx.fillRect(0, h - 41, w * phase, 3);

    ctx.restore();
  }

  _drawHandDemo(ctx, w, h, k, phase, accent) {
    const cx = w * 0.5;
    const cy = h * 0.52;

    if (this.action === "dodge") {
      const tiltWave = Math.sin(phase * Math.PI * 2);
      const deg = tiltWave * 24;
      ctx.save();
      ctx.translate(cx, cy + 4);
      ctx.rotate((deg * Math.PI) / 180);
      ctx.fillStyle = "#f1c29b";
      ctx.strokeStyle = Math.abs(deg) > 15 ? "#2ed573" : accent;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = Math.abs(deg) > 15 ? "#2ed573" : "#ffd32a";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-18, -4); ctx.lineTo(18, -4); ctx.stroke();
      ctx.fillStyle = "#182036";
      ctx.beginPath(); ctx.arc(-11, -4, 3.5, 0, Math.PI * 2); ctx.arc(11, -4, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }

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
    if (k > 0.85) {
      ctx.strokeStyle = accent; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -16, 54, 0, Math.PI * 2); ctx.stroke();
    }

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
      ctx.lineWidth = 10; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(fs.bx, -14); ctx.lineTo(tipX, tipY); ctx.stroke();
    });

    const tExt = lerp(neutral[0], tgt[0], k);
    ctx.strokeStyle = tExt > 0.7 ? accent : "#e2ae84";
    ctx.lineWidth = 11; ctx.lineCap = "round";
    ctx.beginPath();
    if (this.action === "super") {
      ctx.moveTo(-24, -6); ctx.lineTo(-24, -12 - tExt * 38);
    } else {
      ctx.moveTo(-22, 0); ctx.lineTo(-22 - tExt * 24, -4 - tExt * 18);
    }
    ctx.stroke();

    ctx.fillStyle = "#f4c7a1"; ctx.strokeStyle = accent; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  _drawBodyDemo(ctx, w, h, k, phase, accent, isFull) {
    const baseCx = w * 0.5;
    const floorY = h - 48;

    let offsetX = 0;
    let jumpY = 0;
    let squatDrop = 0;
    let headPitchOffset = 0; // Negative = look up (chin up), Positive = look down
    if (this.action === "dodge") offsetX = Math.sin(phase * Math.PI * 2) * 58;
    else if (this.action === "guard" && isFull) squatDrop = k * 24;
    else if (this.action === "jump") {
      if (isFull) {
        jumpY = -k * 34;
      } else {
        // Upper 1.2m: Down-to-Up head lift (고개 아래로 살짝 숙였다가 위로 휙 들기!)
        if (phase < 0.24) {
          const downK = easeInOut(phase / 0.24);
          headPitchOffset = downK * 7;
        } else if (phase < 0.42) {
          const upK = easeInOut((phase - 0.24) / 0.18);
          headPitchOffset = lerp(7, -11, upK);
        } else if (phase < 0.72) {
          headPitchOffset = -11;
        } else {
          const retK = easeInOut((phase - 0.72) / 0.28);
          headPitchOffset = lerp(-11, 0, retK);
        }
      }
    }

    const cx = baseCx + offsetX;
    const scale = isFull ? 0.85 : 1.10;
    const hipY = isFull ? (floorY - 46 + jumpY + squatDrop) : (floorY + 10 + jumpY);
    const shY = hipY - 42 * scale;
    const headY = shY - 19 * scale;
    const shHalf = 19 * scale;

    ctx.save();
    ctx.strokeStyle = "rgba(46, 213, 115, 0.35)";
    ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(baseCx, 34); ctx.lineTo(baseCx, floorY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath(); ctx.moveTo(30, floorY); ctx.lineTo(w - 30, floorY); ctx.stroke();
    ctx.restore();

    const rSh = { x: cx - shHalf, y: shY };
    const lSh = { x: cx + shHalf, y: shY };

    let rEl = { x: rSh.x - 10 * scale, y: shY + 22 * scale };
    let rWr = { x: rSh.x - 8 * scale,  y: shY + 42 * scale };
    let lEl = { x: lSh.x + 10 * scale, y: shY + 22 * scale };
    let lWr = { x: lSh.x + 8 * scale,  y: shY + 42 * scale };

    const rHip = { x: cx - 10 * scale, y: hipY };
    const lHip = { x: cx + 10 * scale, y: hipY };
    let rKnee = { x: rHip.x - 4, y: hipY + 23 * scale };
    let rFoot = { x: rHip.x - 5, y: floorY + jumpY };
    let lKnee = { x: lHip.x + 4, y: hipY + 23 * scale };
    let lFoot = { x: lHip.x + 5, y: floorY + jumpY };

    if (this.action === "jab") {
      if (isFull) {
        // Full-body 2.0m: Straight Horizontal Side Punch!
        lEl = { x: lerp(lEl.x, lSh.x + 34 * scale, k), y: lerp(lEl.y, shY + 2 * scale, k) };
        lWr = { x: lerp(lWr.x, lSh.x + 68 * scale, k), y: lerp(lWr.y, shY + 2 * scale, k) };
        this._drawTargetRing(ctx, lSh.x + 68 * scale, shY + 2 * scale, accent, k);
      } else {
        // Upper 1.2m: Left Hand (screen-left) rises easily above shoulder!
        rEl = { x: lerp(rEl.x, rSh.x - 16 * scale, k), y: lerp(rEl.y, shY + 4 * scale, k) };
        rWr = { x: lerp(rWr.x, rSh.x - 14 * scale, k), y: lerp(rWr.y, headY + 2 * scale, k) };
        this._drawTargetRing(ctx, rSh.x - 14 * scale, headY + 2 * scale, accent, k);
      }
    } else if (this.action === "kick") {
      if (isFull) {
        // Full-body 2.0m: Taekwondo side/high leg kick!
        lKnee = { x: lerp(lKnee.x, lHip.x + 28 * scale, k), y: lerp(lKnee.y, hipY - 4 * scale, k) };
        lFoot = { x: lerp(lFoot.x, lHip.x + 56 * scale, k), y: lerp(lFoot.y, hipY - 12 * scale, k) };
        rEl = { x: lerp(rEl.x, rSh.x - 16 * scale, k), y: lerp(rEl.y, shY + 14 * scale, k) };
        rWr = { x: lerp(rWr.x, rSh.x - 24 * scale, k), y: lerp(rWr.y, shY + 8 * scale, k) };
        this._drawTargetRing(ctx, lHip.x + 56 * scale, hipY - 12 * scale, accent, k);
      } else {
        // Upper 1.2m: Right Hand (screen-right) rises easily above shoulder!
        lEl = { x: lerp(lEl.x, lSh.x + 16 * scale, k), y: lerp(lEl.y, shY + 4 * scale, k) };
        lWr = { x: lerp(lWr.x, lSh.x + 14 * scale, k), y: lerp(lWr.y, headY + 2 * scale, k) };
        this._drawTargetRing(ctx, lSh.x + 14 * scale, headY + 2 * scale, accent, k);
      }
    } else if (this.action === "hadoken") {
      if (isFull) {
        // Full-body 2.0m: Wide Horizontal T-Pose Energy Burst!
        lEl = { x: lerp(lEl.x, lSh.x + 34 * scale, k), y: lerp(lEl.y, shY + 2 * scale, k) };
        lWr = { x: lerp(lWr.x, lSh.x + 68 * scale, k), y: lerp(lWr.y, shY + 2 * scale, k) };
        rEl = { x: lerp(rEl.x, rSh.x - 34 * scale, k), y: lerp(rEl.y, shY + 2 * scale, k) };
        rWr = { x: lerp(rWr.x, rSh.x - 68 * scale, k), y: lerp(rWr.y, shY + 2 * scale, k) };
        this._drawTargetRing(ctx, lSh.x + 68 * scale, shY + 2 * scale, accent, k);
        this._drawTargetRing(ctx, rSh.x - 68 * scale, shY + 2 * scale, accent, k);
      } else {
        // Upper 1.2m: Both Hands Brought Together (Hadoken Clap!) right in front of chest!
        lEl = { x: lerp(lEl.x, lSh.x + 10 * scale, k), y: lerp(lEl.y, shY + 18 * scale, k) };
        lWr = { x: lerp(lWr.x, cx + 5 * scale, k),     y: lerp(lWr.y, shY + 8 * scale, k) };
        rEl = { x: lerp(rEl.x, rSh.x - 10 * scale, k), y: lerp(rEl.y, shY + 18 * scale, k) };
        rWr = { x: lerp(rWr.x, cx - 5 * scale, k),     y: lerp(rWr.y, shY + 8 * scale, k) };
        this._drawTargetRing(ctx, cx, shY + 8 * scale, accent, k);
      }
    } else if (this.action === "guard") {
      lEl = { x: lerp(lEl.x, lSh.x + 8 * scale, k),  y: lerp(lEl.y, shY + 20 * scale, k) };
      lWr = { x: lerp(lWr.x, rSh.x + 4 * scale, k),  y: lerp(lWr.y, shY + 4 * scale, k) };
      rEl = { x: lerp(rEl.x, rSh.x - 8 * scale, k),  y: lerp(rEl.y, shY + 20 * scale, k) };
      rWr = { x: lerp(rWr.x, lSh.x - 4 * scale, k),  y: lerp(rWr.y, shY + 4 * scale, k) };
      if (isFull) {
        // Squat Guard: knees bend wide as hips drop!
        rKnee = { x: rHip.x - 16 * k, y: hipY + 12 * scale };
        lKnee = { x: lHip.x + 16 * k, y: hipY + 12 * scale };
        rFoot = { x: rHip.x - 14 * k, y: floorY };
        lFoot = { x: lHip.x + 14 * k, y: floorY };
      }
      if (k > 0.6) {
        ctx.strokeStyle = "rgba(112,161,255,0.65)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, shY + 12 * scale, 26 * scale, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (this.action === "super") {
      lEl = { x: lerp(lEl.x, lSh.x + 14 * scale, k), y: lerp(lEl.y, shY - 22 * scale, k) };
      lWr = { x: lerp(lWr.x, lSh.x + 22 * scale, k), y: lerp(lWr.y, headY - 28 * scale, k) };
      rEl = { x: lerp(rEl.x, rSh.x - 14 * scale, k), y: lerp(rEl.y, shY - 22 * scale, k) };
      rWr = { x: lerp(rWr.x, rSh.x - 22 * scale, k), y: lerp(rWr.y, headY - 28 * scale, k) };
      if (isFull) {
        // ★ Star Pose: legs spread wide too!
        rKnee = { x: rHip.x - 16 * k, y: hipY + 23 * scale };
        rFoot = { x: rHip.x - 32 * k, y: floorY };
        lKnee = { x: lHip.x + 16 * k, y: hipY + 23 * scale };
        lFoot = { x: lHip.x + 32 * k, y: floorY };
      }
      this._drawTargetRing(ctx, lSh.x + 22 * scale, headY - 28 * scale, accent, k);
      this._drawTargetRing(ctx, rSh.x - 22 * scale, headY - 28 * scale, accent, k);
    } else if (this.action === "jump") {
      if (isFull) {
        lEl = { x: lSh.x + 16 * scale, y: shY + 12 * scale };
        lWr = { x: lSh.x + 22 * scale, y: shY - 4 * scale * k };
        rEl = { x: rSh.x - 16 * scale, y: shY + 12 * scale };
        rWr = { x: rSh.x - 22 * scale, y: shY - 4 * scale * k };
        lKnee.y -= 10 * k; rKnee.y -= 10 * k;
        lFoot.y -= 14 * k; rFoot.y -= 14 * k;
        ctx.strokeStyle = "#ffd32a"; ctx.lineWidth = 2.6;
        for (const ax of [cx - 48, cx + 48]) {
          ctx.beginPath();
          ctx.moveTo(ax, floorY - 10); ctx.lineTo(ax, floorY - 44);
          ctx.lineTo(ax - 6, floorY - 36);
          ctx.moveTo(ax, floorY - 44); ctx.lineTo(ax + 6, floorY - 36);
          ctx.stroke();
        }
      } else {
        // Upper 1.2m Head-Lift Jump: arms stay relaxed, focus on head/chin sweeping down -> up!
        ctx.strokeStyle = headPitchOffset < -5 ? "#18dcff" : "#ffd32a";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx + 30, headY + 12);
        ctx.lineTo(cx + 30, headY - 22);
        ctx.lineTo(cx + 24, headY - 14);
        ctx.moveTo(cx + 30, headY - 22);
        ctx.lineTo(cx + 36, headY - 14);
        ctx.stroke();
        this._drawTargetRing(ctx, cx, headY - 10, accent, headPitchOffset < -5 ? 1 : 0.25);
      }
    }

    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";

    if (isFull) {
      ctx.strokeStyle = "#cbd5f5"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(rHip.x, rHip.y); ctx.lineTo(rKnee.x, rKnee.y); ctx.lineTo(rFoot.x, rFoot.y); ctx.stroke();
      ctx.strokeStyle = (this.action === "kick" && k > 0.3) ? accent : "#cbd5f5"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(lHip.x, lHip.y); ctx.lineTo(lKnee.x, lKnee.y); ctx.lineTo(lFoot.x, lFoot.y); ctx.stroke();
    }

    ctx.fillStyle = "rgba(112, 161, 255, 0.25)";
    ctx.strokeStyle = "#f5f7ff"; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rSh.x, shY); ctx.lineTo(lSh.x, shY); ctx.lineTo(lHip.x, hipY); ctx.lineTo(rHip.x, hipY);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = (this.action === "jump" && !isFull && headPitchOffset < -5) ? "#18dcff" : "#f5f7ff";
    ctx.beginPath(); ctx.arc(cx, headY + headPitchOffset * 0.45, 12 * scale, 0, Math.PI * 2); ctx.fill();
    // Draw eyes/nose line on face during head-lift jump so the down -> up head pitch is unmistakable!
    if (this.action === "jump" && !isFull) {
      const fy = headY + headPitchOffset * 0.95;
      ctx.fillStyle = "#0b1224";
      ctx.beginPath();
      ctx.arc(cx - 4.5, fy - 1, 2.2, 0, Math.PI * 2);
      ctx.arc(cx + 4.5, fy - 1, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff6b6b";
      ctx.beginPath();
      ctx.arc(cx, fy + 2.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const activeArmCol = k > 0.35 ? accent : "#e2e8f0";
    ctx.strokeStyle = (this.action === "jab" || this.action === "hadoken" || this.action === "guard" || this.action === "super") ? activeArmCol : "#cbd5f5";
    ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(rSh.x, rSh.y); ctx.lineTo(rEl.x, rEl.y); ctx.lineTo(rWr.x, rWr.y); ctx.stroke();

    ctx.strokeStyle = (this.action === "kick" || this.action === "hadoken" || this.action === "guard" || this.action === "super") ? activeArmCol : "#cbd5f5";
    ctx.beginPath(); ctx.moveTo(lSh.x, lSh.y); ctx.lineTo(lEl.x, lEl.y); ctx.lineTo(lWr.x, lWr.y); ctx.stroke();

    ctx.fillStyle = "#2ed573";
    ctx.beginPath(); ctx.arc(rWr.x, rWr.y, 4.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffa502";
    ctx.beginPath(); ctx.arc(lWr.x, lWr.y, 4.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  _drawTargetRing(ctx, x, y, color, k) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35 + k * 0.65;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(x, y, 13 + (1 - k) * 5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}
