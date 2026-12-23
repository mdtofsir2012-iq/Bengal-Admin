import ProfileScreen from "@/app/design/auth_done/profile/profile";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Profile - Bengal Admin",
};

export default function ProfilePage() {
  return <ProfileScreen />;
}
