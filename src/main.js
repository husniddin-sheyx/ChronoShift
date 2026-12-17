import { SoundManager } from "./audio.js";
import {
  WORLD_H,
  WORLD_W,
  createGameState,
  getMovingPlatforms,
  isLaserActive,
  stepSimulation,
} from "./engine.js";
import { LEVELS } from "./levels.js";

const SAVE_KEY = "chronoshift_progress_v1";

function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { unlocked: 1, completed: [], bestTimes: {} };
}

function saveProgress(prog) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(prog));
  } catch {}
}

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const sound = new SoundManager();

const hudInfo = document.getElementById("hud-info");
const overlayMenu = document.getElementById("overlay-menu");
const overlayLevels = document.getElementById("overlay-levels");
const overlayStatus = document.getElementById("overlay-status");
const statusTitle = document.getElementById("status-title");
const statusDesc = document.getElementById("status-desc");
const btnStatusPrimary = document.getElementById("btn-status-primary");
const btnStatusSecondary = document.getElementById("btn-status-secondary");
const levelGrid = document.getElementById("level-grid");

let progress = loadProgress();
let currentLevelIdx = 0;
let state = createGameState(LEVELS[0]);
let paused = true;
let mode = "menu"; // menu | playing | paused | won

const keys = {};
let freezeQueued = false;
let echoQueued = false;
let rewindSoundCooldown = 0;
let facing = 1;
let animClock = 0;
let shakeTime = 0;
const particles = [];

function spawnParticles(x, y, color, count = 12, speed = 130) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const spd = speed * (0.4 + Math.random() * 0.8);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 30,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 260 * dt;
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }
}

window.addEventListener("keydown", (e) => {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
    e.preventDefault();
  }
  if (!keys[e.code]) {
    if (e.code === "KeyF") freezeQueued = true;
    if (e.code === "KeyQ") echoQueued = true;
    if (e.code === "Escape" || e.code === "KeyP") togglePause();
    if (e.code === "Enter" && mode === "playing") restartLevel();
  }
  keys[e.code] = true;
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

function startLevel(idx) {
  currentLevelIdx = idx;
  state = createGameState(LEVELS[idx]);
  particles.length = 0;
  paused = false;
  mode = "playing";
  overlayMenu.classList.add("hidden");
  overlayLevels.classList.add("hidden");
  overlayStatus.classList.add("hidden");
  hudInfo.textContent = `${LEVELS[idx].name} / 12`;
}

function restartLevel() {
  startLevel(currentLevelIdx);
}

function togglePause() {
  if (mode === "playing") {
    paused = true;
    mode = "paused";
    statusTitle.textContent = "O'yin Pauzada";
    statusDesc.textContent = state.level.hint;
    btnStatusPrimary.textContent = "Davom etish";
    btnStatusPrimary.onclick = () => {
      paused = false;
      mode = "playing";
      overlayStatus.classList.add("hidden");
    };
    btnStatusSecondary.onclick = restartLevel;
    overlayStatus.classList.remove("hidden");
  } else if (mode === "paused") {
    paused = false;
    mode = "playing";
    overlayStatus.classList.add("hidden");
  }
}

function renderLevelSelect() {
  levelGrid.innerHTML = "";
  LEVELS.forEach((lvl, idx) => {
    const unlocked = lvl.id <= progress.unlocked;
    const done = progress.completed.includes(lvl.id);
    const btn = document.createElement("button");
    btn.className = `level-tile ${!unlocked ? "locked" : ""} ${done ? "done" : ""}`;
    const best = progress.bestTimes[lvl.id] ? `${progress.bestTimes[lvl.id].toFixed(1)}s` : "—";
    btn.innerHTML = `<strong>${lvl.name}</strong><div style="font-size:0.75rem;color:#94a3b8;margin-top:4px;">${done ? "Yechilgan" : unlocked ? "Ochiq" : "Qulflangan"} | Best: ${best}</div>`;
    if (unlocked) btn.onclick = () => startLevel(idx);
    levelGrid.appendChild(btn);
  });
}

document.getElementById("btn-play").onclick = () => startLevel(Math.min(progress.unlocked - 1, LEVELS.length - 1));
document.getElementById("btn-open-levels").onclick = () => {
  renderLevelSelect();
  overlayMenu.classList.add("hidden");
  overlayLevels.classList.remove("hidden");
};
document.getElementById("btn-close-levels").onclick = () => {
  overlayLevels.classList.add("hidden");
  if (mode === "menu") overlayMenu.classList.remove("hidden");
};
document.getElementById("btn-menu").onclick = () => {
  paused = true;
  mode = "menu";
  overlayStatus.classList.add("hidden");
  overlayLevels.classList.add("hidden");
  overlayMenu.classList.remove("hidden");
};
document.getElementById("btn-levels").onclick = () => {
  paused = true;
  renderLevelSelect();
  overlayStatus.classList.add("hidden");
  overlayMenu.classList.add("hidden");
  overlayLevels.classList.remove("hidden");
};
document.getElementById("btn-restart").onclick = restartLevel;
document.getElementById("btn-mute").onclick = (e) => {
  sound.muted = !sound.muted;
  e.target.textContent = `Audio: ${sound.muted ? "OFF" : "ON"}`;
};

function handleWin() {
  paused = true;
  mode = "won";
  const lvlId = state.level.id;
  if (!progress.completed.includes(lvlId)) progress.completed.push(lvlId);
  progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, lvlId + 1));
  const prevBest = progress.bestTimes[lvlId];
  if (!prevBest || state.elapsed < prevBest) progress.bestTimes[lvlId] = state.elapsed;
  saveProgress(progress);

  statusTitle.textContent = `${state.level.name} — Yakunlandi!`;
  statusDesc.textContent = `Vaqt: ${state.elapsed.toFixed(2)} soniya`;
  if (currentLevelIdx < LEVELS.length - 1) {
    btnStatusPrimary.textContent = "Keyingi Level";
    btnStatusPrimary.onclick = () => startLevel(currentLevelIdx + 1);
  } else {
    btnStatusPrimary.textContent = "Barcha 12 Level Yechildi! (Menu)";
    btnStatusPrimary.onclick = () => document.getElementById("btn-menu").click();
  }
  btnStatusSecondary.onclick = restartLevel;
  overlayStatus.classList.remove("hidden");
}

