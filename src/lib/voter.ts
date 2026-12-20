// Bình chọn khán giả không cần đăng nhập: mỗi thiết bị có một mã ẩn danh lưu trong trình duyệt
// (mỗi máy một phiếu cho mỗi hạng mục, chọn lại thì chuyển phiếu). Dùng chung cho /vote và /vote/<đội>.
const KEY = "er26_voter";
const PICKS = "er26_votes";

export function voterId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) { id = `v-${crypto.randomUUID()}`; localStorage.setItem(KEY, id); }
    return id;
  } catch {
    return `v-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  }
}

export function readPicks(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(PICKS) ?? "{}") as Record<string, string>; } catch { return {}; }
}

export function savePick(category: string, teamId: string): Record<string, string> {
  const next = { ...readPicks(), [category]: teamId };
  try { localStorage.setItem(PICKS, JSON.stringify(next)); } catch { /* bỏ qua */ }
  return next;
}

// Dòng thông báo trạng thái cổng bình chọn cho khán giả (giờ Việt Nam)
export function votingNotice(open: boolean, closeAt: string | null): string {
  const hm = closeAt ? new Date(closeAt).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" }) : "";
  if (open) return hm ? `Bình chọn mở đến ${hm} hôm nay.` : "";
  if (closeAt && Date.now() >= +new Date(closeAt)) return `Cổng bình chọn đã đóng lúc ${hm}. Cảm ơn bạn đã tham gia!`;
  return "Cổng bình chọn chưa mở — BTC sẽ mở vào ngày thi đấu.";
}
