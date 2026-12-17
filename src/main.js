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

function draw() {
  // Background
  ctx.fillStyle = state.freezeRemaining > 0 ? "#0c1e38" : state.slowMoActive ? "#12102c" : "#0b1120";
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

  // Static platforms
  ctx.fillStyle = "#334155";
  for (const p of state.level.platforms) {
    ctx.fillRect(p.x, p.y, p.w, p.h);
  }

  // Moving platforms
  ctx.fillStyle = "#0ea5e9";
  for (const mp of getMovingPlatforms(state)) {
    ctx.fillRect(mp.x, mp.y, mp.w, mp.h);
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
      ctx.fillStyle = "#f97316";
      ctx.fillRect(d.x, d.y, d.w, d.h);
    } else {
      ctx.strokeStyle = "rgba(34, 197, 94, 0.5)";
      ctx.strokeRect(d.x, d.y, d.w, d.h);
      ctx.fillStyle = "#22c55e";
      ctx.font = "11px sans-serif";
      ctx.fillText(`${openTime.toFixed(1)}s`, d.x - 2, d.y - 6);
    }
  }

  // Lasers
  for (const l of state.level.lasers) {
    const active = isLaserActive(l, state.worldTime);
    if (active) {
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(l.x, l.y, l.w, l.h);
    } else {
      ctx.strokeStyle = "rgba(239, 68, 68, 0.35)";
      ctx.strokeRect(l.x, l.y, l.w, l.h);
    }
  }

  // Goal Portal
  const g = state.level.goal;
  ctx.fillStyle = "rgba(34, 197, 94, 0.25)";
  ctx.fillRect(g.x, g.y, g.w, g.h);
  ctx.strokeStyle = "#22c55e";
  ctx.lineWidth = 2;
  ctx.strokeRect(g.x, g.y, g.w, g.h);

  // Echo Ghost
  if (state.echoGhost) {
    ctx.fillStyle = "rgba(168, 85, 247, 0.55)";
    ctx.fillRect(state.echoGhost.x, state.echoGhost.y, state.echoGhost.w, state.echoGhost.h);
    ctx.strokeStyle = "#c084fc";
    ctx.strokeRect(state.echoGhost.x, state.echoGhost.y, state.echoGhost.w, state.echoGhost.h);
  }

  // Player
  const pl = state.player;
  ctx.fillStyle = pl.dead ? "#ef4444" : state.rewinding ? "#f59e0b" : "#38bdf8";
  ctx.fillRect(pl.x, pl.y, pl.w, pl.h);

  // In-Canvas HUD: Time Energy, Rewind Buffer, Hint & Death prompt
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.fillRect(14, 12, 240, 44);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "12px sans-serif";
  ctx.fillText(`Time Energy: ${Math.round(state.timeEnergy)}%`, 22, 29);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(22, 36, 220, 10);
  ctx.fillStyle = state.freezeRemaining > 0 ? "#60a5fa" : state.rewinding ? "#f59e0b" : "#38bdf8";
  ctx.fillRect(22, 36, 2.2 * state.timeEnergy, 10);

  // Hint banner
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "13px sans-serif";
  ctx.fillText(state.level.hint, 272, 34);

  if (state.echoRecording) {
    ctx.fillStyle = "#c084fc";
    ctx.fillText("● ECHO YOZILMOQDA (Q bilan to'xtating)", 272, 54);
  }
  if (state.player.dead) {
    ctx.fillStyle = "rgba(239, 68, 68, 0.9)";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("Halokat! Vaqtni orqaga qaytarish uchun [R] ni bosing!", 210, 260);
  }
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (!paused && mode === "playing") {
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
      onJump: () => sound.jump(),
      onPlate: () => sound.plate(),
      onFreeze: () => sound.freeze(),
      onEcho: () => sound.echo(),
      onHurt: () => sound.hurt(),
      onWin: () => {
        sound.win();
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
