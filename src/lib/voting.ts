import { createClient } from "@/lib/supabase/server";

// Trạng thái cổng bình chọn: mở/đóng (đã tính hạn đóng tự động) + giờ đóng để hiển thị
export async function getVotingState(): Promise<{ open: boolean; closeAt: string | null }> {
  const supabase = createClient();
  const [{ data: open }, { data: close }] = await Promise.all([
    supabase.rpc("voting_is_open"),
    supabase.from("app_settings").select("value").eq("key", "voting_close_at").maybeSingle(),
  ]);
  const raw = (close as { value: unknown } | null)?.value;
  const t = typeof raw === "string" && raw ? new Date(raw) : null;
  return { open: open === true, closeAt: t && !isNaN(+t) ? t.toISOString() : null };
}
