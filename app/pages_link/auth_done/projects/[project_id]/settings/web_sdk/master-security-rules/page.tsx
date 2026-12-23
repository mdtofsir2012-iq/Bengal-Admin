import MasterSecurityRulesScreen from "@/app/design/auth_done/projects/project_id/settings/web_sdk/master_security_rules";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Master Security Rules - Web SDK - Bengal Admin",
};

export default function MasterSecurityRulesPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-zinc-400">Loading Master Security Rules...</div>}>
      <MasterSecurityRulesScreen />
    </Suspense>
  );
}
