#!/usr/bin/env bash
# Deploy Thép Xanh lên VPS (vkwebapp.com/thepxanh/): phần tĩnh + mã API.
# Dùng: bash scripts/deploy-vps.sh [thư-mục-build]   (mặc định: dist/ trong repo)
# Cần SSH host "vps" trên máy chạy lệnh (cấu hình ngoài repo). Không đụng dữ liệu
# /var/lib/thepxanh-sx và không chứa mật khẩu/khóa. Script gốc vận hành trên box:
# /workspace/vps-deploy-thepxanh/deploy.sh
set -euo pipefail
SRC=$(cd "$(dirname "$0")/.." && pwd)
BUILD=${1:-$SRC/dist}
WEB=/home/appsvkwebapp/htdocs/apps.vkwebapp.com/thepxanh
[ -f "$BUILD/index.html" ] || { echo "Không thấy $BUILD/index.html"; exit 1; }
if grep -rlE "sourceMappingURL" "$BUILD/assets" 2>/dev/null | head -1 | grep -q .; then echo "Build còn source map"; exit 1; fi
echo "== build: $BUILD (index.html mtime: $(date -r "$BUILD/index.html" '+%F %T'))"
rsync -az --delete -e ssh --exclude 'data' --exclude 'backups' --exclude 'node_modules' --exclude 'env.example' \
  "$SRC/server" "$SRC/server-node" "$SRC/shared" vps:/opt/thepxanh-sx/
rsync -az -e ssh "$SRC/scripts/vps-migrate.mjs" vps:/opt/thepxanh-sx/server-node/migrate.mjs
ssh vps 'echo "{\"type\":\"module\"}" > /opt/thepxanh-sx/package.json; chown -R root:root /opt/thepxanh-sx; chmod -R go-w /opt/thepxanh-sx'
ssh vps "mkdir -p $WEB && chown appsvkwebapp:appsvkwebapp $WEB"
rsync -az --delete -e ssh --exclude '.htaccess' --exclude '*.map' --chown=appsvkwebapp:appsvkwebapp "$BUILD/" "vps:$WEB/"
ssh vps 'systemctl restart thepxanh-sx && sleep 2 && systemctl is-active thepxanh-sx'
echo "== OK"
