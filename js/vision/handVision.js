/**
 * 한 손 모드 비전 엔진 (motion_fighter1 호환: GestureRecognizer + FaceLandmarker)
 */

export const GESTURE_KR = {
  Pointing_Up: "☝️ 검지 (약공격)",
  Victory: "✌️ 브이 (강공격)",
  Open_Palm: "🖐️ 손바닥 (특수기)",
  Closed_Fist: "✊ 주먹 (가드)",
  Thumb_Up: "👍 엄지척 (필살기)",
  ILoveYou: "🤟 락 사인 (점프)",
  None: "대기 중"
};

const HAND_CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],[0,17]
];

export class HandVisionProcessor {
  constructor() {
    this.gestureRecognizer = null;
    this.faceLandmarker = null;
    this.initialized = false;

    this.rawGesture = "None";
    this.gestureScore = 0;
    this.tiltAngle = 0;
    this.tiltThreshold = 15;
    this.handLandmarks = null;
    this.eyePoints = null;
    this._tickIndex = 0; // Alternating time-slice between Hand & Face to halve per-frame stall!

    this.resetStability();
  }

  async init(visionFileset, tasksModule) {
    if (this.initialized) return true;
    const { GestureRecognizer, FaceLandmarker } = tasksModule;

    const loadRecognizer = (delegate) => GestureRecognizer.createFromOptions(visionFileset, {
      baseOptions: {
        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
        delegate
      },
      runningMode: "VIDEO",
      numHands: 1,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    const loadFace = (delegate) => FaceLandmarker.createFromOptions(visionFileset, {
      baseOptions: {
        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
        delegate
      },
      runningMode: "VIDEO",
      numFaces: 1,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    try {
      const [g, f] = await Promise.all([loadRecognizer("GPU"), loadFace("GPU")]);
      this.gestureRecognizer = g;
      this.faceLandmarker = f;
    } catch {
      const [g, f] = await Promise.all([loadRecognizer("CPU"), loadFace("CPU")]);
      this.gestureRecognizer = g;
      this.faceLandmarker = f;
    }

    this.initialized = true;
    return true;
  }

  resetStability() {
    this.gestureStreakName = "None";
    this.gestureStreakCount = 0;
    this.confirmedGesture = "None";
    this.lastTriggeredGesture = "None";
    this.lastGestureTriggerTime = 0;
    this.tiltStreakDir = 0;
    this.tiltStreakCount = 0;
    this.lastTiltTriggerDir = 0;
    this.lastTiltTriggerTime = 0;
  }

  processFrame(video, nowMs, onConfirmedAction) {
    if (!this.initialized) return null;

    // Time-slice: run GestureRecognizer on even ticks, FaceLandmarker on odd ticks
    // -> Halves main-thread blocking time so 60fps combat NEVER stutters!
    const runHand = (this._tickIndex % 2 === 0);
    this._tickIndex++;

    let detectedGesture = this.rawGesture;
    let score = this.gestureScore;

    if (runHand) {
      detectedGesture = "None";
      score = 0;
      this.handLandmarks = null;
      try {
        const gRes = this.gestureRecognizer.recognizeForVideo(video, nowMs);
        if (gRes?.gestures?.[0]?.[0]) {
          const top = gRes.gestures[0][0];
          if (top.score >= 0.58 && GESTURE_KR[top.categoryName]) {
            detectedGesture = top.categoryName;
            score = top.score;
          }
        }
        if (gRes?.landmarks?.[0]) {
          this.handLandmarks = gRes.landmarks[0];
        }
      } catch { /* transient frame skip */ }
    } else {
      this.eyePoints = null;
      try {
        const fRes = this.faceLandmarker.detectForVideo(video, nowMs);
        if (fRes?.faceLandmarks?.[0]) {
          const lm = fRes.faceLandmarks[0];
          const rightEyeOuter = lm[33];
          const leftEyeOuter = lm[263];
          if (rightEyeOuter && leftEyeOuter) {
            const dx = leftEyeOuter.x - rightEyeOuter.x;
            const dy = leftEyeOuter.y - rightEyeOuter.y;
            const deg = -Math.atan2(dy, dx) * (180 / Math.PI);
            this.tiltAngle = this.tiltAngle * 0.45 + deg * 0.55;
            this.eyePoints = [rightEyeOuter, leftEyeOuter];
          }
        }
      } catch { /* transient frame skip */ }
    }

    this.rawGesture = detectedGesture;
    this.gestureScore = score;

    // 3-Frame Stability for Hand Gesture
    if (detectedGesture === this.gestureStreakName && detectedGesture !== "None") {
      this.gestureStreakCount++;
    } else {
      this.gestureStreakName = detectedGesture;
      this.gestureStreakCount = detectedGesture === "None" ? 0 : 1;
    }

    if (detectedGesture !== "Closed_Fist" && this.confirmedGesture === "Closed_Fist") {
      this.confirmedGesture = "None";
    }

    if (this.gestureStreakCount >= 3) {
      this.confirmedGesture = detectedGesture;
      if (detectedGesture === "Closed_Fist") {
        onConfirmedAction?.("guard", { continuous: true });
      } else {
        const canRetrigger = (detectedGesture !== this.lastTriggeredGesture) ||
                             (nowMs - this.lastGestureTriggerTime > 480);
        if (canRetrigger) {
          this.lastTriggeredGesture = detectedGesture;
          this.lastGestureTriggerTime = nowMs;
          const map = {
            Pointing_Up: "jab",
            Victory: "kick",
            Open_Palm: "hadoken",
            Thumb_Up: "super",
            ILoveYou: "jump"
          };
          if (map[detectedGesture]) {
            onConfirmedAction?.(map[detectedGesture], { continuous: false });
          }
        }
      }
    } else if (detectedGesture === "None") {
      this.confirmedGesture = "None";
      this.lastTriggeredGesture = "None";
    }

    // 3-Frame Stability for Head Tilt
    const tiltDir = this.tiltAngle <= -this.tiltThreshold ? -1 :
                    this.tiltAngle >= this.tiltThreshold ? 1 : 0;
    if (tiltDir === this.tiltStreakDir && tiltDir !== 0) {
      this.tiltStreakCount++;
    } else {
      this.tiltStreakDir = tiltDir;
      this.tiltStreakCount = tiltDir === 0 ? 0 : 1;
    }

    if (this.tiltStreakCount >= 3) {
      const canTriggerTilt = (tiltDir !== this.lastTiltTriggerDir) ||
                             (nowMs - this.lastTiltTriggerTime > 520);
      if (canTriggerTilt) {
        this.lastTiltTriggerDir = tiltDir;
        this.lastTiltTriggerTime = nowMs;
        onConfirmedAction?.(tiltDir < 0 ? "dodgeLeft" : "dodgeRight", { angle: this.tiltAngle });
      }
    } else if (tiltDir === 0) {
      this.lastTiltTriggerDir = 0;
    }

    const deg = Math.round(this.tiltAngle);
    return {
      mode: "hand",
      label: GESTURE_KR[this.rawGesture] || "대기 중",
      subLabel: `고개: ${deg > 0 ? "+" : ""}${deg}°`,
      score: this.gestureScore,
      tiltAngle: this.tiltAngle,
      meterValue: this.tiltAngle,
      meterMax: 35,
      isGuarding: this.confirmedGesture === "Closed_Fist",
      distanceOk: true
    };
  }

  drawOverlay(ctx, w, h) {
    const mx = (nx) => (1 - nx) * w;
    const my = (ny) => ny * h;

    if (this.eyePoints) {
      const [p1, p2] = this.eyePoints;
      const tilted = Math.abs(this.tiltAngle) >= this.tiltThreshold;
      ctx.strokeStyle = tilted ? "#2ed573" : "#ffd32a";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(mx(p1.x), my(p1.y));
      ctx.lineTo(mx(p2.x), my(p2.y));
      ctx.stroke();

      ctx.fillStyle = tilted ? "#2ed573" : "#ffd32a";
      for (const p of this.eyePoints) {
        ctx.beginPath();
        ctx.arc(mx(p.x), my(p.y), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (this.handLandmarks) {
      const lm = this.handLandmarks;
      ctx.strokeStyle = this.confirmedGesture !== "None" ? "#2ed573" : "#70a1ff";
      ctx.lineWidth = 2;
      for (const [a, b] of HAND_CONNECTIONS) {
        ctx.beginPath();
        ctx.moveTo(mx(lm[a].x), my(lm[a].y));
        ctx.lineTo(mx(lm[b].x), my(lm[b].y));
        ctx.stroke();
      }
      ctx.fillStyle = "#fff";
      for (let i = 0; i < lm.length; i++) {
        ctx.beginPath();
        ctx.arc(mx(lm[i].x), my(lm[i].y), i % 4 === 0 ? 3 : 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
