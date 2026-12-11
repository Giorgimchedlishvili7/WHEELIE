import {
  BATCYCLE_BIKE,
  BATMOBILE_BIKE,
  CHIBATTERY_ACCEL,
  CHIBATTERY_MAX_MPH,
  CHIBATTERY_MAX_SPEED,
  PHYSICS,
  TIMED_SECRET_BIKES,
} from './config';
import type { BikeSpec, InputState, SuspensionState, TimedBikeMilestone } from './types';

export const TAU = Math.PI * 2;
export const STUNT_PARK_MAX_MPH = 50;
export const STUNT_PARK_MAX_SPEED = 900;

export function supportsChiBattery(bike: Pick<BikeSpec, 'soundType' | 'hasExhaust'>): boolean {
  return bike.soundType !== 'gas' && !bike.hasExhaust;
}

const PROCEDURAL_SWATCHES = ['#38bdf8', '#facc15', '#ef4444', '#a855f7', '#22c55e', '#f97316'];

export function getTimedMilestoneForSeconds(secondsRequired: number): TimedBikeMilestone | null {
  const fixed = TIMED_SECRET_BIKES.find((m) => m.secondsRequired === secondsRequired);
  if (fixed) return fixed;
  if (secondsRequired >= 6000 && secondsRequired % 1000 === 0) {
    const tier = Math.floor(secondsRequired / 1000);
    const isCar = tier % 2 === 1;
    const base = isCar ? BATMOBILE_BIKE : BATCYCLE_BIKE;
    const accent = PROCEDURAL_SWATCHES[tier % PROCEDURAL_SWATCHES.length];
    return {
      secondsRequired,
      bike: {
        ...base,
        id: `secret_tier_${secondsRequired}`,
        name: `${isCar ? 'BATMOBILE' : 'BATCYCLE'} ${tier}K`,
        swatch: accent,
        maxMph: base.maxMph + tier * 55,
        maxSpeed: Math.round((base.maxMph + tier * 55) * 18),
        accel: base.accel + tier * 700,
        baseMultiplier: Math.min(10, 4 + Math.floor(tier / 2)),
        colors: {
          body: '#111827',
          fender: accent,
          swing: '#1f2937',
          fork: accent,
          accent,
        },
      },
    };
  }
  return null;
}

export function getUnlockedTimedMilestones(playSeconds: number): TimedBikeMilestone[] {
  const safeSec = Math.max(0, Number.isFinite(playSeconds) ? playSeconds : 0);
  const unlocked = TIMED_SECRET_BIKES.filter((m) => safeSec >= m.secondsRequired);
  const maxStep = Math.floor(safeSec / 1000) * 1000;
  for (let sec = 6000; sec <= maxStep; sec += 1000) {
    const extra = getTimedMilestoneForSeconds(sec);
    if (extra) unlocked.push(extra);
  }
  return unlocked;
}

export function getNextTimedMilestone(playSeconds: number): TimedBikeMilestone {
  const safeSec = Math.max(0, Number.isFinite(playSeconds) ? playSeconds : 0);
  const nextFixed = TIMED_SECRET_BIKES.find((m) => safeSec < m.secondsRequired);
  if (nextFixed) return nextFixed;
  const nextThousand = (Math.floor(safeSec / 1000) + 1) * 1000;
  return getTimedMilestoneForSeconds(Math.max(6000, nextThousand)) || TIMED_SECRET_BIKES[TIMED_SECRET_BIKES.length - 1];
}

