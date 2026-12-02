#!/usr/bin/env bash
# Deploy lên VPS: phần tĩnh + mã API. Mọi đường dẫn/tên dịch vụ lấy từ project.config.json › trienKhai.
# Dùng: bash scripts/deploy-vps.sh [thư-mục-build]   (mặc định: dist/ trong repo)
# Cần SSH host (trienKhai.ssh) cấu hình ngoài repo. Không đụng thư mục dữ liệu, không chứa mật khẩu/khóa.
set -euo pipefail
SRC=$(cd "$(dirname "$0")/.." && pwd)
BUILD=${1:-$SRC/dist}
cfg() { node -e "const d=require('$SRC/project.config.json');process.stdout.write(String($1))"; }
SSH=$(cfg d.trienKhai.ssh); APP=$(cfg d.trienKhai.thuMucApp); WEB=$(cfg d.trienKhai.thuMucWeb); SVC=$(cfg d.trienKhai.dichVu); OWN=$(cfg d.trienKhai.chuWeb)
[ -f "$BUILD/index.html" ] || { echo "Không thấy $BUILD/index.html"; exit 1; }
if grep -rlE "sourceMappingURL" "$BUILD/assets" 2>/dev/null | head -1 | grep -q .; then echo "Build còn source map"; exit 1; fi
echo "== build: $BUILD (index.html mtime: $(date -r "$BUILD/index.html" '+%F %T')) → $SSH:$WEB, dịch vụ $SVC"
rsync -az --delete -e ssh --exclude 'data' --exclude 'backups' --exclude 'node_modules' --exclude 'env.example' \
  "$SRC/server" "$SRC/server-node" "$SRC/shared" "$SSH:$APP/"
rsync -az -e ssh "$SRC/scripts/vps-migrate.mjs" "$SSH:$APP/server-node/migrate.mjs"
ssh "$SSH" "echo '{\"type\":\"module\"}' > $APP/package.json; chown -R root:root $APP; chmod -R go-w $APP"
ssh "$SSH" "mkdir -p $WEB && chown $OWN:$OWN $WEB"
rsync -az --delete -e ssh --exclude '.htaccess' --exclude '*.map' --chown="$OWN:$OWN" "$BUILD/" "$SSH:$WEB/"
ssh "$SSH" "systemctl restart $SVC && sleep 2 && systemctl is-active $SVC"
echo "== OK"
