// Tạo dự án mới từ lõi này: thư mục sạch (chỉ file trong git — không dữ liệu, không bí mật), cấu hình riêng mới,
// gói ngành (tạo khung nếu chưa có), mẫu systemd + nginx, git mới. Tài khoản quản trị: hỏi mật khẩu lúc chạy.
//   node scripts/tao-du-an-moi.mjs --ten "Công ty ABC" --slug abc --nganh ro-da --base /abc/ --cong 3830 \
//     [--ten-mien vkwebapp.com] [--khu "Sản Xuất Rọ Đá"] [--dich ../abc-sanxuat] [--khong-seed]
// Xem docs/CLONE-DU-AN.md.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { DU_AN, ROOT } from './du-an.mjs'

const a = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i]; if (!k.startsWith('--')) continue; const n = process.argv[i + 1]; a[k.slice(2)] = n && !n.startsWith('--') ? (i++, n) : true }
const bail = (m) => { console.error('Lỗi: ' + m); process.exit(2) }
const ten = String(a.ten || '').trim(), slug = String(a.slug || '').trim(), nganh = String(a.nganh || 'ro-da').trim(), cong = Number(a.cong)
if (!ten) bail('thiếu --ten'); if (!/^[a-z][a-z0-9-]{1,30}$/.test(slug)) bail('--slug chỉ chữ thường/số/gạch, 2–31 ký tự')
if (!/^[a-z][a-z0-9-]{1,30}$/.test(nganh)) bail('--nganh không hợp lệ'); if (!Number.isInteger(cong) || cong < 1024 || cong > 65000) bail('--cong là số cổng 1024–65000')
const base = ('/' + String(a.base || `/${slug}/`).replace(/^\/+|\/+$/g, '') + '/').replace('//', '/'), mien = String(a['ten-mien'] || DU_AN.tenMien)
const dich = path.resolve(String(a.dich || path.join(ROOT, '..', `${slug}-sanxuat`)))
if (fs.existsSync(dich) && fs.readdirSync(dich).length) bail(`thư mục đích đã có dữ liệu: ${dich}`)

// 1) Chép file đang theo dõi trong git (tự loại dữ liệu, .env, sqlite, build). Bỏ thêm phần riêng của dự án gốc.
const BO = [/^server\/migrations\/0003_seed_admin\.sql$/, /^server\/migrations-nhap\//, /^docs\/screens\//, /^docs\/TIEN-DO\.md$/, /^GIT-VPS\.md$/, /^brand\/.*\.(png|jpe?g)$/, /^ban-build-/]
const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT }).toString().split('\0').filter(Boolean).filter((f) => !BO.some((r) => r.test(f)))
for (const f of files) { const s = path.join(ROOT, f); if (!fs.existsSync(s)) continue; const d = path.join(dich, f); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(s, d) }
// logo: giữ logo hiện tại làm tạm (đổi ở brand/ rồi chạy python3 brand/make_icons.py)
fs.mkdirSync(path.join(dich, 'brand'), { recursive: true }); fs.copyFileSync(path.join(ROOT, DU_AN.logoGoc), path.join(dich, 'brand', 'logo-goc.png'))

// 2) Cấu hình dự án mới
const ma = slug.replace(/-/g, '').slice(0, 8), svc = `${slug}-sx`, hoa = ten.toLocaleUpperCase('vi')
const cfg = {
  ...DU_AN, slug, tenCongTy: ten, tenApp: `${ten} – Quản lý sản xuất`, tenNgan: `${ten} SX`.slice(0, 20), tenHoa: hoa, moTa: `${ten} – quản lý sản xuất`,
  logoGoc: 'brand/logo-goc.png', basePath: base, tenMien: mien, site: `${mien}${base.replace(/\/$/, '')}`, maLuuTru: ma, muoiMatKhau: `${slug}-sx:v1:`, tenIdb: svc, tenantMacDinh: `dn-${slug}`,
  uaApp: slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('') + 'App', nganhBat: [nganh], khuSanXuat: { ten: String(a.khu || (nganh === DU_AN.khuSanXuat.nganh ? DU_AN.khuSanXuat.ten : 'Sản xuất')), nganh },
  cong: { vite: cong + 100, apiDev: cong, apiVps: cong + 1 },
  trienKhai: { ...DU_AN.trienKhai, dichVu: svc, thuMucApp: `/opt/${svc}`, thuMucDuLieu: `/var/lib/${svc}`, thuMucSaoLuu: `/var/backups/${svc}`, fileEnv: `/etc/${svc}/${slug}.env`, thuMucWeb: DU_AN.trienKhai.thuMucWeb.replace(/[^/]+$/, slug), urlSong: `https://${mien}${base}` },
}
fs.writeFileSync(path.join(dich, 'project.config.json'), JSON.stringify(cfg, null, 2) + '\n')
const pk = JSON.parse(fs.readFileSync(path.join(dich, 'package.json'), 'utf8')); pk.name = `${slug}-sanxuat`; fs.writeFileSync(path.join(dich, 'package.json'), JSON.stringify(pk, null, 2) + '\n')

