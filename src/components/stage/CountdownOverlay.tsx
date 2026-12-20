"use client";

// Lớp phủ toàn màn hình đếm ngược xuất phát (5…1) rồi nháy "Bắt đầu!" ngắn; đồng hồ trận chỉ chạy sau khi đếm xong
export default function CountdownOverlay({ countdown, go, red, blue, code }: {
  countdown: number; go: boolean; red?: string | null; blue?: string | null; code?: string | null;
}) {
  const n = Math.ceil(countdown);
  if (n <= 0 && !go) return null;
  return (
    <div role="status" aria-live="assertive" className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-navy/92 px-10 text-center text-white backdrop-blur-sm">
      {code && <p className="font-display text-4xl uppercase tracking-widest text-white/60">{code}</p>}
      {n > 0 ? (
        <>
          <p className="mt-2 text-3xl font-bold uppercase tracking-[0.45em] text-mech-gold">Xuất phát sau</p>
          <p key={n} className="animate-pulse font-display text-[clamp(14rem,52vh,34rem)] leading-none tabular-nums">{n}</p>
        </>
      ) : (
        <p className="font-display text-[clamp(8rem,30vh,22rem)] uppercase leading-none text-emerald-300">Bắt đầu!</p>
      )}
      {(red || blue) && (
        <p className="mt-6 flex items-center justify-center gap-6 text-4xl font-bold">
          <span className="rounded-2xl bg-team-red px-6 py-2">{red ?? "—"}</span>
          <span className="font-display text-white/50">VS</span>
          <span className="rounded-2xl bg-team-blue px-6 py-2">{blue ?? "—"}</span>
        </p>
      )}
    </div>
  );
}
