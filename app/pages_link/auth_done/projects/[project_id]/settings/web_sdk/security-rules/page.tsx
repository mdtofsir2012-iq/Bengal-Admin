import SecurityRulesScreen from "@/app/design/auth_done/projects/project_id/settings/web_sdk/security_rules";
import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Security Rules - Web SDK - Bengal Admin",
};

export default function SecurityRulesPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-zinc-400">Loading Security Rules...</div>}>
      <SecurityRulesScreen />
    </Suspense>
  );
}
