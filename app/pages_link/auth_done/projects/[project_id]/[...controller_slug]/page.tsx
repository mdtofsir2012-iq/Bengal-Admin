import DynamicControllerScreen from "@/app/design/auth_done/projects/project_id/controller_slug/controller_slug";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Controller - Bengal Admin",
};

export default function DynamicControllerPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-zinc-400">Loading Controller...</div>}>
      <DynamicControllerScreen />
    </Suspense>
  );
}
