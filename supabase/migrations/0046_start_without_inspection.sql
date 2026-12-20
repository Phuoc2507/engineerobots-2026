-- 0046: Cho phép bắt đầu trận khi có đội chưa qua kiểm tra kỹ thuật
-- Trước đây head_start từ chối nếu một trong hai đội chưa inspection_passed. Nay trọng tài chính vẫn bắt đầu được
-- (giao diện nhắc và hỏi xác nhận); việc xử thua / cho thi đấu do trọng tài quyết định tại sân.
CREATE OR REPLACE FUNCTION public.head_start(p_match uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v matches%ROWTYPE;
BEGIN
    IF NOT public.is_head_referee() THEN RAISE EXCEPTION 'Chỉ trọng tài chính được bắt đầu trận.'; END IF;
    v := public._lock_match(p_match);
    IF v.status NOT IN ('SCHEDULED', 'READY') THEN RAISE EXCEPTION 'Trận đã bắt đầu rồi.'; END IF;
    IF v.red_team_id IS NULL OR v.blue_team_id IS NULL THEN RAISE EXCEPTION 'Trận chưa đủ hai đội.'; END IF;
    DELETE FROM arena_control_points WHERE match_id = p_match;
    DELETE FROM match_events WHERE match_id = p_match;
    UPDATE matches SET status = 'RUNNING', clock_started_at = now() + interval '5 seconds', started_at = now(),
           remaining_seconds = duration_seconds, red_score = 0, blue_score = 0, winner_team_id = NULL,
           head_referee_id = auth.uid(), updated_at = now()
    WHERE id = p_match;
END;
$function$;
