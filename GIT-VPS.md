# Đẩy mã lên Gitea trên VPS

Kho private: https://git.vkwebapp.com/vkwebapp/thepxanh-sanxuat

Gitea chỉ lắng nghe trên VPS (`http://127.0.0.1:3001`), nên máy dev (box) không đặt `origin` trực tiếp tới Gitea. Cách cập nhật:

## Cách 1 (khuyên dùng): bundle + scp

Từ máy có mã nguồn `/workspace/thepxanh-sanxuat`:

```bash
bash /workspace/vps-deploy-thepxanh/git-push.sh
```

Script tạo `git bundle`, chép sang VPS, cập nhật clone `/root/gitea-sync/thepxanh-sanxuat`, rồi `git push` vào Gitea. Chỉ các commit đã ghi mới được đẩy; nhớ `git add` / `git commit` trước.

Làm tay cũng được:

```bash
cd /workspace/thepxanh-sanxuat
git bundle create /tmp/thepxanh-sanxuat.bundle --all
scp /tmp/thepxanh-sanxuat.bundle vps:/tmp/thepxanh-sanxuat.bundle
ssh vps 'set -euo pipefail
  cd /root/gitea-sync/thepxanh-sanxuat
  git fetch /tmp/thepxanh-sanxuat.bundle --tags --update-head-ok "+refs/heads/*:refs/heads/*"
  git reset --hard
  git push origin --all
  git push origin --tags
  rm -f /tmp/thepxanh-sanxuat.bundle'
rm -f /tmp/thepxanh-sanxuat.bundle
```

## Cách 2: rsync rồi push trên VPS

Chép working tree (không gồm `node_modules`, `dist`, `ban-build-*`, `.env*`) sang `/root/gitea-sync/thepxanh-sanxuat`, rồi trên VPS: `git status`, commit nếu cần, `git push origin`.

Không dùng cách này nếu chỉ muốn đẩy lịch sử git đã có trên box — dùng bundle cho đúng lịch sử.

## Lưu ý

- Clone trên VPS: `/root/gitea-sync/thepxanh-sanxuat`
- Remote `origin` (trên VPS): `http://127.0.0.1:3001/vkwebapp/thepxanh-sanxuat.git`
- Đăng nhập Gitea bằng tài khoản `vkwebapp`; token sync nằm trên VPS, không đưa vào repo.
- Không đụng `/opt/thepxanh-sx` (dịch vụ đang chạy). Đẩy git không tự deploy.
- Không commit `.env`, mật khẩu, khóa, `*.db` / `*.sqlite`, `node_modules`, `dist`, `ban-build-*`.
