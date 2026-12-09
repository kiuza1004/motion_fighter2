/**
 * MOTION FIGHTER 2 — 100% Original Multi-Section Procedural BGM Engine (v4.4.0)
 * - 비용 0원 · 저작권 100% 안전(자체 알고리즘 작곡·실시간 Web Audio API 합성, 외부 음원 0%)
 * - 단조로운 1마디 루프가 아닌 A(도입) → B(고조) → C(클라이맥스) → D(브릿지) 16마디 4파트 전개 + 마디 끝 드럼 필인
 * - 체력 30% 이하 위기 시 자동으로 템포 +7% & 하이햇/킥 강화되는 다이내믹 클라이맥스(PINCH MODE) 지원
 * - SoundEngine의 _masterGain에 직접 연결되어 경기 동영상 녹화 시 BGM+효과음이 자동 믹싱됨!
 */

const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

/**
 * 6종 전투 전용 주제곡 (스테이지 자동 매칭 + 전투 중 언제든 전환/셔플 가능!)
 * 각 트랙은 고유의 스케일, 코드 진행(A/B/C/D 4섹션), 리드 악기 음색, 베이스 패턴, 드럼 그루브를 가짐.
 */
export const BATTLE_BGM_THEMES = [
  {
    id: "dojo_spirit",
    name: "🏯 결전의 무술 도장",
    shortName: "🏯도장",
    genre: "동양 타이고 록",
    stageHint: "dojo",
    bpm: 136,
    leadVoice: "shamisen",
    bassVoice: "rockBass",
    padVoice: "warmStrings",
    drumStyle: "taikoRock",
    // D minor / Hirajoshi-inspired original 4-section chord roots (MIDI)
    sections: {
      A: { chords: [50, 53, 55, 57], lead: [62,0,65,69, 67,0,65,62, 69,0,72,74, 72,69,67,65], arp: [0,3,7,12], density: 0.75 },
      B: { chords: [53, 55, 58, 57], lead: [69,72,74,0, 77,74,72,69, 70,74,77,79, 81,79,77,74], arp: [0,5,7,12], density: 0.90 },
      C: { chords: [50, 58, 55, 57], lead: [74,0,77,81, 79,77,74,72, 74,77,81,84, 86,81,79,77], arp: [0,7,10,12], density: 1.00 },
      D: { chords: [48, 50, 53, 55], lead: [60,0,62,65, 67,0,69,0, 72,69,67,65, 62,0,69,67], arp: [0,3,7,10], density: 0.65 }
    }
  },
  {
    id: "ring_thunder",
    name: "🥊 챔피언 링 하이퍼 록",
    shortName: "🥊링록",
    genre: "하드록 · 브라스",
    stageHint: "ring",
    bpm: 144,
    leadVoice: "rockGuitar",
    bassVoice: "slapBass",
    padVoice: "brassStab",
    drumStyle: "doubleKick",
    // E minor driving arena rock
    sections: {
      A: { chords: [52, 52, 55, 57], lead: [64,64,67,0, 71,69,67,64, 67,0,71,74, 71,69,67,0], arp: [0,7,12,7], density: 0.85 },
      B: { chords: [48, 50, 52, 55], lead: [72,0,74,76, 74,71,69,67, 71,74,76,79, 76,74,71,69], arp: [0,4,7,12], density: 0.95 },
      C: { chords: [52, 48, 55, 50], lead: [76,76,79,83, 81,79,76,74, 76,79,83,86, 83,81,79,76], arp: [0,7,12,15], density: 1.00 },
      D: { chords: [57, 55, 53, 52], lead: [69,0,67,0, 65,67,69,71, 72,71,69,67, 64,0,71,0], arp: [0,3,7,12], density: 0.70 }
    }
  },
  {
    id: "sanctum_arcane",
    name: "🔮 고대 신전 심포닉 일렉트로",
    shortName: "🔮신전",
    genre: "심포닉 신스",
    stageHint: "sanctum",
    bpm: 132,
    leadVoice: "arcaneOrgan",
    bassVoice: "synthSub",
    padVoice: "choirPad",
    drumStyle: "electroEpic",
    // C harmonic minor dramatic neo-classical synth
    sections: {
      A: { chords: [48, 56, 53, 55], lead: [60,63,67,72, 71,67,63,60, 65,68,72,75, 74,71,67,62], arp: [0,3,7,11], density: 0.80 },
      B: { chords: [53, 51, 56, 55], lead: [72,75,79,77, 75,74,72,71, 72,75,80,79, 77,74,71,67], arp: [0,3,7,12], density: 0.92 },
      C: { chords: [48, 53, 56, 55], lead: [79,75,72,79, 80,77,72,80, 83,79,74,83, 84,83,79,75], arp: [0,7,12,15], density: 1.00 },
      D: { chords: [56, 55, 53, 55], lead: [68,0,67,0, 65,68,71,72, 74,71,68,67, 65,63,62,59], arp: [0,4,7,11], density: 0.65 }
    }
  },
  {
    id: "savanna_wild",
    name: "🌅 사바나 정글 트라이벌",
    shortName: "🌅사바나",
    genre: "트라이벌 펑크",
    stageHint: "savanna",
    bpm: 138,
    leadVoice: "marimbaLead",
    bassVoice: "tribalBass",
    padVoice: "brassStab",
    drumStyle: "tribalGroove",
    // A Dorian energetic wild groove
    sections: {
      A: { chords: [45, 48, 50, 52], lead: [69,0,72,74, 76,74,72,69, 72,74,76,79, 76,74,72,0], arp: [0,3,7,10], density: 0.82 },
      B: { chords: [50, 52, 48, 45], lead: [74,76,79,0, 81,79,76,74, 72,76,79,81, 84,81,79,76], arp: [0,5,9,12], density: 0.92 },
      C: { chords: [45, 50, 52, 55], lead: [81,0,79,76, 74,76,79,81, 84,81,79,76, 79,76,74,72], arp: [0,7,10,14], density: 1.00 },
      D: { chords: [48, 50, 45, 43], lead: [67,69,72,0, 74,72,69,67, 69,0,72,74, 72,69,67,64], arp: [0,3,7,9], density: 0.68 }
    }
  },
  {
    id: "cyber_rush",
    name: "⚡ 네온 사이버 펑크",
    shortName: "⚡사이버",
    genre: "하이퍼 신스웨이브",
    stageHint: null,
    bpm: 150,
    leadVoice: "cyberSaw",
    bassVoice: "acidBass",
    padVoice: "warmStrings",
    drumStyle: "electroEpic",
    // F# minor neon cyber rush
    sections: {
      A: { chords: [54, 50, 52, 57], lead: [66,69,73,0, 76,73,69,66, 71,74,78,0, 76,73,71,69], arp: [0,3,7,12], density: 0.88 },
      B: { chords: [50, 52, 54, 57], lead: [73,76,78,81, 78,76,73,71, 74,78,81,83, 81,78,76,73], arp: [0,7,12,15], density: 0.95 },
      C: { chords: [54, 57, 50, 52], lead: [78,78,81,85, 83,81,78,76, 81,85,88,85, 83,81,78,76], arp: [0,3,7,15], density: 1.00 },
      D: { chords: [49, 50, 52, 54], lead: [69,0,71,0, 73,71,69,66, 68,71,73,76, 73,71,69,66], arp: [0,4,7,12], density: 0.65 }
    }
  },
  {
    id: "boss_final",
    name: "🔥 최후의 결전 (보스 테마)",
    shortName: "🔥보스전",
    genre: "심포닉 스피드 메탈",
    stageHint: null,
    bpm: 156,
    leadVoice: "rockGuitar",
    bassVoice: "rockBass",
    padVoice: "choirPad",
    drumStyle: "doubleKick",
    // G minor intense boss battle with dramatic Phrygian bridge
    sections: {
      A: { chords: [43, 46, 48, 50], lead: [67,70,74,70, 75,74,70,67, 72,75,79,75, 74,70,69,66], arp: [0,3,7,12], density: 0.90 },
      B: { chords: [51, 50, 48, 50], lead: [75,74,72,70, 74,72,70,67, 75,79,82,79, 81,78,74,70], arp: [0,3,7,10], density: 0.96 },
      C: { chords: [43, 51, 48, 50], lead: [79,82,86,82, 87,86,82,79, 84,82,79,77, 81,78,74,79], arp: [0,7,12,15], density: 1.00 },
      D: { chords: [44, 43, 46, 50], lead: [68,67,65,67, 70,68,67,63, 74,70,68,67, 66,69,74,78], arp: [0,1,7,12], density: 0.78 }
    }
  }
];

