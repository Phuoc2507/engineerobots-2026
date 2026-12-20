// Chọn trận hiển thị trên màn Bảng điểm (tách riêng, không phụ thuộc gì để kiểm thử được)
export type PickRow = { id: string; status: string };

const rank = (status: string) => (status === "RUNNING" ? 0 : status === "PAUSED" ? 1 : status === "READY" ? 2 : -1);

// - Có trận đang đấu / tạm dừng / sẵn sàng → luôn hiện trận đó (đang đấu > tạm dừng > sẵn sàng): trận mới vào sân là chuyển ngay.
// - Không có trận nào như vậy: chế độ tự động giữ trận cuối cùng đã hiện (kết quả, màn hình tự về màn chờ sau một lúc).
// - Mở theo địa chỉ gắn một trận (pinned): giữ trận đó khi nó chưa xong (xem trước một trận cụ thể);
//   khi trận ghim đã xong thì tự theo trận đang diễn ra, không bị kẹt ở trận cũ.
export function pickBoardMatch(rows: PickRow[], pinned: string | undefined, held: string | null): { id: string | null; live: string | null } {
  const live = rows.filter((r) => rank(r.status) >= 0).sort((a, b) => rank(a.status) - rank(b.status))[0]?.id ?? null;
  if (pinned) {
    const status = rows.find((r) => r.id === pinned)?.status;
    return { live, id: status === "FINISHED" ? live ?? pinned : pinned };
  }
  return { live, id: live ?? held };
}
