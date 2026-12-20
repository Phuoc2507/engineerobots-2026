import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getContent } from "@/lib/content-server";
import PortalShell from "@/components/register/PortalShell";
import VoteOne from "@/components/vote/VoteOne";
import type { PublicTeam } from "@/components/vote/VoteBoard";

export const metadata: Metadata = { title: "Bình chọn robot · FME JOURNEY 2026" };
export const dynamic = "force-dynamic";

// Mã QR dán trên robot trỏ tới /vote/<id đội>: quét là bình chọn được ngay, không cần đăng nhập
export default async function VoteTeamPage({ params }: { params: { team: string } }) {
  const supabase = createClient();
  const [{ data: teams }, { data: setting }, c] = await Promise.all([
    supabase.rpc("get_public_teams"),
    supabase.from("app_settings").select("value").eq("key", "voting_open").maybeSingle(),
    getContent(),
  ]);
  const list = (teams ?? []) as PublicTeam[];
  const team = list.find((t) => t.id === params.team);
  const v = (setting as { value: unknown } | null)?.value;
  const open = v === true || v === "true";

  return (
    <PortalShell title={c.pages.voteTitle} subtitle={c.pages.voteSubtitle}>
      {team ? (
        <VoteOne team={team} teams={list} open={open} />
      ) : (
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
          <p className="text-slate-600">Không tìm thấy đội này (mã QR có thể đã cũ).</p>
          <Link href="/vote" className="mt-4 inline-block font-bold text-mech-red underline underline-offset-4">Xem tất cả các đội để bình chọn</Link>
        </div>
      )}
    </PortalShell>
  );
}
