"use client";

import { useEffect, useState } from "react";
import { Radio, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { resolveBracket, type BracketMatch, type BracketStanding, type Resolved, type Slot } from "@/lib/bracket";
import { TopBar } from "@/components/stage/TopBar";

type Brand = { logo: string; siteName: string };
const fin = (r?: Resolved) => r?.status === "FINISHED";

// Nhánh đấu toàn màn hình (chế độ màn hình chiếu), nền sáng, có đường nối; tự làm mới mỗi 10 giây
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
      <main className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 pb-8 pt-3">
        {!anyPlayed && (
          <p className="mb-4 rounded-full bg-white px-6 py-2 text-lg text-slate-600 shadow-sm ring-1 ring-slate-200">
            Vòng bảng chưa có kết quả — các ô đang hiển thị vị trí (Nhất · Nhì mỗi bảng).
          </p>
        )}

        {/* Lưới: 5 cột thẻ + 4 cột đường nối, 1 hàng tiêu đề + 4 hàng nội dung.
            Cột đường nối trải hết chiều cao nên vẽ đúng tâm từng thẻ. */}
        <div className="grid h-[520px] w-full max-w-[1500px] grid-cols-[minmax(0,1fr)_56px_minmax(0,1fr)_56px_minmax(0,1fr)_56px_minmax(0,1fr)_56px_minmax(0,1fr)] grid-rows-[auto_repeat(4,minmax(0,1fr))]">
          <Hdr col="col-start-1">Tứ kết</Hdr>
          <Hdr col="col-start-3">Bán kết</Hdr>
          <Hdr col="col-start-5">Chung kết</Hdr>
          <Hdr col="col-start-7">Bán kết</Hdr>
          <Hdr col="col-start-9">Tứ kết</Hdr>

          <Cell col="col-start-1" row="row-start-2"><Card r={R.TK1} /></Cell>
          <Cell col="col-start-1" row="row-start-5"><Card r={R.TK3} /></Cell>
          <Cell col="col-start-3" row="row-start-3 row-span-2"><Card r={R.BK1} /></Cell>
          <Cell col="col-start-5" row="row-start-3 row-span-2"><Card r={R.CK} champion /></Cell>
          <Cell col="col-start-7" row="row-start-3 row-span-2"><Card r={R.BK2} /></Cell>
          <Cell col="col-start-9" row="row-start-2"><Card r={R.TK2} /></Cell>
          <Cell col="col-start-9" row="row-start-5"><Card r={R.TK4} /></Cell>

          <ConnCell col="col-start-2"><Feeder top={fin(R.TK1)} bottom={fin(R.TK3)} out={fin(R.TK1) && fin(R.TK3)} /></ConnCell>
          <ConnCell col="col-start-4"><Straight on={fin(R.BK1)} /></ConnCell>
          <ConnCell col="col-start-6"><Straight on={fin(R.BK2)} /></ConnCell>
          <ConnCell col="col-start-8"><Feeder side="right" top={fin(R.TK2)} bottom={fin(R.TK4)} out={fin(R.TK2) && fin(R.TK4)} /></ConnCell>
        </div>

        <div className="mt-5 w-80">
          <p className="mb-2 text-center text-sm font-bold uppercase tracking-[0.25em] text-slate-400">Tranh hạng 3</p>
          <Card r={R.H3} />
        </div>
      </main>
    </div>
  );
}

function Hdr({ col, children }: { col: string; children: React.ReactNode }) {
  return <p className={`${col} row-start-1 mb-2 text-center text-sm font-bold uppercase tracking-[0.25em] text-slate-400`}>{children}</p>;
}

function Cell({ col, row, children }: { col: string; row: string; children: React.ReactNode }) {
  return <div className={`${col} ${row} flex min-w-0 items-center px-1`}>{children}</div>;
}

function ConnCell({ col, children }: { col: string; children: React.ReactNode }) {
  return <div className={`${col} row-start-2 row-span-4`}>{children}</div>;
}

// Đường nối gộp 2 nhánh về 1 (hình "]"); lật ngang cho nửa bên phải.
function Feeder({ top, bottom, out, side = "left" }: { top: boolean; bottom: boolean; out: boolean; side?: "left" | "right" }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={`h-full w-full ${side === "right" ? "-scale-x-100" : ""}`} aria-hidden>
      <Ln x1={0} y1={12.5} x2={55} y2={12.5} on={top} />
      <Ln x1={0} y1={87.5} x2={55} y2={87.5} on={bottom} />
      <Ln x1={55} y1={12.5} x2={55} y2={87.5} on={out} />
      <Ln x1={55} y1={50} x2={100} y2={50} on={out} />
    </svg>
  );
}

function Straight({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full" aria-hidden>
      <Ln x1={0} y1={50} x2={100} y2={50} on={on} />
    </svg>
  );
}

function Ln({ x1, y1, x2, y2, on }: { x1: number; y1: number; x2: number; y2: number; on: boolean }) {
  return (
    <line x1={x1} y1={y1} x2={x2} y2={y2}
      className={on ? "stroke-mech-gold" : "stroke-slate-300"} strokeWidth={on ? 3 : 2}
      strokeLinecap="round" vectorEffect="non-scaling-stroke" />
  );
}

function Card({ r, champion }: { r: Resolved; champion?: boolean }) {
  const running = r.status === "RUNNING" || r.status === "PAUSED";
  const finished = r.status === "FINISHED";
  return (
    <div className={`w-full rounded-2xl bg-white p-2 shadow-sm ring-1 ${champion ? "ring-mech-gold/60" : "ring-slate-200"}`}>
      <div className="flex items-center justify-between px-2 pb-1 pt-0.5">
        <span className="text-xs font-bold uppercase tracking-[0.15em] text-slate-400">{r.title}</span>
        {running && <span className="inline-flex items-center gap-1 rounded-full bg-mech-red px-2 py-0.5 text-[11px] font-bold text-white"><Radio className="h-3 w-3" /> Đang đấu</span>}
        {finished && <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Kết thúc</span>}
      </div>
      <SlotRow slot={r.red} champion={champion} finished={finished} />
      <div className="mx-2 border-t border-slate-100" />
      <SlotRow slot={r.blue} champion={champion} finished={finished} />
      {r.note && <p className="px-2 pb-1 pt-1.5 text-center text-xs font-semibold text-slate-500">{r.note}</p>}
    </div>
  );
}

function SlotRow({ slot, champion, finished }: { slot: Slot; champion?: boolean; finished: boolean }) {
  const known = !!slot.name;
  const lost = finished && known && !slot.won; // đội thua: xám đi
  return (
    <div className={`flex items-center gap-2 rounded-xl px-3 py-2.5 ${slot.won ? (champion ? "bg-mech-gold/15" : "bg-navy-600/10") : ""}`}>
      <span className={`min-w-0 flex-1 truncate text-lg ${
        lost ? "font-medium text-slate-300 line-through decoration-slate-300/70"
          : slot.won ? "font-bold text-navy-600"
            : known ? "font-bold text-navy" : "italic text-slate-400"
      }`}>
        {slot.name ?? slot.label}
        {slot.won && <Trophy className="ml-1.5 inline h-4 w-4 text-mech-gold" aria-label="Thắng" />}
      </span>
      {slot.reveal && <span className={`font-display text-2xl tabular-nums ${slot.won ? "text-navy-600" : "text-slate-300"}`}>{slot.score}</span>}
    </div>
  );
}
