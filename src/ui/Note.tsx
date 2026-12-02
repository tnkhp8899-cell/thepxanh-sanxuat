// Ghi chú hướng dẫn gọn: 1 dòng mờ, bấm để đọc hết (anh Phong 3/12: bỏ text giải thích thừa, chi tiết bấm mở).
import { useState, type ReactNode } from 'react'
import { Info } from 'lucide-react'

export function Note({ children, className = '' }: { children: ReactNode; className?: string }) {
  const [mo, setMo] = useState(false)
  return <button type="button" className={`note ${className}`} aria-expanded={mo} onClick={() => setMo(!mo)} title={mo ? 'Thu gọn' : 'Bấm để đọc hết'}><Info aria-hidden /><span>{children}</span></button>
}
