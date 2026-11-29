#!/usr/bin/env bash
# Cập nhật robot.geo3d.io.vn từ nhánh main trên GitHub (chạy bằng root).
#
# Bản cài thật nằm ở /usr/local/bin/robot-deploy trên VPS (root sở hữu). File này chỉ là bản gốc
# để đọc và cài lại; đổi ở đây thì phải chép lên VPS bằng tay (xem deploy/README.md), vì
# GitHub Actions chỉ được gọi lệnh đã cài sẵn, không được chạy code lấy từ kho bằng quyền root.
#
# Cách làm: build ở thư mục riêng /srv/robot/build, web đang chạy ở /srv/robot/app không bị đụng
# trong lúc build. Build hỏng thì dừng, bản cũ vẫn chạy. Build xong mới chép sang app và khởi động lại.
set -euo pipefail

APP=/srv/robot/app
BUILD=/srv/robot/build
REPO=https://github.com/Phuoc2507/engineerobots-2026.git
ENV_FILE=/srv/robot/.env.production.local

# Mỗi lúc chỉ một lượt deploy
exec 9>/run/robot-deploy.lock
flock -n 9 || { echo "robot: đang có lượt deploy khác chạy, bỏ qua" >&2; exit 1; }

as_robot() { sudo -u robot -H "$@"; }

if [ ! -d "$BUILD/.git" ]; then
  install -d -o robot -g robot "$BUILD"
  as_robot git clone -q "$REPO" "$BUILD"
fi
cd "$BUILD"
as_robot git fetch -q origin main
as_robot git reset -q --hard origin/main
as_robot git clean -qfdx -e node_modules -e .next
ln -sfn "$ENV_FILE" "$BUILD/.env.production.local"
SHA=$(as_robot git rev-parse --short HEAD)
echo "robot: build $SHA"

# Build trong vùng giới hạn để không giành CPU/RAM của geo3d chạy cùng máy
systemd-run --quiet --wait --pipe --collect --uid=robot --gid=robot \
  -p WorkingDirectory="$BUILD" -p MemoryMax=1500M -p CPUQuota=100% -p Nice=10 \
  -E HOME=/home/robot -E NEXT_TELEMETRY_DISABLED=1 \
  /bin/bash -c 'npm ci --no-audit --no-fund >/dev/null && npm run build'

# Chép bản đã build sang thư mục đang chạy rồi khởi động lại (vài giây)
rsync -a --delete --exclude .git --exclude .env.production.local "$BUILD"/ "$APP"/
ln -sfn "$ENV_FILE" "$APP/.env.production.local"
echo "$SHA" > "$APP/REVISION"
chown robot:robot "$APP/REVISION"
systemctl restart robot

# Chờ web trả lời
for i in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3001/ || true)
  if [ "$code" = 200 ]; then echo "robot: đã deploy $SHA"; exit 0; fi
  sleep 2
done
echo "robot: đã deploy $SHA nhưng web chưa trả 200 sau 60 giây (mã cuối: $code). Xem: journalctl -u robot -n 100" >&2
exit 1
