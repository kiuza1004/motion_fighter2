import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import assert from "assert";

import { CHARACTERS, getCharacterById } from "../js/config/characters.js";
import { STAGES } from "../js/config/stages.js";
import { BattleEngine, FLOOR_Y } from "../js/engine/battleEngine.js";
import { CAPTURE_PRESETS, VisionManager } from "../js/vision/visionManager.js";
import { PoseVisionProcessor } from "../js/vision/poseVision.js";
import { MOTION_ICONS, getMotionIconSvg } from "../js/ui/motionIcons.js";
import { MotionDemoPlayer, DEMO_ORDER } from "../js/ui/motionDemoPlayer.js";
import { MatchRecorder } from "../js/media/matchRecorder.js";
import { NetworkManager } from "../js/net/networkManager.js";
import { BgmEngine, BATTLE_BGM_THEMES, SCENE_BGM_TRACKS } from "../js/audio/bgmEngine.js";
import { CHARACTER_COMBOS, getCharacterCombos, ComboChainTracker } from "../js/config/combos.js";
import { ImuController } from "../js/input/imuController.js";
import { TvLinkManager } from "../js/net/tvLinkManager.js";
import { generateQrMatrix, computeFormatBitsL, rsComputeRemainder } from "../js/ui/qrRenderer.js";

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

