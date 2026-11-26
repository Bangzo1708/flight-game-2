// hud.js — everything the pilot reads: the HUD, the instruments, the menus.
// One job: make altitude, speed, heading, fuel, score and the mission readable
// at a glance, including when the screenshots are shrunk to a contact sheet.

import { fuelWarning } from './flight.js';
import { VIEW_HEIGHT, VIEW_WIDTH } from './terrain.js';

const PANEL = 'rgba(10, 22, 38, 0.78)';
const PANEL_EDGE = 'rgba(255, 255, 255, 0.16)';
const INK = '#f2f6fa';
const DIM = '#9fb4c6';
const AMBER = '#ffd23e';
const GREEN = '#2fd05c';
const RED = '#ff5a4e';

function panel(ctx, x, y, w, h, radius) {
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius ?? 10);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align) {
  ctx.fillStyle = color || DIM;
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.fillText(text, x, y);
}

function bigNumber(ctx, text, x, y, size, color, align) {
  ctx.fillStyle = color || INK;
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.fillText(text, x, y);
}

function formatAlt(alt) {
  return `${Math.round(alt)} m`;
}

function formatSpeed(speed) {
  return `${Math.round(speed)} kt`;
}

function formatHeading(heading) {
  return `${String(Math.round(heading)).padStart(3, '0')}°`;
}

// The compass strip across the top: ticks, cardinal letters, current heading.
export function drawCompass(ctx, heading) {
  const cx = VIEW_WIDTH / 2;
  const y = 26;
  panel(ctx, cx - 210, 8, 420, 44, 12);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - 210, 8, 420, 44, 12);
  ctx.clip();
  const pxPerDeg = 4.2;
  const cardinals = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
  for (let d = -40; d <= 40; d += 5) {
    let deg = Math.round(heading) + d;
    deg = ((deg % 360) + 360) % 360;
    const x = cx + d * pxPerDeg;
    const isCardinal = deg % 90 === 0;
    const isTen = deg % 10 === 0;
    ctx.strokeStyle = isCardinal ? AMBER : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = isCardinal ? 2.5 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y + 10);
    ctx.lineTo(x, y + (isCardinal ? 26 : isTen ? 21 : 16));
    ctx.stroke();
    if (isCardinal) label(ctx, cardinals[deg], x, y + 2, 11, AMBER, 'center');
    else if (deg % 30 === 0) label(ctx, String(deg), x, y + 2, 9, DIM, 'center');
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx - 7, 52);
  ctx.lineTo(cx + 7, 52);
  ctx.lineTo(cx, 60);
  ctx.closePath();
  ctx.fill();
  bigNumber(ctx, formatHeading(heading), cx, 82, 17, AMBER, 'center');
  label(ctx, 'HDG', cx, 98, 10, DIM, 'center');
}

// The top-left flight-data block: ALT, SPD, HDG in big type.
export function drawFlightData(ctx, plane) {
  panel(ctx, 14, 8, 218, 108, 12);
  label(ctx, 'ALTITUDE', 28, 30, 11);
  bigNumber(ctx, formatAlt(plane.alt), 28, 56, 26);
  label(ctx, `${Math.round(plane.alt * 3.28084)} ft`, 150, 54, 12, DIM);
  label(ctx, 'SPEED', 28, 78, 11);
  bigNumber(ctx, formatSpeed(plane.speed), 28, 104, 26);
  label(ctx, 'HDG ' + formatHeading(plane.heading), 150, 102, 12, AMBER);
}

