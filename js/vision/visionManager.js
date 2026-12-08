/**
 * 통합 비전 매니저
 * - 한 손 모드 (hand): GestureRecognizer + FaceLandmarker
 * - 스탠드 상반신 1.2m (upper): PoseLandmarker (Upper Preset)
 * - 스탠드 전신 2.0m (full): PoseLandmarker (Full Preset)
 * 지연 로딩(Lazy load)으로 선택한 모델만 초기화해 모바일 발열·로딩 시간 최소화
 */

import { HandVisionProcessor } from "./handVision.js?v=2.6.0";
import { PoseVisionProcessor } from "./poseVision.js?v=2.6.0";

const TASKS_VISION_CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const TASKS_VISION_WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";

export const CAPTURE_PRESETS = {
  hand: {
    id: "hand",
    name: "한 손 모드",
    shortName: "한 손",
    distance: "근거리 0.5m",
    desc: "스마트폰을 들고 한 손 제스처(검지·브이·손바닥·주먹·엄지·🤟점프) + 고개 기울기로 플레이",
    standHud: false
  },
  upper: {
    id: "upper",
    name: "스탠드 상반신 (1.2m)",
    shortName: "상반신 1.2m",
    distance: "거치대 1.2m",
    desc: "1.2m 화면 내부 최적화: 한 팔 ㄱ자 훅(약), 한 팔 위 들기(강), 양팔 W자 '손들어!'(특수), X자 가드, 만세(필살), 좌우 스웨이(회피), 제자리 점프",
    standHud: true
  },
  full: {
    id: "full",
    name: "스탠드 전신 (2.0m)",
    shortName: "전신 2.0m",
    distance: "거치대 2.0m",
    desc: "2.0m 전신 최적화: 한 팔 ㄱ자/옆 훅(약), 다리 옆·위 킥(강), 양팔 W자/T자(특수), X자 가드, 만세(필살), 사이드스텝(회피), 제자리 점프",
    standHud: true
  }
};

export class VisionManager {
  constructor() {
    this.preset = "hand"; // hand | upper | full
    this.handProcessor = new HandVisionProcessor();
    this.poseProcessor = new PoseVisionProcessor();

    this.tasksModule = null;
    this.visionFileset = null;
    this.loading = false;

    this.stream = null;
    this.activeVideo = null;
    this.activeOverlay = null;
    this.running = false;
    this.cameraError = null;
    this.lastInferMs = 0;
    this.baseInferIntervalMs = 75; // ~13.3fps base -> silky 60fps game loop!
    this.inferIntervalMs = 75;     // Adapts upward automatically if device AI cost > 20ms
    this.lastVideoTime = -1;

    this.tiltThreshold = 15;

    this.onStatusChange = null;
    this.onFrameResult = null;
    this.onConfirmedAction = null;
  }

  setStatus(msg, isError = false) {
    if (this.onStatusChange) this.onStatusChange(msg, isError);
  }

  setTiltThreshold(deg) {
    this.tiltThreshold = deg;
    this.handProcessor.tiltThreshold = deg;
    this.poseProcessor.setSensitivityFromDegrees(deg);
  }

  calibratePoseCenter() {
    this.poseProcessor.calibrateCenter();
  }

  async setPreset(preset) {
    if (!CAPTURE_PRESETS[preset]) return;
    this.preset = preset;
    if (preset === "upper" || preset === "full") {
      this.poseProcessor.setPreset(preset);
    }
    this.resetStability();
    if (this.running) {
      await this.ensureCurrentModels();
    }
  }

  async ensureCurrentModels() {
    const needPose = this.preset === "upper" || this.preset === "full";
    if (!needPose && this.handProcessor.initialized) return true;
    if (needPose && this.poseProcessor.initialized) return true;

    if (this.loading) {
      while (this.loading) await new Promise(r => setTimeout(r, 80));
      return needPose ? this.poseProcessor.initialized : this.handProcessor.initialized;
    }

    this.loading = true;
    this.setStatus(
      needPose
        ? "PoseLandmarker 전신·상반신 AI 모델 로딩 중... (최초 1회 약 3~5초)"
        : "한 손 제스처·얼굴 AI 모델 로딩 중... (최초 1회 약 3~5초)"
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
      this.setStatus("");
      return true;
    } catch (err) {
      console.error("MediaPipe init error:", err);
      this.setStatus("AI 모델 로드 실패 (네트워크 확인) — 터치/키보드로 플레이 가능", true);
      return false;
    } finally {
      this.loading = false;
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
            width: { ideal: 320 },
            height: { ideal: 240 },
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
  }

  tick(nowMs) {
    if (!this.running || !this.activeVideo) return;
    if (nowMs - this.lastInferMs < this.inferIntervalMs) return;

    const video = this.activeVideo;
    if (video.readyState < 2 || video.videoWidth === 0) return;
    if (video.currentTime === this.lastVideoTime) return;

    const proc = (this.preset === "hand") ? this.handProcessor : this.poseProcessor;
    if (!proc.initialized) return;

    this.lastInferMs = nowMs;
    this.lastVideoTime = video.currentTime;

    const t0 = performance.now();
    const result = proc.processFrame(video, nowMs, this.onConfirmedAction);
    const inferCost = performance.now() - t0;

    // Adaptive inference budget guard: never starve 60fps rendering on slower devices!
    const targetInterval = Math.min(135, Math.max(this.baseInferIntervalMs, inferCost * 2.8));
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
    // Fast clientWidth/clientHeight at DPR 1 (zero forced layout thrash, 4x less fill cost)
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === 0 || h === 0) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);

    // Match CSS object-fit: cover transform so skeleton aligns 1:1 with video without distortion!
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
