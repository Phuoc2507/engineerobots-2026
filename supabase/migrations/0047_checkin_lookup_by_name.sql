-- 0047: Check-in & Kiểm tra kỹ thuật: tìm đội bằng tên, không bắt buộc quét QR
-- - staff_list_teams(): danh sách đội gọn (để ô tìm tên lọc ngay trên máy, không cần dấu)
-- - staff_lookup_team(p_team): trả đúng dữ liệu như staff_lookup_team_by_qr nhưng theo mã đội
-- - staff_lookup_team_by_qr: giữ nguyên kết quả, nay chỉ đổi mã QR → mã đội rồi gọi staff_lookup_team
CREATE OR REPLACE FUNCTION public.staff_lookup_team(p_team uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_team teams%ROWTYPE;
    v_today DATE := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE;
BEGIN
    IF NOT public.is_staff() THEN RAISE EXCEPTION 'Chỉ BTC/trọng tài được tra cứu đội.'; END IF;
    SELECT * INTO v_team FROM teams WHERE id = p_team;
    IF v_team.id IS NULL THEN RAISE EXCEPTION 'Không tìm thấy đội.'; END IF;
    RETURN jsonb_build_object(
        'team', jsonb_build_object('id', v_team.id, 'team_name', v_team.team_name, 'robot_name', v_team.robot_name,
                                   'major', v_team.major, 'status', v_team.status,
                                   'inspection_passed', v_team.inspection_passed,
                                   'inspection_data', v_team.inspection_data, 'inspection_at', v_team.inspection_at),
        'members', coalesce((SELECT jsonb_agg(jsonb_build_object('full_name', m.full_name, 'student_id', m.student_id, 'role', m.role,
                                                                 'photo_path', p.path)
                                              ORDER BY m.role, m.full_name)
                             FROM team_members m
                             LEFT JOIN member_photos p ON p.team_id = m.team_id AND p.email = lower(m.email)
                             WHERE m.team_id = v_team.id), '[]'),
        'bookings', coalesce((SELECT jsonb_agg(jsonb_build_object('id', b.id, 'starts_at', s.starts_at, 'ends_at', s.ends_at,
                                                                  'location', s.location, 'status', b.status, 'check_in_at', b.check_in_at)
                                               ORDER BY s.starts_at)
                              FROM practice_arena_bookings b JOIN practice_slots s ON s.id = b.slot_id
                              WHERE b.team_id = v_team.id AND b.status <> 'CANCELLED'
                                AND (s.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE = v_today), '[]'),
        'next_match', (SELECT jsonb_build_object('id', m.id, 'match_code', m.match_code, 'stage', m.stage,
                                                 'start_time', m.start_time,
                                                 'color', CASE WHEN m.red_team_id = v_team.id THEN 'RED' ELSE 'BLUE' END)
                       FROM matches m WHERE v_team.id IN (m.red_team_id, m.blue_team_id) AND m.status <> 'FINISHED'
                       ORDER BY m.start_time NULLS LAST LIMIT 1)
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.staff_lookup_team_by_qr(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_id UUID;
BEGIN
    IF NOT public.is_staff() THEN RAISE EXCEPTION 'Chỉ BTC/trọng tài được quét mã.'; END IF;
    SELECT id INTO v_id FROM teams WHERE qr_code_token = lower(trim(p_token));
    IF v_id IS NULL THEN RAISE EXCEPTION 'Mã QR không thuộc đội nào.'; END IF;
    RETURN public.staff_lookup_team(v_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.staff_list_teams()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF NOT public.is_staff() THEN RAISE EXCEPTION 'Chỉ BTC/trọng tài được xem danh sách đội.'; END IF;
    RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'team_name', t.team_name, 'robot_name', t.robot_name,
                                                         'status', t.status, 'inspection_passed', coalesce(t.inspection_passed, false))
                                      ORDER BY t.team_name)
                     FROM teams t WHERE t.status = 'APPROVED'), '[]'::jsonb);
END;
$function$;

REVOKE ALL ON FUNCTION public.staff_lookup_team(uuid) FROM public, anon;
REVOKE ALL ON FUNCTION public.staff_list_teams() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.staff_lookup_team(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.staff_list_teams() TO authenticated;
