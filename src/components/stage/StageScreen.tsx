"use client";

/* eslint-disable @next/next/no-img-element -- ấn phẩm, logo do BTC tải lên kho ấn phẩm */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CalendarClock, CalendarX2, Expand, Images, LayoutGrid, Radio, Shrink, Swords, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { MATCH_STATUS } from "@/lib/site";
import type { Content } from "@/lib/content";
import StageBoard from "@/components/stage/StageBoard";
import StageBracket from "@/components/stage/StageBracket";
import StageGroups from "@/components/stage/StageGroups";
import StageMatch from "@/components/stage/StageMatch";
import { TopBar } from "@/components/stage/TopBar";

export type StageContent = Content["stage"];
export type StageView = "lich" | "bangdiem" | "tran" | "anpham" | "nhanhdau" | "vongbang";
export type SchedRow = {
  id: string; match_code: string | null; stage: string | null; status: string; start_time: string | null;
  red_team: string | null; blue_team: string | null; red_score: number; blue_score: number; winner: "RED" | "BLUE" | null;
};
type Brand = { logo: string; siteName: string };

const TZ = "Asia/Ho_Chi_Minh";
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
export const fmtStart = (s: string | null) => {
  if (!s) return "Chưa xếp giờ";
  const d = new Date(s);
  const hm = d.toLocaleTimeString("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
  return dayKey(d) === dayKey(new Date()) ? hm : `${hm} · ${d.toLocaleDateString("vi-VN", { timeZone: TZ, day: "2-digit", month: "2-digit" })}`;
};
const LIVE = ["RUNNING", "PAUSED", "READY"];
const nextInfo = (r?: SchedRow, time?: string) => (r ? { time: time ?? fmtStart(r.start_time), code: r.match_code ?? "", red: r.red_team ?? "Chờ xác định", blue: r.blue_team ?? "Chờ xác định" } : null);

// Lịch trận công khai (get_schedule), làm mới mỗi 10 giây
export function useSchedule() {
  const [rows, setRows] = useState<SchedRow[]>([]);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data } = await createClient().rpc("get_schedule");
      if (alive && data) setRows(data as SchedRow[]);
    };
    load();
    const t = setInterval(load, 10000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  const upcoming = rows.filter((r) => r.status !== "FINISHED")
    .sort((a, b) => (LIVE.includes(b.status) ? 1 : 0) - (LIVE.includes(a.status) ? 1 : 0));
  const results = rows.filter((r) => r.status === "FINISHED").slice(-4).reverse();
  return { rows, upcoming, results };
}

