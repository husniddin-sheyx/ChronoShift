/**
 * Deterministic 2D physics, time history buffer, rewind, slow-mo, time freeze, and echo/ghost engine.
 */
export const WORLD_W = 960;
export const WORLD_H = 540;
export const PLAYER_W = 26;
export const PLAYER_H = 38;
export const GRAVITY = 1350;
export const MOVE_SPEED = 260;
export const JUMP_VEL = -540;
export const MAX_HISTORY_FRAMES = 360; // 6 seconds at 60Hz

export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function createGameState(level) {
  return {
    levelId: level.id,
    level,
    player: {
      x: level.spawn.x,
      y: level.spawn.y,
      w: PLAYER_W,
      h: PLAYER_H,
      vx: 0,
      vy: 0,
      onGround: false,
      dead: false,
    },
    worldTime: 0,
    timeEnergy: 100,
    maxEnergy: 100,
    freezeRemaining: 0,
    slowMoActive: false,
    rewinding: false,
    doorTimers: Object.fromEntries(level.doors.map((d) => [d.id, 0])),
    history: [],
    echoRecording: false,
    echoFrames: [],
    echoPlayIndex: 0,
    echoGhost: null, // { x, y, w, h }
    won: false,
    elapsed: 0,
  };
}

function captureSnapshot(state) {
  return {
    px: state.player.x,
    py: state.player.y,
    pvx: state.player.vx,
    pvy: state.player.vy,
    onGround: state.player.onGround,
    dead: state.player.dead,
    worldTime: state.worldTime,
    doorTimers: { ...state.doorTimers },
  };
}

function restoreSnapshot(state, snap) {
  state.player.x = snap.px;
  state.player.y = snap.py;
  state.player.vx = snap.pvx;
  state.player.vy = snap.pvy;
  state.player.onGround = snap.onGround;
  state.player.dead = snap.dead;
  state.worldTime = snap.worldTime;
  state.doorTimers = { ...snap.doorTimers };
}

export function getMovingPlatforms(state) {
  return state.level.movingPlatforms.map((mp) => {
    const t = 0.5 - 0.5 * Math.cos(state.worldTime * mp.speed * Math.PI);
    return {
      x: mp.x + mp.dx * t,
      y: mp.y + mp.dy * t,
      w: mp.w,
      h: mp.h,
    };
  });
}

export function isLaserActive(laser, worldTime) {
  const t = (worldTime + (laser.phase || 0)) % laser.period;
  return t < laser.onDuration;
}

