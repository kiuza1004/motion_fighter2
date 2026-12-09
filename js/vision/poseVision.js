/**
 * 스탠드 상반신(1.2m) / 전신(2.0m) 초고인식 모션캡처 엔진 (MediaPipe PoseLandmarker) — v4.2.0
 *
 * [공통 무중복 7종 체계]
 *  1. 약공격 (jab)     : 왼손(초록 점)만 어깨 위로 가볍게 들기 (반대손이 가슴/배에 있어도 OK!)
 *  2. 강공격 (kick)    : [1.2m] 오른손(주황 점) 들기 / [2.0m] 한쪽 다리 옆·위로 킥! (또는 오른손 들기)
 *  3. 특수기 (hadoken) : 양손을 가슴·턱 앞으로 모으기 (장풍 자세)
 *  4. 가드 (guard)     : 양팔을 가슴 앞에서 X자로 교차하기
 *  5. 필살기 (super)   : 양손을 머리 위로 만세! (손목이 화면 상단 밖으로 살짝 나가도 인식!)
 *  6. 회피 (dodge)     : [1.2m] 상체 좌·우 스웨이 / [2.0m] 좌·우 사이드 스텝
 *  7. 점프 (jump)      : [1.2m] 고개를 아래에서 위로 들기 / [2.0m] 제자리 점프 또는 고개 들기
 */

const POSE_CONNECTIONS_UPPER = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24]
];

const POSE_CONNECTIONS_FULL = [
  ...POSE_CONNECTIONS_UPPER,
  [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]
];

const POSE_ACTION_KR = {
  jab: "👊 왼손 들기 (약공격)",
  kick: "🦵 강공격!",
  hadoken: "🌀 양손 장풍 모으기 (특수기)",
  guard: "🛡 X자 크로스 가드",
  super: "🔥 양손 만세 (필살기)",
  jump: "⬆ 점프!",
  None: "🟢 대기 중 (중립 안정)"
};

const CORE_VIS = 0.55;
const LIMB_VIS = 0.34; // Fast wrist/elbow tracking even during brisk arm raises

function isPointValid(pt, minVis = LIMB_VIS, edgeMargin = 0.005) {
  if (!pt) return false;
  const vis = pt.visibility ?? 1;
  return vis >= minVis && pt.x >= edgeMargin && pt.x <= (1 - edgeMargin) && pt.y >= edgeMargin && pt.y <= (1 - edgeMargin);
}

// Wrists raised near/above top of camera frame often yield y in [-0.18, 0.01] with high visibility!
function isArmPointTracked(pt, minVis = LIMB_VIS) {
  if (!pt) return false;
  const vis = pt.visibility ?? 1;
  return vis >= minVis && pt.x >= -0.12 && pt.x <= 1.12 && pt.y >= -0.20 && pt.y <= 1.05;
}

export class PoseVisionProcessor {
  constructor() {
    this.poseLandmarker = null;
    this.initialized = false;
    this.preset = "upper"; // Upper-body 1.2m focus
    this._visionFileset = null;
    this._tasksModule = null;
    this._delegate = "GPU";
    this._lastTs = 0;
    this._consecutiveErrors = 0;
    this._switchingToCpu = false;

    this.landmarks = null;
    this.rawLandmarks = null;
    this.personDetected = false;
    this.distanceOk = false;
    this.distanceHint = "1.2m 거리에 상반신이 보이게 서세요";
    this.rejectReason = "";

    this.baseline = null;
    this.calibSamples = [];
    this.CALIB_FRAMES_NEEDED = 8; // ~0.45s snappy calibration

    this.swayThreshold = 0.115;
    this.headLiftRatio = 0.056; // Tuned for real PoseLandmarker nose/ear vertical pitch!

    this.lastCenterOffset = 0;
    this.lastHeadLift = 0;
    this.headLiftActive = false;
    this.resetStability();
  }

