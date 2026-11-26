// missions.js — rings, parcels, landings and the mission flow.
// One job: decide what the pilot has to do next, whether a ring counts, and
// what a landing, a delivery or a crash is worth. Three sorties, then the
// route repeats harder with stronger wind and narrower rings.

import { clamp, headingError, landingQuality } from './flight.js';
import { altToScreenY, distToScreenX, groundHeightAt, runwayIsland } from './terrain.js';

export const RING_HEADING = 90; // every ring is flown due east, like the chain

export function buildMissions() {
  return [
    {
      name: 'Misi 1 — Rute Kelapa',
      briefing: 'Lewati 3 ring emas menuju Pulau Kelapa.',
      rings: [
        { dist: 900, alt: 300, radius: 58 },
        { dist: 1500, alt: 420, radius: 58 },
        { dist: 2200, alt: 260, radius: 52 },
      ],
      parcelAt: 2600,
      landAt: null,
    },
    {
      name: 'Misi 2 — Antar ke Karang',
      briefing: 'Bawa paket lewat 2 ring ke Pulau Karang.',
      rings: [
        { dist: 3400, alt: 340, radius: 52 },
        { dist: 4300, alt: 480, radius: 50 },
        { dist: 5100, alt: 300, radius: 48 },
      ],
      parcelAt: null,
      landAt: null,
      deliverAt: 5600,
    },
    {
      name: 'Misi 3 — Pulang ke Merpati',
      briefing: 'Lewati 2 ring, lalu mendarat di runway Merpati.',
      rings: [
        { dist: 6600, alt: 380, radius: 52 },
        { dist: 7800, alt: 240, radius: 48 },
      ],
      parcelAt: null,
      landAt: 9000,
    },
  ];
}

export function startMission(state, index) {
  const defs = state.missionDefs;
  const def = defs[index % defs.length];
  const lap = Math.floor(index / defs.length);
  state.mission = {
    index,
    name: def.name,
    briefing: def.briefing,
    ringsDone: 0,
    parcel: index === 1 ? 'carried' : 'none',
    deliverAt: def.deliverAt ?? null,
    landAt: def.landAt ?? null,
    parcelAt: def.parcelAt ?? null,
  };
  state.rings = def.rings.map((ring) => ({
    dist: ring.dist + lap * 0,
    alt: ring.alt,
    heading: RING_HEADING,
    radius: Math.max(38, ring.radius - lap * 5),
    passed: false,
    kind: 'gold',
  }));
  state.runwayTarget = def.landAt ? runwayIsland(state.world) : null;
  showBanner(state, def.name, def.briefing);
}

export function showBanner(state, text, sub) {
  state.banner = { text, sub: sub || '', until: state.clock + 4.5 };
}

export function showToast(state, text) {
  state.toasts.push({ text, until: state.clock + 2.6 });
  if (state.toasts.length > 3) state.toasts.shift();
}

// Flying through a ring: close in distance and altitude, and lined up enough
// that the turn mattered. A clean pass pays more than a rough one.
export function checkRings(state, audio) {
  const plane = state.plane;
  for (const ring of state.rings) {
    if (ring.passed) continue;
    const along = Math.abs(plane.dist - ring.dist);
    const vertical = Math.abs(plane.alt - ring.alt);
    if (along < 14 && vertical < ring.radius * 0.95) {
      ring.passed = true;
      state.mission.ringsDone += 1;
      state.stats.rings += 1;
      const error = headingError(plane, ring.heading);
      const clean = error <= 30;
      const points = clean ? 150 : 80;
      state.score += points;
      if (clean) state.stats.ringsClean += 1;
      else state.stats.ringsRough += 1;
      showToast(state, clean ? `RING BERSIH! +${points}` : `RING TERLEWATI +${points} (haluan ${Math.round(error)}° meleset)`);
      if (audio) audio.ring(clean);
      if (state.mission.ringsDone >= state.rings.length) ringsComplete(state, audio);
      return;
    }
    // A ring flown past without entering it is missed, not failed: the next
    // one still waits, but the score notes the miss.
    if (!ring.passed && plane.dist - ring.dist > 90) {
      ring.passed = true;
      ring.missed = true;
      state.mission.ringsDone += 1;
      showToast(state, 'RING TERLEWAT — lanjut ke ring berikut');
      if (state.mission.ringsDone >= state.rings.length) ringsComplete(state, audio);
    }
  }
}

function ringsComplete(state, audio) {
  const m = state.mission;
  if (m.parcelAt != null && m.parcel === 'none') {
    m.parcel = 'carried';
    state.score += 100;
    showToast(state, 'PAKET POS DIAMBIL +100 — antar ke pulau berikut');
    if (audio) audio.pickup();
  }
  if (m.deliverAt != null && m.parcel === 'carried') {
    m.parcel = 'delivered';
    state.score += 200;
    showToast(state, 'PAKET TERKIRIM! +200');
    if (audio) audio.deliver();
  }
  if (m.landAt != null) {
    showToast(state, 'Semua ring dilewati — cari runway Pulau Merpati dan mendarat!');
    state.timeOfDay = 'sunset';
  } else if (m.index < 2) {
    advanceMission(state);
  }
}

