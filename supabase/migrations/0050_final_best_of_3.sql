-- 0050: Trận Chung kết Best of 3 (thể lệ: thắng 2 ván trước là Quán quân, đổi màu sân sau mỗi ván, nghỉ 2 phút giữa các ván).
-- Ván 1 = CK (do admin_sync_bracket điền: Đỏ = thắng BK1, Xanh = thắng BK2). Khi ván 1 xong, hệ thống TỰ tạo ván 2 (CK2)
-- đổi màu sân; khi ván 1–2 xong mà chưa ai thắng 2 ván thì tự tạo ván 3 (CK3, trở lại màu ván 1). Đã có người thắng 2 ván
-- thì ván 3 chưa đấu bị xóa. Giờ dự kiến của ván sau = giờ kết thúc ván trước + 2 phút nghỉ.
CREATE OR REPLACE FUNCTION public._sync_final_series()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    ck matches%ROWTYPE;
    g2 matches%ROWTYPE;
    g3 matches%ROWTYPE;
    ta UUID; tb UUID;
    wa INT; wb INT;
BEGIN
    SELECT * INTO ck FROM matches WHERE match_code = 'CK';
    IF ck.id IS NULL OR ck.status <> 'FINISHED' OR ck.red_team_id IS NULL OR ck.blue_team_id IS NULL THEN RETURN; END IF;
    ta := ck.red_team_id; tb := ck.blue_team_id;   -- ta: thắng BK1, tb: thắng BK2
    SELECT * INTO g2 FROM matches WHERE match_code = 'CK2';
    SELECT * INTO g3 FROM matches WHERE match_code = 'CK3';

    wa := coalesce((ck.winner_team_id = ta), false)::int + coalesce((g2.status = 'FINISHED' AND g2.winner_team_id = ta), false)::int
                                        + coalesce((g3.status = 'FINISHED' AND g3.winner_team_id = ta), false)::int;
    wb := coalesce((ck.winner_team_id = tb), false)::int + coalesce((g2.status = 'FINISHED' AND g2.winner_team_id = tb), false)::int
                                        + coalesce((g3.status = 'FINISHED' AND g3.winner_team_id = tb), false)::int;

    -- Ván 2: đổi màu sân
    IF g2.id IS NULL THEN
        INSERT INTO matches (match_code, stage, red_team_id, blue_team_id, status, start_time, duration_seconds, remaining_seconds)
        VALUES ('CK2', ck.stage, tb, ta, 'SCHEDULED', coalesce(ck.finished_at, now()) + INTERVAL '2 minutes', ck.duration_seconds, ck.duration_seconds)
        RETURNING * INTO g2;
    ELSIF g2.status IN ('SCHEDULED', 'READY') AND (g2.red_team_id IS DISTINCT FROM tb OR g2.blue_team_id IS DISTINCT FROM ta) THEN
        UPDATE matches SET red_team_id = tb, blue_team_id = ta, updated_at = now() WHERE id = g2.id;
    END IF;

    IF wa >= 2 OR wb >= 2 THEN
        -- Đã có Quán quân: ván 3 chưa đấu không còn cần
        DELETE FROM matches m WHERE m.match_code = 'CK3' AND m.status IN ('SCHEDULED', 'READY')
            AND NOT EXISTS (SELECT 1 FROM match_events e WHERE e.match_id = m.id);
        RETURN;
    END IF;

    -- Ván 3: sau 2 ván chưa ai thắng 2 ván, về màu sân của ván 1
    IF g2.status = 'FINISHED' THEN
        IF g3.id IS NULL THEN
            INSERT INTO matches (match_code, stage, red_team_id, blue_team_id, status, start_time, duration_seconds, remaining_seconds)
            VALUES ('CK3', ck.stage, ta, tb, 'SCHEDULED', coalesce(g2.finished_at, now()) + INTERVAL '2 minutes', ck.duration_seconds, ck.duration_seconds);
        ELSIF g3.status IN ('SCHEDULED', 'READY') AND (g3.red_team_id IS DISTINCT FROM ta OR g3.blue_team_id IS DISTINCT FROM tb) THEN
            UPDATE matches SET red_team_id = ta, blue_team_id = tb, updated_at = now() WHERE id = g3.id;
        END IF;
    END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public._trg_final_series()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
    IF pg_trigger_depth() > 1 THEN RETURN NULL; END IF;
    PERFORM public._sync_final_series();
    RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS matches_final_series ON public.matches;
