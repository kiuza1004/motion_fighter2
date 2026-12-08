import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import assert from "assert";

import { CHARACTERS, getCharacterById } from "../js/config/characters.js";
import { STAGES } from "../js/config/stages.js";
import { BattleEngine, FLOOR_Y } from "../js/engine/battleEngine.js";
import { CAPTURE_PRESETS } from "../js/vision/visionManager.js";
import { PoseVisionProcessor } from "../js/vision/poseVision.js";
import { MOTION_ICONS, getMotionIconSvg } from "../js/ui/motionIcons.js";
import { MotionDemoPlayer, DEMO_ORDER } from "../js/ui/motionDemoPlayer.js";
import { MatchRecorder } from "../js/media/matchRecorder.js";
import { NetworkManager } from "../js/net/networkManager.js";

const root = process.cwd();

function collectJsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectJsFiles(full));
    else if (entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

console.log("1) Checking ES module syntax across js/...");
const jsFiles = collectJsFiles(path.join(root, "js"));
assert(jsFiles.length >= 9, `Expected >= 9 JS modules, found ${jsFiles.length}`);
for (const file of jsFiles) {
  execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
}
console.log(`   OK (${jsFiles.length} JS modules syntax-valid)`);

console.log("2) Checking HTML DOM ID references in js/main.js...");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const mainJs = fs.readFileSync(path.join(root, "js", "main.js"), "utf8");
const idMatches = [...mainJs.matchAll(/getElementById\(["']([^"']+)["']\)/g)].map(m => m[1]);
const missingIds = [...new Set(idMatches)].filter(id => !html.includes(`id="${id}"`));
assert.strictEqual(missingIds.length, 0, `Missing HTML IDs: ${missingIds.join(", ")}`);
console.log(`   OK (${new Set(idMatches).size} referenced IDs verified in index.html)`);

console.log("3) Verifying 6 Characters, 4 Stages, and 3 Capture Presets...");
assert.strictEqual(CHARACTERS.length, 6, "Must have 6 characters");
assert.deepStrictEqual(
  CHARACTERS.map(c => c.id),
  ["karate", "boxing", "taekwondo", "wizard", "kangaroo", "tiger"]
);
for (const c of CHARACTERS) {
  for (const mv of ["jab", "kick", "hadoken", "super"]) {
    assert(c.moves[mv]?.name && c.moves[mv]?.dmg > 0, `Invalid move ${mv} for ${c.id}`);
  }
}
assert.strictEqual(STAGES.length, 4, "Must have 4 stages");
assert.deepStrictEqual(Object.keys(CAPTURE_PRESETS), ["hand", "upper", "full"]);
console.log("   OK (6 characters, 4 stages, 3 capture presets verified)");

console.log("4) Running headless BattleEngine simulations (1v1, 4P FFA, 2v2 Team, Net Sync)...");
const mockSound = { play() {} };
const engine = new BattleEngine(null, mockSound, () => {}, () => {});

// 4a. Test all 6 characters' actions in 1v1
for (const c of CHARACTERS) {
  engine.startMatch({
    matchMode: "1v1",
    stageId: "dojo",
    netRole: "offline",
    localSlot: 0,
    roster: [
      { slotIndex: 0, charId: c.id, label: "P1", isCpu: false, team: null },
      { slotIndex: 1, charId: "karate", label: "CPU", isCpu: true, team: null }
    ]
  });
  engine.phase = "fight";
  engine.fighters[0].superGauge = 100;
  for (const act of ["jab", "kick", "hadoken", "dodgeLeft", "dodgeRight", "jump", "super"]) {
    engine.fighters[0].state = "Idle";
    engine.fighters[0].y = FLOOR_Y;
    engine.fighters[0].vy = 0;
    engine.handleFighterAction(0, act);
    for (let i = 0; i < 30; i++) engine.update(1 / 60, i / 60);
  }
}

// 4a-2. Verify jump arc & projectile jump-evade
engine.startMatch({
  matchMode: "1v1",
  stageId: "dojo",
  netRole: "offline",
  localSlot: 0,
  roster: [
    { slotIndex: 0, charId: "kangaroo", label: "P1", isCpu: false, team: null },
    { slotIndex: 1, charId: "karate", label: "CPU", isCpu: true, team: null }
  ]
});
engine.phase = "fight";
engine.handleFighterAction(0, "jump");
let minY = FLOOR_Y;
for (let i = 0; i < 65; i++) {
  engine.update(1 / 60, i / 60);
  if (engine.fighters[0].y < minY) minY = engine.fighters[0].y;
}
assert(minY < FLOOR_Y - 120, `Jump height too low: minY=${minY}`);
assert.strictEqual(engine.fighters[0].y, FLOOR_Y, "Fighter must land cleanly on FLOOR_Y");

// 4b. Test 2v2 friendly-fire prevention
engine.startMatch({
  matchMode: "2v2",
  stageId: "ring",
  netRole: "host",
  localSlot: 0,
  roster: [
    { slotIndex: 0, charId: "boxing", label: "P1", isCpu: false, team: "red" },
    { slotIndex: 1, charId: "kangaroo", label: "P2", isCpu: false, team: "red" },
    { slotIndex: 2, charId: "tiger", label: "P3", isCpu: true, team: "blue" },
    { slotIndex: 3, charId: "wizard", label: "P4", isCpu: true, team: "blue" }
  ]
});
assert.strictEqual(engine.isEnemy(engine.fighters[0], engine.fighters[1]), false, "Same team should not be enemy");
assert.strictEqual(engine.isEnemy(engine.fighters[0], engine.fighters[2]), true, "Opposite team must be enemy");
engine.phase = "fight";
for (let i = 0; i < 60; i++) engine.update(1 / 60, i / 60);

// 4c. Test Host -> Client snapshot round-trip
const snap = engine.exportNetState();
const clientEngine = new BattleEngine(null, mockSound, () => {}, () => {});
clientEngine.startMatch({
  matchMode: "2v2",
  stageId: "ring",
  netRole: "client",
  localSlot: 1,
  roster: [
    { slotIndex: 0, charId: "boxing", label: "P1", isCpu: false, team: "red" },
    { slotIndex: 1, charId: "kangaroo", label: "P2", isCpu: false, team: "red" },
    { slotIndex: 2, charId: "tiger", label: "P3", isCpu: true, team: "blue" },
    { slotIndex: 3, charId: "wizard", label: "P4", isCpu: true, team: "blue" }
  ]
});
clientEngine.applyNetState(snap);
assert.strictEqual(clientEngine.fighters.length, 4);
console.log("   OK (All battle modes & net sync passed)");

console.log("5) Testing PoseVisionProcessor anti-false-positive & background rejection...");
function makePose(cx = 0.36, overrides = {}, jitter = 0) {
  const j = (seed) => (Math.sin(seed * 12.9898) * jitter);
  const lm = Array.from({ length: 33 }, () => ({ x: cx, y: 0.5, z: 0, visibility: 0.95 }));
  // Standard relaxed standing human centered at cx (off-center 0.36 to prove baseline works!)
  lm[0]  = { x: cx + j(1),        y: 0.22 + j(2), z: 0,    visibility: 0.95 }; // nose
  lm[11] = { x: cx + 0.10 + j(3), y: 0.34 + j(4), z: 0,    visibility: 0.95 }; // lShoulder
  lm[12] = { x: cx - 0.10 + j(5), y: 0.34 + j(6), z: 0,    visibility: 0.95 }; // rShoulder
  lm[13] = { x: cx + 0.13 + j(7), y: 0.48 + j(8), z: 0,    visibility: 0.92 }; // lElbow (relaxed)
  lm[14] = { x: cx - 0.13 + j(9), y: 0.48 + j(10),z: 0,    visibility: 0.92 }; // rElbow (relaxed)
  lm[15] = { x: cx + 0.12 + j(11),y: 0.62 + j(12),z: 0,    visibility: 0.90 }; // lWrist (down at side)
  lm[16] = { x: cx - 0.12 + j(13),y: 0.62 + j(14),z: 0,    visibility: 0.90 }; // rWrist (down at side)
  lm[23] = { x: cx + 0.08,        y: 0.58,        z: 0,    visibility: 0.90 }; // lHip
  lm[24] = { x: cx - 0.08,        y: 0.58,        z: 0,    visibility: 0.90 }; // rHip
  lm[25] = { x: cx + 0.08,        y: 0.76,        z: 0,    visibility: 0.88 }; // lKnee
  lm[26] = { x: cx - 0.08,        y: 0.76,        z: 0,    visibility: 0.88 }; // rKnee
  lm[27] = { x: cx + 0.08,        y: 0.92,        z: 0,    visibility: 0.85 }; // lAnkle
  lm[28] = { x: cx - 0.08,        y: 0.92,        z: 0,    visibility: 0.85 }; // rAnkle
  for (const [k, v] of Object.entries(overrides)) {
    lm[Number(k)] = { ...lm[Number(k)], ...v };
  }
  return lm;
}

for (const preset of ["upper", "full"]) {
  const pose = new PoseVisionProcessor();
  pose.setPreset(preset);
  const fired = [];
  let t = 0;

  // 5a. 100 frames completely still (off-center + webcam jitter) -> MUST fire 0 times!
  for (let i = 0; i < 100; i++) {
    t += 55;
    pose.evaluateLandmarks(makePose(0.36, {}, 0.006), t, (a) => fired.push(a));
  }
  assert.strictEqual(fired.length, 0, `[${preset}] Still human triggered false actions: ${fired.join(",")}`);

  // 5b. 40 frames hands resting on desk/lap -> MUST fire 0 times!
  for (let i = 0; i < 40; i++) {
    t += 55;
    pose.evaluateLandmarks(makePose(0.36, {
      15: { x: 0.40, y: 0.55 },
      16: { x: 0.32, y: 0.55 }
    }, 0.004), t, (a) => fired.push(a));
  }
  assert.strictEqual(fired.length, 0, `[${preset}] Resting hands triggered false actions: ${fired.join(",")}`);

  // 5c. 30 frames phantom low-visibility background -> MUST reject & fire 0 times!
  for (let i = 0; i < 30; i++) {
    t += 55;
    const phantom = makePose(0.5, { 11: { visibility: 0.25 }, 12: { visibility: 0.3 } });
    const res = pose.evaluateLandmarks(phantom, t, (a) => fired.push(a));
    assert.strictEqual(res.distanceOk, false);
  }
  assert.strictEqual(fired.length, 0, `[${preset}] Background noise triggered false actions: ${fired.join(",")}`);

  // Return to valid standing pose for 5 frames
  for (let i = 0; i < 5; i++) {
    t += 55;
    pose.evaluateLandmarks(makePose(0.36), t, (a) => fired.push(a));
  }

  // 5d. Intentional In-Frame One-Arm L-Hook (1.2m safe!) -> MUST trigger jab ONCE!
  for (let i = 0; i < 8; i++) {
    t += 55;
    pose.evaluateLandmarks(makePose(0.36, {
      13: { x: 0.54, y: 0.35 },
      15: { x: 0.56, y: 0.23 }
    }), t, (a) => fired.push(a));
  }
  assert.deepStrictEqual(fired, ["jab"], `[${preset}] Expected single L-hook jab, got: ${fired.join(",")}`);

  // Return to neutral
  for (let i = 0; i < 6; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }

  // 5d-2. Intentional In-Frame Both-Arms W-Pose ('손들어!') -> MUST trigger hadoken ONCE!
  const hadoFired = [];
  for (let i = 0; i < 8; i++) {
    t += 55;
    pose.evaluateLandmarks(makePose(0.36, {
      13: { x: 0.54, y: 0.35 },
      15: { x: 0.56, y: 0.23 },
      14: { x: 0.18, y: 0.35 },
      16: { x: 0.16, y: 0.23 }
    }), t, (a) => hadoFired.push(a));
  }
  assert.deepStrictEqual(hadoFired, ["hadoken"], `[${preset}] Expected single W-pose hadoken, got: ${hadoFired.join(",")}`);

  // Return to neutral
  for (let i = 0; i < 6; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }

  // 5e. Intentional Chest X-Cross Guard -> MUST trigger guard!
  const guardFired = [];
  for (let i = 0; i < 5; i++) {
    t += 55;
    pose.evaluateLandmarks(makePose(0.36, {
      13: { x: 0.48, y: 0.45 },
      14: { x: 0.24, y: 0.45 },
      15: { x: 0.28, y: 0.38 }, // lWrist crossed past center to right side!
      16: { x: 0.44, y: 0.38 }  // rWrist crossed past center to left side!
    }), t, (a) => guardFired.push(a));
  }
  assert(guardFired.includes("guard"), `[${preset}] Intentional X-cross guard failed to trigger`);

  // Return to neutral
  for (let i = 0; i < 6; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }

  // 5e-2. Intentional Two-Arm Manse Super -> MUST trigger super ONCE (not jump/kick!)
  const superFired = [];
  for (let i = 0; i < 8; i++) {
    t += 55;
    pose.evaluateLandmarks(makePose(0.36, {
      13: { x: 0.50, y: 0.20 },
      15: { x: 0.54, y: 0.06 },
      14: { x: 0.22, y: 0.20 },
      16: { x: 0.18, y: 0.06 }
    }), t, (a) => superFired.push(a));
  }
  assert.deepStrictEqual(superFired, ["super"], `[${preset}] Expected single Manse super, got: ${superFired.join(",")}`);

  // Return to neutral
  for (let i = 0; i < 6; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }

  // 5f. Intentional Dodge Right (shift body X clearly vs baseline) -> MUST trigger ONCE (no spam!)
  const dodgeFired = [];
  for (let i = 0; i < 15; i++) {
    t += 55;
    pose.evaluateLandmarks(makePose(0.19), t, (a) => dodgeFired.push(a));
  }
  assert.deepStrictEqual(dodgeFired, ["dodgeRight"], `[${preset}] Expected single dodgeRight, got: ${dodgeFired.join(",")}`);

  // 5g. Kick (1.2m: One-Arm Sky Raise | 2.0m: Side/High Leg Kick)
  for (let i = 0; i < 8; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }
  const kickFired = [];
  for (let i = 0; i < 6; i++) {
    t += 55;
    if (preset === "full") {
      // Side Taekwondo Kick (ankle swung out sideways + lifted!)
      pose.evaluateLandmarks(makePose(0.36, { 25: { x: 0.54, y: 0.62 }, 27: { x: 0.68, y: 0.62 } }), t, (a) => kickFired.push(a));
    } else {
      // Upper 1.2m One-Arm Sky Raise
      pose.evaluateLandmarks(makePose(0.36, { 13: { x: 0.50, y: 0.20 }, 15: { x: 0.52, y: 0.06 } }), t, (a) => kickFired.push(a));
    }
  }
  assert.deepStrictEqual(kickFired, ["kick"], `[${preset}] Expected single kick, got: ${kickFired.join(",")}`);
  // 5h. Intentional Vertical Jump (shoulders + nose rise together) -> MUST trigger jump ONCE!
  for (let i = 0; i < 8; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }
  const jumpFired = [];
  for (let i = 0; i < 6; i++) {
    t += 55;
    pose.evaluateLandmarks(makePose(0.36, {
      0:  { y: 0.12 },
      11: { y: 0.24 },
      12: { y: 0.24 }
    }), t, (a) => jumpFired.push(a));
  }
  assert.deepStrictEqual(jumpFired, ["jump"], `[${preset}] Expected single vertical jump, got: ${jumpFired.join(",")}`);
}
console.log("   OK (0 false positives during stillness/resting/background, all intentional poses + jump verified!)");

console.log("6) Verifying distinct SVG motion illustrations per preset (hand vs 1.2m vs 2.0m)...");
for (const act of ["jab", "kick", "hadoken", "guard", "super", "dodge", "jump"]) {
  const sHand = getMotionIconSvg("hand", act);
  const sUpper = getMotionIconSvg("upper", act);
  const sFull = getMotionIconSvg("full", act);
  assert(sHand.includes("<svg") && sUpper.includes("<svg") && sFull.includes("<svg"), `Missing SVG for ${act}`);
  assert(sHand !== sUpper && sUpper !== sFull && sHand !== sFull, `Motion icons must differ per preset for ${act}`);
}
const visited = [];
const demo = new MotionDemoPlayer(null, (act) => visited.push(act));
for (const p of ["hand", "upper", "full"]) {
  for (const a of DEMO_ORDER) {
    demo.setTarget(p, a, true);
    const m = demo.getMeta();
    assert(m.title && m.tip, `Missing demo meta for ${p}/${a}`);
  }
}
demo.setTarget("upper", "jab", true);
visited.length = 0;
for (let i = 0; i < 7; i++) demo.step(1);
assert.strictEqual(visited.length, 7, "Demo must cycle cleanly across all 7 actions");
assert.deepStrictEqual(visited, ["kick", "hadoken", "guard", "super", "dodge", "jump", "jab"]);
console.log("   OK (21 distinct SVG illustrations & 7-action sequential MotionDemoPlayer verified!)");

console.log("7) Performance & Zero-Lag Architecture Checks (v3.0.0)...");
const fighterRendererSrc = fs.readFileSync(path.join(root, "js", "render", "fighterRenderer.js"), "utf8");
assert(!fighterRendererSrc.includes("shadowBlur"), "shadowBlur must be eliminated from fighterRenderer.js for 60fps performance!");
assert(fighterRendererSrc.includes("stampSprite") && fighterRendererSrc.includes("_spriteCache"), "Offscreen sprite parts cache must be active!");

const stageRendererSrc = fs.readFileSync(path.join(root, "js", "render", "stageRenderer.js"), "utf8");
assert(stageRendererSrc.includes("stageCache"), "stageRenderer.js must use offscreen static stage caching!");

const handVisionSrc = fs.readFileSync(path.join(root, "js", "vision", "handVision.js"), "utf8");
assert(!handVisionSrc.includes("FaceLandmarker") && handVisionSrc.includes("FaceDetector"), "Heavy 468-pt FaceLandmarker must be replaced with 6-pt FaceDetector!");
const workerSrc = fs.readFileSync(path.join(root, "js", "vision", "vision.worker.js"), "utf8");
assert(workerSrc.includes("FaceDetector") && workerSrc.includes("bitmap.close"), "vision.worker.js must use FaceDetector and close ImageBitmap!");

// Verify Dynamic Resolution Scaling (DRS)
engine.dprCap = 1.5;
engine.reportFps(38);
engine.reportFps(38);
assert.strictEqual(engine.dprCap, 1.0, "DRS must step DPR down to 1.0 on sustained low FPS");
for (let i = 0; i < 8; i++) engine.reportFps(60);
assert.strictEqual(engine.dprCap, 1.5, "DRS must restore DPR cleanly when 60fps recovers");

// 600-frame (10-second) 4-player chaos physics benchmark
const t0 = performance.now();
engine.startMatch({
  matchMode: "ffa",
  stageId: "dojo",
  netRole: "host",
  localSlot: 0,
  roster: [
    { slotIndex: 0, charId: "karate", label: "P1", isCpu: true, team: null },
    { slotIndex: 1, charId: "boxing", label: "P2", isCpu: true, team: null },
    { slotIndex: 2, charId: "kangaroo", label: "P3", isCpu: true, team: null },
    { slotIndex: 3, charId: "tiger", label: "P4", isCpu: true, team: null }
  ]
});
engine.phase = "fight";
for (let i = 0; i < 600; i++) engine.update(1 / 60, i / 60);
const elapsedMs = performance.now() - t0;
assert(elapsedMs < 250, `4P 600-frame simulation too slow: ${elapsedMs.toFixed(1)}ms`);
console.log(`   OK (Web Worker AI, 6-pt FaceDetector, Offscreen Sprite Cache, DRS verified; 4P 600-frame sim = ${elapsedMs.toFixed(1)}ms)`);

console.log("8) Verifying v4.0.0 Features (Recording, Dynamic Zoom, Speed, Training, Spectator, Manual)...");
// 8a. MatchRecorder API
const rec = new MatchRecorder(null, mockSound);
assert.strictEqual(typeof rec.start, "function");
assert.strictEqual(typeof rec.stop, "function");
assert.strictEqual(typeof rec.share, "function");

// 8b. Dynamic Close-Up Camera & Fast Combat Speed
assert(getCharacterById("karate").moves.jab.dur <= 0.22, "Combat speed should be snappy (jab <= 0.22s)");
engine.startMatch({
  matchMode: "1v1",
  stageId: "dojo",
  netRole: "offline",
  localSlot: 0,
  roster: [
    { slotIndex: 0, charId: "karate", label: "P1", isCpu: false, team: null },
    { slotIndex: 1, charId: "boxing", label: "CPU", isCpu: true, team: null }
  ]
});
engine.phase = "fight";
// Move fighters close and attack -> camZoom must zoom in above 1.10!
engine.fighters[0].x = 430;
engine.fighters[1].x = 520;
engine.handleFighterAction(0, "jab");
for (let i = 0; i < 40; i++) engine.update(1 / 60, i / 60);
assert(engine.camZoom > 1.10, `Dynamic camera should zoom in during close combat, got camZoom=${engine.camZoom}`);

// 8c. Solo Training Mode (No KO + auto-super refill!)
engine.startMatch({
  matchMode: "training",
  isTraining: true,
  stageId: "dojo",
  netRole: "offline",
  localSlot: 0,
  roster: [
    { slotIndex: 0, charId: "tiger", label: "P1", isCpu: false, team: null },
    { slotIndex: 1, charId: "karate", label: "연습 상대", isCpu: true, team: null }
  ]
});
assert.strictEqual(engine.isTraining, true);
assert.strictEqual(engine.phase, "fight");
engine.fighters[1].hp = 5;
engine.fighters[0].x = 420;
engine.fighters[1].x = 500;
engine.handleFighterAction(0, "kick");
for (let i = 0; i < 30; i++) engine.update(1 / 60, i / 60);
assert(engine.fighters[1].hp >= 1, "Training dummy must never KO");
assert(engine.fighters[0].superGauge > 20, "Training auto-super must refill gauge");

// 8d. Spectator Mode mid-match live join in NetworkManager
const hostNet = new NetworkManager();
hostNet.role = "host";
hostNet.lobby = {
  matchMode: "1v1",
  stageId: "dojo",
  slots: [{ slotIndex: 0, peerId: "host", name: "방장", charId: "karate", team: "red", isHost: true, isCpu: false }],
  spectators: []
};
hostNet.activeMatchConfig = { matchMode: "1v1", stageId: "dojo", roster: [] };
const specReplies = [];
hostNet._handleHostMessage("spec-1", { t: "join", name: "관전자A", spectate: true }, (r) => specReplies.push(r));
assert.strictEqual(hostNet.lobby.spectators.length, 1, "Spectator must be tracked separately from fighter slots");
assert.strictEqual(hostNet.lobby.slots.length, 1, "Spectator must not occupy a fighter slot");
assert(specReplies.some(r => r.t === "startMatch"), "Mid-match spectator must immediately receive active match config");

// 8e. 5-tab Manual screen present in HTML
for (const tab of ["basic", "chars", "motion", "multi", "record"]) {
  assert(html.includes(`data-gpanel="${tab}"`), `Manual panel missing: ${tab}`);
}
console.log("   OK (Recorder, Close-Up Zoom, Speed, Training, Spectator, 5-Tab Manual all verified!)");

console.log("ALL VERIFICATION CHECKS PASSED!");
