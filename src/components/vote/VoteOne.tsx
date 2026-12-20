"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, ThumbsUp } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { VOTE_CATEGORIES } from "@/lib/site";
import { readPicks, savePick, voterId, votingNotice } from "@/lib/voter";
import type { PublicTeam } from "./VoteBoard";

const CAT = VOTE_CATEGORIES[0];

// Trang bình chọn một robot: khán giả quét mã QR dán trên robot → bấm một nút là xong, không cần đăng nhập
export default function VoteOne({ team, teams, open, closeAt = null }: { team: PublicTeam; teams: PublicTeam[]; open: boolean; closeAt?: string | null }) {
  const notice = votingNotice(open, closeAt);
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { setPick(readPicks()[CAT.key] ?? null); }, []);

  const mine = pick === team.id;
  const other = pick && pick !== team.id ? teams.find((t) => t.id === pick) : null;

  const vote = async () => {
    setBusy(true); setError("");
    const { error: e } = await createClient().rpc("cast_vote", { p_fingerprint: voterId(), p_team: team.id, p_category: CAT.key });
    setBusy(false);
    if (e) { setError(e.message); return; }
    savePick(CAT.key, team.id);
    setPick(team.id);
  };

  return (
    <div className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200 sm:p-8">
      {team.logo_url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={team.logo_url} alt="" className="mx-auto h-28 w-28 rounded-2xl object-cover" />
        : <span className="mx-auto grid h-28 w-28 place-items-center rounded-2xl bg-navy font-display text-5xl text-white">{team.team_name.slice(0, 1)}</span>}
      <h2 className="mt-4 font-display text-3xl uppercase text-navy">{team.team_name}</h2>
      {team.robot_name && <p className="mt-1 text-base font-semibold text-slate-600">Robot: {team.robot_name}</p>}
      {team.major && <p className="mt-0.5 text-sm text-slate-500">{team.major}</p>}

      {notice && <p className={`mt-6 rounded-lg p-4 text-sm font-semibold ${open ? "bg-emerald-50 text-emerald-800" : "bg-mech-gold/15 text-amber-800"}`}>{notice}</p>}
      {error && <p role="alert" className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-mech-red">{error}</p>}

      {mine ? (
        <p className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-emerald-50 py-4 text-lg font-bold text-emerald-700">
          <CheckCircle2 className="h-6 w-6" /> Cảm ơn bạn! Đã ghi nhận phiếu
        </p>
      ) : (
        <button onClick={vote} disabled={!open || busy}
          className="mt-6 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-mech-red text-lg font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ThumbsUp className="h-5 w-5" />}
          {other ? "Chuyển phiếu sang đội này" : `Bình chọn: ${CAT.label}`}
        </button>
      )}
      {other && <p className="mt-3 text-sm text-slate-500">Hiện bạn đang chọn <b className="text-navy">{other.team_name}</b>. Mỗi thiết bị một phiếu, chọn đội này sẽ chuyển phiếu.</p>}

      <Link href="/vote" className="mt-6 inline-block text-sm font-semibold text-navy underline underline-offset-4 hover:text-mech-red">Xem tất cả các đội</Link>
    </div>
  );
}
