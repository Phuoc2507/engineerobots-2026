-- 0051: Vòng chung kết — sửa 3 chỗ sau khi rà soát luồng
--  1) get_schedule: trận chưa có giờ xếp theo thứ tự nhánh đấu (TK1…TK4, BK1, BK2, CK, CK2, CK3, H3) thay vì theo mã chữ cái
--     (trước đây BK/CK/H3 đứng trước TK nên màn hình chiếu báo "Tiếp theo" sai).
--  2) _set_bracket_match: không ghi đè khi cặp đấu đã đúng hai đội (kể cả BTC đã đổi màu sân thủ công).
--  3) Tự điền đội vòng sau (BK1, BK2, CK, H3) ngay khi một trận tứ kết/bán kết kết thúc — không phải bấm "Đồng bộ nhánh đấu".
--     Tứ kết (lấy Nhất/Nhì từ bảng xếp hạng) vẫn do BTC bấm đồng bộ, vì phải chờ vòng bảng xong.

CREATE OR REPLACE FUNCTION public.get_schedule()
 RETURNS TABLE(id uuid, match_code character varying, stage character varying, status character varying, start_time timestamp with time zone, red_team character varying, red_robot character varying, blue_team character varying, blue_robot character varying, red_score integer, blue_score integer, winner character varying)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    SELECT m.id, m.match_code, m.stage, m.status, m.start_time,
           r.team_name, r.robot_name, b.team_name, b.robot_name,
           m.red_score, m.blue_score,
           CASE WHEN m.winner_team_id = m.red_team_id THEN 'RED'::VARCHAR
                WHEN m.winner_team_id = m.blue_team_id THEN 'BLUE'::VARCHAR END
    FROM matches m
    LEFT JOIN teams r ON r.id = m.red_team_id
    LEFT JOIN teams b ON b.id = m.blue_team_id
    ORDER BY m.start_time NULLS LAST,
             coalesce(array_position(ARRAY['TK1','TK2','TK3','TK4','BK1','BK2','CK','CK2','CK3','H3'], m.match_code::text), 0),
             m.match_code;
$function$;

CREATE OR REPLACE FUNCTION public._set_bracket_match(p_code text, p_red uuid, p_blue uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare v int;
begin
  if p_red is null or p_blue is null or p_red = p_blue then return 0; end if;
  update public.matches
     set red_team_id = p_red, blue_team_id = p_blue, updated_at = now()
   where match_code = p_code
     and status in ('SCHEDULED','READY')
     and not (coalesce(red_team_id = p_red and blue_team_id = p_blue, false)
              or coalesce(red_team_id = p_blue and blue_team_id = p_red, false));
  get diagnostics v = row_count;
  return v;
end;
$function$;

-- Điền vòng sau từ đội thắng/thua vòng trước (không kiểm tra quyền: gọi từ trigger và từ admin_sync_bracket)
CREATE OR REPLACE FUNCTION public._advance_bracket()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  wtk1 uuid; wtk2 uuid; wtk3 uuid; wtk4 uuid;
  wbk1 uuid; lbk1 uuid; wbk2 uuid; lbk2 uuid;
  n integer := 0;
begin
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

  n := n + public._set_bracket_match('BK1', wtk1, wtk3);
  n := n + public._set_bracket_match('BK2', wtk2, wtk4);
  n := n + public._set_bracket_match('CK', wbk1, wbk2);
  n := n + public._set_bracket_match('H3', lbk1, lbk2);
  perform public._sync_final_series();
  return n;
end;
$function$;

CREATE OR REPLACE FUNCTION public._trg_advance_bracket()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
    IF pg_trigger_depth() > 1 THEN RETURN NULL; END IF;
    PERFORM public._advance_bracket();
    RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS matches_advance_bracket ON public.matches;
CREATE TRIGGER matches_advance_bracket
AFTER UPDATE ON public.matches
FOR EACH ROW
WHEN (NEW.status = 'FINISHED' AND NEW.match_code IN ('TK1', 'TK2', 'TK3', 'TK4', 'BK1', 'BK2'))
EXECUTE FUNCTION public._trg_advance_bracket();

CREATE OR REPLACE FUNCTION public.admin_sync_bracket()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  a1 uuid; a2 uuid; b1 uuid; b2 uuid; c1 uuid; c2 uuid; d1 uuid; d2 uuid;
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

  n := n + public._set_bracket_match('TK1', a1, c2);
  n := n + public._set_bracket_match('TK2', c1, a2);
  n := n + public._set_bracket_match('TK3', b1, d2);
  n := n + public._set_bracket_match('TK4', d1, b2);
  n := n + public._advance_bracket();

  return n;
end;
$function$;

REVOKE ALL ON FUNCTION public._advance_bracket() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._trg_advance_bracket() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_sync_bracket() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_sync_bracket() TO authenticated;
