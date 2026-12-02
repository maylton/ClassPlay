import "@/app/live.css";
import { FrostBackdrop } from "@/components/frost/FrostBackdrop";
import { StudentJoinClient } from "@/components/live/StudentJoinClient";

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const params = await searchParams;
  return <div className="frost-page"><FrostBackdrop /><StudentJoinClient initialCode={params.code ?? ""} /></div>;
}
