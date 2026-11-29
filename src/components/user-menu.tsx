"use client";

import { LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/lib/auth-client";
import { afterExit } from "@/lib/motion";

/** The round initial in the header; opens a small menu with the account and Settings. */
export function UserMenu({ name, email, desktop = false }: { name: string; email: string; desktop?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const displayEmail = desktop ? "Library on this computer" : email.endsWith("@orcid.invalid") ? "Signed in with ORCID" : email;

  useEffect(() => {
    if (!open || closing) return;
    const close = () => {
      setClosing(true);
      afterExit(() => {
        setOpen(false);
        setClosing(false);
      }, 100);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close();
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, closing]);

  const onSignOut = async () => {
    await signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <div className="relative" ref={ref}>
      <button
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account: ${name}`}
        onClick={() => setOpen((o) => !o)}
        className="grid size-11 place-items-center rounded-full bg-blossom text-base font-bold text-[var(--blossom-fg)] transition-transform duration-[var(--dur-press)] active:scale-95"
      >
        {name.slice(0, 1).toUpperCase()}
      </button>
      {open && (
        <div
          role="menu"
          data-closing={closing || undefined}
          className="popover panel absolute right-0 z-40 mt-2 w-64 origin-top-right p-2 shadow-[0_18px_40px_-16px_rgba(24,48,33,0.35)]"
        >
          <div className="px-3 py-2">
            <div className="truncate font-semibold">{name}</div>
            <div className="truncate text-sm text-muted">{displayEmail}</div>
          </div>
          <Link role="menuitem" href="/app/settings" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-sm hover:bg-surface-2">
            <Settings aria-hidden className="size-4" strokeWidth={1.9} />
            Settings
          </Link>
          {!desktop && (
            <button role="menuitem" onClick={onSignOut} className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-sm hover:bg-surface-2">
              <LogOut aria-hidden className="size-4" strokeWidth={1.9} />
              Sign out
            </button>
          )}
        </div>
      )}
    </div>
  );
}
