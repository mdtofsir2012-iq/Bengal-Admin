import AddControllerScreen from "@/app/design/auth_done/projects/project_id/add_controller/add_controller";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Add Controller - Bengal Admin",
};

export default function AddControllerPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-zinc-400">Loading Add Controller...</div>}>
      <AddControllerScreen />
    </Suspense>
  );
}
