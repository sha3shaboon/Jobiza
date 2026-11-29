import type { Metadata } from "next";
import { SettingsPanel } from "@/components/settings-panel";
import { SyncPanel } from "@/components/sync-panel";
import { UpdatesPanel } from "@/components/updates-panel";
import { CITATION_STYLES } from "@/lib/citation-styles";
import { isDesktop } from "@/lib/env";
import { requireSession } from "@/server/session";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user } = await requireSession();
  const settings = await getSettings(user.id);
  return (
    <div className="max-w-5xl">
      <h1 className="page-title">Settings</h1>
      <p className="page-lede">Your Anthropic key pays for the AI features. Jobiza never shares it.</p>
      <SettingsPanel initial={settings} citationStyles={[...CITATION_STYLES]} />
      {isDesktop() && (
        <div className="mt-4 grid gap-4">
          <SyncPanel />
          <UpdatesPanel />
        </div>
      )}
    </div>
  );
}
