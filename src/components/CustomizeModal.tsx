import { BatteryCharging, Check, Palette, Plus, Sparkles, Sticker, Trash2, X, Zap } from 'lucide-react';
import { useState } from 'react';
import {
  CHIBATTERY_MAX_MPH,
  CHIBATTERY_PRICE,
  CUSTOM_COLORS,
  SEAT_COLORS,
  SEAT_RIB_COLORS,
  STICKER_DESIGNS,
  STICKER_TINTS,
  STICKER_ZONES,
} from '../game/config';
import { getEffectiveSpeedLimits, supportsChiBattery } from '../game/physics';
import type { BikeSpec, PlacedSticker, ShopState, StickerDesignId, StickerZoneId } from '../game/types';

interface CustomizeModalProps {
  open: boolean;
  bikes: BikeSpec[];
  currentBikeIndex: number;
  shop: ShopState;
  onSelectBike: (index: number) => void;
  onBuyChiBattery: (bikeId: string) => void;
  onToggleChiBattery: (bikeId: string) => void;
  onBuyColor: (bikeId: string, colorId: string) => void;
  onEquipColor: (bikeId: string, colorId: string | null) => void;
  onToggleGutsSeat: (bikeId: string) => void;
  onSetSeatBaseColor: (bikeId: string, hex: string | null) => void;
  onSetSeatRibColor: (bikeId: string, hex: string) => void;
  onAddSticker: (bikeId: string, sticker: PlacedSticker) => void;
  onRemoveSticker: (bikeId: string, stickerId: string) => void;
  onClearStickers: (bikeId: string) => void;
  onOpenShop: () => void;
  onClose: () => void;
}

