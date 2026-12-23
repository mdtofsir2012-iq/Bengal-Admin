import DangerZoneScreen from "@/app/design/auth_done/projects/project_id/settings/danger_zone/danger_zone";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Danger Zone - Bengal Admin",
};

export default function DangerZonePage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-zinc-400">Loading Danger Zone...</div>}>
      <DangerZoneScreen />
    </Suspense>
  );
}