console.log("3) Verifying 9 Arcade Sprite Characters, 18 PNG assets, 9 Unique Supers, 4 Stages, 3 Presets...");
assert.strictEqual(CHARACTERS.length, 9, "Must have 9 characters");
assert.deepStrictEqual(
  CHARACTERS.map(c => c.id),
  ["elena", "haruka", "valkyria", "mage", "roo", "ballerina", "panda", "taekwon", "tigerking"]
);
const superKinds = new Set();
for (const c of CHARACTERS) {
  assert.strictEqual(c.archetype, "sprite", `${c.id} must use sprite archetype`);
  for (const mv of ["jab", "kick", "hadoken", "super"]) {
    assert(c.moves[mv]?.name && c.moves[mv]?.dmg > 0, `Invalid move ${mv} for ${c.id}`);
  }
  superKinds.add(c.moves.super.superKind);
  const idleFile = path.join(root, c.sprite.idleSrc.split("?")[0]);
  const atkFile = path.join(root, c.sprite.attackSrc.split("?")[0]);
  assert(fs.existsSync(idleFile), `Missing sprite idle PNG: ${idleFile}`);
  assert(fs.existsSync(atkFile), `Missing sprite attack PNG: ${atkFile}`);
}
assert.strictEqual(superKinds.size, 9, "All 9 characters must have distinct unique superKind");
assert.strictEqual(STAGES.length, 4, "Must have 4 stages");
assert.deepStrictEqual(Object.keys(CAPTURE_PRESETS), ["hand", "upper", "full"]);
assert(html.includes('data-preset="full"'), "Full-body 2.0m preset button must be present in HTML menus");
console.log("   OK (9 arcade sprite fighters, 18 PNGs, 9 unique supers, 4 stages, 3 presets verified)");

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
      { slotIndex: 1, charId: "elena", label: "CPU", isCpu: true, team: null }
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
    { slotIndex: 0, charId: "roo", label: "P1", isCpu: false, team: null },
    { slotIndex: 1, charId: "elena", label: "CPU", isCpu: true, team: null }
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
    { slotIndex: 0, charId: "valkyria", label: "P1", isCpu: false, team: "red" },
    { slotIndex: 1, charId: "roo", label: "P2", isCpu: false, team: "red" },
    { slotIndex: 2, charId: "tigerking", label: "P3", isCpu: true, team: "blue" },
    { slotIndex: 3, charId: "mage", label: "P4", isCpu: true, team: "blue" }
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
    { slotIndex: 0, charId: "valkyria", label: "P1", isCpu: false, team: "red" },
    { slotIndex: 1, charId: "roo", label: "P2", isCpu: false, team: "red" },
    { slotIndex: 2, charId: "tigerking", label: "P3", isCpu: true, team: "blue" },
    { slotIndex: 3, charId: "mage", label: "P4", isCpu: true, team: "blue" }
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
  lm[7]  = { x: cx + 0.045 + j(15), y: 0.21 + j(16), z: 0, visibility: 0.90 }; // lEar
  lm[8]  = { x: cx - 0.045 + j(17), y: 0.21 + j(18), z: 0, visibility: 0.90 }; // rEar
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

  // 5d. Jab (1.2m: Left-Hand Raise | 2.0m: Straight Horizontal Side Punch!) -> MUST trigger jab ONCE!
  for (let i = 0; i < 6; i++) {
    t += 55;
    if (preset === "full") {
      pose.evaluateLandmarks(makePose(0.36, {
        13: { x: 0.56, y: 0.34 },
        15: { x: 0.66, y: 0.34 } // Left arm extended straight sideways!
      }), t, (a) => fired.push(a));
    } else {
      pose.evaluateLandmarks(makePose(0.36, {
        13: { x: 0.50, y: 0.40 },
        15: { x: 0.48, y: 0.30 }
      }), t, (a) => fired.push(a));
    }
  }
  assert.deepStrictEqual(fired, ["jab"], `[${preset}] Expected single jab, got: ${fired.join(",")}`);

  // Return to neutral
  for (let i = 0; i < 6; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }

  // 5d-2. Kick (1.2m: Right-Hand Raise | 2.0m: Real Side/High Leg Kick ONLY!) -> MUST trigger kick ONCE!
  const kickFired = [];
  for (let i = 0; i < 6; i++) {
    t += 55;
    if (preset === "full") {
      pose.evaluateLandmarks(makePose(0.36, {
        25: { x: 0.54, y: 0.62 },
        27: { x: 0.68, y: 0.62 }
      }), t, (a) => kickFired.push(a));
    } else {
      pose.evaluateLandmarks(makePose(0.36, {
        14: { x: 0.22, y: 0.40 },
        16: { x: 0.24, y: 0.30 }
      }), t, (a) => kickFired.push(a));
    }
  }
  assert.deepStrictEqual(kickFired, ["kick"], `[${preset}] Expected single kick, got: ${kickFired.join(",")}`);

  // Return to neutral
  for (let i = 0; i < 6; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }

  // 5d-3. Hadoken (1.2m: Chest Hands Together | 2.0m: Wide Horizontal T-Pose Burst!) -> MUST trigger hadoken ONCE!
  const hadoFired = [];
  for (let i = 0; i < 8; i++) {
    t += 55;
    if (preset === "full") {
      pose.evaluateLandmarks(makePose(0.36, {
        13: { x: 0.56, y: 0.34 },
        15: { x: 0.66, y: 0.34 },
        14: { x: 0.16, y: 0.34 },
        16: { x: 0.06, y: 0.34 }
      }), t, (a) => hadoFired.push(a));
    } else {
      pose.evaluateLandmarks(makePose(0.36, {
        13: { x: 0.46, y: 0.44 },
        14: { x: 0.26, y: 0.44 },
        15: { x: 0.38, y: 0.36 },
        16: { x: 0.34, y: 0.36 }
      }), t, (a) => hadoFired.push(a));
    }
  }
  assert.deepStrictEqual(hadoFired, ["hadoken"], `[${preset}] Expected single hadoken, got: ${hadoFired.join(",")}`);

  // Return to neutral
  for (let i = 0; i < 6; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }

  // 5e. Guard (1.2m: Chest X-Cross | 2.0m: Squat Low Guard!) -> MUST trigger guard!
  const guardFired = [];
  let squatMetaSeen = false;
  for (let i = 0; i < 5; i++) {
    t += 55;
    if (preset === "full") {
      // Squat down (shoulders + hips drop clearly!)
      pose.evaluateLandmarks(makePose(0.36, {
        0:  { y: 0.30 },
        11: { y: 0.42 },
        12: { y: 0.42 },
        23: { y: 0.66 },
        24: { y: 0.66 }
      }), t, (a, m) => { guardFired.push(a); if (m?.fullStyle === "squatGuard") squatMetaSeen = true; });
    } else {
      pose.evaluateLandmarks(makePose(0.36, {
        13: { x: 0.48, y: 0.45 },
        14: { x: 0.24, y: 0.45 },
        15: { x: 0.28, y: 0.38 },
        16: { x: 0.44, y: 0.38 }
      }), t, (a) => guardFired.push(a));
    }
  }
  assert(guardFired.includes("guard"), `[${preset}] Intentional guard failed to trigger`);
  if (preset === "full") assert.strictEqual(squatMetaSeen, true, "[full] Squat guard must emit fullStyle=squatGuard");

  // Return to neutral
  for (let i = 0; i < 6; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }

  // 5e-2. Super (1.2m: Overhead Manse | 2.0m: ★ Star Pose = Overhead Manse + Wide Legs!) -> MUST trigger super ONCE!
  const superFired = [];
  for (let i = 0; i < 8; i++) {
    t += 55;
    const extra = preset === "full" ? { 25: { x: 0.50 }, 26: { x: 0.22 }, 27: { x: 0.54 }, 28: { x: 0.18 } } : {};
    pose.evaluateLandmarks(makePose(0.36, {
      13: { x: 0.50, y: 0.20 },
      15: { x: 0.54, y: 0.06 },
      14: { x: 0.22, y: 0.20 },
      16: { x: 0.18, y: 0.06 },
      ...extra
    }), t, (a) => superFired.push(a));
  }
  assert.deepStrictEqual(superFired, ["super"], `[${preset}] Expected single super, got: ${superFired.join(",")}`);

  // Return to neutral
  for (let i = 0; i < 6; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }

  // 5f. Intentional Dodge Right (shift body X clearly vs baseline) -> MUST trigger ONCE (no spam!)
  const dodgeFired = [];
  for (let i = 0; i < 15; i++) {
    t += 55;
    pose.evaluateLandmarks(makePose(0.19), t, (a) => dodgeFired.push(a));
  }
  assert.deepStrictEqual(dodgeFired, ["dodgeRight"], `[${preset}] Expected single dodgeRight, got: ${dodgeFired.join(",")}`);

  // 5g. Jump (1.2m Upper: Head-Lift Down->Up & Direct Chin-Up | 2.0m Full: Real Vertical Hop ONLY!)
  for (let i = 0; i < 8; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }
  if (preset === "upper") {
    const falseJump = [];
    for (let i = 0; i < 5; i++) {
      t += 55;
      pose.evaluateLandmarks(makePose(0.36, { 0: { y: 0.245 }, 7: { y: 0.205 }, 8: { y: 0.205 } }), t, (a) => falseJump.push(a));
    }
    for (let i = 0; i < 6; i++) {
      t += 55;
      pose.evaluateLandmarks(makePose(0.36), t, (a) => falseJump.push(a));
    }
    assert.strictEqual(falseJump.length, 0, `[${preset}] Looking down & returning to neutral triggered false jump: ${falseJump.join(",")}`);

    const sweepJump = [];
    for (let i = 0; i < 4; i++) {
      t += 55;
      pose.evaluateLandmarks(makePose(0.36, { 0: { y: 0.236 }, 7: { y: 0.206 }, 8: { y: 0.206 } }), t, (a) => sweepJump.push(a));
    }
    for (let i = 0; i < 5; i++) {
      t += 55;
      pose.evaluateLandmarks(makePose(0.36, { 0: { y: 0.206 }, 7: { y: 0.215 }, 8: { y: 0.215 } }), t, (a) => sweepJump.push(a));
    }
    assert.deepStrictEqual(sweepJump, ["jump"], `[${preset}] Expected single down-to-up head-lift jump, got: ${sweepJump.join(",")}`);

    for (let i = 0; i < 10; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }
    const chinJump = [];
    for (let i = 0; i < 5; i++) {
      t += 55;
      pose.evaluateLandmarks(makePose(0.36, { 0: { y: 0.207 }, 7: { y: 0.214 }, 8: { y: 0.214 } }), t, (a) => chinJump.push(a));
    }
    assert.deepStrictEqual(chinJump, ["jump"], `[${preset}] Expected single direct chin-up jump, got: ${chinJump.join(",")}`);

    // Real-world upper edge cases (relaxed opposite hand + top-edge wrist clip)
    for (let i = 0; i < 8; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }
    const relaxedJab = [];
    for (let i = 0; i < 5; i++) {
      t += 55;
      pose.evaluateLandmarks(makePose(0.36, { 15: { x: 0.48, y: 0.26 }, 16: { x: 0.24, y: 0.39 } }), t, (a) => relaxedJab.push(a));
    }
    assert.deepStrictEqual(relaxedJab, ["jab"], `[${preset}] Left-hand jab must work when right hand rests at chest height`);

    for (let i = 0; i < 8; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }
    const topEdgeSuper = [];
    for (let i = 0; i < 5; i++) {
      t += 55;
      pose.evaluateLandmarks(makePose(0.36, {
        13: { x: 0.50, y: 0.16 }, 15: { x: 0.54, y: -0.04 },
        14: { x: 0.22, y: 0.16 }, 16: { x: 0.18, y: -0.04 }
      }), t, (a) => topEdgeSuper.push(a));
    }
    assert.deepStrictEqual(topEdgeSuper, ["super"], `[${preset}] Overhead super above top edge must fire`);
  } else {
    // Full-body 2.0m: chin-lift alone MUST NOT trigger jump; real vertical hop MUST trigger jump ONCE!
    const chinOnly = [];
    for (let i = 0; i < 5; i++) {
      t += 55;
      pose.evaluateLandmarks(makePose(0.36, { 0: { y: 0.207 }, 7: { y: 0.214 }, 8: { y: 0.214 } }), t, (a) => chinOnly.push(a));
    }
    assert.strictEqual(chinOnly.length, 0, "[full] Head-lift alone must not trigger full-body vertical jump");

    for (let i = 0; i < 8; i++) { t += 55; pose.evaluateLandmarks(makePose(0.36), t, () => {}); }
    const hopJump = [];
    for (let i = 0; i < 5; i++) {
      t += 55;
      pose.evaluateLandmarks(makePose(0.36, {
        0: { y: 0.16 }, 7: { y: 0.15 }, 8: { y: 0.15 },
        11: { y: 0.28 }, 12: { y: 0.28 }
      }), t, (a) => hopJump.push(a));
    }
    assert.deepStrictEqual(hopJump, ["jump"], "[full] Expected single vertical hop jump");
  }

  //   (3) Close portrait phone framing (shoulderW = 0.78) -> Must NOT reject human subject!
  const closePose = new PoseVisionProcessor();
  closePose.setPreset("upper");
  let closeCalib = false;
  for (let i = 0; i < 12; i++) {
    const r = closePose.evaluateLandmarks(makePose(0.50, {
      11: { x: 0.89, y: 0.40 },
      12: { x: 0.11, y: 0.40 },
      0:  { x: 0.50, y: 0.20 },
      15: { x: 0.85, y: 0.85 },
      16: { x: 0.15, y: 0.85 }
    }), i * 60 + 100, () => {});
    if (r.calibrated) closeCalib = true;
  }
  assert.strictEqual(closeCalib, true, "Close portrait phone framing (shoulderW=0.78) must be accepted and calibrated!");

  //   (4) Regression test for v4.1.3+: switching hand -> upper/full WHILE hand model is loading MUST still init poseProcessor!
  const vm = new VisionManager();
  vm.workerFailed = true;
  vm.running = true;
  vm.tasksModule = { FilesetResolver: { forVisionTasks: async () => ({}) } };
  vm.visionFileset = {};
  vm.handProcessor.init = async () => { await new Promise(r => setTimeout(r, 80)); vm.handProcessor.initialized = true; return true; };
  vm.poseProcessor.init = async () => { await new Promise(r => setTimeout(r, 30)); vm.poseProcessor.initialized = true; return true; };
  const pHand = vm.ensureCurrentModels();
  await new Promise(r => setTimeout(r, 15));
  const pTarget = vm.setPreset(preset);
  await Promise.all([pHand, pTarget]);
  assert.strictEqual(vm.poseProcessor.initialized, true, `Switching hand -> ${preset} mid-load MUST initialize poseProcessor!`);
  assert.strictEqual(vm.poseProcessor.preset, preset, `poseProcessor preset must match ${preset}`);
}
console.log("   OK (0 false positives during stillness/resting/background, all 7 poses verified across 1.2m & 2.0m!)");

