// Định dạng số chung máy chủ (theo quy tắc giao diện): tiền làm tròn nghìn, đủ số, dấu chấm, hậu tố đ.
export const vnd = (n) => { const v = Math.round((+n || 0) / 1000) * 1000; return (v < 0 ? '-' : '') + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ' }
export const kgT = (n) => (Math.abs(n) >= 1000 ? (n / 1000).toFixed(2).replace('.', ',') + ' tấn' : String(Math.round(n * 10) / 10).replace('.', ',') + ' kg')
