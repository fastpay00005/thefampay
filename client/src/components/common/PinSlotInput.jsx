import React, { useState, useRef, forwardRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/**
 * 4-digit empty-slot PIN input. Renders clean blank boxes with no placeholder
 * dots and uses autoComplete="one-time-code" to prevent browser password autofill.
 */
export const PinSlotInput = forwardRef(({
  value = '',
  onChange,
  onComplete,
  onBackspaceEmpty,
  label,
  autoFocus = false,
  disabled = false,
  enterKeyHint,
  isFamApp = false,
  isDark = false,
  mutedText = 'text-slate-400',
}, ref) => {
  const [focused, setFocused] = useState(false);
  const [showDigits, setShowDigits] = useState(false);
  const inputRef = useRef(null);
  const cleanVal = String(value || '').replace(/\D/g, '').slice(0, 4);

  const setInputRef = (node) => {
    inputRef.current = node;
    if (typeof ref === 'function') {
      ref(node);
    } else if (ref) {
      ref.current = node;
    }
  };

  const handleChange = (e) => {
    const nextVal = e.target.value.replace(/\D/g, '').slice(0, 4);
    onChange(nextVal);
    if (cleanVal.length < 4 && nextVal.length === 4 && onComplete) {
      onComplete(nextVal);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Backspace' && cleanVal.length === 0 && onBackspaceEmpty) {
      e.preventDefault();
      onBackspaceEmpty();
    }
  };

  return (
    <div>
      {label && (
        <div className="flex items-center justify-between mb-1.5">
          <label className={`text-[11px] font-bold block ${mutedText}`}>
            {label}
          </label>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => {
              setShowDigits((prev) => !prev);
              inputRef.current?.focus();
            }}
            className={`text-[10px] font-bold inline-flex items-center gap-1 transition-colors ${
              isFamApp
                ? 'text-[#A1A1AA] hover:text-[#FFAD00]'
                : isDark
                ? 'text-slate-400 hover:text-purple-300'
                : 'text-slate-500 hover:text-[#6D28D9]'
            }`}
          >
            {showDigits ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            <span>{showDigits ? 'Hide' : 'Show'}</span>
          </button>
        </div>
      )}

      <div
        onClick={() => !disabled && inputRef.current?.focus()}
        className="relative"
      >
        <input
          ref={setInputRef}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={4}
          enterKeyHint={enterKeyHint}
          autoFocus={autoFocus}
          disabled={disabled}
          autoComplete="one-time-code"
          aria-label={label || '4-digit Security PIN'}
          value={cleanVal}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          className="absolute inset-0 w-full h-full opacity-0 z-10 cursor-pointer text-base"
        />

        <div className="grid grid-cols-4 gap-2.5 pointer-events-none select-none">
          {[0, 1, 2, 3].map((idx) => {
            const digit = cleanVal[idx] || '';
            const isFilled = Boolean(digit);
            const isActiveSlot =
              focused && !disabled && (cleanVal.length === idx || (cleanVal.length === 4 && idx === 3));

            return (
              <div
                key={idx}
                className={`h-11 rounded-2xl border flex items-center justify-center transition-all ${
                  isActiveSlot
                    ? isFamApp
                      ? 'border-[#FFAD00] ring-2 ring-[#FFAD00]/30 bg-[#0B0B0F]'
                      : isDark
                      ? 'border-purple-400 ring-2 ring-purple-500/30 bg-slate-900'
                      : 'border-[#6D28D9] ring-2 ring-purple-500/25 bg-white'
                    : isFilled
                    ? isFamApp
                      ? 'border-white/25 bg-[#0B0B0F]'
                      : isDark
                      ? 'border-purple-500/40 bg-slate-900'
                      : 'border-purple-300 bg-purple-50/40'
                    : isFamApp
                    ? 'border-white/[0.12] bg-[#0B0B0F]'
                    : isDark
                    ? 'border-slate-700 bg-slate-900/75'
                    : 'border-purple-200/80 bg-[#F9F7FE]'
                }`}
              >
                {isFilled ? (
                  showDigits ? (
                    <span className={`text-lg font-black font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {digit}
                    </span>
                  ) : (
                    <span className={`w-2.5 h-2.5 rounded-full ${isDark ? 'bg-white' : 'bg-slate-900'}`} />
                  )
                ) : isActiveSlot ? (
                  <span className={`w-0.5 h-4 rounded-full animate-pulse ${isFamApp ? 'bg-[#FFAD00]' : 'bg-purple-500'}`} />
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

PinSlotInput.displayName = 'PinSlotInput';

