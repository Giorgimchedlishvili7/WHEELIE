import { KeyRound, Palette, ShoppingBag, X } from 'lucide-react';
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
      <div className="bg-stone-900 text-stone-100 rounded-2xl border-2 border-amber-400/80 p-5 w-full max-w-md max-h-[85vh] overflow-y-auto shadow-2xl">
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
          Earn cash by holding wheelies and stoppies. Spend it on high-speed bikes.
        </p>

        <div className="mb-3 font-mono-num text-lg font-black text-amber-300">
          Balance:{' '}
          {shop.moneyDisabled ? (
            <span className="text-rose-400">Disabled ($0)</span>
          ) : (
            `$${shop.inf ? '∞' : Math.floor(shop.money).toLocaleString()}`
          )}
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
