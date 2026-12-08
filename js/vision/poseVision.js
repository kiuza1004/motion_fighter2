/**
 * 스탠드 전신(2.0m) / 상반신(1.2m) 모션캡처 엔진 (MediaPipe PoseLandmarker)
 * - 상반신 1.2m 프리셋: 펀치(약공격), 어퍼컷/하이핸드(강공격), 양손 앞으로 모으기(특수기),
 *   양팔 교차/얼굴 가드(가드), 양팔 만세(필살기), 상체 좌/우 스웨이(회피)
 * - 전신 2.0m 프리셋: 위 동작 + 실제 발차기(무릎/발목 들기)로 강공격, 전신 사이드 스텝 회피!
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
  kick: "🦵 킥/어퍼 (강공격)",
  hadoken: "🌀 양손 장풍 (특수기)",
  guard: "🛡 크로스 가드",
  super: "🔥 양팔 만세 (필살기)",
  None: "자세 대기 중"
};

export class PoseVisionProcessor {
  constructor() {
    this.poseLandmarker = null;
    this.initialized = false;
    this.preset = "upper"; // "upper" (1.2m) | "full" (2.0m)

    this.landmarks = null;
    this.centerBaselineX = 0.5; // Calibrated body center X (normalized 0..1)
    this.swayThreshold = 0.11;  // Sensitivity (adjustable)
    this.lastCenterOffset = 0;
    this.distanceOk = false;
    this.distanceHint = "카메라 앞에 서세요";

    this.prevLWrist = null;
    this.prevRWrist = null;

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
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5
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
    this.resetStability();
  }

  calibrateCenter() {
    if (this.landmarks) {
      const ls = this.landmarks[11];
      const rs = this.landmarks[12];
      if (ls && rs) {
        this.centerBaselineX = (ls.x + rs.x) * 0.5;
      }
    }
  }

  setSensitivityFromDegrees(deg) {
    // Map slider 10..25 to sway threshold 0.075..0.165 (lower deg = more sensitive)
    this.swayThreshold = 0.055 + ((deg - 10) / 15) * 0.105;
  }

  resetStability() {
    this.actionStreakName = "None";
    this.actionStreakCount = 0;
    this.confirmedAction = "None";
    this.lastTriggeredAction = "None";
    this.lastActionTime = 0;

    this.swayStreakDir = 0;
    this.swayStreakCount = 0;
    this.lastSwayDir = 0;
    this.lastSwayTime = 0;
    this.prevLWrist = null;
    this.prevRWrist = null;
  }

  processFrame(video, nowMs, onConfirmedAction) {
    if (!this.initialized) return null;

    this.landmarks = null;
    try {
      const res = this.poseLandmarker.detectForVideo(video, nowMs);
      if (res?.landmarks?.[0]) {
        this.landmarks = res.landmarks[0];
      }
    } catch { /* skip transient error */ }

    if (!this.landmarks) {
      this.distanceOk = false;
      this.distanceHint = this.preset === "full" ? "2.0m 뒤로 물러나 전신을 비춰주세요" : "1.2m 거리에서 상반신을 비춰주세요";
      return {
        mode: this.preset,
        label: "인체 탐색 중...",
        subLabel: this.distanceHint,
        score: 0,
        tiltAngle: 0,
        meterValue: 0,
        meterMax: 0.28,
        isGuarding: false,
        distanceOk: false
      };
    }

    const lm = this.landmarks;
    const nose = lm[0];
    const lShoulder = lm[11];
    const rShoulder = lm[12];
    const lElbow = lm[13];
    const rElbow = lm[14];
    const lWrist = lm[15];
    const rWrist = lm[16];
    const lHip = lm[23];
    const rHip = lm[24];
    const lKnee = lm[25];
    const rKnee = lm[26];
    const lAnkle = lm[27];
    const rAnkle = lm[28];

    const shoulderMidX = (lShoulder.x + rShoulder.x) * 0.5;
    const shoulderMidY = (lShoulder.y + rShoulder.y) * 0.5;
    const shoulderW = Math.max(0.08, Math.hypot(lShoulder.x - rShoulder.x, lShoulder.y - rShoulder.y));
    const hipMidY = (lHip.y + rHip.y) * 0.5;

    // Distance framing feedback
    if (this.preset === "upper") {
      // Good 1.2m framing: shoulder width ~ 0.20..0.46, nose visible
      if (shoulderW < 0.16) {
        this.distanceOk = false;
        this.distanceHint = "조금 더 가까이 오세요 (권장 1.2m)";
      } else if (shoulderW > 0.50) {
        this.distanceOk = false;
        this.distanceHint = "조금 뒤로 물러나세요 (권장 1.2m)";
      } else {
        this.distanceOk = true;
        this.distanceHint = "상반신 1.2m 거리 양호 ✓";
      }
    } else {
      // Good 2.0m full-body framing: ankles/knees visible inside frame
      const feetVisible = (lAnkle.visibility ?? 0) > 0.35 || (rAnkle.visibility ?? 0) > 0.35 ||
                          (lKnee.visibility ?? 0) > 0.5 || (rKnee.visibility ?? 0) > 0.5;
      if (!feetVisible || shoulderW > 0.34) {
        this.distanceOk = false;
        this.distanceHint = "하체가 보이게 뒤로 물러나세요 (권장 2.0m)";
      } else {
        this.distanceOk = true;
        this.distanceHint = "전신 2.0m 거리 양호 ✓";
      }
    }

    // Wrist velocities (for snappy punch detection)
    const lVel = this.prevLWrist ? Math.hypot(lWrist.x - this.prevLWrist.x, lWrist.y - this.prevLWrist.y) : 0;
    const rVel = this.prevRWrist ? Math.hypot(rWrist.x - this.prevRWrist.x, rWrist.y - this.prevRWrist.y) : 0;
    this.prevLWrist = { x: lWrist.x, y: lWrist.y };
    this.prevRWrist = { x: rWrist.x, y: rWrist.y };

    // Classify pose action (priority order: Super > Kick > Guard > Hadoken > Jab)
    let detected = "None";

    const bothHandsHigh = lWrist.y < nose.y - shoulderW * 0.32 && rWrist.y < nose.y - shoulderW * 0.32;
    const wristDist = Math.hypot(lWrist.x - rWrist.x, lWrist.y - rWrist.y);

    // Full-body actual Kick detection (knee or ankle lifted near/above hip level)
    const kneeKick =
      this.preset === "full" && (
        ((lKnee.visibility ?? 0) > 0.45 && lKnee.y < hipMidY + shoulderW * 0.25) ||
        ((rKnee.visibility ?? 0) > 0.45 && rKnee.y < hipMidY + shoulderW * 0.25) ||
        ((lAnkle.visibility ?? 0) > 0.4 && lAnkle.y < hipMidY + shoulderW * 0.55) ||
        ((rAnkle.visibility ?? 0) > 0.4 && rAnkle.y < hipMidY + shoulderW * 0.55)
      );

    // One-hand overhead uppercut/heavy swing (primary heavy in upper 1.2m, fallback in full)
    const oneHandHigh =
      (lWrist.y < nose.y - shoulderW * 0.38 && rWrist.y > shoulderMidY - 0.05) ||
      (rWrist.y < nose.y - shoulderW * 0.38 && lWrist.y > shoulderMidY - 0.05);

    // Guard: Both wrists close to chest/face center (crossed arms or boxing peek-a-boo)
    const lNearFace = Math.hypot(lWrist.x - shoulderMidX, lWrist.y - (nose.y + shoulderMidY) * 0.5) < shoulderW * 0.72;
    const rNearFace = Math.hypot(rWrist.x - shoulderMidX, rWrist.y - (nose.y + shoulderMidY) * 0.5) < shoulderW * 0.72;
    const armsCrossed = (lWrist.x < rWrist.x) && (lWrist.y < hipMidY) && (rWrist.y < hipMidY);
    const isGuardPose = (lNearFace && rNearFace && wristDist < shoulderW * 0.85) || (armsCrossed && wristDist < shoulderW * 0.9);

    // Hadoken / Special: Both wrists pressed together at chest/shoulder height, extended away from elbows
    const bothAtChestHeight =
      Math.abs(lWrist.y - shoulderMidY) < shoulderW * 0.75 &&
      Math.abs(rWrist.y - shoulderMidY) < shoulderW * 0.75;
    const handsTogether = wristDist < shoulderW * 0.52;
    const handsForwardDepth = ((lWrist.z ?? 0) < (lShoulder.z ?? 0) - 0.12) && ((rWrist.z ?? 0) < (rShoulder.z ?? 0) - 0.12);
    const isHadokenPose = bothAtChestHeight && handsTogether && (handsForwardDepth || !lNearFace);

    // Jab / Punch: One arm stretched wide/forward rapidly
    const lReach = Math.hypot(lWrist.x - lShoulder.x, lWrist.y - lShoulder.y);
    const rReach = Math.hypot(rWrist.x - rShoulder.x, rWrist.y - rShoulder.y);
    const lStraight = lReach > shoulderW * 1.18 && Math.abs(lWrist.y - lShoulder.y) < shoulderW * 0.7;
    const rStraight = rReach > shoulderW * 1.18 && Math.abs(rWrist.y - rShoulder.y) < shoulderW * 0.7;
    const fastPunch = (lVel > 0.065 && lReach > shoulderW * 0.85) || (rVel > 0.065 && rReach > shoulderW * 0.85);
    const isJabPose = lStraight || rStraight || fastPunch;

    if (bothHandsHigh) {
      detected = "super";
    } else if (kneeKick || oneHandHigh) {
      detected = "kick";
    } else if (isHadokenPose && !isGuardPose) {
      detected = "hadoken";
    } else if (isGuardPose) {
      detected = "guard";
    } else if (isJabPose) {
      detected = "jab";
    }

    // Stability confirmation (2 frames for pose so punches/kicks feel ultra responsive!)
    const neededFrames = detected === "guard" ? 2 : 2;
    if (detected === this.actionStreakName && detected !== "None") {
      this.actionStreakCount++;
    } else {
      this.actionStreakName = detected;
      this.actionStreakCount = detected === "None" ? 0 : 1;
    }

    if (detected !== "guard" && this.confirmedAction === "guard") {
      this.confirmedAction = "None";
    }

    if (this.actionStreakCount >= neededFrames) {
      this.confirmedAction = detected;
      if (detected === "guard") {
        onConfirmedAction?.("guard", { continuous: true });
      } else {
        const cooldown = detected === "jab" ? 360 : 520;
        const canRetrigger = (detected !== this.lastTriggeredAction) ||
                             (nowMs - this.lastActionTime > cooldown);
        if (canRetrigger) {
          this.lastTriggeredAction = detected;
          this.lastActionTime = nowMs;
          onConfirmedAction?.(detected, { continuous: false });
        }
      }
    } else if (detected === "None") {
      this.confirmedAction = "None";
      this.lastTriggeredAction = "None";
    }

    // Body Center Sway / Side-Step Dodge (mirrored so moving screen-left yields negative)
    const bodyX = this.preset === "full"
      ? (shoulderMidX * 0.5 + (lHip.x + rHip.x) * 0.25)
      : shoulderMidX;
    // Negated because video is mirrored scaleX(-1)
    const offset = -(bodyX - this.centerBaselineX);
    this.lastCenterOffset = this.lastCenterOffset * 0.4 + offset * 0.6;

    const swayDir = this.lastCenterOffset <= -this.swayThreshold ? -1 :
                    this.lastCenterOffset >= this.swayThreshold ? 1 : 0;

    if (swayDir === this.swayStreakDir && swayDir !== 0) {
      this.swayStreakCount++;
    } else {
      this.swayStreakDir = swayDir;
      this.swayStreakCount = swayDir === 0 ? 0 : 1;
    }

    if (this.swayStreakCount >= 2) {
      const canSway = (swayDir !== this.lastSwayDir) || (nowMs - this.lastSwayTime > 520);
      if (canSway) {
        this.lastSwayDir = swayDir;
        this.lastSwayTime = nowMs;
        onConfirmedAction?.(swayDir < 0 ? "dodgeLeft" : "dodgeRight", { offset: this.lastCenterOffset });
      }
    } else if (swayDir === 0) {
      this.lastSwayDir = 0;
    }

    const offsetPct = Math.round(this.lastCenterOffset * 100);
    return {
      mode: this.preset,
      label: POSE_ACTION_KR[detected] || "자세 대기 중",
      subLabel: `${this.distanceHint} | 중심 ${offsetPct > 0 ? "+" : ""}${offsetPct}%`,
      score: this.distanceOk ? 1 : 0.5,
      tiltAngle: this.lastCenterOffset * 140,
      meterValue: this.lastCenterOffset,
      meterMax: 0.28,
      isGuarding: this.confirmedAction === "guard",
      distanceOk: this.distanceOk
    };
  }

  drawOverlay(ctx, w, h) {
    const mx = (nx) => (1 - nx) * w;
    const my = (ny) => ny * h;

    // 1. Distance Framing Guide Box (1.2m Upper / 2.0m Full)
    ctx.save();
    ctx.strokeStyle = this.distanceOk ? "rgba(46, 213, 115, 0.75)" : "rgba(255, 165, 2, 0.75)";
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    const padX = this.preset === "full" ? w * 0.22 : w * 0.14;
    const padTop = this.preset === "full" ? h * 0.05 : h * 0.08;
    const padBot = this.preset === "full" ? h * 0.05 : h * 0.10;
    ctx.strokeRect(padX, padTop, w - padX * 2, h - padTop - padBot);

    // Calibrated Center Line
    const baseScreenX = mx(this.centerBaselineX);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
    ctx.beginPath();
    ctx.moveTo(baseScreenX, padTop);
    ctx.lineTo(baseScreenX, h - padBot);
    ctx.stroke();
    ctx.restore();

    if (!this.landmarks) return;
    const lm = this.landmarks;
    const conns = this.preset === "full" ? POSE_CONNECTIONS_FULL : POSE_CONNECTIONS_UPPER;

    // 2. Skeleton Connections
    ctx.strokeStyle = this.confirmedAction !== "None" ? "#2ed573" : "#00d2d3";
    ctx.lineWidth = 3;
    for (const [a, b] of conns) {
      const pa = lm[a], pb = lm[b];
      if (!pa || !pb) continue;
      if ((pa.visibility ?? 1) < 0.3 || (pb.visibility ?? 1) < 0.3) continue;
      ctx.beginPath();
      ctx.moveTo(mx(pa.x), my(pa.y));
      ctx.lineTo(mx(pb.x), my(pb.y));
      ctx.stroke();
    }

    // 3. Key Joint Nodes
    const joints = this.preset === "full"
      ? [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
      : [0, 11, 12, 13, 14, 15, 16, 23, 24];

    for (const idx of joints) {
      const pt = lm[idx];
      if (!pt || (pt.visibility ?? 1) < 0.3) continue;
      ctx.fillStyle = (idx === 15 || idx === 16) ? "#ffd32a" : (idx === 25 || idx === 26 || idx === 27 || idx === 28) ? "#ff6b81" : "#ffffff";
      ctx.beginPath();
      ctx.arc(mx(pt.x), my(pt.y), (idx === 15 || idx === 16) ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
