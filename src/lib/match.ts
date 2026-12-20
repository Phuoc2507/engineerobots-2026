"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type Color = "RED" | "BLUE";
export type LiveTeam = { id: string; team_name: string; robot_name?: string | null; logo_url: string | null; inspection_passed: boolean } | null;
export type LiveEvent = {
  id: string; team_color: Color; event_type: string; point_value: number; target_point_index: number | null;
  match_timestamp_seconds: number | null; notes: string | null; created_at: string; rule_name: string | null;
};
export type LiveMatch = {
  server_now: string;
  match: {
    id: string; match_code: string; stage: string; status: string; start_time: string | null;
    duration_seconds: number; remaining_seconds: number; clock_started_at: string | null; live_remaining: number;
    timeout_until: string | null; timeout_team: Color | null; red_timeout_used: boolean; blue_timeout_used: boolean;
    red_score: number; blue_score: number; finished_at: string | null; winner: Color | null;
  };
  red: LiveTeam;
  blue: LiveTeam;
  points: { index: number; owner: Color | "NEUTRAL" | null; golden: boolean }[];
  events: LiveEvent[];
  fouls: { RED: number; BLUE: number };
};

// Dữ liệu trận trực tiếp: Realtime + polling dự phòng 3s, đồng hồ đếm theo giờ server
export function useMatchLive(matchId: string | null) {
  const [data, setData] = useState<LiveMatch | null>(null);
  const [missing, setMissing] = useState(false);
  const fetchedAt = useRef(0);
  const [, setTick] = useState(0);
  const idRef = useRef(matchId);
  idRef.current = matchId;

  const refresh = useCallback(async () => {
    if (!matchId) return;
    const { data: d } = await createClient().rpc("get_match_live", { p_match: matchId });
    if (idRef.current !== matchId) return; // đã đổi sang trận khác trong lúc chờ: bỏ phản hồi cũ, kẻo ghi đè dữ liệu trận mới
    if (!d) { setMissing(true); return; }
    fetchedAt.current = Date.now();
    setMissing(false);
    setData(d as LiveMatch);
  }, [matchId]);

  useEffect(() => {
    // Đổi trận: bỏ ngay dữ liệu trận cũ để không hiện nhầm tên đội / tỉ số cũ trong lúc tải trận mới
    setData(null);
    setMissing(false);
    if (!matchId) return;
    refresh();
    const supabase = createClient();
    const ch = supabase
      .channel(`match-${matchId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "matches", filter: `id=eq.${matchId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "match_events", filter: `match_id=eq.${matchId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "arena_control_points", filter: `match_id=eq.${matchId}` }, refresh)
      .subscribe();
    const poll = setInterval(refresh, 3000);
    const tick = setInterval(() => setTick((n) => n + 1), 250);
    return () => { clearInterval(poll); clearInterval(tick); supabase.removeChannel(ch); };
  }, [matchId, refresh]);

  let remaining = 0;
  let timeoutLeft = 0;
  let countdown = 0;
  if (data) {
    const elapsed = (Date.now() - fetchedAt.current) / 1000;
    // Đếm ngược xuất phát: server đặt clock_started_at lùi về sau vài giây; đồng hồ trận chỉ chạy khi đếm xong
    const startAt = data.match.status === "RUNNING" && data.match.clock_started_at ? new Date(data.match.clock_started_at).getTime() : null;
    const cdAtFetch = startAt ? Math.max(0, (startAt - new Date(data.server_now).getTime()) / 1000) : 0;
    countdown = Math.max(0, cdAtFetch - elapsed);
    const running = Math.max(0, elapsed - cdAtFetch);
    remaining = data.match.status === "RUNNING" ? Math.max(0, data.match.live_remaining - running) : data.match.live_remaining;
    if (data.match.timeout_until) {
      const serverNow = new Date(data.server_now).getTime() + (Date.now() - fetchedAt.current);
      timeoutLeft = Math.max(0, (new Date(data.match.timeout_until).getTime() - serverNow) / 1000);
    }
  }
  return { data, missing, remaining, timeoutLeft, countdown, refresh };
}

// Số giây đếm ngược trước mỗi trận (khớp head_start ở migration 0044)
export const START_COUNTDOWN_SECONDS = 5;

// Vừa hết đếm ngược: trong ~1,5 giây đầu của trận mới (chưa tạm dừng lần nào) thì nháy "Bắt đầu!"
export const startFlash = (m: LiveMatch["match"], remaining: number, countdown: number) =>
  m.status === "RUNNING" && countdown <= 0 && !!m.clock_started_at
  && m.remaining_seconds === m.duration_seconds && m.duration_seconds - remaining < 1.5;

// Tên cứ điểm của thể lệ cũ (24/10) — chỉ để hiển thị sự kiện FLIP trong dữ liệu trận cũ
const POINT_NAMES: Record<number, string> = { 1: "Năng động", 2: "Sáng tạo", 3: "Hội nhập", 4: "Bền vững", 5: "Cứ điểm Vinh quang" };

// Lộ trình Chặng 3 (FME JOURNEY 2026): mỗi bước là 1 rule_key trọng tài ghi
export const STAGE3_STEPS = [
  { key: "STAGE3_BRIDGE", short: "Cầu" },
  { key: "STAGE3_TERRAIN", short: "Thử thách" },
  { key: "STAGE3_PROJECT", short: "Đồ án" },
  { key: "STAGE3_LAMP", short: "Đèn" },
] as const;

// Nhóm mục điểm theo chặng để thư ký bấm đúng chỗ trọng tài vừa báo
export type ScoreGroup = "C1" | "C2" | "C3" | "CHUNG";
export const SCORE_GROUPS: { key: ScoreGroup; label: string }[] = [
  { key: "C1", label: "Chặng 1 · Thích nghi" },
  { key: "C2", label: "Chặng 2 · Bứt phá" },
  { key: "C3", label: "Chặng 3 · Thành công" },
  { key: "CHUNG", label: "Chung · Retry · Cảnh cáo" },
];
const GROUP_OF: Record<string, ScoreGroup> = {
  FOUL_BARRIER: "C1", LEG1_DONE: "C1",
  FOUL_KNOCK_OWN_BLOCK: "C2", FOUL_GATE_BLOCKING: "C2", FOUL_KNOCK_OUT_BLOCK: "C2", FOUL_HOLD_OPP_BLOCK: "C2",
  FOUL_LEAVE_C2: "C2", FOUL_TOUCH_GOLDEN: "C2", FOUL_QUAL_CROSS: "C2", FOUL_INVADE_ZONE: "C2", LEG2_DONE: "C2",
  FOUL_DROP_PROJECT: "C3", FOUL_TERRAIN_LINE: "C3", FOUL_LEAVE_C3: "C3", FOUL_CROSS_SIDE: "C3", FOUL_BRIDGE_PARK: "C3", LEG3_DONE: "C3",
};
export const scoreGroup = (ruleKey: string): ScoreGroup =>
  GROUP_OF[ruleKey] ?? (ruleKey.startsWith("STAGE1_") ? "C1" : ruleKey.startsWith("STAGE2_") ? "C2" : ruleKey.startsWith("STAGE3_") ? "C3" : "CHUNG");

// Mốc thời gian qua từng Chặng: thư ký bấm → lưu giây đã trôi, dùng so chỉ số phụ khi hòa
export const LEG_MARKS = [
  { leg: 1, key: "LEG1_DONE", label: "Chặng 1" },
  { leg: 2, key: "LEG2_DONE", label: "Chặng 2" },
  { leg: 3, key: "LEG3_DONE", label: "Chặng 3" },
] as const;
export const LEG_KEYS = LEG_MARKS.map((x) => x.key) as readonly string[];
// Vòng chung kết có đủ 3 chặng; vòng bảng / vòng loại chỉ Chặng 1 và 2
export const hasStage3 = (stage: string) => stage.trim().toLowerCase().includes("chung kết");
// Giây đã trôi khi đội qua chặng (null nếu chưa bấm)
export const legTime = (events: LiveEvent[], color: Color, key: string): number | null => {
  const e = events.find((x) => x.team_color === color && x.event_type === key);
  return e && e.match_timestamp_seconds != null ? e.match_timestamp_seconds : null;
};

// Vòng loại chỉ thi Chặng 1 + 2 Kiến thức; Chung kết không có lỗi "sang nửa sân" của vòng loại
export const isQualifier = (stage: string) => stage.trim().toLowerCase() === "vòng loại";
export const ruleApplies = (ruleKey: string, stage: string) =>
  isQualifier(stage)
    ? !(scoreGroup(ruleKey) === "C3" || ["STAGE2_GOLDEN_BLOCK", "FOUL_TOUCH_GOLDEN"].includes(ruleKey))
    : ruleKey !== "FOUL_QUAL_CROSS";

// Điểm theo từng chặng (phạt tính riêng) cho màn hình chiếu
export const groupTotals = (events: LiveEvent[], color: Color) => {
  const t = { C1: 0, C2: 0, C3: 0, PHAT: 0 };
  for (const e of events) {
    if (e.team_color !== color || e.event_type === "FLIP") continue;
    if (e.point_value < 0) t.PHAT += e.point_value;
    else if (e.point_value > 0) {
      const g = scoreGroup(e.event_type);
      if (g !== "CHUNG") t[g] += e.point_value;
    }
  }
  return t;
};

export const SIDE_LABEL: Record<Color, string> = { RED: "Đỏ", BLUE: "Xanh" };

const SPECIAL: Record<string, string> = {
  ADJUST: "Chỉnh điểm (trọng tài chính)", KNOCKOUT: "Chiến thắng tuyệt đối", COIN_TOSS: "Thắng tung đồng xu", FORFEIT: "Xử thắng (đối thủ bị loại)",
};

// Các lỗi của một đội (mới nhất trước, gộp theo loại): mọi mục trừ điểm thư ký nhập + cảnh cáo; không tính điều chỉnh tay
export const foulList = (events: LiveEvent[], color: Color) => {
  const map = new Map<string, { key: string; name: string; count: number; points: number }>();
  for (const e of events) {
    if (e.team_color !== color || e.event_type === "ADJUST") continue;
    if (e.point_value >= 0 && e.event_type !== "WARNING") continue;
    const cur = map.get(e.event_type);
    if (cur) { cur.count += 1; cur.points += e.point_value; }
    else map.set(e.event_type, { key: e.event_type, name: e.rule_name ?? e.event_type, count: 1, points: e.point_value });
  }
  return Array.from(map.values());
};

export const evLabel = (e: LiveEvent) =>
  e.event_type === "FLIP" ? `Lật ${POINT_NAMES[e.target_point_index ?? 0] ?? `ô ${e.target_point_index}`}` : SPECIAL[e.event_type] ?? e.rule_name ?? e.event_type;

export const countEv = (events: LiveEvent[], color: Color, type: string) =>
  events.filter((e) => e.team_color === color && e.event_type === type).length;

export const fmtClock = (s: number) => {
  const n = Math.ceil(Math.max(0, s));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
};

// Tiếng bíp ngắn (WebAudio) cho 10 giây cuối / hết giờ
export function beep(freq = 880, ms = 150) {
  try {
    const W = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctx = W.AudioContext ?? W.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = freq;
    g.gain.value = 0.15;
    o.connect(g).connect(ctx.destination);
    o.start();
    setTimeout(() => { o.stop(); ctx.close(); }, ms);
  } catch {}
}
