/**
 * 전투 동영상 녹화·다시보기·다운로드·공유 엔진 (v4.0.0 — 비용 0원, 100% 브라우저 네이티브)
 * - Canvas.captureStream(30) + SoundEngine MediaStreamAudioDestination 합성 녹화
 * - MP4(Safari/신규 Chrome) 또는 WebM(Chrome/Edge/Android) 자동 최적 코덱 선택
 * - 녹화 종료 시 즉시 다시보기 Blob URL 생성, 파일 저장 및 Web Share API(지인 공유) 지원
 */

export class MatchRecorder {
  constructor(canvas, soundEngine) {
    this.canvas = canvas;
    this.soundEngine = soundEngine;
    this.recorder = null;
    this.chunks = [];
    this.recording = false;
    this.startTimeMs = 0;
    this.lastBlob = null;
    this.lastUrl = null;
    this.lastMime = "video/webm";
    this.lastExt = "webm";
    this.autoRecord = true; // Auto-record matches by default so players can always replay & share!
  }

  isSupported() {
    return typeof MediaRecorder !== "undefined" &&
           this.canvas &&
           typeof this.canvas.captureStream === "function";
  }

  _pickMimeType() {
    const candidates = [
      { mime: "video/mp4;codecs=avc1,mp4a.40.2", ext: "mp4" },
      { mime: "video/mp4", ext: "mp4" },
      { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
      { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
      { mime: "video/webm", ext: "webm" }
    ];
    for (const c of candidates) {
      if (MediaRecorder.isTypeSupported(c.mime)) return c;
    }
    return { mime: "", ext: "webm" };
  }

  start() {
    if (this.recording || !this.isSupported()) return false;
    try {
      const videoStream = this.canvas.captureStream(30);
      const tracks = [...videoStream.getVideoTracks()];
      const audioStream = this.soundEngine?.getRecordAudioStream?.();
      if (audioStream) {
        tracks.push(...audioStream.getAudioTracks());
      }
      const combined = new MediaStream(tracks);
      const picked = this._pickMimeType();
      this.lastMime = picked.mime || "video/webm";
      this.lastExt = picked.ext;

      const options = picked.mime
        ? { mimeType: picked.mime, videoBitsPerSecond: 2_200_000 }
        : { videoBitsPerSecond: 2_200_000 };

      this.chunks = [];
      this.recorder = new MediaRecorder(combined, options);
      this.recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this.chunks.push(e.data);
      };
      this.recorder.start(500);
      this.recording = true;
      this.startTimeMs = performance.now();
      return true;
    } catch (err) {
      console.warn("MatchRecorder start failed:", err);
      this.recording = false;
      return false;
    }
  }

  stop() {
    if (!this.recording || !this.recorder) {
      return Promise.resolve(this.getLastRecording());
    }
    return new Promise((resolve) => {
      const rec = this.recorder;
      rec.onstop = () => {
        this.recording = false;
        if (this.lastUrl) {
          try { URL.revokeObjectURL(this.lastUrl); } catch {}
        }
        if (this.chunks.length > 0) {
          this.lastBlob = new Blob(this.chunks, { type: this.lastMime });
          this.lastUrl = URL.createObjectURL(this.lastBlob);
        }
        this.recorder = null;
        resolve(this.getLastRecording());
      };
      try {
        rec.stop();
      } catch {
        this.recording = false;
        resolve(this.getLastRecording());
      }
    });
  }

  getElapsedLabel() {
    if (!this.recording) return "";
    const sec = Math.max(0, Math.floor((performance.now() - this.startTimeMs) / 1000));
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  getLastRecording() {
    return this.lastBlob && this.lastUrl
      ? { blob: this.lastBlob, url: this.lastUrl, ext: this.lastExt, mime: this.lastMime }
      : null;
  }

  _buildFilename() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
    return `motion_fighter2_${stamp}.${this.lastExt}`;
  }

  download() {
    if (!this.lastUrl) return false;
    const a = document.createElement("a");
    a.href = this.lastUrl;
    a.download = this._buildFilename();
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  }

  async share(summaryText = "MOTION FIGHTER 2 대전 리플레이 영상!") {
    if (!this.lastBlob) return { shared: false, reason: "no_video" };
    const filename = this._buildFilename();
    try {
      const file = new File([this.lastBlob], filename, { type: this.lastMime });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: "MOTION FIGHTER 2 리플레이",
          text: summaryText,
          files: [file]
        });
        return { shared: true };
      }
    } catch (err) {
      if (err?.name === "AbortError") return { shared: false, reason: "cancelled" };
    }
    // Fallback: download file directly so user can send it via messenger/KakaoTalk!
    this.download();
    return { shared: false, reason: "downloaded_fallback" };
  }
}