// Đồng hồ nhịp lại định kỳ để màn hình tự tính lại giờ
export function useNow(ms = 15000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

// Tự đôn giờ HIỂN THỊ (không ghi dữ liệu): trận chưa đá lùi theo trận đang chạy / thời điểm hiện tại,
// giữ đúng khoảng cách giữa các trận; không bao giờ kéo sớm hơn giờ dự kiến.
const REFLOW_SLOT_MS = 7 * 60 * 1000;
export function reflowStarts(rows: SchedRow[], now: Date): Record<string, string> {
  const out: Record<string, string> = {};
  const pending = rows.filter((r) => r.start_time && r.status !== "FINISHED")
    .sort((a, b) => +new Date(a.start_time as string) - +new Date(b.start_time as string));
  let cursor = now.getTime();
  for (let i = 0; i < pending.length; i++) {
    const m = pending[i];
    const planned = +new Date(m.start_time as string);
    if (LIVE.includes(m.status)) { out[m.id] = m.start_time as string; continue; } // đang đá: giữ nguyên nhãn
    const nextStart = pending[i + 1]?.start_time;
    const slot = nextStart && +new Date(nextStart) > planned ? Math.min(+new Date(nextStart) - planned, 30 * 60 * 1000) : REFLOW_SLOT_MS;
    const eta = Math.max(planned, cursor);
    out[m.id] = new Date(eta).toISOString();
    cursor = eta + slot;
  }
  return out;
}

// Màn hình chiếu sân khấu, 3 chế độ: Lịch thi đấu (mặc định) · Bảng điểm trận đang đấu · Ấn phẩm
export default function StageScreen({ s, brand, view, matchId }: { s: StageContent; brand: Brand; view: StageView; matchId?: string }) {
  const { rows, upcoming, results } = useSchedule();
  const slides = s.slides.map((x) => x.image).filter(Boolean);
  return (
    <>
      {view === "lich" ? <ScheduleScreen s={s} brand={brand} upcoming={upcoming} results={results} />
        : view === "tran" ? <MatchTab s={s} brand={brand} rows={rows} matchId={matchId} />
        : view === "anpham" ? <Slideshow images={slides.length ? slides : [s.poster]} seconds={Number(s.slideSeconds) || 10} full />
        : view === "nhanhdau" ? <StageBracket brand={brand} />
        : view === "vongbang" ? <StageGroups brand={brand} />
        : <BoardScreen s={s} brand={brand} rows={rows} upcoming={upcoming} matchId={matchId} />}
      <ControlBar view={view} matchId={matchId} />
    </>
  );
}

// Tab "Trận đấu": tự bám trận đang đấu → tạm dừng → sẵn sàng → sắp diễn ra (đúng thứ tự lịch thi đấu);
// trận vừa kết thúc được giữ lại một lúc để khán giả xem kết quả rồi mới chuyển sang trận kế tiếp
const MATCH_RANK: Record<string, number> = { RUNNING: 0, PAUSED: 1, READY: 2, SCHEDULED: 3 };
function MatchTab({ s, brand, rows, matchId }: { s: StageContent; brand: Brand; rows: SchedRow[]; matchId?: string }) {
  const now = useNow(5000);
  const prev = useRef<string | null>(null);
  const [hold, setHold] = useState<{ id: string; until: number } | null>(null);
  const holdMs = (Number(s.resultSeconds) || 120) * 1000;
  const pick = rows.filter((r) => r.status !== "FINISHED").sort((a, b) => (MATCH_RANK[a.status] ?? 3) - (MATCH_RANK[b.status] ?? 3))[0];
  const lastDone = [...rows].reverse().find((r) => r.status === "FINISHED");
  const targetId = matchId ?? pick?.id ?? lastDone?.id ?? null;
  useEffect(() => {
    if (matchId) return;
    const p = prev.current;
    if (p && targetId && p !== targetId && rows.find((r) => r.id === p)?.status === "FINISHED") setHold({ id: p, until: Date.now() + holdMs });
    prev.current = targetId;
  }, [targetId, matchId, rows, holdMs]);
  const holding = hold && hold.until > now.getTime() ? hold.id : null;
  const id = matchId ?? (pick && LIVE.includes(pick.status) ? pick.id : holding ?? targetId);
  return <StageMatch matchId={id} brand={brand} emptyTitle={s.idleTitle} emptyText={s.idleText} />;
}

// Bảng điểm: theo trận được mở (/stage/[id]) hoặc trận hệ thống đang chọn; giữ kết quả trận vừa xong một lúc
function BoardScreen({ s, brand, rows, upcoming, matchId }: { s: StageContent; brand: Brand; rows: SchedRow[]; upcoming: SchedRow[]; matchId?: string }) {
  const [autoId, setAutoId] = useState<string | null>(null);
  const [prevId, setPrevId] = useState<string | null>(null);
  const shown = useRef<string | null>(null);
  useEffect(() => {
    if (autoId && shown.current && autoId !== shown.current) setPrevId(shown.current);
    shown.current = autoId;
  }, [autoId]);
  useEffect(() => {
    if (matchId) return;
    const load = async () => {
      const { data } = await createClient().rpc("get_current_match_id");
      setAutoId((data as string | null) ?? null);
    };
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [matchId]);

  const autoLive = LIVE.includes(rows.find((r) => r.id === autoId)?.status ?? "");
  const id = matchId ?? (!autoLive && prevId ? prevId : autoId);
  const adj = reflowStarts(upcoming, useNow());
  const nextRow = upcoming.find((r) => r.id !== id && !LIVE.includes(r.status));
  const next = nextInfo(nextRow, nextRow ? fmtStart(adj[nextRow.id] ?? nextRow.start_time) : undefined);
  const waiting = (
    <div className="flex h-screen flex-col overflow-hidden bg-gradient-to-br from-white via-ice to-fmes/20 text-navy">
      <TopBar brand={brand} />
      <main className="flex flex-1 flex-col items-center justify-center px-10 pb-16 text-center">
        <Radio className="h-16 w-16 text-mech-red" />
        {s.idleTitle && <p className="mt-6 font-display text-7xl uppercase leading-tight">{s.idleTitle}</p>}
        {s.idleText && <p className="mt-3 text-3xl text-slate-600">{s.idleText}</p>}
        {next && (
          <div className="mt-12 rounded-3xl bg-white px-10 py-6 shadow-sm ring-1 ring-slate-200">
            <p className="text-lg font-bold uppercase tracking-[0.3em] text-navy-600">{s.nextLabel}</p>
            <p className="mt-3 font-display text-4xl tabular-nums">{next.time}{next.code && <span className="text-slate-500"> · {next.code}</span>}</p>
            <p className="mt-4 flex items-center justify-center gap-5 text-3xl font-bold">
              <span className="rounded-xl bg-team-red px-5 py-2 text-white">{next.red}</span>
              <span className="font-display text-slate-400">VS</span>
              <span className="rounded-xl bg-team-blue px-5 py-2 text-white">{next.blue}</span>
            </p>
          </div>
        )}
      </main>
    </div>
  );
  return (
    <StageBoard matchId={id} siteName={brand.siteName} logo={brand.logo} idleView={waiting}
      autoIdleSeconds={matchId ? undefined : Number(s.resultSeconds) || 120}
      next={s.showNext ? next : null} nextLabel={s.nextLabel} />
  );
}

function MatchRow({ r, next, result, start }: { r: SchedRow; next?: boolean; result?: boolean; start?: string | null }) {
  const live = LIVE.includes(r.status);
  return (
    <li className={`rounded-2xl bg-white px-6 py-4 shadow-sm ring-1 ${live ? "shadow-lg shadow-mech-red/20 ring-2 ring-mech-red" : next ? "ring-2 ring-mech-gold" : "ring-slate-200"}`}>
      <div className="flex items-center justify-between gap-3 text-lg font-bold uppercase tracking-wider">
        <span className="font-display text-2xl tabular-nums text-navy-600">{result ? r.match_code : fmtStart(start ?? r.start_time)}</span>
        <span className="text-slate-500">{result ? r.stage : `${r.match_code ?? ""}${r.stage ? ` · ${r.stage}` : ""}`}</span>
        {live ? <span className="inline-flex items-center gap-1.5 rounded-full bg-mech-red px-3 py-0.5 text-sm text-white"><Radio className="h-4 w-4" /> {MATCH_STATUS[r.status]}</span>
          : next ? <span className="rounded-full bg-mech-gold px-3 py-0.5 text-sm text-navy">Tiếp theo</span> : null}
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <span className={`truncate rounded-xl bg-team-red px-4 py-2 text-center text-2xl font-bold text-white ${result && r.winner === "RED" ? "ring-4 ring-mech-gold" : ""}`}>{r.red_team ?? "Chờ xác định"}</span>
        <span className="font-display text-3xl tabular-nums text-navy-600">{result ? `${r.red_score} – ${r.blue_score}` : "VS"}</span>
        <span className={`truncate rounded-xl bg-team-blue px-4 py-2 text-center text-2xl font-bold text-white ${result && r.winner === "BLUE" ? "ring-4 ring-mech-gold" : ""}`}>{r.blue_team ?? "Chờ xác định"}</span>
      </div>
    </li>
  );
}

// Lịch thi đấu toàn màn hình: các trận sắp tới + kết quả gần nhất; chưa có trận thì hiện ấn phẩm
export function ScheduleScreen({ s, brand, upcoming, results }: { s: StageContent; brand: Brand; upcoming: SchedRow[]; results: SchedRow[] }) {
  const adj = reflowStarts(upcoming, useNow());
  const nextIdx = upcoming.findIndex((x) => !LIVE.includes(x.status));
  const list = upcoming.slice(0, Number(s.scheduleCount) || 8);
  const empty = !upcoming.length && !results.length;
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-gradient-to-br from-white via-ice to-fmes/20 text-navy">
      <TopBar brand={brand} title={s.scheduleTitle} />
      <div className="mx-10 h-px bg-gradient-to-r from-transparent via-navy-600/30 to-transparent" />
      {empty ? (
        <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 px-10 pb-10 text-center">
          {s.poster && <img src={s.poster} alt="" className="max-h-[52vh] w-auto rounded-3xl object-contain shadow-xl shadow-slate-300/50 ring-1 ring-slate-200" />}
          <p className="flex items-center gap-3 text-4xl font-bold text-navy/80"><CalendarX2 className="h-10 w-10 text-mech-red" /> {s.scheduleEmpty}</p>
        </main>
      ) : (
        <main className={`grid min-h-0 flex-1 gap-10 px-10 pb-8 pt-6 ${results.length && upcoming.length ? "grid-cols-[3fr_2fr]" : ""}`}>
          {upcoming.length > 0 && (
            <section className="min-h-0 overflow-hidden">
              <ol className={`grid gap-4 ${results.length ? "" : "xl:grid-cols-2"}`}>
                {list.map((r, i) => <MatchRow key={r.id} r={r} next={i === nextIdx} start={adj[r.id]} />)}
              </ol>
            </section>
          )}
          {results.length > 0 && (
            <section className="min-h-0 overflow-hidden">
              <h2 className="mb-4 flex items-center gap-3 font-display text-3xl uppercase tracking-wide text-navy/80"><Trophy className="h-8 w-8 text-mech-gold" /> {s.resultsTitle}</h2>
              <ol className="space-y-4">{results.map((r) => <MatchRow key={r.id} r={r} result />)}</ol>
            </section>
          )}
        </main>
      )}
    </div>
  );
}

// Trình chiếu ấn phẩm: ảnh lần lượt, mờ dần; nền là chính ảnh đó làm nhòe để lấp khoảng trống khi khác tỉ lệ
export function Slideshow({ images, seconds, full }: { images: string[]; seconds: number; full?: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (images.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % images.length), Math.max(3, seconds) * 1000);
    return () => clearInterval(t);
  }, [images.length, seconds]);
  return (
    <div className={`${full ? "fixed inset-0 bg-white" : "absolute inset-0 bg-black/40"} overflow-hidden`}>
      {images.map((src, j) => (
        <div key={`${j}${src}`} className={`absolute inset-0 transition-opacity duration-1000 ${j === i % images.length ? "opacity-100" : "opacity-0"}`}>
          <img src={src} alt={`Ấn phẩm ${j + 1}`} className="absolute inset-0 h-full w-full object-cover" />
        </div>
      ))}
    </div>
  );
}

