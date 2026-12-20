-- 0052: Chế độ giả lập Vòng chung kết xếp hạng (BTC chạy thử toàn bộ luồng rồi xóa sạch trước giờ thi thật).
--  • admin_sim_start():  chỉ chạy được khi vòng chung kết còn nguyên (8 trận khung trống, chưa có sự kiện/biên bản/khiếu nại,
--                        chưa có CK2/CK3). Bật app_settings.simulation_mode = true và điền tứ kết từ bảng xếp hạng.
--  • admin_sim_finish_match(code, red_wins): kết thúc nhanh một trận khung (để chạy thử nhanh luồng nhánh đấu).
--  • admin_sim_reset():  xóa sạch dữ liệu của MỌI trận Vòng chung kết xếp hạng, đưa về trống như ban đầu, tắt giả lập.
-- Chỉ động tới các trận có stage = 'Vòng chung kết xếp hạng' và mã TK1–TK4, BK1–BK2, CK, CK2, CK3, H3; vòng bảng không bị đụng.

CREATE OR REPLACE FUNCTION public._sim_on()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT coalesce((SELECT (value #>> '{}')::BOOLEAN FROM app_settings WHERE key = 'simulation_mode'), false); $$;

CREATE OR REPLACE FUNCTION public.admin_sim_start()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_used INT;
BEGIN
    IF NOT public.is_admin() THEN RAISE EXCEPTION 'Chỉ BTC được bật giả lập.'; END IF;
    IF public._sim_on() THEN RAISE EXCEPTION 'Đang ở chế độ giả lập rồi. Kết thúc giả lập trước nếu muốn làm lại từ đầu.'; END IF;
    SELECT count(*) INTO v_used FROM matches m
    WHERE m.stage = 'Vòng chung kết xếp hạng'
      AND (m.status NOT IN ('SCHEDULED') OR m.red_team_id IS NOT NULL OR m.blue_team_id IS NOT NULL OR m.winner_team_id IS NOT NULL
           OR m.match_code IN ('CK2', 'CK3')
           OR EXISTS (SELECT 1 FROM match_events e WHERE e.match_id = m.id)
           OR EXISTS (SELECT 1 FROM match_minutes x WHERE x.match_id = m.id)
           OR EXISTS (SELECT 1 FROM match_appeals a WHERE a.match_id = m.id));
    IF v_used > 0 THEN
        RAISE EXCEPTION 'Vòng chung kết đã có đội hoặc dữ liệu trận (%) nên không bật giả lập được, để tránh xóa nhầm dữ liệu thật.', v_used;
    END IF;
    INSERT INTO app_settings (key, value, updated_at) VALUES ('simulation_mode', 'true', now())
    ON CONFLICT (key) DO UPDATE SET value = 'true', updated_at = now();
    RETURN public.admin_sync_bracket();
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_sim_finish_match(p_code text, p_red_wins boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    m matches%ROWTYPE;
BEGIN
    IF NOT public.is_admin() THEN RAISE EXCEPTION 'Chỉ BTC được dùng giả lập.'; END IF;
    IF NOT public._sim_on() THEN RAISE EXCEPTION 'Chưa bật chế độ giả lập.'; END IF;
    SELECT * INTO m FROM matches WHERE match_code = p_code AND stage = 'Vòng chung kết xếp hạng';
    IF m.id IS NULL THEN RAISE EXCEPTION 'Không tìm thấy trận %.', p_code; END IF;
    IF m.red_team_id IS NULL OR m.blue_team_id IS NULL THEN RAISE EXCEPTION 'Trận % chưa có đủ hai đội.', p_code; END IF;
    IF m.status = 'FINISHED' THEN RAISE EXCEPTION 'Trận % đã kết thúc.', p_code; END IF;
    UPDATE matches SET status = 'FINISHED',
           red_score = CASE WHEN p_red_wins THEN 60 ELSE 35 END,
           blue_score = CASE WHEN p_red_wins THEN 35 ELSE 60 END,
           winner_team_id = CASE WHEN p_red_wins THEN red_team_id ELSE blue_team_id END,
           started_at = coalesce(started_at, now()), finished_at = now(), clock_started_at = NULL,
           remaining_seconds = 0, updated_at = now()
    WHERE id = m.id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_sim_reset()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_ids UUID[];
    v_n INT;
BEGIN
    IF NOT public.is_admin() THEN RAISE EXCEPTION 'Chỉ BTC được xóa giả lập.'; END IF;
    IF NOT public._sim_on() THEN RAISE EXCEPTION 'Chưa bật chế độ giả lập nên không xóa gì cả (để bảo vệ dữ liệu thật).'; END IF;

    -- Ván 2, 3 của Chung kết do hệ thống tự tạo: xóa hẳn (kéo theo sự kiện, biên bản, khiếu nại)
    DELETE FROM matches WHERE stage = 'Vòng chung kết xếp hạng' AND match_code IN ('CK2', 'CK3');

    SELECT array_agg(id) INTO v_ids FROM matches
    WHERE stage = 'Vòng chung kết xếp hạng' AND match_code IN ('TK1', 'TK2', 'TK3', 'TK4', 'BK1', 'BK2', 'CK', 'H3');
    v_n := coalesce(array_length(v_ids, 1), 0);

    DELETE FROM match_events WHERE match_id = ANY (v_ids);
    DELETE FROM arena_control_points WHERE match_id = ANY (v_ids);
    DELETE FROM match_minutes WHERE match_id = ANY (v_ids);
    DELETE FROM match_appeals WHERE match_id = ANY (v_ids);
    UPDATE matches SET red_team_id = NULL, blue_team_id = NULL, status = 'SCHEDULED', remaining_seconds = duration_seconds,
           clock_started_at = NULL, timeout_until = NULL, timeout_team = NULL, red_timeout_used = false, blue_timeout_used = false,
           started_at = NULL, finished_at = NULL, red_score = 0, blue_score = 0, winner_team_id = NULL, updated_at = now()
    WHERE id = ANY (v_ids);

    INSERT INTO app_settings (key, value, updated_at) VALUES ('simulation_mode', 'false', now())
    ON CONFLICT (key) DO UPDATE SET value = 'false', updated_at = now();
    RETURN v_n;
END;
$function$;

REVOKE ALL ON FUNCTION public._sim_on() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_sim_start() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_sim_finish_match(text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_sim_reset() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_sim_start() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_sim_finish_match(text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_sim_reset() TO authenticated;