export function stepSimulation(state, input, dt = 1 / 60, events = null) {
  if (state.won) return state;

  // 1. Rewind mode (R held)
  if (input.rewind && state.history.length > 0 && state.timeEnergy > 1) {
    state.rewinding = true;
    const snap = state.history.pop();
    restoreSnapshot(state, snap);
    state.timeEnergy = Math.max(0, state.timeEnergy - 22 * dt);
    if (events?.onRewind) events.onRewind();
    return state;
  }
  state.rewinding = false;

  // Record history snapshot before advancing
  state.history.push(captureSnapshot(state));
  if (state.history.length > MAX_HISTORY_FRAMES) {
    state.history.shift();
  }

  if (state.player.dead) {
    return state;
  }

  state.elapsed += dt;

  // 2. Time Freeze & Slow-Motion
  if (input.freezePressed && state.timeEnergy >= 25 && state.freezeRemaining <= 0) {
    state.freezeRemaining = 2.5;
    state.timeEnergy = Math.max(0, state.timeEnergy - 25);
    if (events?.onFreeze) events.onFreeze();
  }

  let worldScale = 1.0;
  if (state.freezeRemaining > 0) {
    state.freezeRemaining = Math.max(0, state.freezeRemaining - dt);
    worldScale = 0.0;
    state.slowMoActive = false;
  } else if (input.slowMo && state.timeEnergy > 2) {
    worldScale = 0.25;
    state.slowMoActive = true;
    state.timeEnergy = Math.max(0, state.timeEnergy - 18 * dt);
  } else {
    state.slowMoActive = false;
    state.timeEnergy = Math.min(state.maxEnergy, state.timeEnergy + 12 * dt);
  }

  const worldDt = dt * worldScale;
  state.worldTime += worldDt;

  // 3. Echo / Ghost Recording & Playback
  if (input.echoToggle) {
    if (!state.echoRecording) {
      state.echoRecording = true;
      state.echoFrames = [];
      state.echoGhost = null;
      if (events?.onEcho) events.onEcho();
    } else {
      state.echoRecording = false;
      state.echoPlayIndex = 0;
      if (events?.onEcho) events.onEcho();
    }
  }

  if (state.echoRecording) {
    state.echoFrames.push({ x: state.player.x, y: state.player.y });
    if (state.echoFrames.length > 360) {
      state.echoRecording = false;
      state.echoPlayIndex = 0;
    }
  } else if (state.echoFrames.length > 0) {
    const f = state.echoFrames[state.echoPlayIndex];
    state.echoGhost = { x: f.x, y: f.y, w: PLAYER_W, h: PLAYER_H };
    state.echoPlayIndex = (state.echoPlayIndex + 1) % state.echoFrames.length;
  }

  // 4. Player Horizontal & Vertical Movement
  const p = state.player;
  p.vx = 0;
  if (input.left) p.vx -= MOVE_SPEED;
  if (input.right) p.vx += MOVE_SPEED;

  if (input.jump && p.onGround) {
    p.vy = JUMP_VEL;
    p.onGround = false;
    if (events?.onJump) events.onJump();
  }

  p.vy = Math.min(900, p.vy + GRAVITY * dt);

  // Build solid obstacles: static platforms + moving platforms + closed doors
  const movPlats = getMovingPlatforms(state);
  const closedDoors = state.level.doors.filter((d) => (state.doorTimers[d.id] || 0) <= 0);
  const solids = [...state.level.platforms, ...movPlats, ...closedDoors];

  // Move X + resolve collisions
  p.x += p.vx * dt;
  p.x = Math.max(0, Math.min(WORLD_W - p.w, p.x));
  for (const s of solids) {
    if (rectsOverlap(p, s)) {
      if (p.vx > 0) p.x = s.x - p.w;
      else if (p.vx < 0) p.x = s.x + s.w;
    }
  }

  // Move Y + resolve collisions
  p.y += p.vy * dt;
  p.onGround = false;
  for (const s of solids) {
    if (rectsOverlap(p, s)) {
      if (p.vy > 0) {
        p.y = s.y - p.h;
        p.vy = 0;
        p.onGround = true;
      } else if (p.vy < 0) {
        p.y = s.y + s.h;
        p.vy = 0;
      }
    }
  }

  // Fall out of bounds
  if (p.y > WORLD_H + 40) {
    p.dead = true;
    if (events?.onHurt) events.onHurt();
    return state;
  }

  // 5. Pressure Plates & Doors (time-aware timers)
  for (const d of state.level.doors) {
    if (state.doorTimers[d.id] > 0) {
      state.doorTimers[d.id] = Math.max(0, state.doorTimers[d.id] - worldDt);
    }
  }
  for (const plate of state.level.plates) {
    const playerOn = rectsOverlap(p, plate);
    const echoOn = state.echoGhost ? rectsOverlap(state.echoGhost, plate) : false;
    if (playerOn || echoOn) {
      if ((state.doorTimers[plate.doorId] || 0) <= 0 && events?.onPlate) {
        events.onPlate();
      }
      state.doorTimers[plate.doorId] = plate.holdSeconds;
    }
  }

  // 6. Lasers
  for (const laser of state.level.lasers) {
    if (isLaserActive(laser, state.worldTime) && rectsOverlap(p, laser)) {
      p.dead = true;
      if (events?.onHurt) events.onHurt();
      return state;
    }
  }

  // 7. Goal Portal
  if (rectsOverlap(p, state.level.goal)) {
    state.won = true;
    if (events?.onWin) events.onWin();
  }

  return state;
}
