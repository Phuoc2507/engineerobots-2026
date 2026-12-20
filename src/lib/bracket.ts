// Nhánh đấu Vòng chung kết xếp hạng: cấu trúc cây + hàm suy ra tên đội từ BXH và kết quả trận.
// Dùng chung cho trang /nhanh-dau và màn hình chiếu (StageBracket).

export const KNOCKOUT_STAGE = "Vòng chung kết xếp hạng";

export type BracketMatch = {
  id: string; match_code: string | null; stage: string; status: string;
  red_team: string | null; blue_team: string | null; red_score: number; blue_score: number;
  winner: "RED" | "BLUE" | null;
};
export type BracketStanding = { stage: string; team_name: string; played: number };

export type Seed =
  | { group: "A" | "B" | "C" | "D"; rank: 0 | 1; label: string }
  | { from: string; kind: "W" | "L"; label: string };

export type BracketNode = { code: string; title: string; red: Seed; blue: Seed };

// Cấu trúc nhánh đấu (theo sơ đồ BTC gửi)
export const NODES: BracketNode[] = [
  { code: "TK1", title: "Tứ kết 1", red: { group: "A", rank: 0, label: "Nhất Bảng A" }, blue: { group: "C", rank: 1, label: "Nhì Bảng C" } },
  { code: "TK2", title: "Tứ kết 2", red: { group: "C", rank: 0, label: "Nhất Bảng C" }, blue: { group: "A", rank: 1, label: "Nhì Bảng A" } },
  { code: "TK3", title: "Tứ kết 3", red: { group: "B", rank: 0, label: "Nhất Bảng B" }, blue: { group: "D", rank: 1, label: "Nhì Bảng D" } },
  { code: "TK4", title: "Tứ kết 4", red: { group: "D", rank: 0, label: "Nhất Bảng D" }, blue: { group: "B", rank: 1, label: "Nhì Bảng B" } },
  { code: "BK1", title: "Bán kết 1", red: { from: "TK1", kind: "W", label: "Thắng Tứ kết 1" }, blue: { from: "TK3", kind: "W", label: "Thắng Tứ kết 3" } },
  { code: "BK2", title: "Bán kết 2", red: { from: "TK2", kind: "W", label: "Thắng Tứ kết 2" }, blue: { from: "TK4", kind: "W", label: "Thắng Tứ kết 4" } },
  { code: "CK", title: "Chung kết", red: { from: "BK1", kind: "W", label: "Thắng Bán kết 1" }, blue: { from: "BK2", kind: "W", label: "Thắng Bán kết 2" } },
  { code: "H3", title: "Tranh hạng 3", red: { from: "BK1", kind: "L", label: "Thua Bán kết 1" }, blue: { from: "BK2", kind: "L", label: "Thua Bán kết 2" } },
];

export type Slot = { name: string | null; label: string; score: number; won: boolean; reveal: boolean };
export type Resolved = { code: string; title: string; status: string; red: Slot; blue: Slot; note?: string };

// Chung kết Best of 3: ván 1 = CK, ván 2 = CK2, ván 3 = CK3 (hệ thống tự tạo ván sau, đổi màu sân mỗi ván)
export const FINAL_GAMES = ["CK", "CK2", "CK3"] as const;

// Suy ra toàn bộ nhánh đấu từ lịch (get_schedule) và BXH (get_standings)
export function resolveBracket(matches: BracketMatch[], standings: BracketStanding[]) {
  const byCode = new Map(matches.filter((m) => m.stage === KNOCKOUT_STAGE && m.match_code).map((m) => [m.match_code as string, m]));

  const rankName = (g: string, rank: number) => standings.filter((r) => r.stage === `Bảng ${g}`)[rank]?.team_name ?? null;
  const winnerName = (code: string) => {
    const m = byCode.get(code);
    return m?.winner === "RED" ? m.red_team : m?.winner === "BLUE" ? m.blue_team : null;
  };
  const loserName = (code: string) => {
    const m = byCode.get(code);
    return m?.winner === "RED" ? m.blue_team : m?.winner === "BLUE" ? m.red_team : null;
  };
  const derive = (s: Seed): string | null =>
    "group" in s ? rankName(s.group, s.rank) : s.kind === "W" ? winnerName(s.from) : loserName(s.from);

  // Chung kết: gộp các ván thành tỉ số "ván thắng" của hai đội (A = thắng Bán kết 1, B = thắng Bán kết 2)
  const resolveFinal = (n: BracketNode): Resolved => {
    const g1 = byCode.get("CK");
    const a = g1?.red_team ?? derive(n.red);
    const b = g1?.blue_team ?? derive(n.blue);
    const games = FINAL_GAMES.map((c) => byCode.get(c)).filter((g): g is BracketMatch => !!g);
    const fin = games.filter((g) => g.status === "FINISHED");
    const wins = (name: string | null) => fin.filter((g) => g.winner && (g.winner === "RED" ? g.red_team : g.blue_team) === name && !!name).length;
    const wa = wins(a), wb = wins(b);
    const decided = wa >= 2 || wb >= 2;
    const live = games.some((g) => g.status === "RUNNING" || g.status === "PAUSED");
    const status = decided ? "FINISHED" : live ? "RUNNING" : fin.length ? "BETWEEN" : (g1?.status ?? "SCHEDULED");
    const reveal = status !== "SCHEDULED" && status !== "READY";
    const parts = games.filter((g) => g.status !== "SCHEDULED" && g.status !== "READY").map((g) => {
      const v = FINAL_GAMES.indexOf(g.match_code as (typeof FINAL_GAMES)[number]) + 1;
      if (g.status !== "FINISHED") return `Ván ${v} đang đấu`;
      const aIsRed = g.red_team === a;
      return `Ván ${v}: ${aIsRed ? g.red_score : g.blue_score}–${aIsRed ? g.blue_score : g.red_score}`;
    });
    if (!decided && status === "BETWEEN") parts.push(`Ván ${fin.length + 1} sắp đấu`);
    return {
      code: n.code, title: "Chung kết · Best of 3", status,
      red: { name: a, label: n.red.label, score: wa, won: wa >= 2, reveal },
      blue: { name: b, label: n.blue.label, score: wb, won: wb >= 2, reveal },
      note: parts.join(" · ") || undefined,
    };
  };

  const resolve = (n: BracketNode): Resolved => {
    if (n.code === "CK") return resolveFinal(n);
    const m = byCode.get(n.code);
    const status = m?.status ?? "SCHEDULED";
    const reveal = status !== "SCHEDULED" && status !== "READY";
    const slot = (seed: Seed, assigned: string | null, score: number, won: boolean): Slot => ({
      name: assigned ?? derive(seed), label: seed.label, score, won, reveal,
    });
    return {
      code: n.code,
      title: n.title,
      status,
      red: slot(n.red, m?.red_team ?? null, m?.red_score ?? 0, m?.winner === "RED"),
      blue: slot(n.blue, m?.blue_team ?? null, m?.blue_score ?? 0, m?.winner === "BLUE"),
    };
  };

  const R = Object.fromEntries(NODES.map((n) => [n.code, resolve(n)])) as Record<string, Resolved>;
  const anyPlayed = standings.some((r) => r.played > 0);
  return { R, anyPlayed };
}
