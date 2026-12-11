/**
 * MOTION FIGHTER 2 — Smartphone IMU Motion Controller Engine (v6.1.0)
 * - 비용 0원, 100% 브라우저 네이티브 DeviceMotionEvent + DeviceOrientationEvent 활용
 * - 45ms Peak-Capture Window로 약공격(jab) vs 강공격(kick) vs 점프(jump)를 오발 없이 정밀 분류
 * - 중력 벡터 투영(World-Up Projection)으로 폰 파지 각도·Android/iOS 부호 차이에 무관하게 점프 감지
 * - 220ms 백스윙(반동) 차단 락아웃 + 가드 홀드 중 센서 잠금 + 히스테리시스 기울기 회피
 */

const ACTION_KR = {
  jab: "👊 직선 잽 (약공격)",
  kick: "🥊 파워 훅 (강공격)",
  hadoken: "🌀 장풍 밀기 (특수기)",
  super: "🔥 하늘 초필살기!",
  jump: "⬆ 점프!",
  dodgeLeft: "⬅ 좌 위빙 회피",
  dodgeRight: "➡ 우 위빙 회피",
  guard: "🛡 오토 가드 중"
};

function wrapAngleDelta(deg) {
  let d = deg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

export class ImuController {
  constructor() {
    this.active = false;
    this.sensorEnabled = true;
    this.style = "snap"; // "snap" (간편 스냅+버튼) | "real" (🥊 리얼 격투 모션 모방)
    this.superReady = false; // Synced from TV (true when superGauge >= 100 or testing super)
    this.permissionState = "unknown"; // unknown | granted | denied | unsupported
    this.hasMotionData = false;
    this.hasOrientData = false;

    // Sensitivity multiplier: 0.65 (less sensitive) ~ 1.45 (more sensitive), default 1.0
    this.sensitivity = 1.0;

    // Adaptive gravity vector (proper acceleration at rest points World-UP)
    this.grav = { x: 0, y: 9.81, z: 0, ready: false };

    // Neutral orientation baseline for tilt-dodge & real boxing posture
    this.baseRoll = null;
    this.basePitch = null;
    this.livePitch = 45;
    this.liveFlatScore = 0; // |u_z| (1.0 = phone flat/horizontal for palm hadoken)
    this.calibSamples = [];
    this.CALIB_NEEDED = 6;

    // Real-mode Auto-Guard (raise fist vertically in front of face)
    this.autoGuardActive = false;
    this._guardCandidateSinceMs = 0;
    this.AUTO_GUARD_HOLD_MS = 140;

    // Live telemetry for UI meter
    this.liveMag = 0;
    this.liveGyro = 0;
    this.liveRelRoll = 0;
    this.liveUpAcc = 0;
    this.livePosture = "ready"; // ready | guard | flatPalm | superReady
    this.lastActionLabel = "대기 중 — 폰을 쥐고 격투 자세를 취하세요";

    // Peak-capture & anti-backswing state
    this.PEAK_WINDOW_MS = 46;
    this.LOCKOUT_MS = 220;
    this.TILT_SUPPRESS_AFTER_SWING_MS = 140;
    this.DODGE_COOLDOWN_MS = 280;

    this.guardLocked = false;
    this.specialModifier = false;

    this._resetDetectors();

    this.onAction = null;       // (action, meta) => void
    this.onAutoGuard = null;    // (active: boolean) => void
    this.onTelemetry = null;    // (info) => void
    this.onStatusChange = null; // (msg, isError) => void

    this._boundMotion = (e) => this._handleDeviceMotion(e);
    this._boundOrient = (e) => this._handleDeviceOrientation(e);
  }

  _resetDetectors() {
    this._peakOpen = false;
    this._peakStartMs = 0;
    this._peakMag = 0;
    this._peakUp = 0;
    this._peakHoriz = 0;
    this._peakGyro = 0;
    this._peakFlatScore = 0;
    this._lockoutUntilMs = 0;
    this._tiltSuppressUntilMs = 0;
    this._tiltArmed = true;
    this._lastDodgeMs = -9999;
    this._guardCandidateSinceMs = 0;
    this._setAutoGuard(false);
  }

  setStyle(style) {
    this.style = style === "real" ? "real" : "snap";
    this._guardCandidateSinceMs = 0;
    if (this.style !== "real") {
      this._setAutoGuard(false);
    }
    this._emitTelemetry();
  }

  setSuperReady(ready) {
    this.superReady = !!ready;
    this._emitTelemetry();
  }

  _setAutoGuard(next) {
    const flag = !!next;
    if (this.autoGuardActive === flag) return;
    this.autoGuardActive = flag;
    if (flag) {
      this.lastActionLabel = "🛡 복싱 오토 가드 ON!";
      this.vibrate("guard");
    }
    this.onAutoGuard?.(flag);
  }

  getThresholds() {
    // Higher sensitivity => lower thresholds
    const inv = 1 / Math.max(0.55, Math.min(1.6, this.sensitivity));
    return {
      jabAcc: 10.5 * inv,       // m/s² crisp straight jab / wrist snap
      kickAcc: 19.5 * inv,      // m/s² heavy power swing
      hadokenAcc: 11.0 * inv,   // m/s² flat-palm forward hadoken push
      jumpUpAcc: 12.2 * inv,    // m/s² upward vertical lift / hop
      superUpAcc: 13.5 * inv,   // m/s² sky-uppercut super when gauge=100%
      gyroJab: 245 * inv,       // deg/s wrist twist/snap (snap mode)
      gyroHook: 315 * inv,      // deg/s rotational boxing hook (real mode)
      gyroKick: 450 * inv,      // deg/s fast wide slash (snap mode)
      tiltDeg: Math.max(15, Math.min(36, Math.round(24 * inv)))
    };
  }

  setSensitivity(mult) {
    this.sensitivity = Math.max(0.65, Math.min(1.45, Number(mult) || 1.0));
  }

  setSensorEnabled(enabled) {
    this.sensorEnabled = !!enabled;
    if (!this.sensorEnabled) {
      this._peakOpen = false;
    }
  }

  setGuardLock(locked) {
    this.guardLocked = !!locked;
    if (this.guardLocked) {
      // Cancel any pending motion peak while guarding so guard never breaks accidentally
      this._peakOpen = false;
    }
  }

  setSpecialModifier(held) {
    this.specialModifier = !!held;
  }

  calibrate() {
    this.baseRoll = null;
    this.basePitch = null;
    this.calibSamples = [];
    this.grav.ready = false;
    this._tiltArmed = true;
    this.lastActionLabel = "📐 영점 재측정 중...";
    this._emitTelemetry();
  }

  isSupported() {
    return typeof window !== "undefined" &&
      ("DeviceMotionEvent" in window || "DeviceOrientationEvent" in window);
  }

  needsExplicitPermission() {
    if (typeof window === "undefined") return false;
    const dm = window.DeviceMotionEvent;
    const doEv = window.DeviceOrientationEvent;
    return (dm && typeof dm.requestPermission === "function") ||
           (doEv && typeof doEv.requestPermission === "function");
  }

  async requestPermissionAndStart() {
    if (!this.isSupported()) {
      this.permissionState = "unsupported";
      this.onStatusChange?.("센서 미지원 환경(PC 등) — 대형 터치/키보드 컨트롤러로 사용 가능합니다.", false);
      return { ok: false, reason: "unsupported" };
    }

    try {
      if (window.DeviceMotionEvent && typeof window.DeviceMotionEvent.requestPermission === "function") {
        const res = await window.DeviceMotionEvent.requestPermission();
        if (res !== "granted") {
          this.permissionState = "denied";
          this.onStatusChange?.("모션 센서 권한이 거부되었습니다. 브라우저 설정에서 허용하거나 버튼으로 조작하세요.", true);
          return { ok: false, reason: "denied" };
        }
      }
      if (window.DeviceOrientationEvent && typeof window.DeviceOrientationEvent.requestPermission === "function") {
        try {
          await window.DeviceOrientationEvent.requestPermission();
        } catch {
          // Orientation permission optional if motion already granted
        }
      }
      this.permissionState = "granted";
      this.start();
      return { ok: true, reason: "granted" };
    } catch (err) {
      console.warn("IMU permission error:", err);
      this.permissionState = "denied";
      this.onStatusChange?.("센서 권한 요청에 실패했습니다 (HTTPS 환경 및 사용자 터치 필요).", true);
      return { ok: false, reason: "error" };
    }
  }

  start() {
    if (this.active || typeof window === "undefined") return;
    this.active = true;
    this.hasMotionData = false;
    this.hasOrientData = false;
    this._resetDetectors();
    this.calibrate();
    window.addEventListener("devicemotion", this._boundMotion, { passive: true });
    window.addEventListener("deviceorientation", this._boundOrient, { passive: true });
    this.onStatusChange?.("📡 움직임 센서 활성화됨! 손목 스냅·기울기로 조작하세요.", false);
  }

  stop() {
    if (!this.active || typeof window === "undefined") return;
    this.active = false;
    window.removeEventListener("devicemotion", this._boundMotion);
    window.removeEventListener("deviceorientation", this._boundOrient);
    this._resetDetectors();
  }

  _getScreenAngle() {
    if (typeof window === "undefined") return 0;
    if (window.screen?.orientation && typeof window.screen.orientation.angle === "number") {
      return window.screen.orientation.angle;
    }
    if (typeof window.orientation === "number") return window.orientation;
    return 0;
  }

  _handleDeviceMotion(event) {
    if (!this.active) return;
    const nowMs = performance.now();
    const acc = event.acceleration;
    const accG = event.accelerationIncludingGravity;
    const rot = event.rotationRate;

    const sample = {
      ax: acc && typeof acc.x === "number" ? acc.x : null,
      ay: acc && typeof acc.y === "number" ? acc.y : null,
      az: acc && typeof acc.z === "number" ? acc.z : null,
      gx: accG && typeof accG.x === "number" ? accG.x : null,
      gy: accG && typeof accG.y === "number" ? accG.y : null,
      gz: accG && typeof accG.z === "number" ? accG.z : null,
      rotAlpha: rot && typeof rot.alpha === "number" ? rot.alpha : 0,
      rotBeta: rot && typeof rot.beta === "number" ? rot.beta : 0,
      rotGamma: rot && typeof rot.gamma === "number" ? rot.gamma : 0
    };

    if (sample.ax !== null || sample.gx !== null) {
      this.hasMotionData = true;
    }
    this.processMotionSample(sample, nowMs);
  }

  _handleDeviceOrientation(event) {
    if (!this.active) return;
    if (typeof event.gamma !== "number" || typeof event.beta !== "number") return;
    this.hasOrientData = true;
    this.processOrientationSample(
      { beta: event.beta, gamma: event.gamma, angle: this._getScreenAngle() },
      performance.now()
    );
  }

  /**
   * Pure deterministic accelerometer + gyroscope evaluator (unit-testable in Node!)
   * Returns confirmed action string or null.
   */
  processMotionSample(sample, nowMs) {
    // 1. Update adaptive gravity estimate (World-UP direction) whenever accIncludingGravity exists
    const hasAccG = sample.gx !== null && sample.gy !== null && sample.gz !== null;
    if (hasAccG) {
      if (!this.grav.ready) {
        this.grav.x = sample.gx;
        this.grav.y = sample.gy;
        this.grav.z = sample.gz;
        this.grav.ready = true;
      } else {
        // Only adapt gravity slowly when acceleration magnitude is near 1g so swings don't corrupt gravity!
        const gMag = Math.hypot(sample.gx, sample.gy, sample.gz);
        const alpha = (gMag > 7.2 && gMag < 12.6) ? 0.14 : 0.03;
        this.grav.x = (1 - alpha) * this.grav.x + alpha * sample.gx;
        this.grav.y = (1 - alpha) * this.grav.y + alpha * sample.gy;
        this.grav.z = (1 - alpha) * this.grav.z + alpha * sample.gz;
      }
    }

    // 2. Obtain linear acceleration (prefer hardware sensor fusion, fallback to high-pass filter)
    const hasLin = sample.ax !== null && sample.ay !== null && sample.az !== null;
    let lx = 0, ly = 0, lz = 0;
    if (hasLin) {
      lx = sample.ax;
      ly = sample.ay;
      lz = sample.az;
    } else if (hasAccG) {
      lx = sample.gx - this.grav.x;
      ly = sample.gy - this.grav.y;
      lz = sample.gz - this.grav.z;
    }

    const mag = Math.hypot(lx, ly, lz);
    const gyroMag = Math.hypot(sample.rotAlpha || 0, sample.rotBeta || 0, sample.rotGamma || 0);

    // Project linear acc onto World-UP unit vector (invariant to grip orientation & Android/iOS sign!)
    const gravNorm = Math.hypot(this.grav.x, this.grav.y, this.grav.z);
    let ux = 0, uy = 1, uz = 0;
    if (this.grav.ready && gravNorm > 2.0) {
      ux = this.grav.x / gravNorm;
      uy = this.grav.y / gravNorm;
      uz = this.grav.z / gravNorm;
    }
    const upAcc = lx * ux + ly * uy + lz * uz;
    const horizAcc = Math.sqrt(Math.max(0, mag * mag - upAcc * upAcc));

    // Flat-palm score (|uz| ~ 1 when phone is held flat/horizontal for Hadoken push!)
    // Upright score (|uy| ~ 1 when fist/phone is raised vertically in front of face for Auto-Guard!)
    const flatScore = this.grav.ready ? Math.abs(uz) : (Math.abs(this.livePitch) < 35 ? 0.88 : 0.25);
    const uprightScore = this.grav.ready ? Math.abs(uy) : (this.livePitch >= 66 ? 0.92 : 0.5);

    this.liveMag = mag;
    this.liveGyro = gyroMag;
    this.liveUpAcc = upAcc;
    this.liveFlatScore = flatScore;

    if (!this.sensorEnabled || this.guardLocked) {
      this._peakOpen = false;
      this._guardCandidateSinceMs = 0;
      if (!this.sensorEnabled) this._setAutoGuard(false);
      this._emitTelemetry();
      return null;
    }

    const th = this.getThresholds();

    // Real Fighting Mode: Live posture evaluation & Auto-Guard (raise fist upright in front of face!)
    if (this.style === "real") {
      const pitchRaised = this.basePitch !== null
        ? (this.livePitch >= 66 && this.livePitch <= 122 && (this.livePitch - this.basePitch >= 15 || this.basePitch < 54))
        : (uprightScore >= 0.89 && this.livePitch >= 68);
      const isCalm = mag < 5.8 && gyroMag < 105 && nowMs >= this._lockoutUntilMs;

      if (pitchRaised && isCalm) {
        if (this._guardCandidateSinceMs === 0) this._guardCandidateSinceMs = nowMs;
        if (nowMs - this._guardCandidateSinceMs >= this.AUTO_GUARD_HOLD_MS) {
          this._setAutoGuard(true);
        }
      } else {
        this._guardCandidateSinceMs = 0;
        // Release auto-guard cleanly when hand drops OR immediately when launching an attack!
        const droppedHand = !pitchRaised && (this.basePitch !== null ? this.livePitch < 58 : uprightScore < 0.78);
        const launchingAttack = mag >= th.jabAcc * 0.92 || gyroMag >= th.gyroHook * 0.85 || upAcc >= th.jumpUpAcc * 0.92;
        if (this.autoGuardActive && (droppedHand || launchingAttack)) {
          this._setAutoGuard(false);
        }
      }

      this.livePosture = this.autoGuardActive
        ? "guard"
        : (this.superReady ? "superReady" : (flatScore >= 0.72 && uprightScore < 0.68 ? "flatPalm" : "ready"));
    } else {
      this.livePosture = this.superReady ? "superReady" : "ready";
    }

    // Anti-backswing refractory lockout
    if (nowMs < this._lockoutUntilMs) {
      this._emitTelemetry();
      return null;
    }

    let firedAction = null;

    // 3. Peak-Capture Window (46ms): avoids firing `jab` prematurely at the start of a strong `kick`/`hook`/`jump`!
    const crossedTrigger = this.style === "real"
      ? (mag >= th.jabAcc || gyroMag >= th.gyroHook || upAcc >= th.jumpUpAcc)
      : (mag >= th.jabAcc || gyroMag >= th.gyroJab || upAcc >= th.jumpUpAcc);
    if (!this._peakOpen && crossedTrigger) {
      this._peakOpen = true;
      this._peakStartMs = nowMs;
      this._peakMag = mag;
      this._peakUp = upAcc;
      this._peakHoriz = horizAcc;
      this._peakGyro = gyroMag;
      this._peakFlatScore = flatScore;
    } else if (this._peakOpen) {
      if (mag > this._peakMag) this._peakMag = mag;
      if (upAcc > this._peakUp) this._peakUp = upAcc;
      if (horizAcc > this._peakHoriz) this._peakHoriz = horizAcc;
      if (gyroMag > this._peakGyro) this._peakGyro = gyroMag;
      if (flatScore > this._peakFlatScore) this._peakFlatScore = flatScore;
    }

    if (this._peakOpen) {
      const elapsed = nowMs - this._peakStartMs;
      const immediateHeavy = this.style === "snap" && this._peakMag >= th.kickAcc * 1.15 && this._peakUp < this._peakHoriz;
      if (elapsed >= this.PEAK_WINDOW_MS || immediateHeavy) {
        firedAction = this._classifyPeak(th);
        this._peakOpen = false;
        if (firedAction) {
          if (this.autoGuardActive) this._setAutoGuard(false);
          this._lockoutUntilMs = nowMs + this.LOCKOUT_MS;
          this._tiltSuppressUntilMs = nowMs + this.TILT_SUPPRESS_AFTER_SWING_MS;
          this._fire(firedAction, {
            source: "imu",
            style: this.style,
            peakMag: Number(this._peakMag.toFixed(1)),
            peakGyro: Math.round(this._peakGyro)
          });
        }
      }
    }

    this._emitTelemetry();
    return firedAction;
  }

  _classifyPeak(th) {
    // Holding the special thumb modifier turns ANY crisp snap into `hadoken` (zero confusion!)
    if (this.specialModifier) {
      return "hadoken";
    }

    if (this.style === "real") {
      // 1. Upward thrust: Sky Uppercut SUPER (when gauge=100%!) OR Vertical Jump
      if (this._peakUp >= th.jumpUpAcc && this._peakUp > this._peakHoriz * 1.12) {
        if (this.superReady && this._peakUp >= th.superUpAcc) {
          return "super";
        }
        return "jump";
      }
      // 2. Wide rotational boxing hook / heavy slash -> Heavy Kick
      if (this._peakGyro >= th.gyroHook || this._peakMag >= th.kickAcc) {
        return "kick";
      }
      // 3. Flat-palm horizontal forward push -> Hadoken Special!
      if (this._peakFlatScore >= 0.72 && this._peakHoriz >= th.hadokenAcc && this._peakGyro < th.gyroHook * 0.85) {
        return "hadoken";
      }
      // 4. Crisp straight boxing jab -> Fast Jab
      if (this._peakMag >= th.jabAcc) {
        return "jab";
      }
      return null;
    }

    // Legacy "snap" style (간편 손목 스냅 + 엄지 버튼)
    if (this._peakUp >= th.jumpUpAcc && this._peakUp > this._peakHoriz * 1.12) {
      return "jump";
    }
    if (this._peakMag >= th.kickAcc || this._peakGyro >= th.gyroKick) {
      return "kick";
    }
    if (this._peakMag >= th.jabAcc || this._peakGyro >= th.gyroJab) {
      return "jab";
    }
    return null;
  }

  /**
   * Pure deterministic orientation evaluator for tilt-dodge (unit-testable in Node!)
   * Returns "dodgeLeft" | "dodgeRight" | null.
   */
  processOrientationSample({ beta, gamma, angle = 0 }, nowMs) {
    // Normalize left/right roll across portrait & landscape orientations
    let roll = gamma;
    let pitch = beta;
    if (angle === 90) {
      roll = beta;
      pitch = -gamma;
    } else if (angle === -90 || angle === 270) {
      roll = -beta;
      pitch = gamma;
    }

    this.livePitch = pitch;

    if (this.baseRoll === null) {
      this.calibSamples.push({ roll, pitch });
      if (this.calibSamples.length >= this.CALIB_NEEDED) {
        this.baseRoll = this.calibSamples.reduce((s, p) => s + p.roll, 0) / this.calibSamples.length;
        this.basePitch = this.calibSamples.reduce((s, p) => s + p.pitch, 0) / this.calibSamples.length;
        this.lastActionLabel = this.style === "real"
          ? "🟢 영점 완료 — 잽·훅·장풍·가드(세우기)로 싸우세요!"
          : "🟢 영점 완료 — 손목 스냅·기울기로 조작!";
      }
      this.liveRelRoll = 0;
      this._emitTelemetry();
      return null;
    }

    const relRoll = wrapAngleDelta(roll - this.baseRoll);
    this.liveRelRoll = relRoll;

    if (!this.sensorEnabled || this.guardLocked) {
      this._emitTelemetry();
      return null;
    }

    const th = this.getThresholds();
    const absRoll = Math.abs(relRoll);

    // Hysteresis return gate: must return near center before another dodge can fire (zero spam!)
    if (!this._tiltArmed) {
      if (absRoll < th.tiltDeg * 0.52) {
        this._tiltArmed = true;
      }
      this._emitTelemetry();
      return null;
    }

    // Suppress tilt immediately after a swing or during cooldown
    if (nowMs < this._tiltSuppressUntilMs || (nowMs - this._lastDodgeMs) < this.DODGE_COOLDOWN_MS) {
      this._emitTelemetry();
      return null;
    }

    let dodgeAction = null;
    if (relRoll <= -th.tiltDeg) {
      dodgeAction = "dodgeLeft";
    } else if (relRoll >= th.tiltDeg) {
      dodgeAction = "dodgeRight";
    }

    if (dodgeAction) {
      this._tiltArmed = false;
      this._lastDodgeMs = nowMs;
      this._fire(dodgeAction, { source: "imu", relRoll: Math.round(relRoll) });
    }

    this._emitTelemetry();
    return dodgeAction;
  }

  _fire(action, meta) {
    this.lastActionLabel = ACTION_KR[action] || action;
    this.vibrate(action === "kick" || action === "super" ? "heavy" : "tap");
    this.onAction?.(action, meta);
  }

  vibrate(pattern = "tap") {
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
    try {
      const map = {
        tap: 18,
        heavy: [28, 18, 38],
        hit: 24,
        guard: 14,
        justGuard: [18, 24, 45],
        combo: [25, 20, 25, 20, 50],
        superReady: [30, 30, 55],
        ko: [70, 35, 90]
      };
      navigator.vibrate(map[pattern] ?? 18);
    } catch {
      // Ignore on unsupported browsers
    }
  }

  _emitTelemetry() {
    if (!this.onTelemetry) return;
    const th = this.getThresholds();
    this.onTelemetry({
      mag: this.liveMag,
      gyro: this.liveGyro,
      relRoll: this.liveRelRoll,
      upAcc: this.liveUpAcc,
      jabAcc: th.jabAcc,
      kickAcc: th.kickAcc,
      tiltDeg: th.tiltDeg,
      calibrated: this.baseRoll !== null,
      sensorEnabled: this.sensorEnabled,
      guardLocked: this.guardLocked,
      autoGuardActive: this.autoGuardActive,
      style: this.style,
      posture: this.livePosture,
      superReady: this.superReady,
      label: this.lastActionLabel
    });
  }
}
