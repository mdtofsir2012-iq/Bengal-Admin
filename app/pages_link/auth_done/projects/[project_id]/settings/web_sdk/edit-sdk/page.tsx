import EditSdkScreen from "@/app/design/auth_done/projects/project_id/settings/web_sdk/edit_sdk";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Edit SDK - Web SDK - Bengal Admin",
};

export default function EditSdkPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-zinc-400">Loading Edit SDK Configuration...</div>}>
      <EditSdkScreen />
    </Suspense>
  );
}
