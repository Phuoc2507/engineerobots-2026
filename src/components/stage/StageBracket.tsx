"use client";

import { useEffect, useState } from "react";
import { Radio, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { resolveBracket, type BracketMatch, type BracketStanding, type Resolved, type Slot } from "@/lib/bracket";
import { TopBar } from "@/components/stage/TopBar";

type Brand = { logo: string; siteName: string };

// Nhánh đấu toàn màn hình (chế độ màn hình chiếu), nền tối theo sân khấu, tự làm mới mỗi 10 giây
export default function StageBracket({ brand }: { brand: Brand }) {
  const [matches, setMatches] = useState<BracketMatch[]>([]);
  const [standings, setStandings] = useState<BracketStanding[]>([]);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const supabase = createClient();
      const [{ data: sched }, { data: st }] = await Promise.all([
        supabase.rpc("get_schedule"),
        supabase.rpc("get_standings"),
      ]);
      if (!alive) return;
      if (sched) setMatches(sched as BracketMatch[]);
      if (st) setStandings(st as BracketStanding[]);
    };
    load();
    const t = setInterval(load, 10000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const { R, anyPlayed } = resolveBracket(matches, standings);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-gradient-to-br from-white via-ice to-fmes/20 text-navy">
      <TopBar brand={brand} title="Vòng chung kết xếp hạng" icon={Trophy} />
      <div className="mx-10 h-px bg-gradient-to-r from-transparent via-navy-600/30 to-transparent" />
      <main className="flex min-h-0 flex-1 flex-col items-center justify-center px-8 pb-10 pt-4">
        {!anyPlayed && (
          <p className="mb-5 rounded-full bg-white px-6 py-2 text-lg text-slate-600 shadow-sm ring-1 ring-slate-200">
            Vòng bảng chưa có kết quả — các ô đang hiển thị vị trí (Nhất · Nhì mỗi bảng).
          </p>
        )}
        <div className="flex items-stretch justify-center gap-5">
          <RoundCol header="Tứ kết" two>
            <Card r={R.TK1} /><Card r={R.TK3} />
          </RoundCol>
          <RoundCol header="Bán kết">
            <Card r={R.BK1} />
          </RoundCol>
          <RoundCol header="Chung kết">
            <Card r={R.CK} champion />
          </RoundCol>
          <RoundCol header="Bán kết">
            <Card r={R.BK2} />
          </RoundCol>
          <RoundCol header="Tứ kết" two>
            <Card r={R.TK2} /><Card r={R.TK4} />
          </RoundCol>
        </div>
        <div className="mt-6 w-80">
          <p className="mb-2 text-center text-sm font-bold uppercase tracking-[0.25em] text-slate-400">Tranh hạng 3</p>
          <Card r={R.H3} />
        </div>
      </main>
    </div>
  );
}

function RoundCol({ header, two, children }: { header: string; two?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex w-72 flex-col">
      <p className="mb-3 text-center text-sm font-bold uppercase tracking-[0.25em] text-slate-400">{header}</p>
      <div className={`flex h-[460px] flex-col ${two ? "justify-between" : "justify-center"}`}>{children}</div>
    </div>
  );
}

function Card({ r, champion }: { r: Resolved; champion?: boolean }) {
  const running = r.status === "RUNNING" || r.status === "PAUSED";
  return (
    <div className={`rounded-2xl bg-white p-2 shadow-sm ring-1 ${champion ? "ring-mech-gold/60" : "ring-slate-200"}`}>
      <div className="flex items-center justify-between px-2 pb-1 pt-0.5">
        <span className="text-xs font-bold uppercase tracking-[0.15em] text-slate-400">{r.title}</span>
        {running && <span className="inline-flex items-center gap-1 rounded-full bg-mech-red px-2 py-0.5 text-[11px] font-bold text-white"><Radio className="h-3 w-3" /> Đang đấu</span>}
        {r.status === "FINISHED" && <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Kết thúc</span>}
      </div>
      <SlotRow slot={r.red} champion={champion} />
      <div className="mx-2 border-t border-slate-100" />
      <SlotRow slot={r.blue} champion={champion} />
    </div>
  );
}

function SlotRow({ slot, champion }: { slot: Slot; champion?: boolean }) {
  const known = !!slot.name;
  return (
    <div className={`flex items-center gap-2 rounded-xl px-3 py-2.5 ${slot.won ? (champion ? "bg-mech-gold/15" : "bg-navy-600/10") : ""}`}>
      <span className={`min-w-0 flex-1 truncate text-lg ${known ? "font-bold text-navy" : "italic text-slate-400"} ${slot.won ? "text-navy-600" : ""}`}>
        {slot.name ?? slot.label}
        {slot.won && <Trophy className="ml-1.5 inline h-4 w-4 text-mech-gold" aria-label="Thắng" />}
      </span>
      {slot.reveal && <span className={`font-display text-2xl tabular-nums ${slot.won ? "text-navy-600" : "text-slate-300"}`}>{slot.score}</span>}
    </div>
  );
}
