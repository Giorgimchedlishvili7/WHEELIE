import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  isValidGlobalRecordPayload,
  mergePersonalBest,
  sanitizeRiderName,
  type RunSubmission,
} from './leaderboardLogic';
import type { GlobalLeaderboardRecord, LocalRunEntry, MapName } from './types';

const LOCAL_LB_KEY = 'uwg_leaderboard_v1';
const LOCAL_NAME_KEY = 'uwg_player_name';
const PENDING_RUNS_KEY = 'uwg_pending_global_runs_v1';

function parseGlobalDoc(id: string, data: Record<string, unknown>): GlobalLeaderboardRecord {
  const mapVal = String(data.map || 'AUTUMN') as MapName;
  return {
    uid: String(data.uid || id),
    name: sanitizeRiderName(String(data.name || 'RIDER')),
    score: Math.floor(Number(data.score)) || 0,
    bike: String(data.bike || 'E-BIKE (SLATE)'),
    map: mapVal,
    bestWheelieTime: Number(data.bestWheelieTime) || 0,
    autumnScore: Math.floor(Number(data.autumnScore)) || 0,
    autumnBike: String(data.autumnBike || ''),
    snowScore: Math.floor(Number(data.snowScore)) || 0,
    snowBike: String(data.snowBike || ''),
    desertScore: Math.floor(Number(data.desertScore)) || 0,
    desertBike: String(data.desertBike || ''),
    nightScore: Math.floor(Number(data.nightScore)) || 0,
    nightBike: String(data.nightBike || ''),
    stuntParkScore: Math.floor(Number(data.stuntParkScore)) || 0,
    stuntParkBike: String(data.stuntParkBike || ''),
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export function loadSavedRiderName(): string {
  try {
    return sanitizeRiderName(localStorage.getItem(LOCAL_NAME_KEY));
  } catch {
    return 'RIDER';
  }
}

export function saveRiderName(name: string): string {
  const clean = sanitizeRiderName(name);
  try {
    localStorage.setItem(LOCAL_NAME_KEY, clean);
  } catch {
    // ignore storage errors
  }
  return clean;
}

export function loadLocalRuns(): LocalRunEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_LB_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((e) => e && typeof e.score === 'number')
      .map((e) => ({
        id: String(e.id || Math.random()),
        name: sanitizeRiderName(e.name),
        score: Math.floor(e.score),
        bike: String(e.bike || ''),
        map: (e.map || 'AUTUMN') as MapName,
        bestWheelieTime: Number(e.bestWheelieTime) || 0,
        t: Number(e.t) || 0,
      }));
  } catch {
    return [];
  }
}

export function saveLocalRuns(entries: LocalRunEntry[]): void {
  try {
    localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
}

export function loadPendingRuns(): RunSubmission[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PENDING_RUNS_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function savePendingRuns(runs: RunSubmission[]): void {
  try {
    localStorage.setItem(PENDING_RUNS_KEY, JSON.stringify(runs.slice(-20)));
  } catch {
    // ignore
  }
}

export async function signInWithGoogleForLeaderboard(): Promise<User | null> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  } catch (err) {
    console.warn('Google sign-in cancelled or failed:', err);
    return null;
  }
}

export async function signOutFromLeaderboard(): Promise<void> {
  try {
    await signOut(auth);
  } catch (err) {
    console.warn('Sign out failed:', err);
  }
}

export function subscribeGlobalLeaderboard(
  onUpdate: (records: GlobalLeaderboardRecord[]) => void,
  onStatusChange?: (live: boolean, errorMessage?: string) => void,
): Unsubscribe {
  const path = 'leaderboard';
  const q = query(collection(db, path), orderBy('score', 'desc'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .filter((d) => d.exists())
        .map((d) => parseGlobalDoc(d.id, d.data() as Record<string, unknown>));
      onUpdate(list);
      onStatusChange?.(true);
    },
    (error) => {
      onStatusChange?.(false, error.message);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Caught after structured logging so UI can remain resilient
      }
    },
  );
}

export async function fetchMapTopRecords(mapName: MapName): Promise<GlobalLeaderboardRecord[]> {
  const fieldByMap: Record<MapName, string> = {
    AUTUMN: 'autumnScore',
    SNOW: 'snowScore',
    'SNOW VILLAGE': 'snowScore',
    DESERT: 'desertScore',
    NIGHT: 'nightScore',
    'STUNT PARK': 'stuntParkScore',
  };
  const path = 'leaderboard';
  try {
    const q = query(collection(db, path), orderBy(fieldByMap[mapName], 'desc'), limit(15));
    const snap = await getDocs(q);
    return snap.docs
      .filter((d) => d.exists())
      .map((d) => parseGlobalDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch {
      return [];
    }
  }
}

export async function syncRunToGlobalLeaderboard(
  user: User,
  runs: RunSubmission[],
): Promise<GlobalLeaderboardRecord | null> {
  if (!user || !user.uid || runs.length === 0) return null;
  const docPath = `leaderboard/${user.uid}`;
  const ref = doc(db, 'leaderboard', user.uid);

  let existing: GlobalLeaderboardRecord | null = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      existing = parseGlobalDoc(snap.id, snap.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  let working = existing;
  let anyImproved = false;
  let createdNew = false;

  for (const run of runs) {
    const merged = mergePersonalBest(working, user.uid, run);
    working = merged.record;
    if (merged.improved) anyImproved = true;
    if (merged.isNew) createdNew = true;
  }

  if (!working || !anyImproved) return working;
  if (!isValidGlobalRecordPayload(working)) return working;

  try {
    if (createdNew || !existing) {
      await setDoc(ref, {
        ...working,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: working.name,
        score: working.score,
        bike: working.bike,
        map: working.map,
        bestWheelieTime: working.bestWheelieTime,
        autumnScore: working.autumnScore,
        autumnBike: working.autumnBike,
        snowScore: working.snowScore,
        snowBike: working.snowBike,
        desertScore: working.desertScore,
        desertBike: working.desertBike,
        nightScore: working.nightScore,
        nightBike: working.nightBike,
        stuntParkScore: working.stuntParkScore,
        stuntParkBike: working.stuntParkBike,
        updatedAt: serverTimestamp(),
      });
    }
    return working;
  } catch (error) {
    handleFirestoreError(error, createdNew ? OperationType.CREATE : OperationType.UPDATE, docPath);
  }
}

export async function renameGlobalRider(user: User, newName: string): Promise<void> {
  if (!user || !user.uid) return;
  const clean = sanitizeRiderName(newName);
  const docPath = `leaderboard/${user.uid}`;
  const ref = doc(db, 'leaderboard', user.uid);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      name: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    } catch {
      // Logged with structured context
    }
  }
}

export function subscribeAuth(cb: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, cb);
}
