-- 0049: Vòng chung kết xếp hạng xét đội thắng đúng thể lệ mục IX khi hai đội bằng điểm:
--   1) Chiến thắng tuyệt đối (head_declare_winner KNOCKOUT, xử lý ở nơi khác)
--   2) Tổng điểm cao hơn
--   3) Thời gian hoàn thành Chặng 1 nhanh hơn (đội chưa về đích tính như chậm hơn)
--   4) Tiến độ Chặng 3 cao hơn: Đèn Vinh Quang > Đồ án > Đường Thử thách > Cầu Bản lĩnh (hệ thống chỉ ghi 4 mốc này)
--   5) Có Cơ hội vàng về Trạm thành tựu
--   6) Số lần Retry ít hơn
--   7) Còn bằng hết: BTC bốc thăm (head_declare_winner COIN_TOSS)
-- Vòng bảng và các vòng khác GIỮ NGUYÊN cách xét cũ (không thêm bước 4, vẫn xét ô chiếm cũ nếu có).
CREATE OR REPLACE FUNCTION public._tiebreak_winner(p_match uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v matches%ROWTYPE;
    r1 INT; b1 INT;
    v_ko BOOLEAN;
BEGIN
    SELECT * INTO v FROM matches WHERE id = p_match;
    v_ko := lower(coalesce(v.stage, '')) LIKE '%chung kết%';
    IF v.red_score <> v.blue_score THEN
        RETURN CASE WHEN v.red_score > v.blue_score THEN v.red_team_id ELSE v.blue_team_id END;
    END IF;
    SELECT min(match_timestamp_seconds) INTO r1 FROM match_events WHERE match_id = p_match AND team_color = 'RED' AND event_type = 'STAGE1_FINISH';
    SELECT min(match_timestamp_seconds) INTO b1 FROM match_events WHERE match_id = p_match AND team_color = 'BLUE' AND event_type = 'STAGE1_FINISH';
    IF coalesce(r1, 99999) <> coalesce(b1, 99999) THEN
        RETURN CASE WHEN coalesce(r1, 99999) < coalesce(b1, 99999) THEN v.red_team_id ELSE v.blue_team_id END;
    END IF;
    IF v_ko THEN
        -- Tiến độ Chặng 3: mốc cao nhất đội đạt được
        SELECT coalesce(max(CASE e.event_type WHEN 'STAGE3_LAMP' THEN 4 WHEN 'STAGE3_LAMP_SECOND' THEN 4 WHEN 'STAGE3_PROJECT' THEN 3
                                              WHEN 'STAGE3_TERRAIN' THEN 2 WHEN 'STAGE3_BRIDGE' THEN 1 END) FILTER (WHERE e.team_color = 'RED'), 0),
               coalesce(max(CASE e.event_type WHEN 'STAGE3_LAMP' THEN 4 WHEN 'STAGE3_LAMP_SECOND' THEN 4 WHEN 'STAGE3_PROJECT' THEN 3
                                              WHEN 'STAGE3_TERRAIN' THEN 2 WHEN 'STAGE3_BRIDGE' THEN 1 END) FILTER (WHERE e.team_color = 'BLUE'), 0)
          INTO r1, b1
        FROM match_events e WHERE e.match_id = p_match;
        IF r1 <> b1 THEN RETURN CASE WHEN r1 > b1 THEN v.red_team_id ELSE v.blue_team_id END; END IF;
    ELSE
        SELECT count(*) FILTER (WHERE current_owner = 'RED'), count(*) FILTER (WHERE current_owner = 'BLUE') INTO r1, b1
        FROM arena_control_points WHERE match_id = p_match;
        IF r1 <> b1 THEN RETURN CASE WHEN r1 > b1 THEN v.red_team_id ELSE v.blue_team_id END; END IF;
    END IF;
    SELECT count(*) FILTER (WHERE team_color = 'RED'), count(*) FILTER (WHERE team_color = 'BLUE') INTO r1, b1
    FROM match_events WHERE match_id = p_match AND event_type = 'STAGE2_GOLDEN_BLOCK';
    IF r1 <> b1 THEN RETURN CASE WHEN r1 > b1 THEN v.red_team_id ELSE v.blue_team_id END; END IF;
    SELECT count(*) FILTER (WHERE team_color = 'RED'), count(*) FILTER (WHERE team_color = 'BLUE') INTO r1, b1
    FROM match_events WHERE match_id = p_match AND event_type = 'RETRY';
    IF r1 <> b1 THEN RETURN CASE WHEN r1 < b1 THEN v.red_team_id ELSE v.blue_team_id END; END IF;
    RETURN NULL;
END;
$function$;
