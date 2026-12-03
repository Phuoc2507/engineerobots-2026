-- Đội trưởng được sửa hồ sơ và thêm thành viên (tối đa 5 người) khi đội đang Chờ duyệt
-- (hoặc BTC yêu cầu bổ sung), kể cả sau hạn đăng ký. Đội đã duyệt vẫn khóa.
-- Giống update_team hiện tại, chỉ bỏ điều kiện registration_open().
CREATE OR REPLACE FUNCTION public.update_team(p_team jsonb, p_members jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_uid    UUID := auth.uid();
    v_email  TEXT := lower(auth.jwt() ->> 'email');
    v_team   teams%ROWTYPE;
    v_old    JSONB;
BEGIN
    SELECT * INTO v_team FROM teams WHERE leader_user_id = v_uid FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Chỉ đội trưởng mới được sửa hồ sơ đội.';
    END IF;
    IF v_team.status NOT IN ('PENDING', 'REJECTED') THEN
        RAISE EXCEPTION 'Đội đã được BTC duyệt, không thể tự sửa. Vui lòng liên hệ BTC.';
    END IF;

    PERFORM public._validate_team(p_team, p_members, v_email, v_team.id);

    BEGIN
        UPDATE teams SET
            team_name    = trim(p_team ->> 'team_name'),
            robot_name   = nullif(trim(p_team ->> 'robot_name'), ''),
            slogan       = nullif(trim(p_team ->> 'slogan'), ''),
            leader_phone = p_team ->> 'leader_phone',
            major        = coalesce(trim(p_team ->> 'major'), major),
            status       = 'PENDING',
            updated_at   = now()
        WHERE id = v_team.id;
    EXCEPTION WHEN unique_violation THEN
        RAISE EXCEPTION 'Tên đội "%" đã có người dùng, vui lòng chọn tên khác.', trim(p_team ->> 'team_name');
    END;

    UPDATE team_members SET
        student_id = trim(p_team ->> 'leader_student_id'),
        full_name  = trim(p_team ->> 'leader_full_name'),
        phone      = p_team ->> 'leader_phone'
    WHERE team_id = v_team.id AND role = 'LEADER';

    SELECT coalesce(jsonb_object_agg(lower(email), jsonb_build_object('uid', user_id, 'at', joined_at)), '{}')
    INTO v_old
    FROM team_members WHERE team_id = v_team.id AND role <> 'LEADER';

    DELETE FROM team_members WHERE team_id = v_team.id AND role <> 'LEADER';

    INSERT INTO team_members (team_id, student_id, full_name, email, phone, role, user_id, joined_at)
    SELECT v_team.id, trim(x ->> 'student_id'), trim(x ->> 'full_name'), lower(trim(x ->> 'email')),
           nullif(trim(x ->> 'phone'), ''), coalesce(x ->> 'role', 'MEMBER'),
           (v_old -> lower(trim(x ->> 'email')) ->> 'uid')::uuid,
           (v_old -> lower(trim(x ->> 'email')) ->> 'at')::timestamptz
    FROM jsonb_array_elements(p_members) x;

    RETURN v_team.id;
END;
$function$;
