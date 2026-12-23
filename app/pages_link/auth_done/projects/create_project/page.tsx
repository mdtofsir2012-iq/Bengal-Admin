import CreateProjectScreen from "@/app/design/auth_done/projects/create_project/create_project";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Project - Bengal Admin",
};

export default function CreateProjectPage() {
  return <CreateProjectScreen />;
}