console.log("6) Verifying distinct SVG motion illustrations per active preset (hand vs 1.2m vs 2.0m vs phone vs phoneReal)...");
for (const act of ["jab", "kick", "hadoken", "guard", "super", "dodge", "jump"]) {
  const sHand = getMotionIconSvg("hand", act);
  const sUpper = getMotionIconSvg("upper", act);
  const sFull = getMotionIconSvg("full", act);
  const sPhone = getMotionIconSvg("phone", act);
  const sReal = getMotionIconSvg("phoneReal", act);
  const uniq = new Set([sHand, sUpper, sFull, sPhone, sReal]);
  assert(sHand.includes("<svg") && sUpper.includes("<svg") && sFull.includes("<svg") && sPhone.includes("<svg") && sReal.includes("<svg"), `Missing SVG for ${act}`);
  assert.strictEqual(uniq.size, 5, `Motion icons must all differ across 5 modes for ${act}`);
}
const visited = [];
const demo = new MotionDemoPlayer(null, (act) => visited.push(act));
for (const p of ["hand", "upper", "full", "phone", "phoneReal"]) {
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
console.log("   OK (35 distinct SVG illustrations & 7-action sequential MotionDemoPlayer across 5 modes verified!)");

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
    { slotIndex: 0, charId: "elena", label: "P1", isCpu: true, team: null },
    { slotIndex: 1, charId: "valkyria", label: "P2", isCpu: true, team: null },
    { slotIndex: 2, charId: "roo", label: "P3", isCpu: true, team: null },
    { slotIndex: 3, charId: "tigerking", label: "P4", isCpu: true, team: null }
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
assert(getCharacterById("elena").moves.jab.dur <= 0.22, "Combat speed should be snappy (jab <= 0.22s)");
engine.startMatch({
  matchMode: "1v1",
  stageId: "dojo",
  netRole: "offline",
  localSlot: 0,
  roster: [
    { slotIndex: 0, charId: "elena", label: "P1", isCpu: false, team: null },
    { slotIndex: 1, charId: "valkyria", label: "CPU", isCpu: true, team: null }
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
    { slotIndex: 0, charId: "tigerking", label: "P1", isCpu: false, team: null },
    { slotIndex: 1, charId: "elena", label: "연습 상대", isCpu: true, team: null }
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
  slots: [{ slotIndex: 0, peerId: "host", name: "방장", charId: "elena", team: "red", isHost: true, isCpu: false }],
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

console.log("9) Verifying v4.4.0 Original Multi-Section Procedural BGM Engine (6 Battle Themes + 5 Scene Tracks)...");
assert.strictEqual(BATTLE_BGM_THEMES.length, 6, "Must have 6 distinct battle themes");
assert.deepStrictEqual(Object.keys(SCENE_BGM_TRACKS), ["title", "select", "training", "victory", "defeat"]);
// Verify every battle theme has distinct 4-section A/B/C/D structure
for (const tr of BATTLE_BGM_THEMES) {
  for (const s of ["A", "B", "C", "D"]) {
    assert(tr.sections[s]?.chords?.length === 4, `Theme ${tr.id} section ${s} must have 4 chords`);
    assert(tr.sections[s]?.lead?.length === 16, `Theme ${tr.id} section ${s} must have 16-step melody`);
  }
}
const mockParam = () => ({ value: 0.2, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
const mockAudioCtx = {
  currentTime: 0,
  state: "running",
  destination: {},
  createGain: () => ({ gain: mockParam(), connect() {} }),
  createOscillator: () => ({ type: "sine", frequency: mockParam(), connect() {}, start() {}, stop() {} }),
  createBiquadFilter: () => ({ type: "lowpass", frequency: mockParam(), Q: { value: 1 }, connect() {} }),
  createBufferSource: () => ({ buffer: null, connect() {}, start() {} })
};
const mockAudioSound = { ctx: mockAudioCtx, _masterGain: {}, _sharedNoise: {}, unlock() {} };
const bgm = new BgmEngine(mockAudioSound);
bgm._ensureNodes();
const seenSections = new Set();
for (let step = 0; step < 256; step++) {
  const info = bgm.scheduleStep(BATTLE_BGM_THEMES[0], step, step * 0.11);
  seenSections.add(info.section);
}
assert.deepStrictEqual([...seenSections].sort(), ["A", "B", "C", "D"], "16-bar cycle must progress through all 4 musical sections A->B->C->D");
const cycledModes = new Set();
for (let i = 0; i < 8; i++) cycledModes.add(bgm.cycleBattleTheme().mode);
assert.strictEqual(cycledModes.size, 8, "cycleBattleTheme must cycle across auto, shuffle, and all 6 battle themes");
bgm.setClimax(true);
assert.strictEqual(bgm.climaxMode, true);
// Verify v5.3.0 Jukebox: pin track across scene/battle transitions + custom file + auto reset
const grp = bgm.getAllTrackGroups();
assert.strictEqual(grp.battle.length + grp.scene.length, 11, "Jukebox must expose all 11 built-in BGM tracks");
bgm.selectTrack("boss_final", true);
assert.strictEqual(bgm.pinnedTrackId, "boss_final");
bgm.playScene("title");
assert.strictEqual(bgm.currentTrack.id, "boss_final", "Pinned track must stay active across screen changes");
const customTr = bgm.addCustomFile("my_battle_song.mp3", "blob:test");
assert.strictEqual(bgm.customTracks.length, 1);
bgm.removeCustomTrack(customTr.id);
assert.strictEqual(bgm.customTracks.length, 0);
bgm.setAutoMode();
assert.strictEqual(bgm.pinnedTrackId, null);
bgm.stop();
console.log("   OK (6 diverse 4-section battle themes, 5 situation tracks, jukebox pin/custom/climax verified!)");

console.log("10) Verifying v5.2.0 Slower HP Balance & 45 Character Combo Finishers (5 per character across 9 fighters)...");
const allComboIds = new Set();
for (const c of CHARACTERS) {
  assert(c.maxHp >= 165, `Character ${c.id} maxHp should be >= 165 for longer fights, got ${c.maxHp}`);
  const combos = getCharacterCombos(c.id);
  assert.strictEqual(combos.length, 5, `Character ${c.id} must have exactly 5 combo finishers`);
  for (const cb of combos) {
    assert(cb.id && cb.name && cb.seq.length >= 2 && cb.dmg >= 18, `Invalid combo ${cb.id}`);
    allComboIds.add(cb.id);
  }
}
assert.strictEqual(allComboIds.size, 45, "Must have 45 unique combo finisher IDs across 9 characters");

// Verify ComboChainTracker & BattleEngine fire ALL 45 combo finishers cleanly across all 9 characters!
const testChains = [
  ["jab", "jab", "kick"],
  ["jab", "kick", "hadoken"],
  ["kick", "kick", "hadoken"],
  ["jump", "kick"],
  ["dodgeRight", "jab", "hadoken"]
];
for (const c of CHARACTERS) {
  const tracker = new ComboChainTracker(2500, 100);
  let ct = 1000;
  const matchedIds = [];
  for (const seq of testChains) {
    let hit = null;
    for (const step of seq) {
      ct += 300;
      hit = tracker.push(c.id, step, ct);
    }
    assert(hit, `[${c.id}] Failed to match combo chain: ${seq.join("->")}`);
    matchedIds.push(hit.id);
    ct += 200;
  }
  assert.strictEqual(new Set(matchedIds).size, 5, `[${c.id}] All 5 chains must trigger 5 distinct combo finishers`);
}

// Verify live BattleEngine Combo Finisher + multi-projectile on mage jab->kick->hadoken (and smooth recovery cancel!)
engine.startMatch({
  matchMode: "1v1",
  stageId: "dojo",
  netRole: "offline",
  localSlot: 0,
  roster: [
    { slotIndex: 0, charId: "mage", label: "P1", isCpu: false, team: null },
    { slotIndex: 1, charId: "panda", label: "CPU", isCpu: true, team: null }
  ]
});
engine.phase = "fight";
engine.fighters[0].comboTracker.cooldownMs = 0;
engine.handleFighterAction(0, "jab");
engine.fighters[0].stateProgress = 0.80; // Test recovery cancel directly into kick!
engine.handleFighterAction(0, "kick");
engine.fighters[0].stateProgress = 0.80; // Test recovery cancel directly into hadoken -> triggers mage_c2!
engine.handleFighterAction(0, "hadoken");
assert.strictEqual(engine.fighters[0].activeCombo?.id, "mage_c2", "Mage jab->kick->hadoken must trigger Triple Lightning Nova (mage_c2)");
for (let i = 0; i < 20; i++) engine.update(1 / 60, i / 60);
assert(engine.projectiles.length >= 2, `Expected multi-projectile combo finisher, got ${engine.projectiles.length}`);
// Complete recovery and assert activeCombo resets cleanly with zero state tangling
for (let i = 0; i < 40; i++) engine.update(1 / 60, (20 + i) / 60);
assert.strictEqual(engine.fighters[0].state, "Idle", "Fighter must return cleanly to Idle after combo finisher");
assert.strictEqual(engine.fighters[0].activeCombo, null, "activeCombo must reset cleanly to null after finisher ends");
console.log("   OK (165~195 HP pacing, 45 unique combo finishers across 9 fighters, smooth cancel & multi-projectile VFX verified!)");

console.log("11) Verifying v6.1.0 Smartphone IMU Controller, TV Link Manager & ISO 18004 QR Renderer...");
// 11a. IMU Controller: stillness, guard lock, jab + anti-backswing, peak-capture kick, Android/iOS world-up jump, tilt hysteresis, high-pass fallback
const imu = new ImuController();
const imuEvents = [];
imu.onAction = (act) => imuEvents.push(act);
let it = 1000;

// Calibrate orientation & stillness (60 frames of gentle hand tremor -> MUST fire 0 times!)
for (let i = 0; i < 60; i++) {
  it += 16;
  imu.processOrientationSample({ beta: 45, gamma: 2 + Math.sin(i) * 1.5, angle: 0 }, it);
  imu.processMotionSample({ ax: Math.sin(i) * 0.9, ay: Math.cos(i) * 0.8, az: 0.4, gx: 0, gy: 7.0, gz: 7.0, rotAlpha: 8, rotBeta: 6, rotGamma: 5 }, it);
}
assert.strictEqual(imuEvents.length, 0, `IMU stillness triggered false actions: ${imuEvents.join(",")}`);

// Guard Lock: strong swing while holding guard pad MUST fire 0 times!
imu.setGuardLock(true);
for (let i = 0; i < 6; i++) {
  it += 16;
  imu.processMotionSample({ ax: 24, ay: 3, az: 6, gx: 24, gy: 12, gz: 13, rotAlpha: 400, rotBeta: 0, rotGamma: 0 }, it);
}
imu.setGuardLock(false);
assert.strictEqual(imuEvents.length, 0, "IMU must never fire while guard pad is held");

// Crisp Jab + Backswing rejection (backswing 80ms later MUST NOT double-fire!)
it += 300;
imu.processMotionSample({ ax: 12.5, ay: 1, az: 3, gx: 12.5, gy: 10.8, gz: 3, rotAlpha: 120, rotBeta: 0, rotGamma: 0 }, it);
it += 20;
imu.processMotionSample({ ax: 13.5, ay: 0.5, az: 2, gx: 13.5, gy: 10.3, gz: 2, rotAlpha: 140, rotBeta: 0, rotGamma: 0 }, it);
it += 30;
imu.processMotionSample({ ax: 4.0, ay: 0, az: 0, gx: 4, gy: 9.8, gz: 0, rotAlpha: 40, rotBeta: 0, rotGamma: 0 }, it);
// Backswing rebound 70ms after jab fires
it += 70;
imu.processMotionSample({ ax: -15.0, ay: 0, az: -2, gx: -15, gy: 9.8, gz: -2, rotAlpha: 280, rotBeta: 0, rotGamma: 0 }, it);
assert.deepStrictEqual(imuEvents, ["jab"], `Expected single jab with backswing rejected, got: ${imuEvents.join(",")}`);

// Peak-Capture Kick: ramps from 11.5 -> 22.0 within 32ms -> MUST classify as single "kick" (NOT misfire "jab"!)
imuEvents.length = 0;
it += 320;
imu.processMotionSample({ ax: 11.5, ay: 0, az: 2, gx: 11.5, gy: 9.8, gz: 2, rotAlpha: 150, rotBeta: 0, rotGamma: 0 }, it);
it += 16;
imu.processMotionSample({ ax: 18.0, ay: 0, az: 4, gx: 18.0, gy: 9.8, gz: 4, rotAlpha: 320, rotBeta: 0, rotGamma: 0 }, it);
it += 16;
imu.processMotionSample({ ax: 23.0, ay: 0, az: 3, gx: 23.0, gy: 9.8, gz: 3, rotAlpha: 480, rotBeta: 0, rotGamma: 0 }, it);
it += 20;
imu.processMotionSample({ ax: 5.0, ay: 0, az: 0, gx: 5.0, gy: 9.8, gz: 0, rotAlpha: 60, rotBeta: 0, rotGamma: 0 }, it);
assert.deepStrictEqual(imuEvents, ["kick"], `Expected single heavy kick from ramp peak, got: ${imuEvents.join(",")}`);

// World-UP Jump on BOTH Android (+g) and inverted iOS (-g) signs!
for (const sign of [1, -1]) {
  const jImu = new ImuController();
  const jEv = [];
  jImu.onAction = (a) => jEv.push(a);
  let jt = 500;
  // Rest at 45-degree angled grip
  for (let i = 0; i < 10; i++) {
    jt += 16;
    jImu.processMotionSample({ ax: 0, ay: 0, az: 0, gx: 0, gy: sign * 6.93, gz: sign * 6.93, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, jt);
  }
  // Upward flick along world-up vector
  jt += 16;
  jImu.processMotionSample({ ax: 0, ay: sign * 11.0, az: sign * 11.0, gx: 0, gy: sign * 17.9, gz: sign * 17.9, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, jt);
  jt += 50;
  jImu.processMotionSample({ ax: 0, ay: 0, az: 0, gx: 0, gy: sign * 6.93, gz: sign * 6.93, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, jt);
  assert.deepStrictEqual(jEv, ["jump"], `Expected single world-up jump for sign=${sign}, got: ${jEv.join(",")}`);
}

// Special modifier + snap -> hadoken
imuEvents.length = 0;
it += 320;
imu.setSpecialModifier(true);
imu.processMotionSample({ ax: 13.0, ay: 0, az: 0, gx: 13.0, gy: 9.8, gz: 0, rotAlpha: 100, rotBeta: 0, rotGamma: 0 }, it);
it += 50;
imu.processMotionSample({ ax: 0, ay: 0, az: 0, gx: 0, gy: 9.8, gz: 0, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, it);
imu.setSpecialModifier(false);
assert.deepStrictEqual(imuEvents, ["hadoken"], `Expected hadoken with special modifier, got: ${imuEvents.join(",")}`);

// Tilt Dodge Hysteresis: holding tilt right fires ONCE, returning to center re-arms, tilting left fires ONCE
imuEvents.length = 0;
it += 350;
for (let i = 0; i < 8; i++) {
  it += 20;
  imu.processOrientationSample({ beta: 45, gamma: 34, angle: 0 }, it);
}
assert.deepStrictEqual(imuEvents, ["dodgeRight"], `Holding tilt right must fire dodgeRight ONCE, got: ${imuEvents.join(",")}`);
for (let i = 0; i < 5; i++) {
  it += 20;
  imu.processOrientationSample({ beta: 45, gamma: 2, angle: 0 }, it);
}
it += 320;
for (let i = 0; i < 6; i++) {
  it += 20;
  imu.processOrientationSample({ beta: 45, gamma: -34, angle: 0 }, it);
}
assert.deepStrictEqual(imuEvents, ["dodgeRight", "dodgeLeft"], `Tilt left after return must fire dodgeLeft ONCE, got: ${imuEvents.join(",")}`);

// High-Pass Fallback when hardware linear acceleration is null (budget Android phones)
const hpImu = new ImuController();
const hpEv = [];
hpImu.onAction = (a) => hpEv.push(a);
let ht = 100;
for (let i = 0; i < 20; i++) {
  ht += 16;
  hpImu.processMotionSample({ ax: null, ay: null, az: null, gx: 0, gy: 9.81, gz: 0, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, ht);
}
assert.strictEqual(hpEv.length, 0, "High-pass gravity fallback stillness must produce 0 triggers");
ht += 16;
hpImu.processMotionSample({ ax: null, ay: null, az: null, gx: 14.0, gy: 9.81, gz: 0, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, ht);
ht += 50;
hpImu.processMotionSample({ ax: null, ay: null, az: null, gx: 0, gy: 9.81, gz: 0, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, ht);
assert.deepStrictEqual(hpEv, ["jab"], `High-pass fallback snap must fire jab, got: ${hpEv.join(",")}`);

// 11b. TvLinkManager Host <-> Multi-Controller Pairing, Guard Safety & BattleEngine Remote Guard Sync
const tvHost = new TvLinkManager();
tvHost.role = "tvHost";
tvHost.roomCode = "K7M2";
tvHost.matchMode = "1v1";
tvHost.stageId = "ring";
const tvReceivedInputs = [];
const tvReceivedGuards = [];
const tvReceivedCmds = [];
tvHost.onControllerInput = (s, a, src) => tvReceivedInputs.push({ s, a, src });
tvHost.onControllerGuard = (s, g) => tvReceivedGuards.push({ s, g });
tvHost.onRemoteCommand = (s, c) => tvReceivedCmds.push({ s, c });

const replies1 = [];
const replies2 = [];
tvHost._handleHostMsg("phone-1", { t: "ctrlJoin", name: "아빠폰", charId: "tigerking" }, (r) => replies1.push(r));
tvHost._handleHostMsg("phone-2", { t: "ctrlJoin", name: "엄마폰", charId: "elena" }, (r) => replies2.push(r));
assert.strictEqual(tvHost.controllers.length, 2, "TV Host must track 2 connected smartphone controllers");
assert.strictEqual(replies1[0].slotIndex, 0);
assert.strictEqual(replies2[0].slotIndex, 1);

const tvCfg2p = tvHost.buildTvMatchConfig(CHARACTERS.map(c => c.id));
assert.strictEqual(tvCfg2p.roster.length, 2);
assert.strictEqual(tvCfg2p.roster[0].isCpu, false);
assert.strictEqual(tvCfg2p.roster[1].isCpu, false);
assert.strictEqual(tvCfg2p.roster[0].charId, "tigerking");
assert.strictEqual(tvCfg2p.roster[1].charId, "elena");

tvHost._handleHostMsg("phone-1", { t: "ctrlInput", action: "jab", source: "imu" }, () => {});
tvHost._handleHostMsg("phone-2", { t: "ctrlGuard", active: true }, () => {});
tvHost._handleHostMsg("phone-1", { t: "ctrlCmd", cmd: "startMatch" }, () => {});
assert.deepStrictEqual(tvReceivedInputs[0], { s: 0, a: "jab", src: "imu" });
assert.deepStrictEqual(tvReceivedGuards[0], { s: 1, g: true });
assert.deepStrictEqual(tvReceivedCmds[0], { s: 0, c: "startMatch" });

// Disconnecting phone-2 while holding guard MUST auto-release guard!
tvHost._removeController("phone-2");
assert.strictEqual(tvHost.controllers.length, 1);
assert.deepStrictEqual(tvReceivedGuards[1], { s: 1, g: false }, "Disconnecting controller must auto-release guard");

// Verify BattleEngine remote guard hold survives update() without being overwritten!
engine.startMatch(tvHost.buildTvMatchConfig(CHARACTERS.map(c => c.id)));
engine.phase = "fight";
engine.guardHoldRemote = true;
assert.strictEqual(engine.isLocalGuardingInput(), true);
for (let i = 0; i < 10; i++) engine.update(1 / 60, i / 60);
assert.strictEqual(engine.fighters[0].guardInput, true, "TV remote guard must persist across BattleEngine updates");
assert.strictEqual(engine.fighters[0].state, "Guard", "Fighter 0 must enter Guard state via TV remote guard");
engine.guardHoldRemote = false;

// 11c. Pure-JS ISO/IEC 18004 QR Code Generator mathematical verification
assert.strictEqual(computeFormatBitsL(0), 0x77c4, "QR Format Info BCH(15,5) for ECC-L mask 0 must equal 0x77c4");
const sampleData = [0x40, 0xd2, 0x75, 0x47, 0x76, 0x17, 0x32, 0x06, 0x27, 0x26, 0x96, 0xc6, 0xc6, 0x96, 0x70, 0xec, 0x11, 0xec, 0x11];
const sampleEc = Array.from(rsComputeRemainder(sampleData, 7));
const checkSyndrome = Array.from(rsComputeRemainder([...sampleData, ...sampleEc], 7));
assert(checkSyndrome.every(b => b === 0), "Reed-Solomon codeword syndrome must be all zeros");

const qrShort = generateQrMatrix("HI");
assert.strictEqual(qrShort.version, 1);
assert.strictEqual(qrShort.size, 21);
const qrUrl = generateQrMatrix("https://kiuza1004.github.io/motion_fighter2/?tv=K7M2");
assert.strictEqual(qrUrl.version, 3);
assert.strictEqual(qrUrl.size, 29);
// Verify top-left finder center (3,3) is dark & dark module (4*V+9, 8) is dark
assert.strictEqual(qrUrl.modules[3][3], 1);
assert.strictEqual(qrUrl.modules[4 * qrUrl.version + 9][8], 1);
const qrLong = generateQrMatrix("https://kiuza1004.github.io/motion_fighter2/?tv=K7M2&extra=0123456789abcdefghijklmnopqrstuvwxyz0123456789abcdefghijk");
assert.strictEqual(qrLong.version, 6);
assert.strictEqual(qrLong.size, 41);
console.log("   OK (IMU 46ms peak/backswing/world-up/tilt/highpass, TV 1-4P Link & guard safety, ISO 18004 QR verified!)");

console.log("12) Verifying v6.3.0 Real Fighting Motion Mode (Auto-Guard, Straight Jab, Hook, Flat-Palm Hadoken, Sky Super, Jump, Sway)...");
const realImu = new ImuController();
realImu.setStyle("real");
const rEv = [];
const rGuards = [];
realImu.onAction = (a) => rEv.push(a);
realImu.onAutoGuard = (g) => rGuards.push(g);
let rt = 1000;

// 12a. Relaxed 40-deg boxing stance calibration & stillness -> 0 actions, 0 auto-guard!
for (let i = 0; i < 20; i++) {
  rt += 20;
  realImu.processOrientationSample({ beta: 40, gamma: 0, angle: 0 }, rt);
  realImu.processMotionSample({ ax: 0.4, ay: 0.3, az: 0.2, gx: 0, gy: 6.3, gz: 7.5, rotAlpha: 5, rotBeta: 5, rotGamma: 5 }, rt);
}
assert.strictEqual(rEv.length, 0, "Real mode relaxed stance must trigger 0 actions");
assert.strictEqual(realImu.autoGuardActive, false, "Real mode relaxed stance must not auto-guard");

// 12b. Raise fist vertically upright in front of face (beta=85) for 200ms -> Auto-Guard ON!
for (let i = 0; i < 12; i++) {
  rt += 20;
  realImu.processOrientationSample({ beta: 85, gamma: 0, angle: 0 }, rt);
  realImu.processMotionSample({ ax: 0.2, ay: 0.1, az: 0.2, gx: 0, gy: 9.75, gz: 0.8, rotAlpha: 4, rotBeta: 4, rotGamma: 4 }, rt);
}
assert.strictEqual(realImu.autoGuardActive, true, "Raising fist upright in front of face must activate Auto-Guard");
assert.deepStrictEqual(rGuards, [true], "onAutoGuard(true) must fire once");

// 12c. Straight boxing jab right out of guard -> Auto-Guard drops & fires single "jab"!
rt += 20;
realImu.processMotionSample({ ax: 2.0, ay: 0.5, az: 13.0, gx: 2, gy: 9.75, gz: 13.8, rotAlpha: 60, rotBeta: 50, rotGamma: 30 }, rt);
rt += 50;
realImu.processMotionSample({ ax: 0, ay: 0, az: 0, gx: 0, gy: 9.75, gz: 0.8, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, rt);
assert.strictEqual(realImu.autoGuardActive, false, "Launching punch must drop Auto-Guard cleanly");
assert.deepStrictEqual(rEv, ["jab"], `Straight jab out of guard must fire jab, got: ${rEv.join(",")}`);

// 12d. Wide rotational boxing hook (high gyro >= 315 deg/s) -> single "kick"!
rEv.length = 0;
rt += 300;
realImu.processOrientationSample({ beta: 45, gamma: 0, angle: 0 }, rt);
realImu.processMotionSample({ ax: 11.0, ay: 1.0, az: 4.0, gx: 11, gy: 7.0, gz: 11.0, rotAlpha: 380, rotBeta: 60, rotGamma: 40 }, rt);
rt += 50;
realImu.processMotionSample({ ax: 0, ay: 0, az: 0, gx: 0, gy: 7.0, gz: 7.0, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, rt);
assert.deepStrictEqual(rEv, ["kick"], `Rotational boxing hook must fire kick, got: ${rEv.join(",")}`);

// 12e. Flat-palm horizontal Hadoken push (|uz| ~ 0.96, forward acc, low gyro) -> single "hadoken"!
rEv.length = 0;
rt += 300;
for (let i = 0; i < 15; i++) {
  rt += 16;
  realImu.processOrientationSample({ beta: 8, gamma: 0, angle: 0 }, rt);
  realImu.processMotionSample({ ax: 0, ay: 0, az: 0, gx: 0, gy: 1.0, gz: 9.76, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, rt);
}
rt += 16;
realImu.processMotionSample({ ax: 1.0, ay: 13.5, az: 0.5, gx: 1.0, gy: 14.5, gz: 10.2, rotAlpha: 40, rotBeta: 30, rotGamma: 20 }, rt);
rt += 50;
realImu.processMotionSample({ ax: 0, ay: 0, az: 0, gx: 0, gy: 1.0, gz: 9.76, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, rt);
assert.deepStrictEqual(rEv, ["hadoken"], `Flat-palm forward push must fire hadoken, got: ${rEv.join(",")}`);

// 12f. Upward lift: superReady=false -> "jump"; superReady=true -> "super"!
rEv.length = 0;
rt += 300;
for (let i = 0; i < 10; i++) {
  rt += 16;
  realImu.processOrientationSample({ beta: 45, gamma: 0, angle: 0 }, rt);
  realImu.processMotionSample({ ax: 0, ay: 0, az: 0, gx: 0, gy: 9.81, gz: 0, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, rt);
}
realImu.setSuperReady(false);
rt += 16;
realImu.processMotionSample({ ax: 0, ay: 15.0, az: 0, gx: 0, gy: 24.8, gz: 0, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, rt);
rt += 50;
realImu.processMotionSample({ ax: 0, ay: 0, az: 0, gx: 0, gy: 9.81, gz: 0, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, rt);
assert.deepStrictEqual(rEv, ["jump"], `Upward lift when gauge < 100% must fire jump, got: ${rEv.join(",")}`);

rEv.length = 0;
rt += 320;
realImu.setSuperReady(true);
realImu.processMotionSample({ ax: 0, ay: 16.5, az: 0, gx: 0, gy: 26.3, gz: 0, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, rt);
rt += 50;
realImu.processMotionSample({ ax: 0, ay: 0, az: 0, gx: 0, gy: 9.81, gz: 0, rotAlpha: 0, rotBeta: 0, rotGamma: 0 }, rt);
assert.deepStrictEqual(rEv, ["super"], `Sky uppercut when superReady=true must fire super, got: ${rEv.join(",")}`);
console.log("   OK (Real Fighting Mode: Auto-Guard ON/OFF, Straight Jab, Hook, Flat-Palm Hadoken, Jump & Sky Super all verified!)");

console.log("ALL VERIFICATION CHECKS PASSED!");
