// terrain.js — the tropical archipelago Pos Langit Nusantara flies over.
// One job: build the world deterministically from a seed (same seed, same
// islands) and draw sky, sea, islands, runway, clouds and birds in one style:
// warm flat colours with soft rims, so the screenshots read at a glance.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const SEA_Y = 520; // screen y of the sea surface
export const PX_PER_M = 0.28; // world metres per screen pixel, forward axis
export const M_PER_PX_ALT = 1 / 0.45; // altitude metres per screen pixel

// A tiny seeded random generator: the world must look identical every run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function altToScreenY(alt) {
  return SEA_Y - alt * 0.45;
}

export function distToScreenX(dist, planeDist, planeScreenX) {
  return planeScreenX + (dist - planeDist) * PX_PER_M;
}

// The island chain: home beach, then one island per mission, each with a name,
// a peak, palms and huts. The runway island is flat-topped on purpose.
export function buildIslands(random) {
  const islands = [
    { name: 'Pantai Beranda', dist: -200, width: 900, peak: 26, palms: 7, huts: 3, runway: false, home: true },
    { name: 'Pulau Kelapa', dist: 2600, width: 760, peak: 64, palms: 11, huts: 4, runway: false },
    { name: 'Pulau Karang', dist: 5600, width: 820, peak: 78, palms: 9, huts: 5, runway: false },
    { name: 'Pulau Merpati', dist: 9000, width: 1100, peak: 18, palms: 6, huts: 6, runway: true },
    { name: 'Pulau Senja', dist: 12400, width: 700, peak: 58, palms: 8, huts: 3, runway: false },
  ];
  for (const island of islands) {
    island.palmSpots = [];
    for (let i = 0; i < island.palms; i++) {
      island.palmSpots.push({
        offset: (random() - 0.5) * island.width * 0.86,
        lean: (random() - 0.5) * 0.5,
        height: 26 + random() * 14,
      });
    }
    island.hutSpots = [];
    for (let i = 0; i < island.huts; i++) {
      island.hutSpots.push({
        offset: (random() - 0.5) * island.width * 0.7,
        color: ['#e2725b', '#f2a541', '#5b8c5a', '#4f7fa8'][i % 4],
      });
    }
  }
  return islands;
}

export function buildClouds(random) {
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    clouds.push({
      dist: random() * 14000 - 500,
      alt: 480 + random() * 380,
      scale: 0.7 + random() * 1.1,
      speed: 2 + random() * 4,
      puffs: 3 + Math.floor(random() * 3),
    });
  }
  return clouds;
}

export function buildBirds(random) {
  const birds = [];
  for (let i = 0; i < 9; i++) {
    birds.push({
      dist: random() * 12000,
      alt: 180 + random() * 260,
      phase: random() * Math.PI * 2,
      speed: 14 + random() * 10,
    });
  }
  return birds;
}

export function buildWorld(seed) {
  const random = mulberry32(seed);
  return {
    seed,
    islands: buildIslands(random),
    clouds: buildClouds(random),
    birds: buildBirds(random),
  };
}

// Sky palettes per time of day, shared by sky, sea and light so the frame
// stays one style: noon is bright blue, sunset is gold and pink, dusk is violet.
export const SKIES = {
  noon: { top: '#2f7fd0', mid: '#7cc0ea', low: '#cfeefb', sun: '#fff3b0', sunX: 0.78, sunY: 0.16, sea: '#1d7fb8', seaDeep: '#0f5b8f', haze: 'rgba(207,238,251,0.55)' },
  sunset: { top: '#3d4a8f', mid: '#e07840', low: '#ffc46b', sun: '#ffd76e', sunX: 0.62, sunY: 0.42, sea: '#b45a3c', seaDeep: '#7c3a52', haze: 'rgba(255,196,107,0.5)' },
  dusk: { top: '#1b2340', mid: '#5a4a7d', low: '#c97e6d', sun: '#ffb36b', sunX: 0.3, sunY: 0.5, sea: '#3c4a78', seaDeep: '#232c52', haze: 'rgba(201,126,109,0.45)' },
};

export function skyFor(timeOfDay) {
  return SKIES[timeOfDay] || SKIES.noon;
}

function drawSun(ctx, sky, clock) {
  const x = VIEW_WIDTH * sky.sunX;
  const y = VIEW_HEIGHT * sky.sunY;
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 150);
  glow.addColorStop(0, sky.sun);
  glow.addColorStop(0.35, 'rgba(255, 220, 120, 0.55)');
  glow.addColorStop(1, 'rgba(255, 220, 120, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 160, y - 160, 320, 320);
  ctx.fillStyle = sky.sun;
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fill();
  void clock;
}

