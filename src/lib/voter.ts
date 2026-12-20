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
