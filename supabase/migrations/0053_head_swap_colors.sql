-- 0053: Trọng tài chính đổi bên Đỏ/Xanh ngay trên bàn điều khiển (sau khi bốc thăm màu sân)
-- Chỉ đổi được khi trận chưa bắt đầu (Sắp đấu / Chuẩn bị). Ván 2, 3 của Chung kết tự đổi màu theo ván 1 nên không đổi tay.
CREATE OR REPLACE FUNCTION public.head_swap_colors(p_match uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_code text;
BEGIN
    IF NOT public.is_head_referee() THEN RAISE EXCEPTION 'Chỉ trọng tài chính được đổi màu sân.'; END IF;
    SELECT match_code INTO v_code FROM matches WHERE id = p_match;
    IF v_code IN ('CK2', 'CK3') THEN
        RAISE EXCEPTION 'Ván 2, 3 của Chung kết tự đổi màu theo ván 1, hãy đổi màu ở ván 1.';
    END IF;
    UPDATE matches SET red_team_id = blue_team_id, blue_team_id = red_team_id, updated_at = now()
    WHERE id = p_match AND status IN ('SCHEDULED', 'READY') AND red_team_id IS NOT NULL AND blue_team_id IS NOT NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Chỉ đổi màu được khi trận chưa bắt đầu và đã có đủ hai đội.'; END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.head_swap_colors(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.head_swap_colors(uuid) TO authenticated;