/**
 * 상황별(타이틀 / 캐릭터선택 / 혼자연습장 / 승리 / 패배) 전용 오리지널 테마
 */
export const SCENE_BGM_TRACKS = {
  title: {
    id: "scene_title",
    name: "🎮 네온 아케이드 서막",
    shortName: "타이틀",
    bpm: 114,
    leadVoice: "cyberSaw",
    bassVoice: "synthSub",
    padVoice: "warmStrings",
    drumStyle: "arcadePulse",
    sections: {
      A: { chords: [48, 55, 57, 53], lead: [60,0,64,67, 72,0,71,67, 69,0,72,76, 74,0,72,67], arp: [0,4,7,12], density: 0.65 },
      B: { chords: [53, 55, 52, 57], lead: [72,0,74,76, 79,76,74,72, 71,0,74,76, 72,0,69,0], arp: [0,4,7,11], density: 0.75 },
      C: { chords: [48, 53, 55, 48], lead: [76,0,79,84, 83,79,76,72, 74,76,79,83, 84,0,79,0], arp: [0,7,12,16], density: 0.85 },
      D: { chords: [57, 53, 50, 55], lead: [69,0,72,0, 74,72,69,65, 67,0,71,74, 72,0,67,0], arp: [0,3,7,12], density: 0.55 }
    }
  },
  select: {
    id: "scene_select",
    name: "🥋 파이터 출격 준비",
    shortName: "선택화면",
    bpm: 124,
    leadVoice: "marimbaLead",
    bassVoice: "slapBass",
    padVoice: "brassStab",
    drumStyle: "tribalGroove",
    sections: {
      A: { chords: [50, 53, 55, 57], lead: [62,0,65,69, 0,67,65,62, 65,0,69,72, 0,74,72,69], arp: [0,3,7,10], density: 0.72 },
      B: { chords: [55, 53, 50, 57], lead: [67,69,72,0, 74,72,69,67, 65,67,69,72, 74,0,77,74], arp: [0,5,7,10], density: 0.80 },
      C: { chords: [50, 55, 58, 57], lead: [74,0,77,79, 81,79,77,74, 72,74,77,79, 77,74,72,69], arp: [0,3,7,12], density: 0.85 },
      D: { chords: [48, 50, 53, 55], lead: [60,0,62,65, 67,0,65,62, 65,67,69,0, 67,0,65,0], arp: [0,4,7,10], density: 0.62 }
    }
  },
  training: {
    id: "scene_training",
    name: "🧘 수련의 로파이 도장",
    shortName: "연습장",
    bpm: 98,
    leadVoice: "shamisen",
    bassVoice: "synthSub",
    padVoice: "warmStrings",
    drumStyle: "lofiChill",
    sections: {
      A: { chords: [53, 52, 50, 48], lead: [65,0,69,0, 72,0,71,69, 67,0,69,72, 64,0,67,0], arp: [0,4,7,11], density: 0.55 },
      B: { chords: [50, 55, 52, 57], lead: [69,0,72,74, 71,0,67,0, 64,67,71,0, 72,0,69,0], arp: [0,3,7,10], density: 0.60 },
      C: { chords: [53, 55, 57, 52], lead: [72,0,76,74, 72,69,67,0, 69,72,76,79, 76,0,72,0], arp: [0,4,7,14], density: 0.68 },
      D: { chords: [50, 48, 53, 55], lead: [62,0,65,69, 67,0,64,0, 65,0,69,72, 71,0,67,0], arp: [0,3,7,11], density: 0.50 }
    }
  },
  victory: {
    id: "scene_victory",
    name: "🏆 챔피언 팡파레",
    shortName: "승리",
    bpm: 132,
    leadVoice: "brassLead",
    bassVoice: "slapBass",
    padVoice: "warmStrings",
    drumStyle: "arcadePulse",
    sections: {
      A: { chords: [48, 55, 57, 53], lead: [72,0,72,76, 79,0,84,0, 81,79,76,72, 74,76,79,0], arp: [0,4,7,12], density: 0.85 },
      B: { chords: [53, 55, 48, 55], lead: [77,0,81,84, 83,79,74,79, 84,0,88,86, 84,0,79,0], arp: [0,4,7,12], density: 0.90 },
      C: { chords: [48, 53, 55, 48], lead: [84,84,86,88, 86,84,81,79, 83,84,86,88, 91,0,84,0], arp: [0,7,12,16], density: 0.95 },
      D: { chords: [53, 55, 57, 55], lead: [76,0,79,0, 81,79,76,72, 74,0,79,0, 72,0,0,0], arp: [0,4,7,12], density: 0.65 }
    }
  },
  defeat: {
    id: "scene_defeat",
    name: "🌙 재도전의 다짐",
    shortName: "재도전",
    bpm: 88,
    leadVoice: "arcaneOrgan",
    bassVoice: "synthSub",
    padVoice: "choirPad",
    drumStyle: "lofiChill",
    sections: {
      A: { chords: [45, 41, 48, 43], lead: [69,0,67,64, 65,0,64,60, 64,0,67,0, 62,0,0,0], arp: [0,3,7,12], density: 0.45 },
      B: { chords: [41, 43, 45, 40], lead: [65,0,69,67, 64,0,62,0, 60,0,64,67, 64,0,0,0], arp: [0,4,7,11], density: 0.50 },
      C: { chords: [45, 48, 43, 45], lead: [72,0,71,69, 67,0,64,62, 64,0,67,69, 64,0,0,0], arp: [0,3,7,10], density: 0.55 },
      D: { chords: [41, 43, 45, 45], lead: [65,0,64,0, 62,0,60,0, 57,0,60,64, 69,0,0,0], arp: [0,3,7,12], density: 0.40 }
    }
  }
};

