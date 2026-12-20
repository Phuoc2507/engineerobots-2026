"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { Download, ExternalLink } from "lucide-react";

type T = { id: string; team_name: string; robot_name?: string | null };

const SIZE = 900;
const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "doi";

// Vẽ mã QR (svg) + tên + dòng hướng dẫn thành ảnh PNG để in dán lên robot / bàn / poster
async function savePng(svg: SVGElement, title: string, sub: string, file: string) {
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  const img = new Image();
  await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = src; });
  const pad = 60, head = 130, foot = 150;
  const canvas = document.createElement("canvas");
  canvas.width = SIZE + pad * 2;
  canvas.height = head + SIZE + foot + pad;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#06305E";
  ctx.textAlign = "center";
  ctx.font = "bold 64px Arial, sans-serif";
  ctx.fillText("QUÉT MÃ ĐỂ BÌNH CHỌN", canvas.width / 2, 95, canvas.width - pad * 2);
  ctx.drawImage(img, pad, head, SIZE, SIZE);
  ctx.font = "bold 56px Arial, sans-serif";
  ctx.fillText(title, canvas.width / 2, head + SIZE + 70, canvas.width - pad * 2);
  ctx.font = "32px Arial, sans-serif";
  ctx.fillText(sub, canvas.width / 2, head + SIZE + 120, canvas.width - pad * 2);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: url, download: file }).click();
  URL.revokeObjectURL(url);
}

function QrCard({ url, title, sub, file }: { url: string; title: string; sub: string; file: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <li className="rounded-xl bg-white p-4 text-center shadow-sm ring-1 ring-slate-200">
      <div ref={ref} className="mx-auto w-fit rounded-lg bg-white p-2 ring-1 ring-slate-200">
        <QRCode value={url} size={150} fgColor="#06305E" />
      </div>
      <p className="mt-2 truncate font-display text-lg uppercase text-navy">{title}</p>
      {sub && <p className="truncate text-xs text-slate-500">{sub}</p>}
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => { const s = ref.current?.querySelector("svg"); if (s) void savePng(s, title, sub || "FME JOURNEY 2026", file); }}
          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-navy px-2 text-sm font-bold text-white hover:bg-navy-600">
          <Download className="h-4 w-4" /> Tải ảnh
        </button>
        <a href={url} target="_blank" rel="noreferrer" aria-label="Mở thử" className="grid h-10 w-10 place-items-center rounded-lg border border-slate-300 text-navy hover:border-mech-red hover:text-mech-red">
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </li>
  );
}

export default function VoteQr({ teams }: { teams: T[] }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  if (!origin) return null;

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="font-display text-xl uppercase text-navy">Mã QR bình chọn (không cần đăng nhập)</h2>
        <p className="mt-2 text-sm text-slate-600">
          Khán giả quét mã bằng camera điện thoại là bấm bình chọn được ngay, không đăng nhập, mỗi điện thoại một phiếu.
          Nhớ <b>Mở bình chọn</b> trong mục Cài đặt trước khi cho khán giả quét.
        </p>
      </section>

      <section>
        <h3 className="mb-3 font-bold text-navy">Mã chung — xem tất cả đội (dán ở sân khấu, poster)</h3>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <QrCard url={`${origin}/vote`} title="Tất cả các đội" sub="FME JOURNEY 2026" file="QR-binh-chon-chung.png" />
        </ul>
      </section>

      <section>
        <h3 className="mb-3 font-bold text-navy">Mã riêng từng robot — dán lên robot / bàn của đội ({teams.length} đội)</h3>
        {teams.length === 0
          ? <p className="rounded-lg bg-ice p-6 text-center text-sm text-slate-500">Chưa có đội nào được duyệt.</p>
          : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {teams.map((t) => (
                <QrCard key={t.id} url={`${origin}/vote/${t.id}`} title={t.team_name} sub={t.robot_name ? `Robot: ${t.robot_name}` : ""} file={`QR-binh-chon-${slug(t.team_name)}.png`} />
              ))}
            </ul>
          )}
      </section>
    </div>
  );
}
