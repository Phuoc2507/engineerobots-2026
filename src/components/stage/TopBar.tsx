"use client";

/* eslint-disable @next/next/no-img-element -- logo do BTC tải lên kho ấn phẩm */
import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";

const TZ = "Asia/Ho_Chi_Minh";

export function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  return <span className="font-display text-4xl tabular-nums">{now?.toLocaleTimeString("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }) ?? ""}</span>;
}

// Thanh trên cùng: bộ logo + tên giải · tiêu đề giữa màn hình · đồng hồ
export function TopBar({ brand, title, icon: Icon = CalendarClock }: { brand: { logo: string; siteName: string }; title?: string; icon?: typeof CalendarClock }) {
  return (
    <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-6 px-10 pb-4 pt-6">
      <div className="flex min-w-0 items-center gap-4">
        {brand.logo && <img src={brand.logo} alt="Logo đơn vị tổ chức" className="h-14 w-auto shrink-0 object-contain" />}
        <p className="truncate font-display text-3xl uppercase tracking-wide">{brand.siteName}</p>
      </div>
      {title ? (
        <h1 className="flex items-center gap-4 font-display text-6xl uppercase tracking-wide text-mech-gold drop-shadow-[0_4px_16px_rgba(0,0,0,0.35)]">
          <Icon className="h-12 w-12" /> {title}
        </h1>
      ) : <span />}
      <div className="flex justify-end"><Clock /></div>
    </header>
  );
}
