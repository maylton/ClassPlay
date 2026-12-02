import "../editor.css";
import { AppHeader } from "@/components/AppHeader";
import { ActivityEditor } from "@/components/ActivityEditor";
import { FrostBackdrop } from "@/components/frost/FrostBackdrop";
import { requireTeacher } from "@/lib/supabase/auth";

export default async function CreatePage() {
  await requireTeacher("/create", "signup");
  return (
    <div className="app-shell frost-page">
      <FrostBackdrop />
      <AppHeader />
      <ActivityEditor />
    </div>
  );
}
