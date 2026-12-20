-- Hạn đóng bình chọn: setting 'voting_close_at' (chuỗi thời gian ISO có múi giờ). Quá giờ này thì cổng tự đóng,
-- không cần ai bấm "Đóng bình chọn". Để trống / null = không giới hạn giờ.
CREATE OR REPLACE FUNCTION public.voting_is_open()
RETURNS boolean
LANGUAGE sql STABLE SET search_path = public
AS $$
    SELECT coalesce((SELECT (value #>> '{}')::BOOLEAN FROM app_settings WHERE key = 'voting_open'), false)
       AND coalesce(now() < (SELECT nullif(value #>> '{}', '')::TIMESTAMPTZ FROM app_settings WHERE key = 'voting_close_at'), true);
$$;
GRANT EXECUTE ON FUNCTION public.voting_is_open() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.cast_vote(p_fingerprint text, p_team uuid, p_category text DEFAULT 'FAN_FAVORITE')
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    h JSON := nullif(current_setting('request.headers', true), '')::JSON;
    v_ip TEXT := nullif(trim(coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1))), '');
BEGIN
    IF NOT public.voting_is_open() THEN
        RAISE EXCEPTION 'Cổng bình chọn chưa mở hoặc đã đóng.';
    END IF;
    IF p_fingerprint IS NULL OR length(p_fingerprint) NOT BETWEEN 16 AND 100 THEN RAISE EXCEPTION 'Phiếu không hợp lệ.'; END IF;
    IF p_category IS DISTINCT FROM 'FAN_FAVORITE' THEN RAISE EXCEPTION 'Hạng mục không hợp lệ.'; END IF;
    IF NOT EXISTS (SELECT 1 FROM teams WHERE id = p_team AND status = 'APPROVED') THEN RAISE EXCEPTION 'Đội không hợp lệ.'; END IF;

    v_ip := md5('erobot-vote:' || v_ip);
    IF v_ip IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM fan_votes WHERE voter_fingerprint = p_fingerprint AND vote_category = p_category)
       AND (SELECT count(*) FROM fan_votes WHERE voter_ip = v_ip AND created_at > now() - INTERVAL '10 minutes') >= 120 THEN
        RAISE EXCEPTION 'Mạng của bạn gửi quá nhiều phiếu, thử lại sau ít phút.';
    END IF;

    INSERT INTO fan_votes (voter_fingerprint, voted_team_id, vote_category, voter_ip) VALUES (p_fingerprint, p_team, p_category, v_ip)
    ON CONFLICT (voter_fingerprint, vote_category) DO UPDATE SET voted_team_id = EXCLUDED.voted_team_id, created_at = now();
END;
$$;

-- Hôm nay (20/12/2026): mở bình chọn từ bây giờ đến 15:00 giờ Việt Nam
INSERT INTO app_settings (key, value, updated_at) VALUES ('voting_close_at', to_jsonb('2026-12-20T15:00:00+07:00'::text), now())
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
UPDATE app_settings SET value = 'true', updated_at = now() WHERE key = 'voting_open';