function drawCloudPuff(ctx, x, y, scale, alpha) {
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  const puffs = [
    [0, 0, 34], [-30, 8, 24], [30, 8, 26], [-12, -12, 22], [16, -10, 20],
  ];
  for (const [dx, dy, r] of puffs) {
    ctx.beginPath();
    ctx.arc(x + dx * scale, y + dy * scale, r * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPalm(ctx, x, baseY, height, lean) {
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + lean * 20, baseY - height * 0.6, x + lean * 34, baseY - height);
  ctx.stroke();
  const topX = x + lean * 34;
  const topY = baseY - height;
  ctx.strokeStyle = '#2f8f4e';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI * (0.15 + i * 0.18) + lean * 0.4;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(angle) * 18, topY + Math.sin(angle) * 10,
      topX + Math.cos(angle) * 30, topY + Math.sin(angle) * 16,
    );
    ctx.stroke();
  }
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.arc(topX - 3, topY + 3, 4, 0, Math.PI * 2);
  ctx.arc(topX + 4, topY + 4, 3.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawHut(ctx, x, baseY, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 11, baseY - 16, 22, 16);
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.moveTo(x - 14, baseY - 15);
  ctx.lineTo(x, baseY - 30);
  ctx.lineTo(x + 14, baseY - 15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b2b2b';
  ctx.fillRect(x - 3, baseY - 9, 6, 9);
}

function drawIsland(ctx, island, planeDist, planeScreenX, sky, clock) {
  const cx = distToScreenX(island.dist, planeDist, planeScreenX);
  const half = (island.width * PX_PER_M) / 2;
  if (cx + half < -80 || cx - half > VIEW_WIDTH + 80) return;
  const peakY = altToScreenY(island.peak);
  const baseY = SEA_Y + 26;

  // Beach rim, then the green hill, then a soft top highlight.
  ctx.fillStyle = '#f2dd9e';
  ctx.beginPath();
  ctx.moveTo(cx - half - 26, baseY);
  ctx.quadraticCurveTo(cx, peakY - 14, cx + half + 26, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = island.runway ? '#4f9e57' : '#3f8f4e';
  ctx.beginPath();
  ctx.moveTo(cx - half, baseY);
  ctx.quadraticCurveTo(cx - half * 0.4, peakY + 6, cx, peakY);
  ctx.quadraticCurveTo(cx + half * 0.4, peakY + 6, cx + half, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.moveTo(cx - half * 0.55, peakY + 16);
  ctx.quadraticCurveTo(cx - half * 0.2, peakY - 2, cx, peakY);
  ctx.quadraticCurveTo(cx + half * 0.1, peakY + 8, cx - half * 0.2, peakY + 22);
  ctx.closePath();
  ctx.fill();

  // Island name, painted on the sea breeze like a signpost.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(island.name.toUpperCase(), cx, baseY + 44);

  for (const palm of island.palmSpots) {
    const px = cx + palm.offset * PX_PER_M;
    const groundY = peakY + 26 - Math.abs(palm.offset / island.width) * 10;
    drawPalm(ctx, px, Math.min(groundY, baseY - 4), palm.height, palm.lean);
  }
  for (const hut of island.hutSpots) {
    const hx = cx + hut.offset * PX_PER_M;
    drawHut(ctx, hx, baseY - 8, hut.color);
  }

  if (island.runway) drawRunway(ctx, island, cx, peakY, baseY, clock);
  void sky;
}

function drawRunway(ctx, island, cx, peakY, baseY, clock) {
  const stripHalf = (island.width * 0.42 * PX_PER_M) / 2;
  const stripY = peakY + 10;
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath();
  ctx.moveTo(cx - stripHalf, stripY);
  ctx.lineTo(cx + stripHalf, stripY);
  ctx.lineTo(cx + stripHalf, stripY + 12);
  ctx.lineTo(cx - stripHalf, stripY + 12);
  ctx.closePath();
  ctx.fill();
  // Centre dashes and threshold bars.
  ctx.fillStyle = '#f5f5f5';
  for (let i = -3; i <= 3; i++) {
    ctx.fillRect(cx + i * (stripHalf / 3.4) - 7, stripY + 4, 14, 3);
  }
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(cx - stripHalf + 4, stripY - 2, 6, 16);
  ctx.fillRect(cx + stripHalf - 10, stripY - 2, 6, 16);
  // Windsock on a pole, blowing with the wind.
  const sockX = cx + stripHalf + 26;
  const wave = Math.sin(clock * 2.2) * 3;
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sockX, stripY + 12);
  ctx.lineTo(sockX, stripY - 26);
  ctx.stroke();
  ctx.fillStyle = '#ff7a3c';
  ctx.beginPath();
  ctx.moveTo(sockX, stripY - 26);
  ctx.lineTo(sockX + 22, stripY - 22 + wave);
  ctx.lineTo(sockX, stripY - 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RUNWAY 09  •  PULAU MERPATI', cx, stripY + 34);
  void baseY;
}

function drawSea(ctx, sky, clock) {
  const sea = ctx.createLinearGradient(0, SEA_Y, 0, VIEW_HEIGHT);
  sea.addColorStop(0, sky.sea);
  sea.addColorStop(1, sky.seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(0, SEA_Y, VIEW_WIDTH, VIEW_HEIGHT - SEA_Y);
  // Sun glitter and slow wave lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    const y = SEA_Y + 18 + row * 26;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_WIDTH; x += 32) {
      const wobble = Math.sin(x * 0.02 + clock * 1.4 + row * 1.7) * 3;
      if (x === 0) ctx.moveTo(x, y + wobble);
      else ctx.lineTo(x, y + wobble);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 10; i++) {
    const x = ((i * 173 + clock * 12) % (VIEW_WIDTH + 120)) - 60;
    ctx.fillRect(x, SEA_Y + 8 + (i % 3) * 30, 46, 3);
  }
}

function drawFarIslands(ctx, planeDist, planeScreenX, sky) {
  ctx.fillStyle = sky.haze;
  for (let i = 0; i < 5; i++) {
    const worldX = i * 2600 + 900;
    const x = planeScreenX * 0.5 + (worldX - planeDist * 0.5) * PX_PER_M * 0.5;
    if (x < -260 || x > VIEW_WIDTH + 260) continue;
    const h = 34 + (i % 3) * 16;
    ctx.beginPath();
    ctx.moveTo(x - 150, SEA_Y);
    ctx.quadraticCurveTo(x, SEA_Y - h, x + 150, SEA_Y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBirds(ctx, birds, planeDist, planeScreenX, clock) {
  ctx.strokeStyle = 'rgba(40, 40, 60, 0.8)';
  ctx.lineWidth = 2;
  for (const bird of birds) {
    const bx = distToScreenX(bird.dist + clock * bird.speed, planeDist, planeScreenX);
    if (bx < -20 || bx > VIEW_WIDTH + 20) continue;
    const by = altToScreenY(bird.alt) + Math.sin(clock * 2 + bird.phase) * 6;
    const flap = Math.sin(clock * 7 + bird.phase) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 8, by - flap);
    ctx.quadraticCurveTo(bx, by + 2, bx, by);
    ctx.quadraticCurveTo(bx, by + 2, bx + 8, by - flap);
    ctx.stroke();
  }
}

// Draw the whole world behind the plane: sky, sun, far clouds, far islands,
// sea, islands and runway, clouds, birds. `planeScreenX` is where the plane
// sits on screen; the world scrolls past it as plane.dist grows.
export function drawTerrain(ctx, world, plane, planeScreenX, timeOfDay, clock) {
  const sky = skyFor(timeOfDay);
  const grad = ctx.createLinearGradient(0, 0, 0, SEA_Y);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.55, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, SEA_Y + 2);
  drawSun(ctx, sky, clock);
  for (const cloud of world.clouds) {
    const cx = distToScreenX(cloud.dist + clock * cloud.speed, plane.dist, planeScreenX);
    if (cx < -160 || cx > VIEW_WIDTH + 160) continue;
    drawCloudPuff(ctx, cx, altToScreenY(cloud.alt), cloud.scale, 0.75);
  }
  drawFarIslands(ctx, plane.dist, planeScreenX, sky);
  drawSea(ctx, sky, clock);
  for (const island of world.islands) drawIsland(ctx, island, plane.dist, planeScreenX, sky, clock);
  drawBirds(ctx, world.birds, plane.dist, planeScreenX, clock);
  // Near wisps drift across the lens for speed feel.
  for (let i = 0; i < 3; i++) {
    const wx = ((i * 431 + clock * 26) % (VIEW_WIDTH + 320)) - 160;
    drawCloudPuff(ctx, wx, 120 + i * 150, 0.55, 0.28);
  }
}

// Ground height under a world distance, in metres: sea is 0, islands rise.
export function groundHeightAt(world, dist) {
  for (const island of world.islands) {
    if (Math.abs(dist - island.dist) < island.width / 2) {
      const t = 1 - Math.abs(dist - island.dist) / (island.width / 2);
      return island.peak * (0.35 + 0.65 * t);
    }
  }
  return 0;
}

export function runwayIsland(world) {
  return world.islands.find((island) => island.runway);
}
