import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/staff";
import AdminShell from "@/components/admin/AdminShell";
import SimPanel, { type SimMatch } from "@/components/admin/SimPanel";

export const metadata: Metadata = { title: "Quản trị · Giả lập chung kết" };
export const dynamic = "force-dynamic";

const KO_ORDER = ["TK1", "TK2", "TK3", "TK4", "BK1", "BK2", "CK", "CK2", "CK3", "H3"];

export default async function AdminSimulation() {
  const staff = await requireStaff(["BTC"]);
  const supabase = createClient();
  const [{ data: matches }, { data: teams }, { data: setting }] = await Promise.all([
    supabase
      .from("matches")
      .select("id, match_code, status, red_team_id, blue_team_id, red_score, blue_score, winner_team_id")
      .eq("stage", "Vòng chung kết xếp hạng"),
    supabase.from("teams").select("id, team_name"),
    supabase.from("app_settings").select("value").eq("key", "simulation_mode").maybeSingle(),
  ]);
  const names = new Map((teams ?? []).map((t) => [t.id as string, t.team_name as string]));
  const v = (setting as { value: unknown } | null)?.value;
  const on = v === true || v === "true";

  const rows: SimMatch[] = (matches ?? [])
    .map((m) => ({
      code: m.match_code as string,
      status: m.status as string,
      red: m.red_team_id ? names.get(m.red_team_id as string) ?? null : null,
      blue: m.blue_team_id ? names.get(m.blue_team_id as string) ?? null : null,
      redScore: (m.red_score as number) ?? 0,
      blueScore: (m.blue_score as number) ?? 0,
      winner: m.winner_team_id ? names.get(m.winner_team_id as string) ?? null : null,
    }))
    .sort((a, b) => KO_ORDER.indexOf(a.code) - KO_ORDER.indexOf(b.code));

  return (
    <AdminShell staff={staff} active="/admin/gia-lap" title="Giả lập chung kết">
      <SimPanel on={on} matches={rows} />
    </AdminShell>
  );
}
