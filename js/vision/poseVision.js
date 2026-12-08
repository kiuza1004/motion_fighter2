/**
 * 스탠드 전신(2.0m) / 상반신(1.2m) 모션캡처 엔진 (MediaPipe PoseLandmarker) — v2.5.0
 *
 * [1.2m 좁은 화각 + 2.0m 전신 완벽 대응 — 100% 화면 내부 2D 무중복 7종 체계]
 *  1. 약공격 (jab)     : 한 팔만 어깨~귀 높이로 ㄱ자 들기/사이드 훅 (1.2m 화면 밖 잘림 제로!)
 *  2. 특수기 (hadoken) : 양팔을 귀 옆으로 W자("손들어!") 더블 기 모으기 (2.0m에서는 T자도 함께 허용)
 *  3. 강공격 (kick)    : [1.2m] 한 팔만 머리 위로 높이 쭉 들기 / [2.0m] 한쪽 다리 옆·위로 높게 차올리기
 *  4. 가드 (guard)     : 양팔 가슴 앞에서 X자 교차
 *  5. 필살기 (super)   : 양팔 머리 위로 높이 쭉 뻗어 만세 (Y자)
 *  6. 회피 (dodge)     : 영점 기준선에서 상체/전신 좌·우 크게 이동
 *  7. 점프 (jump)      : 어깨+머리가 기준선 위로 동시 상승하는 제자리 점프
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
  jab: "🥊 한 팔 ㄱ자 훅 (약공격)",
  kick: "🦵 강공격!",
  hadoken: "🌀 양팔 W자 기 모으기 (특수기)",
  guard: "🛡 X자 크로스 가드",
  super: "🔥 양팔 만세 (필살기)",
  jump: "⬆ 제자리 점프!",
  None: "🟢 대기 중 (중립 안정)"
};

const CORE_VIS = 0.65;
const LIMB_VIS = 0.56;

function isPointValid(pt, minVis = LIMB_VIS, edgeMargin = 0.005) {
  if (!pt) return false;
  const vis = pt.visibility ?? 1;
  return vis >= minVis && pt.x >= edgeMargin && pt.x <= (1 - edgeMargin) && pt.y >= edgeMargin && pt.y <= (1 - edgeMargin);
}

function jointAngleDeg(a, b, c) {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const mag1 = Math.hypot(v1x, v1y);
  const mag2 = Math.hypot(v2x, v2y);
  if (mag1 < 1e-5 || mag2 < 1e-5) return 0;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (mag1 * mag2)));
  return Math.acos(cos) * (180 / Math.PI);
}

export class PoseVisionProcessor {
  constructor() {
    this.poseLandmarker = null;
    this.initialized = false;
    this.preset = "upper"; // "upper" (1.2m) | "full" (2.0m)

    this.landmarks = null;
    this.rawLandmarks = null;
    this.personDetected = false;
    this.distanceOk = false;
    this.distanceHint = "카메라 프레임 안에 서세요";

    this.baseline = null;
    this.calibSamples = [];
    this.CALIB_FRAMES_NEEDED = 12;

    this.swayThreshold = 0.13;
    this.sideReachRatio = 0.42; // Easy in-frame lateral elbow/wrist raise threshold

    this.lastCenterOffset = 0;
    this.resetStability();
  }

  async init(visionFileset, tasksModule) {
    if (this.initialized) return true;
    const { PoseLandmarker } = tasksModule;

    const loadPose = (delegate) => PoseLandmarker.createFromOptions(visionFileset, {
      baseOptions: {
        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
        delegate
      },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.65,
      minPosePresenceConfidence: 0.65,
      minTrackingConfidence: 0.65
    });

    try {
      this.poseLandmarker = await loadPose("GPU");
    } catch {
      this.poseLandmarker = await loadPose("CPU");
    }

    this.initialized = true;
    return true;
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
    const t = Math.max(0, Math.min(1, (deg - 10) / 15));
    this.swayThreshold = 0.095 + t * 0.11;
    this.sideReachRatio = 0.34 + t * 0.22; // 0.34 .. 0.56 (stays well inside 1.2m frame!)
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
  }

  _isValidHumanSubject(lm) {
    if (!lm || lm.length < 25) return false;
    const nose = lm[0];
    const ls = lm[11];
    const rs = lm[12];
    if (!isPointValid(nose, 0.60, 0.02) || !isPointValid(ls, CORE_VIS, 0.02) || !isPointValid(rs, CORE_VIS, 0.02)) {
      return false;
    }

    const shoulderMidX = (ls.x + rs.x) * 0.5;
    const shoulderMidY = (ls.y + rs.y) * 0.5;
    const shoulderW = Math.hypot(ls.x - rs.x, ls.y - rs.y);

    if (shoulderMidX < 0.12 || shoulderMidX > 0.88) return false;
    if (shoulderW < 0.09 || shoulderW > 0.64) return false;
    if (nose.y >= shoulderMidY - 0.01) return false;
    if (Math.abs(ls.x - rs.x) < 0.065) return false;

    const lh = lm[23], rh = lm[24];
    if (isPointValid(lh, 0.58) && isPointValid(rh, 0.58)) {
      const hipMidY = (lh.y + rh.y) * 0.5;
      if (hipMidY <= shoulderMidY + 0.06) return false;
    }
    return true;
  }

  _smoothLandmarks(raw) {
    if (!this.landmarks || this.landmarks.length !== raw.length) {
      this.landmarks = raw.map(p => ({ x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 1 }));
      return this.landmarks;
    }
    const alpha = 0.56;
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
    if (!this.initialized) return null;
    let raw = null;
    try {
      const res = this.poseLandmarker.detectForVideo(video, nowMs);
      if (res?.landmarks?.[0]) raw = res.landmarks[0];
    } catch { /* skip transient frame */ }
    return this.evaluateLandmarks(raw, nowMs, onConfirmedAction);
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
      this.distanceHint = "사람 미감지 (주변 배경 차단 중)";
      return {
        mode: this.preset,
        label: "⚪ 사람 미감지 (배경 차단)",
        subLabel: this.preset === "full" ? "2.0m 거리 중앙에 서세요" : "1.2m 거리 중앙에 서세요",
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
    const ls = lm[11], rs = lm[12];
    const le = lm[13], re = lm[14];
    const lw = lm[15], rw = lm[16];
    const lh = lm[23], rh = lm[24];
    const lk = lm[25], rk = lm[26];
    const la = lm[27], ra = lm[28];

    const shoulderMidX = (ls.x + rs.x) * 0.5;
    const shoulderMidY = (ls.y + rs.y) * 0.5;
    const shoulderW = Math.max(0.09, Math.hypot(ls.x - rs.x, ls.y - rs.y));
    const shoulderSign = Math.sign(ls.x - rs.x) || 1;
    const hipsValid = isPointValid(lh, 0.56) && isPointValid(rh, 0.56);
    const hipMidY = hipsValid ? (lh.y + rh.y) * 0.5 : (shoulderMidY + shoulderW * 1.45);
    const bodyCenterX = (this.preset === "full" && hipsValid)
      ? (shoulderMidX * 0.5 + (lh.x + rh.x) * 0.25)
      : shoulderMidX;

    // 1. Auto-Calibration phase (first 12 stable frames -> ZERO triggers!)
    if (!this.baseline) {
      this.calibSamples.push({
        centerX: bodyCenterX,
        shoulderW,
        shoulderMidY,
        noseY: nose.y,
        hipMidY,
        lKneeY: isPointValid(lk, 0.52) ? lk.y : null,
        rKneeY: isPointValid(rk, 0.52) ? rk.y : null
      });

      if (this.calibSamples.length >= this.CALIB_FRAMES_NEEDED) {
        const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
        const lkVals = this.calibSamples.map(s => s.lKneeY).filter(v => v !== null);
        const rkVals = this.calibSamples.map(s => s.rKneeY).filter(v => v !== null);
        this.baseline = {
          centerX: avg(this.calibSamples.map(s => s.centerX)),
          shoulderW: avg(this.calibSamples.map(s => s.shoulderW)),
          shoulderMidY: avg(this.calibSamples.map(s => s.shoulderMidY)),
          noseY: avg(this.calibSamples.map(s => s.noseY)),
          hipMidY: avg(this.calibSamples.map(s => s.hipMidY)),
          lKneeY: lkVals.length > 0 ? avg(lkVals) : (hipMidY + shoulderW * 1.15),
          rKneeY: rkVals.length > 0 ? avg(rkVals) : (hipMidY + shoulderW * 1.15)
        };
      }

      const prog = Math.min(100, Math.round((this.calibSamples.length / this.CALIB_FRAMES_NEEDED) * 100));
      return {
        mode: this.preset,
        label: `🟡 중립 영점 자동 측정 (${prog}%)`,
        subLabel: "잠시 팔 내리고 가만히 서 계세요",
        score: 0.5,
        tiltAngle: 0,
        meterValue: 0,
        meterMax: 0.28,
        isGuarding: false,
        distanceOk: false,
        calibrated: false
      };
    }

    // 2. Distance Framing Check
    if (this.preset === "upper") {
      if (shoulderW < 0.14) {
        this.distanceOk = false;
        this.distanceHint = "조금 더 가까이 오세요 (권장 1.2m)";
      } else if (shoulderW > 0.52) {
        this.distanceOk = false;
        this.distanceHint = "어깨·팔꿈치가 보이게 조금 뒤로 (1.2m)";
      } else {
        this.distanceOk = true;
        this.distanceHint = "상반신 1.2m 양호 ✓";
      }
    } else {
      const legsValid = isPointValid(lk, 0.52) || isPointValid(rk, 0.52) || isPointValid(la, 0.48) || isPointValid(ra, 0.48);
      if (!legsValid || shoulderW > 0.36) {
        this.distanceOk = false;
        this.distanceHint = "전신이 보이게 뒤로 이동 (권장 2.0m)";
      } else {
        this.distanceOk = true;
        this.distanceHint = "전신 2.0m 양호 ✓";
      }
    }

    // 3. Per-Limb 100% In-Frame 2D Geometry Features
    const lArmOk = isPointValid(le, LIMB_VIS) && isPointValid(lw, LIMB_VIS);
    const rArmOk = isPointValid(re, LIMB_VIS) && isPointValid(rw, LIMB_VIS);
    const bothArmsOk = lArmOk && rArmOk;

    const lElbowDeg = lArmOk ? jointAngleDeg(ls, le, lw) : 0;
    const rElbowDeg = rArmOk ? jointAngleDeg(rs, re, rw) : 0;

    // Outward lateral offset of wrist & elbow from shoulder (+1 = outward to that arm's side)
    const lWristSide = lArmOk ? ((lw.x - ls.x) * shoulderSign) / shoulderW : 0;
    const rWristSide = rArmOk ? ((rs.x - rw.x) * shoulderSign) / shoulderW : 0;
    const lElbowSide = lArmOk ? ((le.x - ls.x) * shoulderSign) / shoulderW : 0;
    const rElbowSide = rArmOk ? ((rs.x - re.x) * shoulderSign) / shoulderW : 0;

    // High overhead straight arm (Super / 1.2m Kick): wrist clearly ABOVE head with straight elbow!
    const lSkyHigh = lArmOk && lw.y < nose.y - shoulderW * 0.42 && lElbowDeg >= 125;
    const rSkyHigh = rArmOk && rw.y < nose.y - shoulderW * 0.42 && rElbowDeg >= 125;

    // In-Frame Side/L-Hook Raise (stays 100% inside 1.2m camera frame!):
    // Wrist raised into ear~shoulder band AND outside shoulder (L-shape flex OR side extension!), NOT sky-high!
    const lInBand = lArmOk && lw.y >= nose.y - shoulderW * 0.36 && lw.y <= ls.y + shoulderW * 0.25;
    const rInBand = rArmOk && rw.y >= nose.y - shoulderW * 0.36 && rw.y <= rs.y + shoulderW * 0.25;
    const lSideHook = lInBand && !lSkyHigh &&
      (lWristSide >= this.sideReachRatio || lElbowSide >= this.sideReachRatio * 0.85) &&
      (le.y <= ls.y + shoulderW * 0.55);
    const rSideHook = rInBand && !rSkyHigh &&
      (rWristSide >= this.sideReachRatio || rElbowSide >= this.sideReachRatio * 0.85) &&
      (re.y <= rs.y + shoulderW * 0.55);

    // Relaxed / Down arm (resting naturally below shoulder)
    const lDown = !lArmOk || (lw.y > ls.y + shoulderW * 0.35 && lWristSide < this.sideReachRatio * 0.8);
    const rDown = !rArmOk || (rw.y > rs.y + shoulderW * 0.35 && rWristSide < this.sideReachRatio * 0.8);

    // 4. Mutually-Exclusive 2D Action Classification
    let detected = "None";

    // 4a. SUPER — 양팔 머리 위로 높이 쭉 뻗어 만세 (Y-Pose)
    const isSuperPose = bothArmsOk && lSkyHigh && rSkyHigh;
    if (!isSuperPose && (!lArmOk || lw.y > nose.y) && (!rArmOk || rw.y > nose.y)) {
      this.latches.super = true;
    }

    // 4b. GUARD — 양팔 가슴 앞 X자 교차 (X-Cross Guard)
    const wristsCrossedX = bothArmsOk && ((lw.x - rw.x) * shoulderSign < -shoulderW * 0.04);
    const wristsInChestBand = bothArmsOk &&
      lw.y >= nose.y - shoulderW * 0.08 && lw.y <= hipMidY - shoulderW * 0.04 &&
      rw.y >= nose.y - shoulderW * 0.08 && rw.y <= hipMidY - shoulderW * 0.04;
    const isGuardPose = wristsCrossedX && wristsInChestBand;

    // 4c. HADOKEN — 양팔 귀/어깨 옆으로 W자("손들어!" 더블 ㄱ자) 펼치기! (1.2m 화면 안에 100% 들어옴! 2.0m T자도 자연 포함!)
    const isHadokenPose = bothArmsOk && lSideHook && rSideHook && !wristsCrossedX;
    if (!isHadokenPose && lDown && rDown) {
      this.latches.hadoken = true;
    }

    // 4d. KICK — [전신 2.0m] 한쪽 다리 높게/옆으로 차기 | [상반신 1.2m] 한 팔만 머리 위로 높이 쭉 들기
    let isKickPose = false;
    if (this.preset === "full") {
      const lKneeUp = isPointValid(lh, 0.58) && isPointValid(lk, 0.60) &&
        (this.baseline.lKneeY - lk.y >= shoulderW * 0.44) &&
        (lk.y <= hipMidY + shoulderW * 0.30);
      const rKneeUp = isPointValid(rh, 0.58) && isPointValid(rk, 0.60) &&
        (this.baseline.rKneeY - rk.y >= shoulderW * 0.44) &&
        (rk.y <= hipMidY + shoulderW * 0.30);
      const lSideKick = isPointValid(lh, 0.58) && isPointValid(la, 0.56) &&
        Math.abs(la.x - lh.x) >= shoulderW * 0.82 && la.y < this.baseline.lKneeY + shoulderW * 0.15;
      const rSideKick = isPointValid(rh, 0.58) && isPointValid(ra, 0.56) &&
        Math.abs(ra.x - rh.x) >= shoulderW * 0.82 && ra.y < this.baseline.rKneeY + shoulderW * 0.15;

      isKickPose = lKneeUp || rKneeUp || lSideKick || rSideKick;
      if (!isKickPose) {
        const lRest = !isPointValid(lk, 0.48) || (this.baseline.lKneeY - lk.y < shoulderW * 0.22);
        const rRest = !isPointValid(rk, 0.48) || (this.baseline.rKneeY - rk.y < shoulderW * 0.22);
        if (lRest && rRest) this.latches.kick = true;
      }
    } else {
      isKickPose = (lSkyHigh && rDown) || (rSkyHigh && lDown);
      if (!isKickPose && (!lArmOk || lw.y > nose.y) && (!rArmOk || rw.y > nose.y)) {
        this.latches.kick = true;
      }
    }

    // 4e. JAB — 한 팔만 어깨~귀 옆으로 ㄱ자 들기 / 사이드 훅! (다른 팔은 반드시 내림 -> W자/T자와 0% 겹침!)
    const isJabPose = !wristsCrossedX && ((lSideHook && rDown) || (rSideHook && lDown));
    if (!isJabPose && lDown && rDown) {
      this.latches.jab = true;
    }

    // Priority Resolution (All 5 poses mutually disjoint!)
    if (isSuperPose) detected = "super";
    else if (isGuardPose) detected = "guard";
    else if (isHadokenPose) detected = "hadoken";
    else if (isKickPose) detected = "kick";
    else if (isJabPose) detected = "jab";

    if (detected === this.actionStreakName && detected !== "None") {
      this.actionStreakCount++;
    } else {
      this.actionStreakName = detected;
      this.actionStreakCount = detected === "None" ? 0 : 1;
    }

    if (detected !== "guard" && this.confirmedAction === "guard") {
      this.confirmedAction = "None";
    }

    const neededFrames =
      detected === "super" ? 3 :
      detected === "hadoken" ? 2 :
      detected === "guard" ? 2 : 2;

    if (detected !== "None" && this.actionStreakCount >= neededFrames) {
      this.confirmedAction = detected;
      if (detected === "guard") {
        onConfirmedAction?.("guard", { continuous: true });
      } else if (this.latches[detected] && (nowMs - this.lastActionTime > 360)) {
        this.latches[detected] = false;
        this.lastActionTime = nowMs;
        onConfirmedAction?.(detected, { continuous: false });
      }
    } else if (detected === "None") {
      this.confirmedAction = "None";
    }

    // 5. Lateral Dodge (Body Center X shift vs Calibrated Baseline)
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

    if (this.swayStreakCount >= 3 && this.latches.dodge && (nowMs - this.lastSwayTime > 520)) {
      this.latches.dodge = false;
      this.lastSwayTime = nowMs;
      onConfirmedAction?.(swayDir < 0 ? "dodgeLeft" : "dodgeRight", { offset: this.lastCenterOffset });
    }

    // 6. Vertical Jump (Both Shoulders + Nose rise cleanly above resting baseline)
    const shoulderRise = this.baseline.shoulderMidY - shoulderMidY;
    const noseRise = this.baseline.noseY - nose.y;
    const jumpThresh = this.preset === "full" ? shoulderW * 0.34 : shoulderW * 0.30;
    const isJumping = shoulderRise >= jumpThresh && noseRise >= jumpThresh * 0.85;

    if (shoulderRise < jumpThresh * 0.4) {
      this.latches.jump = true;
      if (Math.abs(shoulderRise) < jumpThresh * 0.25 && detected === "None") {
        this.baseline.shoulderMidY = this.baseline.shoulderMidY * 0.994 + shoulderMidY * 0.006;
        this.baseline.noseY = this.baseline.noseY * 0.994 + nose.y * 0.006;
      }
    }

    if (isJumping) this.jumpStreakCount++;
    else this.jumpStreakCount = 0;

    let finalLabel = POSE_ACTION_KR[detected] || "🟢 대기 중 (중립 안정)";
    if (this.jumpStreakCount >= 2 && this.latches.jump && (nowMs - this.lastJumpTime > 550)) {
      this.latches.jump = false;
      this.lastJumpTime = nowMs;
      finalLabel = POSE_ACTION_KR.jump;
      onConfirmedAction?.("jump", { rise: shoulderRise });
    } else if (isJumping) {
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
    const padX = this.preset === "full" ? w * 0.12 : w * 0.06;
    const padTop = this.preset === "full" ? h * 0.04 : h * 0.06;
    const padBot = this.preset === "full" ? h * 0.04 : h * 0.08;

    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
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
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(46, 213, 115, 0.45)";
      ctx.lineWidth = 1.5;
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

    if (!this.landmarks) return;
    const lm = this.landmarks;
    const conns = this.preset === "full" ? POSE_CONNECTIONS_FULL : POSE_CONNECTIONS_UPPER;

    ctx.strokeStyle = this.confirmedAction !== "None" ? "#2ed573" : "#00d2d3";
    ctx.lineWidth = 3;
    for (const [a, b] of conns) {
      const pa = lm[a], pb = lm[b];
      if (!isPointValid(pa, 0.50) || !isPointValid(pb, 0.50)) continue;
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
      if (!isPointValid(pt, 0.50)) continue;
      const highConf = isPointValid(pt, LIMB_VIS);
      ctx.fillStyle = !highConf
        ? "rgba(255,255,255,0.35)"
        : (idx === 15 || idx === 16) ? "#ffd32a"
        : (idx === 25 || idx === 26 || idx === 27 || idx === 28) ? "#ff6b81"
        : "#ffffff";
      ctx.beginPath();
      ctx.arc(mx(pt.x), my(pt.y), (idx === 15 || idx === 16) ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