// Top-right: score, mission clock and lives.
export function drawScoreBlock(ctx, state) {
  panel(ctx, VIEW_WIDTH - 232, 8, 218, 108, 12);
  label(ctx, 'SKOR', VIEW_WIDTH - 218, 30, 11);
  bigNumber(ctx, String(state.score), VIEW_WIDTH - 218, 56, 26, AMBER);
  label(ctx, 'WAKTU', VIEW_WIDTH - 218, 78, 11);
  bigNumber(ctx, formatTime(state.flightTime), VIEW_WIDTH - 218, 104, 20);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < state.lives ? '#ef7d32' : 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.arc(VIEW_WIDTH - 96 + i * 20, 92, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  label(ctx, 'NYAWA', VIEW_WIDTH - 66, 78, 10, DIM, 'center');
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// The artificial horizon: a round gauge with sky, ground and a pitch ladder.
function drawArtificialHorizon(ctx, x, y, radius, plane, clock) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#4a90d9';
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  const pitchShift = plane.pitch * radius * 0.7;
  const roll = plane.bank * 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(roll);
  ctx.translate(0, pitchShift);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-radius, 0, radius * 2, radius);
  ctx.fillStyle = '#f2f6fa';
  ctx.fillRect(-radius, -1.5, radius * 2, 3);
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed wings marker.
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - radius + 8, y);
  ctx.lineTo(x - 8, y);
  ctx.moveTo(x + 8, y);
  ctx.lineTo(x + radius - 8, y);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, 'HORIZON', x, y + radius + 14, 10, DIM, 'center');
  void clock;
}

// A vertical tape: airspeed on the left, altitude on the right.
function drawTape(ctx, x, y, w, h, value, unit, step, majorEvery, color) {
  panel(ctx, x, y, w, h, 8);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.clip();
  const pxPerUnit = h / (step * 8);
  const centre = y + h / 2;
  const base = Math.round(value / step) * step;
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const ty = centre - (v - value) * pxPerUnit;
    const major = v % majorEvery === 0;
    ctx.strokeStyle = major ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x + w - 12, ty);
    ctx.lineTo(x + w, ty);
    ctx.stroke();
    if (major) label(ctx, String(v), x + 8, ty + 3, 10, major ? INK : DIM);
  }
  ctx.restore();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + w, centre - 8);
  ctx.lineTo(x + w + 10, centre);
  ctx.lineTo(x + w, centre + 8);
  ctx.closePath();
  ctx.fill();
  label(ctx, unit, x + w / 2, y + h + 14, 10, DIM, 'center');
}

// Fuel gauge with a red zone, throttle lever, damage bar and wind readout.
function drawFuelAndThrottle(ctx, state) {
  const plane = state.plane;
  const x = VIEW_WIDTH - 150;
  const y = VIEW_HEIGHT - 110;
  panel(ctx, x, y, 136, 104, 12);
  label(ctx, 'FUEL', x + 14, y + 18, 11);
  const fuelColor = plane.fuel < 15 ? RED : plane.fuel < 30 ? AMBER : GREEN;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x + 14, y + 26, 20, 56, 5);
  ctx.fill();
  ctx.fillStyle = fuelColor;
  const fuelH = 56 * (plane.fuel / 100);
  ctx.beginPath();
  ctx.roundRect(x + 14, y + 26 + (56 - fuelH), 20, fuelH, 5);
  ctx.fill();
  bigNumber(ctx, `${Math.round(plane.fuel)}%`, x + 44, y + 58, 20, fuelColor);
  label(ctx, plane.boosting ? 'BOOST!' : 'THR', x + 44, y + 76, 10, plane.boosting ? AMBER : DIM);
  // Throttle lever track.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x + 100, y + 26, 8, 56);
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(x + 104, y + 82 - plane.throttle * 56, 8, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, 'DMG', x + 14, y + 98, 10, DIM);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x + 52, y + 90, 70, 10, 4);
  ctx.fill();
  ctx.fillStyle = plane.damage > 60 ? RED : AMBER;
  ctx.beginPath();
  ctx.roundRect(x + 52, y + 90, 70 * (plane.damage / 100), 10, 4);
  ctx.fill();
}

