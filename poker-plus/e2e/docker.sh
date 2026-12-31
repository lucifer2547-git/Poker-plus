#!/usr/bin/env bash
# 真的打包镜像，验证：能启动、数据卷能识别、重新部署后账号和牌谱还在。在仓库根目录运行。
set -euo pipefail
IMG=poker-plus:ci; URL=http://localhost:8080; H='x-poker-plus: 1'; J='content-type: application/json'
cleanup() { docker rm -f pp >/dev/null 2>&1 || true; docker volume rm pp-data >/dev/null 2>&1 || true; }
trap cleanup EXIT; cleanup
up() { docker rm -f pp >/dev/null 2>&1 || true; docker run -d --name pp -p 8080:80 "$@" $IMG >/dev/null; for _ in $(seq 40); do curl -fsS $URL/api/health 2>/dev/null && { echo; return; }; sleep .5; done; docker logs pp; echo '起不来'; exit 1; }
docker build -t $IMG .
echo '== 不挂卷：要报 persistent=false'; up | grep '"persistent":false'
echo '== 挂卷：要报 persistent=true'; up -v pp-data:/data | grep '"persistent":true'
curl -fsS -c /tmp/ppc -H "$H" -H "$J" -d '{"email":"ci@x.co","password":"password1","nick":"测试"}' $URL/api/register >/dev/null
curl -fsS -b /tmp/ppc -H "$H" -H "$J" -d '{"id":"ci-post-1","title":"重新部署后还在吗","body":"这是一篇用来测试的讨论帖子"}' $URL/api/posts >/dev/null
echo '== 换一个新容器（等于重新部署）'; up -v pp-data:/data
curl -fsS -b /tmp/ppc $URL/api/me | grep -q 'ci@x.co'; curl -fsS $URL/api/posts | grep -q '重新部署后还在吗'
curl -fsS $URL/p/ci-post-1 | grep -q '重新部署后还在吗'; curl -fsS $URL/manifest.webmanifest >/dev/null; curl -fsS $URL/sw.js | grep -q addAll
echo '镜像检查全部通过'
rm -rf /tmp/image-app; docker cp pp:/app /tmp/image-app # 给新用户流程测试用
