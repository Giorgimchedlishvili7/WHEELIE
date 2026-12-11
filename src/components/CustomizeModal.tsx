import { BatteryCharging, Check, Palette, X, Zap } from 'lucide-react';
import { CHIBATTERY_MAX_MPH, CHIBATTERY_PRICE, CUSTOM_COLORS } from '../game/config';
import { getEffectiveSpeedLimits, supportsChiBattery } from '../game/physics';
import type { BikeSpec, ShopState } from '../game/types';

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
    onOpenShop,
    onClose,
  } = props;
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
      </div>
    </div>
  );
}
