import type { User } from 'firebase/auth';
import { Globe, LogIn, MapPin, Palette, Pause, Shield, ShoppingBag, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CodesListModal } from './components/CodesListModal';
import { CustomizeModal } from './components/CustomizeModal';
import { LeaderboardModal, type LeaderboardFilter } from './components/LeaderboardModal';
import { ModMenuModal } from './components/ModMenuModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { PasswordModal } from './components/PasswordModal';
import { ShopModal } from './components/ShopModal';
import {
  drawRearWheelForBike,
  getBikeTailTip,
  renderBikeAndRider,
} from './game/bikeRenderer';
import {
  BIKES,
  CHIBATTERY_PRICE,
  CUSTOM_COLORS,
  HELMETS,
  MAPS,
  PHYSICS,
  SECRET_GOLF_CART,
  SECRET_MTB_BIKE,
  SECRET_SNOW_MAP,
  TRICKS,
  ZERO_POSE,
} from './game/config';
import {
  extractGlobalRowsForFilter,
  sanitizeRiderName,
  type RunSubmission,
} from './game/leaderboardLogic';
import {
  fetchMapTopRecords,
  loadLocalRuns,
  loadPendingRuns,
  loadSavedRiderName,
  renameGlobalRider,
  saveLocalRuns,
  savePendingRuns,
  saveRiderName,
  signInWithGoogleForLeaderboard,
  signOutFromLeaderboard,
  subscribeAuth,
  subscribeGlobalLeaderboard,
  syncRunToGlobalLeaderboard,
} from './game/leaderboardService';
import { MultiplayerClient } from './game/multiplayer';
import {
  clamp,
  computeDisplayMph,
  courseHeightAt,
  getEffectiveSpeedLimits,
  getUnlockedTimedMilestones,
  stepSuspensionSpring,
  stepWheelieKinematics,
  supportsChiBattery,
  TAU,
  wrapAngle,
} from './game/physics';
import {
  drawBalanceAndTimerFx,
  drawContactShadow,
  drawScenery,
  drawStuntScenery,
} from './game/sceneryRenderer';
import { SoundEngine } from './game/soundEngine';
import type {
  BikeSpec,
  DisplayLeaderboardRow,
  FloatingText,
  GameMode,
  GlobalLeaderboardRecord,
  InputState,
  LocalRunEntry,
  MapName,
  MapTheme,
  Particle,
  PlacedSticker,
  RemotePlayerPacket,
  RiderPose,
  ShopState,
  StuntState,
  SuspensionState,
} from './game/types';

const STORAGE_HS_KEY = 'dirtbike_wheelie_highscore_v1';
const STORAGE_SAVE_KEY = 'uwg_save';
const STORAGE_MP_NAME_KEY = 'uwg_mp_name';

function createInitialStunt(origin: number): StuntState {
  return {
    origin,
    y: 0,
    vy: 0,
    rot: 0,
    rotVel: 0,
    rot0: 0,
    air: false,
    airT: 0,
    maxH: 0,
    trickT: 0,
    camH: 0,
    combo: 0,
    end: 1500,
    grace: 0,
    pts: [
      [0, 0],
      [1500, 0],
    ],
    pads: [],
  };
}

function loadShopState(): ShopState {
  try {
    const sv = JSON.parse(localStorage.getItem(STORAGE_SAVE_KEY) || '{}');
    const parseStringRecord = (obj: unknown): Record<string, string> => {
      const out: Record<string, string> = {};
      if (obj && typeof obj === 'object') {
        for (const [k, v] of Object.entries(obj)) {
          if (typeof v === 'string') out[k] = v;
        }
      }
      return out;
    };
    const colorsOwned: Record<string, string[]> = {};
    if (sv.colorsOwned && typeof sv.colorsOwned === 'object') {
      for (const [k, v] of Object.entries(sv.colorsOwned)) {
        if (Array.isArray(v)) colorsOwned[k] = v.filter((x): x is string => typeof x === 'string');
      }
    }
    const stickers: Record<string, PlacedSticker[]> = {};
    if (sv.stickers && typeof sv.stickers === 'object') {
      for (const [k, v] of Object.entries(sv.stickers)) {
        if (Array.isArray(v)) {
          stickers[k] = v.filter((st): st is PlacedSticker => !!st && typeof st === 'object' && typeof (st as { uid?: unknown }).uid === 'string');
        }
      }
    }
    return {
      money: Number(sv.money) || 0,
      owned: Array.isArray(sv.owned) ? sv.owned : [],
      inf: !!sv.inf,
      moneyDisabled: !!sv.moneyDisabled,
      modUnlocked: !!sv.modUnlocked,
      secret: !!sv.secret,
      golf: !!sv.golf,
      secretSnowMap: !!sv.secretSnowMap,
      shown: Math.floor(Number(sv.money) || 0),
      chiBatteryOwned: Array.isArray(sv.chiBatteryOwned) ? sv.chiBatteryOwned : [],
      chiBatteryEquipped: Array.isArray(sv.chiBatteryEquipped) ? sv.chiBatteryEquipped : [],
      colorsOwned,
      colorEquipped: parseStringRecord(sv.colorEquipped),
      playSeconds: Math.max(0, Number(sv.playSeconds) || 0),
      timedUnlocked: Array.isArray(sv.timedUnlocked) ? sv.timedUnlocked.filter((x: unknown): x is string => typeof x === 'string') : [],
      gutsSeatEquipped: Array.isArray(sv.gutsSeatEquipped) ? sv.gutsSeatEquipped.filter((x: unknown): x is string => typeof x === 'string') : [],
      seatBaseColor: parseStringRecord(sv.seatBaseColor),
      seatRibColor: parseStringRecord(sv.seatRibColor),
      stickers,
    };
  } catch {
    return {
      money: 0,
      owned: [],
      inf: false,
      moneyDisabled: false,
      modUnlocked: false,
      secret: false,
      golf: false,
      secretSnowMap: false,
      shown: 0,
      chiBatteryOwned: [],
      chiBatteryEquipped: [],
      colorsOwned: {},
      colorEquipped: {},
      playSeconds: 0,
      timedUnlocked: [],
      gutsSeatEquipped: [],
      seatBaseColor: {},
      seatRibColor: {},
      stickers: {},
    };
  }
}

