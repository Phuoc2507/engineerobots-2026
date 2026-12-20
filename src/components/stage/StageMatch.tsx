"use client";

/* eslint-disable @next/next/no-img-element -- logo đội do đội thi tải lên kho ảnh */
import { Radio, Swords } from "lucide-react";
import { fmtClock, startFlash, useMatchLive, type LiveTeam } from "@/lib/match";
import { TopBar } from "@/components/stage/TopBar";
import CountdownOverlay from "@/components/stage/CountdownOverlay";

type Brand = { logo: string; siteName: string };

const STATUS: Record<string, { label: string; tone: string }> = {
  SCHEDULED: { label: "Sắp diễn ra", tone: "bg-navy-600 text-white" },
  READY: { label: "Sẵn sàng", tone: "bg-mech-gold text-navy" },
  RUNNING: { label: "Đang thi đấu", tone: "bg-mech-red text-white" },
  PAUSED: { label: "Tạm dừng", tone: "bg-mech-gold text-navy" },
  FINISHED: { label: "Đã kết thúc", tone: "bg-slate-500 text-white" },
};

function Team({ team, fallback, tone, score, showScore, win }: { team: LiveTeam | undefined; fallback: string; tone: string; score: number; showScore: boolean; win: boolean }) {
  const name = team?.team_name ?? fallback;
  return (
    <div className={`flex min-w-0 flex-col items-center rounded-3xl ${tone} px-6 py-8 text-center text-white shadow-2xl ${win ? "ring-8 ring-mech-gold" : ""}`}>
      <div className="grid h-[clamp(7rem,20vh,12rem)] w-[clamp(7rem,20vh,12rem)] place-items-center overflow-hidden rounded-full bg-white shadow-lg">
        {team?.logo_url
          ? <img src={team.logo_url} alt={`Logo ${name}`} className="h-full w-full object-contain p-2" />
          : <span className="font-display text-7xl uppercase text-navy">{name.trim().charAt(0) || "?"}</span>}
      </div>
      <p className="mt-5 line-clamp-2 w-full font-display text-[clamp(2.5rem,7vh,4.5rem)] uppercase leading-tight">{name}</p>
      {team?.robot_name && <p className="mt-1 w-full truncate text-2xl font-semibold text-white/80">Robot: {team.robot_name}</p>}
      {showScore && <p className="mt-3 font-display text-[clamp(5rem,16vh,10rem)] leading-none tabular-nums">{score}</p>}
    </div>
  );
}

// Màn chiếu "Trận đấu": giới thiệu hai đội của trận đang đấu hoặc sắp diễn ra; vào trận thì hiện đồng hồ + tỉ số,
// trước giờ xuất phát có lớp đếm ngược 5 giây. matchId do màn hình cha chọn theo lịch (đồng bộ trận hiện tại).
export default function StageMatch({ matchId, brand, emptyTitle, emptyText }: { matchId: string | null; brand: Brand; emptyTitle?: string; emptyText?: string }) {
  const { data, missing, remaining, countdown } = useMatchLive(matchId);
  const shell = "flex h-screen flex-col overflow-hidden bg-gradient-to-br from-white via-ice to-fmes/20 text-navy";

  if (!matchId || missing) {
    return (
      <div className={shell}>
        <TopBar brand={brand} title="Trận đấu" icon={Swords} />
        <main className="flex flex-1 flex-col items-center justify-center px-10 pb-16 text-center">
          <Radio className="h-16 w-16 text-mech-red" />
          <p className="mt-6 font-display text-7xl uppercase leading-tight">{emptyTitle || "Chưa có trận đấu"}</p>
          {emptyText && <p className="mt-3 text-3xl text-slate-600">{emptyText}</p>}
        </main>
      </div>
    );
  }
  if (!data) return <div className={shell}><TopBar brand={brand} title="Trận đấu" icon={Swords} /></div>;

  const m = data.match;
  const started = m.status === "RUNNING" || m.status === "PAUSED" || m.status === "FINISHED";
  const urgent = m.status === "RUNNING" && countdown <= 0 && remaining <= 30;
  const st = STATUS[m.status] ?? { label: m.status, tone: "bg-slate-500 text-white" };

  return (
    <div className={shell}>
      <CountdownOverlay countdown={countdown} go={startFlash(m, remaining, countdown)} code={m.match_code} red={data.red?.team_name} blue={data.blue?.team_name} />
      <TopBar brand={brand} title={m.match_code ? `Trận ${m.match_code}` : "Trận đấu"} icon={Swords} />
      <p className="flex items-center justify-center gap-4 pb-2 text-2xl font-bold uppercase tracking-widest text-slate-600">
        <span>{m.stage}</span>
        <span className={`inline-flex items-center gap-2 rounded-full px-5 py-1 text-xl ${st.tone}`}>
          {m.status === "RUNNING" && <Radio className="h-5 w-5" />} {st.label}
        </span>
      </p>

      <main className="grid min-h-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-8 px-10 pb-6">
        <Team team={data.red} fallback="Đội Đỏ" tone="bg-team-red" score={m.red_score} showScore={started} win={m.status === "FINISHED" && m.winner === "RED"} />
        {started ? (
          <div className={`rounded-2xl px-10 py-5 text-center ${urgent ? "animate-pulse bg-mech-red text-white" : "bg-white text-navy shadow-sm ring-1 ring-slate-200"}`}>
            <p className="font-display text-[clamp(6rem,19vh,11rem)] leading-none tabular-nums">{fmtClock(remaining)}</p>
          </div>
        ) : (
          <p className="font-display text-[clamp(6rem,20vh,12rem)] leading-none text-navy-600">VS</p>
        )}
        <Team team={data.blue} fallback="Đội Xanh" tone="bg-team-blue" score={m.blue_score} showScore={started} win={m.status === "FINISHED" && m.winner === "BLUE"} />
      </main>

      {m.status === "FINISHED" && (
        <p className="mx-10 mb-6 rounded-xl bg-white py-4 text-center font-display text-3xl uppercase shadow-sm ring-1 ring-slate-200">
          {m.winner ? `Chiến thắng: ${m.winner === "RED" ? data.red?.team_name : data.blue?.team_name}` : "Hòa"}
        </p>
      )}
    </div>
  );
}
