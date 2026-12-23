import NotificationScreen from "@/app/design/auth_done/projects/project_id/settings/notification/notification";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Notification Settings - Bengal Admin",
};

export default function NotificationPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-zinc-400">Loading Notification Settings...</div>}>
      <NotificationScreen />
    </Suspense>
  );
}