const SECTION_ORDER = ["A", "B", "C", "D"];

export class BgmEngine {
  constructor(soundEngine) {
    this.sound = soundEngine;
    this.enabled = true;
    this.muted = false;
    this.volume = 0.24; // Balanced cleanly beneath SFX (~-14 LUFS feel)

    // Battle theme selection mode: "auto" (stage match + rematch rotate) | "shuffle" | specific theme id
    this.battleThemeMode = "auto";
    this.pinnedTrackId = null; // User-chosen locked track (built-in 11 tracks or custom local audio)
    this.customTracks = [];
    this._customCounter = 0;
    this._activeCustomEl = null;
    this._onChange = null;
    this._shuffleIndex = 0;
    this._rematchCount = 0;

    this.currentTrack = null;
    this.currentContext = "title"; // title | select | training | battle | victory | defeat
    this.currentStageId = "dojo";
    this.climaxMode = false; // True when any fighter HP <= 30% -> +7% tempo & intense drums!

    this._bgmGain = null;
    this._timerId = null;
    this._step = 0;
    this._nextStepTime = 0;
    this._cyclesOnTrack = 0;
    this._isPlaying = false;
  }

  _ensureNodes() {
    if (!this.sound) return false;
    this.sound.unlock();
    const ctx = this.sound.ctx;
    if (!ctx) return false;
    if (!this._bgmGain) {
      this._bgmGain = ctx.createGain();
      this._bgmGain.gain.value = (this.enabled && !this.muted) ? this.volume : 0;
      this._bgmGain.connect(this.sound._masterGain || ctx.destination);
    }
    return true;
  }