  async init(visionFileset, tasksModule) {
    if (this.initialized) return true;
    this._visionFileset = visionFileset;
    this._tasksModule = tasksModule;
    const { PoseLandmarker } = tasksModule;

    const loadPose = (delegate) => PoseLandmarker.createFromOptions(visionFileset, {
      baseOptions: {
        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
        delegate
      },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.55,
      minPosePresenceConfidence: 0.55,
      minTrackingConfidence: 0.55
    });

    try {
      this.poseLandmarker = await loadPose("GPU");
      this._delegate = "GPU";
    } catch {
      this.poseLandmarker = await loadPose("CPU");
      this._delegate = "CPU";
    }

    this._lastTs = 0;
    this._consecutiveErrors = 0;
    this.initialized = true;
    return true;
  }

  async _recoverWithCpuDelegate() {
    if (this._switchingToCpu || this._delegate === "CPU" || !this._visionFileset || !this._tasksModule) return;
    this._switchingToCpu = true;
    try {
      const { PoseLandmarker } = this._tasksModule;
      const old = this.poseLandmarker;
      this.poseLandmarker = await PoseLandmarker.createFromOptions(this._visionFileset, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
          delegate: "CPU"
        },
        runningMode: "VIDEO",
        numPoses: 1,
        minPoseDetectionConfidence: 0.55,
        minPosePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55
      });
      this._delegate = "CPU";
      this._consecutiveErrors = 0;
      try { old?.close?.(); } catch {}
      console.warn("PoseLandmarker switched to CPU delegate after GPU runtime error.");
    } catch (err) {
      console.warn("PoseLandmarker CPU fallback failed:", err);
    } finally {
      this._switchingToCpu = false;
    }
  }

  setPreset(preset) {
    this.preset = preset === "full" ? "full" : "upper";
    this.resetCalibration();
  }

  calibrateCenter() {
    this.resetCalibration();
  }

  resetCalibration() {
    this.baseline = null;
    this.calibSamples = [];
    this.resetStability();
  }

  setSensitivityFromDegrees(deg) {
    // Slider 10 (sensitive) .. 25 (strict)
    const t = Math.max(0, Math.min(1, (deg - 10) / 15));
    this.swayThreshold = 0.080 + t * 0.105; // 8.0% .. 18.5% body sway
    this.headLiftRatio = 0.042 + t * 0.042; // 4.2% .. 8.4% shoulderW head-lift pitch
  }

  resetStability() {
    this.actionStreakName = "None";
    this.actionStreakCount = 0;
    this.confirmedAction = "None";
    this.lastActionTime = 0;

    this.latches = {
      jab: true,
      kick: true,
      hadoken: true,
      super: true,
      dodge: true,
      jump: true
    };

    this.swayStreakDir = 0;
    this.swayStreakCount = 0;
    this.lastSwayTime = 0;
    this.jumpStreakCount = 0;
    this.lastJumpTime = 0;
    this.headLiftHistory = [];
    this.headLiftActive = false;
  }

  _isValidHumanSubject(lm) {
    if (!lm || lm.length < 25) {
      this.rejectReason = "상반신이 화면에 보이게 서주세요";
      return false;
    }
    const nose = lm[0];
    const ls = lm[11];
    const rs = lm[12];
    if (!isPointValid(nose, 0.52, 0.0) || !isPointValid(ls, CORE_VIS, -0.04) || !isPointValid(rs, CORE_VIS, -0.04)) {
      this.rejectReason = "얼굴과 양어깨가 카메라에 보이게 해주세요";
      return false;
    }

    const shoulderMidX = (ls.x + rs.x) * 0.5;
    const shoulderMidY = (ls.y + rs.y) * 0.5;
    const shoulderW = Math.hypot(ls.x - rs.x, ls.y - rs.y);

    if (shoulderMidX < 0.08 || shoulderMidX > 0.92) {
      this.rejectReason = "화면 중앙으로 조금 이동하세요";
      return false;
    }
    if (shoulderW < 0.08) {
      this.rejectReason = "너무 멀어요 — 조금 가까이 오세요";
      return false;
    }
    if (shoulderW > 0.88) {
      this.rejectReason = "너무 가까워요 — 한 걸음 뒤로 물러나세요";
      return false;
    }
    if (nose.y >= shoulderMidY - 0.005) {
      this.rejectReason = "정면을 바라보고 서주세요";
      return false;
    }
    if (Math.abs(ls.x - rs.x) < 0.055) {
      this.rejectReason = "어깨가 정면을 향하게 서주세요";
      return false;
    }
    this.rejectReason = "";
    return true;
  }

  _smoothLandmarks(raw) {
    if (!this.landmarks || this.landmarks.length !== raw.length) {
      this.landmarks = raw.map(p => ({ x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 1 }));
      return this.landmarks;
    }
    const alpha = 0.65; // Snappy response with light jitter filtering
    for (let i = 0; i < raw.length; i++) {
      const prev = this.landmarks[i];
      const cur = raw[i];
      prev.x = prev.x * (1 - alpha) + cur.x * alpha;
      prev.y = prev.y * (1 - alpha) + cur.y * alpha;
      prev.z = prev.z * (1 - alpha) + (cur.z ?? 0) * alpha;
      prev.visibility = cur.visibility ?? 1;
    }
    return this.landmarks;
  }

  processFrame(video, nowMs, onConfirmedAction) {
    if (!this.initialized || !this.poseLandmarker) return null;
    let raw = null;
    const ts = Math.max(this._lastTs + 1, Math.round(nowMs));
    this._lastTs = ts;
    try {
      const res = this.poseLandmarker.detectForVideo(video, ts);
      this._consecutiveErrors = 0;
      if (res?.landmarks?.[0]) raw = res.landmarks[0];
    } catch (err) {
      this._consecutiveErrors++;
      if (this._consecutiveErrors === 3) {
        console.warn("PoseLandmarker detectForVideo error, attempting CPU fallback:", err);
        this._recoverWithCpuDelegate();
      }
    }
    return this.evaluateLandmarks(raw, ts, onConfirmedAction);
  }

  evaluateLandmarks(raw, nowMs, onConfirmedAction) {
    this.rawLandmarks = raw;

    if (!this._isValidHumanSubject(raw)) {
      this.personDetected = false;
      this.distanceOk = false;
      this.landmarks = null;
      this.confirmedAction = "None";
      this.actionStreakName = "None";
      this.actionStreakCount = 0;
      this.swayStreakDir = 0;
      this.swayStreakCount = 0;
      this.jumpStreakCount = 0;
      this.headLiftActive = false;
      this.distanceHint = this.rejectReason || "사람 미감지 (배경 차단 중)";
      return {
        mode: this.preset,
        label: "⚪ 사람 미감지",
        subLabel: this.distanceHint,
        score: 0,
        tiltAngle: 0,
        meterValue: 0,
        meterMax: 0.28,
        isGuarding: false,
        distanceOk: false,
        calibrated: !!this.baseline
      };
    }

    this.personDetected = true;
    const lm = this._smoothLandmarks(raw);

    const nose = lm[0];
    const le = lm[7], re = lm[8];
    const ls = lm[11], rs = lm[12];
    const lElbow = lm[13], rElbow = lm[14];
    const lw = lm[15], rw = lm[16];
    const lh = lm[23], rh = lm[24];
    const lk = lm[25], rk = lm[26];
    const la = lm[27], ra = lm[28];

    const shoulderMidX = (ls.x + rs.x) * 0.5;
    const shoulderMidY = (ls.y + rs.y) * 0.5;
    const shoulderW = Math.max(0.08, Math.hypot(ls.x - rs.x, ls.y - rs.y));
    const shoulderSign = Math.sign(ls.x - rs.x) || 1;
    const hipsValid = isPointValid(lh, 0.45, -0.05) && isPointValid(rh, 0.45, -0.05);
    const hipMidY = hipsValid ? (lh.y + rh.y) * 0.5 : (shoulderMidY + shoulderW * 1.45);
    const bodyCenterX = (this.preset === "full" && hipsValid)
      ? (shoulderMidX * 0.5 + (lh.x + rh.x) * 0.25)
      : shoulderMidX;
    const earsValid = isPointValid(le, 0.42, -0.02) && isPointValid(re, 0.42, -0.02);
    const earMidY = earsValid ? (le.y + re.y) * 0.5 : null;
    const neckLen = shoulderMidY - nose.y;
    const earToNose = earsValid ? (earMidY - nose.y) : null;

    // 1. Fast Auto-Calibration (first 8 stable frames ~0.45s -> ZERO false triggers!)
    if (!this.baseline) {
      this.calibSamples.push({
        centerX: bodyCenterX,
        shoulderW,
        shoulderMidY,
        noseY: nose.y,
        neckLen,
        earToNose,
        lKneeY: isArmPointTracked(lk, 0.42) ? lk.y : null,
        rKneeY: isArmPointTracked(rk, 0.42) ? rk.y : null,
        lAnkleY: isArmPointTracked(la, 0.42) ? la.y : null,
        rAnkleY: isArmPointTracked(ra, 0.42) ? ra.y : null
      });

      if (this.calibSamples.length >= this.CALIB_FRAMES_NEEDED) {
        const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
        const optAvg = (key) => {
          const vals = this.calibSamples.map(s => s[key]).filter(v => v !== null);
          return vals.length >= 3 ? avg(vals) : null;
        };
        this.baseline = {
          centerX: avg(this.calibSamples.map(s => s.centerX)),
          shoulderW: avg(this.calibSamples.map(s => s.shoulderW)),
          shoulderMidY: avg(this.calibSamples.map(s => s.shoulderMidY)),
          noseY: avg(this.calibSamples.map(s => s.noseY)),
          neckLen: avg(this.calibSamples.map(s => s.neckLen)),
          earToNose: optAvg("earToNose"),
          lKneeY: optAvg("lKneeY"),
          rKneeY: optAvg("rKneeY"),
          lAnkleY: optAvg("lAnkleY"),
          rAnkleY: optAvg("rAnkleY")
        };
      }

      const prog = Math.min(100, Math.round((this.calibSamples.length / this.CALIB_FRAMES_NEEDED) * 100));
      return {
        mode: this.preset,
        label: `🟡 중립 영점 측정 중 (${prog}%)`,
        subLabel: this.preset === "full" ? "2.0m 전신이 보이게 잠시 정면을 봐주세요" : "잠시 정면을 보고 편하게 서주세요",
        score: 0.5,
        tiltAngle: 0,
        meterValue: 0,
        meterMax: 0.28,
        isGuarding: false,
        distanceOk: false,
        calibrated: false
      };
    }

    // 2. Distance Framing Hint (Informational only — NEVER blocks actions!)
    if (this.preset === "full") {
      if (shoulderW < 0.08) {
        this.distanceOk = false;
        this.distanceHint = "조금 더 가까이 오세요 (권장 2.0m)";
      } else if (shoulderW > 0.42) {
        this.distanceOk = false;
        this.distanceHint = "전신이 다 보이게 뒤로 물러나세요 (권장 2.0m)";
      } else {
        this.distanceOk = true;
        this.distanceHint = "전신 2.0m 양호 ✓";
      }
    } else if (shoulderW < 0.12) {
      this.distanceOk = false;
      this.distanceHint = "조금 더 가까이 오세요 (권장 1.2m)";
    } else if (shoulderW > 0.72) {
      this.distanceOk = false;
      this.distanceHint = "조금 뒤로 물러나면 더 잘 인식돼요";
    } else {
      this.distanceOk = true;
      this.distanceHint = "상반신 1.2m 양호 ✓";
    }

    // 3. Effortless, Top-Edge-Safe 2D Wrist/Arm Zone Classification
    const lOk = isArmPointTracked(lw, LIMB_VIS);
    const rOk = isArmPointTracked(rw, LIMB_VIS);
    const bothOk = lOk && rOk;
    const lElbowHigh = isArmPointTracked(lElbow, LIMB_VIS) && lElbow.y <= shoulderMidY + shoulderW * 0.04;
    const rElbowHigh = isArmPointTracked(rElbow, LIMB_VIS) && rElbow.y <= shoulderMidY + shoulderW * 0.04;

    // Raised above shoulder/upper-chest line (works even if wrist goes slightly above top edge!)
    const lUp = (lOk && lw.y <= shoulderMidY + shoulderW * 0.14) || (!lOk && lElbowHigh);
    const rUp = (rOk && rw.y <= shoulderMidY + shoulderW * 0.14) || (!rOk && rElbowHigh);

    // Relaxed / below trigger zone (no longer forces hand all the way down to thigh!)
    const lNotUp = !lUp && (!lOk || lw.y >= shoulderMidY + shoulderW * 0.18);
    const rNotUp = !rUp && (!rOk || rw.y >= shoulderMidY + shoulderW * 0.18);

    // Overhead (for Super Manse — works cleanly even if wrists approach/pass top frame border!)
    const lAboveHead = (lOk && lw.y < nose.y - shoulderW * 0.06) || (!lOk && lElbowHigh && lElbow.y < shoulderMidY - shoulderW * 0.08);
    const rAboveHead = (rOk && rw.y < nose.y - shoulderW * 0.06) || (!rOk && rElbowHigh && rElbow.y < shoulderMidY - shoulderW * 0.08);

    const wristDist = bothOk ? Math.hypot(lw.x - rw.x, lw.y - rw.y) : 999;

    // X-Cross Guard: wrists clearly crossed past each other horizontally in front of chest!
    const wristsCrossedX = bothOk && ((lw.x - rw.x) * shoulderSign < -shoulderW * 0.12);
    const wristsInChestBand = bothOk &&
      lw.y >= nose.y - shoulderW * 0.14 && lw.y <= hipMidY - shoulderW * 0.04 &&
      rw.y >= nose.y - shoulderW * 0.14 && rw.y <= hipMidY - shoulderW * 0.04;

    // 4. 5 Mutually-Exclusive Upper-Body Arm Poses (Zero Overlap!)
    let detected = "None";

    // 4a. SUPER — 양손 머리 위로 만세! (두 손 모두 코보다 위 + 손목 벌어짐)
    const isSuperPose = lAboveHead && rAboveHead && (!bothOk || wristDist > shoulderW * 0.42);
    if (!isSuperPose && (!lOk || lw.y > nose.y + shoulderW * 0.05) && (!rOk || rw.y > nose.y + shoulderW * 0.05)) {
      this.latches.super = true;
    }

    // 4b. GUARD — 양팔 가슴 앞 X자 교차
    const isGuardPose = wristsCrossedX && wristsInChestBand;

    // 4c. HADOKEN — 양손 가슴/턱 앞 모으기 (장풍 합장 자세 — 책상 위 휴식 y > shoulderMidY+0.48*W 배제, X교차 배제!)
    const wristsInHadokenY = bothOk &&
      lw.y >= nose.y - shoulderW * 0.12 && lw.y <= shoulderMidY + shoulderW * 0.48 &&
      rw.y >= nose.y - shoulderW * 0.12 && rw.y <= shoulderMidY + shoulderW * 0.48;
    const isHadokenPose = bothOk && !wristsCrossedX && wristDist <= shoulderW * 0.58 && wristsInHadokenY;
    if (!isHadokenPose && (wristDist > shoulderW * 0.68 || (lNotUp && rNotUp))) {
      this.latches.hadoken = true;
    }

    // 4d. JAB — 왼손(초록)만 어깨 위로 가볍게 들기! (반대손이 가슴/배에 편하게 있어도 즉시 발동!)
    const isJabPose = !wristsCrossedX && lUp && (rNotUp || (rOk && lOk && rw.y - lw.y >= shoulderW * 0.22));
    if (lNotUp) this.latches.jab = true;

    // 4e. KICK — [1.2m] 오른손 들기 | [2.0m 전신] 한쪽 다리 옆/위로 킥! (또는 오른손 들기)
    let isLegKickPose = false;
    if (this.preset === "full") {
      const checkLegKick = (hip, knee, ankle, baseKneeY, baseAnkleY) => {
        const kOk = isArmPointTracked(knee, 0.42);
        const aOk = isArmPointTracked(ankle, 0.40);
        const kRise = (kOk && baseKneeY !== null) ? (baseKneeY - knee.y) : 0;
        const aRise = (aOk && baseAnkleY !== null) ? (baseAnkleY - ankle.y) : 0;
        const sideSwing = (aOk && isArmPointTracked(hip, 0.42)) ? Math.abs(ankle.x - hip.x) : 0;
        return (kRise >= shoulderW * 0.42) ||
               (aRise >= shoulderW * 0.55) ||
               (sideSwing >= shoulderW * 0.65 && aRise >= shoulderW * 0.24);
      };
      const lLegKick = checkLegKick(lh, lk, la, this.baseline.lKneeY, this.baseline.lAnkleY);
      const rLegKick = checkLegKick(rh, rk, ra, this.baseline.rKneeY, this.baseline.rAnkleY);
      isLegKickPose = lLegKick || rLegKick;
    }
    const isRightHandKick = !wristsCrossedX && rUp && (lNotUp || (lOk && rOk && lw.y - rw.y >= shoulderW * 0.22));
    const isKickPose = isLegKickPose || isRightHandKick;
    if (!isLegKickPose && rNotUp) this.latches.kick = true;

    // Priority Resolution (in full-body 2.0m, real leg kick beats balance arm raises!)
    if (isSuperPose) detected = "super";
    else if (isGuardPose) detected = "guard";
    else if (isHadokenPose) detected = "hadoken";
    else if (isLegKickPose) detected = "kick";
    else if (isJabPose) detected = "jab";
    else if (isRightHandKick) detected = "kick";

    if (detected === this.actionStreakName && detected !== "None") {
      this.actionStreakCount++;
    } else {
      this.actionStreakName = detected;
      this.actionStreakCount = detected === "None" ? 0 : 1;
    }

    if (detected !== "guard" && this.confirmedAction === "guard") {
      this.confirmedAction = "None";
    }

    // Instant snappy trigger (1 frame for Left/Right hand raises, 2 frames for Guard/Hadoken/Super)
    const neededFrames =
      (detected === "jab" || detected === "kick") ? 1 : 2;

    if (detected !== "None" && this.actionStreakCount >= neededFrames) {
      this.confirmedAction = detected;
      if (detected === "guard") {
        onConfirmedAction?.("guard", { continuous: true });
      } else if (this.latches[detected] && (nowMs - this.lastActionTime > 240)) {
        this.latches[detected] = false;
        this.lastActionTime = nowMs;
        onConfirmedAction?.(detected, { continuous: false });
      }
    } else if (detected === "None") {
      this.confirmedAction = "None";
    }

    // 5. Lateral Dodge (1.2m: Upper-Body Sway | 2.0m: Full-Body Side-Step vs Calibrated Baseline)
    const rawOffset = -(bodyCenterX - this.baseline.centerX);
    this.lastCenterOffset = this.lastCenterOffset * 0.45 + rawOffset * 0.55;

    if (Math.abs(this.lastCenterOffset) < this.swayThreshold * 0.35 && detected === "None") {
      this.baseline.centerX = this.baseline.centerX * 0.992 + bodyCenterX * 0.008;
    }
    if (Math.abs(this.lastCenterOffset) < this.swayThreshold * 0.55) {
      this.latches.dodge = true;
    }

    const swayDir = this.lastCenterOffset <= -this.swayThreshold ? -1 :
                    this.lastCenterOffset >= this.swayThreshold ? 1 : 0;

    if (swayDir === this.swayStreakDir && swayDir !== 0) {
      this.swayStreakCount++;
    } else {
      this.swayStreakDir = swayDir;
      this.swayStreakCount = swayDir === 0 ? 0 : 1;
    }

    if (this.swayStreakCount >= 2 && this.latches.dodge && (nowMs - this.lastSwayTime > 400)) {
      this.latches.dodge = false;
      this.lastSwayTime = nowMs;
      onConfirmedAction?.(swayDir < 0 ? "dodgeLeft" : "dodgeRight", { offset: this.lastCenterOffset });
    }

    // 6. Head-Lift Jump: 고개를 아래에서 위로 들기 (턱 치켜들기 — Down->Up Sweep OR Direct Chin-Up!)
    const neckLift = neckLen - this.baseline.neckLen;
    if (earsValid && this.baseline.earToNose === null) {
      this.baseline.earToNose = earToNose;
    }
    const pitchLift = (earsValid && this.baseline.earToNose !== null)
      ? (earToNose - this.baseline.earToNose)
      : null;
    const headLift = pitchLift !== null
      ? (pitchLift * 0.58 + neckLift * 0.42)
      : neckLift;
    this.lastHeadLift = headLift;

    // Track recent 800ms head-lift window to reward natural "아래에서 위로 휙 들기 (Down -> Up)" motion!
    this.headLiftHistory.push({ t: nowMs, v: headLift });
    const winCutoff = nowMs - 800;
    while (this.headLiftHistory.length > 0 && this.headLiftHistory[0].t < winCutoff) {
      this.headLiftHistory.shift();
    }
    let recentMinLift = headLift;
    for (let i = 0; i < this.headLiftHistory.length; i++) {
      if (this.headLiftHistory[i].v < recentMinLift) recentMinLift = this.headLiftHistory[i].v;
    }

    const liftThresh = shoulderW * this.headLiftRatio;
    // Pattern A: Direct chin-up lift above neutral
    const isDirectChinUp = headLift >= liftThresh;
    // Pattern B: Down-to-Up sweep (dipped slightly down, then lifted clearly ABOVE neutral!)
    const isDownToUpSweep =
      recentMinLift <= -liftThresh * 0.42 &&
      headLift >= liftThresh * 0.46 &&
      (headLift - recentMinLift) >= liftThresh * 1.08;

    // Full-body 2.0m ALSO accepts real vertical hop (both shoulders + nose rise together!)
    const bodyJumpRise = this.baseline.shoulderMidY - shoulderMidY;
    const noseJumpRise = this.baseline.noseY - nose.y;
    const isFullBodyHop = this.preset === "full" &&
      bodyJumpRise >= shoulderW * 0.22 &&
      noseJumpRise >= shoulderW * 0.20;

    const isHeadJumping = isDirectChinUp || isDownToUpSweep || isFullBodyHop;
    this.headLiftActive = isHeadJumping;

    if (headLift < liftThresh * 0.35 && (!isFullBodyHop && bodyJumpRise < shoulderW * 0.10)) {
      this.latches.jump = true;
      // Gently track tiny posture drift ONLY when head & body are calmly near neutral
      if (Math.abs(headLift) < liftThresh * 0.25 && Math.abs(bodyJumpRise) < shoulderW * 0.08 && detected === "None") {
        this.baseline.shoulderMidY = this.baseline.shoulderMidY * 0.996 + shoulderMidY * 0.004;
        this.baseline.noseY = this.baseline.noseY * 0.996 + nose.y * 0.004;
        this.baseline.neckLen = this.baseline.neckLen * 0.996 + neckLen * 0.004;
        if (earsValid && this.baseline.earToNose !== null) {
          this.baseline.earToNose = this.baseline.earToNose * 0.996 + earToNose * 0.004;
        }
      }
    }

    if (isHeadJumping) this.jumpStreakCount++;
    else this.jumpStreakCount = 0;

    let finalLabel = POSE_ACTION_KR[detected] || "🟢 대기 중 (중립 안정)";
    // Snappy 1-frame trigger on confirmed chin-up / down-to-up sweep!
    if (this.jumpStreakCount >= 1 && this.latches.jump && (nowMs - this.lastJumpTime > 400)) {
      this.latches.jump = false;
      this.lastJumpTime = nowMs;
      this.headLiftHistory.length = 0;
      finalLabel = POSE_ACTION_KR.jump;
      onConfirmedAction?.("jump", { lift: headLift });
    } else if (isHeadJumping) {
      finalLabel = POSE_ACTION_KR.jump;
    }

    const offsetPct = Math.round(this.lastCenterOffset * 100);
    return {
      mode: this.preset,
      label: finalLabel,
      subLabel: `${this.distanceHint} | 중심 ${offsetPct > 0 ? "+" : ""}${offsetPct}%`,
      score: this.distanceOk ? 1 : 0.6,
      tiltAngle: this.lastCenterOffset * 140,
      meterValue: this.lastCenterOffset,
      meterMax: 0.28,
      isGuarding: this.confirmedAction === "guard",
      distanceOk: this.distanceOk,
      calibrated: true
    };
  }

  drawOverlay(ctx, w, h) {
    const mx = (nx) => (1 - nx) * w;
    const my = (ny) => ny * h;

    ctx.save();
    const padX = w * 0.05;
    const padTop = h * 0.05;
    const padBot = h * 0.06;

    ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
    ctx.fillRect(0, 0, padX, h);
    ctx.fillRect(w - padX, 0, padX, h);

    ctx.strokeStyle = !this.personDetected
      ? "rgba(255, 71, 87, 0.75)"
      : !this.baseline
        ? "rgba(255, 211, 42, 0.85)"
        : this.distanceOk
          ? "rgba(46, 213, 115, 0.8)"
          : "rgba(255, 165, 2, 0.8)";
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, padTop, w - padX * 2, h - padTop - padBot);

    if (this.baseline) {
      const baseScreenX = mx(this.baseline.centerX);
      const threshPx = this.swayThreshold * w;
      const shoulderLineY = my(this.baseline.shoulderMidY + this.baseline.shoulderW * 0.14);

      // Shoulder trigger height guide line (raise Left or Right hand above this line!)
      ctx.strokeStyle = "rgba(0, 210, 211, 0.42)";
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, shoulderLineY);
      ctx.lineTo(w - padX, shoulderLineY);
      ctx.stroke();

      // Neutral center & dodge lines
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(46, 213, 115, 0.45)";
      ctx.beginPath();
      ctx.moveTo(baseScreenX, padTop);
      ctx.lineTo(baseScreenX, h - padBot);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 211, 42, 0.35)";
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(baseScreenX - threshPx, padTop);
      ctx.lineTo(baseScreenX - threshPx, h - padBot);
      ctx.moveTo(baseScreenX + threshPx, padTop);
      ctx.lineTo(baseScreenX + threshPx, h - padBot);
      ctx.stroke();
    }
    ctx.restore();

    const lm = this.landmarks || this.rawLandmarks;
    if (!lm) return;
    const isRejectedPreview = !this.landmarks;
    const conns = this.preset === "full" ? POSE_CONNECTIONS_FULL : POSE_CONNECTIONS_UPPER;

    ctx.strokeStyle = isRejectedPreview
      ? "rgba(255, 165, 2, 0.55)"
      : (this.confirmedAction !== "None" ? "#2ed573" : "#00d2d3");
    ctx.lineWidth = isRejectedPreview ? 2 : 3;
    for (const [a, b] of conns) {
      const pa = lm[a], pb = lm[b];
      if (!isArmPointTracked(pa, 0.28) || !isArmPointTracked(pb, 0.28)) continue;
      ctx.beginPath();
      ctx.moveTo(mx(pa.x), my(pa.y));
      ctx.lineTo(mx(pb.x), my(pb.y));
      ctx.stroke();
    }

    const joints = this.preset === "full"
      ? [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
      : [0, 11, 12, 13, 14, 15, 16, 23, 24];

    for (const idx of joints) {
      const pt = lm[idx];
      if (!isArmPointTracked(pt, 0.34)) continue;
      ctx.fillStyle = idx === 15 ? "#2ed573"
        : idx === 16 ? "#ffa502"
        : (idx === 25 || idx === 26 || idx === 27 || idx === 28) ? "#ff6b81"
        : (idx === 0 && this.headLiftActive) ? "#18dcff"
        : "#ffffff";
      ctx.beginPath();
      ctx.arc(mx(pt.x), my(pt.y), (idx === 15 || idx === 16 || idx === 27 || idx === 28) ? 5.5 : (idx === 0 && this.headLiftActive ? 5.5 : 3.5), 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.headLiftActive && isArmPointTracked(lm[0], 0.34)) {
      const nx = mx(lm[0].x);
      const ny = my(lm[0].y);
      ctx.strokeStyle = "#18dcff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(nx, ny - 8); ctx.lineTo(nx, ny - 24);
      ctx.lineTo(nx - 6, ny - 18);
      ctx.moveTo(nx, ny - 24); ctx.lineTo(nx + 6, ny - 18);
      ctx.stroke();
    }
  }
}