export function getEffectiveSpeedLimits(
  bike: Pick<BikeSpec, 'maxMph' | 'maxSpeed' | 'accel' | 'soundType' | 'hasExhaust'>,
  isStuntMap: boolean,
  hasChiBattery = false,
): { maxMph: number; maxSpeed: number; accel: number } {
  if (isStuntMap) {
    return { maxMph: STUNT_PARK_MAX_MPH, maxSpeed: STUNT_PARK_MAX_SPEED, accel: bike.accel };
  }
  if (hasChiBattery && supportsChiBattery(bike)) {
    return {
      maxMph: Math.max(bike.maxMph, CHIBATTERY_MAX_MPH),
      maxSpeed: Math.max(bike.maxSpeed, CHIBATTERY_MAX_SPEED),
      accel: Math.max(bike.accel, CHIBATTERY_ACCEL),
    };
  }
  return { maxMph: bike.maxMph, maxSpeed: bike.maxSpeed, accel: bike.accel };
}

export function computeDisplayMph(speed: number, maxSpeed: number, maxMph: number): number {
  if (maxSpeed <= 0) return 8;
  return Math.max(8, Math.round((speed / maxSpeed) * maxMph));
}

export function wrapAngle(a: number): number {
  return a - TAU * Math.round(a / TAU);
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function courseHeightAt(pts: [number, number][], d: number): number {
  let lo = 0;
  let hi = pts.length - 1;
  if (d <= 0) return 0;
  if (d >= pts[hi][0]) return pts[hi][1];
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (pts[m][0] <= d) lo = m;
    else hi = m;
  }
  const a = pts[lo];
  const b = pts[hi];
  const span = b[0] - a[0];
  if (span <= 0) return a[1];
  return a[1] + ((b[1] - a[1]) * (d - a[0])) / span;
}

export function stepSuspensionSpring(
  susp: SuspensionState,
  targetRear: number,
  targetFront: number,
  dt: number,
): void {
  const stiffness = 190;
  const damping = 18;

  const rForce = (targetRear - susp.rearComp) * stiffness - susp.rearVel * damping;
  susp.rearVel += rForce * dt;
  susp.rearComp = clamp(susp.rearComp + susp.rearVel * dt, -10, 14);

  const fForce = (targetFront - susp.frontComp) * stiffness - susp.frontVel * damping;
  susp.frontVel += fForce * dt;
  susp.frontComp = clamp(susp.frontComp + susp.frontVel * dt, -10, 14);
}

export function stepWheelieKinematics(
  wheelAngle: number,
  angularVel: number,
  stoppieAngle: number,
  speed: number,
  stoppieActive: boolean,
  input: InputState,
  bike: BikeSpec,
  dt: number,
): { wheelAngle: number; angularVel: number; isScraping: boolean; loopedOut: boolean } {
  let torque = 0;
  const nosedown = stoppieAngle > 0.05;

  if (input.gas && speed > 160 && !nosedown && !stoppieActive) {
    torque += bike.gasLiftTorque * 0.62;
  }
  if (input.leanBack && !nosedown && !stoppieActive) {
    torque += bike.leanBackTorque;
  }
  if (input.leanForward) {
    torque -= bike.leanFwdTorque;
  }
  if (input.brake && wheelAngle > 0.05) {
    torque -= bike.brakeDropTorque;
  }

  let nextAngle = wheelAngle;
  let nextVel = angularVel;

  if (nextAngle > 0.02) {
    torque -= PHYSICS.gravityTorque * Math.sin(nextAngle);
  } else if (nextAngle <= 0.01 && torque < 0) {
    nextAngle = 0;
    nextVel = Math.max(0, nextVel);
    torque = 0;
  }

  const isScraping = nextAngle >= PHYSICS.scrapeMin && nextAngle <= PHYSICS.scrapeMax;
  if (isScraping) {
    torque -= 1.05;
  }

  nextVel += torque * dt;
  nextVel *= Math.exp(-PHYSICS.angularDamping * dt);
  nextAngle += nextVel * dt;

  if (nextAngle < 0) {
    nextAngle = 0;
    if (nextVel < 0) nextVel = 0;
  }

  return {
    wheelAngle: nextAngle,
    angularVel: nextVel,
    isScraping,
    loopedOut: nextAngle > PHYSICS.loopOutAngle,
  };
}