// 3) Gói ngành: chưa có → tạo khung trống (không quy tắc riêng) và đăng ký
const goi = path.join(dich, 'shared', 'nganh', `${nganh}.js`)
if (!fs.existsSync(goi)) {
  fs.writeFileSync(goi, `// Gói ngành "${nganh}" (khung). Bổ sung thuộc tính vật tư/quy cách, quy tắc mã, mẫu in tại đây.\nexport default {\n  id: '${nganh}',\n  ten: ${JSON.stringify(cfg.khuSanXuat.ten)},\n  vatTu: { nhan: 'Vật tư', dvt: 'kg', thuocTinh: [] },\n  quyCach: { thuocTinh: [], nhom: [] },\n  vaiTroTieuHao: { chinh: 'Vật tư chính', phu: 'Vật tư phụ', khac: 'Khác' },\n  gopTonTheo: null,\n  kiemTraSanPham() { return null },\n  kiemTraVatTu() { return null },\n}\n`)
  const ix = path.join(dich, 'shared', 'nganh', 'index.js'), id = nganh.replace(/-(\w)/g, (_m, c) => c.toUpperCase())
  let s = fs.readFileSync(ix, 'utf8')
  s = s.replace(/(import roDa from '\.\/ro-da\.js'\n)/, `$1import ${id} from './${nganh}.js'\n`).replace('{ [roDa.id]: roDa }', `{ [roDa.id]: roDa, [${id}.id]: ${id} }`)
  fs.writeFileSync(ix, s)
}
// Ngành mặc định của dữ liệu mới
const ixf = path.join(dich, 'shared', 'nganh', 'index.js'); fs.writeFileSync(ixf, fs.readFileSync(ixf, 'utf8').replace(/export const MAC_DINH = '[^']+'/, `export const MAC_DINH = '${nganh}'`))

// 4) Mẫu triển khai (không bí mật): env, systemd, nginx
const T = cfg.trienKhai, pre = base.replace(/\/$/, '')
fs.writeFileSync(path.join(dich, 'server-node', 'env.example'), `# Mẫu cấu hình server-node (chép thành ${T.fileEnv} quyền 600, NGOÀI git)\nAPP_MODE=app\nAPP_SLUG=${slug}\nWORKER_MODULE=${T.thuMucApp}/server/api.js\nPREFIX=${pre}\nPORT=${cfg.cong.apiVps}\nHOST=127.0.0.1\nDATA_DIR=${T.thuMucDuLieu}\nBACKUP_DIR=${T.thuMucSaoLuu}\nBACKUP_KEEP=14\n`)
fs.mkdirSync(path.join(dich, 'deploy'), { recursive: true })
fs.writeFileSync(path.join(dich, 'deploy', `${svc}.service`), `# Mẫu systemd — chép vào /etc/systemd/system/${svc}.service\n[Unit]\nDescription=${ten} – API sản xuất\nAfter=network.target\n\n[Service]\nEnvironmentFile=${T.fileEnv}\nWorkingDirectory=${T.thuMucApp}/server-node\nExecStartPre=/usr/local/bin/node --no-warnings ${T.thuMucApp}/server-node/migrate.mjs\nExecStart=/usr/local/bin/node --no-warnings ${T.thuMucApp}/server-node/server.mjs\nRestart=always\nRestartSec=3\nNoNewPrivileges=true\nProtectSystem=full\nReadWritePaths=${T.thuMucDuLieu} ${T.thuMucSaoLuu}\n\n[Install]\nWantedBy=multi-user.target\n`)
fs.writeFileSync(path.join(dich, 'deploy', `nginx-${slug}.conf`), `# Mẫu nginx — thêm vào server { } của ${mien}\nlocation ${pre}/api/ {\n  proxy_pass http://127.0.0.1:${cfg.cong.apiVps};\n  proxy_set_header Host $host;\n  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n  proxy_set_header X-Forwarded-Proto $scheme;\n  client_max_body_size 20m;\n}\nlocation ${pre}/ {\n  alias ${T.thuMucWeb}/;\n  try_files $uri $uri/ ${pre}/index.html;\n  location ~* \\.(js|css|png|woff2)$ { expires 30d; add_header Cache-Control "public, immutable"; }\n}\n`)
fs.writeFileSync(path.join(dich, 'docs', 'TIEN-DO.md'), `# Tiến độ — ${ten}\n\n- Tạo từ lõi ${DU_AN.slug} ngày ${new Date().toISOString().slice(0, 10)} bằng scripts/tao-du-an-moi.mjs.\n- Ngành: ${nganh}. Base: ${base}. Cổng API dev ${cfg.cong.apiDev}, VPS ${cfg.cong.apiVps}.\n- Việc tiếp: đổi logo (brand/logo-goc.png → python3 brand/make_icons.py), npm install, npm run check, cấu hình VPS theo deploy/.\n- Không ghi mật khẩu/bí mật vào file này.\n`)

// 5) git mới + tài khoản quản trị (hỏi mật khẩu)
spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: dich, stdio: 'inherit' })
if (!a['khong-seed'] && process.stdin.isTTY) spawnSync(process.execPath, ['scripts/seed-admin.mjs'], { cwd: dich, stdio: 'inherit' })
else console.log('Chưa tạo tài khoản quản trị. Chạy trong thư mục mới: node scripts/seed-admin.mjs (sẽ hỏi mật khẩu).')
console.log(`\nĐã tạo ${dich}\n  cd ${dich} && npm install && npm run check\n  Mẫu triển khai: deploy/${svc}.service, deploy/nginx-${slug}.conf, server-node/env.example`)
