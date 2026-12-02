#!/bin/bash
# Sao lưu CSDL Thép Xanh SX hằng ngày (chạy bởi thepxanh-sx-backup.timer, 02:00 giờ VN), giữ 14 bản.
set -euo pipefail
DB=/var/lib/thepxanh-sx/db.sqlite
DEST=/var/backups/thepxanh-sx
KEEP=14
umask 077
STAMP=$(TZ=Asia/Ho_Chi_Minh date +%Y%m%d-%H%M)
OUT="$DEST/daily-$STAMP.sqlite"
sqlite3 "$DB" ".backup '$OUT.tmp'"
[ "$(sqlite3 "$OUT.tmp" 'PRAGMA integrity_check;')" = "ok" ] || { rm -f "$OUT.tmp"; echo "integrity FAIL"; exit 1; }
mv "$OUT.tmp" "$OUT"
ls -1t "$DEST"/daily-*.sqlite | tail -n +$((KEEP+1)) | xargs -r rm -f
echo "OK $OUT $(stat -c %s "$OUT") byte"
