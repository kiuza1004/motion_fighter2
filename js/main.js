/**
 * MOTION FIGHTER 2 — 메인 애플리케이션 컨트롤러
 * - 화면 라우팅 (title / select / test / lobby / game)
 * - 6종 캐릭터·4종 스테이지 선택 및 동적 기술 라벨 연동
 * - 한 손 / 상반신(1.2m) / 전신(2.0m) PoseLandmarker + 원거리 대형 HUD 제어
 * - 2~4인 WebRTC P2P 멀티플레이 로비 및 30Hz 상태 동기화
 */

import { CHARACTERS, getCharacterById } from "./config/characters.js?v=6.0.0";
import { getCharacterCombos, ComboChainTracker, STEP_LABELS_KR } from "./config/combos.js?v=6.0.0";
import { STAGES, getStageById } from "./config/stages.js?v=6.0.0";
import { SoundEngine } from "./audio/soundEngine.js?v=6.0.0";
import { BgmEngine } from "./audio/bgmEngine.js?v=6.0.0";
import { VisionManager, CAPTURE_PRESETS } from "./vision/visionManager.js?v=6.0.0";
import { DummyPreview, renderCharacterPortrait } from "./render/dummyPreview.js?v=6.0.0";
import { BattleEngine } from "./engine/battleEngine.js?v=6.1.0";
import { NetworkManager } from "./net/networkManager.js?v=6.0.0";
import { TvLinkManager } from "./net/tvLinkManager.js?v=6.1.0";
import { ImuController } from "./input/imuController.js?v=6.3.0";
import { renderQrToCanvas } from "./ui/qrRenderer.js?v=6.1.0";
import { getMotionIconSvg } from "./ui/motionIcons.js?v=6.3.0";
import { MotionDemoPlayer } from "./ui/motionDemoPlayer.js?v=6.3.0";
import { MatchRecorder } from "./media/matchRecorder.js?v=6.0.0";

const MODE_DESCRIPTIONS = {
  hybrid: "전면 카메라 모션 인식 + 하단 아케이드 버튼 동시 작동 (급박한 순간 비상 터치 지원)",
  motion: "하단 터치 버튼을 숨겨 화면을 넓게 쓰고 카메라 모션만으로 플레이",
  button: "카메라 추론을 꺼서 배터리를 절약하고 하단 터치 버튼/키보드만으로 플레이"
};

const PRESET_CHECKLIST_GUIDES = {
  hand: {
    jab: "검지 1개 펴기 (Pointing_Up)",
    kick: "브이 표시 (Victory)",
    hadoken: "손바닥 펴기 (Open_Palm)",
    guard: "주먹 쥐기 (Closed_Fist)",
    super: "엄지 척 (Thumb_Up)",
    dodge: (th) => `고개 ±${th}° 기울이기`,
    jump: "락 사인 🤟 펴기 (ILoveYou)"
  },
  upper: {
    jab: "왼손(초록 점)만 어깨 위로 가볍게 들기!",
    kick: "오른손(주황 점)만 어깨 위로 가볍게 들기!",
    hadoken: "양손을 가슴·턱 앞으로 가까이 모으기(장풍)!",
    guard: "양팔 가슴 앞에서 X자로 교차하기!",
    super: "양손 머리 위로 활짝 만세!",
    dodge: () => "초록 기준선에서 상체 좌/우 기울이기",
    jump: "고개를 아래에서 위로 들기 (턱 치켜들기)!"
  },
  full: {
    jab: "좌/우 팔 옆으로 쭉 뻗어 사이드 펀치! (원-투 연타)",
    kick: "실제 다리 킥 전용! (왼발·오른발 옆/앞차기·니킥)",
    hadoken: "양팔 좌우 끝까지 활짝 T자 기폭발!",
    guard: "스쿼트(무릎 굽혀 앉기) 로우 가드 (+ X자 가드)",
    super: "전신 대자(★ 스타 포즈: 양팔 만세 + 양다리 벌리기)!",
    dodge: () => "발을 옮기는 진짜 좌/우 사이드 스텝",
    jump: "두 발 제자리 점프 전용! (수직 점프)"
  },
  phone: {
    jab: "가벼운 손목 스냅 (앞·옆으로 짧게 톡!)",
    kick: "파워 스윙 (손목·팔을 크게 휘익! · 반동 자동 차단)",
    hadoken: "상단 좌측 🌀 버튼 탭 (또는 누른 채 스냅)",
    guard: "하단 🛡 대형 패드 꾹 누르기 (누르는 중 센서 잠금)",
    super: "SUPER 100% 황금 발광 시 상단 우측 🔥 버튼 탭!",
    dodge: (th) => `스마트폰 좌/우 기울기 (±${th}° · 중앙 복귀)`,
    jump: "스마트폰을 수직 위로 휙 들어올리기!"
  },
  phoneReal: {
    jab: "앞으로 직선 복싱 잽! (회전 적게 정면으로 톡!)",
    kick: "옆으로 크게 파워 훅 스윙! (팔·손목 회전 강타)",
    hadoken: "폰을 수평(손바닥 폼)으로 눕혀 앞으로 장풍 밀기!",
    guard: "주먹 쥔 폰을 얼굴 앞에 수직 세우기 (자동 복싱 가드!)",
    super: "SUPER 100% 시 하늘로 번쩍 어퍼 만세! (+ 🔥 버튼)",
    dodge: (th) => `주먹·상체 좌/우 위빙 기울기 (±${th}° · 중앙 복귀)`,
    jump: "폰을 수직 위로 휙 들기 / 제자리 살짝 점프!"
  }
};

const app = {
  currentScreen: "title",
  prevScreenBeforeGuide: "title",
  controlMode: "hybrid",    // hybrid | motion | button
  capturePreset: "hand",    // hand | upper | full
  standHud: false,
  skeletonOnlyPip: true,
  showPerfHud: true,
  speedOptions: [1.0, 1.25, 1.5],
  speedIdx: 1, // Default: 1.25x fast arcade combat!

  selectedCharId: "elena",
  selectedCpuCharId: "random",
  selectedStageId: "dojo",
  selectedOfflineMode: "1v1", // 1v1 | ffa | 2v2
  selectedLobbyMode: "1v1",
  lastMatchConfig: null,

  sound: new SoundEngine(),
  bgm: null,
  vision: new VisionManager(),
  net: new NetworkManager(),
  tvLink: new TvLinkManager(),
  imu: new ImuController(),
  padTestMode: false,
  testPhoneMode: false,
  imuStyle: "real", // "real" (🥊 리얼 격투 모션) | "snap" (🎮 간편 스냅+버튼)
  padCharId: "elena",
  padGuardManual: false,
  padGuardActive: false,
  wakeLock: null,
  lastTvHudSyncMs: 0,
  tvHudPrev: new Map(),
  recorder: null,
  dummy: new DummyPreview(document.getElementById("dummy-canvas")),
  demoPlayer: new MotionDemoPlayer(document.getElementById("demo-canvas"), (nextAction) => {
    app.watchingAction = nextAction;
    document.querySelectorAll(".check-card").forEach(card => {
      card.classList.toggle("watching", card.dataset.check === nextAction);
    });
  }),
  watchingAction: "jab",
  battle: null,
  checklist: { jab: false, kick: false, hadoken: false, guard: false, super: false, dodge: false, jump: false },
  testComboTracker: new ComboChainTracker(2600, 900),
  testCombosDone: {},
  toastTimer: null,
  lastNetBroadcastMs: 0,
  lastSentGuard: false,
  portraitCanvases: [],
  fitness: {
    active: false,
    punches: 0,
    kicks: 0,
    squats: 0,
    jumps: 0,
    steps: 0,
    kcal: 0,
    lastSquatMs: 0
  }
};

function resetFitnessStats() {
  app.fitness.active = (app.capturePreset === "full" && app.controlMode !== "button");
  app.fitness.punches = 0;
  app.fitness.kicks = 0;
  app.fitness.squats = 0;
  app.fitness.jumps = 0;
  app.fitness.steps = 0;
  app.fitness.kcal = 0;
  app.fitness.lastSquatMs = 0;
  updateFitnessHud();
}

function updateBgmUI() {
  if (!app.bgm) return;
  const hudBtn = document.getElementById("btn-bgm-theme");
  const titleBtn = document.getElementById("btn-title-bgm");
  const selectBtn = document.getElementById("btn-select-bgm");
  const pauseToggle = document.getElementById("btn-pause-bgm-toggle");
  const pauseTheme = document.getElementById("btn-pause-bgm-theme");
  if (hudBtn) {
    hudBtn.textContent = app.bgm.getCurrentBattleButtonLabel();
    hudBtn.classList.toggle("active-toggle", app.bgm.enabled);
  }
  if (titleBtn) {
    titleBtn.textContent = app.bgm.enabled
      ? `🎧 ${app.bgm.pinnedTrackId && app.bgm.currentTrack ? app.bgm.currentTrack.shortName : "BGM 선곡"}`
      : "🔇 BGM OFF";
  }
  if (selectBtn) {
    selectBtn.textContent = app.bgm.enabled ? "🎧 BGM" : "🔇 BGM";
  }
  if (pauseToggle) {
    pauseToggle.textContent = app.bgm.enabled ? "🎶 BGM: ON" : "🔇 BGM: OFF";
  }
  if (pauseTheme) {
    pauseTheme.textContent = `🎧 ${app.bgm.currentTrack?.shortName || "BGM 선곡"}`;
  }
  renderBgmJukebox();
}

function renderBgmJukebox() {
  const modal = document.getElementById("bgm-jukebox-modal");
  if (!modal || !app.bgm) return;

  const nowEl = document.getElementById("bgm-now-playing");
  const dotEl = document.getElementById("bgm-eq-dot");
  if (nowEl) nowEl.textContent = app.bgm.getCurrentTrackTitle();
  if (dotEl) dotEl.classList.toggle("off", !app.bgm.enabled || app.bgm.muted);

  const btnToggle = document.getElementById("btn-jukebox-toggle");
  const btnAuto = document.getElementById("btn-jukebox-auto");
  const btnShuffle = document.getElementById("btn-jukebox-shuffle");
  const btnClimax = document.getElementById("btn-jukebox-climax");
  if (btnToggle) {
    btnToggle.textContent = app.bgm.enabled ? "🔊 BGM ON" : "🔇 BGM OFF";
    btnToggle.classList.toggle("active-mode", app.bgm.enabled);
  }
  if (btnAuto) {
    btnAuto.classList.toggle("active-mode", app.bgm.enabled && !app.bgm.pinnedTrackId && app.bgm.battleThemeMode === "auto");
  }
  if (btnShuffle) {
    btnShuffle.classList.toggle("active-mode", app.bgm.enabled && !app.bgm.pinnedTrackId && app.bgm.battleThemeMode === "shuffle");
  }
  if (btnClimax) {
    btnClimax.classList.toggle("active-mode", app.bgm.climaxMode);
  }

  const volSlider = document.getElementById("bgm-volume-slider");
  const volVal = document.getElementById("bgm-volume-val");
  const pct = Math.round((app.bgm.volume / 0.6) * 100);
  if (volSlider && document.activeElement !== volSlider) volSlider.value = String(pct);
  if (volVal) volVal.textContent = `${pct}%`;

  const groups = app.bgm.getAllTrackGroups();
  const activeId = app.bgm.enabled ? app.bgm.currentTrack?.id : null;

  const buildCards = (container, tracks, isCustom = false) => {
    if (!container) return;
    container.innerHTML = "";
    for (const tr of tracks) {
      const isPlaying = activeId === tr.id;
      const isPinned = app.bgm.pinnedTrackId === tr.id;
      const card = document.createElement("div");
      card.className = `jukebox-track-btn${isPlaying ? " playing" : ""}`;
      card.dataset.trackId = tr.id;

      const meta = tr.isCustom
        ? "내 로컬 오디오 파일"
        : `${tr.genre || "상황 전용"} · ${tr.bpm} BPM`;
      const badge = isPlaying ? (isPinned ? "📌 재생중" : "▶ 재생중") : "미리듣기";

      card.innerHTML = `
        <div class="jukebox-track-info">
          <div class="jukebox-track-name">${tr.name}</div>
          <div class="jukebox-track-meta">${meta}</div>
        </div>
        <span class="jukebox-track-badge">${badge}</span>
      `;
      if (isCustom) {
        const del = document.createElement("button");
        del.className = "jukebox-del-btn";
        del.textContent = "✕";
        del.title = "목록에서 제거";
        del.addEventListener("click", (ev) => {
          ev.stopPropagation();
          app.bgm.removeCustomTrack(tr.id);
          updateBgmUI();
        });
        card.appendChild(del);
      }
      card.addEventListener("click", () => {
        app.sound.unlock();
        app.bgm.selectTrack(tr.id, true);
        updateBgmUI();
      });
      container.appendChild(card);
    }
  };

  const customSec = document.getElementById("bgm-custom-section");
  if (customSec) customSec.classList.toggle("hidden", groups.custom.length === 0);
  buildCards(document.getElementById("bgm-custom-list"), groups.custom, true);
  buildCards(document.getElementById("bgm-battle-list"), groups.battle, false);
  buildCards(document.getElementById("bgm-scene-list"), groups.scene, false);
}

function openBgmJukebox() {
  app.sound.unlock();
  if (app.bgm && app.bgm.enabled && !app.bgm.currentTrack) {
    app.bgm.playScene(app.currentScreen === "select" ? "select" : "title");
  }
  app._jukeboxPausedBattle = false;
  if (app.currentScreen === "game" && app.battle && app.battle.phase !== "over" && !app.battle.paused) {
    app.battle.paused = true;
    app._jukeboxPausedBattle = true;
  }
  renderBgmJukebox();
  document.getElementById("bgm-jukebox-modal").classList.add("show");
}

function closeBgmJukebox() {
  document.getElementById("bgm-jukebox-modal").classList.remove("show");
  if (app._jukeboxPausedBattle && app.battle && app.currentScreen === "game") {
    app.battle.paused = false;
  }
  app._jukeboxPausedBattle = false;
  if (app.currentScreen === "game" && app.battle && app.bgm?.enabled && app.bgm.currentTrack) {
    app.battle.addFloatingText(app.battle.arenaW / 2, 130, `🎵 ${app.bgm.getCurrentTrackTitle()}`, "#00d2d3", 22);
  }
}

function updateArenaStatusBarVisibility() {
  const bar = document.getElementById("arena-status-bar");
  const pipBox = document.getElementById("pip-box");
  const perfHud = document.getElementById("perf-hud");
  if (!bar) return;
  const bothHidden = pipBox.classList.contains("hidden") && perfHud.classList.contains("hidden");
  bar.classList.toggle("hidden", bothHidden);
}

