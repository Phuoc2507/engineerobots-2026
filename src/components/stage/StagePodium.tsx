"use client";

import { useEffect, useState } from "react";
import { Crown, Medal, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { resolveBracket, type BracketMatch, type BracketStanding, type Resolved } from "@/lib/bracket";
import { TopBar } from "@/components/stage/TopBar";

type Brand = { logo: string; siteName: string };
type Place = { name: string | null; note: string; wait: string };

// Rút hạng từ nhánh đấu: Nhất/Nhì = thắng/thua Chung kết (Bo3), Ba/Khuyến khích = thắng/thua trận Tranh hạng 3.
function decide(r: Resolved | undefined, wait: string, finalSeries: boolean): [Place, Place] {
  const none = (): Place => ({ name: null, note: "", wait });
  if (!r || r.status !== "FINISHED") return [none(), none()];
  const win = r.red.won ? r.red : r.blue.won ? r.blue : null;
  const lose = win === r.red ? r.blue : win === r.blue ? r.red : null;
  if (!win || !lose) return [none(), none()];
  const what = finalSeries ? "Chung kết" : "Tranh hạng 3";
  return [
    { name: win.name, note: `Thắng ${what} ${win.score}–${lose.score}`, wait },
    { name: lose.name, note: `Thua ${what} ${lose.score}–${win.score}`, wait },
  ];
}

// Bục vinh quang 4 giải (Nhất · Nhì · Ba · Khuyến khích), tự điền từ kết quả nhánh đấu; làm mới mỗi 10 giây
export default function StagePodium({ brand }: { brand: Brand }) {
  const [matches, setMatches] = useState<BracketMatch[]>([]);
  const [standings, setStandings] = useState<BracketStanding[]>([]);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const supabase = createClient();
      const [{ data: sched }, { data: st }] = await Promise.all([supabase.rpc("get_schedule"), supabase.rpc("get_standings")]);
      if (!alive) return;
      if (sched) setMatches(sched as BracketMatch[]);
      if (st) setStandings(st as BracketStanding[]);
    };
    load();
    const t = setInterval(load, 10000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const { R } = resolveBracket(matches, standings);
  const [first, second] = decide(R.CK, "Chờ Chung kết", true);
  const [third, fourth] = decide(R.H3, "Chờ Tranh hạng 3", false);

  // Thứ tự đứng bục: Nhì · Nhất · Ba · Khuyến khích
  const steps = [
    { rank: 2, label: "Giải Nhì", p: second, h: "h-[34vh]", step: "bg-gradient-to-b from-slate-200 to-slate-400 text-slate-700", ring: "ring-slate-300" },
    { rank: 1, label: "Giải Nhất", p: first, h: "h-[45vh]", step: "bg-gradient-to-b from-mech-gold to-amber-500 text-navy", ring: "ring-mech-gold", champion: true },
    { rank: 3, label: "Giải Ba", p: third, h: "h-[26vh]", step: "bg-gradient-to-b from-amber-600 to-amber-800 text-white", ring: "ring-amber-600" },
    { rank: 4, label: "Giải Khuyến khích", p: fourth, h: "h-[20vh]", step: "bg-gradient-to-b from-navy-600 to-navy text-white", ring: "ring-navy-600/50" },
  ];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-gradient-to-br from-white via-ice to-fmes/20 text-navy">
      <TopBar brand={brand} title="Bục vinh quang" icon={Trophy} />
      <div className="mx-10 h-px bg-gradient-to-r from-transparent via-navy-600/30 to-transparent" />
      <main className="flex min-h-0 flex-1 items-end justify-center px-10 pb-10">
        <div className="grid w-full max-w-[1500px] grid-cols-4 items-end gap-4">
          {steps.map((x) => (
            <div key={x.rank} className="flex min-w-0 flex-col items-stretch">
              <div className={`mb-3 flex min-h-[17vh] flex-col items-center justify-end rounded-3xl bg-white px-4 py-4 text-center shadow-sm ring-2 ${x.p.name ? x.ring : "ring-slate-200"} ${x.champion && x.p.name ? "shadow-xl shadow-mech-gold/40" : ""}`}>
                {x.champion && <Crown className={`mb-1 h-12 w-12 ${x.p.name ? "text-mech-gold" : "text-slate-300"}`} aria-hidden />}
                {x.p.name ? (
                  <>
                    <p className={`max-w-full break-words font-display uppercase leading-tight ${x.champion ? "text-6xl" : "text-5xl"}`}>{x.p.name}</p>
                    <p className="mt-2 text-lg font-semibold text-slate-500">{x.p.note}</p>
                  </>
                ) : (
                  <p className="text-2xl font-semibold italic text-slate-400">{x.p.wait}</p>
                )}
              </div>
              <div className={`${x.h} ${x.step} flex flex-col items-center justify-center rounded-t-2xl shadow-lg`}>
                <p className="font-display text-[clamp(3rem,10vh,8rem)] leading-none">{x.rank}</p>
                <p className="mt-1 flex items-center gap-2 text-xl font-bold uppercase tracking-[0.2em]"><Medal className="h-5 w-5" aria-hidden /> {x.label}</p>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