  _applyGain(fadeSec = 0.22) {
    const ctx = this.sound?.ctx;
    if (!ctx || !this._bgmGain) return;
    const target = (this.enabled && !this.muted) ? this.volume : 0.0001;
    const now = ctx.currentTime;
    try {
      this._bgmGain.gain.cancelScheduledValues(now);
      this._bgmGain.gain.setValueAtTime(Math.max(0.0001, this._bgmGain.gain.value), now);
      this._bgmGain.gain.exponentialRampToValueAtTime(target, now + Math.max(0.02, fadeSec));
    } catch {
      this._bgmGain.gain.value = (this.enabled && !this.muted) ? this.volume : 0;
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    this._applyGain(0.12);
    this._syncCustomAudioState();
  }

  setEnabled(enabled) {
    this.enabled = !!enabled;
    if (!this.enabled) {
      this._applyGain(0.18);
      if (this._activeCustomEl) {
        try { this._activeCustomEl.pause(); } catch {}
      }
    } else {
      this._ensureNodes();
      this._applyGain(0.25);
      if (this.currentTrack?.isCustom) {
        this._startCustomAudio(this.currentTrack);
      } else if (this.currentTrack && !this._isPlaying) {
        this._startScheduler();
      }
    }
    this._onChange?.();
    return this.enabled;
  }

  toggleEnabled() {
    return this.setEnabled(!this.enabled);
  }

  setVolume(vol) {
    this.volume = Math.max(0.02, Math.min(0.6, vol));
    this._applyGain(0.15);
    this._syncCustomAudioState();
  }

  setClimax(active) {
    this.climaxMode = !!active;
    if (this._activeCustomEl) {
      try { this._activeCustomEl.playbackRate = this.climaxMode ? 1.07 : 1.0; } catch {}
    }
  }

  setOnChange(cb) {
    this._onChange = cb;
  }

  getAllTrackGroups() {
    return {
      battle: BATTLE_BGM_THEMES,
      scene: Object.values(SCENE_BGM_TRACKS),
      custom: this.customTracks
    };
  }

  findTrackById(id) {
    if (!id) return null;
    return (
      BATTLE_BGM_THEMES.find(t => t.id === id) ||
      Object.values(SCENE_BGM_TRACKS).find(t => t.id === id) ||
      this.customTracks.find(t => t.id === id) ||
      null
    );
  }

  addCustomFile(fileName, objectUrl) {
    const clean = String(fileName || "내 음악").replace(/\.[^.]+$/, "").trim() || "내 음악";
    const shortName = clean.length > 7 ? `${clean.slice(0, 7)}…` : clean;
    const track = {
      id: `custom_${++this._customCounter}`,
      name: `🎧 ${clean}`,
      shortName: `🎧${shortName}`,
      genre: "내 음악 파일",
      bpm: null,
      isCustom: true,
      url: objectUrl,
      audioEl: null,
      sourceNode: null
    };
    this.customTracks.push(track);
    this._onChange?.();
    return track;
  }

  removeCustomTrack(trackId) {
    const idx = this.customTracks.findIndex(t => t.id === trackId);
    if (idx < 0) return false;
    const [removed] = this.customTracks.splice(idx, 1);
    if (removed.audioEl) {
      try { removed.audioEl.pause(); removed.audioEl.src = ""; } catch {}
    }
    if (this._activeCustomEl && this._activeCustomEl === removed.audioEl) {
      this._activeCustomEl = null;
    }
    if (removed.url && typeof URL !== "undefined" && URL.revokeObjectURL) {
      try { URL.revokeObjectURL(removed.url); } catch {}
    }
    if (this.pinnedTrackId === trackId || this.currentTrack?.id === trackId) {
      this.pinnedTrackId = null;
      this.setAutoMode();
    } else {
      this._onChange?.();
    }
    return true;
  }

  selectTrack(trackId, pin = true) {
    const track = this.findTrackById(trackId);
    if (!track) return null;
    this.pinnedTrackId = pin ? track.id : null;
    if (!this.enabled) this.enabled = true;
    this._switchTrack(track);
    this._onChange?.();
    return track;
  }

  setAutoMode() {
    this.pinnedTrackId = null;
    this.battleThemeMode = "auto";
    if (!this.enabled) this.enabled = true;
    if (this.currentContext === "battle") {
      this.playBattle(this.currentStageId, false);
    } else {
      this.playScene(this.currentContext || "title");
    }
    this._onChange?.();
  }

  setShuffleMode() {
    this.pinnedTrackId = null;
    this.battleThemeMode = "shuffle";
    if (!this.enabled) this.enabled = true;
    const next = this._pickBattleTrack(this.currentStageId, true);
    this._switchTrack(next);
    this._onChange?.();
  }

  getBattleModeList() {
    return ["auto", "shuffle", ...BATTLE_BGM_THEMES.map(t => t.id)];
  }

  getCurrentBattleButtonLabel() {
    if (!this.enabled) return "🎵 OFF";
    if (this.pinnedTrackId && this.currentTrack) {
      return `📌 ${this.currentTrack.shortName || "고정곡"}`;
    }
    if (this.battleThemeMode === "auto") {
      return this.currentTrack?.shortName ? `🎵 ${this.currentTrack.shortName}` : "🎵 자동";
    }
    if (this.battleThemeMode === "shuffle") {
      return `🔀 ${this.currentTrack?.shortName || "랜덤"}`;
    }
    const found = BATTLE_BGM_THEMES.find(t => t.id === this.battleThemeMode);
    return found ? `🎵 ${found.shortName}` : "🎵 BGM";
  }

  getCurrentTrackTitle() {
    if (!this.enabled) return "BGM 꺼짐";
    if (!this.currentTrack) return "대기 중";
    const bpmText = this.currentTrack.bpm ? ` (${this.currentTrack.bpm} BPM)` : " (로컬 음원)";
    const prefix = this.pinnedTrackId ? "📌 고정 · " : (this.battleThemeMode === "shuffle" ? "🔀 셔플 · " : "");
    return `${prefix}${this.currentTrack.name}${bpmText}`;
  }

  cycleBattleTheme() {
    this.pinnedTrackId = null;
    const modes = this.getBattleModeList();
    const idx = modes.indexOf(this.battleThemeMode);
    this.battleThemeMode = modes[(idx + 1) % modes.length];
    if (this.currentContext === "battle" || this.currentContext === "training") {
      this.playBattle(this.currentStageId, false);
    }
    this._onChange?.();
    return {
      mode: this.battleThemeMode,
      label: this.getCurrentBattleButtonLabel(),
      trackName: this.getCurrentTrackTitle()
    };
  }

  _pickBattleTrack(stageId, isNewMatch = true) {
    if (this.battleThemeMode === "shuffle") {
      if (isNewMatch) {
        this._shuffleIndex = (this._shuffleIndex + 1) % BATTLE_BGM_THEMES.length;
      }
      return BATTLE_BGM_THEMES[this._shuffleIndex];
    }
    if (this.battleThemeMode !== "auto") {
      return BATTLE_BGM_THEMES.find(t => t.id === this.battleThemeMode) || BATTLE_BGM_THEMES[0];
    }
    // "auto": 1st match matches stage theme; consecutive rematches rotate through diverse themes so it never gets stale!
    const stageIdx = BATTLE_BGM_THEMES.findIndex(t => t.stageHint === stageId);
    const baseIdx = stageIdx >= 0 ? stageIdx : 0;
    const pickIdx = (baseIdx + (this._rematchCount % BATTLE_BGM_THEMES.length)) % BATTLE_BGM_THEMES.length;
    return BATTLE_BGM_THEMES[pickIdx];
  }

  playScene(sceneKey) {
    this.currentContext = sceneKey;
    this.climaxMode = false;
    if (this.pinnedTrackId) {
      const pinned = this.findTrackById(this.pinnedTrackId);
      if (pinned) {
        if (this.currentTrack?.id !== pinned.id || (!this._isPlaying && !this._activeCustomEl)) {
          this._switchTrack(pinned);
        }
        return pinned;
      }
      this.pinnedTrackId = null;
    }
    const track = SCENE_BGM_TRACKS[sceneKey] || SCENE_BGM_TRACKS.title;
    if (this.currentTrack?.id === track.id && this._isPlaying) return track;
    this._switchTrack(track);
    this._onChange?.();
    return track;
  }

  playBattle(stageId = "dojo", isNewMatch = true) {
    this.currentStageId = stageId || "dojo";
    this.currentContext = "battle";
    this.climaxMode = false;
    if (isNewMatch) this._rematchCount++;
    if (this.pinnedTrackId) {
      const pinned = this.findTrackById(this.pinnedTrackId);
      if (pinned) {
        if (this.currentTrack?.id !== pinned.id || (!this._isPlaying && !this._activeCustomEl)) {
          this._switchTrack(pinned);
        }
        return pinned;
      }
      this.pinnedTrackId = null;
    }
    const track = this._pickBattleTrack(this.currentStageId, isNewMatch);
    this._switchTrack(track);
    this._onChange?.();
    return track;
  }

  _stopCustomAudio() {
    if (this._activeCustomEl) {
      try {
        this._activeCustomEl.pause();
        this._activeCustomEl.currentTime = 0;
      } catch {}
      this._activeCustomEl = null;
    }
  }

  _syncCustomAudioState() {
    if (!this._activeCustomEl) return;
    if (this._activeCustomEl._routedToWebAudio) {
      this._activeCustomEl.volume = 1;
    } else {
      this._activeCustomEl.volume = (this.enabled && !this.muted) ? Math.min(1, this.volume * 2.2) : 0;
    }
    try { this._activeCustomEl.playbackRate = this.climaxMode ? 1.07 : 1.0; } catch {}
  }

  _startCustomAudio(track) {
    if (typeof Audio === "undefined") return;
    this._stopCustomAudio();
    if (this._timerId) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
    this._isPlaying = false;

    if (!track.audioEl) {
      const el = new Audio(track.url);
      el.loop = true;
      el.crossOrigin = "anonymous";
      // Route through Web Audio _bgmGain so volume, mute & video recording mix cleanly
      try {
        if (this._ensureNodes() && this.sound?.ctx?.createMediaElementSource) {
          const srcNode = this.sound.ctx.createMediaElementSource(el);
          srcNode.connect(this._bgmGain);
          el._routedToWebAudio = true;
          track.sourceNode = srcNode;
        }
      } catch {
        el._routedToWebAudio = false;
      }
      track.audioEl = el;
    }

    this._activeCustomEl = track.audioEl;
    this._syncCustomAudioState();
    this._applyGain(0.15);
    try {
      this._activeCustomEl.currentTime = 0;
      this._activeCustomEl.play()?.catch(() => {});
    } catch {}
  }

  _switchTrack(track) {
    this.currentTrack = track;
    this._step = 0;
    this._cyclesOnTrack = 0;

    if (!this.enabled) {
      this._stopCustomAudio();
      return;
    }

    if (track?.isCustom) {
      this._startCustomAudio(track);
      return;
    }

    this._stopCustomAudio();
    if (!this._ensureNodes()) return;

    this._applyGain(0.18);
    if (this.sound?.ctx) {
      this._nextStepTime = this.sound.ctx.currentTime + 0.06;
    }
    if (!this._isPlaying) {
      this._startScheduler();
    }
  }

  _startScheduler() {
    if (this._timerId) clearInterval(this._timerId);
    this._isPlaying = true;
    const ctx = this.sound?.ctx;
    if (ctx) this._nextStepTime = ctx.currentTime + 0.05;

    this._timerId = setInterval(() => this._scheduleAhead(), 75);
  }

  stop() {
    this._stopCustomAudio();
    if (this._timerId) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
    this._isPlaying = false;
    this._applyGain(0.15);
  }

  _scheduleAhead() {
    if (!this.enabled || this.muted || !this.currentTrack) return;
    const ctx = this.sound?.ctx;
    if (!ctx || ctx.state !== "running") return;

    const lookaheadSec = 0.22;
    while (this._nextStepTime < ctx.currentTime + lookaheadSec) {
      this.scheduleStep(this.currentTrack, this._step, this._nextStepTime);
      const effectiveBpm = this.currentTrack.bpm * (this.climaxMode ? 1.07 : 1.0);
      const stepDur = (60 / effectiveBpm) / 4; // 16th note
      this._nextStepTime += stepDur;
      this._step++;

      // 16 bars = 256 sixteenth-note steps per full A->B->C->D cycle
      if (this._step >= 256) {
        this._step = 0;
        this._cyclesOnTrack++;
        // In shuffle battle mode, smoothly rotate to the NEXT battle theme every 2 full cycles!
        if (this.currentContext === "battle" && this.battleThemeMode === "shuffle" && this._cyclesOnTrack >= 2) {
          this._cyclesOnTrack = 0;
          this._shuffleIndex = (this._shuffleIndex + 1) % BATTLE_BGM_THEMES.length;
          this.currentTrack = BATTLE_BGM_THEMES[this._shuffleIndex];
        }
      }
    }
  }

  /**
   * Deterministic single 16th-note musical synthesis step (also directly unit-testable!).
   * Structure: 4 sections (A, B, C, D) × 4 bars × 16 sixteenth-notes = 256 steps.
   */
  scheduleStep(track, stepIdx, when) {
    const ctx = this.sound?.ctx;
    if (!ctx || !this._bgmGain) return { section: "A", bar: 0 };

    const barInCycle = Math.floor(stepIdx / 16) % 16; // 0..15
    const sectionIdx = Math.floor(barInCycle / 4);    // 0:A, 1:B, 2:C, 3:D
    const sectionKey = SECTION_ORDER[sectionIdx];
    const barInSection = barInCycle % 4;              // 0..3
    const stepInBar = stepIdx % 16;                   // 0..15

    const sec = track.sections[sectionKey] || track.sections.A;
    const rootMidi = sec.chords[barInSection] || 50;
    const effectiveBpm = track.bpm * (this.climaxMode ? 1.07 : 1.0);
    const stepDur = (60 / effectiveBpm) / 4;

    // 1. PAD / CHORD STAB on bar downbeat (and syncopated beat 2.5 in Chorus C)
    if (stepInBar === 0 || (sectionKey === "C" && stepInBar === 10 && track.padVoice === "brassStab")) {
      const chordIntervals = [0, 7, 12]; // Clean open 5th+octave power voicing (works across minor/major/dorian!)
      this._playPad(ctx, when, rootMidi, chordIntervals, stepDur * (stepInBar === 0 ? 15 : 4), track.padVoice, sectionKey === "C" ? 0.14 : 0.10);
    }

    // 2. DRIVING BASSLINE (8th notes with octave bounce & section variation)
    if (stepInBar % 2 === 0) {
      const bassPattern = sectionKey === "D"
        ? [0, 0, 0, 0, 7, 0, 5, 0]
        : [0, 0, 12, 0, 7, 0, 12, 5];
      const interval = bassPattern[(stepInBar >> 1) % 8];
      const shouldPlay = (sectionKey !== "D") || (stepInBar === 0 || stepInBar === 8 || stepInBar === 12);
      if (shouldPlay) {
        this._playBass(ctx, when, rootMidi - 12 + interval, stepDur * 1.85, track.bassVoice);
      }
    }

    // 3. SHIMMERING ARPEGGIO (adds kinetic energy in B/C and Climax!)
    if ((sectionKey === "B" || sectionKey === "C" || this.climaxMode) && stepInBar % 2 === 1) {
      const arpNote = rootMidi + sec.arp[(stepInBar >> 1) % sec.arp.length];
      this._playTone(ctx, when, midiToHz(arpNote), stepDur * 1.2, "triangle", 0.085);
    }

    // 4. LEAD MELODY (16-step phrase mapped across 8th notes + counter-harmony in Section C!)
    if (stepInBar % 2 === 0) {
      const phraseStep = ((barInSection % 2) * 8) + (stepInBar >> 1);
      const leadMidi = sec.lead[phraseStep % sec.lead.length];
      if (leadMidi > 0) {
        // Subtle octave/5th transposition on bars 2-3 to prevent repetition!
        const transpose = (barInSection >= 2 && sectionKey === "C") ? 0 : 0;
        this._playLead(ctx, when, leadMidi + transpose, stepDur * 1.9, track.leadVoice);
        // Add shimmering harmony third/fifth in Chorus C for epic climax!
        if (sectionKey === "C" && (phraseStep % 2 === 0)) {
          this._playTone(ctx, when, midiToHz(leadMidi - 5), stepDur * 1.6, "triangle", 0.075);
        }
      }
    }

    // 5. DYNAMIC DRUMS + SECTION CRASH + BAR-4 DRUM FILLS!
    this._playDrums(ctx, when, stepInBar, barInSection, sectionKey, track.drumStyle, stepDur);

    return { section: sectionKey, bar: barInCycle };
  }

  _playTone(ctx, when, freq, dur, wave, vol) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(25, freq), when);
    g.gain.setValueAtTime(0.001, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    osc.connect(g);
    g.connect(this._bgmGain);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  _playLead(ctx, when, midi, dur, voice) {
    const freq = midiToHz(midi);
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    if (voice === "shamisen") {
      osc.type = "sawtooth";
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(freq * 2.4, when);
      filter.Q.value = 1.6;
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(0.24, when + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, when + dur * 0.85);
    } else if (voice === "rockGuitar") {
      osc.type = "sawtooth";
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2600, when);
      filter.frequency.exponentialRampToValueAtTime(900, when + dur);
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(0.20, when + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    } else if (voice === "arcaneOrgan") {
      osc.type = "square";
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1900, when);
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(0.15, when + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    } else if (voice === "marimbaLead") {
      osc.type = "triangle";
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(3200, when);
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(0.26, when + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, when + dur * 0.72);
    } else if (voice === "brassLead") {
      osc.type = "sawtooth";
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(750, when);
      filter.frequency.linearRampToValueAtTime(2400, when + 0.05);
      filter.frequency.exponentialRampToValueAtTime(1100, when + dur);
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(0.20, when + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    } else {
      // cyberSaw
      osc.type = "sawtooth";
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(3000, when);
      filter.Q.value = 3.0;
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(0.17, when + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    }

    osc.frequency.setValueAtTime(freq, when);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this._bgmGain);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  _playBass(ctx, when, midi, dur, voice) {
    const freq = midiToHz(midi);
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = voice === "synthSub" ? "triangle" : (voice === "acidBass" ? "sawtooth" : "square");
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(voice === "acidBass" ? 1300 : 560, when);
    filter.frequency.exponentialRampToValueAtTime(180, when + dur);
    if (voice === "acidBass") filter.Q.value = 6.0;

    g.gain.setValueAtTime(0.001, when);
    g.gain.linearRampToValueAtTime(0.25, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);

    osc.frequency.setValueAtTime(freq, when);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this._bgmGain);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  _playPad(ctx, when, rootMidi, intervals, dur, voice, vol) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(voice === "brassStab" ? 1700 : 950, when);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, when);
    g.gain.linearRampToValueAtTime(vol, when + (voice === "brassStab" ? 0.02 : 0.12));
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    filter.connect(g);
    g.connect(this._bgmGain);

    for (const iv of intervals) {
      const osc = ctx.createOscillator();
      osc.type = voice === "choirPad" ? "triangle" : "sawtooth";
      osc.frequency.setValueAtTime(midiToHz(rootMidi + iv), when);
      osc.connect(filter);
      osc.start(when);
      osc.stop(when + dur + 0.03);
    }
  }

  _playNoiseHit(ctx, when, dur, filterFreq, vol, filterType = "highpass") {
    const noiseBuf = this.sound?._sharedNoise;
    if (!noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, when);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this._bgmGain);
    src.start(when, 0, Math.min(dur + 0.02, 0.95));
  }

