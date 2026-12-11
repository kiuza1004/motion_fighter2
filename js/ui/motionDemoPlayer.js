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
  },
  phone: {
    jab:     { title: "약공격 — 가벼운 손목 스냅 (톡!)",      tip: "폰을 쥔 채 앞·옆으로 짧고 가볍게 톡! 스냅하세요",        color: "#2ed573" },
    kick:    { title: "강공격 — 파워 스윙 (휘익!)",          tip: "손목과 팔을 크게 휘둘러 강타하세요 (반동 자동 차단)",    color: "#ffa502" },
    hadoken: { title: "특수기 — 상단 🌀 버튼 탭 / 누른 채 스냅", tip: "화면 왼쪽 상단 🌀 버튼을 탭하거나 누른 채 스냅하세요", color: "#00d2d3" },
    guard:   { title: "가드 — 하단 🛡 대형 패드 꾹 누르기",   tip: "TV를 보며 엄지로 하단을 꾹 누르세요 (움직임 잠금!)",     color: "#70a1ff" },
    super:   { title: "필살기 — 게이지 100% 🔥 버튼 탭!",     tip: "SUPER 100% 황금 발광 시 오른쪽 상단 🔥 버튼을 탭!",      color: "#ffd32a" },
    dodge:   { title: "좌/우 회피 — 폰 좌·우 기울기 (±24°)",  tip: "스마트폰을 왼쪽·오른쪽으로 기울였다가 중앙 복귀!",       color: "#a29bfe" },
    jump:    { title: "점프 — 스마트폰 위로 휙 들기!",        tip: "폰을 쥔 손을 수직 위쪽으로 가볍게 휙 들어올리세요!",     color: "#18dcff" }
  },
  phoneReal: {
    jab:     { title: "약공격 — 앞으로 직선 잽!",             tip: "폰을 주먹처럼 쥐고 정면으로 똑바로 톡! 찌르세요",        color: "#2ed573" },
    kick:    { title: "강공격 — 옆으로 파워 훅 스윙!",        tip: "손목·팔을 옆으로 크게 휘둘러 훅 강타! (반동 차단)",      color: "#ffa502" },
    hadoken: { title: "특수기 — 폰 수평 장풍 밀기!",          tip: "폰을 수평(손바닥 폼)으로 눕혀 앞으로 쭉 밀어내세요!",    color: "#00d2d3" },
    guard:   { title: "가드 — 얼굴 앞 수직 복싱 가드!",       tip: "버튼 없이 폰을 얼굴 앞에 수직 세우면 자동 가드 유지!",   color: "#70a1ff" },
    super:   { title: "초필살 — 하늘로 번쩍 어퍼 만세!",      tip: "SUPER 100% 시 주먹 쥔 폰을 하늘로 번쩍 치켜올리세요!",   color: "#ffd32a" },
    dodge:   { title: "좌/우 회피 — 상체·주먹 위빙 스웨이",   tip: "주먹 쥔 폰을 좌·우로 휙 기울였다 중앙 복귀!",            color: "#a29bfe" },
    jump:    { title: "점프 — 수직 위로 휙 들기 / 홉!",       tip: "폰을 수직 위로 가볍게 휙 들거나 제자리 살짝 점프!",      color: "#18dcff" }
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
    } else if (this.preset === "phone") {
      this._drawPhoneDemo(ctx, w, h, k, phase, meta.color);
    } else if (this.preset === "phoneReal") {
      this._drawPhoneRealDemo(ctx, w, h, k, phase, meta.color);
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

  /* ==================== 4. SMARTPHONE IMU CONTROLLER DEMO (60fps) ==================== */
  _drawPhoneDemo(ctx, w, h, k, phase, accent) {
    ctx.save();
    const cx = w * 0.5;
    const cy = h * 0.46;

    // Motion kinematics per phone action
    let px = cx, py = cy, rot = 0, scale = 1;
    let highlightZone = null; // "hadoken" | "super" | "guard"
    let callout = "";

    if (this.action === "jab") {
      // Crisp short wrist snap to right + slight forward zoom
      px = cx + lerp(-12, 34, k);
      py = cy + lerp(4, -6, k);
      rot = lerp(-0.10, 0.24, k);
      scale = 1 + k * 0.14;
      callout = k > 0.55 ? "톡! 가벼운 스냅" : "손목 준비";
    } else if (this.action === "kick") {
      // Wide strong power swing across arc
      px = cx + lerp(-52, 58, k);
      py = cy + Math.sin(k * Math.PI) * -22;
      rot = lerp(-0.55, 0.68, k);
      scale = 1 + Math.sin(k * Math.PI) * 0.18;
      callout = k > 0.55 ? "휘익! 파워 스윙!" : "크게 휘두르기";
    } else if (this.action === "hadoken") {
      px = cx + lerp(0, 14, k);
      rot = lerp(0, 0.10, k);
      highlightZone = k > 0.25 ? "hadoken" : null;
      callout = k > 0.45 ? "🌀 특수기 발사!" : "상단 좌측 탭";
    } else if (this.action === "guard") {
      py = cy + lerp(0, 5, k);
      highlightZone = k > 0.25 ? "guard" : null;
      callout = k > 0.45 ? "🛡 가드 홀드 (센서 잠금)" : "하단 패드 꾹!";
    } else if (this.action === "super") {
      scale = 1 + k * 0.08;
      highlightZone = k > 0.25 ? "super" : null;
      callout = k > 0.45 ? "🔥 SUPER 100% 발동!" : "황금 버튼 탭!";
    } else if (this.action === "dodge") {
      // Tilt left -> center -> tilt right cleanly within cycle
      const swing = Math.sin(phase * Math.PI * 2);
      rot = swing * 0.56;
      px = cx + swing * 24;
      callout = swing < -0.35 ? "⬅ 왼쪽 기울기 (좌 회피)" : swing > 0.35 ? "➡ 오른쪽 기울기 (우 회피)" : "중앙 영점";
    } else if (this.action === "jump") {
      // Crisp straight upward lift
      py = cy + lerp(16, -34, k);
      scale = 1 + k * 0.08;
      callout = k > 0.55 ? "⬆ 위로 휙! 점프" : "수직 위로 들기";
    }

    // Background trajectory / effect visuals behind phone
    if (this.action === "jab" && k > 0.2) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy + 4);
      ctx.lineTo(px - 22, py - 2);
      ctx.stroke();
      this._drawArrowHead(ctx, px + 36, py - 4, 0, accent, 10);
      ctx.globalAlpha = 1;
    } else if (this.action === "kick" && k > 0.15) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(cx, cy + 36, 74, Math.PI * 1.18, lerp(Math.PI * 1.22, Math.PI * 1.84, k));
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (this.action === "jump" && k > 0.2) {
      ctx.strokeStyle = "#ffd32a";
      ctx.lineWidth = 3;
      for (const ox of [-48, 48]) {
        ctx.beginPath();
        ctx.moveTo(cx + ox, cy + 28);
        ctx.lineTo(cx + ox, cy - 26 * k);
        ctx.stroke();
        this._drawArrowHead(ctx, cx + ox, cy - 28 * k, -Math.PI / 2, "#ffd32a", 8);
      }
    } else if (this.action === "dodge") {
      // Center reference dashed vertical line + left/right arrows
      ctx.strokeStyle = "rgba(46, 213, 115, 0.55)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(cx, cy - 58); ctx.lineTo(cx, cy + 54); ctx.stroke();
      ctx.setLineDash([]);
      this._drawArrowHead(ctx, cx - 64, cy - 8, Math.PI, "#ffd32a", 9);
      this._drawArrowHead(ctx, cx + 64, cy - 8, 0, "#ffd32a", 9);
    } else if (this.action === "guard" && k > 0.35) {
      // Energy shield around phone
      ctx.strokeStyle = "#70a1ff";
      ctx.fillStyle = "rgba(30, 144, 255, 0.16)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, 56 + k * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (this.action === "super" && k > 0.35) {
      // Golden burst rays
      ctx.strokeStyle = "#ffd32a";
      ctx.lineWidth = 2.8;
      ctx.globalAlpha = 0.8;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + phase * 1.4;
        ctx.beginPath();
        ctx.moveTo(px + Math.cos(a) * 44, py + Math.sin(a) * 44);
        ctx.lineTo(px + Math.cos(a) * (62 + k * 14), py + Math.sin(a) * (62 + k * 14));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (this.action === "hadoken" && k > 0.35) {
      // Cyan energy rings launching out
      ctx.strokeStyle = "#00f5ff";
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = 1 - (k - 0.35);
      ctx.beginPath();
      ctx.arc(px + 28 + k * 34, py - 14, 10 + k * 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Draw stylized smartphone held in hand
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // Subtle hand grip behind phone
    ctx.fillStyle = "#e6b48a";
    ctx.strokeStyle = "#b07d56";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-29, 8, 58, 36, 12) : ctx.rect(-29, 8, 58, 36);
    ctx.fill();
    ctx.stroke();

    // Phone chassis
    const pw = 52, ph = 92;
    ctx.fillStyle = "#12182c";
    ctx.strokeStyle = k > 0.4 ? accent : "#70a1ff";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 10) : ctx.rect(-pw / 2, -ph / 2, pw, ph);
    ctx.fill();
    ctx.stroke();

    // Screen zones matching the REAL #pad-screen layout!
    // Top-left: Special (🌀)
    ctx.fillStyle = highlightZone === "hadoken" ? "#00f5ff" : "rgba(0, 210, 211, 0.32)";
    ctx.fillRect(-21, -34, 19, 22);
    // Top-right: Super (🔥)
    ctx.fillStyle = highlightZone === "super" ? "#ffd32a" : "rgba(255, 211, 42, 0.25)";
    ctx.fillRect(2, -34, 19, 22);
    // Middle mini buttons strip
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fillRect(-21, -8, 42, 12);
    // Bottom mega guard pad (🛡)
    ctx.fillStyle = highlightZone === "guard" ? "#1e90ff" : "rgba(44, 62, 140, 0.72)";
    ctx.fillRect(-21, 8, 42, 28);

    // Zone symbols
    ctx.font = "800 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("🌀", -11.5, -19);
    ctx.fillText("🔥", 11.5, -19);
    ctx.fillStyle = highlightZone === "guard" ? "#ffffff" : "#9ec5ff";
    ctx.font = "800 8.5px sans-serif";
    ctx.fillText("🛡 가드", 0, 25);

    // Animated thumb tap/hold indicator on active button zone
    if (highlightZone) {
      const tx = highlightZone === "hadoken" ? -11.5 : highlightZone === "super" ? 11.5 : 0;
      const ty = highlightZone === "guard" ? 22 : -23;
      ctx.fillStyle = "rgba(255, 216, 177, 0.92)";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ty, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this._drawTargetRing(ctx, tx, ty, accent, k);
    }

    ctx.restore();

    // Live floating action callout above phone
    if (callout) {
      ctx.fillStyle = "rgba(9, 14, 28, 0.82)";
      ctx.fillRect(cx - 86, 34, 172, 20);
      ctx.fillStyle = accent;
      ctx.font = "800 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(callout, cx, 48);
    }

    ctx.restore();
  }

  /* ==================== 5. REAL FIGHTING MOTION MIMICRY DEMO (1 PHONE IN FIST) ==================== */
  _drawPhoneRealDemo(ctx, w, h, k, phase, accent) {
    ctx.save();
    const baseCx = w * 0.38;
    const baseCy = h * 0.56;
    let bodyX = baseCx;
    let bodyY = baseCy;
    let fistX = baseCx + 42;
    let fistY = baseCy - 18;
    let phoneRot = 0.35; // relaxed 45-degree fist grip
    let phoneFlat = false;
    let callout = "";

    if (this.action === "jab") {
      // Boxing straight jab directly forward!
      fistX = baseCx + lerp(36, 118, k);
      fistY = baseCy - lerp(18, 26, k);
      phoneRot = lerp(0.32, 0.12, k);
      callout = k > 0.5 ? "👊 앞으로 직선 잽!" : "주먹 쥐고 정면 펀치";
    } else if (this.action === "kick") {
      // Wide rotational hook arc across chest!
      const ang = lerp(-1.1, 1.05, k);
      fistX = baseCx + 48 + Math.sin(ang) * 70;
      fistY = baseCy - 24 - Math.cos(ang) * 28;
      phoneRot = ang * 0.78;
      callout = k > 0.5 ? "🥊 옆으로 크게 파워 훅!" : "팔·손목 회전 스윙";
    } else if (this.action === "hadoken") {
      // Phone laid flat/horizontal like palm-push Hadoken!
      phoneFlat = true;
      fistX = baseCx + lerp(30, 108, k);
      fistY = baseCy - 16;
      phoneRot = 1.52; // horizontal flat palm!
      callout = k > 0.5 ? "🌀 수평으로 장풍 밀기!" : "폰을 평평하게 눕혀 밀기";
    } else if (this.action === "guard") {
      // Raise phone upright vertically right in front of face -> Auto-Guard ON!
      fistX = baseCx + lerp(44, 34, k);
      fistY = baseCy - lerp(8, 42, k);
      phoneRot = lerp(0.55, 0.0, k); // vertical upright!
      callout = k > 0.45 ? "🛡 수직 세우기 → 자동 가드 ON!" : "주먹을 얼굴 앞으로 세우기";
    } else if (this.action === "super") {
      // Sky uppercut thrust straight up!
      fistX = baseCx + lerp(42, 52, k);
      fistY = baseCy - lerp(10, 74, k);
      phoneRot = lerp(0.28, -0.08, k);
      callout = k > 0.45 ? "🔥 하늘로 어퍼 만세! (초필살)" : "게이지 100% 시 위로 번쩍!";
    } else if (this.action === "dodge") {
      // Weaving sway left & right!
      const sw = Math.sin(phase * Math.PI * 2);
      bodyX = w * 0.5 + sw * 34;
      fistX = bodyX + sw * 22;
      fistY = baseCy - 22;
      phoneRot = sw * 0.55;
      callout = sw < -0.35 ? "⬅ 좌 위빙 회피!" : sw > 0.35 ? "➡ 우 위빙 회피!" : "중앙 영점";
    } else if (this.action === "jump") {
      // Whole body & fist crisp vertical hop!
      bodyY = baseCy - lerp(0, 28, k);
      fistX = baseCx + 42;
      fistY = bodyY - lerp(14, 52, k);
      phoneRot = 0.12;
      callout = k > 0.5 ? "⬆ 수직 위로 휙! 점프" : "위로 들기 / 살짝 점프";
    }

    // Stylized silhouette fighter torso & head (left/center) so posture is 100% obvious!
    const shX = bodyX;
    const shY = bodyY - 22;
    const headY = bodyY - 46;

    // Dodge center guide line
    if (this.action === "dodge") {
      ctx.strokeStyle = "rgba(46, 213, 115, 0.5)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(w * 0.5, 42); ctx.lineTo(w * 0.5, h - 46); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Torso
    ctx.fillStyle = "rgba(112, 161, 255, 0.22)";
    ctx.strokeStyle = "#cbd5f5";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(bodyX - 18, shY, 36, 52, 10) : ctx.rect(bodyX - 18, shY, 36, 52);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = "#f5f7ff";
    ctx.beginPath();
    ctx.arc(bodyX, headY, 13, 0, Math.PI * 2);
    ctx.fill();
    // Visor / eyes facing right toward TV opponent
    ctx.fillStyle = "#0b1224";
    ctx.fillRect(bodyX + 3, headY - 3, 8, 4);

    // Arm connecting shoulder -> elbow -> fist holding phone
    const elX = (shX + fistX) * 0.5 - 6;
    const elY = Math.max(shY + 14, (shY + fistY) * 0.5 + 14);
    ctx.strokeStyle = k > 0.35 ? accent : "#e2e8f0";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(shX + 4, shY + 8);
    ctx.lineTo(elX, elY);
    ctx.lineTo(fistX, fistY);
    ctx.stroke();

    // Motion FX per real fighting action
    if (this.action === "jab" && k > 0.35) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(shX + 36, fistY); ctx.lineTo(fistX + 26, fistY); ctx.stroke();
      this._drawArrowHead(ctx, fistX + 30, fistY, 0, accent, 10);
    } else if (this.action === "kick" && k > 0.2) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 5.5;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(baseCx + 48, baseCy - 18, 66, Math.PI * 1.12, lerp(Math.PI * 1.18, Math.PI * 1.92, k));
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (this.action === "hadoken" && k > 0.3) {
      ctx.fillStyle = "rgba(0, 245, 255, 0.35)";
      ctx.strokeStyle = "#00f5ff";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(fistX + 32 + k * 24, fistY, 12 + k * 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (this.action === "guard" && k > 0.45) {
      ctx.strokeStyle = "#70a1ff";
      ctx.fillStyle = "rgba(30, 144, 255, 0.22)";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(fistX + 18, fistY + 6, 40, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.fillRect(fistX + 14, fistY - 34, 8, 72);
    } else if (this.action === "super" && k > 0.35) {
      ctx.strokeStyle = "#ffd32a";
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + phase * 1.6;
        ctx.beginPath();
        ctx.moveTo(fistX + Math.cos(a) * 18, fistY + Math.sin(a) * 18);
        ctx.lineTo(fistX + Math.cos(a) * (34 + k * 14), fistY + Math.sin(a) * (34 + k * 14));
        ctx.stroke();
      }
    } else if (this.action === "jump" && k > 0.2) {
      ctx.strokeStyle = "#18dcff";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(fistX + 30, baseCy + 10); ctx.lineTo(fistX + 30, fistY - 12); ctx.stroke();
      this._drawArrowHead(ctx, fistX + 30, fistY - 14, -Math.PI / 2, "#ffd32a", 9);
    }

    // Smartphone gripped tightly in fist!
    ctx.save();
    ctx.translate(fistX, fistY);
    ctx.rotate(phoneRot);
    const pw = 18, ph = 42;
    ctx.fillStyle = "#10172c";
    ctx.strokeStyle = k > 0.35 ? accent : "#70a1ff";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 5) : ctx.rect(-pw / 2, -ph / 2, pw, ph);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = phoneFlat ? "rgba(0, 245, 255, 0.55)" : (k > 0.4 ? accent : "rgba(112, 161, 255, 0.45)");
    ctx.fillRect(-pw / 2 + 3, -ph / 2 + 5, pw - 6, ph - 10);
    // Fist knuckles gripping center of phone
    ctx.fillStyle = "#ffd8b1";
    ctx.strokeStyle = "#b98462";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (callout) {
      ctx.fillStyle = "rgba(9, 14, 28, 0.85)";
      ctx.fillRect(w * 0.5 - 98, 34, 196, 20);
      ctx.fillStyle = accent;
      ctx.font = "800 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(callout, w * 0.5, 48);
    }

    ctx.restore();
  }

  _drawArrowHead(ctx, x, y, angleRad, color, size = 8) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.7, -size * 0.65);
    ctx.lineTo(-size * 0.7, size * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
