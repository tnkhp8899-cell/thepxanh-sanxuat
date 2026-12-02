#!/usr/bin/env python3
"""Sinh server/migrations/0007_excel_danh_muc.sql từ Excel xưởng (docs/excel-goc/QT_SX-*.xlsx, không đưa lên git).
Chỉ lấy DANH MỤC CẤU HÌNH: mã dây, quy cách + định mức dây, nhóm chi phí đ/kg, mã sản phẩm, máy/tổ.
KHÔNG lấy: giá bán, tồn, ghi chú, khách, NCC, chứng từ.   Chạy: python3 scripts/excel-danh-muc.py"""
import glob, json, re, openpyxl
src = sorted(glob.glob('docs/excel-goc/QT_SX*.xlsx'))[-1]
wb = openpyxl.load_workbook(src, read_only=True, data_only=True)
def rows(ws, start, n):
    for r in wb[ws].iter_rows(min_row=start, max_col=n, values_only=True):
        if r[0] is not None and str(r[0]).strip(): yield r
q = lambda v: 'NULL' if v is None or v == '' else (str(round(v, 6)) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''").strip() + "'")
J = lambda o: q(json.dumps({k: (round(v, 6) if isinstance(v, float) else v) for k, v in o.items() if v not in (None, '')}, ensure_ascii=False))
T = lambda tbl, ma: f"FROM tenants t WHERE NOT EXISTS (SELECT 1 FROM {tbl} x WHERE x.tenant_id=t.id AND x.ma={q(ma)})"
ID = lambda kind, ma: f"t.id||':{kind}:'||{q(ma)}"
ref = lambda tbl, ma: f"(SELECT id FROM {tbl} WHERE tenant_id=t.id AND ma={q(ma)} AND deleted=0)"
out = ['-- SINH TỰ ĐỘNG bởi scripts/excel-danh-muc.py từ Excel xưởng APEC (chú Linh, v7 28/11/2026). Chỉ danh mục cấu hình.',
       '-- Nạp cho mọi tenant, BỎ QUA mã đã có (không ghi đè dữ liệu anh chị đã sửa).',
       'ALTER TABLE sx_san_pham ADD COLUMN loai_ma TEXT;', 'ALTER TABLE sx_san_pham ADD COLUMN hao_hut_pct REAL;',
       'ALTER TABLE sx_dinh_muc_cp ADD COLUMN khac_dkg INTEGER NOT NULL DEFAULT 0;   -- tem + dầu (Excel QUY_CACH_LUOI_GAI)',
       'ALTER TABLE sx_ma_day ADD COLUMN kg_m REAL;',
       "-- Mã loại mạ theo Excel: ĐP điện phân, NN nhúng nóng, BN bọc nhựa, Thép đen.",
       "UPDATE sx_ma_day SET loai_ma = CASE loai_ma WHEN 'MK' THEN 'ĐP' WHEN 'MK-NN' THEN 'NN' WHEN 'PVC' THEN 'BN' ELSE loai_ma END;",
       "UPDATE sx_quy_cach SET loai_ma = CASE loai_ma WHEN 'MK' THEN 'ĐP' WHEN 'MK-NN' THEN 'NN' WHEN 'PVC' THEN 'BN' ELSE loai_ma END;", '']
day = {r[0]: r for r in rows('DM_DAY', 6, 6)}
for ma, r in day.items():
    nhom = 'thep-khung' if r[3] == 'Thép đen' else 'day'
    out.append(f"INSERT INTO sx_ma_day(id,tenant_id,ma,ten,duong_kinh_mm,loai_ma,nhom,kg_m,nganh_id,dvt,updated_at) SELECT {ID('day', ma)},t.id,{q(ma)},{q(r[1])},{q(r[2])},{q(r[3])},'{nhom}',{q(r[4])},'ro-da','kg',0 {T('sx_ma_day', ma)};")
dk = lambda m: day[m][2] if m in day else None
dm = []   # (qc, vai_tro, ma_day, kg_dv, hh%)
for r in rows('QUY_CACH_DM_SAN_PHAM', 6, 24):
    (ma, loai, ten, dai, rong, cao, o, vach, dl, ml, dv, mv, db, kb, dkh, mk, pct, kgtt, _gc, kgl, kgv, kgk, lt, kdm) = r
    tt = dict(so_vach=vach, m_day_luoi=ml, m_day_vien=mv, kg_day_buoc=kb, m_thep_khung=mk, pct_dieu_chinh=pct, kg_ly_thuyet=lt, kg_dinh_muc=kdm, kg_can_thuc_te=kgtt)
    out.append(f"INSERT INTO sx_quy_cach(id,tenant_id,ma,ten,nhom,dai_m,rong_m,cao_m,mat_luoi,d_luoi_mm,d_vien_mm,d_buoc_mm,loai_ma,thuoc_tinh,nganh_id,updated_at) SELECT {ID('qc', ma)},t.id,{q(ma)},{q(ten)},{q(loai)},{q(dai)},{q(rong)},{q(cao)},{q(o)},{q(dk(dl))},{q(dk(dv))},{q(dk(db))},'ĐP',{J(tt)},'ro-da',0 {T('sx_quy_cach', ma)};")
    f = 1 + (pct or 0)
    for vt, m, kg in (('luoi', dl, kgl), ('vien', dv, kgv), ('buoc', db, kb), ('khung', dkh, kgk)):
        if m and kg: dm.append((ma, vt, m, kg * f, 2))
luoi = {}
for r in rows('QUY_CACH_LUOI_GAI', 12, 19):
    (ma, nhom, ten, d1, d2, o1, o2, kho, dai, kc, kgc, kgm, mm2, lt, ltd, dvt, pct, kdm, dmd) = r
    luoi[ma] = r
    tt = dict(o1_mm=o1, o2_mm=o2, kho_m=kho, dai_cuon_m=dai, kc_gai_cm=kc, kg_cuon=kgc, d_gai_mm=d2, kg_m_day=kgm, kg_ly_thuyet=lt, kg_dinh_muc=kdm, dm_theo_dvt=dmd, dvt_dinh_muc=dvt, pct_dieu_chinh=pct)
    out.append(f"INSERT INTO sx_quy_cach(id,tenant_id,ma,ten,nhom,mat_luoi,d_luoi_mm,thuoc_tinh,nganh_id,updated_at) SELECT {ID('qc', ma)},t.id,{q(ma)},{q(ten)},{q(nhom)},{q(f'{o1}x{o2}' if o2 else o1)},{q(d1)},{J(tt)},'ro-da',0 {T('sx_quy_cach', ma)};")
    c = lambda d: str(int(round(d * 10)))
    if nhom == 'Dây thép gai' and lt:
        tru = kgm * mm2 / lt
        for vt, m, k in (('luoi', f'DV_GAI_{c(d1)}_DP', tru), ('khac', f'DV_GAI_{c(d2)}_DP', 1 - tru)):
            if m in day: dm.append((ma, vt, m, k, 1))
    elif d1:   # B40 / lưới hàn bán theo kg: 1 kg TP cần 1 kg dây (+1% hao hụt)
        m = next((x for x in (f'DV_B40_{c(d1)}_DP', f'DV_{c(d1)}_DP') if x in day and nhom == 'Lưới B40' or x == f'DV_{c(d1)}_DP' and x in day), None)
        if m: dm.append((ma, 'luoi', m, 1, 1))
for (qc, vt, m, kg, hh) in dm:
    out.append(f"INSERT INTO sx_dinh_muc(id,tenant_id,quy_cach_id,vai_tro,ma_day_id,kg_dv,hao_hut_pct,nganh_id,updated_at) SELECT t.id||':dm:'||{q(qc + ':' + vt)},t.id,{ref('sx_quy_cach', qc)},'{vt}',{ref('sx_ma_day', m)},{q(kg)},{hh},'ro-da',0 FROM tenants t WHERE {ref('sx_quy_cach', qc)} IS NOT NULL AND {ref('sx_ma_day', m)} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sx_dinh_muc x WHERE x.tenant_id=t.id AND x.quy_cach_id={ref('sx_quy_cach', qc)} AND x.vai_tro='{vt}' AND x.deleted=0);")
# Định mức chi phí SX đ/kg TP: rọ/thảm (THAM_SO C7) + theo nhóm (QUY_CACH_LUOI_GAI A6:E8)
ts = {r[0]: r[1] for r in wb['THAM_SO'].iter_rows(min_row=5, max_row=15, min_col=2, max_col=3, values_only=True) if r[0]}
ro = next(v for k, v in ts.items() if str(k).startswith('ĐỊNH MỨC lương'))
cp = [(None, ro, 0, 0)] + [(r[0], r[1], r[2], (r[3] or 0) + (r[4] or 0)) for r in wb['QUY_CACH_LUOI_GAI'].iter_rows(min_row=6, max_row=8, max_col=5, values_only=True) if r[0]]
for i, (nhom, l, d, k) in enumerate(cp):
    cond = 'x.nhom_sp IS NULL' if nhom is None else f'x.nhom_sp={q(nhom)}'
    out.append(f"INSERT INTO sx_dinh_muc_cp(id,tenant_id,tu_thang,nhom_sp,luong_dkg,dien_dkg,khac_dkg,updated_at) SELECT t.id||':cp:{i}',t.id,'2026-01',{q(nhom)},{l},{d},{k},0 FROM tenants t WHERE NOT EXISTS (SELECT 1 FROM sx_dinh_muc_cp x WHERE x.tenant_id=t.id AND {cond} AND x.deleted=0);")
# Mã sản phẩm (không lấy giá bán / tồn đầu / ghi chú)
def qc_sp(ten, nhom, qc):
    if qc: return qc
    m = re.search(r'B40 ([\d.]+)mm\* ?([\d.]+)m\*(\d+)m_Ô (\d+) cm', ten or '')
    if m: return next((k for k in luoi if k == f'B40-{m[1]}-O{int(m[4]) * 10}-K{float(m[2]):.1f}'), None)
    m = re.search(r'Gai _([\d.]+) mm \*([\d.]+) mm', ten or '')
    if m: return f'GAI-T{m[1]}-G{m[2]}' if f'GAI-T{m[1]}-G{m[2]}' in luoi else None
for r in rows('DM_SAN_PHAM', 6, 13):
    (ma, ten, nhom, lm, dvt, qc, kgtay, hh, _g, _t, _gc, kgqc, kgad) = r
    dvt = 'kg' if str(dvt).lower() == 'kg' else 'cái'
    qcm = qc_sp(ten, nhom, qc)
    out.append(f"INSERT INTO sx_san_pham(id,tenant_id,ma,ten,nhom,dvt,kg_dv,quy_cach_id,loai_ma,hao_hut_pct,active,nganh_id,updated_at) SELECT {ID('sp', ma)},t.id,{q(ma)},{q(ten)},{q(nhom)},'{dvt}',{q(kgad if dvt == 'cái' else 1)},{ref('sx_quy_cach', qcm) if qcm else 'NULL'},{q(lm)},{q((hh or 0) * 100)},1,'ro-da',0 {T('sx_san_pham', ma)};")
# Máy / tổ (THAM_SO danh sách chọn)
may = [r[0] for r in wb['THAM_SO'].iter_rows(min_row=30, max_row=45, min_col=6, max_col=6, values_only=True) if r[0]]
for i, m in enumerate(may):
    out.append(f"INSERT INTO sx_may(id,tenant_id,ma,ten,trang_thai,nganh_id,updated_at) SELECT {ID('may', m)},t.id,{q('M%02d' % (i + 1))},{q(m)},'chay','ro-da',0 FROM tenants t WHERE NOT EXISTS (SELECT 1 FROM sx_may x WHERE x.tenant_id=t.id AND (x.ten={q(m)} OR x.ma={q('M%02d' % (i + 1))}));")
open('server/migrations/0007_excel_danh_muc.sql', 'w').write('\n'.join(out) + '\n')
print(f'dây {len(day)} · quy cách {len(luoi)}+rọ · định mức {len(dm)} · nhóm CP {len(cp)} · máy {len(may)} → server/migrations/0007_excel_danh_muc.sql')
