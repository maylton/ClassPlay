import "@/app/workspace.css";
import { AppHeader } from "@/components/AppHeader";
import { FrostBackdrop } from "@/components/frost/FrostBackdrop";
import { ClassDetailClient } from "@/components/classes/ClassDetailClient";
import { requireTeacher } from "@/lib/supabase/auth";

export default async function ClassPage({ params }: { params: Promise<{ id: string }> }) {
  await requireTeacher("/classes");
  const { id } = await params;
  return <div className="app-shell frost-page"><FrostBackdrop /><AppHeader /><ClassDetailClient classroomId={id} /></div>;
}
