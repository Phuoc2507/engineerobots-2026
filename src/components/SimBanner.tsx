"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Dải cảnh báo khi BTC đang chạy thử (giả lập) Vòng chung kết: mọi kết quả thấy trên web lúc này chỉ là chạy thử.
// Không bật giả lập thì không hiện gì (render null), kiểm tra lại mỗi 20 giây.
export default function SimBanner() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data } = await createClient().from("app_settings").select("value").eq("key", "simulation_mode").maybeSingle();
      const v = (data as { value: unknown } | null)?.value;
      if (alive) setOn(v === true || v === "true");
    };
    load();
    const t = setInterval(load, 20000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  if (!on) return null;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex justify-center">
      <p className="rounded-b-xl bg-mech-red px-5 py-1.5 text-center text-xs font-bold uppercase tracking-[0.2em] text-white shadow-lg">
        Đang chạy thử vòng chung kết · kết quả chỉ là giả lập
      </p>
    </div>
  );
}
