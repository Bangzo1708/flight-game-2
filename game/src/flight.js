// flight.js — the flight model for Pos Langit Nusantara.
// One job: turn throttle, pitch and bank inputs into speed, altitude, heading
// and fuel, with stall, wind and turn discipline. All units are shown to the
// pilot as knots, metres and degrees; internally speed is knots and distance
// is metres (1 knot = 0.51444 m/s).

export const KNOT_TO_MS = 0.51444;
export const MIN_FLY_SPEED = 55; // knots: below this the wing stops flying
export const MAX_SPEED = 195; // knots: redline, the airframe shakes past it
export const CRUISE_CLIMB_RATE = 9; // m/s of climb at full pitch and cruise speed
export const SEA_LEVEL = 0;
export const CEILING = 900; // metres: the altimeter stops here

export function createPlaneState() {
  return {
    dist: 0, // metres flown from the home beach
    alt: 260, // metres above the sea
    speed: 95, // knots
    throttle: 0.55, // 0..1, set by W/S
    pitch: 0, // -1 (dive) .. 1 (climb), smoothed
    bank: 0, // -1 (left) .. 1 (right), smoothed
    heading: 90, // degrees, 090 = due east along the island chain
    fuel: 100, // percent
    damage: 0, // percent; 100 ends the flight
    vspeed: 0, // m/s, shown on the variometer
    propAngle: 0,
    stalled: false,
    boosting: false,
  };
}

// Ease a value toward a target so the controls feel weighted, not twitchy.
export function approach(current, target, rate, dt) {
  if (current < target) return Math.min(target, current + rate * dt);
  return Math.max(target, current - rate * dt);
}

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function wrapHeading(degrees) {
  let h = degrees % 360;
  if (h < 0) h += 360;
  return h;
}

// The heart of the game: one fixed step of flight. `input` carries the pilot's
// wishes for this frame; `wind` is the current gust; `frozen` pauses physics
// for the photo mode without stopping the render.
export function stepFlight(plane, input, wind, dt, frozen) {
  if (frozen || dt <= 0) return;
  const p = plane;

  // Throttle: W/S move the lever, Space adds boost thrust at a fuel price.
  p.throttle = clamp(p.throttle + (input.throttleDelta || 0) * dt, 0, 1);
  p.boosting = Boolean(input.boost) && p.throttle > 0.25 && p.fuel > 0;

  // Pitch and bank follow the stick with a little lag, like a real yoke.
  p.pitch = approach(p.pitch, clamp(input.pitchTarget || 0, -1, 1), 1.6, dt);
  p.bank = approach(p.bank, clamp(input.bankTarget || 0, -1, 1), 2.2, dt);

  // Speed chases the throttle, but climbing bleeds it and diving feeds it.
  const thrustSpeed = 42 + p.throttle * 128 + (p.boosting ? 34 : 0);
  const climbPenalty = p.pitch * 26;
  const targetSpeed = clamp(thrustSpeed - climbPenalty, 30, MAX_SPEED + 25);
  p.speed = approach(p.speed, targetSpeed, p.speed < targetSpeed ? 14 : 9, dt);

  // Stall: too slow while pulling up and the nose drops on its own.
  p.stalled = p.speed < MIN_FLY_SPEED && p.pitch > 0.25;
  const effectivePitch = p.stalled ? -0.55 : p.pitch;

  // Altitude follows pitch and speed; the variometer reads the result.
  const climbRate = effectivePitch * CRUISE_CLIMB_RATE * (p.speed / 110);
  const gustLift = wind.gust * 0.9;
  p.vspeed = climbRate + gustLift;
  p.alt = clamp(p.alt + p.vspeed * dt, SEA_LEVEL, CEILING);

  // Heading follows the bank; wings level, the nose eases back to 090.
  const turnRate = p.bank * 26 * (p.speed / 110);
  p.heading = wrapHeading(p.heading + turnRate * dt + wind.gust * 1.4 * dt);
  if (Math.abs(p.bank) < 0.06) {
    p.heading = approachHeading(p.heading, 90, 6, dt);
  }

  // Forward motion, in metres.
  p.dist += p.speed * KNOT_TO_MS * dt;

  // Fuel: cruise sips, full throttle drinks, boost gulps.
  const burn = 0.22 + p.throttle * 0.5 + (p.boosting ? 1.5 : 0);
  p.fuel = Math.max(0, p.fuel - burn * dt);

  // The propeller spins faster with throttle; the airframe shudders past redline.
  p.propAngle += (6 + p.throttle * 34 + (p.boosting ? 14 : 0)) * dt;
  void p;
}

function approachHeading(current, target, rate, dt) {
  let diff = ((target - current + 540) % 360) - 180;
  const step = clamp(diff, -rate * dt, rate * dt);
  return wrapHeading(current + step);
}

// How far off the runway heading the pilot is, in degrees (0 = perfectly lined up).
export function headingError(plane, wantedHeading) {
  const diff = Math.abs(((plane.heading - wantedHeading + 540) % 360) - 180);
  return diff;
}

// A landing only counts when the pilot arrives slow, low, level and lined up.
export function landingQuality(plane, runwayHeading) {
  const error = headingError(plane, runwayHeading);
  const level = Math.abs(plane.bank) < 0.35 && Math.abs(plane.pitch) < 0.4;
  const gentle = plane.vspeed > -4.5;
  const slow = plane.speed < 118;
  const linedUp = error < 28;
  if (!level || !gentle || !slow || !linedUp) {
    return { ok: false, reason: !slow ? 'terlalu cepat' : !linedUp ? 'tidak segaris runway' : !gentle ? 'turun terlalu curam' : 'sayap tidak rata' };
  }
  const score = Math.round(300 - error * 3 - Math.max(0, plane.speed - 80));
  return { ok: true, score: Math.max(120, score), error };
}

// Fuel state in words, for the HUD warning and the low-fuel alarm.
export function fuelWarning(fuel) {
  if (fuel <= 0) return 'TANGKI KOSONG';
  if (fuel < 15) return 'BAHAN BAKAR KRITIS';
  if (fuel < 30) return 'BAHAN BAKAR RENDAH';
  return '';
}