function updateFitnessHud() {
  const hud = document.getElementById("fitness-hud");
  if (!hud) return;
  const show = app.capturePreset === "full" && app.controlMode !== "button" && app.battle?.netRole !== "spectator";
  hud.classList.toggle("hidden", !show);
  if (!show) return;
  document.getElementById("fit-kcal").textContent = `🔥 ${app.fitness.kcal.toFixed(1)} kcal`;
  document.getElementById("fit-counts").textContent =
    `👊 ${app.fitness.punches} · 🦵 ${app.fitness.kicks} · 🧘 ${app.fitness.squats} · ⬆ ${app.fitness.jumps}`;
}

function recordFullBodyFitness(action, meta) {
  if (app.capturePreset !== "full" || app.controlMode === "button") return;
  app.fitness.active = true;
  const fullStyle = meta?.fullStyle || null;

  if (action === "guard") {
    if (fullStyle === "squatGuard") {
      const now = performance.now();
      if (now - app.fitness.lastSquatMs > 1200) {
        app.fitness.lastSquatMs = now;
        app.fitness.squats++;
        app.fitness.kcal += 0.48;
        app.battle?.triggerFullBodyCallout("squatGuard");
        updateFitnessHud();
      }
    }
    return;
  }

  if (action === "jab") {
    app.fitness.punches++;
    app.fitness.kcal += 0.20;
  } else if (action === "hadoken") {
    app.fitness.punches++;
    app.fitness.kcal += 0.30;
  } else if (action === "super") {
    app.fitness.punches++;
    app.fitness.kcal += 0.50;
  } else if (action === "kick") {
    app.fitness.kicks++;
    app.fitness.kcal += 0.45;
  } else if (action === "jump") {
    app.fitness.jumps++;
    app.fitness.kcal += 0.55;
  } else if (action === "dodgeLeft" || action === "dodgeRight") {
    app.fitness.steps++;
    app.fitness.kcal += 0.25;
  }
  if (fullStyle) {
    app.battle?.triggerFullBodyCallout(fullStyle);
  }
  updateFitnessHud();
}

/* =========================================================================
 * 1. CHARACTER & STAGE SELECT UI INITIALIZATION
 * ========================================================================= */
function buildSelectUI() {
  const charGrid = document.getElementById("char-grid");
  charGrid.innerHTML = "";
  app.portraitCanvases = [];

  for (const c of CHARACTERS) {
    const card = document.createElement("div");
    card.className = "char-card" + (c.id === app.selectedCharId ? " selected" : "");
    card.dataset.charId = c.id;

    const bars = (n) => "★".repeat(n) + "☆".repeat(5 - n);
    card.innerHTML = `
      <div class="char-card-top">
        <canvas class="char-portrait" width="136" height="152"></canvas>
        <div class="char-meta">
          <div class="char-name">${c.emoji} ${c.name}</div>
          <span class="char-style-badge">${c.style}</span>
          <div class="char-stats">
            공격 ${bars(c.stats.power)}<br/>
            속도 ${bars(c.stats.speed)}<br/>
            리치 ${bars(c.stats.range)}
          </div>
        </div>
      </div>
      <div class="char-moves-list">
        <div class="char-move-pill">약: ${c.moves.jab.shortLabel}</div>
        <div class="char-move-pill">강: ${c.moves.kick.shortLabel}</div>
        <div class="char-move-pill">특: ${c.moves.hadoken.shortLabel}</div>
        <div class="char-move-pill" style="color:#ffd32a;">필: ${c.moves.super.shortLabel}</div>
      </div>
    `;
    const pCanvas = card.querySelector("canvas");
    app.portraitCanvases.push({ canvas: pCanvas, charId: c.id });
    renderCharacterPortrait(pCanvas, c.id, 0);

    card.addEventListener("click", () => {
      app.sound.unlock();
      app.selectedCharId = c.id;
      app.dummy.setCharacter(c.id);
      document.querySelectorAll(".char-card").forEach(el =>
        el.classList.toggle("selected", el.dataset.charId === c.id)
      );
      document.getElementById("select-char-summary").textContent = `${c.emoji} ${c.name} — ${c.tagline}`;
      updateActionButtonLabels();
    });
    charGrid.appendChild(card);
  }

  const stageGrid = document.getElementById("stage-grid");
  stageGrid.innerHTML = "";
  for (const st of STAGES) {
    const card = document.createElement("div");
    card.className = "stage-card" + (st.id === app.selectedStageId ? " selected" : "");
    card.dataset.stageId = st.id;
    card.innerHTML = `
      <div class="stage-card-title">${st.emoji} ${st.name}</div>
      <div class="stage-card-desc">${st.desc}</div>
    `;
    card.addEventListener("click", () => {
      app.sound.unlock();
      app.selectedStageId = st.id;
      document.querySelectorAll(".stage-card").forEach(el =>
        el.classList.toggle("selected", el.dataset.stageId === st.id)
      );
      document.getElementById("select-stage-summary").textContent = `${st.emoji} ${st.name}`;
    });
    stageGrid.appendChild(card);
  }
}

function updateActionButtonLabels() {
  const localF = app.battle?.getLocalFighter();
  const charId = (app.currentScreen === "game" && localF) ? localF.charId : app.selectedCharId;
  const c = getCharacterById(charId);

  document.getElementById("btn-act-jab").innerHTML = `👊 ${c.moves.jab.shortLabel}<small>J / 약공격</small>`;
  document.getElementById("btn-act-kick").innerHTML = `🦵 ${c.moves.kick.shortLabel}<small>K / 강공격</small>`;
  document.getElementById("btn-act-hadoken").innerHTML = `🌀 ${c.moves.hadoken.shortLabel}<small>L / 특수기</small>`;
  document.getElementById("btn-super").innerHTML = `🔥 ${c.moves.super.shortLabel}<small>U / 필살기</small>`;

  // Also update Test screen dummy, character selector & 5-combo practice panel
  document.getElementById("dummy-char-label").textContent = `${c.emoji} ${c.shortName} 연습 더미`;
  const testCharSel = document.getElementById("test-char-select");
  if (testCharSel && testCharSel.value !== app.selectedCharId) {
    testCharSel.value = app.selectedCharId;
  }
  document.getElementById("chk-title-jab").textContent = `약공격 (${c.moves.jab.shortLabel})`;
  document.getElementById("chk-title-kick").textContent = `강공격 (${c.moves.kick.shortLabel})`;
  document.getElementById("chk-title-hadoken").textContent = `특수기 (${c.moves.hadoken.shortLabel})`;
  document.getElementById("chk-title-super").textContent = `필살기 (${c.moves.super.shortLabel})`;
  renderTestComboPanel();
}

function renderTestComboPanel() {
  const grid = document.getElementById("test-combo-grid");
  const progEl = document.getElementById("test-combo-progress");
  const trailEl = document.getElementById("test-combo-trail");
  if (!grid) return;

  const combos = getCharacterCombos(app.selectedCharId);
  const now = performance.now();
  let doneCnt = 0;

  grid.innerHTML = "";
  for (const combo of combos) {
    const isDone = !!app.testCombosDone[combo.id];
    if (isDone) doneCnt++;
    const matchedLen = app.testComboTracker.getMatchedPrefixLen(combo.seq, now);

    const card = document.createElement("div");
    card.className = "combo-practice-card" +
      (isDone ? " done" : "") +
      (matchedLen > 0 ? " in-progress" : "");
    card.dataset.comboId = combo.id;

    const stepsHtml = combo.seq.map((s, idx) =>
      `<span class="combo-step-chip${idx < matchedLen ? " lit" : ""}">${STEP_LABELS_KR[s] || s}</span>`
    ).join(`<span style="color:#70a1ff;font-weight:900;">→</span>`);

    card.innerHTML = `
      <div class="combo-card-top">
        <span class="combo-card-name">${combo.emoji} ${combo.name}</span>
        <span class="combo-card-badge">${isDone ? "성공 ✓" : (matchedLen > 0 ? `${matchedLen}/${combo.seq.length}` : "연습")}</span>
      </div>
      <div class="combo-step-row">${stepsHtml}</div>
      <div class="combo-card-desc">${combo.desc}</div>
    `;
    card.addEventListener("click", () => {
      app.sound.unlock();
      app.dummy.triggerCombo(combo);
      app.sound.play(combo.sfx || "super");
      selectDemoAction(combo.seq[0], false);
    });
    grid.appendChild(card);
  }

  if (progEl) progEl.textContent = `${doneCnt} / ${combos.length} 성공`;
  if (trailEl) {
    const active = app.testComboTracker.getActiveSteps(now);
    if (active.length === 0) {
      trailEl.innerHTML = `모션을 2.5초 이내에 이어서 취하면 <strong>${getCharacterById(app.selectedCharId).shortName}</strong> 고유 연계 필살기 5종이 발동합니다! (카드 클릭 시 시범)`;
    } else {
      trailEl.innerHTML = `<span style="color:#ffd32a;font-weight:800;">연계 입력 중:</span> ` +
        active.map(s => `<span class="combo-trail-pill">${STEP_LABELS_KR[s] || s}</span>`).join(" → ");
    }
  }
}

/* =========================================================================
 * 2. VISION ENGINE & PRESET / STAND HUD MANAGEMENT
 * ========================================================================= */
function getActiveTestMode() {
  if (!app.testPhoneMode) return app.capturePreset;
  return app.imuStyle === "real" ? "phoneReal" : "phone";
}

function setImuStyle(style) {
  app.imuStyle = style === "snap" ? "snap" : "real";
  app.imu.setStyle(app.imuStyle);
  document.querySelectorAll("[data-imustyle]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.imustyle === app.imuStyle);
  });
  updatePadPostureUI(app.imu.livePosture, app.imu.autoGuardActive);
  if (app.testPhoneMode) {
    applyTestModeUI();
  }
}

function applyTestModeUI() {
  const mode = getActiveTestMode();
  const isPhone = app.testPhoneMode;
  const isReal = isPhone && app.imuStyle === "real";

  // Sync Test Screen 4 tabs cleanly without affecting Title / Game HUD camera presets
  document.querySelectorAll("#test-preset-tabs [data-preset]").forEach(btn => {
    btn.classList.toggle("active", !isPhone && btn.dataset.preset === app.capturePreset);
  });
  document.getElementById("btn-test-tab-phone").classList.toggle("active", isPhone);
  document.getElementById("test-cam-box").classList.toggle("phone-mode", isPhone);
  document.getElementById("test-phone-box").classList.toggle("hidden", !isPhone);
  document.querySelectorAll("#test-phone-style-tabs [data-imustyle]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.imustyle === app.imuStyle);
  });

  const guide = PRESET_CHECKLIST_GUIDES[mode] || PRESET_CHECKLIST_GUIDES.hand;
  for (const key of ["jab", "kick", "hadoken", "guard", "super", "dodge", "jump"]) {
    const iconEl = document.getElementById(`chk-icon-${key}`);
    if (iconEl) iconEl.innerHTML = getMotionIconSvg(mode, key);
  }
  const tiltRef = isPhone ? app.imu.getThresholds().tiltDeg : app.vision.tiltThreshold;
  document.getElementById("chk-sub-jab").textContent = guide.jab;
  document.getElementById("chk-sub-kick").textContent = guide.kick;
  document.getElementById("chk-sub-hadoken").textContent = guide.hadoken;
  document.getElementById("chk-sub-guard").textContent = guide.guard;
  document.getElementById("chk-sub-super").textContent = guide.super;
  document.getElementById("chk-sub-dodge").textContent = guide.dodge(tiltRef);
  document.getElementById("chk-sub-jump").textContent = guide.jump;
  document.getElementById("sensitivity-label").textContent =
    isPhone ? (isReal ? "리얼 펀치·가드 민감도" : "폰 스냅·기울기 민감도")
      : mode === "hand" ? "고개 기울기 민감도"
      : mode === "full" ? "전신 회피·점프 민감도"
      : "상반신 회피·점프 민감도";

  if (isPhone) {
    const statusEl = document.getElementById("test-phone-status");
    const sensorBtn = document.getElementById("btn-test-phone-sensor");
    if (app.tvLink.isHostActive()) {
      statusEl.textContent = `📺 TV 연결 활성 [${app.tvLink.roomCode}] — 내 스마트폰을 움직여 TV 더미로 바로 연습하세요!`;
    } else if (app.imu.active) {
      statusEl.textContent = isReal
        ? "🥊 리얼 격투 ON! 직선 잽 · 옆 훅 · 수평 장풍 · 얼굴 앞 세우면 자동 가드!"
        : "📡 스냅 모드 ON! 손목 스냅 · 강스윙 · 위로 들기 · 좌/우 기울기!";
    } else if (app.imu.needsExplicitPermission()) {
      statusEl.textContent = "위 '📡 센서 켜기' 버튼을 한 번 눌러 스마트폰 움직임 센서를 켜세요!";
    } else {
      statusEl.textContent = isReal
        ? "🥊 폰을 주먹처럼 쥐고 잽·훅·수평 장풍·얼굴 앞 수직 가드(자동!)를 연습하세요!"
        : "📱 스마트폰 스냅·기울기 또는 하단 버튼/키보드로 연습하세요!";
    }
    sensorBtn.textContent = app.imu.active ? "📡 센서 ON" : "📡 센서 켜기";
    sensorBtn.classList.toggle("active-toggle", app.imu.active);
    app.imu.setSuperReady(isReal && app.watchingAction === "super");
  }

  selectDemoAction(app.watchingAction);
}

async function setCapturePreset(preset) {
  const safePreset = CAPTURE_PRESETS[preset] ? preset : "upper";
  app.capturePreset = safePreset;

  // Sync Title and Game HUD camera preset buttons
  document.querySelectorAll("#title-preset-tabs [data-preset], #hud-preset-group [data-preset]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.preset === safePreset);
  });

  const info = CAPTURE_PRESETS[safePreset];
  document.getElementById("title-preset-desc").textContent = info.desc;

  setStandHud(info.standHud);
  document.getElementById("btn-hud-calibrate").style.display = safePreset === "hand" ? "none" : "inline-block";

  applyTestModeUI();
  updateFitnessHud();
  await app.vision.setPreset(safePreset);
}

function selectDemoAction(actionKey, keepAuto = app.demoPlayer.autoCycle) {
  app.watchingAction = actionKey || "jab";
  app.demoPlayer.setTarget(getActiveTestMode(), app.watchingAction, keepAuto);
  if (app.testPhoneMode && app.imuStyle === "real") {
    // Allow practicing hands-free sky-uppercut SUPER when viewing the super action!
    app.imu.setSuperReady(app.watchingAction === "super");
  }
  document.querySelectorAll(".check-card").forEach(card => {
    card.classList.toggle("watching", card.dataset.check === app.watchingAction);
  });
}

function setStandHud(enabled) {
  app.standHud = !!enabled;
  const gameScreen = document.getElementById("game-screen");
  gameScreen.classList.toggle("stand-hud", app.standHud);
  document.getElementById("btn-stand-hud").classList.toggle("active-toggle", app.standHud);
}

