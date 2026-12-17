import assert from "node:assert/strict";
import { createGameState, stepSimulation } from "../src/engine.js";
import { LEVELS } from "../src/levels.js";

const emptyInput = {
  left: false,
  right: false,
  jump: false,
  slowMo: false,
  rewind: false,
  freezePressed: false,
  echoToggle: false,
};

// 1. Verify 12 levels
assert.equal(LEVELS.length, 12, "Kamida 12 ta level bo'lishi kerak");

// 2. Test Rewind restores exact previous position
{
  const s = createGameState(LEVELS[0]);
  const startX = s.player.x;
  for (let i = 0; i < 30; i++) {
    stepSimulation(s, { ...emptyInput, right: true }, 1 / 60);
  }
  assert.ok(s.player.x > startX + 50, "Player should move right");
  for (let i = 0; i < 30; i++) {
    stepSimulation(s, { ...emptyInput, rewind: true }, 1 / 60);
  }
  assert.ok(Math.abs(s.player.x - startX) < 1e-6, "Rewind must restore start position");
}

// 3. Test Time Freeze halts worldTime while player still moves
{
  const s = createGameState(LEVELS[4]);
  stepSimulation(s, { ...emptyInput, freezePressed: true }, 1 / 60);
  const frozenWorldTime = s.worldTime;
  const pxBefore = s.player.x;
  for (let i = 0; i < 20; i++) {
    stepSimulation(s, { ...emptyInput, right: true }, 1 / 60);
  }
  assert.equal(s.worldTime, frozenWorldTime, "worldTime must stay frozen during Time Freeze");
  assert.ok(s.player.x > pxBefore, "Player must still move during Time Freeze");
}

// 4. Test Echo/Ghost recording & playback activates pressure plate
{
  const s = createGameState(LEVELS[5]);
  // Move onto plate p1 (x: 160, y: 400) -> place player at plate and record 3 frames
  s.player.x = 170;
  s.player.y = 362;
  stepSimulation(s, { ...emptyInput, echoToggle: true }, 1 / 60); // start recording
  stepSimulation(s, emptyInput, 1 / 60);
  stepSimulation(s, { ...emptyInput, echoToggle: true }, 1 / 60); // stop recording
  // Move player away from plate
  s.player.x = 50;
  s.player.y = 460;
  stepSimulation(s, emptyInput, 1 / 60);
  assert.ok(s.echoGhost !== null, "Echo ghost should be active");
  assert.ok(s.doorTimers["d1"] > 0, "Echo ghost standing on plate must keep door d1 open");
}

console.log("ChronoShift engine tests: ALL PASSED (4/4)");
