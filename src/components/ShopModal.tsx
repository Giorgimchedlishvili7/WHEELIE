import { Clock, KeyRound, Lock, Palette, ShoppingBag, Unlock, X } from 'lucide-react';
import { TIMED_SECRET_BIKES } from '../game/config';
import { getNextTimedMilestone } from '../game/physics';
import type { BikeSpec, ShopState } from '../game/types';

interface ShopModalProps {
  open: boolean;
  bikes: BikeSpec[];
  currentBikeIndex: number;
  shop: ShopState;
  onEquip: (index: number) => void;
  onBuy: (index: number) => void;
  onOpenCustomize?: () => void;
  onOpenCodes?: () => void;
  onClose: () => void;
}

export function ShopModal(props: ShopModalProps) {
  const { open, bikes, currentBikeIndex, shop, onEquip, onBuy, onOpenCustomize, onOpenCodes, onClose } = props;
  if (!open) return null;

  const isOwned = (b: BikeSpec) => b.price === 0 || shop.owned.includes(b.id);
  const elapsedSec = Math.floor(shop.playSeconds || 0);
  const nextMilestone = getNextTimedMilestone(elapsedSec);
  const remainingSec = Math.max(0, nextMilestone.secondsRequired - elapsedSec);
  const prevStep =
    nextMilestone.secondsRequired <= 500
      ? 0
      : nextMilestone.secondsRequired === 1000
        ? 500
        : nextMilestone.secondsRequired - 1000;
  const span = Math.max(1, nextMilestone.secondsRequired - prevStep);
  const progressPct = Math.min(100, Math.max(0, Math.round(((elapsedSec - prevStep) / span) * 100)));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Bike Shop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-stone-900 text-stone-100 rounded-2xl border-2 border-amber-400/80 p-5 w-full max-w-lg max-h-[88vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-xl font-black text-amber-300">Bike Garage</h2>
          </div>
          <div className="flex items-center gap-1.5">
            {onOpenCustomize ? (
              <button
                type="button"
                onClick={onOpenCustomize}
                aria-label="Open Customization"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-xs font-bold border border-sky-400/50 cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5" />
                Customize
              </button>
            ) : null}
            {onOpenCodes ? (
              <button
                type="button"
                onClick={onOpenCodes}
                aria-label="Secret Codes"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold border border-amber-400/50 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Codes
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Bike Garage"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold border border-stone-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Close
            </button>
          </div>
        </div>

        <p className="text-xs text-stone-400 mb-3">
          Earn cash by holding wheelies and stoppies. Ride longer to auto-unlock secret bikes at 500s, 1,000s, and every 1,000s!
        </p>

        <div className="mb-3 font-mono-num text-lg font-black text-amber-300">
          Balance:{' '}
          {shop.moneyDisabled ? (
            <span className="text-rose-400">Disabled ($0)</span>
          ) : (
            `$${shop.inf ? '∞' : Math.floor(shop.money).toLocaleString()}`
          )}
        </div>

        {/* Timed Secret Bike Unlocks */}
        <div className="mb-4 rounded-xl bg-stone-950 border border-amber-400/40 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
              <Clock className="w-3.5 h-3.5" />
              <span>Timed Secret Bikes</span>
            </div>
            <span className="font-mono-num text-[11px] font-black text-sky-300">
              {elapsedSec.toLocaleString()}s Ridden · Next {nextMilestone.secondsRequired.toLocaleString()}s ({remainingSec}s left)
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-stone-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-sky-400 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {TIMED_SECRET_BIKES.slice(0, 4).map((m) => {
              const unlocked = elapsedSec >= m.secondsRequired;
              const thumbSrc =
                m.bike.id === 'batmobile' || m.bike.styleType === 'batmobile'
                  ? '/assets/aistudio/image_037108f4.png'
                  : m.bike.id === 'bat_bike' || m.bike.styleType === 'bat_bike'
                    ? '/assets/aistudio/image_0887dcf1.png'
                    : null;
              return (
                <div
                  key={m.bike.id}
                  className={`flex items-center gap-2 rounded-lg p-2 border ${
                    unlocked
                      ? 'bg-emerald-950/35 border-emerald-500/40'
                      : 'bg-stone-900/90 border-stone-800'
                  }`}
                >
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={m.bike.name}
                      className="w-11 h-8 rounded object-cover border border-stone-700 shrink-0 bg-black"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-black text-white truncate">{m.bike.name}</div>
                    <div className="text-[10px] font-mono-num text-stone-400">
                      {m.secondsRequired.toLocaleString()}s · {m.bike.maxMph} MPH
                    </div>
                  </div>
                  {unlocked ? (
                    <Unlock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
          <div className="text-[10px] text-stone-400 font-medium">
            + Unlocks a new custom tier every +1,000s (2,000s, 3,000s, 4,000s, 5,000s, 6,000s...).
          </div>
        </div>

        <div className="divide-y divide-stone-800">
          {bikes.map((bike, i) => {
            const owned = isOwned(bike);
            const equipped = i === currentBikeIndex;
            return (
              <div key={bike.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/80 shrink-0"
                    style={{ backgroundColor: bike.swatch }}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-white truncate">{bike.name}</div>
                    <div className="text-[11px] text-stone-400 font-mono-num">
                      Top {bike.maxMph} MPH · {bike.baseMultiplier}x Base
                    </div>
                  </div>
                </div>

                {equipped ? (
                  <span className="text-emerald-400 font-black text-xs shrink-0">Equipped</span>
                ) : owned ? (
                  <button
                    type="button"
                    onClick={() => onEquip(i)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs shrink-0 cursor-pointer"
                  >
                    Equip
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onBuy(i)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs shrink-0 cursor-pointer"
                  >
                    Buy ${bike.price.toLocaleString()}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