function setControlMode(mode) {
  app.controlMode = mode;

  document.querySelectorAll("#title-mode-tabs .mode-tab").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.mode === mode);
  });
  document.getElementById("title-mode-desc").textContent = MODE_DESCRIPTIONS[mode];

  document.querySelectorAll("#hud-mode-group .hud-mode-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.mode === mode);
  });

  const touchControls = document.getElementById("touch-controls");
  const pipBox = document.getElementById("pip-box");
  touchControls.classList.toggle("hidden", mode === "motion");
  pipBox.classList.toggle("hidden", mode === "button");
  updateArenaStatusBarVisibility();
  updateFitnessHud();

  if (app.currentScreen === "game") {
    if (mode === "button") {
      app.battle.guardHoldMotion = false;
      app.vision.stopCameraCompletely();
      document.getElementById("vision-banner").classList.remove("show");
    } else {
      app.vision.startCamera(
        document.getElementById("pip-video"),
        document.getElementById("pip-overlay-canvas")
      );
    }
  }
}

app.vision.onStatusChange = (msg, isError) => {
  const banner = document.getElementById("vision-banner");
  if (msg) {
    banner.textContent = msg;
    banner.style.borderColor = isError ? "#ff4757" : "rgba(255, 165, 2, 0.6)";
    banner.style.color = isError ? "#ff9aa2" : "#ffd32a";
    banner.classList.add("show");
  } else {
    banner.classList.remove("show");
  }
  if (app.currentScreen === "test" && msg) {
    document.getElementById("test-cam-live").innerHTML =
      `<div style="color:${isError ? "#ff6b81" : "#ffd32a"}">${msg}</div>`;
  }
};

app.vision.onFrameResult = (info) => {
  if (app.currentScreen === "test") {
    const pct = Math.round((info.score || 0) * 100);
    document.getElementById("test-cam-live").innerHTML =
      `<div><strong>${info.label}</strong> ${info.mode === "hand" && pct > 0 ? `(${pct}%)` : ""}</div>` +
      `<div style="color:${info.distanceOk ? "#2ed573" : "#ffd32a"};">${info.subLabel}</div>`;

    const clamped = Math.max(-info.meterMax, Math.min(info.meterMax, info.meterValue || 0));
    const dotPct = 50 + (clamped / info.meterMax) * 50;
    document.getElementById("tilt-meter-dot").style.left = `${dotPct}%`;
  } else if (app.currentScreen === "game") {
    document.getElementById("pip-gesture").textContent = info.label;
    document.getElementById("pip-tilt").textContent = info.subLabel;
    app.battle.guardHoldMotion = info.isGuarding;
  }
};

app.vision.onConfirmedAction = (action, meta) => {
  if (app.currentScreen === "test") {
    handleTestRecognized(action);
  } else if (app.currentScreen === "game" && app.controlMode !== "button") {
    recordFullBodyFitness(action, meta);
    if (action !== "guard") {
      dispatchLocalPlayerAction(action);
    }
  }
};

/* =========================================================================
 * 3. UNIFIED LOCAL ACTION DISPATCH (Offline / Host / Client)
 * ========================================================================= */
function dispatchLocalPlayerAction(action) {
  if (app.battle.netRole === "spectator") return;
  if (app.battle.netRole === "client") {
    app.net.sendClientInput(action);
  } else {
    app.battle.handleLocalAction(action);
  }
}

/* =========================================================================
 * 4. BATTLE HUD RENDERING (Dirty-Checked Zero-Thrash DOM Updates!)
 * ========================================================================= */
let _hudDom = null;
function getHudDom() {
  if (!_hudDom) {
    _hudDom = {
      hp1v1: document.getElementById("hud-hp-1v1"),
      hpMulti: document.getElementById("hud-hp-multi"),
      timer1v1: document.getElementById("hud-timer"),
      timerMulti: document.getElementById("hud-timer-multi"),
      p1Name: document.getElementById("p1-name"),
      p1Fill: document.getElementById("p1-hp-fill"),
      p1Trail: document.getElementById("p1-hp-trail"),
      p1Text: document.getElementById("p1-hp-text"),
      p2Name: document.getElementById("p2-name"),
      p2Fill: document.getElementById("p2-hp-fill"),
      p2Trail: document.getElementById("p2-hp-trail"),
      p2Text: document.getElementById("p2-hp-text"),
      multiLeft: document.getElementById("multi-hp-left"),
      multiRight: document.getElementById("multi-hp-right"),
      supFill: document.getElementById("super-fill"),
      supLabel: document.getElementById("super-label"),
      supPct: document.getElementById("super-pct"),
      supBtn: document.getElementById("btn-super")
    };
  }
  return _hudDom;
}

const hudCache = {
  modeKey: "",
  timer: "",
  p1Name: "", p1Hp: -1,
  p2Name: "", p2Hp: -1,
  sup: -1,
  multiEls: [],
  multiHp: []
};

function renderBattleHUD({ isTraining, roundTimer, fighters, localFighter, trainingInfo }) {
  const hudDom = getHudDom();
  const timerStr = isTraining ? "∞" : String(Math.ceil(roundTimer)).padStart(2, "0");

  if (isTraining && trainingInfo) {
    const logEl = document.getElementById("training-log");
    if (logEl && trainingInfo.lastMove) {
      logEl.textContent = `최근 기술: ${trainingInfo.lastMove} | 콤보: ${trainingInfo.comboHits} HITS (누적 -${trainingInfo.comboDmg})`;
    }
  }

  if (fighters.length <= 2) {
    if (hudCache.modeKey !== "1v1") {
      hudCache.modeKey = "1v1";
      hudDom.hp1v1.classList.remove("hidden");
      hudDom.hpMulti.classList.add("hidden");
      hudCache.p1Hp = -1;
      hudCache.p2Hp = -1;
      hudCache.p1Name = "";
      hudCache.p2Name = "";
    }
    if (hudCache.timer !== timerStr) {
      hudCache.timer = timerStr;
      hudDom.timer1v1.textContent = timerStr;
    }

    const f1 = fighters[0];
    if (f1) {
      const hp1 = Math.ceil(f1.hp);
      const name1 = `${getCharacterById(f1.charId).emoji} ${f1.label} (${getCharacterById(f1.charId).shortName})`;
      if (hudCache.p1Name !== name1) { hudCache.p1Name = name1; hudDom.p1Name.textContent = name1; }
      if (hudCache.p1Hp !== hp1) {
        hudCache.p1Hp = hp1;
        const pct1 = `${Math.max(0, Math.round((f1.hp / f1.maxHp) * 100))}%`;
        hudDom.p1Fill.style.width = pct1;
        hudDom.p1Trail.style.width = pct1;
        hudDom.p1Text.textContent = String(hp1);
      }
    }
    const f2 = fighters[1];
    if (f2) {
      const hp2 = Math.ceil(f2.hp);
      const name2 = `${getCharacterById(f2.charId).emoji} ${f2.label} (${getCharacterById(f2.charId).shortName})`;
      if (hudCache.p2Name !== name2) { hudCache.p2Name = name2; hudDom.p2Name.textContent = name2; }
      if (hudCache.p2Hp !== hp2) {
        hudCache.p2Hp = hp2;
        const pct2 = `${Math.max(0, Math.round((f2.hp / f2.maxHp) * 100))}%`;
        hudDom.p2Fill.style.width = pct2;
        hudDom.p2Trail.style.width = pct2;
        hudDom.p2Text.textContent = String(hp2);
      }
    }
  } else {
    const sig = fighters.map(f => `${f.slotIndex}:${f.charId}:${f.team || ""}:${f.label}`).join("|");
    if (hudCache.modeKey !== sig) {
      hudCache.modeKey = sig;
      hudDom.hp1v1.classList.add("hidden");
      hudDom.hpMulti.classList.remove("hidden");
      const half = Math.ceil(fighters.length / 2);

      const buildBar = (f, alignClass, idx) => {
        const c = getCharacterById(f.charId);
        const teamClass = f.team === "red" ? "team-red" : f.team === "blue" ? "team-blue" : "";
        const nameColor = f.isLocalPlayer ? "#2ed573" : (f.team === "red" ? "#ff6b81" : f.team === "blue" ? "#70a1ff" : "#f5f7ff");
        return `
          <div class="fighter-hp-wrap ${alignClass} ${teamClass}" data-mwrap="${idx}">
            <div class="fighter-name-row">
              <span style="color:${nameColor};">${c.emoji}${f.label}</span>
              <span data-mtxt="${idx}">${Math.ceil(f.hp)}</span>
            </div>
            <div class="hp-track">
              <div class="hp-fill" data-mfill="${idx}" style="width:100%;"></div>
            </div>
          </div>
        `;
      };

      hudDom.multiLeft.innerHTML = fighters.slice(0, half).map((f, i) => buildBar(f, "left-align", i)).join("");
      hudDom.multiRight.innerHTML = fighters.slice(half).map((f, i) => buildBar(f, "right-align", half + i)).join("");
      hudCache.multiEls = fighters.map((_, i) => ({
        wrap: hudDom.hpMulti.querySelector(`[data-mwrap="${i}"]`),
        txt: hudDom.hpMulti.querySelector(`[data-mtxt="${i}"]`),
        fill: hudDom.hpMulti.querySelector(`[data-mfill="${i}"]`)
      }));
      hudCache.multiHp = fighters.map(() => -1);
    }

    if (hudCache.timer !== timerStr) {
      hudCache.timer = timerStr;
      hudDom.timerMulti.textContent = timerStr;
    }

    // Update ONLY changed fighters' width & text (ZERO innerHTML thrashing at 60fps!)
    for (let i = 0; i < fighters.length; i++) {
      const f = fighters[i];
      const hp = f.state === "KO" ? -99 : Math.ceil(f.hp);
      if (hudCache.multiHp[i] === hp) continue;
      hudCache.multiHp[i] = hp;
      const el = hudCache.multiEls[i];
      if (!el) continue;
      const pct = Math.max(0, Math.round((f.hp / f.maxHp) * 100));
      el.fill.style.width = `${pct}%`;
      el.txt.textContent = f.state === "KO" ? "KO" : String(Math.ceil(f.hp));
      el.wrap.classList.toggle("ko-dim", f.state === "KO");
    }
  }

  if (localFighter) {
    const sup = Math.floor(localFighter.superGauge);
    if (hudCache.sup !== sup) {
      hudCache.sup = sup;
      const ready = sup >= 100;
      hudDom.supFill.style.width = `${sup}%`;
      hudDom.supFill.classList.toggle("ready", ready);
      hudDom.supLabel.classList.toggle("ready", ready);
      hudDom.supLabel.textContent = ready ? "🔥 SUPER READY!" : "SUPER";
      hudDom.supPct.textContent = `${sup}%`;
      hudDom.supBtn.classList.toggle("ready", ready);
    }
  }

  // Dynamic Low-HP Climax BGM boost (+7% tempo & intense drums when any fighter drops <= 30% HP!)
  if (app.bgm && !isTraining && fighters.length > 0) {
    let minRatio = 1;
    for (const f of fighters) {
      if (f.state !== "KO" && f.maxHp > 0) {
        minRatio = Math.min(minRatio, f.hp / f.maxHp);
      }
    }
    app.bgm.setClimax(minRatio <= 0.30);
  }
}

/* =========================================================================
 * 5. MULTIPLAYER LOBBY BINDINGS (WebRTC P2P + Local Tab Test)
 * ========================================================================= */
app.net.onStatus = (msg, isError) => {
  const el = document.getElementById("lobby-status");
  el.textContent = msg;
  el.classList.toggle("error", !!isError);
};

app.net.onLobbyUpdate = (view) => {
  const inRoom = view.role === "host" || view.role === "client" || view.role === "spectator";
  document.getElementById("lobby-entry-panel").style.display = inRoom ? "none" : "flex";
  document.getElementById("lobby-room-panel").style.display = inRoom ? "flex" : "none";
  if (!inRoom) return;

  document.getElementById("lobby-room-code").textContent = view.roomCode;
  document.getElementById("lobby-role-badge").textContent =
    view.role === "host" ? "👑 방장 (Host)" :
    view.role === "spectator" ? "👁️ 관전자" :
    `🎮 참가자 (P${view.localSlot + 1})`;

  const specBar = document.getElementById("lobby-spectators-bar");
  const specList = view.spectators || [];
  if (specList.length > 0) {
    specBar.style.display = "block";
    document.getElementById("lobby-spectators-text").textContent =
      `${specList.length}명 (${specList.map(s => s.name).join(", ")})`;
  } else {
    specBar.style.display = "none";
  }

  const isHost = view.role === "host";
  document.getElementById("host-room-controls").style.display = isHost ? "flex" : "none";
  document.getElementById("host-start-bar").style.display = isHost ? "flex" : "none";
  document.getElementById("lobby-host-mode").value = view.matchMode;
  document.getElementById("lobby-host-stage").value = view.stageId;

  const grid = document.getElementById("lobby-slots-grid");
  grid.innerHTML = "";
  const maxP = view.matchMode === "1v1" ? 2 : 4;

  for (let i = 0; i < maxP; i++) {
    const slot = view.slots.find(s => s.slotIndex === i);
    const card = document.createElement("div");

    if (!slot) {
      card.className = "slot-card";
      card.innerHTML = `
        <div class="slot-head"><span style="color:var(--text-dim);">빈 슬롯 P${i + 1}</span><span>대기 중...</span></div>
        <div style="font-size:0.74rem;color:var(--text-dim);">방 코드 [${view.roomCode}] 공유 또는 CPU 채우기</div>
      `;
      grid.appendChild(card);
      continue;
    }

    const isMe = slot.slotIndex === view.localSlot && !slot.isCpu;
    const teamCls = view.matchMode === "2v2" ? (slot.team === "red" ? "team-red" : "team-blue") : "";
    card.className = `slot-card ${teamCls} ${isMe ? "is-me" : ""}`;

    const charOptions = CHARACTERS.map(c =>
      `<option value="${c.id}" ${c.id === slot.charId ? "selected" : ""}>${c.emoji} ${c.name}</option>`
    ).join("");

    const teamBadge = view.matchMode === "2v2"
      ? `<button class="btn-ghost btn-team-toggle" style="padding:2px 7px;font-size:0.7rem;">${slot.team === "red" ? "🔴 RED" : "🔵 BLUE"}</button>`
      : `<span style="font-size:0.72rem;color:#ffd32a;">${slot.isHost ? "방장" : slot.isCpu ? "CPU" : "참가자"}</span>`;

    card.innerHTML = `
      <div class="slot-head">
        <span>${isMe ? "⭐ " : ""}${slot.name}</span>
        ${teamBadge}
      </div>
      <select class="slot-select slot-char-sel" ${isMe ? "" : "disabled"}>${charOptions}</select>
    `;

    if (isMe) {
      card.querySelector(".slot-char-sel").addEventListener("change", (e) => {
        app.selectedCharId = e.target.value;
        app.net.updateMyProfile({ charId: e.target.value });
      });
      const teamBtn = card.querySelector(".btn-team-toggle");
      if (teamBtn) {
        teamBtn.addEventListener("click", () => {
          const nextTeam = slot.team === "red" ? "blue" : "red";
          app.net.updateMyProfile({ team: nextTeam });
        });
      }
    }
    grid.appendChild(card);
  }
};

