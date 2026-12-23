import ProjectInfoScreen from "@/app/design/auth_done/projects/project_id/settings/web_sdk/project_info";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Project Info - Web SDK - Bengal Admin",
};

export default function ProjectInfoPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-zinc-400">Loading Project Details...</div>}>
      <ProjectInfoScreen />
    </Suspense>
  );
}
