import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIKES,
  CHIBATTERY_MAX_MPH,
  CHIBATTERY_MAX_SPEED,
  CUSTOM_COLORS,
  SECRET_GOLF_CART,
  SECRET_MTB_BIKE,
  SECRET_SNOW_MAP,
  TRICKS,
} from './config';
import {
  computeDisplayMph,
  courseHeightAt,
  getEffectiveSpeedLimits,
  STUNT_PARK_MAX_MPH,
  STUNT_PARK_MAX_SPEED,
  stepSuspensionSpring,
  stepWheelieKinematics,
  supportsChiBattery,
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

test('ChiBattery is blocked on gas dirt bikes and boosts electric bikes to 400 MPH', () => {
  const crf = BIKES.find((b) => b.id === 'dirtbike')!;
  const kawi = BIKES.find((b) => b.id === 'kawasaki')!;
  const slate = BIKES.find((b) => b.id === 'slate_ebike')!;
  const surron = BIKES.find((b) => b.id === 'surron')!;

  assert.equal(supportsChiBattery(crf), false);
  assert.equal(supportsChiBattery(kawi), false);
  assert.equal(supportsChiBattery(slate), true);
  assert.equal(supportsChiBattery(surron), true);
  assert.equal(supportsChiBattery(SECRET_GOLF_CART), true);

  // Gas dirt bikes stay stock even if flag is passed
  assert.equal(getEffectiveSpeedLimits(crf, false, true).maxMph, crf.maxMph);
  assert.equal(getEffectiveSpeedLimits(kawi, false, true).maxMph, kawi.maxMph);

  // Electric bikes boost to 400 MPH on normal tracks
  const boosted = getEffectiveSpeedLimits(slate, false, true);
  assert.equal(boosted.maxMph, CHIBATTERY_MAX_MPH);
  assert.equal(boosted.maxSpeed, CHIBATTERY_MAX_SPEED);

  // Golf Cart keeps its 600 MPH even with ChiBattery
  assert.equal(getEffectiveSpeedLimits(SECRET_GOLF_CART, false, true).maxMph, 600);

  // Stunt Park remains capped at 50 MPH even with ChiBattery
  assert.equal(getEffectiveSpeedLimits(slate, true, true).maxMph, STUNT_PARK_MAX_MPH);
});

test('Customization colors cost $200,000, NO HAND/DOUBLE removed, and tricks 1-4 include key 3 Foot Drag', () => {
  assert.ok(CUSTOM_COLORS.length >= 6);
  for (const col of CUSTOM_COLORS) {
    assert.equal(col.price, 200000);
  }
  assert.equal(TRICKS[1].name, 'SEAT STAND');
  assert.equal(TRICKS[2].name, 'HAND DRAG');
  assert.equal(TRICKS[3].name, 'FOOT DRAG');
  assert.equal(TRICKS[3].p.foot, 1);
  assert.equal(TRICKS[4].name, 'SUPERMAN');
  assert.equal(TRICKS[5], undefined);
  assert.equal(TRICKS[6], undefined);
  const trickNames = Object.values(TRICKS).map((t) => t.name);
  assert.equal(trickNames.includes('NO HANDER'), false);
  assert.equal(trickNames.includes('DOUBLE DRAG'), false);
  assert.equal(SECRET_SNOW_MAP.name, 'SNOW VILLAGE');
  assert.equal(SECRET_SNOW_MAP.snowVillage, true);
});
