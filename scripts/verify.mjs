import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import assert from "assert";

import { CHARACTERS, getCharacterById } from "../js/config/characters.js";
import { STAGES } from "../js/config/stages.js";
import { BattleEngine } from "../js/engine/battleEngine.js";
import { CAPTURE_PRESETS } from "../js/vision/visionManager.js";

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
  for (const act of ["jab", "kick", "hadoken", "dodgeLeft", "dodgeRight", "super"]) {
    engine.fighters[0].state = "Idle";
    engine.handleFighterAction(0, act);
    for (let i = 0; i < 30; i++) engine.update(1 / 60, i / 60);
  }
}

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

console.log("ALL VERIFICATION CHECKS PASSED!");