export function CustomizeModal(props: CustomizeModalProps) {
  const {
    open,
    bikes,
    currentBikeIndex,
    shop,
    onSelectBike,
    onBuyChiBattery,
    onToggleChiBattery,
    onBuyColor,
    onEquipColor,
    onToggleGutsSeat,
    onSetSeatBaseColor,
    onSetSeatRibColor,
    onAddSticker,
    onRemoveSticker,
    onClearStickers,
    onOpenShop,
    onClose,
  } = props;

  const [stickerDesign, setStickerDesign] = useState<StickerDesignId>('blue_edition');
  const [stickerZone, setStickerZone] = useState<StickerZoneId>('shroud');
  const [stickerSize, setStickerSize] = useState<number>(1.15);
  const [stickerRot, setStickerRot] = useState<number>(0);
  const [stickerOffX, setStickerOffX] = useState<number>(0);
  const [stickerOffY, setStickerOffY] = useState<number>(0);
  const [stickerGlitter, setStickerGlitter] = useState<boolean>(true);
  const [stickerTint, setStickerTint] = useState<string>('#f1f5f9');

  if (!open) return null;

  const isBikeOwned = (b: BikeSpec) => b.price === 0 || shop.owned.includes(b.id);
  const ownedBikes = bikes
    .map((bike, index) => ({ bike, index }))
    .filter(({ bike }) => isBikeOwned(bike));

  const selectedBike = bikes[currentBikeIndex] || bikes[0];
  const chiEligible = supportsChiBattery(selectedBike);
  const chiOwned = chiEligible && shop.chiBatteryOwned.includes(selectedBike.id);
  const chiEquipped = chiOwned && shop.chiBatteryEquipped.includes(selectedBike.id);

  const ownedColorIds = shop.colorsOwned[selectedBike.id] || [];
  const equippedColorId = shop.colorEquipped[selectedBike.id] || null;
  const activeColor = CUSTOM_COLORS.find((c) => c.id === equippedColorId) || null;
  const activeSwatch = activeColor ? activeColor.hex : selectedBike.swatch;

  const gutsEquipped = (shop.gutsSeatEquipped || []).includes(selectedBike.id);
  const activeSeatBase = shop.seatBaseColor?.[selectedBike.id] || null;
  const activeSeatRib = shop.seatRibColor?.[selectedBike.id] || '#f8fafc';
  const bikeStickers = shop.stickers?.[selectedBike.id] || [];

  const handlePlaceSticker = () => {
    onAddSticker(selectedBike.id, {
      uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      designId: stickerDesign,
      zone: stickerZone,
      size: stickerSize,
      rotation: stickerRot,
      offsetX: stickerOffX,
      offsetY: stickerOffY,
      glitter: stickerGlitter,
      tintHex: stickerTint,
    });
  };

  const { maxMph } = getEffectiveSpeedLimits(selectedBike, false, chiEquipped);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Bike Customization"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-stone-900 text-stone-100 rounded-2xl border-2 border-sky-400/80 p-4 sm:p-5 w-full max-w-xl max-h-[88vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-sky-400 shrink-0" />
            <h2 className="font-display text-lg sm:text-xl font-black text-sky-300">Customize Ride</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenShop}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold border border-amber-400/50 cursor-pointer"
            >
              Bike Shop
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Customization"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold border border-stone-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Close
            </button>
          </div>
        </div>

        {/* Balance + Selected Bike Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 bg-stone-950/70 border border-stone-800 rounded-xl px-3 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-4 h-4 rounded-full border-2 border-white shrink-0"
              style={{ backgroundColor: activeSwatch }}
            />
            <div className="min-w-0">
              <div className="text-sm font-black text-white truncate">{selectedBike.name}</div>
              <div className="text-[11px] font-mono-num text-stone-400">
                Top Speed:{' '}
                <span className={chiEquipped ? 'text-sky-300 font-black' : 'text-amber-300 font-bold'}>
                  {maxMph} MPH
                </span>
                {chiEquipped ? ' · ChiBattery Active' : ''}
              </div>
            </div>
          </div>
          <div className="font-mono-num text-base font-black text-amber-300">
            {shop.moneyDisabled ? (
              <span className="text-rose-400">Disabled ($0)</span>
            ) : (
              `$${shop.inf ? '∞' : Math.floor(shop.money).toLocaleString()}`
            )}
          </div>
        </div>

        {/* Bike Picker Tabs (Owned Rides) */}
        <div className="mb-4">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400 mb-1.5">
            Select Your Bike
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ownedBikes.map(({ bike, index }) => {
              const selected = index === currentBikeIndex;
              const bikeColor = shop.colorEquipped[bike.id]
                ? CUSTOM_COLORS.find((c) => c.id === shop.colorEquipped[bike.id])?.hex || bike.swatch
                : bike.swatch;
              const hasChi = supportsChiBattery(bike) && shop.chiBatteryEquipped.includes(bike.id);
              return (
                <button
                  key={bike.id}
                  type="button"
                  onClick={() => onSelectBike(index)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                    selected
                      ? 'bg-sky-500/20 border-sky-400 text-white shadow'
                      : 'bg-stone-800/80 border-stone-700 text-stone-300 hover:border-stone-500'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/80 shrink-0"
                    style={{ backgroundColor: bikeColor }}
                  />
                  <span>{bike.name}</span>
                  {hasChi ? <Zap className="w-3 h-3 text-sky-300 shrink-0" /> : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* ChiBattery Upgrade Card */}
        <div className="mb-4 rounded-xl bg-stone-950/85 border border-sky-500/40 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 h-16 rounded-lg bg-white p-1 border border-stone-700 shrink-0 flex items-center justify-center overflow-hidden">
                <img
                  src="/assets/aistudio/image_b5dfef65.png"
                  alt="ChiBattery pack"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <BatteryCharging className="w-4 h-4 text-sky-400 shrink-0" />
                  <h3 className="text-sm font-black text-white">ChiBattery</h3>
                  <span className="font-mono-num text-[11px] font-black text-sky-300 bg-sky-500/15 px-1.5 py-0.5 rounded border border-sky-400/30">
                    {CHIBATTERY_MAX_MPH} MPH
                  </span>
                </div>
                <p className="text-xs text-stone-400 mt-0.5 leading-snug">
                  {chiEligible
                    ? 'High-output ribbed pack that boosts top speed to 400 MPH.'
                    : 'Not available on gas dirt bikes.'}
                </p>
                {chiEligible ? (
                  <div className="text-[11px] font-mono-num font-bold text-amber-300 mt-1">
                    ${CHIBATTERY_PRICE.toLocaleString()}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="shrink-0">
              {!chiEligible ? (
                <button
                  type="button"
                  disabled
                  aria-label="ChiBattery unavailable for gas dirt bikes"
                  className="px-3 py-2 rounded-lg bg-stone-800 text-stone-500 font-black text-xs border border-stone-700 cursor-not-allowed"
                >
                  Dirt Bike Excluded
                </button>
              ) : chiOwned ? (
                <button
                  type="button"
                  onClick={() => onToggleChiBattery(selectedBike.id)}
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg font-black text-xs cursor-pointer transition ${
                    chiEquipped
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
                      : 'bg-sky-500 hover:bg-sky-400 text-stone-950'
                  }`}
                >
                  {chiEquipped ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Equipped
                    </>
                  ) : (
                    'Equip'
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onBuyChiBattery(selectedBike.id)}
                  className="px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-stone-950 font-black text-xs cursor-pointer"
                >
                  Buy ${CHIBATTERY_PRICE.toLocaleString()}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Custom Paint Colors */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-300">
              Custom Paint Colors
            </h3>
            <span className="text-[11px] font-mono-num font-bold text-amber-300">$200,000 each</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Free Stock Finish */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-950/70 border border-stone-800 px-2.5 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-4 h-4 rounded-full border-2 border-white/80 shrink-0"
                  style={{ backgroundColor: selectedBike.swatch }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-black text-white leading-tight">Stock Factory</div>
                  <div className="text-[10px] text-stone-400 font-mono-num">Default</div>
                </div>
              </div>
              {equippedColorId === null ? (
                <span className="text-emerald-400 font-black text-[11px] shrink-0">Equipped</span>
              ) : (
                <button
                  type="button"
                  onClick={() => onEquipColor(selectedBike.id, null)}
                  className="px-2.5 py-1 rounded-lg bg-stone-700 hover:bg-stone-600 text-white font-black text-[11px] shrink-0 cursor-pointer"
                >
                  Equip
                </button>
              )}
            </div>

            {CUSTOM_COLORS.map((c) => {
              const isColorOwned = ownedColorIds.includes(c.id);
              const isColorEquipped = equippedColorId === c.id;
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-stone-950/70 border border-stone-800 px-2.5 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-4 h-4 rounded-full border-2 border-white/80 shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white leading-tight">{c.name}</div>
                      <div className="text-[10px] text-stone-400 font-mono-num">
                        {isColorOwned ? 'Owned' : `$${c.price.toLocaleString()}`}
                      </div>
                    </div>
                  </div>
                  {isColorEquipped ? (
                    <span className="text-emerald-400 font-black text-[11px] shrink-0">Equipped</span>
                  ) : isColorOwned ? (
                    <button
                      type="button"
                      onClick={() => onEquipColor(selectedBike.id, c.id)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-[11px] shrink-0 cursor-pointer"
                    >
                      Equip
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onBuyColor(selectedBike.id, c.id)}
                      aria-label={`Buy ${c.name} color`}
                      className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-[11px] shrink-0 cursor-pointer"
                    >
                      Buy ${c.price.toLocaleString()}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* GUTS Racing Seat Cover & Seat Color Customization */}
        <div className="mt-4 rounded-xl bg-stone-950/85 border border-rose-500/40 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-16 h-14 rounded-lg bg-white p-1 border border-stone-700 shrink-0 flex items-center justify-center overflow-hidden">
                <img
                  src="/assets/aistudio/image_0a151fd3.png"
                  alt="GUTS Racing Ribbed Seat Cover"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-black text-white">GUTS Ribbed Seat</h3>
                  <span className="text-[10px] font-black text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded border border-emerald-400/30">
                    FREE
                  </span>
                </div>
                <p className="text-xs text-stone-400 mt-0.5 leading-snug">
                  Add 6 angled GUTS traction ribs + racing side badge, and customize seat cover &amp; rib colors.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onToggleGutsSeat(selectedBike.id)}
              aria-label="Toggle GUTS Seat Cover"
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg font-black text-xs shrink-0 cursor-pointer transition ${
                gutsEquipped
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {gutsEquipped ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  GUTS Active
                </>
              ) : (
                'Equip GUTS Seat'
              )}
            </button>
          </div>

          {/* Seat Cover Color Swatches + Custom Color Picker */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-stone-300">
                Seat Cover Color
              </span>
              <span className="text-[10px] font-mono-num text-stone-400">
                {activeSeatBase ? activeSeatBase.toUpperCase() : 'STOCK'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSetSeatBaseColor(selectedBike.id, null)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer ${
                  activeSeatBase === null
                    ? 'bg-sky-500 text-stone-950 border-sky-300'
                    : 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700'
                }`}
              >
                Stock
              </button>
              {SEAT_COLORS.map((sc) => {
                const selected = activeSeatBase?.toLowerCase() === sc.hex.toLowerCase();
                return (
                  <button
                    key={sc.id}
                    type="button"
                    aria-label={`Seat Cover ${sc.name}`}
                    onClick={() => onSetSeatBaseColor(selectedBike.id, sc.hex)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      selected
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-stone-900 border-stone-700 text-stone-300 hover:border-stone-500'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/80 shrink-0"
                      style={{ backgroundColor: sc.hex }}
                    />
                    <span>{sc.name}</span>
                  </button>
                );
              })}
              <label
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-stone-900 border border-stone-700 text-[11px] font-bold text-stone-300 cursor-pointer"
                title="Custom Seat Cover Hex Color"
              >
                <span>Custom</span>
                <input
                  type="color"
                  aria-label="Custom Seat Cover Color"
                  value={activeSeatBase || '#18181b'}
                  onChange={(e) => onSetSeatBaseColor(selectedBike.id, e.target.value)}
                  className="w-5 h-4 bg-transparent border-0 cursor-pointer p-0"
                />
              </label>
            </div>
          </div>

          {/* GUTS Rib Color Swatches */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-stone-300">
                GUTS Rib Color
              </span>
              <span className="text-[10px] font-mono-num text-stone-400">
                {gutsEquipped ? 'Visible on Seat' : 'Equip GUTS Seat to view'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SEAT_RIB_COLORS.map((rc) => {
                const selected = activeSeatRib.toLowerCase() === rc.hex.toLowerCase();
                return (
                  <button
                    key={rc.id}
                    type="button"
                    aria-label={`GUTS Rib ${rc.name}`}
                    onClick={() => onSetSeatRibColor(selectedBike.id, rc.hex)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      selected
                        ? 'bg-emerald-500/20 border-emerald-400 text-white'
                        : 'bg-stone-900 border-stone-700 text-stone-300 hover:border-stone-500'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/80 shrink-0"
                      style={{ backgroundColor: rc.hex }}
                    />
                    <span>{rc.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Custom Sticker Studio */}
        <div className="mt-4 rounded-xl bg-stone-950/85 border border-indigo-400/50 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-16 h-14 rounded-lg bg-stone-900 border border-stone-700 shrink-0 overflow-hidden">
                <img
                  src="/assets/aistudio/image_ccbf7ead.png"
                  alt="Custom Glitter Stickers"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Sticker className="w-4 h-4 text-indigo-400 shrink-0" />
                  <h3 className="text-sm font-black text-white">Sticker Studio</h3>
                  <span className="text-[10px] font-black text-indigo-300 bg-indigo-500/20 px-1.5 py-0.5 rounded border border-indigo-400/40">
                    {bikeStickers.length} Applied
                  </span>
                </div>
                <p className="text-xs text-stone-400 mt-0.5 leading-snug">
                  Pick decal style, bike spot, size, angle &amp; offset, then stack stickers onto your ride.
                </p>
              </div>
            </div>
          </div>

          {/* 1. Sticker Design Picker */}
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-stone-300 mb-1.5">
              1. Sticker Design
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {STICKER_DESIGNS.map((d) => {
                const active = stickerDesign === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setStickerDesign(d.id);
                      setStickerTint(d.defaultTint);
                    }}
                    className={`text-left px-2 py-1.5 rounded-lg border cursor-pointer transition ${
                      active
                        ? 'bg-indigo-500/25 border-indigo-400 text-white'
                        : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-600'
                    }`}
                  >
                    <div className="text-[11px] font-black truncate">{d.name}</div>
                    <div className="text-[9px] text-stone-400 truncate">{d.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Where on Bike Picker */}
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-stone-300 mb-1.5">
              2. Where to Place
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STICKER_ZONES.map((z) => {
                const active = stickerZone === z.id;
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setStickerZone(z.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer ${
                      active
                        ? 'bg-indigo-500 text-white border-indigo-300'
                        : 'bg-stone-900 hover:bg-stone-800 text-stone-300 border-stone-700'
                    }`}
                  >
                    {z.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Size, Angle, Offset & Glitter Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-stone-900/70 rounded-xl p-2.5 border border-stone-800">
            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-stone-300 mb-1">
                <span>Size</span>
                <span className="font-mono-num text-indigo-300">{stickerSize.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                aria-label="Sticker Size"
                min={0.5}
                max={2.0}
                step={0.05}
                value={stickerSize}
                onChange={(e) => setStickerSize(parseFloat(e.target.value))}
                className="w-full accent-indigo-400 cursor-pointer"
              />
              <div className="flex gap-1 mt-1">
                {[
                  { label: 'S', v: 0.75 },
                  { label: 'M', v: 1.1 },
                  { label: 'L', v: 1.45 },
                  { label: 'XL', v: 1.85 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setStickerSize(preset.v)}
                    className="flex-1 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-[10px] font-black text-stone-200 border border-stone-700 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-stone-300 mb-1">
                <span>Angle</span>
                <span className="font-mono-num text-indigo-300">{stickerRot}°</span>
              </div>
              <input
                type="range"
                aria-label="Sticker Angle"
                min={-45}
                max={45}
                step={1}
                value={stickerRot}
                onChange={(e) => setStickerRot(parseInt(e.target.value, 10))}
                className="w-full accent-indigo-400 cursor-pointer"
              />
              <div className="flex items-center justify-between gap-2 mt-1.5">
                <button
                  type="button"
                  onClick={() => setStickerGlitter((g) => !g)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black border cursor-pointer ${
                    stickerGlitter
                      ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                      : 'bg-stone-800 border-stone-700 text-stone-400'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  Glitter: {stickerGlitter ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStickerRot(0);
                    setStickerOffX(0);
                    setStickerOffY(0);
                  }}
                  className="px-2 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-[10px] font-bold text-stone-300 border border-stone-700 cursor-pointer"
                >
                  Reset Pos
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-stone-300 mb-1">
                <span>Left / Right Offset</span>
                <span className="font-mono-num text-indigo-300">{stickerOffX}</span>
              </div>
              <input
                type="range"
                aria-label="Sticker Horizontal Offset"
                min={-25}
                max={25}
                step={1}
                value={stickerOffX}
                onChange={(e) => setStickerOffX(parseInt(e.target.value, 10))}
                className="w-full accent-indigo-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-stone-300 mb-1">
                <span>Up / Down Offset</span>
                <span className="font-mono-num text-indigo-300">{stickerOffY}</span>
              </div>
              <input
                type="range"
                aria-label="Sticker Vertical Offset"
                min={-25}
                max={25}
                step={1}
                value={stickerOffY}
                onChange={(e) => setStickerOffY(parseInt(e.target.value, 10))}
                className="w-full accent-indigo-400 cursor-pointer"
              />
            </div>
          </div>

          {/* Tint Swatches + Add Sticker CTA */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-stone-400 mr-0.5">Tint:</span>
              {STICKER_TINTS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-label={`Sticker Tint ${t.name}`}
                  onClick={() => setStickerTint(t.hex)}
                  className={`w-5 h-5 rounded-full border-2 cursor-pointer transition ${
                    stickerTint.toLowerCase() === t.hex.toLowerCase()
                      ? 'border-white scale-110'
                      : 'border-stone-600'
                  }`}
                  style={{ backgroundColor: t.hex }}
                  title={t.name}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handlePlaceSticker}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-black text-xs cursor-pointer shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Sticker
            </button>
          </div>

          {/* Applied Stickers List */}
          {bikeStickers.length > 0 ? (
            <div className="space-y-1.5 pt-1 border-t border-stone-800">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400">
                  Stickers on {selectedBike.name}
                </span>
                <button
                  type="button"
                  onClick={() => onClearStickers(selectedBike.id)}
                  className="text-[11px] font-bold text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  Clear All
                </button>
              </div>
              <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                {bikeStickers.map((st) => {
                  const dName = STICKER_DESIGNS.find((d) => d.id === st.designId)?.name || st.designId;
                  const zName = STICKER_ZONES.find((z) => z.id === st.zone)?.name || st.zone;
                  return (
                    <div
                      key={st.uid}
                      className="flex items-center justify-between gap-2 rounded-lg bg-stone-900 border border-stone-800 px-2.5 py-1.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full border border-white/80 shrink-0"
                          style={{ backgroundColor: st.tintHex }}
                        />
                        <div className="text-[11px] font-bold text-stone-200 truncate">
                          {dName} <span className="text-stone-400">on {zName}</span>{' '}
                          <span className="font-mono-num text-indigo-300">
                            ({st.size.toFixed(1)}x, {st.rotation}°)
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveSticker(selectedBike.id, st.uid)}
                        aria-label={`Remove ${dName} sticker`}
                        className="p-1 rounded bg-stone-800 hover:bg-rose-600 text-stone-300 hover:text-white cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
