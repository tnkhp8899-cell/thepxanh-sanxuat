// Khung đăng nhập / đăng ký kiểu biên tập: bên trái câu chuyện ngắn (nhãn số, tiêu đề lớn 2 dòng, danh sách kẻ mảnh), bên phải biểu mẫu.
//  Hiệu ứng hiện dần theo thứ tự, tắt khi giảm chuyển động.
import type { ReactNode } from 'react'
import { BRAND } from '../config'
import { LogoMark } from '../ui/Logo'

const COPY = {
  login: { eye: '01 / Đăng nhập', h: ['Từng lệnh sản xuất.', 'Từng cuộn dây thép.'], lead: 'Lệnh sản xuất, tiến độ theo công đoạn, kho nguyên vật liệu, thành phẩm rọ đá và chất lượng trên cùng một màn hình. Số liệu đồng bộ khi có mạng và vẫn ghi được khi mất mạng.', list: ['Lệnh sản xuất và tiến độ từng công đoạn', 'Nhập, xuất, tồn dây thép và vật tư theo định mức', 'Kiểm tra chất lượng, máy móc, ca làm và báo cáo'] },
  register: { eye: '02 / Đăng ký công ty', h: ['Xưởng của bạn.', 'Gọn trong một chỗ.'], lead: 'Tạo tài khoản chủ doanh nghiệp trong một phút. Sau đó thêm người dùng, danh mục vật tư, quy cách sản phẩm, hoặc nhập thẳng từ file Excel đang dùng.', list: ['Mở trình duyệt là dùng, cài như app trên điện thoại', 'Phân quyền theo vai trò: quản lý, kế toán / thủ kho, quản đốc, công nhân', 'Tự sao lưu dữ liệu mỗi đêm'] },
}
export default function AuthShell({ kind, children }: { kind: keyof typeof COPY; children: ReactNode }) {
  const c = COPY[kind]
  return (
    <div className="auth">
      <section className="auth-story" aria-label="Giới thiệu">
        <div className="auth-brand rise" style={{ ['--i' as string]: 0 }}><LogoMark size={56} /><div className="leading-tight"><div className="text-[19px] font-extrabold tracking-wide text-ink">{BRAND.upper}</div><div className="text-muted text-[13px]">{BRAND.tagline}</div><div className="text-muted/80 text-[11.5px]">{BRAND.site}</div></div></div>
        <div className="space-y-4">
          <div className="eyebrow rise" style={{ ['--i' as string]: 1 }}>{c.eye}</div>
          <p className="auth-h rise" style={{ ['--i' as string]: 2 }} aria-hidden="true">{c.h.map((x) => <span key={x}>{x}</span>)}</p>
          <p className="auth-lead rise" style={{ ['--i' as string]: 3 }}>{c.lead}</p>
          <ul className="rule-list hide-sm max-w-[520px] rise" style={{ ['--i' as string]: 4 }}>{c.list.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        <p className="auth-meta hide-sm">Dành cho ban giám đốc, quản đốc, thủ kho, QC và công nhân.<br />Web · điện thoại (thêm vào màn hình chính) · Phiên bản {BRAND.version}</p>
      </section>
      <section className="auth-form"><div className="rise" style={{ ['--i' as string]: 2 }}>{children}</div></section>
    </div>
  )
}
