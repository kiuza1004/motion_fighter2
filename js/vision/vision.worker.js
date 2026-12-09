/**
 * MOTION FIGHTER 2 (v3.0.0) — Dedicated Web Worker AI Pipeline
 * - MediaPipe PoseLandmarker / GestureRecognizer / FaceDetector(6-point)를 백그라운드 스레드에서 완전 비동기 실행
 * - 메인 스레드 60fps 전투 렌더링을 단 1ms도 블로킹하지 않음!
 * - 전달받은 ImageBitmap은 추론 직후 즉시 bitmap.close()로 GPU 메모리 해제
 */

import { PoseVisionProcessor } from "./poseVision.js?v=6.0.0";

const TASKS_VISION_CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const TASKS_VISION_WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";

const GESTURE_KR = {
  Pointing_Up: "☝️ 검지 (약공격)",
  Victory: "✌️ 브이 (강공격)",
  Open_Palm: "🖐️ 손바닥 (특수기)",
  Closed_Fist: "✊ 주먹 (가드)",
  Thumb_Up: "👍 엄지척 (필살기)",
  ILoveYou: "🤟 락 사인 (점프)",
  None: "대기 중"
};

let tasksMod = null;
let fileset = null;
let gestureRecognizer = null;
let faceDetector = null;
let poseLandmarker = null;
let poseReady = false;
let handReady = false;
let activeDelegate = "CPU";

// Reuse the exact same battle-tested anti-false-positive PoseVisionProcessor logic inside the worker!
const poseLogic = new PoseVisionProcessor();

// Hand + FaceDetector (6 keypoints!) lightweight state inside worker
const handState = {
  rawGesture: "None",
  gestureScore: 0,
  tiltAngle: 0,
  tiltThreshold: 15,
  handLandmarks: null,
  eyePoints: null,
  tickIdx: 0,
  gestureStreakName: "None",
  gestureStreakCount: 0,
  confirmedGesture: "None",
  lastTriggeredGesture: "None",
  lastGestureTriggerTime: 0,
  tiltStreakDir: 0,
  tiltStreakCount: 0,
  lastTiltTriggerDir: 0,
  lastTiltTriggerTime: 0
};

function resetHandState() {
  handState.gestureStreakName = "None";
  handState.gestureStreakCount = 0;
  handState.confirmedGesture = "None";
  handState.lastTriggeredGesture = "None";
  handState.tiltStreakDir = 0;
  handState.tiltStreakCount = 0;
  handState.lastTiltTriggerDir = 0;
}

async function ensureFileset() {
  if (!tasksMod) {
    tasksMod = await import(TASKS_VISION_CDN);
  }
  if (!fileset) {
    fileset = await tasksMod.FilesetResolver.forVisionTasks(TASKS_VISION_WASM);
  }
}

async function ensureHandModels() {
  if (handReady) return;
  await ensureFileset();
  const { GestureRecognizer, FaceDetector } = tasksMod;

  // FaceDetector (6 keypoints!) is 5~8x faster than 468-point FaceLandmarker!
  // Using CPU WASM SIMD inside Worker avoids WebGL context contention completely!
  const loadGesture = (delegate) => GestureRecognizer.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
      delegate
    },
    runningMode: "VIDEO",
    numHands: 1,
    minHandDetectionConfidence: 0.52,
    minHandPresenceConfidence: 0.52,
    minTrackingConfidence: 0.52
  });

  const loadFace = (delegate) => FaceDetector.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite",
      delegate
    },
    runningMode: "VIDEO",
    minDetectionConfidence: 0.55
  });

  try {
    const [g, f] = await Promise.all([loadGesture("GPU"), loadFace("CPU")]);
    gestureRecognizer = g;
    faceDetector = f;
    activeDelegate = "Worker-GPU+CPU";
  } catch {
    const [g, f] = await Promise.all([loadGesture("CPU"), loadFace("CPU")]);
    gestureRecognizer = g;
    faceDetector = f;
    activeDelegate = "Worker-CPU";
  }
  handReady = true;
}

