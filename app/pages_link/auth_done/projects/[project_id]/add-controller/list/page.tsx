import ControllersListScreen from "@/app/design/auth_done/projects/project_id/add_controller/controllers_list";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Controllers List - Bengal Admin",
};

export default function ControllersListPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-zinc-400">Loading Controllers List...</div>}>
      <ControllersListScreen />
    </Suspense>
  );
}
