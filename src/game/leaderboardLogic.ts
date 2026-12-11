import { ALLOWED_MAP_NAMES } from './config';
import type { DisplayLeaderboardRow, GlobalLeaderboardRecord, MapName } from './types';

export const RIDER_NAME_MAX_LEN = 14;
export const BIKE_NAME_MAX_LEN = 32;
export const SCORE_MAX_VAL = 100000000;
export const LEADERBOARD_LIMIT = 10;

export function sanitizeRiderName(raw: string | null | undefined): string {
  const cleaned = String(raw || '')
    .replace(/[<>&"'/\\]/g, '')
    .trim()
    .slice(0, RIDER_NAME_MAX_LEN);
  return cleaned || 'RIDER';
}

export function sanitizeBikeName(raw: string | null | undefined): string {
  const cleaned = String(raw || '').trim().slice(0, BIKE_NAME_MAX_LEN);
  return cleaned || 'E-BIKE (SLATE)';
}

export function sanitizeMapName(raw: string | null | undefined): MapName {
  const candidate = String(raw || '').trim().toUpperCase() as MapName;
  if (candidate === 'SNOW VILLAGE') return 'SNOW';
  return ALLOWED_MAP_NAMES.includes(candidate) ? candidate : 'AUTUMN';
}

export function clampScore(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(SCORE_MAX_VAL, Math.floor(val)));
}

export function clampWheelieTime(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(86400, Math.round(val * 100) / 100));
}

export interface RunSubmission {
  score: number;
  bike: string;
  map: MapName;
  bestWheelieTime: number;
  name: string;
}

export function createEmptyGlobalRecord(uid: string, name: string, fallbackMap: MapName, fallbackBike: string): GlobalLeaderboardRecord {
  return {
    uid,
    name: sanitizeRiderName(name),
    score: 0,
    bike: sanitizeBikeName(fallbackBike),
    map: sanitizeMapName(fallbackMap),
    bestWheelieTime: 0,
    autumnScore: 0,
    autumnBike: '',
    snowScore: 0,
    snowBike: '',
    desertScore: 0,
    desertBike: '',
    nightScore: 0,
    nightBike: '',
    stuntParkScore: 0,
    stuntParkBike: '',
  };
}

export function mergePersonalBest(
  existing: GlobalLeaderboardRecord | null | undefined,
  uid: string,
  run: RunSubmission,
): { record: GlobalLeaderboardRecord; improved: boolean; isNew: boolean } {
  const safeScore = clampScore(run.score);
  const safeBike = sanitizeBikeName(run.bike);
  const safeMap = sanitizeMapName(run.map);
  const safeName = sanitizeRiderName(run.name);
  const safeTime = clampWheelieTime(run.bestWheelieTime);

  const isNew = !existing;
  const base: GlobalLeaderboardRecord = existing
    ? { ...existing, name: safeName }
    : createEmptyGlobalRecord(uid, safeName, safeMap, safeBike);

  let improved = isNew;

  if (safeScore > base.score) {
    base.score = safeScore;
    base.bike = safeBike;
    base.map = safeMap;
    improved = true;
  }

  if (safeTime > base.bestWheelieTime) {
    base.bestWheelieTime = safeTime;
    improved = true;
  }

  const mapFieldPairs: Record<MapName, { scoreKey: keyof GlobalLeaderboardRecord; bikeKey: keyof GlobalLeaderboardRecord }> = {
    AUTUMN: { scoreKey: 'autumnScore', bikeKey: 'autumnBike' },
    SNOW: { scoreKey: 'snowScore', bikeKey: 'snowBike' },
    'SNOW VILLAGE': { scoreKey: 'snowScore', bikeKey: 'snowBike' },
    DESERT: { scoreKey: 'desertScore', bikeKey: 'desertBike' },
    NIGHT: { scoreKey: 'nightScore', bikeKey: 'nightBike' },
    'STUNT PARK': { scoreKey: 'stuntParkScore', bikeKey: 'stuntParkBike' },
  };

  const pair = mapFieldPairs[safeMap];
  const prevMapScore = Number(base[pair.scoreKey]) || 0;
  if (safeScore > prevMapScore) {
    (base[pair.scoreKey] as number) = safeScore;
    (base[pair.bikeKey] as string) = safeBike;
    improved = true;
  }

  if (existing && existing.name !== safeName) {
    improved = true;
  }

  return { record: base, improved, isNew };
}

export function extractGlobalRowsForFilter(
  records: GlobalLeaderboardRecord[],
  filter: 'ALL' | MapName,
  currentUid: string | null,
): DisplayLeaderboardRow[] {
  const rows: DisplayLeaderboardRow[] = [];

  for (const r of records) {
    if (filter === 'ALL') {
      if (r.score > 0) {
        rows.push({
          id: r.uid,
          name: r.name,
          score: r.score,
          bike: r.bike,
          map: r.map,
          isMine: !!currentUid && r.uid === currentUid,
        });
      }
      continue;
    }

    let mapScore = 0;
    let mapBike = '';
    switch (filter) {
      case 'AUTUMN':
        mapScore = r.autumnScore;
        mapBike = r.autumnBike;
        break;
      case 'SNOW':
      case 'SNOW VILLAGE':
        mapScore = r.snowScore;
        mapBike = r.snowBike;
        break;
      case 'DESERT':
        mapScore = r.desertScore;
        mapBike = r.desertBike;
        break;
      case 'NIGHT':
        mapScore = r.nightScore;
        mapBike = r.nightBike;
        break;
      case 'STUNT PARK':
        mapScore = r.stuntParkScore;
        mapBike = r.stuntParkBike;
        break;
    }

    if (mapScore > 0) {
      rows.push({
        id: r.uid,
        name: r.name,
        score: mapScore,
        bike: mapBike || r.bike,
        map: filter,
        isMine: !!currentUid && r.uid === currentUid,
      });
    }
  }

  rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return rows.slice(0, LEADERBOARD_LIMIT);
}

export function isValidGlobalRecordPayload(record: GlobalLeaderboardRecord): boolean {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(record.uid)) return false;
  if (record.name.length < 1 || record.name.length > RIDER_NAME_MAX_LEN) return false;
  if (record.bike.length < 1 || record.bike.length > BIKE_NAME_MAX_LEN) return false;
  if (!ALLOWED_MAP_NAMES.includes(record.map)) return false;
  if (!Number.isInteger(record.score) || record.score < 0 || record.score > SCORE_MAX_VAL) return false;
  return true;
}
