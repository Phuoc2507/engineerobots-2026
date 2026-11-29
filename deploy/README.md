# Deploy robot.geo3d.io.vn

Web chạy trên VPS chung với geo3d (103.74.100.3): user `robot`, thư mục `/srv/robot/app`,
`robot.service` ở cổng 3001, Caddy `sites/robot.caddy`. Biến môi trường ở `/srv/robot/.env.production.local`.

## Tự deploy

Đẩy lên `main` thì workflow `.github/workflows/deploy.yml` SSH vào VPS bằng user `robotci` và chạy
`/usr/local/bin/robot-deploy` (bản gốc: `deploy/robot-deploy.sh`):

1. Kéo `main` về `/srv/robot/build`, rồi chạy `npm ci` và `npm run build` ở đó, trong vùng giới hạn
   1,5 GB RAM và 1 CPU. Web đang chạy không bị đụng tới.
2. Build hỏng thì dừng: job đỏ, bản cũ vẫn chạy.
3. Build xong thì chép sang `/srv/robot/app`, khởi động lại `robot` (rớt vài giây) rồi chờ web trả 200.
   Commit đang chạy được ghi vào `/srv/robot/app/REVISION`.

Lượt đẩy trong 18:00–23:00 giờ VN được bỏ qua để không giành máy với geo3d lúc đông người. Gấp
thì vào Actions → Deploy → Run workflow (bấm tay thì vẫn chạy).

## Khoá deploy

- Secrets của kho: `VPS_HOST`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`.
- Trên VPS, `/home/robotci/.ssh/authorized_keys` khoá chặt bằng
  `restrict,command="sudo -n /usr/local/bin/robot-deploy"`. Khoá này không mở được shell, cũng không
  chuyển tiếp cổng được. `/etc/sudoers.d/robotci` chỉ cho phép đúng lệnh đó.
- **Thu hồi**: xoá dòng `github-actions-deploy@engineerobots-2026` trong file trên, rồi xoá secret `VPS_SSH_KEY`.

## Sửa script deploy

Script chạy bằng root nên không lấy thẳng từ kho. Đổi `deploy/robot-deploy.sh` xong thì cài lại bằng tay:

```bash
scp deploy/robot-deploy.sh root@103.74.100.3:/tmp/robot-deploy.new
ssh root@103.74.100.3 'bash -n /tmp/robot-deploy.new && install -m 755 /tmp/robot-deploy.new /usr/local/bin/robot-deploy'
```

## Video, file lớn

Video nhỏ thì để trong `public/videos/`, commit rồi đẩy như code. Video lớn (trên khoảng 50 MB) đừng
commit: chép thẳng lên VPS vào một thư mục ngoài app rồi cho Caddy phục vụ, hoặc đăng YouTube rồi nhúng.
