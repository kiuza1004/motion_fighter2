/**
 * 통합 비전 매니저 (v3.0.0 — Web Worker 비동기 파이프라인 + 초경량 6포인트 FaceDetector + 자동 폴백)
 * - 기본: 전용 Web Worker(vision.worker.js)로 createImageBitmap Zero-Copy 전송 -> 메인 스레드 60fps 무중단!
 * - 폴백: 모듈 워커 미지원 구형 브라우저에서는 메인 스레드 시분할 추론으로 자동 전환
 */

import { HandVisionProcessor } from "./handVision.js?v=5.1.0";
import { PoseVisionProcessor } from "./poseVision.js?v=5.1.0";

const TASKS_VISION_CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const TASKS_VISION_WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";

export const CAPTURE_PRESETS = {
  hand: {
    id: "hand",
    name: "한 손 모드",
    shortName: "한 손",
    distance: "근거리 0.5m",
    desc: "스마트폰을 들고 한 손 제스처(검지·브이·손바닥·주먹·엄지·🤟점프) + 초경량 FaceDetector 고개 기울기",
    standHud: false
  },
  upper: {
    id: "upper",
    name: "스탠드 상반신 (1.2m)",
    shortName: "상반신 1.2m",
    distance: "거치대 1.2m",
    desc: "고인식·저피로 상반신 모드: 왼손 들기(약), 오른손 들기(강), 양손 장풍 모으기(특수), X자 가드, 만세(필살), 좌우 스웨이(회피), 고개 아래→위로 들기(점프)",
    standHud: true
  },
  full: {
    id: "full",
    name: "스탠드 전신 (2.0m)",
    shortName: "전신 2.0m",
    distance: "거치대 2.0m",
    desc: "전신 2.0m 피트니스 액션: 사이드 펀치(약), 다리 킥 전용(강), T자 기폭발(특수), 스쿼트 가드, ★스타 포즈(필살), 사이드 스텝(회피), 제자리 점프 + 실시간 칼로리 트래커!",
    standHud: true
  }
};

export class VisionManager {
  constructor() {
    this.preset = "hand"; // hand | upper | full
    this.handProcessor = new HandVisionProcessor();
    this.poseProcessor = new PoseVisionProcessor();

    // Web Worker state
    this.worker = null;
    this.useWorker = false;
    this.workerFailed = false;
    this._workerBusy = false;
    this._workerReadyPresets = new Set();
    this._initResolvers = new Map();

    // Main-thread fallback state
    this.tasksModule = null;
    this.visionFileset = null;
    this.loading = false;

    this.stream = null;
    this.activeVideo = null;
    this.activeOverlay = null;
    this.running = false;
    this.cameraError = null;
    this.lastInferMs = 0;
    this.baseInferIntervalMs = 68;
    this.inferIntervalMs = 68;
    this.lastVideoTime = -1;

    this.tiltThreshold = 15;
    this.lastAiMs = 0;
    this.activeDelegate = "대기";

    this.onStatusChange = null;
    this.onFrameResult = null;
    this.onConfirmedAction = null;
  }

  getPerfStats() {
    return {
      aiMs: this.lastAiMs,
      delegate: this.activeDelegate,
      isWorker: this.useWorker
    };
  }

  setStatus(msg, isError = false) {
    if (this.onStatusChange) this.onStatusChange(msg, isError);
  }

  setTiltThreshold(deg) {
    this.tiltThreshold = deg;
    this.handProcessor.tiltThreshold = deg;
    this.poseProcessor.setSensitivityFromDegrees(deg);
    if (this.useWorker && this.worker) {
      this.worker.postMessage({ type: "config", tiltThreshold: deg });
    }
  }

  calibratePoseCenter() {
    this.poseProcessor.calibrateCenter();
    if (this.useWorker && this.worker) {
      this.worker.postMessage({ type: "config", reset: true });
    }
  }