app.net.onStartMatch = (config) => {
  app.lastMatchConfig = {
    ...config,
    netRole: app.net.role === "spectator" ? "spectator" : "client",
    localSlot: app.net.localSlot
  };
  launchBattle(app.lastMatchConfig);
};

app.net.onRemoteInput = (slotIndex, action) => {
  app.battle.handleFighterAction(slotIndex, action);
};

app.net.onRemoteGuard = (slotIndex, active) => {
  app.battle.setFighterGuard(slotIndex, active);
};

app.net.onStateSnapshot = (snap) => {
  if (app.currentScreen === "game" && (app.battle.netRole === "client" || app.battle.netRole === "spectator")) {
    app.battle.applyNetState(snap);
  }
};

app.net.onReturnLobby = () => {
  switchScreen("lobby");
};

/* =========================================================================
 * 6. SCREEN ROUTING & MATCH START
 * ========================================================================= */
function buildOfflineMatchConfig() {
  const mode = app.selectedOfflineMode;
  const otherChars = CHARACTERS.filter(c => c.id !== app.selectedCharId).map(c => c.id);
  const pickCpuChar = (idx) => {
    if (idx === 0 && app.selectedCpuCharId !== "random") return app.selectedCpuCharId;
    return otherChars[idx % otherChars.length];
  };

  let roster = [];
  if (mode === "1v1") {
    roster = [
      { slotIndex: 0, charId: app.selectedCharId, label: "P1 (나)", isCpu: false, team: null },
      { slotIndex: 1, charId: pickCpuChar(0), label: "CPU", isCpu: true, team: null }
    ];
  } else if (mode === "ffa") {
    roster = [
      { slotIndex: 0, charId: app.selectedCharId, label: "P1 (나)", isCpu: false, team: null },
      { slotIndex: 1, charId: pickCpuChar(0), label: "CPU 2", isCpu: true, team: null },
      { slotIndex: 2, charId: pickCpuChar(1), label: "CPU 3", isCpu: true, team: null },
      { slotIndex: 3, charId: pickCpuChar(2), label: "CPU 4", isCpu: true, team: null }
    ];
  } else {
    roster = [
      { slotIndex: 0, charId: app.selectedCharId, label: "P1 (나)", isCpu: false, team: "red" },
      { slotIndex: 1, charId: pickCpuChar(0), label: "ALLY", isCpu: true, team: "red" },
      { slotIndex: 2, charId: pickCpuChar(1), label: "CPU 3", isCpu: true, team: "blue" },
      { slotIndex: 3, charId: pickCpuChar(2), label: "CPU 4", isCpu: true, team: "blue" }
    ];
  }

  return {
    matchMode: mode,
    stageId: app.selectedStageId,
    netRole: "offline",
    localSlot: 0,
    roster
  };
}

function buildTrainingMatchConfig() {
  const dummyChar = app.selectedCpuCharId !== "random"
    ? app.selectedCpuCharId
    : (CHARACTERS.find(c => c.id !== app.selectedCharId)?.id || "elena");
  return {
    matchMode: "training",
    isTraining: true,
    stageId: app.selectedStageId,
    netRole: "offline",
    localSlot: 0,
    roster: [
      { slotIndex: 0, charId: app.selectedCharId, label: "P1 (연습)", isCpu: false, team: null },
      { slotIndex: 1, charId: dummyChar, label: "연습 상대", isCpu: true, team: null }
    ]
  };
}

function updateRecordButtonUI() {
  const btn = document.getElementById("btn-record-toggle");
  if (!btn || !app.recorder) return;
  if (app.recorder.recording) {
    btn.classList.add("recording");
    btn.textContent = `⏹ REC ${app.recorder.getElapsedLabel()}`;
  } else {
    btn.classList.remove("recording");
    btn.textContent = "⏺ 녹화";
  }
}

function launchBattle(config) {
  app.lastMatchConfig = config;
  app.battle.gameSpeed = app.speedOptions[app.speedIdx];
  app.battle.startMatch(config);
  resetFitnessStats();
  switchScreen("game");
  updateActionButtonLabels();

  const isSpec = config.netRole === "spectator";
  const isTrain = !!config.isTraining || config.matchMode === "training";
  const isTvActive = app.tvLink.isHostActive();
  const isTvMatch = !!config.isTvMode;
  document.getElementById("spectator-banner").classList.toggle("hidden", !isSpec);
  document.getElementById("training-bar").classList.toggle("hidden", !isTrain);
  document.getElementById("tv-live-banner").classList.toggle("hidden", !isTvActive);
  if (isTvActive) {
    document.getElementById("tv-live-banner-text").textContent =
      `📺 TV 모드 [${app.tvLink.roomCode}] · 연결된 스마트폰 ${app.tvLink.getConnectedCount()}대`;
  }
  if (isTvMatch) {
    setStandHud(true);
    app.vision.stopCameraCompletely();
    document.getElementById("pip-box").classList.add("hidden");
    document.getElementById("touch-controls").classList.add("hidden");
  } else {
    document.getElementById("touch-controls").classList.toggle("hidden", isSpec || app.controlMode === "motion");
    if (isSpec) {
      app.vision.stopCameraCompletely();
      document.getElementById("pip-box").classList.add("hidden");
    }
  }
  updateArenaStatusBarVisibility();

  // Situation-matched BGM: Lo-Fi Dojo for training (unless user pinned a battle theme), 6 diverse battle themes for fights!
  if (app.bgm) {
    if (isTrain && app.bgm.battleThemeMode === "auto") {
      app.bgm.playScene("training");
    } else {
      app.bgm.playBattle(config.stageId, true);
    }
    updateBgmUI();
  }

  // Auto-start match recording for regular battles (not training unless manually clicked)
  if (app.recorder) {
    app.recorder.stop().then(() => {
      if (!isTrain && app.recorder.autoRecord && app.recorder.isSupported()) {
        app.recorder.start();
      }
      updateRecordButtonUI();
    });
  }
}

async function switchScreen(target) {
  if (app.currentScreen === "game" && target !== "game" && app.recorder?.recording) {
    await app.recorder.stop();
    updateRecordButtonUI();
  }
  if ((app.currentScreen === "pad" && target !== "pad") || (app.currentScreen === "test" && target !== "test" && target !== "pad")) {
    app.imu.stop();
    app.padGuardManual = false;
    app.padGuardActive = false;
  }
  app.currentScreen = target;
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(`${target}-screen`).classList.add("active");
  document.getElementById("pause-modal").classList.remove("show");
  document.getElementById("result-modal").classList.remove("show");

  if (target === "title" || target === "select" || target === "lobby" || target === "guide" || target === "tv" || target === "pad") {
    app.battle.running = false;
    app.vision.stopCameraCompletely();
    if (target === "title") app.net.disconnect();
    if (app.bgm && target !== "pad") {
      app.bgm.playScene(target === "select" ? "select" : "title");
      updateBgmUI();
    }
    if (target === "pad" && app.bgm) {
      // Keep smartphone controller silent on BGM so audio plays cleanly from TV!
      app.bgm.stop();
    }
    if (target === "tv") {
      renderTvHostUI(app.tvLink.getView());
    }
  } else if (target === "test") {
    app.battle.running = false;
    app.dummy.setCharacter(app.selectedCharId);
    updateActionButtonLabels();
    updateTiltMeterZones();
    applyTestModeUI();
    if (app.bgm) {
      app.bgm.playScene("select");
      updateBgmUI();
    }
    if (app.testPhoneMode) {
      app.vision.stopCameraCompletely();
      if (app.imu.isSupported() && !app.imu.needsExplicitPermission() && !app.imu.active) {
        app.imu.start();
        applyTestModeUI();
      }
    } else {
      await app.vision.startCamera(
        document.getElementById("test-video"),
        document.getElementById("test-overlay-canvas")
      );
    }
  } else if (target === "game") {
    if (app.battle.netRole !== "spectator" && !app.lastMatchConfig?.isTvMode) {
      setControlMode(app.controlMode);
    }
  }
}

/* =========================================================================
 * 7. MOTION CALIBRATION CHECKLIST
 * ========================================================================= */
function handleTestRecognized(action) {
  // Check 5-combo finisher chain first!
  const matchedCombo = app.testComboTracker.push(app.selectedCharId, action, performance.now());
  if (matchedCombo) {
    app.testCombosDone[matchedCombo.id] = true;
    app.dummy.triggerCombo(matchedCombo);
    app.sound.play("justGuard");
    app.sound.play(matchedCombo.sfx || "super");
  } else {
    app.dummy.trigger(action);
  }
  renderTestComboPanel();

  const key = (action === "dodgeLeft" || action === "dodgeRight") ? "dodge" : action;
  const card = document.querySelector(`.check-card[data-check="${key}"]`);
  if (card) {
    const wasDone = app.checklist[key];
    app.checklist[key] = true;
    card.classList.add("done", "pulse");
    setTimeout(() => card.classList.remove("pulse"), 360);
    card.querySelector(".check-status").textContent = "완료 ✓";

    if (!matchedCombo && (!wasDone || action !== "guard")) app.sound.play("checkOk");

    const doneCount = Object.values(app.checklist).filter(Boolean).length;
    document.getElementById("test-progress-badge").textContent = `${doneCount} / 7 완료`;

    // Auto-advance demo video to next uncompleted action!
    if (key === app.watchingAction) {
      const order = ["jab", "kick", "hadoken", "guard", "super", "dodge", "jump"];
      const nextTodo = order.find(k => !app.checklist[k]);
      if (nextTodo) selectDemoAction(nextTodo);
    }
  }

  const c = getCharacterById(app.selectedCharId);
  const nameMap = {
    jab: `${c.moves.jab.name} 인식 완료!`,
    kick: `${c.moves.kick.name} 인식 완료!`,
    hadoken: `${c.moves.hadoken.name} 인식 완료!`,
    guard: "가드 방어 인식 완료!",
    super: `${c.moves.super.name} 인식 완료!`,
    dodgeLeft: "좌 회피 인식 완료!",
    dodgeRight: "우 회피 인식 완료!",
    jump: "⬆ 점프 인식 완료!"
  };
  const toast = document.getElementById("test-toast");
  toast.textContent = matchedCombo
    ? `✨ 연계 필살기 성공! ${matchedCombo.emoji} ${matchedCombo.name}!!`
    : (nameMap[action] || "인식 완료!");
  toast.classList.add("show");
  clearTimeout(app.toastTimer);
  app.toastTimer = setTimeout(() => toast.classList.remove("show"), matchedCombo ? 1700 : 1100);
}

function resetChecklist() {
  for (const k of Object.keys(app.checklist)) app.checklist[k] = false;
  app.testComboTracker.reset();
  app.testCombosDone = {};
  document.querySelectorAll(".check-card").forEach(card => {
    card.classList.remove("done", "pulse");
    card.querySelector(".check-status").textContent = "대기";
  });
  document.getElementById("test-progress-badge").textContent = "0 / 7 완료";
  app.dummy.actionLabel = "모션을 취해보세요";
  renderTestComboPanel();
  selectDemoAction("jab");
}

function updateTiltMeterZones() {
  const th = app.vision.tiltThreshold;
  const pct = Math.min(48, (th / 35) * 50);
  const zLeft = document.getElementById("tilt-zone-left");
  const zRight = document.getElementById("tilt-zone-right");
  zLeft.style.left = "0%";
  zLeft.style.width = `${50 - pct}%`;
  zRight.style.left = `${50 + pct}%`;
  zRight.style.width = `${50 - pct}%`;
  if (app.capturePreset === "hand") {
    document.getElementById("chk-sub-dodge").textContent = `고개 ±${th}° 기울이기`;
  }
}

/* =========================================================================
 * 8. RESULT MODAL & EVENT BINDINGS
 * ========================================================================= */
async function showResultModal(res) {
  const title = document.getElementById("result-title");
  title.textContent = res.headline || (res.localWon ? "🏆 YOU WIN!" : "💀 DEFEAT");
  title.style.color = res.localWon ? "#ffd32a" : "#ff4757";
  document.getElementById("result-desc").textContent = res.desc || "";
  document.getElementById("stat-combo").textContent = `${res.stats?.maxCombo || 0} HITS`;
  document.getElementById("stat-jguard").textContent = `${res.stats?.justGuards || 0}회`;
  document.getElementById("stat-pdodge").textContent = `${res.stats?.perfectDodges || 0}회`;

  const fitBox = document.getElementById("result-fitness-box");
  const hasFit = app.capturePreset === "full" && app.controlMode !== "button" &&
    (app.fitness.active || app.fitness.kcal > 0);
  if (fitBox) {
    fitBox.classList.toggle("hidden", !hasFit);
    if (hasFit) {
      document.getElementById("res-fit-kcal").textContent = `${app.fitness.kcal.toFixed(1)} kcal`;
      document.getElementById("res-fit-punch").textContent = `${app.fitness.punches}회`;
      document.getElementById("res-fit-kick").textContent = `${app.fitness.kicks}회`;
      document.getElementById("res-fit-squat").textContent = `${app.fitness.squats}회`;
      document.getElementById("res-fit-jump").textContent = `${app.fitness.jumps}회`;
      document.getElementById("res-fit-step").textContent = `${app.fitness.steps}회`;
    }
  }
  const isViewer = app.battle.netRole === "client" || app.battle.netRole === "spectator";
  document.getElementById("btn-rematch").style.display = isViewer ? "none" : "block";

  // Finalize match recording & show embedded Replay Video Player!
  const replayBox = document.getElementById("replay-box");
  const replayVideo = document.getElementById("replay-video");
  document.getElementById("replay-status").textContent = "";
  if (app.recorder) {
    const rec = await app.recorder.stop();
    updateRecordButtonUI();
    if (rec?.url) {
      replayVideo.src = rec.url;
      replayBox.classList.remove("hidden");
    } else {
      replayBox.classList.add("hidden");
    }
  } else {
    replayBox.classList.add("hidden");
  }

  document.getElementById("result-modal").classList.add("show");
  if (app.bgm) {
    app.bgm.playScene(res.localWon ? "victory" : "defeat");
    updateBgmUI();
  }
}

// Preset buttons across Title / Test / Game HUD
document.querySelectorAll("[data-preset]").forEach(btn => {
  btn.addEventListener("click", async () => {
    app.sound.unlock();
    const wasPhoneTest = app.testPhoneMode;
    if (btn.closest("#test-preset-tabs")) {
      app.testPhoneMode = false;
      app.imu.stop();
    }
    await setCapturePreset(btn.dataset.preset);
    if (app.currentScreen === "test" && wasPhoneTest && !app.testPhoneMode) {
      await app.vision.startCamera(
        document.getElementById("test-video"),
        document.getElementById("test-overlay-canvas")
      );
    }
  });
});

