"use client";

import { useEffect, useState } from "react";

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["minute", 60],
  ["hour", 3600],
  ["day", 86400],
  ["week", 604800],
  ["month", 2629800],
  ["year", 31557600],
];

function format(iso: string) {
  const secs = (new Date(iso).getTime() - Date.now()) / 1000;
  if (Math.abs(secs) < 60) return "just now";
  let unit: Intl.RelativeTimeFormatUnit = "minute";
  let size = 60;
  for (const [u, s] of STEPS) if (Math.abs(secs) >= s) [unit, size] = [u, s];
  return rtf.format(Math.round(secs / size), unit);
}

/** "3 hours ago", in the reader's language; the date until the page has loaded. */
export function RelativeTime({ iso }: { iso: string }) {
  const [text, setText] = useState(() => new Date(iso).toISOString().slice(0, 10));
  useEffect(() => {
    const update = () => setText(format(iso));
    const first = setTimeout(update, 0);
    const t = setInterval(update, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [iso]);
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {text}
    </time>
  );
}