  async setPreset(preset) {
    const safePreset = CAPTURE_PRESETS[preset] ? preset : "upper";
    this.preset = safePreset;
    if (safePreset === "upper" || safePreset === "full") {
      this.poseProcessor.setPreset(safePreset);
    }
    this.lastVideoTime = -1;
    this.resetStability();
    if (this.useWorker && this.worker) {
      this.worker.postMessage({ type: "config", preset: safePreset, reset: true });
    }
    if (this.running) {
      await this.ensureCurrentModels();
    }
  }

  _trySpawnWorker() {
    if (this.worker || this.workerFailed) return !!this.worker;
    if (typeof Worker === "undefined" || typeof createImageBitmap !== "function") {
      this.workerFailed = true;
      return false;
    }

    try {
      const w = new Worker(new URL("./vision.worker.js?v=5.1.0", import.meta.url), { type: "module" });
      w.onmessage = (e) => this._handleWorkerMessage(e.data);
      w.onerror = (err) => {
        console.warn("Vision Web Worker error, falling back to main thread:", err);
        this._fallbackToMainThread();
      };
      this.worker = w;
      this.useWorker = true;
      return true;
    } catch (err) {
      console.warn("Module Web Worker unavailable, falling back to main thread:", err);
      this.workerFailed = true;
      return false;
    }
  }

  _fallbackToMainThread() {
    if (this.worker) {
      try { this.worker.terminate(); } catch {}
      this.worker = null;
    }
    this.useWorker = false;
    this.workerFailed = true;
    this._workerBusy = false;
    for (const [, res] of this._initResolvers) res(false);
    this._initResolvers.clear();
  }

  _handleWorkerMessage(msg) {
    if (!msg) return;
    if (msg.type === "ready") {
      this._workerReadyPresets.add(msg.preset);
      this.activeDelegate = msg.delegate || "Worker";
      const resolve = this._initResolvers.get(msg.preset);
      if (resolve) {
        this._initResolvers.delete(msg.preset);
        resolve(true);
      }
      return;
    }

    if (msg.type === "error") {
      console.warn("Worker model init failed, switching to main-thread fallback:", msg.message);
      this._fallbackToMainThread();
      return;
    }

    if (msg.type === "frameError") {
      this._workerBusy = false;
      return;
    }

    if (msg.type === "result") {
      this._workerBusy = false;
      this.lastAiMs = msg.aiMs ?? 0;
      if (msg.delegate) this.activeDelegate = msg.delegate;

      // Sync minimal overlay data to local drawer (zero heavy computation on main thread!)
      if (msg.overlay) {
        if (msg.overlay.mode === "hand") {
          this.handProcessor.handLandmarks = msg.overlay.handLandmarks;
          this.handProcessor.eyePoints = msg.overlay.eyePoints;
          this.handProcessor.tiltAngle = msg.overlay.tiltAngle;
          this.handProcessor.tiltThreshold = msg.overlay.tiltThreshold;
          this.handProcessor.confirmedGesture = msg.overlay.confirmed ? "Pointing_Up" : "None";
          this._drawOverlay(this.handProcessor);
        } else {
          this.poseProcessor.preset = msg.overlay.mode === "full" ? "full" : "upper";
          this.poseProcessor.landmarks = msg.overlay.landmarks;
          this.poseProcessor.personDetected = msg.overlay.personDetected;
          this.poseProcessor.distanceOk = msg.overlay.distanceOk;
          this.poseProcessor.baseline = msg.overlay.baseline;
          this.poseProcessor.swayThreshold = msg.overlay.swayThreshold;
          this.poseProcessor.confirmedAction = msg.overlay.confirmed ? "active" : "None";
          this.poseProcessor.headLiftActive = !!msg.overlay.headLiftActive;
          this._drawOverlay(this.poseProcessor);
        }
      }

      if (msg.actions && this.onConfirmedAction) {
        for (const item of msg.actions) {
          this.onConfirmedAction(item.action, item.meta);
        }
      }
      if (msg.result && this.onFrameResult) {
        this.onFrameResult(msg.result);
      }
    }
  }