async function ensurePoseModels() {
  if (poseReady) return;
  await ensureFileset();
  const { PoseLandmarker } = tasksMod;

  const loadPose = (delegate) => PoseLandmarker.createFromOptions(fileset, {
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
    poseLandmarker = await loadPose("GPU");
    activeDelegate = "Worker-GPU";
  } catch {
    poseLandmarker = await loadPose("CPU");
    activeDelegate = "Worker-CPU";
  }
  poseReady = true;
}

function processHandBitmap(bitmap, nowMs) {
  const actions = [];
  const runHand = (handState.tickIdx % 2 === 0);
  handState.tickIdx++;

  let detectedGesture = handState.rawGesture;
  let score = handState.gestureScore;

  if (runHand) {
    detectedGesture = "None";
    score = 0;
    handState.handLandmarks = null;
    try {
      const gRes = gestureRecognizer.recognizeForVideo(bitmap, nowMs);
      if (gRes?.gestures?.[0]?.[0]) {
        const top = gRes.gestures[0][0];
        if (top.score >= 0.58 && GESTURE_KR[top.categoryName]) {
          detectedGesture = top.categoryName;
          score = top.score;
        }
      }
      if (gRes?.landmarks?.[0]) {
        handState.handLandmarks = gRes.landmarks[0];
      }
    } catch { /* skip frame */ }
  } else {
    handState.eyePoints = null;
    try {
      const fRes = faceDetector.detectForVideo(bitmap, nowMs);
      const kp = fRes?.detections?.[0]?.keypoints;
      if (kp && kp.length >= 2) {
        const rightEye = kp[0];
        const leftEye = kp[1];
        const dx = leftEye.x - rightEye.x;
        const dy = leftEye.y - rightEye.y;
        const deg = -Math.atan2(dy, dx) * (180 / Math.PI);
        handState.tiltAngle = handState.tiltAngle * 0.45 + deg * 0.55;
        handState.eyePoints = [rightEye, leftEye];
      }
    } catch { /* skip frame */ }
  }

  handState.rawGesture = detectedGesture;
  handState.gestureScore = score;

  if (detectedGesture === handState.gestureStreakName && detectedGesture !== "None") {
    handState.gestureStreakCount++;
  } else {
    handState.gestureStreakName = detectedGesture;
    handState.gestureStreakCount = detectedGesture === "None" ? 0 : 1;
  }

  if (detectedGesture !== "Closed_Fist" && handState.confirmedGesture === "Closed_Fist") {
    handState.confirmedGesture = "None";
  }

  if (handState.gestureStreakCount >= 2) {
    handState.confirmedGesture = detectedGesture;
    if (detectedGesture === "Closed_Fist") {
      actions.push({ action: "guard", meta: { continuous: true } });
    } else {
      const canRetrigger = (detectedGesture !== handState.lastTriggeredGesture) ||
                           (nowMs - handState.lastGestureTriggerTime > 480);
      if (canRetrigger) {
        handState.lastTriggeredGesture = detectedGesture;
        handState.lastGestureTriggerTime = nowMs;
        const map = {
          Pointing_Up: "jab",
          Victory: "kick",
          Open_Palm: "hadoken",
          Thumb_Up: "super",
          ILoveYou: "jump"
        };
        if (map[detectedGesture]) {
          actions.push({ action: map[detectedGesture], meta: { continuous: false } });
        }
      }
    }
  } else if (detectedGesture === "None") {
    handState.confirmedGesture = "None";
    handState.lastTriggeredGesture = "None";
  }

  const tiltDir = handState.tiltAngle <= -handState.tiltThreshold ? -1 :
                  handState.tiltAngle >= handState.tiltThreshold ? 1 : 0;
  if (tiltDir === handState.tiltStreakDir && tiltDir !== 0) {
    handState.tiltStreakCount++;
  } else {
    handState.tiltStreakDir = tiltDir;
    handState.tiltStreakCount = tiltDir === 0 ? 0 : 1;
  }

  if (handState.tiltStreakCount >= 2) {
    const canTriggerTilt = (tiltDir !== handState.lastTiltTriggerDir) ||
                           (nowMs - handState.lastTiltTriggerTime > 520);
    if (canTriggerTilt) {
      handState.lastTiltTriggerDir = tiltDir;
      handState.lastTiltTriggerTime = nowMs;
      actions.push({ action: tiltDir < 0 ? "dodgeLeft" : "dodgeRight", meta: { angle: handState.tiltAngle } });
    }
  } else if (tiltDir === 0) {
    handState.lastTiltTriggerDir = 0;
  }

  const deg = Math.round(handState.tiltAngle);
  return {
    actions,
    result: {
      mode: "hand",
      label: GESTURE_KR[handState.rawGesture] || "대기 중",
      subLabel: `고개: ${deg > 0 ? "+" : ""}${deg}°`,
      score: handState.gestureScore,
      tiltAngle: handState.tiltAngle,
      meterValue: handState.tiltAngle,
      meterMax: 35,
      isGuarding: handState.confirmedGesture === "Closed_Fist",
      distanceOk: true
    },
    overlay: {
      mode: "hand",
      handLandmarks: handState.handLandmarks,
      eyePoints: handState.eyePoints,
      tiltAngle: handState.tiltAngle,
      tiltThreshold: handState.tiltThreshold,
      confirmed: handState.confirmedGesture !== "None"
    }
  };
}

self.onmessage = async (e) => {
  const msg = e.data;
  if (!msg) return;

  if (msg.type === "init") {
    try {
      if (msg.preset === "hand") await ensureHandModels();
      else {
        poseLogic.setPreset(msg.preset);
        await ensurePoseModels();
      }
      self.postMessage({ type: "ready", preset: msg.preset, delegate: activeDelegate });
    } catch (err) {
      self.postMessage({ type: "error", message: String(err?.message || err) });
    }
    return;
  }

  if (msg.type === "config") {
    if (msg.preset) poseLogic.setPreset(msg.preset);
    if (typeof msg.tiltThreshold === "number") {
      handState.tiltThreshold = msg.tiltThreshold;
      poseLogic.setSensitivityFromDegrees(msg.tiltThreshold);
    }
    if (msg.reset) {
      resetHandState();
      poseLogic.resetCalibration();
    }
    return;
  }

  if (msg.type === "frame") {
    const { bitmap, nowMs, preset } = msg;
    const t0 = performance.now();
    try {
      if (preset === "hand") {
        if (!handReady) await ensureHandModels();
        const out = processHandBitmap(bitmap, nowMs);
        self.postMessage({
          type: "result",
          ...out,
          aiMs: performance.now() - t0,
          delegate: activeDelegate
        });
      } else {
        if (!poseReady) await ensurePoseModels();
        let raw = null;
        try {
          const res = poseLandmarker.detectForVideo(bitmap, nowMs);
          if (res?.landmarks?.[0]) raw = res.landmarks[0];
        } catch { /* transient frame skip */ }

        const actions = [];
        const result = poseLogic.evaluateLandmarks(raw, nowMs, (action, meta) => {
          actions.push({ action, meta });
        });
        self.postMessage({
          type: "result",
          actions,
          result,
          overlay: {
            mode: preset,
            landmarks: poseLogic.landmarks,
            personDetected: poseLogic.personDetected,
            distanceOk: poseLogic.distanceOk,
            baseline: poseLogic.baseline,
            swayThreshold: poseLogic.swayThreshold,
            confirmed: poseLogic.confirmedAction !== "None",
            headLiftActive: poseLogic.headLiftActive
          },
          aiMs: performance.now() - t0,
          delegate: activeDelegate
        });
      }
    } catch (err) {
      self.postMessage({ type: "frameError", message: String(err?.message || err) });
    } finally {
      if (bitmap && typeof bitmap.close === "function") {
        try { bitmap.close(); } catch {}
      }
    }
  }
};
