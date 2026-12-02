-- Vai trò mẫu đã tạo sẵn ở các công ty: thêm quyền xem mục Giám sát (màn chỉ huy, cảnh báo) cho Giám đốc, Kế toán, Quản đốc. Không đụng vai trò chủ tự sửa (mau=0).
UPDATE sx_vai_tro SET quyen = json_set(quyen, '$.m."giam-sat"', 'x') WHERE mau=1 AND ma IN ('ke-toan', 'quan-doc') AND json_extract(quyen, '$.m."giam-sat"') IS NULL;
UPDATE sx_vai_tro SET quyen = json_set(quyen, '$.m."giam-sat"', 'x', '$.m."nhat-ky"', COALESCE(json_extract(quyen, '$.m."nhat-ky"'), 'x')) WHERE mau=1 AND ma='giam-doc' AND json_extract(quyen, '$.m."giam-sat"') IS NULL;
