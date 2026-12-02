import "@/app/workspace.css";
import { AppHeader } from "@/components/AppHeader";
import { FrostBackdrop } from "@/components/frost/FrostBackdrop";
import { ClassesClient } from "@/components/classes/ClassesClient";
import { requireTeacher } from "@/lib/supabase/auth";

export default async function ClassesPage() {
  await requireTeacher("/classes");
  return <div className="app-shell frost-page"><FrostBackdrop /><AppHeader /><ClassesClient /></div>;
}
