/**
 * Web Audio API Synthesized SFX Engine (Zero external audio files)
 * 기존 motion_fighter1 SFX + 6종 캐릭터 전용 사운드(포효, 발톱, 낙뢰, 부메랑, 어퍼컷 등) 확장
 */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._sharedNoise = null; // Pre-allocated 1s noise buffer (zero per-hit GC!)
    this._masterGain = null;
    this._recordDest = null;  // MediaStreamDestination for Match Video Recording!
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this._masterGain = this.ctx.createGain();
        this._masterGain.connect(this.ctx.destination);
        if (typeof this.ctx.createMediaStreamDestination === "function") {
          this._recordDest = this.ctx.createMediaStreamDestination();
          this._masterGain.connect(this._recordDest);
        }
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this._sharedNoise) {
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * 1.0));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this._sharedNoise = buf;
    }
  }

  getRecordAudioStream() {
    this.unlock();
    return this._recordDest ? this._recordDest.stream : null;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _noiseBuffer(durationSec) {
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * durationSec));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  play(type) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const playTone = (freqStart, freqEnd, dur, wave = "sine", vol = 0.22, delay = 0) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + delay + dur);
      gain.gain.setValueAtTime(vol, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(this._masterGain || this.ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.015);
    };

    const playNoise = (dur, filterFreq, vol = 0.2, delay = 0) => {
      if (!this._sharedNoise) this.unlock();
      if (!this._sharedNoise) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this._sharedNoise;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(filterFreq, now + delay);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this._masterGain || this.ctx.destination);
      src.start(now + delay, 0, Math.min(dur + 0.02, 0.98));
    };

    switch (type) {
      case "whoosh":
        playNoise(0.11, 1200, 0.14);
        playTone(320, 140, 0.09, "triangle", 0.09);
        break;
      case "punchFast":
        playNoise(0.08, 1700, 0.15);
        playTone(260, 110, 0.07, "square", 0.12);
        playNoise(0.08, 1850, 0.14, 0.07);
        break;
      case "punchHeavy":
      case "uppercut":
        playTone(140, 420, 0.14, "sawtooth", 0.2);
        playNoise(0.14, 900, 0.22);
        break;
      case "kickWhoosh":
      case "spinKick":
        playNoise(0.16, 1500, 0.18);
        playTone(460, 160, 0.15, "triangle", 0.13);
        break;
      case "windSlash":
        playNoise(0.22, 2400, 0.18);
        playTone(680, 260, 0.22, "sine", 0.14);
        break;
      case "magicSpark":
        playTone(720, 1280, 0.12, "sine", 0.18);
        playTone(980, 520, 0.14, "triangle", 0.12, 0.04);
        break;
      case "thunder":
        playNoise(0.28, 1100, 0.28);
        playTone(880, 90, 0.26, "sawtooth", 0.2);
        break;
      case "fireball":
        playNoise(0.26, 750, 0.22);
        playTone(260, 120, 0.22, "sawtooth", 0.18);
        break;
      case "tailKick":
        playTone(160, 380, 0.11, "triangle", 0.2);
        playNoise(0.15, 1100, 0.22, 0.04);
        break;
      case "boomerang":
        playTone(420, 620, 0.1, "sine", 0.14);
        playTone(620, 420, 0.1, "sine", 0.14, 0.1);
        playNoise(0.18, 2100, 0.12);
        break;
      case "clawSlash":
        playNoise(0.12, 2800, 0.22);
        playTone(920, 240, 0.11, "sawtooth", 0.14);
        break;
      case "roarShort":
        playTone(180, 85, 0.22, "sawtooth", 0.22);
        playNoise(0.2, 600, 0.18);
        break;
      case "roar":
        playTone(210, 72, 0.34, "sawtooth", 0.26);
        playTone(150, 55, 0.34, "square", 0.16, 0.03);
        playNoise(0.32, 520, 0.22);
        break;
      case "hitLight":
        playTone(180, 55, 0.11, "square", 0.24);
        playNoise(0.09, 1600, 0.25);
        break;
      case "hitHeavy":
        playTone(140, 35, 0.2, "sawtooth", 0.32);
        playNoise(0.16, 950, 0.32);
        break;
      case "guard":
        playTone(260, 110, 0.1, "triangle", 0.24);
        playNoise(0.07, 2200, 0.14);
        break;
      case "justGuard":
        playTone(880, 1320, 0.12, "sine", 0.26);
        playTone(1320, 1760, 0.22, "triangle", 0.22, 0.05);
        break;
      case "dodge":
        playNoise(0.14, 1900, 0.14);
        playTone(420, 740, 0.12, "sine", 0.1);
        break;
      case "jump":
        playTone(230, 620, 0.15, "sine", 0.18);
        playNoise(0.10, 1500, 0.10);
        break;
      case "blink":
        playTone(960, 1620, 0.11, "sine", 0.16);
        playTone(620, 1240, 0.11, "triangle", 0.12, 0.04);
        break;
      case "perfectDodge":
        playTone(523, 1046, 0.18, "sine", 0.24);
        playTone(784, 1568, 0.24, "triangle", 0.2, 0.06);
        break;
      case "hadoken":
        playTone(220, 620, 0.16, "sawtooth", 0.16);
        playTone(440, 160, 0.24, "sine", 0.18, 0.08);
        playNoise(0.22, 1400, 0.16);
        break;
      case "super":
      case "superRush":
      case "superWind":
      case "superMeteor":
      case "superStomp":
      case "superRoar":
        playTone(110, 660, 0.32, "sawtooth", 0.25);
        playTone(220, 880, 0.38, "square", 0.18, 0.08);
        playNoise(0.45, 900, 0.28, 0.1);
        if (type === "superRoar") {
          playTone(190, 58, 0.45, "sawtooth", 0.28, 0.12);
        } else if (type === "superMeteor") {
          playNoise(0.4, 480, 0.26, 0.2);
        }
        break;
      case "telegraph":
        playTone(620, 860, 0.11, "triangle", 0.12);
        break;
      case "checkOk":
        playTone(523, 523, 0.09, "sine", 0.2);
        playTone(659, 659, 0.09, "sine", 0.2, 0.08);
        playTone(784, 1046, 0.18, "triangle", 0.22, 0.16);
        break;
      case "fight":
        playTone(330, 440, 0.12, "sawtooth", 0.22);
        playTone(440, 660, 0.28, "square", 0.22, 0.12);
        break;
      case "ko":
        playTone(260, 48, 0.55, "sawtooth", 0.34);
        playNoise(0.4, 700, 0.3);
        break;
    }
  }
}
