"use client";

import { useEffect, useState } from "react";
import { LayoutGrid } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { TopBar } from "@/components/stage/TopBar";

type Brand = { logo: string; siteName: string };
type Sched = { stage: string | null; status: string; red_team: string | null; blue_team: string | null };
type Standing = {
  stage: string; team_name: string; played: number; won: number; drawn: number; lost: number;
  points: number; score_for: number; score_against: number;
};
type Row = { name: string; played: number; won: number; drawn: number; lost: number; points: number; diff: number };

const GROUPS = ["Bảng A", "Bảng B", "Bảng C", "Bảng D"];

// Màn hình chiếu Vòng bảng: 4 bảng xếp hạng cạnh nhau; đội Nhất/Nhì tô nổi bật.
// Trước khi có kết quả vẫn hiện đủ đội mỗi bảng (lấy từ lịch thi đấu).
export default function StageGroups({ brand }: { brand: Brand }) {
  const [sched, setSched] = useState<Sched[]>([]);
  const [standings, setStandings] = useState<Standing[]>([]);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const supabase = createClient();
      const [{ data: s }, { data: st }] = await Promise.all([
        supabase.rpc("get_schedule"),
        supabase.rpc("get_standings"),
      ]);
      if (!alive) return;
      if (s) setSched(s as Sched[]);
      if (st) setStandings(st as Standing[]);
    };
    load();
    const t = setInterval(load, 10000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const rowsOf = (g: string): Row[] => {
    const ranked = standings.filter((r) => r.stage === g); // get_standings đã xếp theo hạng
    const rows: Row[] = ranked.map((r) => ({
      name: r.team_name, played: r.played, won: r.won, drawn: r.drawn, lost: r.lost,
      points: r.points, diff: r.score_for - r.score_against,
    }));
    const have = new Set(rows.map((r) => r.name));
    // Thêm các đội của bảng chưa có trong BXH (chưa đá trận nào)
    const teams = new Set<string>();
    sched.filter((m) => m.stage === g).forEach((m) => {
      if (m.red_team) teams.add(m.red_team);
      if (m.blue_team) teams.add(m.blue_team);
    });
    Array.from(teams).filter((n) => !have.has(n)).sort((a, b) => a.localeCompare(b, "vi"))
      .forEach((name) => rows.push({ name, played: 0, won: 0, drawn: 0, lost: 0, points: 0, diff: 0 }));
    return rows;
  };

  // Chỉ xếp Nhất/Nhì khi bảng đã đấu xong hết các trận
  const doneOf = (g: string) => {
    const ms = sched.filter((m) => m.stage === g);
    return ms.length > 0 && ms.every((m) => m.status === "FINISHED");
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-gradient-to-br from-white via-ice to-fmes/20 text-navy">
      <TopBar brand={brand} title="Vòng bảng" icon={LayoutGrid} />
      <div className="mx-10 h-px bg-gradient-to-r from-transparent via-navy-600/30 to-transparent" />
      <main className="grid min-h-0 flex-1 grid-cols-2 gap-6 px-8 py-5">
        {GROUPS.map((g) => <GroupCard key={g} title={g} rows={rowsOf(g)} done={doneOf(g)} />)}
      </main>
    </div>
  );
}

function GroupCard({ title, rows, done }: { title: string; rows: Row[]; done: boolean }) {
  return (
    <section className="flex min-h-0 flex-col rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <h2 className="mb-3 font-display text-2xl uppercase tracking-wide text-navy">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-slate-400">Chưa có đội.</p>
      ) : (
        <table className="w-full table-fixed">
          <thead>
            <tr className="text-xs font-bold uppercase tracking-wider text-slate-400">
              <th className="w-6 pb-2 text-left">#</th>
              <th className="pb-2 text-left">Đội</th>
              <th className="w-10 pb-2 text-center">Trận</th>
              <th className="w-16 pb-2 text-center">T-H-B</th>
              <th className="w-12 pb-2 text-center">HS</th>
              <th className="w-10 pb-2 text-right">Điểm</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const top = done && i < 2;
              return (
                <tr key={r.name} className={`border-t border-slate-100 ${top && i === 0 ? "bg-mech-gold/15" : top && i === 1 ? "bg-navy-600/10" : ""}`}>
                  <td className="py-2.5 text-lg font-display text-slate-400">{i + 1}</td>
                  <td className="py-2.5 pr-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={`min-w-0 truncate text-lg font-bold ${top ? "text-navy-600" : "text-navy"}`}>{r.name}</span>
                      {top && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${i === 0 ? "bg-mech-gold text-navy" : "bg-navy-600 text-white"}`}>{i === 0 ? "Nhất" : "Nhì"}</span>}
                    </div>
                  </td>
                  <td className="py-2.5 text-center text-lg tabular-nums">{r.played}</td>
                  <td className="py-2.5 text-center text-lg tabular-nums text-slate-600">{r.won}-{r.drawn}-{r.lost}</td>
                  <td className="py-2.5 text-center text-lg tabular-nums text-slate-600">{r.diff > 0 ? "+" : ""}{r.diff}</td>
                  <td className="py-2.5 text-right font-display text-2xl tabular-nums text-navy">{r.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