document.getElementById("btn-test-tab-phone").addEventListener("click", async () => {
  app.sound.unlock();
  app.testPhoneMode = true;
  app.vision.stopCameraCompletely();
  if (app.imu.isSupported() && !app.imu.active) {
    await app.imu.requestPermissionAndStart();
  }
  applyTestModeUI();
});

// Control Mode buttons across Title / Game HUD
document.querySelectorAll("#title-mode-tabs .mode-tab, #hud-mode-group .hud-mode-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    app.sound.unlock();
    setControlMode(btn.dataset.mode);
  });
});

// Title Navigation
document.getElementById("btn-open-select").addEventListener("click", () => {
  app.sound.unlock();
  switchScreen("select");
});
document.getElementById("btn-open-tv").addEventListener("click", () => {
  app.sound.unlock();
  switchScreen("tv");
});
document.getElementById("btn-open-training").addEventListener("click", () => {
  app.sound.unlock();
  launchBattle(buildTrainingMatchConfig());
});
document.getElementById("btn-open-lobby").addEventListener("click", () => {
  app.sound.unlock();
  switchScreen("lobby");
});
document.getElementById("btn-open-test").addEventListener("click", () => {
  app.sound.unlock();
  switchScreen("test");
});
document.getElementById("btn-open-guide").addEventListener("click", () => {
  app.sound.unlock();
  app.prevScreenBeforeGuide = "title";
  switchScreen("guide");
});
document.getElementById("btn-title-bgm").addEventListener("click", openBgmJukebox);
document.getElementById("btn-select-bgm").addEventListener("click", openBgmJukebox);

// BGM Jukebox Modal Controls
document.getElementById("btn-bgm-modal-close").addEventListener("click", closeBgmJukebox);
document.getElementById("btn-bgm-modal-done").addEventListener("click", closeBgmJukebox);
document.getElementById("bgm-jukebox-modal").addEventListener("click", (e) => {
  if (e.target.id === "bgm-jukebox-modal") closeBgmJukebox();
});
document.getElementById("btn-jukebox-toggle").addEventListener("click", () => {
  app.sound.unlock();
  app.bgm.toggleEnabled();
  if (app.bgm.enabled && !app.bgm.currentTrack) app.bgm.playScene(app.currentScreen === "select" ? "select" : "title");
  updateBgmUI();
});
document.getElementById("btn-jukebox-auto").addEventListener("click", () => {
  app.sound.unlock();
  app.bgm.setAutoMode();
  updateBgmUI();
});
document.getElementById("btn-jukebox-shuffle").addEventListener("click", () => {
  app.sound.unlock();
  app.bgm.setShuffleMode();
  updateBgmUI();
});
document.getElementById("btn-jukebox-climax").addEventListener("click", () => {
  app.sound.unlock();
  app.bgm.setClimax(!app.bgm.climaxMode);
  updateBgmUI();
});
document.getElementById("bgm-volume-slider").addEventListener("input", (e) => {
  const pct = Number(e.target.value) || 40;
  app.bgm.setVolume((pct / 100) * 0.6);
  document.getElementById("bgm-volume-val").textContent = `${pct}%`;
});
document.getElementById("btn-bgm-upload").addEventListener("click", () => {
  document.getElementById("bgm-file-input").click();
});
document.getElementById("bgm-file-input").addEventListener("change", (e) => {
  const files = Array.from(e.target.files || []);
  if (files.length === 0) return;
  app.sound.unlock();
  let firstAdded = null;
  for (const file of files) {
    const url = URL.createObjectURL(file);
    const tr = app.bgm.addCustomFile(file.name, url);
    if (!firstAdded) firstAdded = tr;
  }
  if (firstAdded) app.bgm.selectTrack(firstAdded.id, true);
  e.target.value = "";
  updateBgmUI();
});

// Guide / Manual Screen Bindings
document.getElementById("btn-guide-back").addEventListener("click", () => {
  switchScreen(app.prevScreenBeforeGuide || "title");
});
document.getElementById("btn-guide-home").addEventListener("click", () => {
  switchScreen("title");
});
document.getElementById("btn-guide-go-training").addEventListener("click", () => {
  app.sound.unlock();
  launchBattle(buildTrainingMatchConfig());
});
document.querySelectorAll("#guide-tabs .mode-tab").forEach(tab => {
  tab.addEventListener("click", () => {
    const key = tab.dataset.gtab;
    document.querySelectorAll("#guide-tabs .mode-tab").forEach(b => b.classList.toggle("active", b === tab));
    document.querySelectorAll(".guide-panel").forEach(p => p.classList.toggle("active", p.dataset.gpanel === key));
  });
});

// Select Screen Bindings
document.getElementById("btn-select-back").addEventListener("click", () => switchScreen("title"));
document.querySelectorAll("#select-match-mode-group .hud-mode-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    app.selectedOfflineMode = btn.dataset.match;
    document.querySelectorAll("#select-match-mode-group .hud-mode-btn").forEach(b =>
      b.classList.toggle("active", b === btn)
    );
  });
});
document.getElementById("select-cpu-char").addEventListener("change", (e) => {
  app.selectedCpuCharId = e.target.value;
});
document.getElementById("btn-select-training").addEventListener("click", () => {
  app.sound.unlock();
  launchBattle(buildTrainingMatchConfig());
});
document.getElementById("btn-select-start").addEventListener("click", () => {
  app.sound.unlock();
  launchBattle(buildOfflineMatchConfig());
});

// Test Screen Bindings
document.getElementById("btn-test-back").addEventListener("click", () => switchScreen("title"));
document.getElementById("btn-test-reset").addEventListener("click", resetChecklist);
document.getElementById("test-char-select").addEventListener("change", (e) => {
  app.sound.unlock();
  app.selectedCharId = e.target.value;
  app.dummy.setCharacter(app.selectedCharId);
  app.testComboTracker.reset();
  document.querySelectorAll(".char-card").forEach(el =>
    el.classList.toggle("selected", el.dataset.charId === app.selectedCharId)
  );
  updateActionButtonLabels();
});
document.getElementById("btn-demo-prev").addEventListener("click", () => {
  app.demoPlayer.step(-1);
});
document.getElementById("btn-demo-next").addEventListener("click", () => {
  app.demoPlayer.step(1);
});
document.getElementById("btn-demo-toggle").addEventListener("click", (e) => {
  const playing = app.demoPlayer.togglePlay();
  e.currentTarget.textContent = playing ? "⏸" : "▶";
});
document.getElementById("btn-demo-auto").addEventListener("click", (e) => {
  const auto = app.demoPlayer.toggleAutoCycle();
  e.currentTarget.classList.toggle("active", auto);
  e.currentTarget.title = auto ? "전체 7종 순차 재생 중" : "현재 1개 동작만 반복 중";
});
document.querySelectorAll(".check-card").forEach(card => {
  card.addEventListener("click", () => {
    app.sound.unlock();
    const key = card.dataset.check;
    selectDemoAction(key, app.demoPlayer.autoCycle);
    app.dummy.trigger(key === "dodge" ? "dodgeRight" : key);
  });
});
document.getElementById("btn-calibrate-center").addEventListener("click", () => {
  app.sound.unlock();
  const toast = document.getElementById("test-toast");
  if (app.testPhoneMode) {
    app.imu.calibrate();
    app.imu.vibrate("tap");
    toast.textContent = "📱 폰 기울기 영점 설정 완료!";
  } else {
    app.vision.calibratePoseCenter();
    toast.textContent = "중앙 자세 영점 설정 완료!";
  }
  app.sound.play("checkOk");
  toast.classList.add("show");
  clearTimeout(app.toastTimer);
  app.toastTimer = setTimeout(() => toast.classList.remove("show"), 1100);
});
document.getElementById("btn-test-start-fight").addEventListener("click", () => {
  app.sound.unlock();
  if (app.testPhoneMode) {
    if (app.tvLink.isHostActive()) {
      launchTvBattle(false);
    } else {
      switchScreen("tv");
      setTvTab("controller");
    }
    return;
  }
  if (app.controlMode === "button") setControlMode("hybrid");
  launchBattle(buildOfflineMatchConfig());
});

const slider = document.getElementById("tilt-sensitivity-slider");
slider.addEventListener("input", () => {
  const val = Number(slider.value);
  if (app.testPhoneMode) {
    // Map slider 10(sensitive)~25(less sensitive) to IMU multiplier 1.35~0.70
    const mult = Number((1.35 - ((val - 10) / 15) * 0.65).toFixed(2));
    app.imu.setSensitivity(mult);
    const tiltDeg = app.imu.getThresholds().tiltDeg;
    document.getElementById("tilt-sensitivity-val").textContent = `${Math.round(mult * 100)}%`;
    document.getElementById("chk-sub-dodge").textContent =
      (PRESET_CHECKLIST_GUIDES[getActiveTestMode()] || PRESET_CHECKLIST_GUIDES.phone).dodge(tiltDeg);
  } else {
    app.vision.setTiltThreshold(val);
    document.getElementById("tilt-sensitivity-val").textContent = `±${val}°`;
    updateTiltMeterZones();
  }
});

// Lobby Bindings
document.getElementById("btn-lobby-back").addEventListener("click", () => {
  app.net.disconnect();
  document.getElementById("lobby-entry-panel").style.display = "flex";
  document.getElementById("lobby-room-panel").style.display = "none";
  switchScreen("title");
});

document.querySelectorAll("#lobby-mode-tabs .mode-tab").forEach(btn => {
  btn.addEventListener("click", () => {
    app.selectedLobbyMode = btn.dataset.lmode;
    document.querySelectorAll("#lobby-mode-tabs .mode-tab").forEach(b =>
      b.classList.toggle("active", b === btn)
    );
  });
});

document.getElementById("btn-create-room").addEventListener("click", async () => {
  app.sound.unlock();
  const name = document.getElementById("lobby-player-name").value.trim() || "방장";
  const transport = document.getElementById("lobby-transport").value;
  await app.net.createRoom({
    transport,
    matchMode: app.selectedLobbyMode,
    stageId: app.selectedStageId,
    charId: app.selectedCharId,
    playerName: name
  });
});

document.getElementById("btn-join-room").addEventListener("click", async () => {
  app.sound.unlock();
  const code = document.getElementById("input-room-code").value.trim();
  const name = document.getElementById("lobby-player-name").value.trim() || "도전자";
  const transport = document.getElementById("lobby-transport").value;
  await app.net.joinRoom({
    transport,
    roomCode: code,
    charId: app.selectedCharId,
    playerName: name,
    spectate: false
  });
});
document.getElementById("btn-spectate-room").addEventListener("click", async () => {
  app.sound.unlock();
  const code = document.getElementById("input-room-code").value.trim();
  const name = document.getElementById("lobby-player-name").value.trim() || "관전자";
  const transport = document.getElementById("lobby-transport").value;
  await app.net.joinRoom({
    transport,
    roomCode: code,
    charId: app.selectedCharId,
    playerName: name,
    spectate: true
  });
});
document.getElementById("btn-spectator-leave").addEventListener("click", () => {
  app.net.disconnect();
  switchScreen("lobby");
});

document.getElementById("btn-copy-code").addEventListener("click", () => {
  if (!app.net.roomCode) return;
  navigator.clipboard?.writeText(app.net.roomCode).catch(() => {});
  app.net.onStatus?.(`방 코드 [${app.net.roomCode}] 복사 완료! 친구에게 전달하세요.`);
});

document.getElementById("btn-leave-room").addEventListener("click", () => {
  app.net.disconnect();
  document.getElementById("lobby-entry-panel").style.display = "flex";
  document.getElementById("lobby-room-panel").style.display = "none";
  app.net.onStatus?.("방에서 나갔습니다.");
});

document.getElementById("lobby-host-mode").addEventListener("change", (e) => {
  app.net.updateHostSettings({ matchMode: e.target.value });
});
document.getElementById("lobby-host-stage").addEventListener("change", (e) => {
  app.net.updateHostSettings({ stageId: e.target.value });
});
document.getElementById("btn-fill-bots").addEventListener("click", () => {
  app.net.fillWithCpuBots(CHARACTERS.map(c => c.id));
});
document.getElementById("btn-lobby-start").addEventListener("click", () => {
  app.sound.unlock();
  const config = app.net.hostStartMatch();
  if (!config) return;
  launchBattle({
    ...config,
    netRole: "host",
    localSlot: 0
  });
});

// Game HUD Tools (Recording, Speed, Close-Up Camera, Training Bar)
document.getElementById("btn-record-toggle").addEventListener("click", async () => {
  app.sound.unlock();
  if (!app.recorder) return;
  if (app.recorder.recording) {
    const rec = await app.recorder.stop();
    updateRecordButtonUI();
    if (rec?.url) {
      app.battle.addFloatingText(app.battle.arenaW / 2, 140, "🎬 녹화 저장 완료!", "#2ed573", 28);
      if (app.battle.isTraining || app.battle.netRole === "spectator") {
        // In training/spectator, offer immediate preview/download modal on manual stop!
        showResultModal({
          localWon: true,
          headline: "🎬 녹화 영상 완료!",
          desc: "녹화된 영상을 바로 다시 보거나 지인에게 공유할 수 있습니다.",
          stats: { ...app.battle.stats }
        });
      }
    }
  } else {
    if (!app.recorder.isSupported()) {
      app.battle.addFloatingText(app.battle.arenaW / 2, 140, "브라우저 녹화 미지원", "#ff4757", 22);
      return;
    }
    app.recorder.start();
    updateRecordButtonUI();
  }
});

document.getElementById("btn-speed-toggle").addEventListener("click", (e) => {
  app.speedIdx = (app.speedIdx + 1) % app.speedOptions.length;
  const spd = app.speedOptions[app.speedIdx];
  app.battle.gameSpeed = spd;
  e.currentTarget.textContent = `⚡${spd}x`;
});

document.getElementById("btn-cam-zoom-toggle").addEventListener("click", (e) => {
  app.battle.dynamicCamEnabled = !app.battle.dynamicCamEnabled;
  e.currentTarget.classList.toggle("active-toggle", app.battle.dynamicCamEnabled);
});

document.querySelectorAll(".train-dummy-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    app.battle.trainingDummyMode = btn.dataset.dmode;
    document.querySelectorAll(".train-dummy-btn").forEach(b => b.classList.toggle("active-toggle", b === btn));
  });
});
document.getElementById("btn-train-autosuper").addEventListener("click", (e) => {
  app.battle.trainingAutoSuper = !app.battle.trainingAutoSuper;
  e.currentTarget.classList.toggle("active-toggle", app.battle.trainingAutoSuper);
});
document.getElementById("btn-train-reset").addEventListener("click", () => {
  app.battle.fighters.forEach(f => { f.hp = f.maxHp; f.state = "Idle"; });
  app.battle.trainingComboDmg = 0;
  app.battle.localCombo = 0;
  document.getElementById("training-log").textContent = "체력 & 콤보 초기화 완료!";
});
document.getElementById("btn-train-exit").addEventListener("click", () => switchScreen("select"));
document.getElementById("btn-train-home").addEventListener("click", () => switchScreen("title"));

