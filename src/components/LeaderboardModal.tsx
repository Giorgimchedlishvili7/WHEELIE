import type { User } from 'firebase/auth';
import { Globe, LogIn, LogOut, Trophy, Users, X } from 'lucide-react';
import { MAPS } from '../game/config';
import type { DisplayLeaderboardRow, MapName } from '../game/types';

export type LeaderboardFilter = 'ALL' | MapName | 'ROOM';

interface LeaderboardModalProps {
  open: boolean;
  filter: LeaderboardFilter;
  onChangeFilter: (next: LeaderboardFilter) => void;
  rows: DisplayLeaderboardRow[];
  riderName: string;
  onChangeRiderName: (name: string) => void;
  user: User | null;
  globalLive: boolean;
  globalError: string | null;
  pendingCount: number;
  roomCode: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

export function LeaderboardModal(props: LeaderboardModalProps) {
  const {
    open,
    filter,
    onChangeFilter,
    rows,
    riderName,
    onChangeRiderName,
    user,
    globalLive,
    globalError,
    pendingCount,
    roomCode,
    onSignIn,
    onSignOut,
    onClose,
  } = props;

  if (!open) return null;

  const tabs: { id: LeaderboardFilter; label: string }[] = [
    { id: 'ALL', label: 'All Maps' },
    ...MAPS.map((m) => ({ id: m.name as LeaderboardFilter, label: m.name })),
    { id: 'ROOM', label: 'Room' },
  ];

  const medals = ['1st', '2nd', '3rd'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Global Leaderboard"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-stone-900 text-stone-100 rounded-2xl border-2 border-amber-400/80 p-5 w-full max-w-md max-h-[88vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-xl font-black tracking-tight text-amber-300">
              Global Leaderboard
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Leaderboard"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold border border-stone-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
        </div>

        {/* Cross-device sync status & Google Account Bar */}
        <div className="mb-3 p-3 rounded-xl bg-stone-950/90 border border-stone-800 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-stone-300">
              <Globe className={`w-3.5 h-3.5 ${globalLive ? 'text-emerald-400' : 'text-amber-400'}`} />
              {filter === 'ROOM'
                ? roomCode
                  ? `Live Room ${roomCode}`
                  : 'Multiplayer Room Scores'
                : globalLive
                  ? 'Live Cross-Device Rankings'
                  : globalError
                    ? 'Offline Cache Mode'
                    : 'Connecting to Global Board...'}
            </span>
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-300 text-[11px] font-bold cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                Sign Out
              </button>
            ) : null}
          </div>

          {user ? (
            <div className="text-xs text-emerald-300 font-semibold">
              Competing globally as <span className="font-black text-white">{riderName}</span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-stone-400">
                {pendingCount > 0
                  ? `${pendingCount} local best run${pendingCount > 1 ? 's' : ''} ready to post.`
                  : 'Sign in with Google to post your score globally.'}
              </span>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            </div>
          )}
        </div>

        {/* Map Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 mb-3" role="tablist" aria-label="Leaderboard Map Filter">
          {tabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-amber-500 border-amber-300 text-stone-950'
                    : 'bg-stone-800 border-stone-700 text-stone-300 hover:bg-stone-700'
                }`}
              >
                {tab.id === 'ROOM' ? (
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    {tab.label}
                  </span>
                ) : (
                  tab.label
                )}
              </button>
            );
          })}
        </div>

        {/* Rider Name Input */}
        <div className="mb-3">
          <label htmlFor="lbModalNameInput" className="block text-xs font-bold text-stone-400 mb-1">
            Your Rider Name
          </label>
          <input
            id="lbModalNameInput"
            type="text"
            maxLength={14}
            value={riderName === 'RIDER' ? '' : riderName}
            placeholder="RIDER"
            onChange={(e) => onChangeRiderName(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
            onKeyUp={(e) => e.stopPropagation()}
            className="w-full px-3 py-2 rounded-lg bg-stone-950 text-white font-bold border border-stone-700 outline-none focus:border-amber-400"
          />
        </div>

        {/* Ranked Entries */}
        <div className="space-y-1.5">
          {rows.length === 0 ? (
            <div className="text-center text-sm text-stone-400 py-6 font-semibold">
              {filter === 'ROOM'
                ? 'Join or create a multiplayer room to see live scores.'
                : 'No runs recorded on this board yet. Pop a wheelie to claim #1!'}
            </div>
          ) : (
            rows.map((row, idx) => {
              const detail = [row.bike, filter === 'ALL' ? row.map : ''].filter(Boolean).join(' · ');
              return (
                <div
                  key={`${row.id}-${idx}`}
                  className={`flex items-center gap-3 px-3 py-2 rounded-xl border text-sm ${
                    row.isMine
                      ? 'bg-amber-950/50 border-amber-400/80'
                      : 'bg-stone-950/75 border-stone-800'
                  }`}
                >
                  <span
                    className={`w-9 text-center font-mono-num text-xs font-black ${
                      idx === 0
                        ? 'text-amber-300'
                        : idx === 1
                          ? 'text-stone-300'
                          : idx === 2
                            ? 'text-orange-400'
                            : 'text-stone-500'
                    }`}
                  >
                    {medals[idx] || `#${idx + 1}`}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-extrabold text-white truncate">
                      {row.name}
                      {row.isMine ? <span className="ml-1.5 text-[11px] text-amber-300 font-bold">(You)</span> : null}
                    </div>
                    {detail ? <div className="text-[11px] text-stone-400 truncate">{detail}</div> : null}
                  </div>
                  <span className="font-mono-num text-amber-400 font-black text-sm">
                    {row.score.toLocaleString()}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
