"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Maximize, PanelLeftClose, PanelLeftOpen, Search, Sparkles, UserRoundCheck, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { drawSlots, useDraw } from "@/lib/draw";
import { SITE } from "@/lib/site";
import DrawWheel, { targetRotation } from "@/components/draw/DrawWheel";
import DrawBracket from "@/components/draw/DrawBracket";

export type DrawTeam = { id: string; team_name: string };

// Màn hình bốc thăm (chiếu lên sân khấu): BTC mời đội ở cột trái, đại diện đội bấm QUAY,
// máy chủ chọn ngẫu nhiên 1 vị trí trống, vòng quay diễn hoạt dừng đúng ô đó
export default function DrawConsole({ drawId, teams }: { drawId: string; teams: DrawTeam[] }) {
  const { draw, missing, refresh } = useDraw(drawId);
  const [panel, setPanel] = useState(true);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [wheelSlots, setWheelSlots] = useState<string[] | null>(null); // giữ nguyên các ô trên vòng trong lúc quay
  const [result, setResult] = useState<{ slot: string; team: string } | null>(null);
  const [pending, setPending] = useState<string | null>(null); // ô đang quay: ẩn tên trên bảng đấu tới khi vòng quay dừng
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(timer.current), []);

  const free = useMemo(() => {
    if (!draw) return [];
    const taken = new Set(draw.results.map((r) => r.slot_code));
    return drawSlots(draw).filter((s) => !taken.has(s));
  }, [draw]);
  const drawn = useMemo(() => new Set(draw?.results.map((r) => r.team_id)), [draw]);
  const waiting = teams.filter((t) => !drawn.has(t.id) && t.team_name.toLowerCase().includes(q.trim().toLowerCase()));

  const rpc = async (key: string, fn: string, args: Record<string, unknown>) => {
    setBusy(key); setError("");
    const { data, error: e } = await createClient().rpc(fn, args);
    setBusy(null);
    if (e) setError(e.message);
    return e ? null : (data ?? true);
  };

  const pick = async (id: string | null) => {
    setResult(null);
    setWheelSlots(null);
    setPending(null);
    if (await rpc(`pick-${id}`, "admin_draw_pick_team", { p_draw: drawId, p_team: id })) refresh();
  };

  const spin = async () => {
    if (!draw?.current || spinning) return;
    const snapshot = free;
    const team = draw.current.team_name;
    const res = (await rpc("spin", "draw_spin", { p_draw: drawId })) as { slot_code: string } | null;
    if (!res) return;
    const idx = snapshot.indexOf(res.slot_code);
    setWheelSlots(snapshot);
    setResult(null);
    setPending(res.slot_code); // tên đã ghi vào DB ngay, nhưng tạm ẩn trên bảng đấu tới khi vòng quay dừng
    setSpinning(true);
    // Chờ 2 khung hình: để trình duyệt kịp vẽ vòng quay ở vị trí cũ (đã gắn transition) rồi mới đổi góc,
    // nếu không trình duyệt gộp lại và bỏ qua hiệu ứng chuyển động (nhảy thẳng tới kết quả)
    requestAnimationFrame(() => requestAnimationFrame(() =>
      setRotation((r) => targetRotation(r, Math.max(idx, 0), snapshot.length))
    ));
    // Dừng lại giữ nguyên vòng quay đang chỉ vào ô vừa bốc tới khi BTC mời đội kế tiếp
    timer.current = setTimeout(() => {
      setSpinning(false);
      setResult({ slot: res.slot_code, team });
      setPending(null); // vòng quay dừng → hiện tên lên bảng đấu
      refresh();
    }, 6300);
  };

  const undo = async (id: string, label: string) => {
    if (!window.confirm(`Hủy kết quả bốc thăm ${label}? Đội sẽ phải bốc lại.`)) return;
    if (await rpc(`undo-${id}`, "admin_draw_undo", { p_result: id })) { setResult(null); setWheelSlots(null); setPending(null); refresh(); }
  };

  if (missing) return <p className="p-8 text-center text-slate-600">Không tìm thấy lượt bốc thăm. <Link href="/admin/draw" className="underline">Quay lại</Link></p>;
  if (!draw) return <p className="flex min-h-screen items-center justify-center gap-2 bg-ice text-navy/60"><Loader2 className="h-5 w-5 animate-spin" /> Đang tải…</p>;

  const shown = wheelSlots ?? free;
  const canSpin = !!draw.current && !spinning && free.length > 0 && busy === null;

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-white via-ice to-fmes/15 text-navy xl:h-screen xl:overflow-hidden">
      {panel && (
        <aside className="flex w-80 shrink-0 flex-col border-r border-slate-200 bg-white/70 p-4 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <Link href="/admin/draw" className="inline-flex items-center gap-1 text-sm font-bold text-navy/70 hover:text-mech-red"><ArrowLeft className="h-4 w-4" /> Lượt bốc thăm</Link>
            <button onClick={() => setPanel(false)} aria-label="Ẩn bảng điều khiển" className="text-navy/40 hover:text-navy"><PanelLeftClose className="h-5 w-5" /></button>
          </div>
          <label className="relative mt-4 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm đội…" aria-label="Tìm đội" className="h-10 w-full rounded-md bg-navy/5 pl-9 pr-3 text-sm text-navy outline-none ring-1 ring-slate-200 placeholder:text-navy/40 focus:ring-2 focus:ring-navy-600" />
          </label>
          <ul className="mt-3 flex-1 space-y-1 overflow-auto">
            {waiting.length === 0 && <li className="text-sm text-navy/40">{teams.length === drawn.size ? "Tất cả đội đã bốc thăm." : "Không có đội khớp."}</li>}
            {waiting.map((t) => {
              const on = draw.current?.id === t.id;
              return (
                <li key={t.id}>
                  <button disabled={spinning || busy !== null} onClick={() => pick(on ? null : t.id)}
                    className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-semibold transition disabled:opacity-50 ${on ? "bg-navy-600 text-white shadow" : "bg-navy/5 text-navy hover:bg-navy/10"}`}>
                    {busy === `pick-${t.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : on ? <UserRoundCheck className="h-4 w-4" /> : null}
                    <span className="min-w-0 flex-1 truncate">{t.team_name}</span>
                    {on && <span className="text-xs">Bỏ chọn</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      )}

      <main className="flex min-w-0 flex-1 flex-col px-4 py-4 md:px-8 xl:min-h-0">
        <header className="flex items-center gap-3">
          {!panel && <button onClick={() => setPanel(true)} aria-label="Hiện bảng điều khiển" className="text-navy/40 hover:text-navy"><PanelLeftOpen className="h-5 w-5" /></button>}
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-navy-600 md:text-xs">{SITE.name} · Bốc thăm</p>
            <h1 className="mt-3 truncate pt-3 font-display text-4xl uppercase leading-[1.1] tracking-[0.15em] text-navy md:text-5xl">{draw.name}</h1>
          </div>
          <span className="rounded-full bg-navy/10 px-3 py-1 text-sm font-bold text-navy">{draw.results.length}/{draw.results.length + free.length} vị trí</span>
          <button onClick={() => document.documentElement.requestFullscreen?.()} aria-label="Toàn màn hình" className="text-navy/40 hover:text-navy"><Maximize className="h-5 w-5" /></button>
        </header>

        <div className="mt-4 grid flex-1 items-center gap-8 xl:min-h-0 xl:grid-cols-[minmax(0,520px)_1fr]">
          <div className="mx-auto flex w-full max-w-[520px] flex-col items-center xl:max-h-full">
            <div className="mb-3 min-h-[84px] text-center">
              {result ? (
                <div className="animate-[pulse_1.2s_ease-in-out_2]">
                  <p className="text-lg font-bold uppercase text-navy/60">{result.team}</p>
                  <p className="mt-3 font-display text-5xl uppercase leading-[1.3] tracking-[0.15em] text-navy-600"><Sparkles className="mr-2 inline h-9 w-9 text-mech-gold" />Vị trí {result.slot}</p>
                </div>
              ) : draw.current ? (
                <>
                  <p className="text-sm font-bold uppercase tracking-widest text-navy/50">Đội đang bốc thăm</p>
                  <p className="mt-3 font-display text-5xl uppercase leading-[1.3] tracking-[0.15em] text-navy">{draw.current.team_name}</p>
                </>
              ) : (
                <p className="pt-6 text-xl text-navy/50">{free.length ? "Chờ BTC mời đội lên bốc thăm…" : "Đã bốc thăm xong toàn bộ vị trí."}</p>
              )}
            </div>
            <div className="w-full max-w-[min(440px,42vh)]">
              <DrawWheel slots={shown} rotation={rotation} spinning={spinning} highlight={result?.slot} />
            </div>
            <button onClick={spin} disabled={!canSpin}
              className="mt-5 inline-flex h-16 min-w-[240px] items-center justify-center gap-3 rounded-2xl bg-mech-red px-10 font-display text-3xl uppercase tracking-[0.12em] text-white shadow-2xl shadow-mech-red/30 transition hover:-translate-y-0.5 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40">
              {busy === "spin" || spinning ? <Loader2 className="h-7 w-7 animate-spin" /> : null} {spinning ? "Đang quay…" : "Quay"}
            </button>
            {error && (
              <p role="alert" className="mt-4 flex items-center gap-2 rounded-lg bg-mech-red/10 px-3 py-2 text-sm text-mech-red ring-1 ring-mech-red/20">
                {error} <button onClick={() => setError("")} aria-label="Đóng"><X className="h-4 w-4" /></button>
              </p>
            )}
          </div>
          <div className="xl:max-h-full xl:overflow-auto">
            <DrawBracket draw={draw} fresh={result?.slot} hide={pending} onUndo={spinning ? undefined : undo} square />
          </div>
        </div>
      </main>
    </div>
  );
}
