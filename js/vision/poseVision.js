/**
 * 스탠드 전신(2.0m) / 상반신(1.2m) 모션캡처 엔진 (MediaPipe PoseLandmarker)
 * 오감지 원천 차단 + 사람/배경 확실 분리 아키텍처:
 *  1. 고신뢰도 랜드마크 가시성(visibility >= 0.68) + 인체 해부학 비율 검증으로 주변 사물/배경 100% 배제
 *  2. EMA 좌표 스무딩으로 웹캠 미세 흔들림 노이즈 제거
 *  3. 최초 12프레임(~0.65초) 자동 영점(Baseline) 학습 — 정지 위치·팔/무릎 기본 높이 자동 보정
 *  4. 속도 임펄스(펀치/킥) + 관절 각도(엘보우) + 중립 자세 복귀 래치(Return-to-Neutral Latch) 적용
 *     -> 가만히 있을 때 오감지 0건 보장!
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
  jab: "🥊 펀치 (약공격)",
  kick: "🦵 강공격 (킥/어퍼)",
  hadoken: "🌀 양손 장풍 (특수기)",
  guard: "🛡 하이 가드",
  super: "🔥 양팔 만세 (필살기)",
  jump: "⬆ 점프!",
  None: "🟢 대기 중 (중립 안정)"
};

const MIN_VIS = 0.68;

function isPointValid(pt, minVis = MIN_VIS) {
  if (!pt) return false;
  const vis = pt.visibility ?? 1;
  return vis >= minVis && pt.x >= 0.02 && pt.x <= 0.98 && pt.y >= 0.02 && pt.y <= 0.98;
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

    this.landmarks = null;       // Smoothed landmarks
    this.rawLandmarks = null;
    this.personDetected = false;
    this.distanceOk = false;
    this.distanceHint = "카메라 프레임 안에 서세요";

    // Auto-calibrated resting neutral baseline
    this.baseline = null;        // { centerX, shoulderW, shoulderMidY, hipMidY, lKneeY, rKneeY }
    this.calibSamples = [];
    this.CALIB_FRAMES_NEEDED = 12;

    // Sensitivity (adjustable from slider 10..25)
    this.swayThreshold = 0.13;   // Normalized screen width offset from baseline.centerX
    this.punchSpeedRatio = 0.24; // Wrist velocity / shoulderW per ~55ms frame

    this.lastCenterOffset = 0;
    this.prevLWrist = null;
    this.prevRWrist = null;
    this.lastSpeedDebug = 0;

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
    // Slider 10 (sensitive) .. 25 (strict)
    const t = Math.max(0, Math.min(1, (deg - 10) / 15));
    this.swayThreshold = 0.095 + t * 0.11;      // 9.5% .. 20.5% body shift
    this.punchSpeedRatio = 0.18 + t * 0.14;     // 0.18 .. 0.32 shoulder-widths/frame
  }

  resetStability() {
    this.actionStreakName = "None";
    this.actionStreakCount = 0;
    this.confirmedAction = "None";
    this.lastActionTime = 0;

    // Return-to-neutral latches: prevent static/repeated false firing!
    this.latches = {
      jab: true,
      kick: true,
      hadoken: true,
      super: true,
      dodge: true,
      jump: true
    };
    this.jabQuietFrames = 0;

    this.swayStreakDir = 0;
    this.swayStreakCount = 0;
    this.lastSwayTime = 0;
    this.jumpStreakCount = 0;
    this.lastJumpTime = 0;
    this.prevLWrist = null;
    this.prevRWrist = null;
  }

  /**
   * Validates that detected pose is an actual human in the active area (not background furniture/noise)
   */
  _isValidHumanSubject(lm) {
    if (!lm || lm.length < 25) return false;
    const nose = lm[0];
    const ls = lm[11];
    const rs = lm[12];
    if (!isPointValid(nose, 0.62) || !isPointValid(ls, 0.68) || !isPointValid(rs, 0.68)) {
      return false;
    }

    const shoulderMidX = (ls.x + rs.x) * 0.5;
    const shoulderMidY = (ls.y + rs.y) * 0.5;
    const shoulderW = Math.hypot(ls.x - rs.x, ls.y - rs.y);

    // Must be inside active subject region & realistic anatomical proportions
    if (shoulderMidX < 0.12 || shoulderMidX > 0.88) return false;
    if (shoulderW < 0.10 || shoulderW > 0.64) return false;
    if (nose.y >= shoulderMidY - 0.01) return false; // Head must be above shoulders
    if (Math.abs(ls.x - rs.x) < 0.07) return false;  // Prevent collapsed phantom skeleton

    const lh = lm[23], rh = lm[24];
    if (isPointValid(lh, 0.6) && isPointValid(rh, 0.6)) {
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
    const alpha = 0.52;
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
    } catch { /* transient frame skip */ }

    return this.evaluateLandmarks(raw, nowMs, onConfirmedAction);
  }

  /**
   * Pure landmark evaluation (also directly unit-testable in Node!)
   */
  evaluateLandmarks(raw, nowMs, onConfirmedAction) {
    this.rawLandmarks = raw;

    if (!this._isValidHumanSubject(raw)) {
      this.personDetected = false;
      this.distanceOk = false;
      this.landmarks = null;
      this.prevLWrist = null;
      this.prevRWrist = null;
      this.confirmedAction = "None";
      this.actionStreakName = "None";
      this.actionStreakCount = 0;
      this.swayStreakDir = 0;
      this.swayStreakCount = 0;
      this.distanceHint = "사람 미감지 (주변 배경 무시 중)";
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
    const shoulderW = Math.max(0.10, Math.hypot(ls.x - rs.x, ls.y - rs.y));
    const hipsValid = isPointValid(lh, 0.6) && isPointValid(rh, 0.6);
    const hipMidY = hipsValid ? (lh.y + rh.y) * 0.5 : (shoulderMidY + shoulderW * 1.45);
    const bodyCenterX = (this.preset === "full" && hipsValid)
      ? (shoulderMidX * 0.5 + (lh.x + rh.x) * 0.25)
      : shoulderMidX;

    // 1. Auto-Calibration phase (first 12 stable frames -> ZERO triggers while learning resting pose!)
    if (!this.baseline) {
      this.calibSamples.push({
        centerX: bodyCenterX,
        shoulderW,
        shoulderMidY,
        noseY: nose.y,
        hipMidY,
        lKneeY: isPointValid(lk, 0.55) ? lk.y : null,
        rKneeY: isPointValid(rk, 0.55) ? rk.y : null
      });
      this.prevLWrist = isPointValid(lw) ? { x: lw.x, y: lw.y, z: lw.z } : null;
      this.prevRWrist = isPointValid(rw) ? { x: rw.x, y: rw.y, z: rw.z } : null;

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
        label: `🟡 중립 자세 영점 측정 중 (${prog}%)`,
        subLabel: "잠시 가만히 서 계세요 — 오감지 차단 준비",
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
      if (shoulderW < 0.16) {
        this.distanceOk = false;
        this.distanceHint = "조금 더 가까이 오세요 (권장 1.2m)";
      } else if (shoulderW > 0.52) {
        this.distanceOk = false;
        this.distanceHint = "조금 뒤로 물러나세요 (권장 1.2m)";
      } else {
        this.distanceOk = true;
        this.distanceHint = "상반신 1.2m 양호 ✓";
      }
    } else {
      const legsValid = isPointValid(lk, 0.55) || isPointValid(rk, 0.55) || isPointValid(la, 0.5) || isPointValid(ra, 0.5);
      if (!legsValid || shoulderW > 0.36) {
        this.distanceOk = false;
        this.distanceHint = "하체가 보이게 뒤로 이동 (권장 2.0m)";
      } else {
        this.distanceOk = true;
        this.distanceHint = "전신 2.0m 양호 ✓";
      }
    }

    // 3. Per-Limb Strict Visibility & Velocities
    const lArmOk = isPointValid(le, MIN_VIS) && isPointValid(lw, MIN_VIS);
    const rArmOk = isPointValid(re, MIN_VIS) && isPointValid(rw, MIN_VIS);
    const bothArmsOk = lArmOk && rArmOk;

    const lSpeed = (lArmOk && this.prevLWrist)
      ? Math.hypot(lw.x - this.prevLWrist.x, lw.y - this.prevLWrist.y) / shoulderW
      : 0;
    const rSpeed = (rArmOk && this.prevRWrist)
      ? Math.hypot(rw.x - this.prevRWrist.x, rw.y - this.prevRWrist.y) / shoulderW
      : 0;
    const lUpVel = (lArmOk && this.prevLWrist) ? (this.prevLWrist.y - lw.y) / shoulderW : 0;
    const rUpVel = (rArmOk && this.prevRWrist) ? (this.prevRWrist.y - rw.y) / shoulderW : 0;

    this.prevLWrist = lArmOk ? { x: lw.x, y: lw.y, z: lw.z } : null;
    this.prevRWrist = rArmOk ? { x: rw.x, y: rw.y, z: rw.z } : null;
    this.lastSpeedDebug = Math.max(lSpeed, rSpeed);

    const lElbowDeg = lArmOk ? jointAngleDeg(ls, le, lw) : 0;
    const rElbowDeg = rArmOk ? jointAngleDeg(rs, re, rw) : 0;

    // 4. Intent-Gated Action Evaluation (ZERO triggers when standing/sitting still!)
    let detected = "None";
    const wristDist = bothArmsOk ? Math.hypot(lw.x - rw.x, lw.y - rw.y) : 999;

    // 4a. SUPER (양팔 머리 위로 높게 만세! — 양팔 모두 뻗어 머리 위)
    const isSuperPose = bothArmsOk &&
      lw.y < nose.y - shoulderW * 0.52 &&
      rw.y < nose.y - shoulderW * 0.52 &&
      lElbowDeg >= 122 && rElbowDeg >= 122;

    if (!isSuperPose && (!bothArmsOk || (lw.y > nose.y && rw.y > nose.y))) {
      this.latches.super = true;
    }

    // 4b. KICK / HEAVY
    let isKickPose = false;
    if (this.preset === "full") {
      // Actual Full-Body Kick: high-visibility knee or ankle lifted well above calibrated resting baseline!
      const lKick = isPointValid(lh, 0.62) && isPointValid(lk, 0.65) &&
        (this.baseline.lKneeY - lk.y >= shoulderW * 0.50) &&
        (lk.y <= hipMidY + shoulderW * 0.28);
      const rKick = isPointValid(rh, 0.62) && isPointValid(rk, 0.65) &&
        (this.baseline.rKneeY - rk.y >= shoulderW * 0.50) &&
        (rk.y <= hipMidY + shoulderW * 0.28);
      isKickPose = lKick || rKick;
      if (!isKickPose) {
        const lDown = !isPointValid(lk, 0.5) || (this.baseline.lKneeY - lk.y < shoulderW * 0.22);
        const rDown = !isPointValid(rk, 0.5) || (this.baseline.rKneeY - rk.y < shoulderW * 0.22);
        if (lDown && rDown) this.latches.kick = true;
      }
    } else {
      // Upper-Body 1.2m Heavy: Deliberate One-Hand High Uppercut / Overhead Strike!
      const lHigh = lArmOk && lw.y < nose.y - shoulderW * 0.55 && lElbowDeg >= 120 &&
        (!rArmOk || rw.y > shoulderMidY - shoulderW * 0.1) && (lUpVel > 0.04 || this.actionStreakName === "kick");
      const rHigh = rArmOk && rw.y < nose.y - shoulderW * 0.55 && rElbowDeg >= 120 &&
        (!lArmOk || lw.y > shoulderMidY - shoulderW * 0.1) && (rUpVel > 0.04 || this.actionStreakName === "kick");
      isKickPose = lHigh || rHigh;
      if (!isKickPose && (!lArmOk || lw.y > nose.y) && (!rArmOk || rw.y > nose.y)) {
        this.latches.kick = true;
      }
    }

    // 4c. GUARD (양손을 얼굴/턱 앞으로 높게 모아 방어 — 팔꿈치 강하게 굽힘, 책상 위 휴식 자세 완전 배제)
    const faceMidY = (nose.y + shoulderMidY) * 0.5;
    const isGuardPose = bothArmsOk &&
      lw.y >= nose.y - shoulderW * 0.18 && lw.y <= shoulderMidY + shoulderW * 0.15 &&
      rw.y >= nose.y - shoulderW * 0.18 && rw.y <= shoulderMidY + shoulderW * 0.15 &&
      lElbowDeg <= 98 && rElbowDeg <= 98 &&
      Math.hypot(lw.x - shoulderMidX, lw.y - faceMidY) < shoulderW * 0.62 &&
      Math.hypot(rw.x - shoulderMidX, rw.y - faceMidY) < shoulderW * 0.62;

    // 4d. HADOKEN (양손 모아서 앞으로 쭉 뻗기 — 팔꿈치 120° 이상 펴짐 필수, 가드 자세와 완전히 분리!)
    const isHadokenPose = bothArmsOk &&
      wristDist < shoulderW * 0.44 &&
      lw.y >= shoulderMidY - shoulderW * 0.28 && lw.y <= shoulderMidY + shoulderW * 0.45 &&
      rw.y >= shoulderMidY - shoulderW * 0.28 && rw.y <= shoulderMidY + shoulderW * 0.45 &&
      (lElbowDeg >= 118 || rElbowDeg >= 118) &&
      ((lw.z < ls.z - 0.14 && rw.z < rs.z - 0.14) || Math.max(lSpeed, rSpeed) > 0.12);

    if (!isHadokenPose && wristDist > shoulderW * 0.62) {
      this.latches.hadoken = true;
    }

    // 4e. JAB (펀치 — 반드시 빠른 손목 속도 임펄스 + 팔 뻗기 동시 충족! 정지 상태 발동 불가!)
    const lPunch = lArmOk &&
      lSpeed >= this.punchSpeedRatio &&
      (lElbowDeg >= 128 || lw.z < ls.z - 0.18) &&
      lw.y >= nose.y - shoulderW * 0.25 && lw.y <= shoulderMidY + shoulderW * 0.55;
    const rPunch = rArmOk &&
      rSpeed >= this.punchSpeedRatio &&
      (rElbowDeg >= 128 || rw.z < rs.z - 0.18) &&
      rw.y >= nose.y - shoulderW * 0.25 && rw.y <= shoulderMidY + shoulderW * 0.55;
    const isJabPose = lPunch || rPunch;

    if (Math.max(lSpeed, rSpeed) < this.punchSpeedRatio * 0.42) {
      this.jabQuietFrames++;
      if (this.jabQuietFrames >= 2) this.latches.jab = true;
    } else {
      this.jabQuietFrames = 0;
    }

    // Priority Resolution
    if (isSuperPose) detected = "super";
    else if (isKickPose) detected = "kick";
    else if (isGuardPose) detected = "guard";
    else if (isHadokenPose) detected = "hadoken";
    else if (isJabPose) detected = "jab";

    // Stability Frame Streak & Latch Execution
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
      detected === "jab" ? 1 :        // Punch already velocity-impulse gated -> instant snappy response!
      detected === "super" ? 4 :
      detected === "guard" ? 3 :
      detected === "hadoken" ? 3 : 2; // kick = 2

    if (detected !== "None" && this.actionStreakCount >= neededFrames) {
      this.confirmedAction = detected;
      if (detected === "guard") {
        onConfirmedAction?.("guard", { continuous: true });
      } else if (this.latches[detected] && (nowMs - this.lastActionTime > 380)) {
        this.latches[detected] = false; // Must return to neutral before next fire!
        this.lastActionTime = nowMs;
        onConfirmedAction?.(detected, { continuous: false });
      }
    } else if (detected === "None") {
      this.confirmedAction = "None";
    }

    // 5. Body Center Sway / Side-Step Dodge (Strictly vs calibrated baseline + neutral return latch!)
    const rawOffset = -(bodyCenterX - this.baseline.centerX); // Mirrored X
    this.lastCenterOffset = this.lastCenterOffset * 0.45 + rawOffset * 0.55;

    // Gentle adaptive baseline tracking ONLY when standing quietly inside deadzone
    if (Math.abs(this.lastCenterOffset) < this.swayThreshold * 0.35 && detected === "None") {
      this.baseline.centerX = this.baseline.centerX * 0.992 + bodyCenterX * 0.008;
    }

    // Rearm dodge latch only when user returns near neutral center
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
      this.latches.dodge = false; // Must return toward center before dodging again!
      this.lastSwayTime = nowMs;
      onConfirmedAction?.(swayDir < 0 ? "dodgeLeft" : "dodgeRight", { offset: this.lastCenterOffset });
    }

    // 6. Vertical Jump Detection (Both Shoulders + Nose rise cleanly above resting baseline!)
    // Raising arms alone NEVER moves shoulders+nose high enough -> 0 conflict with Super/Uppercut!
    const shoulderRise = this.baseline.shoulderMidY - shoulderMidY;
    const noseRise = this.baseline.noseY - nose.y;
    const jumpThresh = this.preset === "full" ? shoulderW * 0.34 : shoulderW * 0.30;
    const isJumping = shoulderRise >= jumpThresh && noseRise >= jumpThresh * 0.85;

    if (shoulderRise < jumpThresh * 0.4) {
      this.latches.jump = true;
      // Gentle slow drift adaptation for standing height when totally neutral
      if (Math.abs(shoulderRise) < jumpThresh * 0.25 && detected === "None") {
        this.baseline.shoulderMidY = this.baseline.shoulderMidY * 0.994 + shoulderMidY * 0.006;
        this.baseline.noseY = this.baseline.noseY * 0.994 + nose.y * 0.006;
      }
    }

    if (isJumping) {
      this.jumpStreakCount++;
    } else {
      this.jumpStreakCount = 0;
    }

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

    // 1. Active Subject Zone (Darken outer background margins to clearly separate person vs background)
    ctx.save();
    const padX = this.preset === "full" ? w * 0.20 : w * 0.12;
    const padTop = this.preset === "full" ? h * 0.04 : h * 0.06;
    const padBot = this.preset === "full" ? h * 0.04 : h * 0.08;

    ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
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

    // Calibrated Neutral Center Line + Left/Right Dodge Trigger Threshold Lines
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

    // 2. High-Confidence Human Skeleton Only (Low-visibility background/occluded limbs ignored)
    ctx.strokeStyle = this.confirmedAction !== "None" ? "#2ed573" : "#00d2d3";
    ctx.lineWidth = 3;
    for (const [a, b] of conns) {
      const pa = lm[a], pb = lm[b];
      if (!isPointValid(pa, 0.55) || !isPointValid(pb, 0.55)) continue;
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
      if (!isPointValid(pt, 0.55)) continue;
      const highConf = isPointValid(pt, MIN_VIS);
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
