import WebSdkScreen from "@/app/design/auth_done/projects/project_id/settings/web_sdk/web_sdk";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Web SDK Configuration - Bengal Admin",
};

export default function WebSdkPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-zinc-400">Loading Web SDK Configuration...</div>}>
      <WebSdkScreen />
    </Suspense>
  );
}
