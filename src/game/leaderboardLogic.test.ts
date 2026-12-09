import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampScore,
  extractGlobalRowsForFilter,
  isValidGlobalRecordPayload,
  mergePersonalBest,
  sanitizeRiderName,
} from './leaderboardLogic';
import type { GlobalLeaderboardRecord } from './types';

test('sanitizeRiderName strips unsafe chars, clamps to 14 chars, and defaults empty', () => {
  assert.equal(sanitizeRiderName('  <Alex>  '), 'Alex');
  assert.equal(sanitizeRiderName(''), 'RIDER');
  assert.equal(sanitizeRiderName('SuperLongRiderName123'), 'SuperLongRider');
});

test('mergePersonalBest creates a valid record and preserves monotonic highs across maps', () => {
  const first = mergePersonalBest(null, 'uid_abc_123', {
    name: 'Giorgi',
    score: 4200,
    bike: 'E-BIKE (SLATE)',
    map: 'AUTUMN',
    bestWheelieTime: 5.4,
  });

  assert.equal(first.improved, true);
  assert.equal(first.isNew, true);
  assert.equal(first.record.score, 4200);
  assert.equal(first.record.autumnScore, 4200);
  assert.equal(first.record.snowScore, 0);
  assert.equal(isValidGlobalRecordPayload(first.record), true);

  // Lower score on same map should not regress overall or map score
  const lower = mergePersonalBest(first.record, 'uid_abc_123', {
    name: 'Giorgi',
    score: 1500,
    bike: 'SUR-RON',
    map: 'AUTUMN',
    bestWheelieTime: 2.1,
  });
  assert.equal(lower.improved, false);
  assert.equal(lower.record.score, 4200);
  assert.equal(lower.record.autumnScore, 4200);

  // Higher score on STUNT PARK updates stuntParkScore and overall score
  const higherStunt = mergePersonalBest(lower.record, 'uid_abc_123', {
    name: 'Giorgi',
    score: 8900,
    bike: 'STARK VARG',
    map: 'STUNT PARK',
    bestWheelieTime: 8.2,
  });
  assert.equal(higherStunt.improved, true);
  assert.equal(higherStunt.record.score, 8900);
  assert.equal(higherStunt.record.map, 'STUNT PARK');
  assert.equal(higherStunt.record.stuntParkScore, 8900);
  assert.equal(higherStunt.record.autumnScore, 4200);
});

test('extractGlobalRowsForFilter sorts descending and filters per map', () => {
  const records: GlobalLeaderboardRecord[] = [
    {
      uid: 'u1',
      name: 'Alice',
      score: 10000,
      bike: 'SUR-RON',
      map: 'SNOW',
      bestWheelieTime: 10,
      autumnScore: 1200,
      autumnBike: 'E-BIKE (SLATE)',
      snowScore: 10000,
      snowBike: 'SUR-RON',
      desertScore: 0,
      desertBike: '',
      nightScore: 0,
      nightBike: '',
      stuntParkScore: 0,
      stuntParkBike: '',
    },
    {
      uid: 'u2',
      name: 'Bob',
      score: 6500,
      bike: '250cc DIRT BIKE',
      map: 'AUTUMN',
      bestWheelieTime: 7,
      autumnScore: 6500,
      autumnBike: '250cc DIRT BIKE',
      snowScore: 2000,
      snowBike: '250cc DIRT BIKE',
      desertScore: 0,
      desertBike: '',
      nightScore: 0,
      nightBike: '',
      stuntParkScore: 0,
      stuntParkBike: '',
    },
  ];

  const all = extractGlobalRowsForFilter(records, 'ALL', 'u2');
  assert.equal(all.length, 2);
  assert.equal(all[0].name, 'Alice');
  assert.equal(all[1].isMine, true);

  const autumn = extractGlobalRowsForFilter(records, 'AUTUMN', 'u2');
  assert.equal(autumn.length, 2);
  assert.equal(autumn[0].name, 'Bob');
  assert.equal(autumn[0].score, 6500);
});

test('clampScore bounds invalid or negative values', () => {
  assert.equal(clampScore(-50), 0);
  assert.equal(clampScore(Number.NaN), 0);
  assert.equal(clampScore(999999999), 100000000);
});
