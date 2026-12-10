import {
  CHIBATTERY_ACCEL,
  CHIBATTERY_MAX_MPH,
  CHIBATTERY_MAX_SPEED,
  PHYSICS,
} from './config';
import type { BikeSpec, InputState, SuspensionState } from './types';

export const TAU = Math.PI * 2;
export const STUNT_PARK_MAX_MPH = 50;
export const STUNT_PARK_MAX_SPEED = 900;

export function supportsChiBattery(bike: Pick<BikeSpec, 'soundType' | 'hasExhaust'>): boolean {
  return bike.soundType !== 'gas' && !bike.hasExhaust;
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
