import NotificationScreen from "@/app/design/auth_done/projects/project_id/settings/notification/notification";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Notification Settings - Bengal Admin",
};

export default function NotificationPage() {
  return (
    <Suspense fallback={null}>
      <NotificationScreen />
    </Suspense>
  );
}
