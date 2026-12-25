"use client";

import { House, Library, ListOrdered, MessageCircleQuestion, PenLine, Settings, Telescope, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; short: string; icon: LucideIcon };

const items: Item[] = [
  { href: "/app", label: "Home", short: "Home", icon: House },
  { href: "/app/library", label: "Library", short: "Library", icon: Library },
  { href: "/app/ask", label: "Ask", short: "Ask", icon: MessageCircleQuestion },
  { href: "/app/reading", label: "Reading lists", short: "Reading", icon: ListOrdered },
  { href: "/app/reviews", label: "Literature reviews", short: "Reviews", icon: Telescope },
  { href: "/app/writing", label: "Writing", short: "Writing", icon: PenLine },
];
const settings: Item = { href: "/app/settings", label: "Settings", short: "Settings", icon: Settings };

const isActive = (path: string, href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));
const slide = { duration: 0.25, ease: [0.25, 1, 0.5, 1] as const };

/** Wide screens: a green capsule of pills; the blossom highlight slides to the current page. */
export function NavPills() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex items-center gap-1 rounded-full bg-field p-1.5">
      {items.map(({ href, label, short, icon: Icon }) => {
        const active = isActive(path, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            aria-label={label}
            title={label}
            className={`relative flex min-h-10 items-center gap-2 rounded-full px-3 text-[15px] lg:px-4 transition-colors duration-200 ${
              active ? "font-semibold text-[var(--blossom-fg)]" : "text-[var(--field-muted)] hover:text-[var(--field-text)]"
            }`}
          >
            {active && <motion.span layoutId="nav-pill" aria-hidden className="absolute inset-0 rounded-full bg-blossom" transition={slide} />}
            <Icon aria-hidden className="relative size-[18px] shrink-0" strokeWidth={1.9} />
            {/* Six pills only fit with labels on wide screens; tablets get icons. */}
            <span className="relative hidden lg:inline">{short}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Settings sits beside the account on wide screens. */
export function SettingsLink() {
  const path = usePathname();
  const active = isActive(path, settings.href);
  return (
    <Link
      href={settings.href}
      aria-label="Settings"
      aria-current={active ? "page" : undefined}
      className={`grid size-11 place-items-center rounded-full transition-colors duration-200 ${active ? "bg-blossom text-[var(--blossom-fg)]" : "text-muted hover:bg-surface-2 hover:text-text"}`}
    >
      <Settings aria-hidden className="size-5" strokeWidth={1.9} />
    </Link>
  );
}

/** Phones: a tab bar along the bottom, within thumb reach. Settings is in the account menu there. */
export function NavTabs() {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 gap-0.5 rounded-t-[24px] bg-field px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:hidden"
    >
      {items.map(({ href, label, short, icon: Icon }) => {
        const active = isActive(path, href);
        return (
          <Link
            key={href}
            href={href}
            aria-label={label}
            aria-current={active ? "page" : undefined}
            className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[16px] text-[11px] transition-colors duration-200 ${
              active ? "font-semibold text-[var(--blossom-fg)]" : "text-[var(--field-muted)]"
            }`}
          >
            {active && <motion.span layoutId="nav-tab" aria-hidden className="absolute inset-0 rounded-[16px] bg-blossom" transition={slide} />}
            <Icon aria-hidden className="relative size-[21px]" strokeWidth={1.9} />
            <span className="relative">{short}</span>
          </Link>
        );
      })}
    </nav>
  );
}
