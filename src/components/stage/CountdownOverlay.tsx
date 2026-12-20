"use client";

// Lớp phủ toàn màn hình đếm ngược xuất phát (5…1) rồi nháy "Bắt đầu!"; đồng hồ trận chỉ chạy sau khi đếm xong.
// Màu theo nhận diện cuộc thi: nền xanh navy đậm của logo FME, số màu vàng sao, viền xanh lơ FMES.
export default function CountdownOverlay({ countdown, go, red, blue, code }: {
  countdown: number; go: boolean; red?: string | null; blue?: string | null; code?: string | null;
}) {
  const n = Math.ceil(countdown);
  if (n <= 0 && !go) return null;
  return (
    <div role="status" aria-live="assertive"
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-gradient-to-br from-navy-900 via-navy to-navy-600 px-10 text-center text-white">
      <div className="absolute inset-x-0 top-0 h-3 bg-mech-gold" />
      <div className="absolute inset-x-0 bottom-0 h-3 bg-mech-red" />
      {code && <p className="mb-3 font-display text-4xl uppercase tracking-[0.3em] text-fmes">{code}</p>}
      {n > 0 ? (
        <>
          <p className="mt-3 text-3xl font-bold uppercase tracking-[0.45em] text-white">Xuất phát sau</p>
          <div className="mt-6 grid h-[clamp(18rem,60vh,38rem)] w-[clamp(18rem,60vh,38rem)] place-items-center rounded-full border-[14px] border-fmes/60 bg-white/5">
            <p key={n} className="font-display text-[clamp(11rem,40vh,26rem)] leading-none tabular-nums text-mech-gold drop-shadow-[0_0_40px_rgba(255,194,14,0.45)]">{n}</p>
          </div>
        </>
      ) : (
        <p className="font-display text-[clamp(8rem,30vh,22rem)] uppercase leading-none text-mech-gold drop-shadow-[0_0_50px_rgba(255,194,14,0.5)]">Bắt đầu!</p>
      )}
      {(red || blue) && (
        <p className="mt-8 flex items-center justify-center gap-6 text-4xl font-bold">
          <span className="rounded-2xl bg-team-red px-6 py-2">{red ?? "—"}</span>
          <span className="font-display text-white/60">VS</span>
          <span className="rounded-2xl bg-team-blue px-6 py-2">{blue ?? "—"}</span>
        </p>
      )}
    </div>
  );
}