CREATE TRIGGER matches_final_series
AFTER UPDATE ON public.matches
FOR EACH ROW
WHEN (NEW.status = 'FINISHED' AND NEW.match_code IN ('CK', 'CK2', 'CK3'))
EXECUTE FUNCTION public._trg_final_series();

REVOKE ALL ON FUNCTION public._sync_final_series() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._trg_final_series() FROM PUBLIC, anon, authenticated;

-- admin_sync_bracket: giữ nguyên cách lấy Nhất/Nhì từng bảng, chỉ thêm bước dựng ván 2/3 của Chung kết
CREATE OR REPLACE FUNCTION public.admin_sync_bracket()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  a1 uuid; a2 uuid; b1 uuid; b2 uuid; c1 uuid; c2 uuid; d1 uuid; d2 uuid;
  wtk1 uuid; wtk2 uuid; wtk3 uuid; wtk4 uuid;
  wbk1 uuid; lbk1 uuid; wbk2 uuid; lbk2 uuid;
  n integer := 0;
begin
  if not public.is_admin() then raise exception 'Chỉ BTC được đồng bộ nhánh đấu.'; end if;

  with rk as (
    select stage, team_id,
           row_number() over (partition by stage
             order by points desc, (score_for - score_against) desc, score_for desc, golden_cores desc, fouls asc) as rn
    from public.get_standings()
  )
  select
    (select team_id from rk where stage='Bảng A' and rn=1),
    (select team_id from rk where stage='Bảng A' and rn=2),
    (select team_id from rk where stage='Bảng B' and rn=1),
    (select team_id from rk where stage='Bảng B' and rn=2),
    (select team_id from rk where stage='Bảng C' and rn=1),
    (select team_id from rk where stage='Bảng C' and rn=2),
    (select team_id from rk where stage='Bảng D' and rn=1),
    (select team_id from rk where stage='Bảng D' and rn=2)
  into a1, a2, b1, b2, c1, c2, d1, d2;

  select m.winner_team_id into wtk1 from public.matches m where m.match_code='TK1' and m.status='FINISHED';
  select m.winner_team_id into wtk2 from public.matches m where m.match_code='TK2' and m.status='FINISHED';
  select m.winner_team_id into wtk3 from public.matches m where m.match_code='TK3' and m.status='FINISHED';
  select m.winner_team_id into wtk4 from public.matches m where m.match_code='TK4' and m.status='FINISHED';
  select m.winner_team_id,
         case when m.winner_team_id=m.red_team_id then m.blue_team_id when m.winner_team_id=m.blue_team_id then m.red_team_id end
    into wbk1, lbk1 from public.matches m where m.match_code='BK1' and m.status='FINISHED';
  select m.winner_team_id,
         case when m.winner_team_id=m.red_team_id then m.blue_team_id when m.winner_team_id=m.blue_team_id then m.red_team_id end
    into wbk2, lbk2 from public.matches m where m.match_code='BK2' and m.status='FINISHED';

  n := n + public._set_bracket_match('TK1', a1, c2);
  n := n + public._set_bracket_match('TK2', c1, a2);
  n := n + public._set_bracket_match('TK3', b1, d2);
  n := n + public._set_bracket_match('TK4', d1, b2);
  n := n + public._set_bracket_match('BK1', wtk1, wtk3);
  n := n + public._set_bracket_match('BK2', wtk2, wtk4);
  n := n + public._set_bracket_match('CK', wbk1, wbk2);
  n := n + public._set_bracket_match('H3', lbk1, lbk2);

  perform public._sync_final_series();

  return n;
end;
$function$;

REVOKE ALL ON FUNCTION public.admin_sync_bracket() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_sync_bracket() TO authenticated;
