-- Thuế GTGT của phiếu xuất / trả gia công (%): vào công nợ khách (Excel GIA_CONG cột N: tổng phải thu = doanh thu + thuế). Trống = 0.
ALTER TABLE sx_kho_tp_phieu ADD COLUMN thue_pct REAL;
