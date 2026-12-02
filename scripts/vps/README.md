# Sao lưu CSDL trên VPS
Timer systemd `thepxanh-sx-backup.timer` 02:00 giờ VN → `/var/backups/thepxanh-sx/daily-*.sqlite` (giữ 14, chmod 600, kiểm integrity).
Cài: chép `.sh` → `/usr/local/bin/thepxanh-sx-backup`, `.service/.timer` → `/etc/systemd/system/`, `systemctl enable --now thepxanh-sx-backup.timer`.
Khôi phục: dừng `thepxanh-sx`, chép bản sao lưu đè `db.sqlite` (xoá -wal/-shm), chown thepxanh-sx, start.
