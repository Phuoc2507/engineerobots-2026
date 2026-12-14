-- Nhánh đấu loại trực tiếp (Vòng chung kết xếp hạng).
-- admin_sync_bracket(): BTC bấm để tự điền đội vào khung — Tứ kết lấy Nhất/Nhì mỗi bảng
-- từ bảng xếp hạng vòng bảng; Bán kết / Chung kết / Tranh hạng 3 lấy từ đội thắng–thua vòng trước.
-- Chỉ cập nhật các trận khung chưa bắt đầu (SCHEDULED/READY), không ghi đè khi thiếu đội.

create or replace function public._set_bracket_match(p_code text, p_red uuid, p_blue uuid)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v int;
begin
  if p_red is null or p_blue is null or p_red = p_blue then return 0; end if;
  update public.matches
     set red_team_id = p_red, blue_team_id = p_blue, updated_at = now()
   where match_code = p_code
     and status in ('SCHEDULED','READY')
     and (red_team_id is distinct from p_red or blue_team_id is distinct from p_blue);
  get diagnostics v = row_count;
  return v;
end;
$function$;

create or replace function public.admin_sync_bracket()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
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

  return n;
end;
$function$;

revoke all on function public.admin_sync_bracket() from public, anon, authenticated;
revoke all on function public._set_bracket_match(text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_sync_bracket() to authenticated;
