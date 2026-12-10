import test from 'node:test';
import assert from 'node:assert/strict';
import { BIKES, SECRET_GOLF_CART, SECRET_MTB_BIKE } from './config';
import {
  computeDisplayMph,
  courseHeightAt,
  getEffectiveSpeedLimits,
  STUNT_PARK_MAX_MPH,
  STUNT_PARK_MAX_SPEED,
  stepSuspensionSpring,
  stepWheelieKinematics,
} from './physics';

test('stepSuspensionSpring compresses and settles smoothly without NaN', () => {
  const susp = { rearComp: 0, rearVel: 0, frontComp: 0, frontVel: 0 };
  for (let i = 0; i < 60; i++) {
    stepSuspensionSpring(susp, 8, -4, 1 / 60);
  }
  assert.ok(susp.rearComp > 5 && susp.rearComp <= 14);
  assert.ok(susp.frontComp < -2 && susp.frontComp >= -10);
});

test('stepWheelieKinematics lifts bike on leanBack and triggers loopOut past max angle', () => {
  const bike = BIKES[0];
  let angle = 0;
  let vel = 0;
  for (let i = 0; i < 20; i++) {
    const res = stepWheelieKinematics(
      angle,
      vel,
      0,
      800,
      false,
      { gas: true, brake: false, leanBack: true, leanForward: false, stoppie: false },
      bike,
      1 / 60,
    );
    angle = res.wheelAngle;
    vel = res.angularVel;
  }
  assert.ok(angle > 0.25, 'Expected wheel angle to lift during gas + leanBack');

  const crashed = stepWheelieKinematics(
    1.95,
    1.0,
    0,
    800,
    false,
    { gas: false, brake: false, leanBack: true, leanForward: false, stoppie: false },
    bike,
    1 / 60,
  );
  assert.equal(crashed.loopedOut, true);
});

test('courseHeightAt linearly interpolates ramp slopes accurately', () => {
  const pts: [number, number][] = [
    [0, 0],
    [100, 0],
    [200, 100],
    [250, 0],
  ];
  assert.equal(courseHeightAt(pts, 50), 0);
  assert.equal(courseHeightAt(pts, 150), 50);
  assert.equal(courseHeightAt(pts, 200), 100);
});

test('getEffectiveSpeedLimits enforces 50 MPH on Stunt Park for all bikes and preserves bike speeds elsewhere', () => {
  const allBikes = [...BIKES, SECRET_MTB_BIKE, SECRET_GOLF_CART];
  assert.equal(SECRET_GOLF_CART.maxMph, 600);
  for (const bike of allBikes) {
    const stuntLimits = getEffectiveSpeedLimits(bike, true);
    assert.equal(stuntLimits.maxMph, STUNT_PARK_MAX_MPH);
    assert.equal(stuntLimits.maxSpeed, STUNT_PARK_MAX_SPEED);
    assert.equal(computeDisplayMph(stuntLimits.maxSpeed, stuntLimits.maxSpeed, stuntLimits.maxMph), 50);

    const normalLimits = getEffectiveSpeedLimits(bike, false);
    assert.equal(normalLimits.maxMph, bike.maxMph);
    assert.equal(normalLimits.maxSpeed, bike.maxSpeed);
    assert.equal(computeDisplayMph(normalLimits.maxSpeed, normalLimits.maxSpeed, normalLimits.maxMph), bike.maxMph);
  }
});
