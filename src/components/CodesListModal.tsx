import { KeyRound, Play, X } from 'lucide-react';
import { SECRET_CODES } from '../game/config';

interface CodesListModalProps {
  open: boolean;
  onApplyCode: (code: string) => void;
  onClose: () => void;
}

const BADGE_CLASSES: Record<string, string> = {
  VEHICLE: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  CASH: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  MODS: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/40',
  DIRECTORY: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
};

export function CodesListModal({ open, onApplyCode, onClose }: CodesListModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[105] flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="All Secret Codes"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-stone-900 text-stone-100 rounded-2xl border-2 border-amber-400 p-5 w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="font-display text-lg sm:text-xl font-black text-amber-300">
              All Secret Codes
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Secret Codes List"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold border border-stone-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
        </div>

        <p className="text-xs text-stone-400 mb-3">
          Open Codes from the Shop (or press <span className="font-mono-num text-stone-200">`</span>) and type any code below:
        </p>

        <div className="space-y-2">
          {SECRET_CODES.map((entry) => (
            <div
              key={entry.code}
              className="flex items-center justify-between gap-3 rounded-xl bg-stone-950/85 border border-stone-800 px-3.5 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                  <code className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/50 text-amber-300 font-mono-num font-black text-sm tracking-wider">
                    {entry.code}
                  </code>
                  <span className="text-sm font-black text-white">{entry.title}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-black ${
                      BADGE_CLASSES[entry.badge] || 'bg-stone-800 text-stone-300 border-stone-700'
                    }`}
                  >
                    {entry.badge}
                  </span>
                </div>
                <p className="text-xs text-stone-400 leading-snug">{entry.effect}</p>
              </div>

              {entry.code !== '04121401' ? (
                <button
                  type="button"
                  onClick={() => onApplyCode(entry.code)}
                  aria-label={`Apply code ${entry.code}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs shrink-0 cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  Use
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