export function advanceMission(state) {
  startMission(state, state.mission.index + 1);
}

// The runway: only a gentle, slow, level arrival on the strip counts.
export function checkLanding(state, audio) {
  const plane = state.plane;
  const runway = state.runwayTarget;
  if (!runway || state.mission.landAt == null) return;
  if (state.mission.ringsDone < state.rings.length) return;
  const onStrip = Math.abs(plane.dist - runway.dist) < runway.width * 0.42;
  if (!onStrip) return;
  if (plane.alt > 26) return;
  const quality = landingQuality(plane, RING_HEADING);
  if (!quality.ok) {
    // Too fast, too steep or crooked onto the strip: a hard bounce, not a landing.
    if (plane.alt <= 20 && plane.vspeed < -4.5) {
      plane.damage = clamp(plane.damage + 18, 0, 100);
      plane.alt = 30;
      plane.vspeed = 2;
      showToast(state, `Pendaratan keras! (${quality.reason}) — kerusakan +18%`);
      if (audio) audio.thud();
      state.shake = 0.5;
    }
    return;
  }
  state.score += quality.score;
  state.stats.landings += 1;
  const fuelBonus = Math.round(plane.fuel * 0.5);
  state.score += fuelBonus;
  plane.fuel = 100;
  plane.damage = 0;
  plane.speed = 0;
  plane.throttle = 0.15;
  state.mode = 'landed';
  showBanner(state, 'MENDARAT DENGAN SELAMAT', `+${quality.score} poin pendaratan  •  bonus bahan bakar +${fuelBonus}`);
  if (audio) audio.land();
}

// Hitting the sea or an island hillside ends the sortie.
export function checkCrash(state, audio) {
  const plane = state.plane;
  if (state.mode !== 'flying') return;
  const ground = groundHeightAt(state.world, plane.dist);
  const runway = state.runwayTarget;
  const overRunway = runway && Math.abs(plane.dist - runway.dist) < runway.width * 0.42;
  if (plane.alt <= 0 && ground <= 0 && !overRunway) {
    crash(state, audio, 'Mendarat di laut — pesawat pos amfibi ini bukan perahu.');
    return;
  }
  if (ground > 0 && plane.alt < ground * 0.85 && !overRunway) {
    crash(state, audio, 'Menabrak bukit pulau — jaga ketinggian di atas daratan.');
    return;
  }
  if (plane.fuel <= 0 && plane.alt > 60) {
    crash(state, audio, 'Bahan bakar habis di udara — meluncur pun tak cukup.');
    return;
  }
  if (plane.damage >= 100) {
    crash(state, audio, 'Kerusakan 100% — pesawat tak bisa lagi terbang.');
  }
}

function crash(state, audio, reason) {
  state.mode = 'crashed';
  state.crashReason = reason;
  state.stats.crashes += 1;
  state.lives -= 1;
  state.shake = 0.9;
  if (audio) audio.crash();
}

export function drawRings(ctx, state, planeScreenX) {
  for (const ring of state.rings) {
    if (ring.passed) continue;
    const x = distToScreenX(ring.dist, state.plane.dist, planeScreenX);
    if (x < -120 || x > 1280 + 120) continue;
    const y = altToScreenY(ring.alt);
    const r = ring.radius;
    // Golden ring, seen at a slant: a glowing ellipse with a bright rim.
    const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.5);
    glow.addColorStop(0, 'rgba(255, 210, 62, 0.10)');
    glow.addColorStop(1, 'rgba(255, 210, 62, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fff3b0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y, r - 4, r * 0.82 - 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Distance tag above the ring, so the pilot can judge the approach.
    const ahead = Math.max(0, Math.round(ring.dist - state.plane.dist));
    ctx.fillStyle = 'rgba(20, 30, 50, 0.72)';
    ctx.beginPath();
    ctx.roundRect(x - 34, y - r - 30, 68, 20, 9);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${ahead} m`, x, y - r - 16);
  }
  // A floating parcel marker over the delivery island.
  const m = state.mission;
  if (m && m.deliverAt != null && m.parcel === 'carried') {
    const x = distToScreenX(m.deliverAt, state.plane.dist, planeScreenX);
    if (x > -60 && x < 1280 + 60) {
      const bob = Math.sin(state.clock * 2.4) * 5;
      drawParcelMarker(ctx, x, altToScreenY(240) + bob);
    }
  }
}

function drawParcelMarker(ctx, x, y) {
  ctx.fillStyle = '#5b8c5a';
  ctx.beginPath();
  ctx.roundRect(x - 16, y - 13, 32, 26, 4);
  ctx.fill();
  ctx.strokeStyle = '#f7ead0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - 13);
  ctx.lineTo(x, y + 13);
  ctx.moveTo(x - 16, y);
  ctx.lineTo(x + 16, y);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ANTAR KE SINI', x, y - 22);
}
