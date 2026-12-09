import { useEffect, useRef, useState } from 'react';

interface PasswordModalProps {
  open: boolean;
  onSubmit: (code: string) => void;
  onClose: () => void;
}

export function PasswordModal({ open, onSubmit, onClose }: PasswordModalProps) {
  const [val, setVal] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setVal('');
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-stone-900 border-2 border-amber-400 rounded-xl p-5 w-72 text-center shadow-2xl">
        <label htmlFor="secretCodeInput" className="block text-amber-300 font-black text-base mb-3">
          Enter Secret Code
        </label>
        <input
          id="secretCodeInput"
          ref={inputRef}
          type="password"
          maxLength={12}
          autoComplete="off"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') onClose();
            else if (e.key === 'Enter') onSubmit(val);
          }}
          className="w-full px-3 py-2 rounded bg-stone-950 text-white text-center text-xl tracking-widest border border-stone-600 outline-none focus:border-amber-400"
        />
        <div className="text-xs text-stone-400 mt-2">Enter to submit · Esc to cancel</div>
      </div>
    </div>
  );
}
