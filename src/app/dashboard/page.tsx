import "../library.css";
import { AppHeader } from "@/components/AppHeader";
import { DashboardClient } from "@/components/DashboardClient";
import { FrostBackdrop } from "@/components/frost/FrostBackdrop";
import { requireTeacher } from "@/lib/supabase/auth";

export default async function DashboardPage() {
  await requireTeacher("/dashboard");
  return (
    <div className="app-shell frost-page">
      <FrostBackdrop />
      <AppHeader />
      <DashboardClient />
    </div>
  );
}
