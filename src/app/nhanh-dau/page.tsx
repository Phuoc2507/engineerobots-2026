import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Trophy, Swords } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getContent } from "@/lib/content-server";
import { BrandMark } from "@/components/brand/Logos";
import AnnounceBar from "@/components/content/AnnounceBar";

export const metadata: Metadata = { title: "Vòng chung kết xếp hạng · FME JOURNEY 2026" };
export const dynamic = "force-dynamic";

const KNOCKOUT_STAGE = "Vòng chung kết xếp hạng";

type MatchRow = {
  id: string; match_code: string | null; stage: string; status: string;
  red_team: string | null; blue_team: string | null; red_score: number; blue_score: number;
  winner: "RED" | "BLUE" | null;
};
type StandingRow = { stage: string; team_name: string; played: number };

type Seed =
  | { group: "A" | "B" | "C" | "D"; rank: 0 | 1; label: string }
  | { from: string; kind: "W" | "L"; label: string };

type Node = { code: string; title: string; red: Seed; blue: Seed };

// Cấu trúc nhánh đấu (theo sơ đồ BTC gửi)
const NODES: Node[] = [
  { code: "TK1", title: "Tứ kết 1", red: { group: "A", rank: 0, label: "Nhất Bảng A" }, blue: { group: "C", rank: 1, label: "Nhì Bảng C" } },
  { code: "TK2", title: "Tứ kết 2", red: { group: "C", rank: 0, label: "Nhất Bảng C" }, blue: { group: "A", rank: 1, label: "Nhì Bảng A" } },
  { code: "TK3", title: "Tứ kết 3", red: { group: "B", rank: 0, label: "Nhất Bảng B" }, blue: { group: "D", rank: 1, label: "Nhì Bảng D" } },
  { code: "TK4", title: "Tứ kết 4", red: { group: "D", rank: 0, label: "Nhất Bảng D" }, blue: { group: "B", rank: 1, label: "Nhì Bảng B" } },
  { code: "BK1", title: "Bán kết 1", red: { from: "TK1", kind: "W", label: "Thắng Tứ kết 1" }, blue: { from: "TK3", kind: "W", label: "Thắng Tứ kết 3" } },
  { code: "BK2", title: "Bán kết 2", red: { from: "TK2", kind: "W", label: "Thắng Tứ kết 2" }, blue: { from: "TK4", kind: "W", label: "Thắng Tứ kết 4" } },
  { code: "CK", title: "Chung kết", red: { from: "BK1", kind: "W", label: "Thắng Bán kết 1" }, blue: { from: "BK2", kind: "W", label: "Thắng Bán kết 2" } },
  { code: "H3", title: "Tranh hạng 3", red: { from: "BK1", kind: "L", label: "Thua Bán kết 1" }, blue: { from: "BK2", kind: "L", label: "Thua Bán kết 2" } },
];

type Slot = { name: string | null; label: string; score: number; won: boolean; reveal: boolean };
type Resolved = { code: string; title: string; status: string; red: Slot; blue: Slot };

export default async function BracketPage() {
  const supabase = createClient();
  const [{ data: sched }, { data: st }, c] = await Promise.all([
    supabase.rpc("get_schedule"),
    supabase.rpc("get_standings"),
    getContent(),
  ]);
  const matches = (sched ?? []) as MatchRow[];
  const standings = (st ?? []) as StandingRow[];
  const byCode = new Map(matches.filter((m) => m.stage === KNOCKOUT_STAGE && m.match_code).map((m) => [m.match_code as string, m]));

  const rankName = (g: string, rank: number) => standings.filter((r) => r.stage === `Bảng ${g}`)[rank]?.team_name ?? null;
  const winnerName = (code: string) => {
    const m = byCode.get(code);
    return m?.winner === "RED" ? m.red_team : m?.winner === "BLUE" ? m.blue_team : null;
  };
  const loserName = (code: string) => {
    const m = byCode.get(code);
    return m?.winner === "RED" ? m.blue_team : m?.winner === "BLUE" ? m.red_team : null;
  };
  const derive = (s: Seed): string | null =>
    "group" in s ? rankName(s.group, s.rank) : s.kind === "W" ? winnerName(s.from) : loserName(s.from);

  const resolve = (n: Node): Resolved => {
    const m = byCode.get(n.code);
    const status = m?.status ?? "SCHEDULED";
    const reveal = status !== "SCHEDULED" && status !== "READY";
    const slot = (seed: Seed, assigned: string | null, score: number, won: boolean): Slot => ({
      name: assigned ?? derive(seed),
      label: seed.label,
      score,
      won,
      reveal,
    });
    return {
      code: n.code,
      title: n.title,
      status,
      red: slot(n.red, m?.red_team ?? null, m?.red_score ?? 0, m?.winner === "RED"),
      blue: slot(n.blue, m?.blue_team ?? null, m?.blue_score ?? 0, m?.winner === "BLUE"),
    };
  };

  const R = Object.fromEntries(NODES.map((n) => [n.code, resolve(n)])) as Record<string, Resolved>;
  const anyPlayed = standings.some((r) => r.played > 0);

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

        {/* Desktop: sơ đồ nhánh đấu */}
        <div className="hidden xl:block">
          <div className="flex items-stretch justify-center gap-4">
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
          <div className="mx-auto mt-8 max-w-sm">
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

function RoundCol({ header, two, children }: { header: string; two?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex w-56 flex-col">
      <p className="mb-3 text-center text-xs font-bold uppercase tracking-[0.25em] text-slate-400">{header}</p>
      <div className={`flex h-[420px] flex-col ${two ? "justify-between" : "justify-center"}`}>{children}</div>
    </div>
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
  return (
    <div className={`rounded-xl bg-white p-1.5 shadow-sm ring-1 ${champion ? "ring-mech-gold/60" : "ring-slate-200"}`}>
      <div className="flex items-center justify-between px-2 pb-1 pt-0.5">
        <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">{r.title}</span>
        {running && <span className="rounded-full bg-mech-red px-1.5 py-0.5 text-[9px] font-bold text-white">ĐANG ĐẤU</span>}
        {r.status === "FINISHED" && <span className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Kết thúc</span>}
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
    <div className={`flex items-center gap-2 rounded-lg px-2 py-2 ${slot.won ? (champion ? "bg-mech-gold/15" : "bg-navy-600/10") : ""}`}>
      <span className={`min-w-0 flex-1 truncate text-sm ${known ? "font-bold text-navy" : "italic text-slate-400"} ${slot.won ? "text-navy-600" : ""}`}>
        {slot.name ?? slot.label}
        {slot.won && <Trophy className="ml-1.5 inline h-3.5 w-3.5 text-mech-gold" aria-label="Thắng" />}
      </span>
      {slot.reveal && <span className={`font-display text-xl ${slot.won ? "text-navy-600" : "text-slate-300"}`}>{slot.score}</span>}
    </div>
  );
}
