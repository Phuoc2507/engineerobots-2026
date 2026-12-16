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
export type Resolved = { code: string; title: string; status: string; red: Slot; blue: Slot };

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

  const resolve = (n: BracketNode): Resolved => {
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