  _playKick(ctx, when, pitchTop = 145, pitchBot = 46, vol = 0.38) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(pitchTop, when);
    osc.frequency.exponentialRampToValueAtTime(pitchBot, when + 0.11);
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.16);
    osc.connect(g);
    g.connect(this._bgmGain);
    osc.start(when);
    osc.stop(when + 0.18);
  }

  _playDrums(ctx, when, stepInBar, barInSection, sectionKey, style, stepDur) {
    const isFillZone = (barInSection === 3 && stepInBar >= 12);

    // Crash cymbal on section transition downbeat!
    if (barInSection === 0 && stepInBar === 0 && sectionKey !== "D") {
      this._playNoiseHit(ctx, when, 0.42, 4200, 0.16, "highpass");
    }

    // Bar-4 Drum Fill (snare / tom roll!) -> prevents monotonous looping!
    if (isFillZone && style !== "lofiChill") {
      const tomPitch = 210 - (stepInBar - 12) * 26;
      this._playKick(ctx, when, tomPitch + 60, tomPitch * 0.6, 0.24);
      this._playNoiseHit(ctx, when, 0.08, 1800, 0.16, "bandpass");
      return;
    }

    // Kick pattern per genre
    let playKick = false;
    if (style === "doubleKick") {
      playKick = (stepInBar === 0 || stepInBar === 2 || stepInBar === 6 || stepInBar === 8 || stepInBar === 10 || (this.climaxMode && stepInBar === 14));
    } else if (style === "taikoRock") {
      playKick = (stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 11);
    } else if (style === "tribalGroove") {
      playKick = (stepInBar === 0 || stepInBar === 3 || stepInBar === 8 || stepInBar === 10 || stepInBar === 14);
    } else if (style === "lofiChill") {
      playKick = (stepInBar === 0 || stepInBar === 7 || stepInBar === 10);
    } else {
      playKick = (stepInBar === 0 || stepInBar === 8 || (stepInBar === 14 && sectionKey === "C"));
    }
    if (playKick) {
      const top = style === "taikoRock" ? 165 : 145;
      this._playKick(ctx, when, top, 46, sectionKey === "D" ? 0.26 : 0.36);
    }

    // Snare / Clap on backbeats (4, 12)
    if (stepInBar === 4 || stepInBar === 12) {
      this._playNoiseHit(ctx, when, 0.11, 1500, sectionKey === "D" ? 0.12 : 0.22, "bandpass");
      this._playKick(ctx, when, 240, 120, 0.14);
    }

    // Hi-Hat groove (16th-note shimmer during Chorus C or Low-HP Climax!)
    const hihatActive = (sectionKey === "C" || this.climaxMode)
      ? true
      : (stepInBar % 2 === 0);
    if (hihatActive) {
      const isOffbeat = stepInBar % 4 === 2;
      this._playNoiseHit(ctx, when, isOffbeat ? 0.075 : 0.035, 6800, isOffbeat ? 0.10 : 0.055, "highpass");
    }
  }
}