  async ensureCurrentModels() {
    const presetKey = this.preset === "hand" ? "hand" : "pose";

    // 1. Try Non-Blocking Web Worker Path First!
    if (!this.workerFailed && this._trySpawnWorker()) {
      if (this._workerReadyPresets.has(this.preset) || (presetKey === "pose" && (this._workerReadyPresets.has("upper") || this._workerReadyPresets.has("full")))) {
        this.setStatus("");
        return true;
      }

      this.setStatus(
        presetKey === "pose"
          ? "백그라운드 워커에서 전신·상반신 AI 로딩 중..."
          : "백그라운드 워커에서 한 손·얼굴(초경량) AI 로딩 중..."
      );

      const ok = await new Promise((resolve) => {
        const timer = setTimeout(() => {
          this._initResolvers.delete(this.preset);
          resolve(false);
        }, 12000);
        this._initResolvers.set(this.preset, (success) => {
          clearTimeout(timer);
          resolve(success);
        });
        this.worker.postMessage({ type: "init", preset: this.preset });
      });

      if (ok) {
        this.worker.postMessage({ type: "config", preset: this.preset, tiltThreshold: this.tiltThreshold, reset: true });
        this.setStatus("");
        return true;
      }
      // If worker init timed out or failed -> gracefully fall through to main-thread fallback
      this._fallbackToMainThread();
    }

    // 2. Main-Thread Fallback (guaranteed compatibility on every browser)
    // Wait for any in-flight model load, then ALWAYS re-check the LATEST this.preset!
    // (Fixes critical bug where switching hand -> upper while hand was loading left PoseLandmarker uninitialized forever!)
    while (this.loading) {
      await new Promise(r => setTimeout(r, 80));
    }

    const needPose = this.preset === "upper" || this.preset === "full";
    if (!needPose && this.handProcessor.initialized) {
      this.setStatus("");
      return true;
    }
    if (needPose && this.poseProcessor.initialized) {
      this.setStatus("");
      return true;
    }

    this.loading = true;
    this.setStatus(
      needPose
        ? "PoseLandmarker 상반신 AI 모델 로딩 중... (최초 1회 약 3~5초)"
        : "한 손 제스처·FaceDetector AI 모델 로딩 중... (최초 1회 약 3~5초)"
    );

    try {
      if (!this.tasksModule) {
        this.tasksModule = await import(TASKS_VISION_CDN);
      }
      if (!this.visionFileset) {
        this.visionFileset = await this.tasksModule.FilesetResolver.forVisionTasks(TASKS_VISION_WASM);
      }
      if (needPose) {
        await this.poseProcessor.init(this.visionFileset, this.tasksModule);
      } else {
        await this.handProcessor.init(this.visionFileset, this.tasksModule);
      }
      this.activeDelegate = "Main-Fallback";
      this.setStatus("");
      return true;
    } catch (err) {
      console.error("MediaPipe init error:", err);
      this.setStatus("AI 모델 로드 실패 (네트워크 확인) — 터치/키보드로 플레이 가능", true);
      return false;
    } finally {
      this.loading = false;
      // If user switched presets AGAIN while this load was in progress, immediately chain-load the new preset!
      const stillNeedsPose = this.preset !== "hand";
      if ((stillNeedsPose && !this.poseProcessor.initialized) || (!stillNeedsPose && !this.handProcessor.initialized)) {
        if (this.running) setTimeout(() => this.ensureCurrentModels(), 0);
      }
    }
  }

