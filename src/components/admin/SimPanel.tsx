"use client";

import Link from "next/link";
import { FlaskConical, Play, Trash2 } from "lucide-react";
import { useRpc, ErrorBox, card, btnPrimary, btnDanger, btnGhost } from "./ui";

export type SimMatch = {
  code: string;
  status: string;
  red: string | null;
  blue: string | null;
  redScore: number;
  blueScore: number;
  winner: string | null;
};

const NAMES: Record<string, string> = {
  TK1: "Tứ kết 1", TK2: "Tứ kết 2", TK3: "Tứ kết 3", TK4: "Tứ kết 4",
  BK1: "Bán kết 1", BK2: "Bán kết 2", CK: "Chung kết · Ván 1", CK2: "Chung kết · Ván 2", CK3: "Chung kết · Ván 3",
  H3: "Tranh hạng 3",
};
const STATUS: Record<string, string> = {
  SCHEDULED: "Chưa đấu", READY: "Sẵn sàng", RUNNING: "Đang đấu", PAUSED: "Tạm dừng", FINISHED: "Đã xong",
};

export default function SimPanel({ on, matches }: { on: boolean; matches: SimMatch[] }) {
  const { busy, error, call } = useRpc();
  const note = (k: string) => (busy === k ? "Đang xử lý…" : null);

  return (
    <div className="space-y-5">
      <section className={card}>
        <h2 className="flex items-center gap-2 font-display text-xl uppercase text-navy">
          <FlaskConical className="h-5 w-5" /> Chạy thử Vòng chung kết xếp hạng
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Bật giả lập để hệ thống điền 8 đội vào Tứ kết theo bảng xếp hạng hiện tại, rồi bạn chạy thử cả luồng như thi thật: gọi đội,
          bắt đầu, nhập điểm, kết thúc trận (ở <Link href="/referee" className="font-bold text-navy-600 underline">trang trọng tài</Link>), hoặc bấm
          nhanh “Đỏ thắng / Xanh thắng” ngay dưới đây. Trong lúc giả lập, mọi trang web hiện dải đỏ “Đang chạy thử”.
        </p>
        <p className="mt-2 text-sm font-bold text-mech-red">
          Xong thì bấm “Xóa sạch giả lập”: toàn bộ 10 trận chung kết về trống như ban đầu (không đụng vòng bảng). Chỉ bật được khi
          vòng chung kết chưa có đội hay dữ liệu thật.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {!on ? (
            <button
              type="button"
              disabled={busy !== null}
              className={btnPrimary}
              onClick={() => call("start", "admin_sim_start", undefined, { confirm: "Bật giả lập và điền 8 đội vào Tứ kết?" })}
            >
              <Play className="h-4 w-4" /> {note("start") ?? "Bật giả lập"}
            </button>
          ) : (
            <button
              type="button"
              disabled={busy !== null}
              className={btnDanger}
              onClick={() =>
                call("reset", "admin_sim_reset", undefined, {
                  confirm: "Xóa sạch toàn bộ dữ liệu giả lập của Vòng chung kết (đội, điểm, sự kiện, biên bản, ván 2–3) và tắt giả lập?",
                })
              }
            >
              <Trash2 className="h-4 w-4" /> {note("reset") ?? "Xóa sạch giả lập"}
            </button>
          )}
          <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${on ? "bg-mech-red text-white" : "bg-slate-100 text-slate-600"}`}>
            {on ? "Đang giả lập" : "Chưa bật"}
          </span>
          <Link href="/nhanh-dau" target="_blank" className={btnGhost}>Xem nhánh đấu</Link>
          <Link href="/stage?view=bracket" target="_blank" className={btnGhost}>Xem màn hình chiếu</Link>
        </div>
        <ErrorBox error={error} />
      </section>

      <section className={card}>
        <h3 className="font-display text-lg uppercase text-navy">Các trận chung kết</h3>
        <ul className="mt-3 divide-y divide-slate-200">
          {matches.map((m) => {
            const ready = on && m.red && m.blue && m.status !== "FINISHED";
            return (
              <li key={m.code} className="flex flex-wrap items-center gap-3 py-3">
                <div className="w-44 shrink-0">
                  <p className="text-sm font-bold text-navy">{NAMES[m.code] ?? m.code}</p>
                  <p className="text-xs text-slate-500">{STATUS[m.status] ?? m.status}</p>
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  {m.red || m.blue ? (
                    <>
                      <span className="font-bold text-team-red">{m.red ?? "—"}</span>
                      <span className="mx-2 text-slate-400">{m.status === "FINISHED" ? `${m.redScore} – ${m.blueScore}` : "vs"}</span>
                      <span className="font-bold text-team-blue">{m.blue ?? "—"}</span>
                      {m.winner && <span className="ml-2 text-xs font-bold text-emerald-700">Thắng: {m.winner}</span>}
                    </>
                  ) : (
                    <span className="text-slate-400">Chờ xác định</span>
                  )}
                </div>
                {ready && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy !== null}
                      className={`${btnGhost} h-9 border-team-red/40 text-team-red`}
                      onClick={() => call(`r-${m.code}`, "admin_sim_finish_match", { p_code: m.code, p_red_wins: true })}
                    >
                      Đỏ thắng
                    </button>
                    <button
                      type="button"
                      disabled={busy !== null}
                      className={`${btnGhost} h-9 border-team-blue/40 text-team-blue`}
                      onClick={() => call(`b-${m.code}`, "admin_sim_finish_match", { p_code: m.code, p_red_wins: false })}
                    >
                      Xanh thắng
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-slate-500">
          Nút nhanh chỉ ghi tỉ số 60–35 để thử luồng nhánh đấu. Muốn thử đúng quy trình thật (đếm ngược, nhập điểm từng chặng, hòa điểm…)
          thì chạy trận ở trang trọng tài. Ván 2 và 3 của Chung kết tự xuất hiện sau khi ván trước kết thúc.
        </p>
      </section>
    </div>
  );
}
