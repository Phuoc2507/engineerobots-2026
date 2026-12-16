-- Thử sa bàn: mỗi đội chỉ được đặt 1 lịch (trước đây tối đa 2 slot/tuần).
-- Chỉ thay quy tắc giới hạn trong book_practice_slot; các phần khác giữ nguyên.

CREATE OR REPLACE FUNCTION public.book_practice_slot(p_slot_id UUID)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_email TEXT := lower(auth.jwt() ->> 'email');
    v_team  teams%ROWTYPE;
    v_slot  practice_slots%ROWTYPE;
    v_local TIMESTAMP;
    v_id    UUID;
BEGIN
    SELECT t.* INTO v_team FROM teams t WHERE t.id IN (SELECT public.my_team_ids()) LIMIT 1;
    IF v_team.id IS NULL THEN
        RAISE EXCEPTION 'Bạn chưa thuộc đội nào.';
    END IF;
    IF v_team.status <> 'APPROVED' THEN
        RAISE EXCEPTION 'Chỉ đội đã được BTC duyệt mới đặt được lịch thử sa bàn.';
    END IF;

    -- Khóa slot để hai đội không giành cùng một chỗ
    SELECT * INTO v_slot FROM practice_slots WHERE id = p_slot_id FOR UPDATE;
    IF v_slot.id IS NULL THEN
        RAISE EXCEPTION 'Slot không tồn tại.';
    END IF;
    IF v_slot.starts_at <= now() THEN
        RAISE EXCEPTION 'Slot này đã bắt đầu, vui lòng chọn slot khác.';
    END IF;
    IF EXISTS (SELECT 1 FROM practice_arena_bookings WHERE slot_id = p_slot_id AND team_id = v_team.id AND status <> 'CANCELLED') THEN
        RAISE EXCEPTION 'Đội đã đặt slot này rồi.';
    END IF;
    IF (SELECT count(*) FROM practice_arena_bookings WHERE slot_id = p_slot_id AND status <> 'CANCELLED') >= v_slot.capacity THEN
        RAISE EXCEPTION 'Slot đã kín, vui lòng chọn slot khác.';
    END IF;

    -- Mỗi đội chỉ được đặt 1 lịch thử sa bàn (hủy lịch cũ nếu muốn đổi giờ)
    IF EXISTS (SELECT 1 FROM practice_arena_bookings WHERE team_id = v_team.id AND status <> 'CANCELLED') THEN
        RAISE EXCEPTION 'Mỗi đội chỉ được đặt 1 lịch thử sa bàn. Hãy hủy lịch cũ nếu muốn đổi giờ.';
    END IF;

    v_local := v_slot.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh';
    INSERT INTO practice_arena_bookings (team_id, slot_id, slot_date, start_time, end_time, booked_by)
    VALUES (v_team.id, v_slot.id, v_local::DATE, v_local::TIME, (v_slot.ends_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::TIME, v_email)
    RETURNING id INTO v_id;
    RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.book_practice_slot(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.book_practice_slot(UUID) TO authenticated;
