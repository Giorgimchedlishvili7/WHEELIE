import { Copy, Globe, X } from 'lucide-react';
import type { BikeSpec, RemotePlayerPacket } from '../game/types';

interface MultiplayerModalProps {
  open: boolean;
  roomCode: string | null;
  isHost: boolean;
  isLive: boolean;
  playerName: string;
  joinInput: string;
  statusText: string;
  localScore: number;
  remotePlayers: RemotePlayerPacket[];
  bikes: BikeSpec[];
  onChangeName: (name: string) => void;
  onChangeJoinInput: (code: string) => void;
  onCreateServer: () => void;
  onJoinServer: () => void;
  onLeaveServer: () => void;
  onCopyCode: () => void;
  onClose: () => void;
}

export function MultiplayerModal(props: MultiplayerModalProps) {
  const {
    open,
    roomCode,
    isHost,
    isLive,
    playerName,
    joinInput,
    statusText,
    localScore,
    remotePlayers,
    bikes,
    onChangeName,
    onChangeJoinInput,
    onCreateServer,
    onJoinServer,
    onLeaveServer,
    onCopyCode,
    onClose,
  } = props;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Online Multiplayer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-stone-900 text-stone-100 rounded-2xl border-2 border-emerald-400/80 p-5 w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-emerald-400" />
            <h2 className="font-display text-xl font-black text-emerald-300">Online Ride Room</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Multiplayer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold border border-stone-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
        </div>

        <div className="mb-4">
          <label htmlFor="mpModalNameInput" className="block text-xs font-bold text-stone-400 mb-1">
            Your Rider Name
          </label>
          <input
            id="mpModalNameInput"
            type="text"
            maxLength={14}
            value={playerName}
            placeholder="RIDER"
            onChange={(e) => onChangeName(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            onKeyUp={(e) => e.stopPropagation()}
            className="w-full px-3 py-2 rounded-lg bg-stone-950 text-white font-bold border border-stone-700 outline-none focus:border-emerald-400"
          />
        </div>

        {roomCode ? (
          <div className="mb-4 p-4 rounded-xl bg-stone-950/90 border border-emerald-500/60 text-center">
            <div className="flex items-center justify-between gap-2 mb-1 text-xs">
              <span className="font-black text-emerald-400">
                {isHost ? 'Hosting Room' : 'Joined Room'}
              </span>
              <span className="font-bold text-stone-300">
                {isLive ? 'Connected Live' : 'Connecting...'}
              </span>
            </div>
            <p className="text-xs text-stone-400 mb-2">Share this 4-character code with friends:</p>
            <div className="flex items-center justify-center gap-2 mb-3">
              <span className="px-4 py-2 rounded-xl bg-black text-amber-300 font-mono-num font-black text-2xl tracking-[0.25em] border border-amber-400/70 select-all">
                {roomCode}
              </span>
              <button
                type="button"
                onClick={onCopyCode}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black text-xs cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy Code
              </button>
            </div>

            <div className="text-xs text-stone-200 bg-stone-900 rounded-lg p-2.5 mb-3 text-left max-h-32 overflow-y-auto space-y-1">
              <div className="font-bold text-stone-400">Riders in Room ({remotePlayers.length + 1})</div>
              <div className="flex justify-between text-emerald-300 font-bold">
                <span>{playerName} (You{isHost ? ' · Host' : ''})</span>
                <span className="font-mono-num">{Math.floor(localScore).toLocaleString()}</span>
              </div>
              {remotePlayers.map((p) => {
                const bObj = bikes[p.bikeIndex] || bikes.find((b) => b.id === p.bikeId);
                return (
                  <div key={p.id} className="flex justify-between text-amber-200">
                    <span>
                      {p.name || 'RIDER'} ({bObj ? bObj.name : p.bikeId})
                    </span>
                    <span className="font-mono-num">{Math.floor(p.score || 0).toLocaleString()}</span>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onLeaveServer}
              className="w-full py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-black text-xs cursor-pointer"
            >
              Leave Room
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-stone-950/90 border border-stone-800">
              <div className="text-sm font-black text-amber-300 mb-1">Create Room</div>
              <p className="text-xs text-stone-400 mb-2.5">
                Start a live session and get a 4-character code for friends to ride alongside you.
              </p>
              <button
                type="button"
                onClick={onCreateServer}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black text-sm cursor-pointer"
              >
                Create Room
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-stone-950/90 border border-stone-800">
              <div className="text-sm font-black text-sky-300 mb-1">Join Room</div>
              <p className="text-xs text-stone-400 mb-2.5">
                Enter a friend&apos;s 4-character room code to ride together.
              </p>
              <div className="flex gap-2">
                <label htmlFor="mpJoinInput" className="sr-only">
                  Room Code
                </label>
                <input
                  id="mpJoinInput"
                  type="text"
                  maxLength={4}
                  value={joinInput}
                  placeholder="CODE"
                  onChange={(e) => onChangeJoinInput(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4))}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') onJoinServer();
                  }}
                  onKeyUp={(e) => e.stopPropagation()}
                  className="w-28 px-3 py-2 rounded-xl bg-black text-amber-300 text-center font-mono-num font-black text-lg tracking-[0.2em] uppercase border border-stone-700 outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={onJoinServer}
                  className="flex-1 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-stone-950 font-black text-sm cursor-pointer"
                >
                  Join Room
                </button>
              </div>
            </div>
          </div>
        )}

        {statusText ? (
          <div className="mt-3 text-center text-xs font-bold text-stone-300">{statusText}</div>
        ) : null}
      </div>
    </div>
  );
}
