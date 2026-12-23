import VerifySdkScreen from "@/app/design/auth_done/projects/project_id/settings/verify_sdk/verify_sdk";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Verify SDK - Bengal Admin",
};

export default function VerifySdkPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-zinc-400">Loading Verify SDK...</div>}>
      <VerifySdkScreen />
    </Suspense>
  );
}
