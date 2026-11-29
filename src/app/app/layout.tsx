import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { MotionProvider } from "@/components/motion-provider";
import { NavPills, NavTabs, SettingsLink } from "@/components/nav-links";
import { UpdateBanner } from "@/components/updates-panel";
import { UserMenu } from "@/components/user-menu";
import { isDesktop } from "@/lib/env";
import { requireSession } from "@/server/session";

async function SessionGate({ children }: { children: React.ReactNode }) {
  const { user } = await requireSession();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 bg-bg">
        <div className="mx-auto flex w-full max-w-[1280px] items-center gap-4 px-4 py-3 sm:px-8 md:py-4">
          <Logo href="/app" className="text-[25px]" />
          <div className="mx-auto hidden md:block">
            <NavPills />
          </div>
          <div className="ml-auto flex items-center gap-1 md:ml-0">
            <span className="hidden md:block">
              <SettingsLink />
            </span>
            <UserMenu name={user.name} email={user.email} desktop={isDesktop()} />
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-[1280px] min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-8 md:pt-8 md:pb-16">
        {isDesktop() && <UpdateBanner />}
        {children}
      </main>
      <NavTabs />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted">Loading…</div>}>
      <MotionProvider>
        <SessionGate>{children}</SessionGate>
      </MotionProvider>
    </Suspense>
  );
}