document.getElementById("btn-replay-download").addEventListener("click", () => {
  if (app.recorder?.download()) {
    document.getElementById("replay-status").textContent = "다운로드 시작됨 ✓";
  }
});
document.getElementById("btn-replay-share").addEventListener("click", async () => {
  const statusEl = document.getElementById("replay-status");
  if (!app.recorder) return;
  const r = await app.recorder.share("MOTION FIGHTER 2 경기 리플레이 영상! https://kiuza1004.github.io/motion_fighter2/");
  if (r.shared) statusEl.textContent = "공유 완료 ✓";
  else if (r.reason === "downloaded_fallback") statusEl.textContent = "파일 저장됨 (메신저로 전송하세요 ✓)";
});

document.getElementById("btn-hud-calibrate").addEventListener("click", () => {
  app.sound.unlock();
  app.vision.calibratePoseCenter();
  app.sound.play("checkOk");
  const localF = app.battle.getLocalFighter();
  if (localF) {
    app.battle.addFloatingText(localF.x, localF.y - 165, "영점 재측정 (0.6초 정지)", "#2ed573", 22);
  }
});
document.getElementById("btn-pip-video-toggle").addEventListener("click", (e) => {
  app.skeletonOnlyPip = !app.skeletonOnlyPip;
  document.getElementById("pip-box").classList.toggle("skeleton-only", app.skeletonOnlyPip);
  e.currentTarget.classList.toggle("active-toggle", app.skeletonOnlyPip);
  e.currentTarget.textContent = app.skeletonOnlyPip ? "🦴 뼈대" : "📷 영상";
});
document.getElementById("btn-perf-toggle").addEventListener("click", (e) => {
  app.showPerfHud = !app.showPerfHud;
  document.getElementById("perf-hud").classList.toggle("hidden", !app.showPerfHud);
  e.currentTarget.classList.toggle("active-toggle", app.showPerfHud);
  updateArenaStatusBarVisibility();
});
document.getElementById("btn-stand-hud").addEventListener("click", () => {
  setStandHud(!app.standHud);
});
document.getElementById("btn-bgm-theme").addEventListener("click", openBgmJukebox);
document.getElementById("btn-pause-bgm-theme").addEventListener("click", openBgmJukebox);
document.getElementById("btn-pause-bgm-toggle").addEventListener("click", () => {
  app.sound.unlock();
  app.bgm.toggleEnabled();
  updateBgmUI();
});
document.getElementById("btn-mute").addEventListener("click", (e) => {
  app.sound.unlock();
  const muted = app.sound.toggleMute();
  app.bgm?.setMuted(muted);
  e.currentTarget.textContent = muted ? "🔇" : "🔊";
});
document.getElementById("btn-hud-test").addEventListener("click", () => {
  app.battle.paused = true;
  switchScreen("test");
});
document.getElementById("btn-pause").addEventListener("click", () => {
  if (app.battle.phase === "over") return;
  app.battle.paused = true;
  document.getElementById("pause-modal").classList.add("show");
});
document.getElementById("btn-hud-home").addEventListener("click", () => {
  app.sound.unlock();
  app.battle.paused = false;
  switchScreen("title");
});

// Pause & Result Modals
document.getElementById("btn-resume").addEventListener("click", () => {
  app.battle.paused = false;
  document.getElementById("pause-modal").classList.remove("show");
});
document.getElementById("btn-pause-restart").addEventListener("click", () => {
  document.getElementById("pause-modal").classList.remove("show");
  if (app.battle.netRole === "host") {
    const cfg = app.net.hostStartMatch();
    if (cfg) launchBattle({ ...cfg, netRole: "host", localSlot: 0 });
  } else if (app.lastMatchConfig?.isTvMode && app.tvLink.isHostActive()) {
    launchTvBattle(!!app.lastMatchConfig.isTraining);
  } else if (app.lastMatchConfig) {
    launchBattle(app.lastMatchConfig);
  }
});
document.getElementById("btn-pause-select").addEventListener("click", () => {
  if (app.battle.netRole !== "offline") switchScreen("lobby");
  else switchScreen("select");
});
document.getElementById("btn-pause-test").addEventListener("click", () => switchScreen("test"));
document.getElementById("btn-pause-guide").addEventListener("click", () => {
  app.prevScreenBeforeGuide = "game";
  switchScreen("guide");
});
document.getElementById("btn-pause-title").addEventListener("click", () => switchScreen("title"));

document.getElementById("btn-rematch").addEventListener("click", () => {
  document.getElementById("result-modal").classList.remove("show");
  if (app.battle.netRole === "host") {
    const cfg = app.net.hostStartMatch();
    if (cfg) launchBattle({ ...cfg, netRole: "host", localSlot: 0 });
  } else if (app.lastMatchConfig?.isTvMode && app.tvLink.isHostActive()) {
    launchTvBattle(!!app.lastMatchConfig.isTraining);
  } else if (app.lastMatchConfig) {
    launchBattle(app.lastMatchConfig);
  }
});
document.getElementById("btn-result-select").addEventListener("click", () => {
  if (app.battle.netRole === "host") {
    app.net.hostReturnToLobby();
    switchScreen("lobby");
  } else if (app.battle.netRole === "client") {
    switchScreen("lobby");
  } else {
    switchScreen("select");
  }
});
document.getElementById("btn-result-title").addEventListener("click", () => switchScreen("title"));

// Arcade Touch Buttons
document.querySelectorAll(".arc-btn").forEach(btn => {
  const action = btn.dataset.action;
  if (action === "guard") {
    const startGuard = (e) => {
      e.preventDefault();
      app.sound.unlock();
      btn.classList.add("pressed");
      app.battle.guardHoldTouch = true;
    };
    const endGuard = (e) => {
      e.preventDefault();
      btn.classList.remove("pressed");
      app.battle.guardHoldTouch = false;
    };
    btn.addEventListener("pointerdown", startGuard);
    btn.addEventListener("pointerup", endGuard);
    btn.addEventListener("pointercancel", endGuard);
    btn.addEventListener("pointerleave", endGuard);
  } else {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      app.sound.unlock();
      btn.classList.add("pressed");
      dispatchLocalPlayerAction(action);
    });
    const release = () => btn.classList.remove("pressed");
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("pointerleave", release);
  }
});

// PC Keyboard Shortcuts
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) return;
  const code = e.code;

  if (app.currentScreen === "game") {
    if (code === "Escape" || code === "KeyP") {
      if (app.battle.phase === "fight") {
        app.battle.paused = !app.battle.paused;
        document.getElementById("pause-modal").classList.toggle("show", app.battle.paused);
      }
      return;
    }
    app.sound.unlock();
    if (code === "Space") { e.preventDefault(); app.battle.guardHoldKey = true; }
    else if (code === "KeyJ") dispatchLocalPlayerAction("jab");
    else if (code === "KeyK") dispatchLocalPlayerAction("kick");
    else if (code === "KeyL") dispatchLocalPlayerAction("hadoken");
    else if (code === "KeyU") dispatchLocalPlayerAction("super");
    else if (code === "KeyA") dispatchLocalPlayerAction("dodgeLeft");
    else if (code === "KeyD") dispatchLocalPlayerAction("dodgeRight");
    else if (code === "KeyW" || code === "ArrowUp") { e.preventDefault(); dispatchLocalPlayerAction("jump"); }
  } else if (app.currentScreen === "test") {
    app.sound.unlock();
    if (code === "KeyJ") handleTestRecognized("jab");
    else if (code === "KeyK") handleTestRecognized("kick");
    else if (code === "KeyL") handleTestRecognized("hadoken");
    else if (code === "Space") { e.preventDefault(); handleTestRecognized("guard"); }
    else if (code === "KeyU") handleTestRecognized("super");
    else if (code === "KeyA") handleTestRecognized("dodgeLeft");
    else if (code === "KeyD") handleTestRecognized("dodgeRight");
    else if (code === "KeyW" || code === "ArrowUp") { e.preventDefault(); handleTestRecognized("jump"); }
  } else if (app.currentScreen === "pad") {
    app.sound.unlock();
    if (code === "Space") { e.preventDefault(); setPadGuard(true); }
    else if (code === "KeyJ") dispatchPadAction("jab", "btn");
    else if (code === "KeyK") dispatchPadAction("kick", "btn");
    else if (code === "KeyL") dispatchPadAction("hadoken", "btn");
    else if (code === "KeyU") dispatchPadAction("super", "btn");
    else if (code === "KeyA") dispatchPadAction("dodgeLeft", "btn");
    else if (code === "KeyD") dispatchPadAction("dodgeRight", "btn");
    else if (code === "KeyW" || code === "ArrowUp") { e.preventDefault(); dispatchPadAction("jump", "btn"); }
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "Space") {
    app.battle.guardHoldKey = false;
    if (app.currentScreen === "pad") setPadGuard(false);
  }
});

/* =========================================================================
 * 9. MAIN 60FPS GAME LOOP + NON-BLOCKING WORKER AI + LIVE PERF PROFILER
 * ========================================================================= */
let lastFrameMs = performance.now();
const perfState = {
  frames: 0,
  lastReportMs: performance.now(),
  renderAccumMs: 0,
  el: document.getElementById("perf-hud")
};

function mainLoop(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  const timeSec = nowMs / 1000;

  if (app.currentScreen === "select") {
    for (const item of app.portraitCanvases) {
      renderCharacterPortrait(item.canvas, item.charId, timeSec);
    }
  } else if (app.currentScreen === "test") {
    if (!app.testPhoneMode) {
      app.vision.tick(nowMs);
    }
    app.demoPlayer.updateAndRender(dt);
    app.dummy.updateAndRender(dt, timeSec);
  } else if (app.currentScreen === "game") {
    if (app.controlMode !== "button") {
      app.vision.tick(nowMs);
    }

    if (app.battle.netRole === "client") {
      const guarding = app.battle.isLocalGuardingInput();
      if (guarding !== app.lastSentGuard) {
        app.lastSentGuard = guarding;
        app.net.sendClientGuard(guarding);
      }
    }

    const rStart = performance.now();
    app.battle.update(dt, timeSec);
    app.battle.render(timeSec);
    perfState.renderAccumMs += (performance.now() - rStart);
    perfState.frames++;

    if (app.battle.netRole === "host" && nowMs - app.lastNetBroadcastMs >= 33) {
      app.lastNetBroadcastMs = nowMs;
      app.net.hostBroadcastState(app.battle.exportNetState());
    }

    if (app.tvLink.isHostActive() && nowMs - app.lastTvHudSyncMs >= 80) {
      app.lastTvHudSyncMs = nowMs;
      syncTvControllersHud();
    }

    // Update live profiler & Dynamic Resolution Scaling every 500ms (zero DOM overhead!)
    const elapsed = nowMs - perfState.lastReportMs;
    if (elapsed >= 500) {
      const fps = Math.round((perfState.frames * 1000) / elapsed);
      const avgRender = perfState.renderAccumMs / Math.max(1, perfState.frames);
      perfState.frames = 0;
      perfState.renderAccumMs = 0;
      perfState.lastReportMs = nowMs;

      app.battle.reportFps(fps);
      if (app.recorder?.recording) updateRecordButtonUI();

      if (app.showPerfHud && perfState.el) {
        const vp = app.vision.getPerfStats();
        const isNarrow = window.innerWidth <= 640;
        if (isNarrow) {
          perfState.el.textContent = app.controlMode === "button"
            ? `${fps} FPS`
            : `${fps}FPS·AI ${Math.round(vp.aiMs)}ms`;
        } else {
          const aiText = app.controlMode === "button" ? "OFF" : `${Math.round(vp.aiMs)}ms (${vp.delegate})`;
          perfState.el.textContent = `${fps} FPS · 렌더 ${avgRender.toFixed(1)}ms · AI ${aiText} · DPR ${app.battle.dprCap}`;
        }
        perfState.el.classList.toggle("warn", fps < 54 && fps >= 40);
        perfState.el.classList.toggle("crit", fps < 40);
      }
    }
  }

  requestAnimationFrame(mainLoop);
}

// Guard against TDZ: initialize BattleEngine & BgmEngine after all helpers are declared
app.bgm = new BgmEngine(app.sound);
app.bgm.setOnChange(() => updateBgmUI());
app.battle = new BattleEngine(
  document.getElementById("game-canvas"),
  app.sound,
  (res) => showResultModal(res),
  (hudData) => renderBattleHUD(hudData)
);
app.recorder = new MatchRecorder(document.getElementById("game-canvas"), app.sound);

// Unlock Web Audio & start Title BGM smoothly on first user interaction (browser autoplay compliance)
const unlockAudioOnce = () => {
  app.sound.unlock();
  if (app.bgm && app.bgm.enabled && !app.bgm.currentTrack) {
    app.bgm.playScene(app.currentScreen === "select" || app.currentScreen === "test" ? "select" : "title");
    updateBgmUI();
  }
};
window.addEventListener("pointerdown", unlockAudioOnce, { once: true });
window.addEventListener("keydown", unlockAudioOnce, { once: true });
document.addEventListener("visibilitychange", () => {
  if (app.bgm) {
    if (document.hidden) app.bgm.setMuted(true);
    else app.bgm.setMuted(app.sound.muted);
  }
  if (!document.hidden && (app.tvLink.isHostActive() || app.currentScreen === "pad")) {
    requestWakeLock();
  }
});

/* =========================================================================
 * 10. TV LINK & WIRELESS SMARTPHONE IMU MOTION CONTROLLER (v6.1.0)
 * ========================================================================= */
async function requestWakeLock() {
  try {
    if ("wakeLock" in navigator && !app.wakeLock) {
      app.wakeLock = await navigator.wakeLock.request("screen");
      app.wakeLock.addEventListener("release", () => { app.wakeLock = null; });
    }
  } catch {
    // Ignore when unsupported or battery saver blocks Wake Lock
  }
}

function releaseWakeLock() {
  if (app.wakeLock) {
    try { app.wakeLock.release(); } catch {}
    app.wakeLock = null;
  }
}

function toggleFullscreen() {
  const doc = document;
  const el = document.documentElement;
  if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) req.call(el).catch?.(() => {});
  } else {
    const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
    if (exit) exit.call(doc).catch?.(() => {});
  }
}

function buildTvPairUrl(roomCode, transport) {
  try {
    const u = new URL(window.location.href);
    u.search = "";
    u.hash = "";
    u.searchParams.set("tv", roomCode);
    if (transport === "local") u.searchParams.set("tvt", "local");
    return u.toString();
  } catch {
    return `?tv=${encodeURIComponent(roomCode)}`;
  }
}

function setTvTab(tabKey) {
  document.querySelectorAll("#tv-role-tabs .mode-tab").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tvtab === tabKey);
  });
  document.getElementById("tv-host-panel").classList.toggle("active", tabKey === "host");
  document.getElementById("tv-ctrl-panel").classList.toggle("active", tabKey === "controller");
}