export default function App() {
  // Canvas & high-frequency DOM refs (never trigger 60Hz React renders)
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hudHighScoreRef = useRef<HTMLDivElement>(null);
  const hudMultiplierRef = useRef<HTMLSpanElement>(null);
  const hudCurrentScoreRef = useRef<HTMLDivElement>(null);
  const hudMphRef = useRef<HTMLSpanElement>(null);
  const statusToastRef = useRef<HTMLDivElement>(null);
  const btnShopRef = useRef<HTMLSpanElement>(null);

  // Initial saved shop + secret + timed bikes
  const initialShop = useMemo(() => loadShopState(), []);
  const initialTimed = useMemo(() => getUnlockedTimedMilestones(initialShop.playSeconds), [initialShop.playSeconds]);
  const [bikes, setBikes] = useState<BikeSpec[]>(() => {
    const base: BikeSpec[] = [
      ...BIKES,
      ...(initialShop.secret ? [SECRET_MTB_BIKE] : []),
      ...(initialShop.golf ? [SECRET_GOLF_CART] : []),
    ];
    for (const m of initialTimed) {
      if (!base.some((b) => b.id === m.bike.id)) base.push(m.bike);
    }
    return base;
  });
  const bikesRef = useRef<BikeSpec[]>(bikes);
  bikesRef.current = bikes;

  const shopRef = useRef<ShopState>(initialShop);

  // React UI state (only discrete modal / mode / auth transitions)
  const [mode, setMode] = useState<GameMode>('START');
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentBikeIdx, setCurrentBikeIdx] = useState(0);
  const [mapIdx, setMapIdx] = useState(0);
  const [crashInfo, setCrashInfo] = useState<{
    reason: string;
    finalScore: number;
    highScore: number;
    bestTime: number;
    globalRank: number;
    mapName: MapName;
  } | null>(null);

  const availableMaps = MAPS;
  const mapsRef = useRef<MapTheme[]>(MAPS);
  mapsRef.current = availableMaps;

  // Modals & customization refresh tick
  const [shopOpen, setShopOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customVersion, setCustomVersion] = useState(0);
  const [lbOpen, setLbOpen] = useState(false);
  const [mpOpen, setMpOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [codesListOpen, setCodesListOpen] = useState(false);
  const [modOpen, setModOpen] = useState(false);
  const modalOpenRef = useRef(false);
  const dirtyRenderRef = useRef(true);
  const ensureLoopRef = useRef<(() => void) | null>(null);
  modalOpenRef.current = shopOpen || customOpen || lbOpen || mpOpen || pwOpen || codesListOpen || modOpen;

  // Leaderboard & Firebase state
  const [lbFilter, setLbFilter] = useState<LeaderboardFilter>('ALL');
  const [riderName, setRiderName] = useState<string>(() => loadSavedRiderName());
  const riderNameRef = useRef(riderName);
  riderNameRef.current = riderName;

  const [authUser, setAuthUser] = useState<User | null>(null);
  const authUserRef = useRef<User | null>(null);
  authUserRef.current = authUser;

  const [globalRecords, setGlobalRecords] = useState<GlobalLeaderboardRecord[]>([]);
  const [mapSpecificRecords, setMapSpecificRecords] = useState<GlobalLeaderboardRecord[] | null>(null);
  const [globalLive, setGlobalLive] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [pendingRuns, setPendingRuns] = useState<RunSubmission[]>(() => loadPendingRuns());
  const pendingRunsRef = useRef(pendingRuns);
  pendingRunsRef.current = pendingRuns;

  const [localRuns, setLocalRuns] = useState<LocalRunEntry[]>(() => loadLocalRuns());
  const localRunsRef = useRef(localRuns);
  localRunsRef.current = localRuns;

  // Multiplayer UI state
  const [mpJoinCode, setMpJoinCode] = useState('');
  const [mpName, setMpName] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_MP_NAME_KEY) || loadSavedRiderName();
    } catch {
      return 'RIDER';
    }
  });
  const [mpTick, setMpTick] = useState(0);

  // Sound engine
  const soundRef = useRef<SoundEngine | null>(null);
  if (!soundRef.current) {
    soundRef.current = new SoundEngine();
  }

  // Mutable 60fps Simulation State
  const simRef = useRef({
    mode: 'START' as GameMode,
    paused: false,
    bikeIndex: 0,
    mapIndex: 0,
    helmet: 4,
    normalRider: false,
    speed: 0,
    mph: 0,
    wheelAngle: 0,
    angularVel: 0,
    stoppieAngle: 0,
    stoppieVel: 0,
    stoppieTime: 0,
    rearWheelRot: 0,
    frontWheelRot: 0,
    worldX: 0,
    currentScore: 0,
    multiplier: 1,
    wheelieTime: 0,
    sweetSpotTime: 0,
    bestTime: 0,
    lastMs: 0,
    zoom: 1,
    shakeTime: 0,
    highScore: (() => {
      try {
        return parseInt(localStorage.getItem(STORAGE_HS_KEY) || '0', 10) || 0;
      } catch {
        return 0;
      }
    })(),
    pose: { ...ZERO_POSE } as RiderPose,
    heldTricks: [] as number[],
    trickId: 0,
    lastActiveTrick: 0,
    trickChainCount: 0,
    lastChainTrick: 0,
    suspension: { rearComp: 0, rearVel: 0, frontComp: 0, frontVel: 0 } as SuspensionState,
    stunt: createInitialStunt(0),
    particles: [] as Particle[],
    floatingTexts: [] as FloatingText[],
    input: {
      gas: false,
      brake: false,
      leanBack: false,
      leanForward: false,
      stoppie: false,
    } as InputState,
    keyHeld: { s: false, shift: false },
  });

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string, colorClass = 'text-amber-300') => {
    const el = statusToastRef.current;
    if (!el) return;
    el.textContent = msg;
    el.className = `mt-2 px-3 py-1 rounded-full bg-stone-950/85 ${colorClass} text-xs sm:text-sm font-extrabold tracking-wider opacity-100 transition-opacity duration-150`;
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      if (statusToastRef.current) {
        statusToastRef.current.classList.remove('opacity-100');
        statusToastRef.current.classList.add('opacity-0');
      }
    }, 950);
  }, []);

  const updateShopButtonText = useCallback(() => {
    const s = shopRef.current;
    s.shown = Math.floor(s.money);
    if (btnShopRef.current) {
      btnShopRef.current.textContent = s.moneyDisabled
        ? 'Shop OFF'
        : `Shop $${s.inf ? '∞' : s.shown}`;
    }
  }, []);

  const persistShop = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_SAVE_KEY, JSON.stringify(shopRef.current));
    } catch {
      // ignore
    }
  }, []);

  // Sync body[data-state] for accessibility & testing and trigger immediate canvas refresh on UI/custom changes
  useEffect(() => {
    dirtyRenderRef.current = true;
    ensureLoopRef.current?.();
    if (paused) document.body.dataset.state = 'paused';
    else if (mode === 'START') document.body.dataset.state = 'title';
    else if (mode === 'PLAYING') document.body.dataset.state = 'playing';
    else document.body.dataset.state = 'gameover';
  }, [mode, paused, customVersion, currentBikeIdx, mapIdx, shopOpen, customOpen, lbOpen, mpOpen, pwOpen, codesListOpen, modOpen]);

  // Multiplayer client instance
  const mpRef = useRef<MultiplayerClient | null>(null);
  if (!mpRef.current) {
    mpRef.current = new MultiplayerClient({
      initialName: mpName,
      getLocalSnapshot: () => {
        const s = simRef.current;
        const b = bikesRef.current[s.bikeIndex] || bikesRef.current[0];
        return {
          playerName: mpName,
          bikeIndex: s.bikeIndex,
          bikeId: b.id,
          helmet: s.helmet,
          trickId: s.trickId,
          worldX: s.worldX,
          speed: s.speed,
          mph: s.mph,
          wheelAngle: s.wheelAngle,
          stoppieAngle: s.stoppieAngle,
          normalRider: s.normalRider,
          handDrag: s.pose.hand,
          seatStand: s.pose.fSeat,
          footDrag: s.pose.foot,
          superman: s.pose.superman,
          score: s.currentScore,
          mode: s.mode,
        };
      },
      onUiChange: () => setMpTick((t) => t + 1),
      onToast: showToast,
    });
  }

  // Subscribe to Firebase Auth & Global Leaderboard
  useEffect(() => {
    const unsubLb = subscribeGlobalLeaderboard(
      (records) => setGlobalRecords(records),
      (live, errMsg) => {
        setGlobalLive(live);
        setGlobalError(errMsg || null);
      },
    );

    const unsubAuth = subscribeAuth((user) => {
      setAuthUser(user);
      if (user) {
        let nextName = riderNameRef.current;
        if (nextName === 'RIDER' && user.displayName) {
          nextName = saveRiderName(user.displayName);
          setRiderName(nextName);
        }
        const pending = pendingRunsRef.current;
        if (pending.length > 0) {
          void syncRunToGlobalLeaderboard(user, pending)
            .then(() => {
              savePendingRuns([]);
              setPendingRuns([]);
            })
            .catch(() => {
              // Keep queued if transient offline error
            });
        }
      }
    });

    return () => {
      unsubLb();
      unsubAuth();
    };
  }, []);

  // Fetch per-map global leaderboard when a specific map tab is selected
  useEffect(() => {
    if (!lbOpen || lbFilter === 'ALL' || lbFilter === 'ROOM') {
      setMapSpecificRecords(null);
      return;
    }
    let cancelled = false;
    void fetchMapTopRecords(lbFilter).then((recs) => {
      if (!cancelled) setMapSpecificRecords(recs);
    });
    return () => {
      cancelled = true;
    };
  }, [lbOpen, lbFilter, globalRecords]);

  // Queue + submit score across local & global cross-device leaderboard
  const submitRunScore = useCallback(
    (scoreVal: number, mapName: MapName, bikeName: string, bestWheelieTime: number): number => {
      const score = Math.floor(scoreVal);
      if (score <= 0) return 0;

      const entry: LocalRunEntry = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name: riderNameRef.current,
        score,
        bike: bikeName,
        map: mapName,
        bestWheelieTime,
        t: Date.now(),
      };
      const updatedLocal = [...localRunsRef.current, entry]
        .sort((a, b) => b.score - a.score || a.t - b.t)
        .slice(0, 50);
      setLocalRuns(updatedLocal);
      saveLocalRuns(updatedLocal);

      const submission: RunSubmission = {
        score,
        bike: bikeName,
        map: mapName,
        bestWheelieTime,
        name: riderNameRef.current,
      };

      const user = authUserRef.current;
      if (user) {
        void syncRunToGlobalLeaderboard(user, [submission]).catch(() => {
          const nextPending = [...pendingRunsRef.current, submission];
          savePendingRuns(nextPending);
          setPendingRuns(nextPending);
        });
      } else {
        const nextPending = [...pendingRunsRef.current, submission];
        savePendingRuns(nextPending);
        setPendingRuns(nextPending);
      }

      const pool = globalRecords.length > 0 ? globalRecords : [];
      if (user && pool.length > 0) {
        const rows = extractGlobalRowsForFilter(pool, mapName, user.uid);
        const idx = rows.findIndex((r) => r.id === user.uid);
        if (idx !== -1) return idx + 1;
      }
      const localMapRows = updatedLocal.filter((e) => e.map === mapName);
      const localIdx = localMapRows.findIndex((e) => e.id === entry.id);
      return localIdx >= 0 && localIdx < 10 ? localIdx + 1 : 0;
    },
    [globalRecords],
  );

  // Bike ownership & switching
  const isBikeOwned = useCallback((b: BikeSpec) => {
    return b.price === 0 || shopRef.current.owned.includes(b.id);
  }, []);

  const equipBikeIndex = useCallback(
    (idx: number, playSound = true) => {
      const b = bikesRef.current[idx];
      if (!b) return;
      simRef.current.bikeIndex = idx;
      setCurrentBikeIdx(idx);
      simRef.current.multiplier = Math.max(simRef.current.multiplier, b.baseMultiplier);
      if (hudMultiplierRef.current) hudMultiplierRef.current.textContent = String(simRef.current.multiplier);
      if (playSound) {
        soundRef.current?.init();
        soundRef.current?.playSwitchBlip();
      }
      showToast(`${b.name} EQUIPPED!`, 'text-sky-300');
    },
    [showToast],
  );

  const cycleBike = useCallback(() => {
    const list = bikesRef.current;
    let next = simRef.current.bikeIndex;
    for (let guard = 0; guard < list.length; guard++) {
      next = (next + 1) % list.length;
      if (isBikeOwned(list[next])) break;
    }
    equipBikeIndex(next, true);
  }, [equipBikeIndex, isBikeOwned]);

  // Start / Restart Run
  const startGame = useCallback((fromGesture = true) => {
    if (fromGesture) {
      soundRef.current?.init();
    }
    const s = simRef.current;
    const bike = bikesRef.current[s.bikeIndex] || bikesRef.current[0];

    s.mode = 'PLAYING';
    s.paused = false;
    s.speed = 360;
    s.mph = 18;
    s.wheelAngle = 0;
    s.angularVel = 0;
    s.stoppieAngle = 0;
    s.stoppieVel = 0;
    s.stoppieTime = 0;
    s.currentScore = 0;
    s.multiplier = bike.baseMultiplier;
    s.wheelieTime = 0;
    s.sweetSpotTime = 0;
    s.lastMs = 0;
    s.pose = { ...ZERO_POSE };
    s.heldTricks = [];
    s.trickId = 0;
    s.lastActiveTrick = 0;
    s.trickChainCount = 0;
    s.lastChainTrick = 0;
    s.particles = [];
    s.floatingTexts = [];
    s.shakeTime = 0;
    s.suspension = { rearComp: 0, rearVel: 0, frontComp: 0, frontVel: 0 };
    s.input = { gas: false, brake: false, leanBack: false, leanForward: false, stoppie: false };
    s.keyHeld = { s: false, shift: false };
    if (mapsRef.current[s.mapIndex]?.stunt) {
      s.stunt = createInitialStunt(s.worldX);
    }

    if (hudCurrentScoreRef.current) hudCurrentScoreRef.current.textContent = '0';
    if (hudMultiplierRef.current) hudMultiplierRef.current.textContent = String(s.multiplier);
    if (hudMphRef.current) hudMphRef.current.textContent = String(s.mph);

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    setPaused(false);
    setCrashInfo(null);
    setMode('PLAYING');
    showToast('POP A WHEELIE!', 'text-amber-300');
  }, [showToast]);

  const triggerCrash = useCallback(
    (reason: string) => {
      const s = simRef.current;
      if (s.mode === 'CRASHED') return;
      s.mode = 'CRASHED';
      s.shakeTime = 0.35;
      soundRef.current?.playCrashSound();

      if (s.currentScore > s.highScore) {
        s.highScore = Math.floor(s.currentScore);
        try {
          localStorage.setItem(STORAGE_HS_KEY, String(s.highScore));
        } catch {
          // ignore
        }
        if (hudHighScoreRef.current) {
          hudHighScoreRef.current.textContent = String(s.highScore);
          hudHighScoreRef.current.classList.remove('hs-pop');
          void hudHighScoreRef.current.offsetWidth;
          hudHighScoreRef.current.classList.add('hs-pop');
        }
      }

      persistShop();
      const mapName = (mapsRef.current[s.mapIndex] || mapsRef.current[0]).name;
      const bikeName = (bikesRef.current[s.bikeIndex] || bikesRef.current[0]).name;
      const rank = submitRunScore(s.currentScore, mapName, bikeName, s.bestTime);

      setCrashInfo({
        reason: reason || 'LOOPED OUT!',
        finalScore: Math.floor(s.currentScore),
        highScore: s.highScore,
        bestTime: s.bestTime,
        globalRank: rank,
        mapName,
      });
      setMode('CRASHED');
    },
    [persistShop, submitRunScore],
  );

  const cycleMap = useCallback(() => {
    const s = simRef.current;
    const mapList = mapsRef.current;
    const wasPlaying = s.mode === 'PLAYING';
    if (wasPlaying && s.currentScore > 0) {
      const mapName = (mapList[s.mapIndex] || mapList[0]).name;
      const bikeName = (bikesRef.current[s.bikeIndex] || bikesRef.current[0]).name;
      submitRunScore(s.currentScore, mapName, bikeName, s.bestTime);
    }
    const nextIdx = (s.mapIndex + 1) % mapList.length;
    s.mapIndex = nextIdx;
    setMapIdx(nextIdx);
    s.stunt = createInitialStunt(s.worldX);
    if (mapList[nextIdx]?.stunt) {
      showToast('STUNT PARK (50 MPH LIMIT): hit ramps, flip with A/D or SPACE!', 'text-sky-300');
    } else {
      showToast(`MAP: ${mapList[nextIdx].name}`, 'text-amber-300');
    }
    if (wasPlaying) startGame();
  }, [showToast, startGame, submitRunScore]);

  const togglePause = useCallback(
    (force?: boolean) => {
      const s = simRef.current;
      if (s.mode !== 'PLAYING' && !s.paused) return;
      const next = typeof force === 'boolean' ? force : !s.paused;
      s.paused = next;
      setPaused(next);
      if (next) {
        const bike = bikesRef.current[s.bikeIndex] || bikesRef.current[0];
        soundRef.current?.updateEngine(0, false, bike.soundType);
      }
    },
    [],
  );

  const toggleMute = useCallback(() => {
    const next = soundRef.current?.toggleMute() ?? false;
    setMuted(next);
  }, []);

  // Store latest callbacks in refs for the isolated canvas/keyboard lifecycle
  const callbacksRef = useRef({
    startGame,
    triggerCrash,
    cycleBike,
    togglePause,
    toggleMute,
    updateShopButtonText,
    showToast,
  });
  callbacksRef.current = {
    startGame,
    triggerCrash,
    cycleBike,
    togglePause,
    toggleMute,
    updateShopButtonText,
    showToast,
  };

  // Support ?autostart=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      startGame(false);
    }
  }, [startGame]);

  // Main Canvas Simulation & Render Loop + Keyboard Listeners (mounted once)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const getRoadSurfaceY = () => Math.round((canvas.clientHeight || window.innerHeight) * 0.78);
    const getBikeAnchorX = () => Math.round((canvas.clientWidth || window.innerWidth) * 0.48);
    const getBikeRoadY = () => {
      const s = simRef.current;
      return mapsRef.current[s.mapIndex]?.stunt ? getRoadSurfaceY() - (s.stunt.y - s.stunt.camH) : getRoadSurfaceY();
    };

    const spawnSmokeOrSpark = (x: number, y: number, type: 'smoke' | 'spark') => {
      const s = simRef.current;
      if (type === 'spark') {
        for (let i = 0; i < 3; i++) {
          s.particles.push({
            x: x + (Math.random() - 0.5) * 8,
            y: y + (Math.random() - 0.5) * 6,
            vx: -s.speed * 0.35 - (Math.random() * 140 + 60),
            vy: -(Math.random() * 160 + 50),
            size: Math.random() * 3.5 + 2,
            alpha: 1,
            decay: 2.4 + Math.random() * 1.2,
            color: Math.random() > 0.4 ? '#facc15' : '#fb923c',
            isSpark: true,
          });
        }
        return;
      }
      s.particles.push({
        x,
        y,
        vx: -s.speed * 0.25 - Math.random() * 40,
        vy: -18 - Math.random() * 28,
        size: Math.random() * 7 + 5,
        alpha: 0.42,
        decay: 0.75 + Math.random() * 0.4,
        color: '#e2e8f0',
        isSpark: false,
      });
    };

    const addFloatingText = (text: string, x: number, y: number, color = '#fbbf24') => {
      simRef.current.floatingTexts.push({ text, x, y, vy: -55, alpha: 1, color });
    };

    const addScore = (n: number) => {
      const s = simRef.current;
      s.currentScore += n;
      if (!shopRef.current.moneyDisabled) {
        shopRef.current.money += n * 0.08;
        if (Math.floor(shopRef.current.money) !== shopRef.current.shown) {
          callbacksRef.current.updateShopButtonText();
        }
      }
      if (hudCurrentScoreRef.current) hudCurrentScoreRef.current.textContent = String(Math.floor(s.currentScore));
      if (Math.floor(s.currentScore) > s.highScore) {
        s.highScore = Math.floor(s.currentScore);
        try {
          localStorage.setItem(STORAGE_HS_KEY, String(s.highScore));
        } catch {
          // ignore
        }
        if (hudHighScoreRef.current) hudHighScoreRef.current.textContent = String(s.highScore);
      }
    };

    const genCourse = (S: StuntState, need: number) => {
      while (S.end < need) {
        const P = S.pts;
        let x = S.end;
        const r = Math.random();
        const flat = (n: number) => {
          x += n;
          P.push([x, 0]);
        };
        const ramp = (L: number, h: number) => {
          x += L;
          P.push([x, h]);
          x += 26;
          P.push([x, 0]);
        };
        const pad = () => {
          S.pads.push([x, x + 420]);
          flat(420);
        };
        flat(450 + Math.random() * 450);
        if (r < 0.2) ramp(260, 90);
        else if (r < 0.4) ramp(380, 170);
        else if (r < 0.55) {
          pad();
          ramp(520, 300);
        } else if (r < 0.7) {
          x += 420;
          P.push([x, 150]);
          x += 520;
          P.push([x, 150]);
          x += 420;
          P.push([x, 0]);
        } else if (r < 0.84) {
          ramp(340, 150);
          flat(700);
          x += 380;
          P.push([x, 110]);
          x += 620;
          P.push([x, 0]);
        } else if (r < 0.93) {
          for (let i = 0; i < 4; i++) {
            x += 180;
            P.push([x, 26]);
            x += 180;
            P.push([x, 0]);
          }
        } else {
          pad();
          const x0 = x;
          for (let k = 1; k <= 8; k++) P.push([x0 + (520 * k) / 8, 330 * Math.pow(k / 8, 2.2)]);
          x = x0 + 520 + 30;
          P.push([x, 0]);
          flat(300);
          x += 420;
          P.push([x, 140]);
          x += 900;
          P.push([x, 0]);
        }
        S.end = x;
      }
    };

    const stuntLand = (S: StuntState, d: number, wb: number, cx: number) => {
      const s = simRef.current;
      const Hr = courseHeightAt(S.pts, d);
      const Hf = courseHeightAt(S.pts, d + wb);
      const sl = Math.asin(clamp((Hf - Hr) / wb, -0.9, 0.9));
      const flips = Math.round((S.rot - sl) / TAU);
      const diff = wrapAngle(S.rot - sl);
      const ad = Math.abs(diff);

      S.air = false;
      S.y = (Hr + Hf) / 2;
      S.vy = 0;
      S.rot = sl;
      S.rotVel = 0;

      // Landing suspension compression punch!
      s.suspension.rearVel += 110;
      s.suspension.frontVel += 120;

      if (ad > (diff > 0 ? 1.4 : 1.05)) {
        callbacksRef.current.triggerCrash(
          ad > 2.2 ? 'WIPED OUT UPSIDE DOWN!' : diff > 0 ? 'LOOPED OUT ON LANDING!' : 'OVER THE BARS ON LANDING!',
        );
        return;
      }
      s.wheelAngle = Math.min(1.5, Math.max(0, diff) * 0.85);
      s.stoppieAngle = Math.min(0.8, Math.max(0, -diff) * 0.7);
      s.angularVel = 0;
      s.stoppieVel = 0;

      const fx = getBikeAnchorX() + cx;
      const fy = getBikeRoadY();
      for (let i = 0; i < 7; i++) spawnSmokeOrSpark(fx + (Math.random() - 0.5) * wb, fy - 4, 'smoke');
      s.shakeTime = Math.max(s.shakeTime, 0.14);

      if (ad > 0.6) {
        s.speed *= 0.72;
        S.combo = 0;
        callbacksRef.current.showToast('SKETCHY LANDING!', 'text-orange-400');
        for (let i = 0; i < 8; i++) spawnSmokeOrSpark(fx, fy - 6, 'spark');
        return;
      }
      if (S.airT < 0.25) return;

      S.combo = Math.min(9, S.combo + 1);
      const nf = Math.abs(flips);
      const names =
        flips > 0
          ? ['BACKFLIP', 'DOUBLE BACKFLIP', 'TRIPLE BACKFLIP', 'QUAD BACKFLIP']
          : ['FRONTFLIP', 'DOUBLE FRONTFLIP', 'TRIPLE FRONTFLIP', 'QUAD FRONTFLIP'];
      const flipPts = nf * nf * (flips > 0 ? 900 : 1200);
      const total = Math.round((S.airT * 160 + S.maxH * 0.8 + flipPts + S.trickT * 350) * S.combo);
      const label = nf
        ? names[Math.min(3, nf - 1)]
        : S.maxH > 300
          ? 'HUGE AIR'
          : S.maxH > 140
            ? 'BIG AIR'
            : 'NICE AIR';
      addScore(total);
      callbacksRef.current.showToast(
        `${label} +${total}${S.combo > 1 ? `  COMBO x${S.combo}` : ''}`,
        nf ? 'text-pink-300' : 'text-sky-300',
      );
      addFloatingText(`+${total}`, getBikeAnchorX() + cx, fy - 160, nf ? '#f9a8d4' : '#7dd3fc');
      soundRef.current?.playBankChime();
    };

    const stuntStep = (dt: number, bike: BikeSpec) => {
      const s = simRef.current;
      const S = s.stunt;
      const sc = bike.scale;
      const wb = bike.wheelbase * sc;
      const cx = wb / 2;
      const G = 1300;
      const n = Math.max(1, Math.ceil(dt / 0.008));
      const sub = dt / n;
      const dEnd = s.worldX - S.origin;
      genCourse(S, dEnd + 7000);

      for (let i = 0; i < n; i++) {
        const d = dEnd - s.speed * dt + s.speed * sub * (i + 1);
        if (!S.air) {
          const Hr = courseHeightAt(S.pts, d);
          const Hf = courseHeightAt(S.pts, d + wb);
          const yT = (Hr + Hf) / 2;
          const sl = Math.asin(clamp((Hf - Hr) / wb, -0.9, 0.9));
          const yb = S.y + S.vy * sub - 0.5 * G * sub * sub;
          if (S.vy > 120 && yb > yT + 0.5 * G * sub * sub + 1.5) {
            S.air = true;
            S.airT = 0;
            S.maxH = 0;
            S.trickT = 0;
            S.grace = Math.min(0.25, wb / s.speed + 0.05);
            S.rot += s.wheelAngle - s.stoppieAngle;
            S.rotVel = s.angularVel - s.stoppieVel;
            S.rot0 = S.rot;
            s.wheelAngle = 0;
            s.angularVel = 0;
            s.stoppieAngle = 0;
            s.stoppieVel = 0;
            s.wheelieTime = 0;
            s.stoppieTime = 0;
            S.vy = Math.min(S.vy, 1150);
            S.y = yb;
            S.vy -= G * sub;
            callbacksRef.current.showToast('AIR! A/D or SPACE to flip', 'text-sky-300');
            continue;
          }
          S.vy = (yT - S.y) / sub;
          S.y = yT;
          S.rot = sl;
          let sp = s.speed - 400 * Math.sin(sl) * sub;
          for (const p of S.pads) if (d >= p[0] && d <= p[1]) sp += 2000 * sub;
          const hasChi = supportsChiBattery(bike) && shopRef.current.chiBatteryEquipped.includes(bike.id);
          const { maxSpeed } = getEffectiveSpeedLimits(bike, true, hasChi);
          s.speed = clamp(sp, 120, maxSpeed);
        } else {
          const back = s.input.leanBack;
          const fwd = s.input.leanForward;
          if (back) S.rotVel += 26 * sub;
          if (fwd) S.rotVel -= 26 * sub;
          S.rotVel = clamp(S.rotVel, -9.5, 9.5);
          if (!back && !fwd) {
            S.rotVel += (16 * wrapAngle(Math.atan2(S.vy, s.speed) - S.rot) - 6.5 * S.rotVel) * sub;
          } else {
            S.rotVel *= Math.exp(-0.35 * sub);
          }
          S.rot += S.rotVel * sub;
          S.vy -= G * sub;
          S.y += S.vy * sub;
          S.airT += sub;
          if (s.trickId) S.trickT += sub;
          S.maxH = Math.max(S.maxH, S.y - courseHeightAt(S.pts, d + cx));
          const sr = Math.sin(S.rot);
          const cr = Math.cos(S.rot);
          const hitR = S.y - cx * sr <= courseHeightAt(S.pts, d + cx - cx * cr);
          const hitF = S.y + cx * sr <= courseHeightAt(S.pts, d + cx + cx * cr);
          const hitH = S.y + 95 * cr <= courseHeightAt(S.pts, d + cx - 95 * sr) + 8;
          if (S.airT >= S.grace) {
            if (hitR || hitF) {
              stuntLand(S, d, wb, cx);
              if (s.mode !== 'PLAYING') return;
            } else if (hitH) {
              S.air = false;
              callbacksRef.current.triggerCrash('LANDED ON YOUR HEAD!');
              return;
            }
          }
        }
      }
    };

    const update = (rawDt: number) => {
      const dt = Math.min(rawDt, 0.05);
      const s = simRef.current;
      const bike = bikesRef.current[s.bikeIndex] || bikesRef.current[0];

      // Trick pose easing
      const targetPose = { ...ZERO_POSE, ...(s.trickId ? TRICKS[s.trickId]?.p : {}) };
      const kPose = Math.min(1, dt * 11);
      (Object.keys(ZERO_POSE) as (keyof RiderPose)[]).forEach((key) => {
        s.pose[key] += (targetPose[key] - s.pose[key]) * kPose;
        if (Math.abs(s.pose[key]) < 0.0005) s.pose[key] = 0;
      });
      const up = s.mode === 'PLAYING' && s.wheelAngle > 0.3;
      if (s.trickId && up && s.trickId !== s.lastActiveTrick) {
        const trick = TRICKS[s.trickId];
        if (s.trickId !== s.lastChainTrick) {
          s.trickChainCount += 1;
          s.lastChainTrick = s.trickId;
          if (s.trickChainCount >= 2) {
            const chainBonus = 250 * s.trickChainCount * s.multiplier;
            addScore(chainBonus);
            addFloatingText(
              `COMBO x${s.trickChainCount}! +${chainBonus}`,
              getBikeAnchorX() + 40,
              getBikeRoadY() - 230,
              '#67e8f9',
            );
            callbacksRef.current.showToast(
              `COMBO x${s.trickChainCount} · ${trick.name}! ${trick.mult}X`,
              'text-cyan-300',
            );
          } else {
            callbacksRef.current.showToast(`${trick.name}! ${trick.mult}X`, 'text-pink-300');
          }
        } else {
          callbacksRef.current.showToast(`${trick.name}! ${trick.mult}X`, 'text-pink-300');
        }
      }
      s.lastActiveTrick = s.trickId && up ? s.trickId : 0;

      // Stunt camera follow
      s.stunt.camH += (s.stunt.y * 0.7 - s.stunt.camH) * Math.min(1, dt * 5);

      // Suspension spring-damper targets (throttle rear squat + brake fork dive)
      const targetRear = s.mode === 'PLAYING' && s.input.gas ? 5.5 : 0;
      const targetFront = s.mode === 'PLAYING' && s.input.brake ? 6.5 : s.wheelAngle > 0.2 ? -3.5 : 0;
      stepSuspensionSpring(s.suspension, targetRear, targetFront, dt);

      if (s.pose.hand > 0.6 && s.mode === 'PLAYING' && s.speed > 300) {
        if (Math.random() < 0.7) spawnSmokeOrSpark(getBikeAnchorX() - 22 * bike.scale, getBikeRoadY() - 3, 'spark');
      }
      if (s.pose.foot > 0.6 && s.mode === 'PLAYING' && s.speed > 300) {
        if (Math.random() < 0.75) spawnSmokeOrSpark(getBikeAnchorX() - 48 * bike.scale, getBikeRoadY() - 2, 'spark');
      }

      if (s.shakeTime > 0) s.shakeTime = Math.max(0, s.shakeTime - dt);

      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.isSpark) p.vy += 420 * dt;
        p.alpha -= p.decay * dt;
        if (p.alpha <= 0) s.particles.splice(i, 1);
      }

      for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
        const ft = s.floatingTexts[i];
        ft.y += ft.vy * dt;
        ft.alpha -= 1.15 * dt;
        if (ft.alpha <= 0) s.floatingTexts.splice(i, 1);
      }

      if (s.mode !== 'PLAYING') {
        const idleSpeed = s.mode === 'START' ? 140 : 0;
        s.worldX += idleSpeed * dt;
        s.rearWheelRot += (idleSpeed / bike.wheelRadius) * dt;
        s.frontWheelRot = s.rearWheelRot;
        if (mapsRef.current[s.mapIndex]?.stunt && s.mode === 'START') s.stunt.origin = s.worldX;
        soundRef.current?.updateEngine(0, false, bike.soundType);
        return;
      }

      const prevSec = shopRef.current.playSeconds || 0;
      const nextSec = prevSec + dt;
      shopRef.current.playSeconds = nextSec;
      const crossedMilestones = getUnlockedTimedMilestones(nextSec);
      let unlockedNewTimed = false;
      for (const m of crossedMilestones) {
        if (!bikesRef.current.some((b) => b.id === m.bike.id)) {
          if (!shopRef.current.timedUnlocked.includes(m.bike.id)) {
            shopRef.current.timedUnlocked = [...shopRef.current.timedUnlocked, m.bike.id];
          }
          setBikes((prev) => {
            if (prev.some((b) => b.id === m.bike.id)) return prev;
            const nextList = [...prev, m.bike];
            bikesRef.current = nextList;
            return nextList;
          });
          soundRef.current?.playBankChime();
          callbacksRef.current.showToast(
            `SECRET BIKE UNLOCKED (${m.secondsRequired}s): ${m.bike.name}!`,
            'text-amber-300',
          );
          addFloatingText(`UNLOCKED: ${m.bike.name}!`, getBikeAnchorX() + 40, getBikeRoadY() - 250, '#fde047');
          unlockedNewTimed = true;
        }
      }
      if (unlockedNewTimed || Math.floor(nextSec / 5) !== Math.floor(prevSec / 5)) {
        persistShop();
      }

      const hasChiBattery = supportsChiBattery(bike) && shopRef.current.chiBatteryEquipped.includes(bike.id);
      const isStuntMap = !!mapsRef.current[s.mapIndex]?.stunt;
      const { maxMph, maxSpeed, accel } = getEffectiveSpeedLimits(bike, isStuntMap, hasChiBattery);

      const stoppieActive = s.input.stoppie && s.wheelAngle < 0.05;
      if (stoppieActive) {
        s.speed -= PHYSICS.stoppieDecel * dt;
      } else if (s.input.gas) {
        s.speed += accel * dt;
        if (bike.hasExhaust && Math.random() < 0.35) {
          spawnSmokeOrSpark(getBikeAnchorX() - 55 * bike.scale, getBikeRoadY() - 22 * bike.scale, 'smoke');
        }
      } else if (s.input.brake) {
        s.speed -= PHYSICS.brakeDecel * dt;
      } else {
        s.speed -= PHYSICS.dragDecel * dt;
      }

      s.speed = clamp(s.speed, 120, maxSpeed);
      s.mph = computeDisplayMph(s.speed, maxSpeed, maxMph);
      if (hudMphRef.current) hudMphRef.current.textContent = String(s.mph);

      s.worldX += s.speed * dt;
      s.rearWheelRot += (s.speed / bike.wheelRadius) * dt;
      s.frontWheelRot += (s.speed / bike.wheelRadius) * dt;

      if (isStuntMap) {
        stuntStep(dt, bike);
        if (s.mode !== 'PLAYING') return;
        if (s.stunt.air) {
          soundRef.current?.updateEngine(0.85, true, bike.soundType);
          return;
        }
      }

      // Wheelie Kinematics
      const wRes = stepWheelieKinematics(
        s.wheelAngle,
        s.angularVel,
        s.stoppieAngle,
        s.speed,
        stoppieActive,
        s.input,
        bike,
        dt,
      );
      s.wheelAngle = wRes.wheelAngle;
      s.angularVel = wRes.angularVel;

      if (wRes.isScraping && Math.random() < 0.75) {
        const roadY = getBikeRoadY();
        const tip = getBikeTailTip(bike, s.wheelAngle);
        spawnSmokeOrSpark(
          getBikeAnchorX() + tip.x * bike.scale,
          Math.min(roadY - 6, roadY - bike.wheelRadius * bike.scale + tip.y * bike.scale),
          'spark',
        );
        soundRef.current?.playScrapeSpark();
      }

      if (wRes.loopedOut) {
        callbacksRef.current.triggerCrash('LOOPED OUT TOO FAR!');
        return;
      }

      // Stoppie Physics (Shift + S)
      let sTorque = 0;
      const canStoppie = stoppieActive && s.speed > PHYSICS.stoppieMinSpeed && s.wheelAngle < 0.05;
      if (canStoppie) {
        const speedFactor = Math.min(1, (s.speed - PHYSICS.stoppieMinSpeed) / 900);
        sTorque += PHYSICS.stoppieTorque * (0.45 + 0.55 * speedFactor);
        if (s.input.leanForward) sTorque += 1.8;
        if (s.input.leanBack) sTorque -= 3.4;
      } else if (s.input.leanBack && s.stoppieAngle > 0.05) {
        sTorque -= 3.4;
      }
      if (s.stoppieAngle > 0.02) sTorque -= PHYSICS.stoppieGravity * Math.sin(s.stoppieAngle);

      s.stoppieVel += sTorque * dt;
      s.stoppieVel *= Math.exp(-PHYSICS.stoppieDamping * dt);
      s.stoppieAngle += s.stoppieVel * dt;
      if (s.stoppieAngle < 0) {
        s.stoppieAngle = 0;
        if (s.stoppieVel < 0) s.stoppieVel = 0;
      }
      if (s.stoppieAngle > PHYSICS.stoppieFlipAngle) {
        callbacksRef.current.triggerCrash('FLIPPED OVER THE BARS!');
        return;
      }

      if (s.stoppieAngle > 0.2) {
        s.stoppieTime += dt;
        const inStoppieSweet =
          s.stoppieAngle >= PHYSICS.stoppieSweetMin && s.stoppieAngle <= PHYSICS.stoppieSweetMax;
        const sRate = inStoppieSweet ? 320 : 170;
        if (inStoppieSweet && Math.random() < 0.05) {
          callbacksRef.current.showToast('STOPPIE SWEET SPOT!', 'text-rose-300');
        }
        addScore(sRate * Math.max(1, s.multiplier) * dt);
        if (Math.random() < 0.55) {
          spawnSmokeOrSpark(getBikeAnchorX() + bike.wheelbase * bike.scale, getBikeRoadY() - 4, 'smoke');
        }
        if (s.stoppieTime > 1 && Math.floor(s.stoppieTime) !== Math.floor(s.stoppieTime - dt)) {
          callbacksRef.current.showToast(`STOPPIE ${s.stoppieTime.toFixed(0)}s!`, 'text-rose-300');
        }
      } else if (s.stoppieTime > 0.5 && s.stoppieAngle < 0.08) {
        const sBonus = Math.round(s.stoppieTime * 140 * Math.max(1, s.multiplier));
        addScore(sBonus);
        addFloatingText(`CLEAN STOPPIE +${sBonus}`, getBikeAnchorX(), getBikeRoadY() - 120, '#fb7185');
        callbacksRef.current.showToast(`CLEAN STOPPIE! +${sBonus}`, 'text-rose-300');
        soundRef.current?.playBankChime();
        s.stoppieTime = 0;
      } else if (s.stoppieAngle < 0.08) {
        s.stoppieTime = 0;
      }

      // Wheelie Scoring
      const isWheelieActive = s.wheelAngle > 0.24;
      const inSweetSpot = s.wheelAngle >= PHYSICS.sweetSpotMin && s.wheelAngle <= PHYSICS.sweetSpotMax;
      if (isWheelieActive) {
        s.wheelieTime += dt;
        let rate = 185;
        if (wRes.isScraping) {
          rate = 560;
          s.sweetSpotTime += dt * 1.5;
          if (Math.random() < 0.08) callbacksRef.current.showToast('FENDER SCRAPE! 3X RATE', 'text-orange-400');
        } else if (inSweetSpot) {
          rate = 350;
          s.sweetSpotTime += dt;
          if (Math.random() < 0.06) callbacksRef.current.showToast('BALANCE SWEET SPOT!', 'text-emerald-300');
        }

        const targetMult = bike.baseMultiplier + Math.min(8, Math.floor(s.wheelieTime / 2.1));
        if (targetMult > s.multiplier) {
          s.multiplier = targetMult;
          if (hudMultiplierRef.current) hudMultiplierRef.current.textContent = String(s.multiplier);
          addFloatingText(`${s.multiplier}X!`, getBikeAnchorX() + 130, getBikeRoadY() - 330, '#38bdf8');
        }

        s.bestTime = Math.max(s.bestTime, s.wheelieTime);
        if (s.wheelieTime < 0.1) s.lastMs = 0;
        const msNow = Math.floor(s.wheelieTime / 3);
        if (msNow > s.lastMs) {
          s.lastMs = msNow;
          const labels = ['NICE!', 'SICK!', 'INSANE!', 'LEGENDARY!', 'UNREAL!'];
          const label = labels[Math.min(labels.length - 1, msNow - 1)];
          const bonus = 400 * msNow * s.multiplier;
          addScore(bonus);
          callbacksRef.current.showToast(`${label} +${bonus}`, 'text-yellow-300');
          addFloatingText(`+${bonus}`, getBikeAnchorX() + 130, getBikeRoadY() - 290, '#fde047');
          s.shakeTime = Math.max(s.shakeTime, 0.12);
        }

        const trickMult = s.trickId && s.wheelAngle > 0.3 ? TRICKS[s.trickId].mult : 1;
        addScore(rate * trickMult * s.multiplier * dt);
      } else if (s.wheelieTime > 0.45 && s.wheelAngle < 0.08) {
        const chainMultBonus = s.trickChainCount > 1 ? 1 + (s.trickChainCount - 1) * 0.2 : 1;
        const bonus = Math.round(s.wheelieTime * 125 * s.multiplier * chainMultBonus);
        addScore(bonus);
        addFloatingText(`CLEAN LAND +${bonus}`, getBikeAnchorX(), getBikeRoadY() - 120, '#4ade80');
        callbacksRef.current.showToast(`CLEAN WHEELIE! +${bonus}`, 'text-green-300');
        soundRef.current?.playBankChime();
        s.wheelieTime = 0;
        s.sweetSpotTime = 0;
        s.trickChainCount = 0;
        s.lastChainTrick = 0;
        s.multiplier = bike.baseMultiplier;
        if (hudMultiplierRef.current) hudMultiplierRef.current.textContent = String(s.multiplier);
      } else if (s.wheelAngle < 0.08) {
        s.wheelieTime = 0;
        s.sweetSpotTime = 0;
        s.trickChainCount = 0;
        s.lastChainTrick = 0;
      }

      const rpmRatio = Math.min(
        1,
        (s.speed - 120) / Math.max(1, maxSpeed - 120) + (s.input.gas ? 0.25 : 0),
      );
      soundRef.current?.updateEngine(Math.min(1, rpmRatio), true, bike.soundType);
    };

    const drawRemotePlayers = (roadY: number) => {
      const mp = mpRef.current;
      if (!mp || !mp.roomCode) return;
      const w = canvas.clientWidth || window.innerWidth;
      const now = Date.now();
      const s = simRef.current;
      const localAnchorX = getBikeAnchorX();

      Object.values(mp.remotePlayers).forEach((p: RemotePlayerPacket) => {
        if (now - (p.updatedAt || 0) > 6000) return;

        const targetX = typeof p.worldX === 'number' ? p.worldX : s.worldX;
        p.renderWorldX += (targetX - p.renderWorldX) * 0.24;
        p.renderWheelAngle += ((p.wheelAngle || 0) - p.renderWheelAngle) * 0.25;
        const targetSeat = typeof p.seatStand === 'number' ? p.seatStand : p.trickId === 1 ? 1 : 0;
        p.renderSeatStand += (targetSeat - p.renderSeatStand) * 0.25;
        p.renderWheelRot += ((p.speed || 0) / 41) * 0.016;

        const dx = (p.renderWorldX - s.worldX) * 0.45;
        const screenX = localAnchorX + dx;

        if (screenX < -80 || screenX > w + 80) {
          const isLeft = screenX < -80;
          const distMeters = Math.max(1, Math.round(Math.abs(p.renderWorldX - s.worldX) / 45));
          const badgeText = isLeft
            ? `< ${p.name || 'RIDER'} ${distMeters}m`
            : `${p.name || 'RIDER'} ${distMeters}m >`;
          ctx.save();
          ctx.font = '800 12px Outfit, sans-serif';
          const bw = ctx.measureText(badgeText).width + 18;
          const bx = isLeft ? 16 : w - bw - 16;
          const by = roadY - 135;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, 24, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#6ee7b7';
          ctx.textAlign = 'center';
          ctx.fillText(badgeText, bx + bw / 2, by + 16);
          ctx.restore();
          return;
        }

        const remoteBike =
          bikesRef.current[p.bikeIndex] ||
          bikesRef.current.find((b) => b.id === p.bikeId) ||
          bikesRef.current[0];
        const r = remoteBike.wheelRadius;
        const rearWheelY = roadY - r;

        const remotePose: RiderPose = { ...ZERO_POSE };
        if (p.trickId && TRICKS[p.trickId]) {
          Object.assign(remotePose, TRICKS[p.trickId].p);
        } else if ((p.handDrag || 0) > 0.05) {
          remotePose.hx = -8 * p.handDrag;
          remotePose.hy = 6 * p.handDrag;
          remotePose.leanAbs = -0.35;
          remotePose.leanW = p.handDrag;
          remotePose.hand = p.handDrag;
        } else {
          remotePose.hx = 6 * p.renderSeatStand;
          remotePose.hy = -50 * p.renderSeatStand;
          remotePose.leanAbs = 0.85;
          remotePose.leanW = p.renderSeatStand;
          remotePose.fSeat = p.renderSeatStand;
        }
        if (typeof p.footDrag === 'number') remotePose.foot = p.footDrag;
        if (typeof p.superman === 'number') remotePose.superman = p.superman;

        drawContactShadow(ctx, screenX, roadY, remoteBike.wheelbase * remoteBike.scale, p.renderWheelAngle, 0);

        ctx.save();
        ctx.globalAlpha = 0.94;
        ctx.translate(screenX, rearWheelY);
        ctx.scale(remoteBike.scale, remoteBike.scale);
        if ((p.stoppieAngle || 0) > 0.001) {
          ctx.translate(remoteBike.wheelbase, r);
          ctx.rotate(p.stoppieAngle);
          ctx.translate(-remoteBike.wheelbase, -r);
        }

        drawRearWheelForBike(ctx, remoteBike, p.renderWheelRot);
        renderBikeAndRider({
          ctx,
          bike: remoteBike,
          wheelAngle: p.renderWheelAngle,
          rearWheelRot: p.renderWheelRot,
          frontWheelRot: p.renderWheelRot,
          pose: remotePose,
          helmetIndex: p.helmet || 0,
          normalRider: !!p.normalRider,
        });
        ctx.restore();

        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = '800 12px Outfit, sans-serif';
        const tag = `${p.name || 'RIDER'} · ${Math.floor(p.score || 0)}`;
        const tagW = ctx.measureText(tag).width + 18;
        const tagY = roadY - 195;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(screenX - tagW / 2, tagY - 15, tagW, 22, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#6ee7b7';
        ctx.fillText(tag, screenX, tagY);
        ctx.restore();
      });
    };

    const render = () => {
      const s = simRef.current;
      const bike = bikesRef.current[s.bikeIndex] || bikesRef.current[0];
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      const roadY = getRoadSurfaceY();
      const anchorX = getBikeAnchorX();
      const activeTheme = mapsRef.current[s.mapIndex] || mapsRef.current[0];
      const isStuntMap = !!activeTheme?.stunt;

      ctx.save();
      if (s.shakeTime > 0) {
        const mag = s.shakeTime * 28;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      const zTarget = isStuntMap ? 1 - Math.min(0.4, Math.max(0, s.stunt.y) / 1000) : 1;
      s.zoom += (zTarget - s.zoom) * 0.08;
      ctx.translate(anchorX, roadY);
      ctx.scale(s.zoom, s.zoom);
      ctx.translate(-anchorX, -roadY);

      if (isStuntMap) {
        drawStuntScenery(ctx, w, h, roadY, s.worldX, anchorX, s.stunt, courseHeightAt);
      } else {
        drawScenery(ctx, w, h, roadY, s.worldX, activeTheme, s.speed, s.mode);
      }

      // Dynamic contact shadow
      const airHeight = isStuntMap ? Math.max(0, s.stunt.y - courseHeightAt(s.stunt.pts, s.worldX - s.stunt.origin)) : 0;
      drawContactShadow(ctx, anchorX, getBikeRoadY(), bike.wheelbase * bike.scale, s.wheelAngle, airHeight);

      // Draw Player Bike & Rider
      const r = bike.wheelRadius;
      const wb = bike.wheelbase;
      const rearWheelY = roadY - r;

      ctx.save();
      if (isStuntMap) {
        const cxm = (wb * bike.scale) / 2;
        ctx.translate(anchorX + cxm, rearWheelY - (s.stunt.y - s.stunt.camH));
        ctx.rotate(-s.stunt.rot);
        ctx.translate(-cxm, 0);
      } else {
        ctx.translate(anchorX, rearWheelY);
      }
      ctx.scale(bike.scale, bike.scale);

      if (s.stoppieAngle > 0.001) {
        ctx.translate(wb, r);
        ctx.rotate(s.stoppieAngle);
        ctx.translate(-wb, -r);
      }

      const hasChiBattery = supportsChiBattery(bike) && shopRef.current.chiBatteryEquipped.includes(bike.id);
      const customColorId = shopRef.current.colorEquipped[bike.id];
      const customColorHex = customColorId
        ? CUSTOM_COLORS.find((c) => c.id === customColorId)?.hex
        : undefined;
      const gutsSeat = (shopRef.current.gutsSeatEquipped || []).includes(bike.id);
      const seatBaseColorHex = shopRef.current.seatBaseColor?.[bike.id];
      const seatRibColorHex = shopRef.current.seatRibColor?.[bike.id];
      const bikeStickers = shopRef.current.stickers?.[bike.id];

      renderBikeAndRider({
        ctx,
        bike,
        wheelAngle: s.wheelAngle,
        rearWheelRot: s.rearWheelRot,
        frontWheelRot: s.frontWheelRot,
        pose: s.pose,
        helmetIndex: s.helmet,
        normalRider: s.normalRider,
        suspension: s.suspension,
        chiBattery: hasChiBattery,
        customColorHex,
        gutsSeat,
        seatBaseColorHex,
        seatRibColorHex,
        stickers: bikeStickers,
      });
      ctx.restore();

      // Particles
      s.particles.forEach((p) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Floating Texts
      s.floatingTexts.forEach((ft) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.fillStyle = ft.color;
        ctx.font = '900 24px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });

      drawRemotePlayers(roadY);
      ctx.restore();

      drawBalanceAndTimerFx(ctx, w, h, s.mode, s.wheelAngle, s.stoppieAngle, s.wheelieTime, isStuntMap, s.stunt);
    };

    // Keyboard Controls
    const trickFromCode = (code: string) => {
      if (code === 'Digit1' || code === 'Numpad1') return 1;
      if (code === 'Digit2' || code === 'Numpad2') return 2;
      if (code === 'Digit3' || code === 'Numpad3') return 3;
      if (code === 'Digit4' || code === 'Numpad4' || code === 'Digit5' || code === 'Numpad5') return 4;
      return 0;
    };

    const setControlState = (key: keyof Omit<InputState, 'stoppie'>, isPressed: boolean) => {
      simRef.current.input[key] = isPressed;
      const map: Record<string, string> = {
        gas: 'btnGas',
        brake: 'btnBrake',
        leanBack: 'btnLeanBack',
        leanForward: 'btnLeanFwd',
      };
      const el = document.getElementById(map[key]);
      if (el) el.classList.toggle('pressed', isPressed);
    };

    const syncStoppie = () => {
      simRef.current.input.stoppie = simRef.current.keyHeld.s && simRef.current.keyHeld.shift;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const s = simRef.current;
      const code = e.code;

      if (code === 'Backquote') {
        e.preventDefault();
        setPwOpen(true);
      } else if (code === 'Escape') {
        setLbOpen(false);
        setShopOpen(false);
        setCustomOpen(false);
        setMpOpen(false);
        setPwOpen(false);
        setCodesListOpen(false);
        setModOpen(false);
        callbacksRef.current.togglePause();
      } else if (code === 'KeyP') {
        callbacksRef.current.togglePause();
      } else if (code === 'KeyM') {
        callbacksRef.current.toggleMute();
      } else if (code === 'KeyW' || code === 'ArrowUp') {
        soundRef.current?.init();
        setControlState('gas', true);
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        setControlState('brake', true);
        if (code === 'KeyS') {
          s.keyHeld.s = true;
          s.keyHeld.shift = e.shiftKey;
          syncStoppie();
        }
      } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
        s.keyHeld.shift = true;
        syncStoppie();
      } else if (code === 'KeyA' || code === 'ArrowLeft') {
        soundRef.current?.init();
        setControlState('leanBack', true);
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        setControlState('leanForward', true);
      } else if (code === 'KeyG') {
        s.helmet = (s.helmet + 1) % HELMETS.length;
        callbacksRef.current.showToast(`HELMET: ${HELMETS[s.helmet].name}`, 'text-sky-300');
      } else if (code === 'KeyH') {
        s.normalRider = !s.normalRider;
        callbacksRef.current.showToast(s.normalRider ? 'RIDER: NORMAL' : 'RIDER: CORN', 'text-sky-300');
      } else if (trickFromCode(code)) {
        const tid = trickFromCode(code);
        s.heldTricks = s.heldTricks.filter((x) => x !== tid);
        s.heldTricks.push(tid);
        s.trickId = tid;
      } else if (code === 'KeyF') {
        callbacksRef.current.cycleBike();
      } else if (code === 'Space' || code === 'Enter') {
        if (s.mode !== 'PLAYING') {
          e.preventDefault();
          callbacksRef.current.startGame();
        } else if (code === 'Space') {
          setControlState('leanBack', true);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const s = simRef.current;
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') {
        setControlState('gas', false);
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        setControlState('brake', false);
        if (code === 'KeyS') {
          s.keyHeld.s = false;
          syncStoppie();
        }
      } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
        s.keyHeld.shift = false;
        syncStoppie();
      } else if (code === 'KeyA' || code === 'ArrowLeft') {
        setControlState('leanBack', false);
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        setControlState('leanForward', false);
      } else if (trickFromCode(code)) {
        const tid = trickFromCode(code);
        s.heldTricks = s.heldTricks.filter((x) => x !== tid);
        s.trickId = s.heldTricks.length ? s.heldTricks[s.heldTricks.length - 1] : 0;
      } else if (code === 'Space') {
        setControlState('leanBack', false);
      }
    };

    const onBlur = () => {
      const s = simRef.current;
      s.keyHeld.s = false;
      s.keyHeld.shift = false;
      s.input = { gas: false, brake: false, leanBack: false, leanForward: false, stoppie: false };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let rafActive = false;
    let lastTime = performance.now();
    const gameLoop = (now: number) => {
      rafActive = false;
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const resting = simRef.current.paused || modalOpenRef.current;
      if (!resting) {
        update(Math.min(dt, 0.1));
        if (mpRef.current?.roomCode) {
          mpRef.current.pushState(false);
        }
        render();
        dirtyRenderRef.current = false;
        rafActive = true;
        rafId = requestAnimationFrame(gameLoop);
      } else {
        if (mpRef.current?.roomCode) {
          mpRef.current.pushState(false);
        }
        if (dirtyRenderRef.current) {
          render();
          dirtyRenderRef.current = false;
        }
      }
    };
    const startLoop = () => {
      if (!rafActive) {
        rafActive = true;
        lastTime = performance.now();
        rafId = requestAnimationFrame(gameLoop);
      }
    };
    ensureLoopRef.current = startLoop;
    startLoop();

    const mpInstance = mpRef.current;

    return () => {
      ensureLoopRef.current = null;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      mpInstance?.teardown();
    };
  }, []);

  // Touch / Mouse Hold Button Helper
  const bindHoldHandlers = (key: keyof Omit<InputState, 'stoppie'>) => ({
    onMouseDown: (e: React.MouseEvent) => {
      e.preventDefault();
      soundRef.current?.init();
      simRef.current.input[key] = true;
    },
    onMouseUp: (e: React.MouseEvent) => {
      e.preventDefault();
      simRef.current.input[key] = false;
    },
    onMouseLeave: () => {
      simRef.current.input[key] = false;
    },
    onTouchStart: (e: React.TouchEvent) => {
      e.preventDefault();
      soundRef.current?.init();
      simRef.current.input[key] = true;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      e.preventDefault();
      simRef.current.input[key] = false;
    },
    onTouchCancel: () => {
      simRef.current.input[key] = false;
    },
  });

  // Rider name edit handler (syncs local + Firestore)
  const renameTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleChangeRiderName = useCallback((rawVal: string) => {
    const clean = saveRiderName(rawVal);
    setRiderName(clean);
    if (authUserRef.current) {
      if (renameTimerRef.current) clearTimeout(renameTimerRef.current);
      renameTimerRef.current = setTimeout(() => {
        if (authUserRef.current) {
          void renameGlobalRider(authUserRef.current, clean);
        }
      }, 700);
    }
  }, []);

  // Computed leaderboard rows for active tab
  const leaderboardRows: DisplayLeaderboardRow[] = useMemo(() => {
    void mpTick;
    const mp = mpRef.current;
    if (lbFilter === 'ROOM') {
      if (!mp || !mp.roomCode) return [];
      const list: DisplayLeaderboardRow[] = [
        {
          id: 'me',
          name: mp.playerName,
          score: Math.floor(simRef.current.currentScore),
          bike: (bikes[currentBikeIdx] || bikes[0]).name,
          map: '',
          isMine: true,
        },
        ...Object.values(mp.remotePlayers).map((p) => ({
          id: p.id,
          name: sanitizeRiderName(p.name),
          score: Math.floor(p.score) || 0,
          bike: (bikes[p.bikeIndex] || bikes[0])?.name || '',
          map: '',
        })),
      ];
      return list.sort((a, b) => b.score - a.score).slice(0, 20);
    }

    const sourceRecords =
      lbFilter !== 'ALL' && mapSpecificRecords !== null ? mapSpecificRecords : globalRecords;
    if (sourceRecords.length > 0) {
      return extractGlobalRowsForFilter(sourceRecords, lbFilter, authUser?.uid || null);
    }

    // Fallback to device runs while offline or before first global score
    const filteredLocal =
      lbFilter === 'ALL' ? localRuns : localRuns.filter((r) => r.map === lbFilter);
    return filteredLocal
      .slice()
      .sort((a, b) => b.score - a.score || a.t - b.t)
      .slice(0, 10)
      .map((r) => ({
        id: r.id,
        name: r.name,
        score: r.score,
        bike: r.bike,
        map: r.map,
      }));
  }, [authUser?.uid, bikes, currentBikeIdx, globalRecords, lbFilter, localRuns, mapSpecificRecords, mpTick]);

  // Shop & Customization actions
  const handleBuyBike = (idx: number) => {
    const b = bikes[idx];
    if (!b) return;
    if (shopRef.current.moneyDisabled) {
      showToast('MONEY IS DISABLED!', 'text-red-300');
      return;
    }
    if (shopRef.current.inf || shopRef.current.money >= b.price) {
      if (!shopRef.current.inf) shopRef.current.money -= b.price;
      shopRef.current.owned = [...shopRef.current.owned, b.id];
      persistShop();
      updateShopButtonText();
      equipBikeIndex(idx, true);
      setCustomVersion((v) => v + 1);
    } else {
      showToast('NOT ENOUGH MONEY!', 'text-red-300');
    }
  };

  const handleBuyChiBattery = (bikeId: string) => {
    const targetBike = bikes.find((b) => b.id === bikeId);
    if (!targetBike || !supportsChiBattery(targetBike)) {
      showToast('CHIBATTERY NOT FOR DIRT BIKES!', 'text-red-300');
      return;
    }
    const sh = shopRef.current;
    if (sh.chiBatteryOwned.includes(bikeId)) return;
    if (sh.moneyDisabled) {
      showToast('MONEY IS DISABLED!', 'text-red-300');
      return;
    }
    if (!sh.inf && sh.money < CHIBATTERY_PRICE) {
      showToast('NOT ENOUGH MONEY!', 'text-red-300');
      return;
    }
    if (!sh.inf) sh.money -= CHIBATTERY_PRICE;
    sh.chiBatteryOwned = [...sh.chiBatteryOwned, bikeId];
    if (!sh.chiBatteryEquipped.includes(bikeId)) {
      sh.chiBatteryEquipped = [...sh.chiBatteryEquipped, bikeId];
    }
    persistShop();
    updateShopButtonText();
    soundRef.current?.init();
    soundRef.current?.playBankChime();
    setCustomVersion((v) => v + 1);
    showToast(`CHIBATTERY INSTALLED ON ${targetBike.name}! 400 MPH`, 'text-sky-300');
  };

  const handleToggleChiBattery = (bikeId: string) => {
    const targetBike = bikes.find((b) => b.id === bikeId);
    if (!targetBike || !supportsChiBattery(targetBike)) return;
    const sh = shopRef.current;
    if (!sh.chiBatteryOwned.includes(bikeId)) return;
    const equipped = sh.chiBatteryEquipped.includes(bikeId);
    sh.chiBatteryEquipped = equipped
      ? sh.chiBatteryEquipped.filter((id) => id !== bikeId)
      : [...sh.chiBatteryEquipped, bikeId];
    persistShop();
    soundRef.current?.init();
    soundRef.current?.playSwitchBlip();
    setCustomVersion((v) => v + 1);
    showToast(equipped ? 'CHIBATTERY REMOVED' : 'CHIBATTERY EQUIPPED! 400 MPH', 'text-sky-300');
  };

  const handleBuyColor = (bikeId: string, colorId: string) => {
    const color = CUSTOM_COLORS.find((c) => c.id === colorId);
    if (!color) return;
    const sh = shopRef.current;
    const ownedList = sh.colorsOwned[bikeId] || [];
    if (ownedList.includes(colorId)) return;
    if (sh.moneyDisabled) {
      showToast('MONEY IS DISABLED!', 'text-red-300');
      return;
    }
    if (!sh.inf && sh.money < color.price) {
      showToast('NOT ENOUGH MONEY!', 'text-red-300');
      return;
    }
    if (!sh.inf) sh.money -= color.price;
    sh.colorsOwned = { ...sh.colorsOwned, [bikeId]: [...ownedList, colorId] };
    sh.colorEquipped = { ...sh.colorEquipped, [bikeId]: colorId };
    persistShop();
    updateShopButtonText();
    soundRef.current?.init();
    soundRef.current?.playBankChime();
    setCustomVersion((v) => v + 1);
    showToast(`${color.name.toUpperCase()} PAINT EQUIPPED!`, 'text-amber-300');
  };

  const handleEquipColor = (bikeId: string, colorId: string | null) => {
    const sh = shopRef.current;
    if (colorId === null) {
      const nextEq = { ...sh.colorEquipped };
      delete nextEq[bikeId];
      sh.colorEquipped = nextEq;
      showToast('STOCK PAINT EQUIPPED!', 'text-stone-200');
    } else {
      const ownedList = sh.colorsOwned[bikeId] || [];
      if (!ownedList.includes(colorId)) return;
      sh.colorEquipped = { ...sh.colorEquipped, [bikeId]: colorId };
      const cName = CUSTOM_COLORS.find((c) => c.id === colorId)?.name || 'CUSTOM';
      showToast(`${cName.toUpperCase()} PAINT EQUIPPED!`, 'text-amber-300');
    }
    persistShop();
    soundRef.current?.init();
    soundRef.current?.playSwitchBlip();
    setCustomVersion((v) => v + 1);
  };

  const handleToggleGutsSeat = (bikeId: string) => {
    const sh = shopRef.current;
    const prevList = sh.gutsSeatEquipped || [];
    const active = prevList.includes(bikeId);
    sh.gutsSeatEquipped = active ? prevList.filter((id) => id !== bikeId) : [...prevList, bikeId];
    persistShop();
    soundRef.current?.init();
    soundRef.current?.playSwitchBlip();
    setCustomVersion((v) => v + 1);
    showToast(active ? 'STOCK SEAT COVER RESTORED' : 'GUTS RIBBED SEAT EQUIPPED!', 'text-rose-300');
  };

  const handleSetSeatBaseColor = (bikeId: string, hex: string | null) => {
    const sh = shopRef.current;
    const next = { ...(sh.seatBaseColor || {}) };
    if (hex === null) delete next[bikeId];
    else next[bikeId] = hex;
    sh.seatBaseColor = next;
    persistShop();
    soundRef.current?.init();
    soundRef.current?.playSwitchBlip();
    setCustomVersion((v) => v + 1);
  };

  const handleSetSeatRibColor = (bikeId: string, hex: string) => {
    const sh = shopRef.current;
    sh.seatRibColor = { ...(sh.seatRibColor || {}), [bikeId]: hex };
    persistShop();
    soundRef.current?.init();
    soundRef.current?.playSwitchBlip();
    setCustomVersion((v) => v + 1);
  };

  const handleAddSticker = (bikeId: string, sticker: PlacedSticker) => {
    const sh = shopRef.current;
    const existing = sh.stickers?.[bikeId] || [];
    sh.stickers = { ...(sh.stickers || {}), [bikeId]: [...existing, sticker] };
    persistShop();
    soundRef.current?.init();
    soundRef.current?.playBankChime();
    setCustomVersion((v) => v + 1);
    showToast('STICKER APPLIED TO BIKE!', 'text-indigo-300');
  };

  const handleRemoveSticker = (bikeId: string, stickerId: string) => {
    const sh = shopRef.current;
    const existing = sh.stickers?.[bikeId] || [];
    sh.stickers = { ...(sh.stickers || {}), [bikeId]: existing.filter((s) => s.uid !== stickerId) };
    persistShop();
    soundRef.current?.init();
    soundRef.current?.playSwitchBlip();
    setCustomVersion((v) => v + 1);
  };

  const handleClearStickers = (bikeId: string) => {
    const sh = shopRef.current;
    const next = { ...(sh.stickers || {}) };
    delete next[bikeId];
    sh.stickers = next;
    persistShop();
    soundRef.current?.init();
    soundRef.current?.playSwitchBlip();
    setCustomVersion((v) => v + 1);
    showToast('STICKERS CLEARED', 'text-stone-300');
  };

  // Hold Trick Combo Helper for Mouse / Touch Buttons (1-6)
  const bindTrickHoldHandlers = (tid: number) => ({
    onMouseDown: (e: React.MouseEvent) => {
      e.preventDefault();
      const s = simRef.current;
      s.heldTricks = s.heldTricks.filter((x) => x !== tid);
      s.heldTricks.push(tid);
      s.trickId = tid;
    },
    onMouseUp: (e: React.MouseEvent) => {
      e.preventDefault();
      const s = simRef.current;
      s.heldTricks = s.heldTricks.filter((x) => x !== tid);
      s.trickId = s.heldTricks.length ? s.heldTricks[s.heldTricks.length - 1] : 0;
    },
    onMouseLeave: () => {
      const s = simRef.current;
      s.heldTricks = s.heldTricks.filter((x) => x !== tid);
      s.trickId = s.heldTricks.length ? s.heldTricks[s.heldTricks.length - 1] : 0;
    },
    onTouchStart: (e: React.TouchEvent) => {
      e.preventDefault();
      const s = simRef.current;
      s.heldTricks = s.heldTricks.filter((x) => x !== tid);
      s.heldTricks.push(tid);
      s.trickId = tid;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      e.preventDefault();
      const s = simRef.current;
      s.heldTricks = s.heldTricks.filter((x) => x !== tid);
      s.trickId = s.heldTricks.length ? s.heldTricks[s.heldTricks.length - 1] : 0;
    },
    onTouchCancel: () => {
      const s = simRef.current;
      s.heldTricks = s.heldTricks.filter((x) => x !== tid);
      s.trickId = s.heldTricks.length ? s.heldTricks[s.heldTricks.length - 1] : 0;
    },
  });

  // Secret code submit
  const handleSecretSubmit = (code: string) => {
    setPwOpen(false);
    const cleanCode = code.trim().toLowerCase();
    if (cleanCode === '6767') {
      shopRef.current.secret = true;
      persistShop();
      setBikes((prev) => {
        if (prev.some((b) => b.id === 'mtb_300')) return prev;
        const next = [...prev, SECRET_MTB_BIKE];
        bikesRef.current = next;
        return next;
      });
      setTimeout(() => {
        const idx = bikesRef.current.findIndex((b) => b.id === 'mtb_300');
        if (idx >= 0) equipBikeIndex(idx, true);
      }, 0);
      showToast('NEW BIKE UNLOCKED: MTB 300!', 'text-violet-300');
    } else if (cleanCode === 'golf') {
      shopRef.current.golf = true;
      persistShop();
      setBikes((prev) => {
        if (prev.some((b) => b.id === 'golf_cart')) return prev;
        const next = [...prev, SECRET_GOLF_CART];
        bikesRef.current = next;
        return next;
      });
      setTimeout(() => {
        const idx = bikesRef.current.findIndex((b) => b.id === 'golf_cart');
        if (idx >= 0) equipBikeIndex(idx, true);
      }, 0);
      showToast('NEW RIDE UNLOCKED: GOLF CART!', 'text-amber-300');
    } else if (cleanCode === '0412') {
      shopRef.current.inf = true;
      shopRef.current.moneyDisabled = false;
      persistShop();
      updateShopButtonText();
      setCustomVersion((v) => v + 1);
      showToast('INFINITE MONEY UNLOCKED!', 'text-emerald-300');
    } else if (cleanCode === '123321') {
      shopRef.current.inf = false;
      persistShop();
      updateShopButtonText();
      setCustomVersion((v) => v + 1);
      showToast('INFINITE MONEY DISABLED!', 'text-amber-300');
    } else if (cleanCode === '1234') {
      shopRef.current.moneyDisabled = true;
      shopRef.current.inf = false;
      shopRef.current.money = 0;
      persistShop();
      updateShopButtonText();
      setCustomVersion((v) => v + 1);
      showToast('MONEY DISABLED!', 'text-red-300');
    } else if (cleanCode === 'giorgi') {
      shopRef.current.modUnlocked = true;
      persistShop();
      setCustomVersion((v) => v + 1);
      setModOpen(true);
      showToast('GIORGI MOD MENU OPENED!', 'text-fuchsia-300');
    } else if (cleanCode === '04121401') {
      setCodesListOpen(true);
      soundRef.current?.init();
      soundRef.current?.playBankChime();
      showToast('ALL SECRET CODES UNLOCKED!', 'text-amber-300');
    } else {
      showToast('WRONG PASSWORD', 'text-red-300');
    }
  };

  // Mod Menu actions
  const handleModSetMoney = (amount: number) => {
    const safeAmt = Math.max(0, Math.min(999999999, Math.floor(amount)));
    shopRef.current.moneyDisabled = false;
    shopRef.current.inf = false;
    shopRef.current.money = safeAmt;
    persistShop();
    updateShopButtonText();
    setCustomVersion((v) => v + 1);
    showToast(`MONEY SET TO $${safeAmt.toLocaleString()}!`, 'text-amber-300');
  };

  const handleModToggleInfMoney = () => {
    const nextInf = !shopRef.current.inf;
    shopRef.current.inf = nextInf;
    shopRef.current.moneyDisabled = false;
    persistShop();
    updateShopButtonText();
    setCustomVersion((v) => v + 1);
    showToast(nextInf ? 'INFINITE MONEY ENABLED!' : 'INFINITE MONEY DISABLED!', 'text-emerald-300');
  };

  const handleModDisableMoney = () => {
    shopRef.current.moneyDisabled = true;
    shopRef.current.inf = false;
    shopRef.current.money = 0;
    persistShop();
    updateShopButtonText();
    setCustomVersion((v) => v + 1);
    showToast('MONEY DISABLED!', 'text-red-300');
  };

  const handleActivateSecretSnowMap = () => {
    shopRef.current.secretSnowMap = true;
    persistShop();
    const snowIdx = MAPS.findIndex((m) => m.name === SECRET_SNOW_MAP.name);
    const targetIdx = snowIdx >= 0 ? snowIdx : 0;
    simRef.current.mapIndex = targetIdx;
    setMapIdx(targetIdx);
    simRef.current.stunt = createInitialStunt(simRef.current.worldX);
    setCustomVersion((v) => v + 1);
    setModOpen(false);
    showToast('MAP: SNOW VILLAGE!', 'text-sky-300');
  };

  // Multiplayer actions
  const copyRoomCode = (code: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(code).catch(() => {});
    }
    showToast(`COPIED CODE: ${code}`, 'text-emerald-300');
  };

  void customVersion;
  const currentBike = bikes[currentBikeIdx] || bikes[0];
  const currentMap = availableMaps[mapIdx] || availableMaps[0];
  const activeChi = supportsChiBattery(currentBike) && shopRef.current.chiBatteryEquipped.includes(currentBike.id);
  const activeColorHex = shopRef.current.colorEquipped[currentBike.id]
    ? CUSTOM_COLORS.find((c) => c.id === shopRef.current.colorEquipped[currentBike.id])?.hex || currentBike.swatch
    : currentBike.swatch;
  const mpClient = mpRef.current;
  const remoteList = mpClient ? Object.values(mpClient.remotePlayers) : [];

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#2b1d12]">
      {/* Main Canvas2D Game Surface */}
      <canvas ref={canvasRef} data-testid="game-canvas" className="block w-full h-full" />

      {/* Top HUD Layer (sits above start/crash backdrop so top bar buttons remain clickable) */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 p-2 sm:p-4 flex items-start justify-between z-[35] gap-1.5 sm:gap-2">
        {/* Top-Left Cluster: High Score + Multiplier + Active Bike */}
        <div className="flex flex-col gap-1.5 sm:gap-2 items-start min-w-0">
          <button
            type="button"
            onClick={() => setLbOpen(true)}
            title="Open Global Leaderboard"
            className="pointer-events-auto flex items-center gap-2 px-2 py-1 sm:px-3 sm:py-1.5 bg-stone-900/95 border-2 border-amber-400 rounded-xl shadow-lg hover:border-amber-300 transition cursor-pointer"
          >
            <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 shrink-0" />
            <div className="text-left">
              <div className="text-[9px] sm:text-[10px] font-extrabold tracking-widest text-stone-400 leading-none mb-0.5">
                HIGH SCORE
              </div>
              <div
                ref={hudHighScoreRef}
                className="font-mono-num text-base sm:text-xl font-black text-amber-300 leading-none"
              >
                {simRef.current.highScore}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-100 border-2 border-slate-300 rounded-lg px-2 py-0.5 sm:px-2.5 sm:py-1 shadow">
            <span className="text-[10px] sm:text-[11px] font-extrabold text-slate-600 tracking-wide">MULT</span>
            <span
              ref={hudMultiplierRef}
              className="font-mono-num bg-[#f5821f] text-white font-black text-xs sm:text-sm px-2 sm:px-2.5 py-0.5 rounded-md"
            >
              1
            </span>
          </div>

          <button
            type="button"
            onClick={cycleBike}
            title="Switch Bike (F)"
            className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 bg-slate-100 hover:border-amber-400 border-2 border-slate-300 rounded-lg px-2 py-0.5 sm:px-2.5 sm:py-1 shadow cursor-pointer max-w-[155px] sm:max-w-none"
          >
            <span
              className="w-2.5 h-2.5 rounded-full border border-slate-900 shrink-0"
              style={{ backgroundColor: activeColorHex }}
            />
            <span className="text-[10px] sm:text-[11px] font-extrabold text-slate-700 truncate sm:whitespace-nowrap">
              {currentBike.name} [F]
            </span>
            {activeChi ? <Zap className="w-3 h-3 text-sky-600 shrink-0" /> : null}
          </button>
        </div>

        {/* Top-Center Cluster: Live Score + Toast */}
        <div className="flex flex-col items-center shrink-0">
          <div
            ref={hudCurrentScoreRef}
            className="font-mono-num bg-[#f5821f] text-white font-black text-xl sm:text-3xl px-3.5 py-1 sm:px-5 sm:py-1.5 rounded-xl border-2 border-orange-200 shadow-lg min-w-[64px] sm:min-w-[88px] text-center"
          >
            0
          </div>
          <div
            ref={statusToastRef}
            className="mt-1.5 sm:mt-2 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-stone-950/85 text-amber-300 text-[10px] sm:text-sm font-extrabold tracking-wider opacity-0 transition-opacity duration-150 whitespace-nowrap"
          >
            POP A WHEELIE!
          </div>
        </div>

        {/* Top-Right Cluster: Speedometer + Compact Menu Buttons */}
        <div className="flex flex-col items-end gap-1.5 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-100 border-2 border-slate-300 rounded-lg px-2 py-0.5 sm:px-2.5 sm:py-1 shadow">
            <span className="text-[10px] sm:text-[11px] font-extrabold text-slate-600">MPH</span>
            <span
              ref={hudMphRef}
              className="font-mono-num bg-[#f5821f] text-white font-black text-xs sm:text-sm px-2 sm:px-2.5 py-0.5 rounded-md min-w-[34px] sm:min-w-[40px] text-center"
            >
              0
            </span>
          </div>

          <div className="pointer-events-auto flex flex-wrap justify-end gap-1 sm:gap-1.5 max-w-[180px] sm:max-w-[330px]">
            <button
              type="button"
              onClick={cycleMap}
              className="inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-stone-900/90 hover:bg-stone-800 text-white text-[10px] sm:text-xs font-bold border border-stone-600 shadow whitespace-nowrap cursor-pointer"
            >
              <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
              <span>{currentMap.name}</span>
            </button>
            <button
              type="button"
              onClick={() => setShopOpen(true)}
              className="inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-[10px] sm:text-xs font-black border border-amber-300 shadow whitespace-nowrap cursor-pointer"
            >
              <ShoppingBag className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span ref={btnShopRef}>
                {shopRef.current.moneyDisabled
                  ? 'Shop OFF'
                  : `Shop $${shopRef.current.inf ? '∞' : shopRef.current.shown}`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setCustomOpen(true)}
              aria-label="Customize Bike"
              className="inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-stone-950 text-[10px] sm:text-xs font-black border border-sky-200 shadow whitespace-nowrap cursor-pointer"
            >
              <Palette className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>Customize</span>
            </button>
            <button
              type="button"
              onClick={() => setLbOpen(true)}
              aria-label="Leaderboard"
              className="inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[10px] sm:text-xs font-black border border-violet-300 shadow whitespace-nowrap cursor-pointer"
            >
              <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="sm:hidden">Ranks</span>
              <span className="hidden sm:inline">Leaderboard</span>
            </button>
            <button
              type="button"
              onClick={() => setMpOpen(true)}
              aria-label="Multiplayer"
              className="inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-[10px] sm:text-xs font-black border border-emerald-200 shadow whitespace-nowrap cursor-pointer"
            >
              <Globe className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="sm:hidden">{mpClient?.roomCode ? mpClient.roomCode : 'Live'}</span>
              <span className="hidden sm:inline">{mpClient?.roomCode ? `Room ${mpClient.roomCode}` : 'Multiplayer'}</span>
            </button>
            {shopRef.current.modUnlocked ? (
              <button
                type="button"
                onClick={() => setModOpen(true)}
                aria-label="Giorgi Mod Menu"
                className="inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-[10px] sm:text-xs font-black border border-fuchsia-300 shadow whitespace-nowrap cursor-pointer"
              >
                <Shield className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span>Mod</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => togglePause()}
              aria-label="Pause Game"
              title="Pause (P)"
              tabIndex={-1}
              className="p-1 sm:p-1.5 rounded-lg bg-stone-900/90 hover:bg-stone-800 text-white border border-stone-600 shadow cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
              title="Toggle Engine Sound (M)"
              tabIndex={-1}
              className="p-1 sm:p-1.5 rounded-lg bg-stone-900/90 hover:bg-stone-800 text-white border border-stone-600 shadow cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Start / Wipeout Modal */}
      {mode !== 'PLAYING' ? (
        <div className="fixed inset-0 bg-black/55 flex items-center justify-center z-30 p-3 sm:p-4">
          <div className="bg-[#2a1c12] border-4 border-[#f5821f] rounded-2xl max-w-md w-full p-4 sm:p-6 text-center shadow-2xl text-white">
            <h1 className="font-display text-2xl sm:text-4xl font-black tracking-tight text-white mb-1">
              {mode === 'CRASHED' && crashInfo ? crashInfo.reason : 'UNTITLED WHEELIE GAME'}
            </h1>
            {mode === 'START' ? (
              <div className="text-[11px] sm:text-xs font-extrabold tracking-[0.2em] text-[#f5821f] uppercase mb-3">
                Made by Giorgi · Supermoto Edition
              </div>
            ) : null}

            {mode === 'CRASHED' && crashInfo ? (
              <div className="mb-4 space-y-2.5">
                <div className="grid grid-cols-3 gap-2 bg-black/40 p-3 rounded-xl border border-amber-900/60">
                  <div>
                    <div className="text-[10px] font-bold text-stone-400">SCORE</div>
                    <div className="font-mono-num text-lg font-black text-amber-400">
                      {crashInfo.finalScore.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-stone-400">BEST</div>
                    <div className="font-mono-num text-lg font-black text-emerald-400">
                      {crashInfo.highScore.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-stone-400">WHEELIE</div>
                    <div className="font-mono-num text-lg font-black text-sky-300">
                      {crashInfo.bestTime.toFixed(1)}s
                    </div>
                  </div>
                </div>

                {!authUser ? (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-stone-900/90 border border-amber-400/50 text-left">
                    <span className="text-xs text-stone-300 font-semibold">
                      Sign in with Google to post your score to the Global Leaderboard.
                    </span>
                    <button
                      type="button"
                      onClick={() => void signInWithGoogleForLeaderboard()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs shrink-0 cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Sign In
                    </button>
                  </div>
                ) : (
                  <div className="text-xs font-bold text-emerald-300">
                    {crashInfo.globalRank > 0
                      ? `Posted to Global ${crashInfo.mapName} Leaderboard (Rank #${crashInfo.globalRank})`
                      : `Synced to Global ${crashInfo.mapName} Leaderboard as ${riderName}`}
                  </div>
                )}
              </div>
            ) : null}

            {/* Concise Controls Reference */}
            <div className="bg-black/40 p-3 rounded-xl border border-amber-900/60 mb-4 sm:mb-5 text-[11px] sm:text-xs text-stone-200 space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-left">
                <span>Throttle / Brake</span>
                <span className="font-mono-num text-amber-300 font-bold shrink-0">W / S or ↑ / ↓</span>
              </div>
              <div className="flex items-center justify-between gap-3 text-left">
                <span>Wheelie / Lean Forward</span>
                <span className="font-mono-num text-amber-300 font-bold shrink-0">A / D or ← / →</span>
              </div>
              <div className="flex items-center justify-between gap-3 text-left">
                <span>Stoppie / Wheelie Combos</span>
                <span className="font-mono-num text-amber-300 font-bold shrink-0">Shift+S · 1–4</span>
              </div>
              <div className="flex items-center justify-between gap-3 text-left">
                <span>Seat / Hand / Foot Drag / Super</span>
                <span className="font-mono-num text-sky-300 font-bold shrink-0">1 · 2 · 3 · 4</span>
              </div>
              <div className="flex items-center justify-between gap-3 text-left">
                <span>Bike / Helmet / Rider / Pause</span>
                <span className="font-mono-num text-amber-300 font-bold shrink-0">F · G · H · P</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                data-start="true"
                onClick={() => startGame(true)}
                className="flex-1 py-3 px-4 sm:px-5 rounded-xl bg-[#f5821f] hover:bg-[#ff9336] text-white font-display font-black text-base sm:text-lg tracking-wide shadow-lg border-b-4 border-[#b85606] transition cursor-pointer"
              >
                {mode === 'CRASHED' ? 'RIDE AGAIN (SPACE)' : 'RIDE NOW (SPACE)'}
              </button>
              <button
                type="button"
                onClick={() => setLbOpen(true)}
                aria-label="Open Leaderboard"
                className="px-4 py-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 font-black text-sm border border-stone-600 cursor-pointer"
              >
                <Trophy className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Pause Overlay */}
      {paused ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-stone-900 border-2 border-amber-400 rounded-2xl p-6 w-full max-w-xs text-center text-white shadow-2xl">
            <h2 className="font-display text-2xl font-black tracking-wide text-amber-400 mb-1">PAUSED</h2>
            <p className="text-xs text-stone-400 mb-4">Press P or Esc to resume riding</p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => togglePause(false)}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => startGame(true)}
                className="w-full py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-white font-bold text-sm cursor-pointer"
              >
                Restart Run
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Bottom Touch / Mouse Arcade Controls */}
      <div className="fixed bottom-3 left-2.5 right-2.5 sm:bottom-4 sm:left-4 sm:right-4 flex items-end justify-between z-20 pointer-events-none">
        <div className="flex gap-1.5 sm:gap-2.5 pointer-events-auto">
          <button
            id="btnLeanBack"
            type="button"
            aria-label="Pull Wheelie"
            {...bindHoldHandlers('leanBack')}
            className="ctrl-btn w-14 h-14 sm:w-20 sm:h-20 flex flex-col items-center justify-center text-stone-900 cursor-pointer"
          >
            <span className="text-[10px] sm:text-sm font-black">
              {currentMap.stunt ? 'BACKFLIP' : 'WHEELIE'}
            </span>
          </button>

          <button
            id="btnLeanFwd"
            type="button"
            aria-label="Lean Forward"
            {...bindHoldHandlers('leanForward')}
            className="ctrl-btn w-14 h-14 sm:w-20 sm:h-20 flex flex-col items-center justify-center text-stone-900 cursor-pointer"
          >
            <span className="text-[10px] sm:text-sm font-black">
              {currentMap.stunt ? 'FRONTFLIP' : 'LEAN'}
            </span>
          </button>

          <button
            type="button"
            onClick={cycleBike}
            aria-label="Switch Bike"
            className="ctrl-btn w-12 h-14 sm:w-16 sm:h-20 flex flex-col items-center justify-center text-stone-900 cursor-pointer"
          >
            <span className="text-[11px] sm:text-xs font-black text-amber-600">[F]</span>
            <span className="text-[9px] sm:text-[10px] font-black">BIKE</span>
          </button>
        </div>

        {mode === 'PLAYING' ? (
          <div className="hidden md:flex items-center gap-1.5 pointer-events-auto bg-stone-950/75 border border-stone-700/80 rounded-xl px-2 py-1.5 shadow-lg">
            {[
              { id: 1, label: 'Seat' },
              { id: 2, label: 'Hand' },
              { id: 3, label: 'Foot' },
              { id: 4, label: 'Super' },
            ].map((tr) => (
              <button
                key={tr.id}
                type="button"
                aria-label={`Hold trick ${tr.id} ${tr.label}`}
                {...bindTrickHoldHandlers(tr.id)}
                className="px-2 py-1 rounded-lg bg-stone-800 hover:bg-amber-500 hover:text-stone-950 text-stone-100 text-[11px] font-black border border-stone-600 cursor-pointer transition"
              >
                <span className="text-amber-400 mr-1">{tr.id}</span>
                {tr.label}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex gap-1.5 sm:gap-2.5 pointer-events-auto">
          <button
            id="btnBrake"
            type="button"
            aria-label="Brake"
            {...bindHoldHandlers('brake')}
            className="ctrl-btn ctrl-btn-brake w-14 h-14 sm:w-20 sm:h-20 flex flex-col items-center justify-center text-stone-900 cursor-pointer"
          >
            <span className="text-[11px] sm:text-sm font-black text-red-600">BRAKE</span>
          </button>

          <button
            id="btnGas"
            type="button"
            aria-label="Throttle"
            {...bindHoldHandlers('gas')}
            className="ctrl-btn ctrl-btn-gas w-16 h-14 sm:w-24 sm:h-20 flex flex-col items-center justify-center text-stone-900 cursor-pointer"
          >
            <span className="text-xs sm:text-base font-black text-emerald-700">GAS</span>
          </button>
        </div>
      </div>

      {/* Modals */}
      <LeaderboardModal
        open={lbOpen}
        filter={lbFilter}
        onChangeFilter={setLbFilter}
        rows={leaderboardRows}
        riderName={riderName}
        onChangeRiderName={handleChangeRiderName}
        user={authUser}
        globalLive={globalLive}
        globalError={globalError}
        pendingCount={pendingRuns.length}
        roomCode={mpClient?.roomCode || null}
        onSignIn={() => void signInWithGoogleForLeaderboard()}
        onSignOut={() => void signOutFromLeaderboard()}
        onClose={() => setLbOpen(false)}
      />

      <ShopModal
        open={shopOpen}
        bikes={bikes}
        currentBikeIndex={currentBikeIdx}
        shop={shopRef.current}
        onEquip={(idx) => equipBikeIndex(idx, true)}
        onBuy={handleBuyBike}
        onOpenCustomize={() => {
          setShopOpen(false);
          setCustomOpen(true);
        }}
        onOpenCodes={() => {
          setShopOpen(false);
          setPwOpen(true);
        }}
        onClose={() => setShopOpen(false)}
      />

      <CustomizeModal
        open={customOpen}
        bikes={bikes}
        currentBikeIndex={currentBikeIdx}
        shop={shopRef.current}
        onSelectBike={(idx) => equipBikeIndex(idx, true)}
        onBuyChiBattery={handleBuyChiBattery}
        onToggleChiBattery={handleToggleChiBattery}
        onBuyColor={handleBuyColor}
        onEquipColor={handleEquipColor}
        onToggleGutsSeat={handleToggleGutsSeat}
        onSetSeatBaseColor={handleSetSeatBaseColor}
        onSetSeatRibColor={handleSetSeatRibColor}
        onAddSticker={handleAddSticker}
        onRemoveSticker={handleRemoveSticker}
        onClearStickers={handleClearStickers}
        onOpenShop={() => {
          setCustomOpen(false);
          setShopOpen(true);
        }}
        onClose={() => setCustomOpen(false)}
      />

      <MultiplayerModal
        open={mpOpen}
        roomCode={mpClient?.roomCode || null}
        isHost={mpClient?.isHost || false}
        isLive={mpClient?.isRelayLive() || false}
        playerName={mpName}
        joinInput={mpJoinCode}
        statusText={mpClient?.statusText || ''}
        localScore={simRef.current.currentScore}
        remotePlayers={remoteList}
        bikes={bikes}
        onChangeName={(name) => {
          const clean = name.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 14) || 'RIDER';
          setMpName(clean);
          try {
            localStorage.setItem(STORAGE_MP_NAME_KEY, clean);
          } catch {
            // ignore
          }
          if (mpClient) {
            mpClient.playerName = clean;
            mpClient.pushState(true);
          }
        }}
        onChangeJoinInput={setMpJoinCode}
        onCreateServer={() => {
          if (!mpClient) return;
          const code = mpClient.generateRoomCode();
          mpClient.activateRoom(code, true, `Connecting to live relay for room ${code}...`);
          showToast(`SERVER CREATED: ${code}`, 'text-emerald-300');
        }}
        onJoinServer={() => {
          if (!mpClient) return;
          const code = mpJoinCode.replace(/[^a-zA-Z0-9]/g, '').trim().toUpperCase();
          if (code.length !== 4) {
            mpClient.statusText = 'Please enter a valid 4-character room code.';
            setMpTick((t) => t + 1);
            return;
          }
          mpClient.activateRoom(code, false, `Joining room ${code}...`);
          showToast(`JOINED ROOM: ${code}`, 'text-sky-300');
          setMpOpen(false);
          if (simRef.current.mode !== 'PLAYING') startGame();
        }}
        onLeaveServer={() => {
          mpClient?.teardown();
          showToast('LEFT MULTIPLAYER ROOM', 'text-stone-300');
        }}
        onCopyCode={() => {
          if (mpClient?.roomCode) copyRoomCode(mpClient.roomCode);
        }}
        onClose={() => setMpOpen(false)}
      />

      <PasswordModal
        open={pwOpen}
        onSubmit={handleSecretSubmit}
        onClose={() => setPwOpen(false)}
      />

      <CodesListModal
        open={codesListOpen}
        onApplyCode={(c) => {
          setCodesListOpen(false);
          handleSecretSubmit(c);
        }}
        onClose={() => setCodesListOpen(false)}
      />

      <ModMenuModal
        open={modOpen}
        inServer={!!mpClient?.roomCode}
        roomCode={mpClient?.roomCode || null}
        remotePlayers={remoteList}
        bikes={bikes}
        shop={shopRef.current}
        isSecretMapActive={currentMap.name === SECRET_SNOW_MAP.name}
        onKickPlayer={(playerId) => mpClient?.kickPlayer(playerId)}
        onSetMoney={handleModSetMoney}
        onToggleInfMoney={handleModToggleInfMoney}
        onDisableMoney={handleModDisableMoney}
        onActivateSecretMap={handleActivateSecretSnowMap}
        onClose={() => setModOpen(false)}
      />
    </div>
  );
}
