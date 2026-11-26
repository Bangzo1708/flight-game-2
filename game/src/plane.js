// plane.js — drawing the aircraft, the star of every screenshot.
// One job: paint the little orange-and-cream amphibious mail plane so it
// looks built, not sketched: fuselage, cabin windows, high wing with struts,
// tail, twin floats and a spinning propeller, banked with the turn.

export function drawPlane(ctx, x, y, plane, clock) {
  const bank = plane.bank;
  const pitch = plane.pitch;
  ctx.save();
  ctx.translate(x, y);
  // A soft shadow on the sea far below sells the altitude.
  ctx.restore();
  drawSeaShadow(ctx, x, y, plane.alt);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bank * 0.32 + pitch * 0.1);
  // Gentle bob with the air.
  ctx.translate(0, Math.sin(clock * 2.1) * 2);

  // Twin floats first (they sit lowest).
  drawFloat(ctx, -34, 34);
  drawFloat(ctx, 30, 34);

  // Tail: fin and stabiliser.
  ctx.fillStyle = '#e2725b';
  ctx.beginPath();
  ctx.moveTo(-72, -6);
  ctx.lineTo(-92, -34);
  ctx.lineTo(-80, -36);
  ctx.lineTo(-58, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2a541';
  ctx.beginPath();
  ctx.moveTo(-74, 2);
  ctx.lineTo(-96, -8);
  ctx.lineTo(-92, -2);
  ctx.lineTo(-70, 8);
  ctx.closePath();
  ctx.fill();

  // Fuselage: a warm orange body with a cream belly stripe.
  ctx.fillStyle = '#ef7d32';
  ctx.beginPath();
  ctx.moveTo(-78, -4);
  ctx.quadraticCurveTo(-40, -26, 8, -24);
  ctx.quadraticCurveTo(52, -22, 66, -8);
  ctx.quadraticCurveTo(70, 0, 58, 8);
  ctx.quadraticCurveTo(20, 18, -30, 16);
  ctx.quadraticCurveTo(-66, 14, -78, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath();
  ctx.moveTo(-70, 6);
  ctx.quadraticCurveTo(-20, 12, 56, 6);
  ctx.quadraticCurveTo(20, 17, -30, 15);
  ctx.quadraticCurveTo(-60, 13, -70, 6);
  ctx.closePath();
  ctx.fill();

  // Cabin windows: three lit panes under the wing.
  ctx.fillStyle = '#bfe6f5';
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wx = -18 + i * 20;
    ctx.beginPath();
    ctx.roundRect(wx, -18, 14, 11, 4);
    ctx.fill();
    ctx.stroke();
  }
  // Registration on the rear fuselage.
  ctx.fillStyle = '#5b2d12';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PK-POS', -46, 2);

  // High wing with struts and a red tip.
  ctx.fillStyle = '#f7ead0';
  ctx.strokeStyle = '#d8c9a8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-30, -22);
  ctx.lineTo(26, -22);
  ctx.lineTo(34, -30);
  ctx.lineTo(-38, -30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e2725b';
  ctx.fillRect(26, -30, 8, 8);
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-16, -20);
  ctx.lineTo(-24, 8);
  ctx.moveTo(14, -20);
  ctx.lineTo(22, 8);
  ctx.stroke();

  // Mail pouch slung under the belly.
  ctx.fillStyle = '#5b8c5a';
  ctx.beginPath();
  ctx.roundRect(-8, 14, 26, 12, 3);
  ctx.fill();
  ctx.fillStyle = '#f7ead0';
  ctx.font = '700 8px system-ui, sans-serif';
  ctx.fillText('POS', 5, 22);

  drawPropeller(ctx, 66, -6, plane);
  drawNavLights(ctx, clock, plane);

  ctx.restore();
}

function drawFloat(ctx, x, y) {
  ctx.fillStyle = '#4f7fa8';
  ctx.beginPath();
  ctx.moveTo(x - 26, y - 4);
  ctx.quadraticCurveTo(x, y - 10, x + 26, y - 4);
  ctx.lineTo(x + 22, y + 4);
  ctx.quadraticCurveTo(x, y + 8, x - 22, y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f7ead0';
  ctx.fillRect(x - 20, y - 5, 40, 2);
}

function drawPropeller(ctx, x, y, plane) {
  // Spinning disc plus two blades frozen at the prop angle.
  ctx.fillStyle = 'rgba(220, 230, 240, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y, 7, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(plane.propAngle);
  ctx.fillStyle = '#3a2e26';
  ctx.beginPath();
  ctx.roundRect(-3, -30, 6, 60, 3);
  ctx.fill();
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = 'rgba(58, 46, 38, 0.55)';
  ctx.beginPath();
  ctx.roundRect(-3, -30, 6, 60, 3);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e2725b';
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x, y, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawNavLights(ctx, clock, plane) {
  // Left red, right green, tail white — blinking on a slow cycle.
  const on = Math.sin(clock * 4) > -0.2;
  if (!on) return;
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath();
  ctx.arc(-38, -26, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2fd05c';
  ctx.beginPath();
  ctx.arc(30, -26, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-92, -30, 2.5, 0, Math.PI * 2);
  ctx.fill();
  void plane;
}

function drawSeaShadow(ctx, x, y, alt) {
  // The higher the plane, the smaller and fainter its shadow on the water.
  const closeness = Math.max(0, 1 - alt / 900);
  const size = 30 + closeness * 70;
  const alpha = 0.05 + closeness * 0.13;
  ctx.save();
  ctx.fillStyle = `rgba(10, 40, 70, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x + 30, 526, size, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  void y;
}