function updateTvGlobalBadges() {
  const active = app.tvLink.isHostActive();
  const count = app.tvLink.getConnectedCount();
  const titleBadge = document.getElementById("title-tv-badge");
  const hudBtn = document.getElementById("btn-hud-tv");
  const liveBanner = document.getElementById("tv-live-banner");

  if (titleBadge) {
    titleBadge.classList.toggle("hidden", !active);
    titleBadge.textContent = `📺 TV 연결 활성 [${app.tvLink.roomCode}] · 스마트폰 ${count}대`;
  }
  if (hudBtn) {
    hudBtn.classList.toggle("active-toggle", active);
    hudBtn.textContent = active ? `📺 ${count}폰` : "📺 TV";
  }
  if (liveBanner && app.currentScreen === "game") {
    liveBanner.classList.toggle("hidden", !active);
    if (active) {
      document.getElementById("tv-live-banner-text").textContent =
        `📺 TV 모드 [${app.tvLink.roomCode}] · 연결된 스마트폰 ${count}대`;
    }
  }
}

function renderTvHostUI(view) {
  const isHost = view.role === "tvHost";
  document.getElementById("tv-host-entry").classList.toggle("hidden", isHost);
  document.getElementById("tv-host-active").classList.toggle("hidden", !isHost);
  document.getElementById("tv-role-badge").textContent = isHost
    ? `📺 TV 대기 [${view.roomCode}]`
    : view.role === "controller"
      ? `📱 컨트롤러 P${view.localSlot + 1}`
      : "대기";

  updateTvGlobalBadges();
  if (!isHost) return;

  document.getElementById("tv-code-display").textContent = view.roomCode;
  document.getElementById("tv-active-mode").value = view.matchMode;
  document.getElementById("tv-active-stage").value = view.stageId;
  const countBadge = document.getElementById("tv-ctrl-count-badge");
  if (view.controllers.length === 0) {
    countBadge.textContent = "연결 대기 중...";
    countBadge.style.color = "#ffd32a";
  } else {
    countBadge.textContent = `🟢 스마트폰 연결됨 ✓`;
    countBadge.style.color = "#2ed573";
  }

  const pairUrl = buildTvPairUrl(view.roomCode, view.transport);
  try {
    renderQrToCanvas(document.getElementById("tv-qr-canvas"), pairUrl, 210);
  } catch (err) {
    console.warn("QR render warning:", err);
  }

  const grid = document.getElementById("tv-controllers-grid");
  grid.innerHTML = "";
  const p1 = view.controllers[0] || null;
  const p1Card = document.createElement("div");
  if (!p1) {
    p1Card.className = "slot-card";
    p1Card.innerHTML = `
      <div class="slot-head"><span style="color:#ffd32a;">📱 내 스마트폰 (P1)</span><span style="font-size:0.72rem;color:#9aa4c2;">대기 중</span></div>
      <div style="font-size:0.76rem;color:var(--text-dim);">위 QR을 스캔하거나 4자리 코드를 입력하면 바로 연결됩니다!</div>
    `;
  } else {
    const cDef = getCharacterById(p1.charId);
    p1Card.className = "slot-card is-me";
    p1Card.dataset.tvSlot = String(p1.slotIndex);
    p1Card.innerHTML = `
      <div class="slot-head">
        <span>🥊 P1 · ${p1.name}</span>
        <span style="font-size:0.72rem;color:#2ed573;">연결 완료 ✓</span>
      </div>
      <div style="font-size:0.84rem;font-weight:800;color:#fff;">${cDef.emoji} ${cDef.name}</div>
      <div class="tv-slot-ping" style="font-size:0.7rem;color:#ffd32a;">폰을 쥐고 잽·훅을 날려 반응 테스트!</div>
    `;
  }
  grid.appendChild(p1Card);

  const oppCard = document.createElement("div");
  oppCard.className = "slot-card";
  const modeDescMap = {
    "1v1": "🤖 1:1 CPU 상대 자동 배치",
    "training": "🥊 무한 체력 연습 더미",
    "ffa": "🤖 CPU 3명과 4인 난투전",
    "2v2": "🤖 아군 1 + 적군 2 CPU 2:2 팀전"
  };
  oppCard.innerHTML = `
    <div class="slot-head"><span style="color:#70a1ff;">⚔️ 대전 상대 구성</span><span style="font-size:0.72rem;color:#7bed9f;">자동 준비</span></div>
    <div style="font-size:0.76rem;color:#dfe4ea;">${modeDescMap[view.matchMode] || "🤖 CPU 상대 자동 배치"}</div>
  `;
  grid.appendChild(oppCard);
}

function launchTvBattle(forceTraining = false) {
  if (!app.tvLink.isHostActive()) return;
  if (forceTraining) {
    app.tvLink.updateTvSettings({ matchMode: "training" });
  } else if (app.tvLink.matchMode === "training") {
    app.tvLink.updateTvSettings({ matchMode: "1v1" });
  }
  const config = app.tvLink.buildTvMatchConfig(CHARACTERS.map(c => c.id));
  app.tvHudPrev.clear();
  launchBattle(config);
  syncTvControllersHud();
}

function syncTvControllersHud() {
  if (!app.tvLink.isHostActive() || app.tvLink.controllers.length === 0) return;
  const inGame = app.currentScreen === "game";
  for (const ctrl of app.tvLink.controllers) {
    const f = inGame ? app.battle.fighters.find(x => x.slotIndex === ctrl.slotIndex) : null;
    const prev = app.tvHudPrev.get(ctrl.slotIndex) || { hp: null, superReady: false, phase: "" };
    if (f) {
      if (prev.hp !== null && f.hp < prev.hp) {
        const dmg = prev.hp - f.hp;
        app.tvLink.sendHapticToController(ctrl.slotIndex, dmg >= 15 ? "heavy" : "hit");
      }
      const supReady = f.superGauge >= 100;
      if (supReady && !prev.superReady) {
        app.tvLink.sendHapticToController(ctrl.slotIndex, "superReady");
      }
      if (app.battle.phase === "ko" && prev.phase !== "ko") {
        app.tvLink.sendHapticToController(ctrl.slotIndex, "ko");
      }
      app.tvHudPrev.set(ctrl.slotIndex, { hp: f.hp, superReady: supReady, phase: app.battle.phase });
    }
    app.tvLink.sendHudToController(ctrl.slotIndex, {
      inGame,
      phase: inGame ? app.battle.phase : "lobby",
      paused: inGame ? app.battle.paused : false,
      isTraining: inGame ? app.battle.isTraining : false,
      slotIndex: ctrl.slotIndex,
      charId: f ? f.charId : ctrl.charId,
      hp: f ? Math.ceil(f.hp) : 100,
      maxHp: f ? f.maxHp : 100,
      superGauge: f ? Math.floor(f.superGauge) : 0
    });
  }
}

function updatePadMoveLabels(charId) {
  const c = getCharacterById(charId);
  app.padCharId = c.id;
  const sel = document.getElementById("pad-char-select");
  if (sel && sel.value !== c.id) sel.value = c.id;
  document.getElementById("pad-fighter-name").textContent = `${c.emoji} ${c.shortName}`;
  document.getElementById("pad-lbl-hadoken").textContent = `${c.moves.hadoken.shortLabel} · 탭/스냅`;
  document.getElementById("pad-lbl-super").textContent = `${c.moves.super.shortLabel} (100%)`;
  document.getElementById("pad-btn-jab").innerHTML = `👊 ${c.moves.jab.shortLabel} <small>(스냅)</small>`;
  document.getElementById("pad-btn-kick").innerHTML = `🦵 ${c.moves.kick.shortLabel} <small>(강스윙)</small>`;
}

function dispatchPadAction(action, source = "btn") {
  if (app.tvLink.isControllerActive()) {
    app.tvLink.sendAction(action, source);
  }
  if (source === "btn") {
    app.imu.vibrate(action === "kick" || action === "super" ? "heavy" : "tap");
  }
  if (app.padTestMode || !app.tvLink.isControllerActive()) {
    const sfxMap = { jab: "punchFast", kick: "punchHeavy", hadoken: "hadoken", super: "super", jump: "jump", dodgeLeft: "dodge", dodgeRight: "dodge" };
    app.sound.play(sfxMap[action] || "checkOk");
  }
  const c = getCharacterById(app.padCharId);
  const labels = {
    jab: `👊 ${c.moves.jab.shortLabel} (${source === "imu" ? "스냅" : "버튼"})`,
    kick: `🦵 ${c.moves.kick.shortLabel} (${source === "imu" ? "강스윙" : "버튼"})`,
    hadoken: `🌀 ${c.moves.hadoken.shortLabel}`,
    super: `🔥 ${c.moves.super.shortLabel}!!`,
    jump: `⬆ 점프 (${source === "imu" ? "위로 들기" : "버튼"})`,
    dodgeLeft: `⬅ 좌 회피 (${source === "imu" ? "왼쪽 기울기" : "버튼"})`,
    dodgeRight: `➡ 우 회피 (${source === "imu" ? "오른쪽 기울기" : "버튼"})`
  };
  document.getElementById("pad-motion-readout").textContent = labels[action] || action;
}

function updatePadPostureUI(posture, autoGuard) {
  const pill = document.getElementById("pad-posture-pill");
  const testPostureEl = document.getElementById("test-phone-posture");
  const isReal = app.imuStyle === "real";

  let text = "🎮 간편 스냅 모드 — 손목 스냅(약) · 강스윙(강) · 하단 패드(가드)";
  let shortText = "스냅 대기";
  let cls = "";

  if (isReal) {
    if (autoGuard) {
      text = "🛡 복싱 오토 가드 ON! (얼굴 앞 수직 방어 · 바로 펀치 가능)";
      shortText = "🛡 오토 가드!";
      cls = "guard-on";
    } else if (posture === "superReady") {
      text = "🔥 SUPER 100%! 주먹을 하늘로 번쩍 올려 초필살 발동!";
      shortText = "🔥 초필살 준비!";
      cls = "super-on";
    } else if (posture === "flatPalm") {
      text = "🌀 장풍 평면 폼 감지 — 앞으로 쭉 밀어 특수기 발사!";
      shortText = "🌀 장풍 폼";
      cls = "flat-palm";
    } else {
      text = "🥊 준비 자세 — 직선 잽 · 옆 훅 · 수평 장풍 · 세우면 자동 가드!";
      shortText = "🥊 전투 준비";
    }
  }

  if (pill) {
    pill.textContent = text;
    pill.className = `pad-posture-pill${cls ? " " + cls : ""}`;
  }
  if (testPostureEl) {
    testPostureEl.textContent = shortText;
  }
}

function syncEffectivePadGuard() {
  const effective = app.padGuardManual || (app.imuStyle === "real" && app.imu.autoGuardActive);
  if (app.padGuardActive === effective) return;
  app.padGuardActive = effective;
  document.getElementById("pad-btn-guard").classList.toggle("pressed", effective);
  if (effective) {
    document.getElementById("pad-motion-readout").textContent = app.padGuardManual
      ? "🛡 가드 홀드 중 (버튼)"
      : "🛡 얼굴 앞 수직 자세 → 자동 가드 ON!";
  }
  if (app.tvLink.isControllerActive()) {
    app.tvLink.sendGuard(effective);
  }
}

function setPadGuard(active) {
  const next = !!active;
  app.padGuardManual = next;
  app.imu.setGuardLock(next);
  if (next) app.imu.vibrate("guard");
  syncEffectivePadGuard();
}

async function openPadScreen({ isTestMode = false } = {}) {
  app.padTestMode = isTestMode;
  updatePadMoveLabels(app.padCharId);
  const badge = document.getElementById("pad-conn-badge");
  const remoteBar = document.getElementById("pad-remote-bar");
  if (isTestMode) {
    badge.textContent = "🎯 스마트폰 움직임 테스트";
    remoteBar.classList.add("hidden");
  } else {
    badge.textContent = `🟢 TV [${app.tvLink.roomCode}] · P${app.tvLink.localSlot + 1}`;
    remoteBar.classList.toggle("hidden", app.tvLink.localSlot !== 0);
  }

  switchScreen("pad");
  requestWakeLock();

  const permBanner = document.getElementById("pad-perm-banner");
  if (!app.imu.active) {
    if (app.imu.needsExplicitPermission()) {
      permBanner.classList.remove("hidden");
    } else if (app.imu.isSupported()) {
      app.imu.start();
      permBanner.classList.add("hidden");
    } else {
      permBanner.classList.add("hidden");
    }
  } else {
    permBanner.classList.add("hidden");
  }
}

// TvLinkManager callbacks
app.tvLink.onStatus = (msg, isError) => {
  const el = document.getElementById("tv-status-msg");
  el.textContent = msg;
  el.classList.toggle("error", !!isError);
};

app.tvLink.onControllersUpdate = (view) => {
  renderTvHostUI(view);
  if (view.role === "controller") {
    const pingText = view.pingMs ? ` · ${view.pingMs}ms` : "";
    document.getElementById("pad-conn-badge").textContent =
      `🟢 TV [${view.roomCode}] · P${view.localSlot + 1}${pingText}`;
    document.getElementById("pad-remote-bar").classList.toggle("hidden", view.localSlot !== 0);
  }
};

app.tvLink.onControllerInput = (slotIndex, action, source) => {
  if (app.currentScreen === "game") {
    app.battle.handleFighterAction(slotIndex, action);
  } else if (app.currentScreen === "test") {
    handleTestRecognized(action);
  } else if (app.currentScreen === "tv") {
    // Give instant live visual confirmation on TV pairing card when user tests swinging their phone!
    const card = document.querySelector(`.slot-card[data-tv-slot="${slotIndex}"] .tv-slot-ping`);
    if (card) {
      card.textContent = `⚡ 입력 감지: ${action} (${source === "imu" ? "움직임" : "버튼"}) ✓`;
    }
    app.sound.play("checkOk");
  }
};

app.tvLink.onControllerGuard = (slotIndex, active) => {
  if (app.currentScreen === "test" && active) {
    handleTestRecognized("guard");
  }
  if (slotIndex === app.battle.localSlot) {
    app.battle.guardHoldRemote = !!active;
  } else {
    app.battle.setFighterGuard(slotIndex, !!active);
  }
};

app.tvLink.onRemoteCommand = (slotIndex, cmd) => {
  if (slotIndex !== 0) return; // Only P1 controls TV menu remote
  app.sound.unlock();
  if (cmd === "startMatch") {
    if (app.currentScreen === "game" && app.battle.paused) {
      app.battle.paused = false;
      document.getElementById("pause-modal").classList.remove("show");
    } else {
      launchTvBattle(false);
    }
  } else if (cmd === "training") {
    launchTvBattle(true);
  } else if (cmd === "pause" && app.currentScreen === "game" && app.battle.phase === "fight") {
    app.battle.paused = !app.battle.paused;
    document.getElementById("pause-modal").classList.toggle("show", app.battle.paused);
    syncTvControllersHud();
  }
};

