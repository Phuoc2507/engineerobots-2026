import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/staff";
import AdminShell from "@/components/admin/AdminShell";
import VoteQr from "@/components/admin/VoteQr";

export const metadata: Metadata = { title: "Quản trị · QR bình chọn" };
export const dynamic = "force-dynamic";

export default async function AdminVoteQr() {
  const staff = await requireStaff(["BTC"]);
  const { data } = await createClient().rpc("get_public_teams");
  const teams = ((data ?? []) as { id: string; team_name: string; robot_name?: string | null }[]).map((t) => ({ id: t.id, team_name: t.team_name, robot_name: t.robot_name ?? null }));
  return (
    <AdminShell staff={staff} active="/admin/vote-qr" title="QR bình chọn">
      <VoteQr teams={teams} />
    </AdminShell>
  );
}
