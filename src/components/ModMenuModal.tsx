import { Ban, Check, DollarSign, Shield, Snowflake, UserX, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BikeSpec, RemotePlayerPacket, ShopState } from '../game/types';

interface ModMenuModalProps {
  open: boolean;
  inServer: boolean;
  roomCode: string | null;
  remotePlayers: RemotePlayerPacket[];
  bikes: BikeSpec[];
  shop: ShopState;
  isSecretMapActive: boolean;
  onKickPlayer: (playerId: string) => void;
  onSetMoney: (amount: number) => void;
  onToggleInfMoney: () => void;
  onDisableMoney: () => void;
  onActivateSecretMap: () => void;
  onClose: () => void;
}

export function ModMenuModal(props: ModMenuModalProps) {
  const {
    open,
    inServer,
    roomCode,
    remotePlayers,
    bikes,
    shop,
    isSecretMapActive,
    onKickPlayer,
    onSetMoney,
    onToggleInfMoney,
    onDisableMoney,
    onActivateSecretMap,
    onClose,
  } = props;

  const [moneyInput, setMoneyInput] = useState(String(Math.floor(shop.money)));

  useEffect(() => {
    if (open) {
      setMoneyInput(String(Math.floor(shop.money)));
    }
  }, [open, shop.money]);

  if (!open) return null;

  const bikeNameFor = (p: RemotePlayerPacket) =>
    bikes[p.bikeIndex]?.name || bikes.find((b) => b.id === p.bikeId)?.name || 'E-BIKE';

  const handleSubmitMoney = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.max(0, Math.min(999999999, Math.floor(Number(moneyInput) || 0)));
    onSetMoney(parsed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Giorgi Mod Menu"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-stone-900 text-stone-100 rounded-2xl border-2 border-fuchsia-400/80 p-5 w-full max-w-md max-h-[88vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-fuchsia-400 shrink-0" />
            <h2 className="font-display text-xl font-black text-fuchsia-300 tracking-tight">
              GIORGI MOD MENU
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Mod Menu"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold border border-stone-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
        </div>

        {inServer ? (
          /* SERVER MODE: Kick Players Out */
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-stone-950 border border-fuchsia-500/40 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400">
                  Server Moderation
                </div>
                <div className="text-sm font-black text-emerald-300 font-mono-num">
                  Room {roomCode} · {remotePlayers.length} Other Rider{remotePlayers.length === 1 ? '' : 's'}
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black uppercase">
                In Server
              </span>
            </div>

            {remotePlayers.length === 0 ? (
              <div className="rounded-xl bg-stone-950/75 border border-stone-800 p-5 text-center text-sm text-stone-400 font-semibold">
                No other players in this server yet. Wait for riders to join room {roomCode} to kick them out.
              </div>
            ) : (
              <div className="space-y-2">
                {remotePlayers.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-stone-950 border border-stone-800"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-black text-white truncate">{p.name || 'RIDER'}</div>
                      <div className="text-[11px] text-stone-400 font-mono-num truncate">
                        {bikeNameFor(p)} · {Math.floor(p.score || 0).toLocaleString()} pts · {Math.floor(p.mph || 0)} MPH
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onKickPlayer(p.id)}
                      aria-label={`Kick ${p.name || 'RIDER'}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shrink-0 cursor-pointer"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      Kick
                    </button>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] text-stone-400 text-center pt-1">
              Money editing and the secret map are available when not in a multiplayer server.
            </p>
          </div>
        ) : (
          /* SOLO MODE: Change Money + Secret Decorated Snow Map */
          <div className="space-y-4">
            {/* Money Editor */}
            <div className="rounded-xl bg-stone-950 border border-amber-400/40 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-black text-amber-300">
                  <DollarSign className="w-4 h-4" />
                  <span>Change Money Amount</span>
                </div>
                <span className="font-mono-num text-xs font-black text-white bg-stone-900 px-2 py-1 rounded border border-stone-700">
                  {shop.moneyDisabled
                    ? 'DISABLED ($0)'
                    : shop.inf
                      ? 'INFINITE ($∞)'
                      : `$${Math.floor(shop.money).toLocaleString()}`}
                </span>
              </div>

              <form onSubmit={handleSubmitMoney} className="flex gap-2">
                <label htmlFor="modMoneyInput" className="sr-only">
                  Money Amount
                </label>
                <input
                  id="modMoneyInput"
                  type="number"
                  min={0}
                  max={999999999}
                  value={moneyInput}
                  onChange={(e) => setMoneyInput(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  onKeyUp={(e) => e.stopPropagation()}
                  placeholder="Enter cash amount..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-stone-900 text-white font-mono-num font-bold text-sm border border-stone-700 outline-none focus:border-fuchsia-400"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs shrink-0 cursor-pointer"
                >
                  Set Money
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {[0, 50000, 200000, 1000000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setMoneyInput(String(amt));
                      onSetMoney(amt);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-[11px] font-mono-num font-bold border border-stone-700 cursor-pointer"
                  >
                    ${amt.toLocaleString()}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onToggleInfMoney}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer ${
                    shop.inf
                      ? 'bg-emerald-500 text-stone-950 border-emerald-300'
                      : 'bg-stone-800 hover:bg-stone-700 text-emerald-300 border-stone-700'
                  }`}
                >
                  {shop.inf ? 'Inf: ON' : 'Inf Money'}
                </button>
                <button
                  type="button"
                  onClick={onDisableMoney}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer ${
                    shop.moneyDisabled
                      ? 'bg-rose-500 text-white border-rose-300'
                      : 'bg-stone-800 hover:bg-stone-700 text-rose-300 border-stone-700'
                  }`}
                >
                  <Ban className="w-3 h-3" />
                  Disable Money
                </button>
              </div>
            </div>

            {/* Secret Snow Village Map */}
            <div className="rounded-xl bg-stone-950 border border-sky-400/50 p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-black text-sky-300">
                    <Snowflake className="w-4 h-4" />
                    <span>Secret Map: Snow Village</span>
                  </div>
                  <p className="text-xs text-stone-400 mt-0.5 leading-snug">
                    Winter road covered in snow on the ground lined with festive decorated houses and twinkling lights.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onActivateSecretMap}
                className={`w-full py-2.5 px-4 rounded-xl font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  isSecretMapActive
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
                    : 'bg-sky-500 hover:bg-sky-400 text-stone-950'
                }`}
              >
                {isSecretMapActive ? (
                  <>
                    <Check className="w-4 h-4" />
                    Snow Village Active
                  </>
                ) : shop.secretSnowMap ? (
                  'Switch to Snow Village Map'
                ) : (
                  'Unlock & Play Snow Village'
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