app.tvLink.onConnectedToTv = (welcome) => {
  app.padCharId = document.getElementById("tv-ctrl-char").value || app.selectedCharId;
  openPadScreen({ isTestMode: false });
  if (welcome?.slotIndex === 0) {
    document.getElementById("btn-pad-remote-start").textContent = "🔥 TV 대전 시작";
  }
};

app.tvLink.onDisconnected = () => {
  releaseWakeLock();
  if (app.currentScreen === "pad" && !app.padTestMode) {
    switchScreen("tv");
    setTvTab("controller");
  }
};

app.tvLink.onHudSync = (hud) => {
  if (app.currentScreen !== "pad") return;
  if (hud.charId && hud.charId !== app.padCharId) {
    updatePadMoveLabels(hud.charId);
  }
  const hpPct = hud.maxHp > 0 ? Math.max(0, Math.min(100, Math.round((hud.hp / hud.maxHp) * 100))) : 100;
  const sup = Math.max(0, Math.min(100, Math.floor(hud.superGauge || 0)));
  document.getElementById("pad-hp-fill").style.width = `${hpPct}%`;
  document.getElementById("pad-hp-text").textContent = `HP ${hpPct}%`;
  document.getElementById("pad-super-fill").style.width = `${sup}%`;
  document.getElementById("pad-super-fill").classList.toggle("ready", sup >= 100);
  document.getElementById("pad-super-text").textContent = sup >= 100 ? "READY!" : `${sup}%`;
  document.getElementById("pad-btn-super").classList.toggle("ready", sup >= 100);
  app.imu.setSuperReady(sup >= 100);

  const remoteStartBtn = document.getElementById("btn-pad-remote-start");
  const remotePauseBtn = document.getElementById("btn-pad-remote-pause");
  if (remoteStartBtn) {
    remoteStartBtn.textContent = hud.phase === "over"
      ? "🔥 다시 대전 (REMATCH)"
      : hud.inGame && hud.paused
        ? "▶ 계속하기"
        : "🔥 TV 대전 시작";
  }
  if (remotePauseBtn) {
    remotePauseBtn.textContent = hud.paused ? "▶ 재개" : "⏸ 정지";
  }
};

app.tvLink.onHaptic = (pattern) => {
  app.imu.vibrate(pattern);
};

// IMU Controller callbacks
app.imu.onAction = (action) => {
  if (app.currentScreen === "pad") {
    dispatchPadAction(action, "imu");
  } else if (app.currentScreen === "test" && app.testPhoneMode) {
    handleTestRecognized(action);
  }
};

app.imu.onAutoGuard = (active) => {
  if (app.currentScreen === "pad") {
    syncEffectivePadGuard();
    updatePadPostureUI(app.imu.livePosture, active);
  } else if (app.currentScreen === "test" && app.testPhoneMode && app.imuStyle === "real") {
    updatePadPostureUI(app.imu.livePosture, active);
    if (active) handleTestRecognized("guard");
  }
};

app.imu.onTelemetry = (info) => {
  const accPct = Math.min(100, Math.round((info.mag / Math.max(1, info.kickAcc * 1.15)) * 100));
  const maxTilt = Math.max(25, info.tiltDeg * 1.5);
  const clamped = Math.max(-maxTilt, Math.min(maxTilt, info.relRoll));
  const dotPct = 50 + (clamped / maxTilt) * 46;

  if (app.currentScreen === "pad") {
    document.getElementById("pad-acc-fill").style.width = `${accPct}%`;
    document.getElementById("pad-tilt-dot").style.left = `${dotPct}%`;
    updatePadPostureUI(info.posture, info.autoGuardActive);
  } else if (app.currentScreen === "test" && app.testPhoneMode) {
    document.getElementById("test-phone-acc-fill").style.width = `${accPct}%`;
    document.getElementById("test-phone-tilt-dot").style.left = `${dotPct}%`;
    updatePadPostureUI(info.posture, info.autoGuardActive);
  }
};

// IMU Style toggle buttons (🥊 리얼 격투 모션 vs 🎮 간편 스냅+버튼) across Pad & Test screens
document.querySelectorAll("[data-imustyle]").forEach(btn => {
  btn.addEventListener("click", () => {
    app.sound.unlock();
    setImuStyle(btn.dataset.imustyle);
    app.imu.vibrate("tap");
  });
});

app.imu.onStatusChange = (msg) => {
  if (app.currentScreen === "pad") {
    document.getElementById("pad-motion-readout").textContent = msg;
  } else if (app.currentScreen === "test" && app.testPhoneMode) {
    document.getElementById("test-phone-status").textContent = msg;
  }
};

// Direct shortcuts from TV Hub -> Phone Motion Test & Animated Demo
const openPhoneMotionTutorial = () => {
  app.sound.unlock();
  app.testPhoneMode = true;
  switchScreen("test");
};
document.getElementById("btn-tv-open-phone-demo").addEventListener("click", openPhoneMotionTutorial);
document.getElementById("btn-tv-open-phone-demo-ctrl").addEventListener("click", openPhoneMotionTutorial);

// Test Screen Phone Practice Box Controls
document.getElementById("btn-test-phone-sensor").addEventListener("click", async () => {
  app.sound.unlock();
  const res = await app.imu.requestPermissionAndStart();
  if (res.ok) applyTestModeUI();
});
document.getElementById("btn-test-phone-hadoken").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  app.sound.unlock();
  app.imu.setSpecialModifier(true);
  app.imu.vibrate("tap");
  handleTestRecognized("hadoken");
});
const endTestPhoneSp = () => app.imu.setSpecialModifier(false);
document.getElementById("btn-test-phone-hadoken").addEventListener("pointerup", endTestPhoneSp);
document.getElementById("btn-test-phone-hadoken").addEventListener("pointercancel", endTestPhoneSp);
document.getElementById("btn-test-phone-hadoken").addEventListener("pointerleave", endTestPhoneSp);

document.getElementById("btn-test-phone-super").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  app.sound.unlock();
  app.imu.vibrate("heavy");
  handleTestRecognized("super");
});

const startTestPhoneGuard = (e) => {
  e.preventDefault();
  app.sound.unlock();
  app.imu.setGuardLock(true);
  app.imu.vibrate("guard");
  document.getElementById("btn-test-phone-guard").classList.add("pressed");
  handleTestRecognized("guard");
};
const endTestPhoneGuard = () => {
  app.imu.setGuardLock(false);
  document.getElementById("btn-test-phone-guard").classList.remove("pressed");
};
document.getElementById("btn-test-phone-guard").addEventListener("pointerdown", startTestPhoneGuard);
document.getElementById("btn-test-phone-guard").addEventListener("pointerup", endTestPhoneGuard);
document.getElementById("btn-test-phone-guard").addEventListener("pointercancel", endTestPhoneGuard);
document.getElementById("btn-test-phone-guard").addEventListener("pointerleave", endTestPhoneGuard);

// TV Hub & Fullscreen UI Bindings
document.getElementById("btn-tv-back").addEventListener("click", () => switchScreen("title"));
document.getElementById("btn-hud-tv").addEventListener("click", () => {
  app.sound.unlock();
  switchScreen("tv");
});
document.getElementById("btn-fullscreen").addEventListener("click", toggleFullscreen);
document.getElementById("btn-tv-fullscreen").addEventListener("click", toggleFullscreen);
document.getElementById("btn-tv-banner-fs").addEventListener("click", toggleFullscreen);
document.getElementById("btn-tv-banner-setup").addEventListener("click", () => switchScreen("tv"));

document.querySelectorAll("#tv-role-tabs .mode-tab").forEach(btn => {
  btn.addEventListener("click", () => setTvTab(btn.dataset.tvtab));
});

document.getElementById("btn-tv-start-host").addEventListener("click", async () => {
  app.sound.unlock();
  const transport = document.getElementById("tv-host-transport").value;
  const matchMode = document.getElementById("tv-host-mode").value;
  const stageId = document.getElementById("tv-host-stage").value;
  const ok = await app.tvLink.startTvHost({ transport, matchMode, stageId });
  if (ok) requestWakeLock();
});

document.getElementById("btn-tv-stop-host").addEventListener("click", () => {
  app.tvLink.disconnect();
  app.battle.guardHoldRemote = false;
  releaseWakeLock();
  renderTvHostUI(app.tvLink.getView());
  app.tvLink.onStatus?.("TV 연결을 종료했습니다.");
});

document.getElementById("btn-tv-copy-link").addEventListener("click", () => {
  if (!app.tvLink.roomCode) return;
  const url = buildTvPairUrl(app.tvLink.roomCode, app.tvLink.transport);
  navigator.clipboard?.writeText(url).catch(() => {});
  app.tvLink.onStatus?.(`📋 연결 링크 복사 완료! 스마트폰으로 열면 바로 연결됩니다 (코드: ${app.tvLink.roomCode})`);
});

document.getElementById("tv-active-mode").addEventListener("change", (e) => {
  app.tvLink.updateTvSettings({ matchMode: e.target.value });
});
document.getElementById("tv-active-stage").addEventListener("change", (e) => {
  app.tvLink.updateTvSettings({ stageId: e.target.value });
});
document.getElementById("btn-tv-launch-fight").addEventListener("click", () => {
  app.sound.unlock();
  launchTvBattle(false);
});
document.getElementById("btn-tv-launch-training").addEventListener("click", () => {
  app.sound.unlock();
  launchTvBattle(true);
});

document.getElementById("btn-tv-connect-ctrl").addEventListener("click", async () => {
  app.sound.unlock();
  const code = document.getElementById("tv-ctrl-code").value.trim().toUpperCase();
  const name = document.getElementById("tv-ctrl-name").value.trim() || "폰파이터";
  const charId = document.getElementById("tv-ctrl-char").value;
  const transport = document.getElementById("tv-ctrl-transport").value;
  app.padCharId = charId;

  // Request iOS/Android IMU permission directly inside the user click gesture!
  if (app.imu.isSupported()) {
    await app.imu.requestPermissionAndStart();
  }
  await app.tvLink.connectController({ transport, roomCode: code, name, charId });
});

document.getElementById("btn-tv-local-test").addEventListener("click", async () => {
  app.sound.unlock();
  app.padCharId = document.getElementById("tv-ctrl-char").value || app.selectedCharId;
  if (app.imu.isSupported()) {
    await app.imu.requestPermissionAndStart();
  }
  await openPadScreen({ isTestMode: true });
});

// Smartphone Motion Controller Pad Bindings
document.getElementById("btn-pad-leave").addEventListener("click", () => {
  setPadGuard(false);
  app.imu.stop();
  releaseWakeLock();
  if (app.tvLink.isControllerActive()) {
    app.tvLink.leaveController();
  }
  app.padTestMode = false;
  switchScreen("tv");
  setTvTab("controller");
});

document.getElementById("btn-pad-calibrate").addEventListener("click", () => {
  app.sound.unlock();
  app.imu.calibrate();
  app.imu.vibrate("tap");
});

document.getElementById("btn-pad-sensor-toggle").addEventListener("click", (e) => {
  const next = !app.imu.sensorEnabled;
  app.imu.setSensorEnabled(next);
  e.currentTarget.classList.toggle("active-toggle", next);
  e.currentTarget.textContent = next ? "📡 센서 ON" : "🎮 버튼만";
  document.getElementById("pad-motion-readout").textContent = next
    ? "📡 움직임 센서 활성화됨 (스냅·기울기 ON)"
    : "🎮 센서 꺼짐 — 하단 대형 버튼으로 조작";
});

document.getElementById("btn-pad-grant-sensor").addEventListener("click", async () => {
  app.sound.unlock();
  const res = await app.imu.requestPermissionAndStart();
  if (res.ok) {
    document.getElementById("pad-perm-banner").classList.add("hidden");
  }
});

document.getElementById("pad-char-select").addEventListener("change", (e) => {
  const charId = e.target.value;
  updatePadMoveLabels(charId);
  if (app.tvLink.isControllerActive()) {
    app.tvLink.sendProfile({ charId });
  }
});

document.getElementById("pad-sens-slider").addEventListener("input", (e) => {
  const pct = Number(e.target.value) || 100;
  app.imu.setSensitivity(pct / 100);
  document.getElementById("pad-sens-val").textContent = `${pct}%`;
});

document.getElementById("btn-pad-remote-start").addEventListener("click", () => {
  app.imu.vibrate("tap");
  app.tvLink.sendCommand("startMatch");
});
document.getElementById("btn-pad-remote-train").addEventListener("click", () => {
  app.imu.vibrate("tap");
  app.tvLink.sendCommand("training");
});
document.getElementById("btn-pad-remote-pause").addEventListener("click", () => {
  app.imu.vibrate("tap");
  app.tvLink.sendCommand("pause");
});

document.querySelectorAll("[data-pad-action]").forEach(btn => {
  const action = btn.dataset.padAction;
  if (action === "guard") {
    const startG = (e) => { e.preventDefault(); app.sound.unlock(); setPadGuard(true); };
    const endG = (e) => { e.preventDefault(); setPadGuard(false); };
    btn.addEventListener("pointerdown", startG);
    btn.addEventListener("pointerup", endG);
    btn.addEventListener("pointercancel", endG);
    btn.addEventListener("pointerleave", endG);
  } else if (action === "hadoken") {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      app.sound.unlock();
      btn.classList.add("pressed");
      app.imu.setSpecialModifier(true);
      dispatchPadAction("hadoken", "btn");
    });
    const endSp = () => {
      btn.classList.remove("pressed");
      app.imu.setSpecialModifier(false);
    };
    btn.addEventListener("pointerup", endSp);
    btn.addEventListener("pointercancel", endSp);
    btn.addEventListener("pointerleave", endSp);
  } else {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      app.sound.unlock();
      btn.classList.add("pressed");
      dispatchPadAction(action, "btn");
    });
    const rel = () => btn.classList.remove("pressed");
    btn.addEventListener("pointerup", rel);
    btn.addEventListener("pointercancel", rel);
    btn.addEventListener("pointerleave", rel);
  }
});

// Auto-open Smartphone Controller tab when opened via TV QR code (?tv=XXXX)
function checkUrlTvAutoPair() {
  try {
    const params = new URLSearchParams(window.location.search);
    const tvCode = (params.get("tv") || "").trim().toUpperCase();
    if (tvCode.length >= 4) {
      document.getElementById("tv-ctrl-code").value = tvCode;
      if (params.get("tvt") === "local") {
        document.getElementById("tv-ctrl-transport").value = "local";
      }
      switchScreen("tv");
      setTvTab("controller");
      app.tvLink.onStatus?.(`📺 TV [${tvCode}] QR 스캔 완료! 아래 'TV에 연결 + 움직임 센서 켜기' 버튼을 누르세요.`);
    }
  } catch {
    // Ignore malformed query string
  }
}

// Initialize
buildSelectUI();
updateActionButtonLabels();
updateTiltMeterZones();
updateBgmUI();
setImuStyle("real");
setCapturePreset(app.capturePreset);
checkUrlTvAutoPair();
requestAnimationFrame(mainLoop);
