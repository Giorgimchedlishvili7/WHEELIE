export type BikeStyleType =
  | 'slate_ebike'
  | 'dirtbike'
  | 'stark_varg'
  | 'surron'
  | 'ebox_pit'
  | 'kawasaki'
  | 'golf_cart'
  | 'corn_ebike'
  | 'mtb_300'
  | 'bat_bike'
  | 'batmobile';

export interface BikeColors {
  body: string;
  fender: string;
  swing: string;
  fork: string;
  accent?: string;
  num?: string;
}

export interface BikeSpec {
  id: string;
  name: string;
  swatch: string;
  styleType: BikeStyleType;
  wheelRadius: number;
  wheelbase: number;
  scale: number;
  maxMph: number;
  maxSpeed: number;
  accel: number;
  gasLiftTorque: number;
  leanBackTorque: number;
  leanFwdTorque: number;
  brakeDropTorque: number;
  baseMultiplier: number;
  soundType: 'electric' | 'gas' | 'ebox';
  hasExhaust: boolean;
  price: number;
  colors?: BikeColors;
}

export type MapName = 'AUTUMN' | 'SNOW' | 'DESERT' | 'NIGHT' | 'STUNT PARK' | 'SNOW VILLAGE';

export interface MapTheme {
  name: MapName;
  stunt?: boolean;
  snowVillage?: boolean;
  sky: [string, string, string];
  foliage: string;
  trunk: string;
  bush: string;
  fence: string;
  curb: string;
  road: string;
}

export interface HelmetOption {
  name: string;
  color: string | null;
  full?: boolean;
  stripe?: string;
  vent?: boolean;
}

export interface CustomPaintColor {
  id: string;
  name: string;
  hex: string;
  price: number;
}

export interface RiderPose {
  hx: number;
  hy: number;
  leanAbs: number;
  leanW: number;
  leanAdd: number;
  fSeat: number;
  hand: number;
  foot: number;
  superman: number;
}

export interface SuspensionState {
  rearComp: number;
  rearVel: number;
  frontComp: number;
  frontVel: number;
}

export interface StuntState {
  origin: number;
  y: number;
  vy: number;
  rot: number;
  rotVel: number;
  rot0: number;
  air: boolean;
  airT: number;
  maxH: number;
  trickT: number;
  camH: number;
  combo: number;
  end: number;
  grace: number;
  pts: [number, number][];
  pads: [number, number][];
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  isSpark: boolean;
}

export interface FloatingText {
  text: string;
  x: number;
  y: number;
  vy: number;
  alpha: number;
  color: string;
}

export interface InputState {
  gas: boolean;
  brake: boolean;
  leanBack: boolean;
  leanForward: boolean;
  stoppie: boolean;
}

export type GameMode = 'START' | 'PLAYING' | 'CRASHED';

export interface GlobalLeaderboardRecord {
  uid: string;
  name: string;
  score: number;
  bike: string;
  map: MapName;
  bestWheelieTime: number;
  autumnScore: number;
  autumnBike: string;
  snowScore: number;
  snowBike: string;
  desertScore: number;
  desertBike: string;
  nightScore: number;
  nightBike: string;
  stuntParkScore: number;
  stuntParkBike: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DisplayLeaderboardRow {
  id: string;
  name: string;
  score: number;
  bike: string;
  map: string;
  isMine?: boolean;
}

export interface LocalRunEntry {
  id: string;
  name: string;
  score: number;
  bike: string;
  map: MapName;
  bestWheelieTime: number;
  t: number;
}

export type StickerDesignId =
  | 'blue_edition'
  | 'twin_bulls'
  | 'ext_edition'
  | 'guts_decal'
  | 'bat_emblem'
  | 'lightning_bolt'
  | 'star_crown'
  | 'number_67';

export type StickerZoneId =
  | 'shroud'
  | 'front_plate'
  | 'rear_fender'
  | 'frame'
  | 'swingarm'
  | 'seat_side';

export interface PlacedSticker {
  uid: string;
  designId: StickerDesignId;
  zone: StickerZoneId;
  size: number;
  rotation: number;
  offsetX: number;
  offsetY: number;
  glitter: boolean;
  tintHex: string;
}

export interface TimedBikeMilestone {
  secondsRequired: number;
  bike: BikeSpec;
}

export interface ShopState {
  money: number;
  owned: string[];
  inf: boolean;
  moneyDisabled?: boolean;
  modUnlocked?: boolean;
  secret: boolean;
  golf?: boolean;
  secretSnowMap?: boolean;
  shown: number;
  playSeconds: number;
  timedUnlocked: string[];
  chiBatteryOwned: string[];
  chiBatteryEquipped: string[];
  colorsOwned: Record<string, string[]>;
  colorEquipped: Record<string, string>;
  gutsSeatEquipped: string[];
  seatBaseColor: Record<string, string>;
  seatRibColor: Record<string, string>;
  stickers: Record<string, PlacedSticker[]>;
}

export interface RemotePlayerPacket {
  type?: string;
  id: string;
  name: string;
  bikeIndex: number;
  bikeId: string;
  helmet: number;
  trickId: number;
  worldX: number;
  speed: number;
  mph: number;
  wheelAngle: number;
  stoppieAngle: number;
  normalRider: boolean;
  handDrag: number;
  footDrag?: number;
  superman?: number;
  seatStand: number;
  score: number;
  mode: GameMode;
  ts: number;
  updatedAt: number;
  renderWorldX: number;
  renderWheelAngle: number;
  renderSeatStand: number;
  renderWheelRot: number;
}
