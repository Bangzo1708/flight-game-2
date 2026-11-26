// main.js — bootstrap and game loop for Pos Langit Nusantara.
// One job: own the state, run the frame (input, flight, missions, render),
// and switch between menu, flying, landed, crashed and victory. The flight
// model lives in flight.js, the world in terrain.js, the aircraft in plane.js,
// the missions in missions.js, the instruments in hud.js and sound in audio.js.

import { attachVerbs, createAudio, startAudio, toggleMute, updateEngineSound } from './audio.js';
import { clamp, createPlaneState, stepFlight } from './flight.js';
import { consumeAction, consumeAnyStart, createInput, pollFlightInput } from './input.js';
import { drawCompass, drawFlightData, drawInstrumentBar, drawMessages, drawOverlay, drawScoreBlock } from './hud.js';
import { buildMissions, checkCrash, checkLanding, checkRings, drawRings, showBanner, startMission } from './missions.js';
import { drawPlane } from './plane.js';
import { applyShot, shotFromUrl } from './shots.js';
import { altToScreenY, buildWorld, drawTerrain, VIEW_HEIGHT, VIEW_WIDTH } from './terrain.js';

export const PLANE_SCREEN_X = 430;

function createState() {
  return {
    mode: 'menu',
    clock: 0,
    flightTime: 0,
    score: 0,
    lives: 3,
    timeOfDay: 'noon',
    wind: { speed: 6, dir: 80, gust: 0 },
    plane: createPlaneState(),
    world: buildWorld(20261126),
    missionDefs: buildMissions(),
    mission: null,
    rings: [],
    runwayTarget: null,
    banner: { text: '', sub: '', until: 0 },
    toasts: [],
    crashReason: '',
    stats: { rings: 0, ringsClean: 0, ringsRough: 0, landings: 0, crashes: 0 },
    shake: 0,
    frozen: false,
    alarmAt: 0,
  };
}

function resetFlight(state, missionIndex) {
  const plane = state.plane;
  plane.dist = 0;
  plane.alt = 280;
  plane.speed = 92;
  plane.throttle = 0.55;
  plane.pitch = 0;
  plane.bank = 0;
  plane.heading = 90;
  plane.fuel = 100;
  plane.damage = 0;
  plane.vspeed = 0;
  state.flightTime = 0;
  state.toasts = [];
  state.timeOfDay = 'noon';
  startMission(state, missionIndex);
}

function updateWind(state) {
  const lap = Math.floor((state.mission ? state.mission.index : 0) / 3);
  state.wind.speed = 6 + lap * 2 + Math.sin(state.clock * 0.23) * 2;
  state.wind.gust = Math.sin(state.clock * 0.7) * 0.5 + Math.sin(state.clock * 1.9) * 0.35;
  state.wind.dir = 80 + Math.sin(state.clock * 0.11) * 14;
}

function updateFlying(state, input, audio, dt) {
  const plane = state.plane;
  updateWind(state);
  const wish = pollFlightInput(input, PLANE_SCREEN_X, altToScreenY(plane.alt));
  stepFlight(plane, wish, state.wind, dt, state.frozen);
  if (state.frozen) return;
  state.flightTime += dt;
  checkRings(state, audio);
  checkLanding(state, audio);
  checkCrash(state, audio);
  if (plane.fuel < 15 && plane.fuel > 0 && state.clock > state.alarmAt) {
    state.alarmAt = state.clock + 2.2;
    if (audio.alarm) audio.alarm();
  }
  if (state.mode === 'flying') updateEngineSound(audio, plane);
}

function handleModeKeys(state, input, audio) {
  if (consumeAction(input, 'KeyM')) {
    const muted = toggleMute(audio);
    state.toasts.push({ text: muted ? 'Suara dimatikan (M)' : 'Suara dinyalakan (M)', until: state.clock + 2 });
  }
  if (state.mode === 'menu') {
    if (consumeAnyStart(input)) {
      startAudio(audio);
      resetFlight(state, 0);
      state.mode = 'flying';
      showBanner(state, 'Misi 1 — Rute Kelapa', 'Lewati 3 ring emas menuju Pulau Kelapa.');
    }
  } else if (state.mode === 'landed') {
    if (consumeAnyStart(input)) {
      if (state.mission.index >= 2) {
        state.mode = 'victory';
      } else {
        resetFlight(state, state.mission.index + 1);
        state.mode = 'flying';
      }
    }
  } else if (state.mode === 'crashed') {
    if (state.lives > 0 && consumeAnyStart(input)) {
      resetFlight(state, state.mission.index);
      state.mode = 'flying';
      showBanner(state, 'Terbang lagi', 'Jaga ketinggian — laut dan bukit tidak memaafkan.');
    } else if (state.lives <= 0 && consumeAction(input, 'KeyR')) {
      state.lives = 3;
      state.score = 0;
      state.stats = { rings: 0, ringsClean: 0, ringsRough: 0, landings: 0, crashes: 0 };
      resetFlight(state, 0);
      state.mode = 'flying';
    }
  } else if (state.mode === 'victory') {
    if (consumeAnyStart(input)) {
      state.lives = 3;
      resetFlight(state, 3);
      state.mode = 'flying';
    }
  }
}

function render(state, ctx) {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.save();
  if (state.shake > 0) {
    const s = state.shake * 7;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawTerrain(ctx, state.world, state.plane, PLANE_SCREEN_X, state.timeOfDay, state.clock);
  drawRings(ctx, state, PLANE_SCREEN_X);
  drawPlane(ctx, PLANE_SCREEN_X, altToScreenY(state.plane.alt), state.plane, state.clock);
  ctx.restore();
  if (state.mode !== 'menu') {
    drawCompass(ctx, state.plane.heading);
    drawFlightData(ctx, state.plane);
    drawScoreBlock(ctx, state);
    drawInstrumentBar(ctx, state);
    drawMessages(ctx, state);
  } else {
    drawCompass(ctx, 90);
    drawFlightData(ctx, state.plane);
    drawScoreBlock(ctx, state);
  }
  drawOverlay(ctx, state);
}

function boot() {
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  const state = createState();
  const input = createInput(canvas);
  const audio = attachVerbs(createAudio());
  startMission(state, 0);
  const status = document.getElementById('status');

  // Photo mode: ?shot=cover|rings|landing|mission stages a real mid-flight
  // frame for screenshots, with physics frozen so the framing never drifts.
  const shot = shotFromUrl();
  if (shot) applyShot(state, shot);

  let last = performance.now();
  let lastMode = state.mode;
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    state.clock += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.4);
    state.toasts = state.toasts.filter((toast) => state.clock < toast.until);
    handleModeKeys(state, input, audio);
    if (state.mode === 'flying') updateFlying(state, input, audio, dt);
    render(state, ctx);
    if (state.mode !== lastMode) {
      lastMode = state.mode;
      status.textContent = `Mode ${state.mode}, skor ${state.score}`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__posLangit = { state, ready: true };
}

boot();
