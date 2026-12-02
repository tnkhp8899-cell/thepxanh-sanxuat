// Chuyển đường dẫn cũ (trước khi gom menu thành 7 mục) sang đường dẫn mới — giữ được thông báo, dấu trang và liên kết cũ.
type Rule = Record<string, string> & { '': string }
const MAP: Record<string, Rule> = {
  'canh-bao': { '': '/owner/dieu-khien/canh-bao', open: '/owner/dieu-khien/canh-bao?tab=open', closed: '/owner/dieu-khien/canh-bao?tab=closed', auto: '/owner/dieu-khien/canh-bao?tab=auto' },
  'ban-do': { '': '/owner/dieu-khien/ban-do' },
  chuyen: { '': '/owner/dieu-khien/chuyen', timeline: '/owner/dieu-khien/chuyen?tab=timeline', list: '/owner/dieu-khien/chuyen?tab=list', 'nhat-ky': '/owner/dieu-khien/chuyen?tab=nhat-ky', lich: '/owner/dieu-khien/lich' },
  xe: { '': '/owner/xe', dau: '/owner/xe/nhien-lieu', 'kiem-tra': '/owner/dieu-khien/kiem-tra', etc: '/owner/xe/cau-duong', lop: '/owner/xe/sua-chua?tab=lop', 'dang-kiem': '/owner/xe/giay-to?tab=dang-kiem', 'giay-to-nh': '/owner/xe/giay-to?tab=giay-to-nh', 'bao-duong': '/owner/xe/sua-chua?tab=bao-duong', 'chi-phi': '/owner/xe/chi-phi' },
  'tai-san': { '': '/owner/lai-xe/tai-san', 'theo-xe': '/owner/lai-xe/tai-san?tab=theo-xe', 'bien-ban': '/owner/lai-xe/tai-san?tab=bien-ban', 'mat-hong': '/owner/lai-xe/tai-san?tab=mat-hong', 'lich-su': '/owner/lai-xe/tai-san?tab=lich-su' },
  'nhan-su': { '': '/owner/lai-xe', 'cham-cong': '/owner/lai-xe/cham-cong', 'gio-lai': '/owner/lai-xe/gio-lai', 'diem-lai': '/owner/lai-xe/diem-an-toan', luong: '/owner/lai-xe/luong?tab=luong', 'ung-luong': '/owner/lai-xe/luong?tab=ung-luong', 'nghi-phep': '/owner/lai-xe/nghi-phep', 'bao-cao-doi': '/owner/lai-xe/bao-cao' },
  'cong-no': { '': '/owner/khach-hang/cong-no', 'tong-hop': '/owner/khach-hang/cong-no?tab=tong-hop', 'doi-chieu': '/owner/khach-hang/cong-no?tab=doi-chieu', 'tra-tien': '/owner/khach-hang/cong-no?tab=tra-tien' },
  'so-quy': { '': '/owner/bao-cao/so-quy', phieu: '/owner/bao-cao/so-quy?tab=phieu', 'so-quy': '/owner/bao-cao/so-quy?tab=so-quy', 'tam-ung': '/owner/dieu-khien/duyet', 'hang-muc': '/owner/bao-cao/so-quy?tab=hang-muc', 'kiem-ke': '/owner/bao-cao/so-quy?tab=kiem-ke' },
  'bao-cao': { '': '/owner/bao-cao', kqkd: '/owner/bao-cao/kinh-doanh?tab=kqkd', 'ke-hoach': '/owner/bao-cao/kinh-doanh?tab=ke-hoach', nhanh: '/owner/bao-cao/kinh-doanh?tab=nhanh', 'theo-xe': '/owner/bao-cao/xe?tab=theo-xe', 'gia-von': '/owner/bao-cao/xe?tab=gia-von', 'phan-bo': '/owner/bao-cao/xe?tab=phan-bo' },
  'danh-muc': { '': '/owner/xe/danh-sach', 'khach-hang': '/owner/khach-hang/danh-sach', tuyen: '/owner/khach-hang/tuyen', 'bao-gia': '/owner/khach-hang/bao-gia', 'hang-hoa': '/owner/khach-hang/hang-hoa', 'lai-xe': '/owner/lai-xe/danh-sach', 'dau-keo': '/owner/xe/danh-sach', 'ro-mooc': '/owner/xe/ro-mooc', 'tram-etc': '/owner/xe/danh-muc?tab=tram-etc', ncc: '/owner/xe/danh-muc?tab=ncc', quy: '/owner/bao-cao/so-quy-danh-muc' },
  'nhap-du-lieu': { '': '/owner/cai-dat/sao-luu' },
  'cai-dat': { '': '/owner/cai-dat', chung: '/owner/cai-dat/chung', 'cong-ty': '/owner/cai-dat/cong-ty', 'tham-so': '/owner/xe/tham-so', 'phan-quyen': '/owner/cai-dat/nguoi-dung', 'thong-bao': '/owner/cai-dat/thong-bao', 'song-song': '/owner/cai-dat/sao-luu' },
  'tai-xe': { '': '/owner/lai-xe/danh-sach' },
  'chi-phi': { '': '/owner/xe/chi-phi' },
  'bao-duong': { '': '/owner/xe/sua-chua?tab=bao-duong' },
}
/** '/owner/xe?tab=dau' → '/owner/xe/nhien-lieu'. Đường dẫn mới giữ nguyên. */
export function legacyTo(to: string | undefined): string {
  if (!to) return '/owner'
  const m = /^\/owner\/([a-z-]+)\/?(\?.*)?$/.exec(to); if (!m) return to
  const r = MAP[m[1]]; if (!r) return to
  const tab = new URLSearchParams(m[2] ?? '').get('tab') ?? ''
  if (!tab && (m[1] === 'xe' || m[1] === 'bao-cao' || m[1] === 'cai-dat')) return to // mục mới cùng tên
  return r[tab] ?? r['']
}
