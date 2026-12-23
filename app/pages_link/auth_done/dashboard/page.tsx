import DashboardScreen from "@/app/design/auth_done/dashboard/dashboard";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard - Bengal Admin",
};

export default function AuthDoneDashboardPage() {
  return <DashboardScreen />;
}