function drawCharacter(x, y, w, h, fill, stroke, dir, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.stroke();

  // Glowing visor
  ctx.fillStyle = "#f8fafc";
  const eyeX = dir >= 0 ? x + w - 10 : x + 4;
  ctx.fillRect(eyeX, y + 8, 6, 4);
  ctx.restore();
}

function draw() {
  ctx.save();
  if (shakeTime > 0) {
    ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
  }

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  if (state.freezeRemaining > 0) {
    grad.addColorStop(0, "#081c36");
    grad.addColorStop(1, "#0d2b4e");
  } else if (state.slowMoActive) {
    grad.addColorStop(0, "#120c2b");
    grad.addColorStop(1, "#1e1242");
  } else {
    grad.addColorStop(0, "#070c18");
    grad.addColorStop(1, "#0f172a");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Subtle grid
  ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
  ctx.lineWidth = 1;
  for (let x = 0; x < WORLD_W; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD_H); ctx.stroke();
  }
  for (let y = 0; y < WORLD_H; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y); ctx.stroke();
  }

  // Static platforms with top trim
  for (const p of state.level.platforms) {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = "#475569";
    ctx.fillRect(p.x, p.y, p.w, 4);
  }

  // Moving platforms
  for (const mp of getMovingPlatforms(state)) {
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(mp.x, mp.y, mp.w, mp.h);
    ctx.fillStyle = "#7dd3fc";
    ctx.fillRect(mp.x, mp.y, mp.w, 3);
  }

  // Pressure plates
  for (const pl of state.level.plates) {
    const active = (state.doorTimers[pl.doorId] || 0) > 0;
    ctx.fillStyle = active ? "#22c55e" : "#eab308";
    ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
  }

  // Doors
  for (const d of state.level.doors) {
    const openTime = state.doorTimers[d.id] || 0;
    if (openTime <= 0) {
      ctx.fillStyle = "#ea580c";
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.strokeStyle = "#fdba74";
      ctx.strokeRect(d.x, d.y, d.w, d.h);
    } else {
      ctx.strokeStyle = "rgba(34, 197, 94, 0.5)";
      ctx.strokeRect(d.x, d.y, d.w, d.h);
      ctx.fillStyle = "#4ade80";
      ctx.font = "11px sans-serif";
      ctx.fillText(`${openTime.toFixed(1)}s`, d.x - 2, d.y - 6);
    }
  }

  // Lasers with glow
  for (const l of state.level.lasers) {
    const active = isLaserActive(l, state.worldTime);
    if (active) {
      ctx.save();
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(l.x, l.y, l.w, l.h);
      ctx.fillStyle = "#fecaca";
      ctx.fillRect(l.x + l.w * 0.3, l.y, l.w * 0.4, l.h);
      ctx.restore();
    } else {
      ctx.strokeStyle = "rgba(239, 68, 68, 0.3)";
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(l.x, l.y, l.w, l.h);
      ctx.setLineDash([]);
    }
  }

  // Animated Goal Portal
  const g = state.level.goal;
  const pulse = 0.65 + 0.35 * Math.sin(animClock * 4);
  ctx.save();
  ctx.shadowColor = "#22c55e";
  ctx.shadowBlur = 18 * pulse;
  ctx.fillStyle = `rgba(34, 197, 94, ${0.22 + 0.14 * pulse})`;
  ctx.fillRect(g.x, g.y, g.w, g.h);
  ctx.strokeStyle = "#4ade80";
  ctx.lineWidth = 2;
  ctx.strokeRect(g.x, g.y, g.w, g.h);
  ctx.restore();

  // Rewind afterimage trail
  if (state.rewinding && state.history.length > 0) {
    const step = Math.max(1, Math.floor(state.history.length / 6));
    for (let i = state.history.length - 1, k = 0; i >= 0 && k < 5; i -= step, k++) {
      const snap = state.history[i];
      drawCharacter(snap.px, snap.py, state.player.w, state.player.h, "#f59e0b", "#fde68a", facing, 0.18 * (1 - k * 0.16));
    }
  }

  // Echo Ghost
  if (state.echoGhost) {
    drawCharacter(
      state.echoGhost.x,
      state.echoGhost.y,
      state.echoGhost.w,
      state.echoGhost.h,
      "rgba(168, 85, 247, 0.55)",
      "#d8b4fe",
      facing,
      0.85
    );
  }

  // Player
  const pl = state.player;
  const pFill = pl.dead ? "#ef4444" : state.rewinding ? "#f59e0b" : "#0284c7";
  const pStroke = pl.dead ? "#fca5a5" : state.rewinding ? "#fde68a" : "#7dd3fc";
  drawCharacter(pl.x, pl.y, pl.w, pl.h, pFill, pStroke, facing, 1);

  // Particles
  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    ctx.restore();
  }

  // In-Canvas HUD: Time Energy & Rewind Buffer Timeline
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  ctx.fillRect(14, 12, 246, 56);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "12px sans-serif";
  ctx.fillText(`Time Energy: ${Math.round(state.timeEnergy)}%`, 22, 29);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(22, 35, 224, 9);
  ctx.fillStyle = state.freezeRemaining > 0 ? "#60a5fa" : state.rewinding ? "#f59e0b" : "#38bdf8";
  ctx.fillRect(22, 35, 2.24 * state.timeEnergy, 9);

  // Rewind buffer bar
  const bufPct = Math.min(1, state.history.length / 360);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(22, 50, 224, 5);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(22, 50, 224 * bufPct, 5);

  // Hint banner
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "13px sans-serif";
  ctx.fillText(state.level.hint, 276, 34);

  if (state.echoRecording) {
    ctx.fillStyle = "#d8b4fe";
    ctx.fillText("● ECHO YOZILMOQDA (Q bilan to'xtating)", 276, 54);
  }
  if (state.player.dead) {
    ctx.fillStyle = "rgba(239, 68, 68, 0.95)";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("Halokat! Vaqtni orqaga qaytarish uchun [R] ni bosing!", 200, 260);
  }

  ctx.restore();
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  animClock += dt;
  if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
  updateParticles(dt);

  if (!paused && mode === "playing") {
    if (keys["KeyA"] || keys["ArrowLeft"]) facing = -1;
    if (keys["KeyD"] || keys["ArrowRight"]) facing = 1;

    const input = {
      left: Boolean(keys["KeyA"] || keys["ArrowLeft"]),
      right: Boolean(keys["KeyD"] || keys["ArrowRight"]),
      jump: Boolean(keys["Space"] || keys["KeyW"] || keys["ArrowUp"]),
      slowMo: Boolean(keys["ShiftLeft"] || keys["ShiftRight"]),
      rewind: Boolean(keys["KeyR"]),
      freezePressed: freezeQueued,
      echoToggle: echoQueued,
    };
    freezeQueued = false;
    echoQueued = false;
    if (rewindSoundCooldown > 0) rewindSoundCooldown -= dt;

    stepSimulation(state, input, 1 / 60, {
      onJump: () => {
        sound.jump();
        spawnParticles(state.player.x + state.player.w / 2, state.player.y + state.player.h, "#38bdf8", 8, 90);
      },
      onPlate: () => {
        sound.plate();
        spawnParticles(state.player.x + state.player.w / 2, state.player.y + state.player.h, "#eab308", 10, 110);
      },
      onFreeze: () => {
        sound.freeze();
        spawnParticles(state.player.x + state.player.w / 2, state.player.y + state.player.h / 2, "#60a5fa", 18, 170);
      },
      onEcho: () => {
        sound.echo();
        spawnParticles(state.player.x + state.player.w / 2, state.player.y + state.player.h / 2, "#c084fc", 14, 130);
      },
      onHurt: () => {
        sound.hurt();
        shakeTime = 0.25;
        spawnParticles(state.player.x + state.player.w / 2, state.player.y + state.player.h / 2, "#ef4444", 20, 180);
      },
      onWin: () => {
        sound.win();
        spawnParticles(state.level.goal.x + 19, state.level.goal.y + 26, "#4ade80", 24, 190);
        handleWin();
      },
      onRewind: () => {
        if (rewindSoundCooldown <= 0) {
          sound.rewind();
          rewindSoundCooldown = 0.08;
        }
      },
    });
  }

  draw();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