  async startCamera(videoEl, overlayCanvas) {
    this.activeVideo = videoEl;
    this.activeOverlay = overlayCanvas;
    this.cameraError = null;

    if (!navigator.mediaDevices?.getUserMedia) {
      this.cameraError = "카메라 API 미지원 환경 (HTTPS 필요). 터치/키보드로 플레이하세요.";
      this.setStatus(this.cameraError, true);
      return false;
    }

    try {
      if (!this.stream) {
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 480 },
            height: { ideal: 360 },
            frameRate: { ideal: 24, max: 30 }
          },
          audio: false
        });
      }
      if (videoEl.srcObject !== this.stream) {
        videoEl.srcObject = this.stream;
      }
      this.lastVideoTime = -1;
      await videoEl.play().catch(() => {});
      this.running = true;
      this.resetStability();
      if (this.preset !== "hand") {
        this.poseProcessor.resetCalibration();
      }
      await this.ensureCurrentModels();
      return true;
    } catch (err) {
      console.error("Camera error:", err);
      this.cameraError = "카메라 권한이 거부되었거나 장치가 없습니다. 터치/키보드로 플레이하세요.";
      this.setStatus(this.cameraError, true);
      return false;
    }
  }

  stopInferenceOnly() {
    this.running = false;
    this._workerBusy = false;
    this.resetStability();
    if (this.activeOverlay) {
      const ctx = this.activeOverlay.getContext("2d");
      ctx.clearRect(0, 0, this.activeOverlay.width, this.activeOverlay.height);
    }
  }

  stopCameraCompletely() {
    this.stopInferenceOnly();
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
    if (this.activeVideo) {
      this.activeVideo.srcObject = null;
    }
  }

  resetStability() {
    this.handProcessor.resetStability();
    this.poseProcessor.resetStability();
    if (this.useWorker && this.worker) {
      this.worker.postMessage({ type: "config", reset: true });
    }
  }

  tick(nowMs) {
    if (!this.running || !this.activeVideo) return;
    if (nowMs - this.lastInferMs < this.inferIntervalMs) return;

    const video = this.activeVideo;
    if (video.readyState < 2 || video.videoWidth === 0) return;
    if (video.currentTime === this.lastVideoTime) return;

    // 1. Non-Blocking Web Worker Dispatch (< 0.5ms on main thread!)
    if (this.useWorker && this.worker) {
      const ready = this.preset === "hand"
        ? this._workerReadyPresets.has("hand")
        : (this._workerReadyPresets.has("upper") || this._workerReadyPresets.has("full"));
      if (!ready || this._workerBusy) return;

      this._workerBusy = true;
      this.lastInferMs = nowMs;
      this.lastVideoTime = video.currentTime;

      createImageBitmap(video).then((bitmap) => {
        if (!this.running || !this.worker) {
          bitmap.close();
          this._workerBusy = false;
          return;
        }
        this.worker.postMessage(
          { type: "frame", bitmap, nowMs: Math.round(nowMs), preset: this.preset },
          [bitmap]
        );
      }).catch(() => {
        this._workerBusy = false;
      });
      return;
    }

    // 2. Main-Thread Fallback Path
    const proc = (this.preset === "hand") ? this.handProcessor : this.poseProcessor;
    if (!proc.initialized) {
      if (!this.loading) this.ensureCurrentModels();
      return;
    }

    this.lastInferMs = nowMs;
    this.lastVideoTime = video.currentTime;

    const t0 = performance.now();
    const result = proc.processFrame(video, Math.round(nowMs), this.onConfirmedAction);
    const inferCost = performance.now() - t0;
    this.lastAiMs = inferCost;

    const targetInterval = Math.min(140, Math.max(this.baseInferIntervalMs, inferCost * 2.8));
    this.inferIntervalMs = this.inferIntervalMs * 0.75 + targetInterval * 0.25;

    this._drawOverlay(proc);
    if (result && this.onFrameResult) {
      this.onFrameResult(result);
    }
  }

  _drawOverlay(proc) {
    const canvas = this.activeOverlay;
    const video = this.activeVideo;
    if (!canvas) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === 0 || h === 0) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    if (video && video.videoWidth > 0 && video.videoHeight > 0) {
      const videoAspect = video.videoWidth / video.videoHeight;
      const boxAspect = w / h;
      let drawW = w, drawH = h, ox = 0, oy = 0;
      if (boxAspect > videoAspect) {
        drawW = w;
        drawH = w / videoAspect;
        oy = (h - drawH) * 0.5;
      } else {
        drawH = h;
        drawW = h * videoAspect;
        ox = (w - drawW) * 0.5;
      }
      ctx.translate(ox, oy);
      proc.drawOverlay(ctx, drawW, drawH);
    } else {
      proc.drawOverlay(ctx, w, h);
    }
    ctx.restore();
  }
}
