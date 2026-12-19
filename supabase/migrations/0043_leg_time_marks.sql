-- 0043: Mốc thời gian qua từng Chặng để so khi chấm điểm (chỉ số phụ khi hòa)
-- Thư ký bấm "Qua hết Chặng N" → ghi 1 sự kiện điểm 0, hệ thống tự lưu match_timestamp_seconds
-- (giây đã trôi của trận). Dùng lại ref_add_event / ref_remove_event sẵn có, nên có luôn
-- bộ đếm, hoàn tác và hiển thị trên bàn thư ký + bàn trọng tài. Mỗi chặng tối đa 1 lần/đội.
-- Vòng bảng chỉ cần Chặng 1, 2; Vòng chung kết có cả Chặng 3 (gate ở phía giao diện).
INSERT INTO scoring_rules (rule_key, rule_name, score_value, max_per_match, is_active) VALUES
  ('LEG1_DONE', 'Qua hết Chặng 1 (mốc giờ)', 0, 1, true),
  ('LEG2_DONE', 'Qua hết Chặng 2 (mốc giờ)', 0, 1, true),
  ('LEG3_DONE', 'Qua hết Chặng 3 (mốc giờ)', 0, 1, true)
ON CONFLICT (rule_key) DO UPDATE
  SET rule_name = EXCLUDED.rule_name,
      score_value = EXCLUDED.score_value,
      max_per_match = EXCLUDED.max_per_match,
      is_active = EXCLUDED.is_active;
