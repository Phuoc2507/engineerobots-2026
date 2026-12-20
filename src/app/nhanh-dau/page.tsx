import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Trophy, Swords } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getContent } from "@/lib/content-server";
import { BrandMark } from "@/components/brand/Logos";
import AnnounceBar from "@/components/content/AnnounceBar";
import { resolveBracket, type BracketMatch, type BracketStanding, type Resolved, type Slot } from "@/lib/bracket";

export const metadata: Metadata = { title: "Vòng chung kết xếp hạng · FME JOURNEY 2026" };
export const dynamic = "force-dynamic";

const fin = (r?: Resolved) => r?.status === "FINISHED";

export default async function BracketPage() {
  const supabase = createClient();
  const [{ data: sched }, { data: st }, c] = await Promise.all([
    supabase.rpc("get_schedule"),
    supabase.rpc("get_standings"),
    getContent(),
  ]);
  const { R, anyPlayed } = resolveBracket((sched ?? []) as BracketMatch[], (st ?? []) as BracketStanding[]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-white via-ice to-fmes/15 text-navy">
      <AnnounceBar a={c.announce} />
      <header className="relative overflow-hidden bg-part-page pb-10 pt-6 text-white">
        <div className="pointer-events-none absolute inset-0 bg-tech-grid bg-grid-40 opacity-40" />
        <div className="relative mx-auto flex max-w-7xl items-center justify-between px-4">
          <Link href="/" aria-label={`${c.site.name} – Trang chủ`}><BrandMark b={c.brand} /></Link>
          <Link href="/" className="inline-flex h-10 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-white/80 transition hover:text-mech-gold">
            <ArrowLeft className="h-4 w-4" /> {c.nav.backHome}
          </Link>
        </div>
        <div className="relative mx-auto mt-8 max-w-7xl px-4">
          <p className="section-kicker text-mech-gold">{c.site.name} · Nhánh đấu loại trực tiếp</p>
          <h1 className="mt-2 font-display text-4xl uppercase tracking-[0.1em] md:text-5xl">Vòng chung kết xếp hạng</h1>
          <p className="mt-3 max-w-2xl text-white/75">
            8 đội mạnh nhất vòng bảng (Nhất · Nhì mỗi bảng) tranh tài loại trực tiếp. Sơ đồ tự cập nhật theo bảng xếp hạng và kết quả từng trận.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-10">
        {!anyPlayed && (
          <p className="mb-6 rounded-xl bg-white/70 px-5 py-3 text-sm text-slate-600 ring-1 ring-slate-200">
            Vòng bảng chưa có kết quả — các ô đang hiển thị vị trí (Nhất/Nhì Bảng…). Khi vòng bảng kết thúc, tên đội sẽ tự điền vào nhánh đấu.
          </p>
        )}

        {/* Desktop: sơ đồ nhánh đấu có đường nối */}
        <div className="hidden xl:block">
          <div className="grid h-[440px] w-full grid-cols-[minmax(0,1fr)_48px_minmax(0,1fr)_48px_minmax(0,1fr)_48px_minmax(0,1fr)_48px_minmax(0,1fr)] grid-rows-[auto_repeat(4,minmax(0,1fr))]">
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
          <div className="mx-auto mt-6 max-w-sm">
            <p className="mb-2 text-center text-xs font-bold uppercase tracking-[0.25em] text-slate-400">Tranh hạng 3</p>
            <Card r={R.H3} />
          </div>
        </div>

        {/* Mobile / tablet: xếp theo vòng */}
        <div className="space-y-7 xl:hidden">
          <Round title="Tứ kết"><Card r={R.TK1} /><Card r={R.TK2} /><Card r={R.TK3} /><Card r={R.TK4} /></Round>
          <Round title="Bán kết"><Card r={R.BK1} /><Card r={R.BK2} /></Round>
          <Round title="Chung kết"><Card r={R.CK} champion /></Round>
          <Round title="Tranh hạng 3"><Card r={R.H3} /></Round>
        </div>

        <div className="mt-10 flex flex-wrap gap-3 text-sm">
          <Link href="/lich-thi" className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 font-semibold text-navy-600 shadow-sm ring-1 ring-slate-200 transition hover:ring-navy-600">
            <Swords className="h-4 w-4" /> Lịch thi & bảng xếp hạng
          </Link>
          <Link href="/boc-tham" className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 font-semibold text-navy-600 shadow-sm ring-1 ring-slate-200 transition hover:ring-navy-600">
            <Trophy className="h-4 w-4" /> Kết quả bốc thăm chia bảng
          </Link>
        </div>
      </main>
    </div>
  );
}

function Hdr({ col, children }: { col: string; children: React.ReactNode }) {
  return <p className={`${col} row-start-1 mb-2 text-center text-xs font-bold uppercase tracking-[0.25em] text-slate-400`}>{children}</p>;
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

function Round({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-mech-red">{title}</h2>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Card({ r, champion }: { r: Resolved; champion?: boolean }) {
  const running = r.status === "RUNNING" || r.status === "PAUSED";
  const finished = r.status === "FINISHED";
  return (
    <div className={`w-full rounded-xl bg-white p-1.5 shadow-sm ring-1 ${champion ? "ring-mech-gold/60" : "ring-slate-200"}`}>
      <div className="flex items-center justify-between px-2 pb-1 pt-0.5">
        <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">{r.title}</span>
        {running && <span className="rounded-full bg-mech-red px-1.5 py-0.5 text-[9px] font-bold text-white">ĐANG ĐẤU</span>}
        {finished && <span className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Kết thúc</span>}
      </div>
      <SlotRow slot={r.red} champion={champion} finished={finished} />
      <div className="mx-2 border-t border-slate-100" />
      <SlotRow slot={r.blue} champion={champion} finished={finished} />
      {r.note && <p className="px-2 pb-1 pt-1 text-center text-[11px] font-semibold text-slate-500">{r.note}</p>}
    </div>
  );
}

function SlotRow({ slot, champion, finished }: { slot: Slot; champion?: boolean; finished: boolean }) {
  const known = !!slot.name;
  const lost = finished && known && !slot.won; // đội thua: xám đi
  return (
    <div className={`flex items-center gap-2 rounded-lg px-2 py-2 ${slot.won ? (champion ? "bg-mech-gold/15" : "bg-navy-600/10") : ""}`}>
      <span className={`min-w-0 flex-1 truncate text-sm ${
        lost ? "font-medium text-slate-300 line-through decoration-slate-300/70"
          : slot.won ? "font-bold text-navy-600"
            : known ? "font-bold text-navy" : "italic text-slate-400"
      }`}>
        {slot.name ?? slot.label}
        {slot.won && <Trophy className="ml-1.5 inline h-3.5 w-3.5 text-mech-gold" aria-label="Thắng" />}
      </span>
      {slot.reveal && <span className={`font-display text-xl ${slot.won ? "text-navy-600" : "text-slate-300"}`}>{slot.score}</span>}
    </div>
  );
}
