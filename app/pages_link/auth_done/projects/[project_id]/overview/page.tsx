import ProjectOverviewScreen from "@/app/design/auth_done/projects/project_id/overview/overview";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Project Overview - Bengal Admin",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-zinc-400">Loading Overview...</div>}>
      <ProjectOverviewScreen />
    </Suspense>
  );
}