// The bottom instrument bar, drawn over the sea so it never hides the sky.
export function drawInstrumentBar(ctx, state) {
  const y = VIEW_HEIGHT - 116;
  ctx.fillStyle = 'rgba(8, 18, 32, 0.66)';
  ctx.fillRect(0, y, VIEW_WIDTH, 116);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, y, VIEW_WIDTH, 1);
  drawArtificialHorizon(ctx, 90, y + 50, 34, state.plane, state.clock);
  drawTape(ctx, 170, y + 10, 86, 88, state.plane.speed, 'KT', 10, 50, '#7cc0ea');
  drawTape(ctx, 272, y + 10, 86, 88, state.plane.alt, 'M', 50, 200, '#ffd23e');
  // Variometer: climb / descent needle.
  panel(ctx, 374, y + 10, 92, 88, 8);
  label(ctx, 'NAIK/TURUN', 420, y + 26, 10, DIM, 'center');
  const vs = state.plane.vspeed;
  bigNumber(ctx, `${vs >= 0 ? '+' : ''}${vs.toFixed(1)}`, 420, y + 54, 20, vs < -4 ? RED : INK, 'center');
  label(ctx, 'm/s', 420, y + 70, 10, DIM, 'center');
  label(ctx, state.plane.stalled ? 'STALL!' : state.plane.speed < 65 ? 'PELAN' : 'OK', 420, y + 88, 11, state.plane.stalled ? RED : GREEN, 'center');
  // Wind and parcel status.
  panel(ctx, 482, y + 10, 150, 88, 8);
  label(ctx, 'ANGIN', 496, y + 28, 10);
  bigNumber(ctx, `${Math.round(state.wind.speed)} kt`, 496, y + 52, 18);
  label(ctx, `dari ${Math.round(state.wind.dir)}°`, 496, y + 70, 11, DIM);
  label(ctx, state.mission.parcel === 'carried' ? 'PAKET: DIBAWA' : state.mission.parcel === 'delivered' ? 'PAKET: TERKIRIM' : 'PAKET: —', 496, y + 90, 11, state.mission.parcel === 'carried' ? AMBER : DIM);
  // Mission objective, centred where the eye lands first.
  const mission = state.mission;
  label(ctx, mission.name.toUpperCase(), 700, y + 26, 12, AMBER);
  ctx.fillStyle = INK;
  ctx.font = '400 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(mission.briefing, 700, y + 48);
  const done = mission.ringsDone;
  const total = state.rings.length;
  label(ctx, `RING ${done}/${total}`, 700, y + 74, 12, done >= total ? GREEN : DIM);
  for (let i = 0; i < total; i++) {
    ctx.fillStyle = i < done ? GREEN : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(706 + i * 22, y + 92, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  label(ctx, 'W/S throttle  •  panah naik/turun hidung  •  A/D belok  •  Spasi boost  •  M suara', 700, y + 110, 11, DIM);
  drawFuelAndThrottle(ctx, state);
}

// Toasts stack under the compass; the banner sits centre-screen.
export function drawMessages(ctx, state) {
  let ty = 120;
  for (const toast of state.toasts) {
    if (state.clock > toast.until) continue;
    ctx.fillStyle = 'rgba(10, 22, 38, 0.82)';
    const w = ctx.measureText(toast.text).width + 28;
    ctx.beginPath();
    ctx.roundRect(VIEW_WIDTH / 2 - w / 2, ty, w, 30, 10);
    ctx.fill();
    ctx.fillStyle = AMBER;
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(toast.text, VIEW_WIDTH / 2, ty + 20);
    ty += 38;
  }
  const banner = state.banner;
  if (banner && state.clock < banner.until) {
    ctx.fillStyle = 'rgba(8, 18, 32, 0.72)';
    ctx.fillRect(0, 190, VIEW_WIDTH, 84);
    bigNumber(ctx, banner.text, VIEW_WIDTH / 2, 228, 30, AMBER, 'center');
    ctx.fillStyle = INK;
    ctx.font = '400 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(banner.sub, VIEW_WIDTH / 2, 256);
  }
  const warning = fuelWarning(state.plane.fuel);
  if (warning && state.mode === 'flying') {
    const blink = Math.sin(state.clock * 6) > 0;
    if (blink || state.plane.fuel <= 0) {
      bigNumber(ctx, `⚠ ${warning} ⚠`, VIEW_WIDTH / 2, 150, 20, RED, 'center');
    }
  }
}

// Full-screen overlays: menu, landed, crashed, victory, game over.
export function drawOverlay(ctx, state) {
  const cx = VIEW_WIDTH / 2;
  if (state.mode === 'menu') {
    ctx.fillStyle = 'rgba(8, 20, 38, 0.55)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    bigNumber(ctx, 'POS LANGIT NUSANTARA', cx, 190, 46, '#fff', 'center');
    ctx.fillStyle = AMBER;
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Kurir pos amfibi di atas kepulauan tropis', cx, 226);
    ctx.fillStyle = INK;
    ctx.font = '400 17px system-ui, sans-serif';
    ctx.fillText('Lewati ring emas, antar paket antar pulau, dan mendarat di runway', cx, 268);
    ctx.fillText('Pulau Merpati sebelum bahan bakar habis.', cx, 294);
    drawControlsCard(ctx, cx, 330);
    bigNumber(ctx, 'TEKAN ENTER UNTUK TERBANG', cx, 560, 22, AMBER, 'center');
    label(ctx, 'atau klik di mana saja', cx, 588, 13, DIM, 'center');
  } else if (state.mode === 'landed') {
    ctx.fillStyle = 'rgba(8, 20, 38, 0.55)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    bigNumber(ctx, 'MENDARAT DENGAN SELAMAT', cx, 260, 38, GREEN, 'center');
    ctx.fillStyle = INK;
    ctx.font = '400 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Tangki diisi penuh • skor ${state.score} • pendaratan ${state.stats.landings}`, cx, 300);
    bigNumber(ctx, 'TEKAN ENTER — MISI BERIKUTNYA', cx, 380, 20, AMBER, 'center');
  } else if (state.mode === 'crashed') {
    ctx.fillStyle = 'rgba(40, 8, 8, 0.6)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    bigNumber(ctx, 'PESAWAT JATUH', cx, 240, 42, RED, 'center');
    ctx.fillStyle = INK;
    ctx.font = '400 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.crashReason || 'Penerbangan berakhir.', cx, 282);
    ctx.fillText(`Skor ${state.score}  •  nyawa tersisa ${Math.max(0, state.lives)}`, cx, 312);
    if (state.lives > 0) {
      bigNumber(ctx, 'TEKAN ENTER UNTUK TERBANG LAGI', cx, 380, 20, AMBER, 'center');
    } else {
      bigNumber(ctx, 'PERMAINAN SELESAI — TEKAN R UNTUK MULAI LAGI', cx, 380, 20, AMBER, 'center');
    }
  } else if (state.mode === 'victory') {
    ctx.fillStyle = 'rgba(8, 20, 38, 0.6)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    bigNumber(ctx, 'SEMUA PAKET TERKIRIM!', cx, 240, 40, AMBER, 'center');
    ctx.fillStyle = INK;
    ctx.font = '400 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Skor akhir ${state.score}  •  ring bersih ${state.stats.ringsClean}  •  pendaratan ${state.stats.landings}`, cx, 282);
    ctx.fillText(`Waktu terbang ${formatTime(state.flightTime)}`, cx, 312);
    bigNumber(ctx, 'TEKAN ENTER — TERBANG LAGI (RUTE LEBIH SULIT)', cx, 380, 20, AMBER, 'center');
  }
}

function drawControlsCard(ctx, cx, y) {
  panel(ctx, cx - 260, y, 520, 130, 12);
  const rows = [
    ['W / S', 'Throttle naik / turun'],
    ['Panah Atas / Bawah', 'Hidung naik / turun'],
    ['A / D atau ← / →', 'Belok (jaga haluan 090 untuk ring bersih)'],
    ['Spasi', 'Boost — cepat, tapi boros bahan bakar'],
  ];
  rows.forEach(([key, desc], i) => {
    label(ctx, key, cx - 240, y + 28 + i * 28, 13, AMBER);
    ctx.fillStyle = INK;
    ctx.font = '400 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(desc, cx - 60, y + 28 + i * 28);
  });
}