// Thanh điều khiển cho người vận hành (giữa cạnh dưới): hiện khi di chuột, tự ẩn sau 3 giây
function ControlBar({ view, matchId }: { view: StageView; matchId?: string }) {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [fs, setFs] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const reveal = () => { setShow(true); clearTimeout(timer.current); timer.current = setTimeout(() => setShow(false), 3000); };
  const base = matchId ? `/stage/${matchId}` : "/stage";
  const def: StageView = matchId ? "bangdiem" : "lich";
  const items: { v: StageView; label: string; icon: typeof Radio }[] = [
    { v: "lich", label: "Lịch thi đấu", icon: CalendarClock },
    { v: "tran", label: "Trận đấu", icon: Swords },
    { v: "bangdiem", label: "Bảng điểm", icon: Radio },
    { v: "vongbang", label: "Vòng bảng", icon: LayoutGrid },
    { v: "nhanhdau", label: "Nhánh đấu", icon: Trophy },
    { v: "anpham", label: "Ấn phẩm", icon: Images },
  ];
  const hrefFor = (v: StageView) => (v === def ? base : `${base}?view=${v}`);
  useEffect(() => {
    const onFs = () => setFs(!!document.fullscreenElement);
    window.addEventListener("mousemove", reveal);
    document.addEventListener("fullscreenchange", onFs);
    return () => { window.removeEventListener("mousemove", reveal); document.removeEventListener("fullscreenchange", onFs); clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Phím mũi tên trái/phải: chuyển qua lại giữa các chế độ màn hình chiếu
  useEffect(() => {
    const order = items.map((x) => x.v);
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      const i = Math.max(0, order.indexOf(view));
      reveal();
      router.push(hrefFor(order[(i + dir + order.length) % order.length]));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, base, def, router]);
  return (
    <nav aria-label="Chế độ màn hình chiếu"
      className={`fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-xl bg-black/75 p-1 text-sm font-bold text-white shadow-xl backdrop-blur transition-opacity ${show ? "opacity-100" : "pointer-events-none opacity-0"}`}>
      {items.map((x) => (
        <Link key={x.v} href={x.v === def ? base : `${base}?view=${x.v}`} aria-current={view === x.v ? "page" : undefined}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 ${view === x.v ? "bg-white text-navy" : "hover:bg-white/15"}`}>
          <x.icon className="h-4 w-4" /> {x.label}
        </Link>
      ))}
      <button type="button" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 hover:bg-white/15">
        {fs ? <Shrink className="h-4 w-4" /> : <Expand className="h-4 w-4" />} {fs ? "Thoát toàn màn hình" : "Toàn màn hình"}
      </button>
    </nav>
  );
}
