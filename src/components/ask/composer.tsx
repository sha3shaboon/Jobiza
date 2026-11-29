"use client";

import { useEffect, useRef } from "react";

export function Composer({
  value,
  onChange,
  onSubmit,
  onStop,
  streaming,
  disabled,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  streaming: boolean;
  disabled: boolean;
  placeholder: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  // Grow with the text, up to about eight lines.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [value]);

  return (
    <form
      className="panel flex items-end gap-2 p-2 shadow-[0_18px_40px_-20px_rgba(24,48,33,0.4)] focus-within:border-text"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <label htmlFor="question" className="sr-only">
        Your question
      </label>
      <textarea
        ref={ref}
        id="question"
        name="question"
        rows={1}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onSubmit();
          }
        }}
        className="min-h-12 min-w-0 flex-1 resize-none bg-transparent px-3 py-3 text-base leading-normal text-text outline-none placeholder:text-muted disabled:cursor-not-allowed"
      />
      {streaming ? (
        <button type="button" className="btn-secondary min-h-12" onClick={onStop}>
          Stop
        </button>
      ) : (
        <button className="btn-primary min-h-12" disabled={disabled || !value.trim()}>
          Ask
        </button>
      )}
    </form>
  );
}
