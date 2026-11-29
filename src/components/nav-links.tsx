"use client";

import { House, Library, MessageCircleQuestion, PenLine, Settings, Telescope, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/app", label: "Home", icon: House },
  { href: "/app/library", label: "Library", icon: Library },
  { href: "/app/ask", label: "Ask", icon: MessageCircleQuestion },
  { href: "/app/reviews", label: "Literature reviews", icon: Telescope },
  { href: "/app/writing", label: "Writing", icon: PenLine },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-2 pb-3 md:flex-col md:px-3 md:pb-0">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/app" ? path === "/app" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`relative flex min-h-10 shrink-0 items-center gap-2.5 rounded-[10px] px-3 text-[15px] transition-colors duration-200 ${
              active ? "font-medium text-[var(--blossom-fg)]" : "text-[var(--field-text)] hover:bg-field-2"
            }`}
          >
            {/* One highlight that slides to the current page, rather than jumping. */}
            {active && (
              <motion.span
                layoutId="nav-active"
                aria-hidden
                className="absolute inset-0 rounded-[10px] bg-blossom"
                transition={{ duration: 0.25, ease: [0.25, 1, 0.5, 1] }}
              />
            )}
            <Icon aria-hidden className="relative size-[18px] shrink-0" strokeWidth={1.75} />
            <span className="relative">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
