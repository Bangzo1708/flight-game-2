// shots.js — photo mode for the screenshots.
// One job: given ?shot=cover|rings|landing|mission in the page URL, put the
// game into a fixed, mid-flight state and freeze the physics, so a headless
// screenshot always catches the same real render. This is ordinary game code
// (a deterministic scene setter), and it changes nothing about normal play.

import { startMission } from './missions.js';

const SHOT_CLOCK = 1.0;

function placePlane(state, dist, alt, speed, throttle, heading, fuel, score, flightTime) {
  const plane = state.plane;
  plane.dist = dist;
  plane.alt = alt;
  plane.speed = speed;
  plane.throttle = throttle;
  plane.heading = heading;
  plane.fuel = fuel;
  plane.pitch = 0;
  plane.bank = 0;
  plane.damage = 0;
  plane.vspeed = 0;
  state.score = score;
  state.flightTime = flightTime;
  state.clock = SHOT_CLOCK;
  state.frozen = true;
  state.mode = 'flying';
}

export function applyShot(state, name) {
  if (name === 'cover') {
    // The cover: bright noon, first mission, first ring dead ahead, the
    // runway island far in the distance, full HUD lit.
    state.timeOfDay = 'noon';
    startMission(state, 0);
    placePlane(state, 620, 300, 118, 0.62, 90, 78, 1250, 42);
    state.banner = { text: 'Misi 1 — Rute Kelapa', sub: 'Lewati 3 ring emas menuju Pulau Kelapa, lalu ambil paket posnya.', until: SHOT_CLOCK + 4.5 };
  } else if (name === 'rings') {
    // Mid-ring: the plane sits exactly inside the first golden ring.
    state.timeOfDay = 'noon';
    startMission(state, 0);
    placePlane(state, 900, 300, 124, 0.68, 90, 71, 1480, 58);
    state.toasts.push({ text: 'RING BERSIH! +150', until: SHOT_CLOCK + 2.6 });
    state.banner = { text: '', sub: '', until: 0 };
  } else if (name === 'landing') {
    // Final approach at sunset: low, slow, lined up on runway 09.
    state.timeOfDay = 'sunset';
    startMission(state, 2);
    state.mission.ringsDone = 2;
    placePlane(state, 8620, 55, 82, 0.3, 88, 34, 2890, 187);
    state.plane.bank = 0.08;
    state.plane.pitch = -0.12;
    state.plane.vspeed = -1.8;
    state.toasts.push({ text: 'Turun perlahan — segaris runway 09', until: SHOT_CLOCK + 2.6 });
    state.banner = { text: '', sub: '', until: 0 };
  } else if (name === 'mission') {
    // Dusk courier run: parcel aboard, two rings ahead, pink clouds.
    state.timeOfDay = 'dusk';
    startMission(state, 1);
    placePlane(state, 3200, 380, 132, 0.7, 92, 61, 2310, 98);
    state.mission.parcel = 'carried';
    state.toasts.push({ text: 'PAKET DIBAWA — antar ke Pulau Karang', until: SHOT_CLOCK + 2.6 });
    state.banner = { text: '', sub: '', until: 0 };
  } else {
    return false;
  }
  return true;
}

export function shotFromUrl() {
  try {
    return new URLSearchParams(window.location.search).get('shot');
  } catch {
    return null;
  }
}
