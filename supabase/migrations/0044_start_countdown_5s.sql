-- 0044: Đếm ngược 5 giây trước mỗi trận
-- "Bắt đầu trận" đặt mốc xuất phát clock_started_at lùi về sau 5 giây; đồng hồ trận (_live_remaining) chỉ bắt đầu
-- trừ thời gian từ mốc đó. Trong 5 giây này trận ở trạng thái RUNNING nhưng còn đủ thời gian; màn chiếu / bàn thư ký
-- đọc clock_started_at - server_now để hiện số đếm ngược. Tạm dừng trong lúc đếm thì hủy đếm (remaining = đủ giờ).
-- _live_remaining chặn khoảng thời gian âm để không cộng thêm giờ khi mốc nằm ở tương lai.
CREATE OR REPLACE FUNCTION public._live_remaining(m matches)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
    SELECT CASE WHEN m.status = 'RUNNING' AND m.clock_started_at IS NOT NULL
                THEN greatest(0, m.remaining_seconds - floor(greatest(0, extract(epoch FROM now() - m.clock_started_at)))::INT)
                ELSE m.remaining_seconds END;
$function$;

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
    IF EXISTS (SELECT 1 FROM teams WHERE id IN (v.red_team_id, v.blue_team_id) AND NOT coalesce(inspection_passed, false)) THEN
        RAISE EXCEPTION 'Cả hai đội phải đạt kiểm tra kỹ thuật trước khi thi đấu.';
    END IF;
    DELETE FROM arena_control_points WHERE match_id = p_match;
    DELETE FROM match_events WHERE match_id = p_match;
    UPDATE matches SET status = 'RUNNING', clock_started_at = now() + interval '5 seconds', started_at = now(),
           remaining_seconds = duration_seconds, red_score = 0, blue_score = 0, winner_team_id = NULL,
           head_referee_id = auth.uid(), updated_at = now()
    WHERE id = p_match;
END;
$function$;
