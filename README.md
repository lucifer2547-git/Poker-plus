# Poker+

线下德州扑克牌谱：记一手牌，一键分享，让牌友投票讨论。

## 发版（Dokploy）

代码在根目录 `Dockerfile`，一个容器同时跑网页、接口和数据库，端口仍是 80。

1. **先加持久化卷，再部署。** 在 Dokploy 打开这个应用，到 Advanced 里的 Volumes / Mounts，添加一个 Volume，容器内路径填 `/data`。
   不加的话，每次重新部署都会清空所有账号和牌谱。启动日志里如果出现“没有挂载持久化卷”，就是漏了这一步。
   lmz 的仓库一推送就自动部署，所以**先挂好卷，再合并代码**。
2. 环境变量：删掉两个 `VITE_SUPABASE_*`；加一个 `ADMIN_EMAILS`，填管理员邮箱，多个用逗号隔开。
   想看社区有内容的样子，可以设 `SAMPLES=on`，会放 10 篇示例帖子（名字带“（示例）”）；去掉后重新部署就整批清掉，真实用户的内容不受影响。默认不放。
3. 域名不变，仍用 `poker-plus.hare-games.com`。旧版没登录时记的牌和账本存在浏览器里，只有同一个域名才读得到，打开新版会自动导入。
4. 部署后访问 `/api/health`，看到 `{"ok":true,"persistent":true}` 就好了。`persistent` 是 `false` 说明卷没挂上（匿名卷也算没挂）。

国内机器构建慢，可以加构建参数 `NPM_REGISTRY=https://registry.npmmirror.com`。

## 日常维护（在容器里执行）

| 要做什么 | 怎么做 |
|---|---|
| 有人忘记密码 | `node server/reset-password.ts 对方邮箱`，会给出一个临时密码 |
| 备份 | 每天自动存到 `/data/backups`，留 14 天。建议再定期拷到别处 |
| 恢复 | 停容器，删 `/data/poker-plus.db-wal` 和 `-shm`，用备份覆盖 `/data/poker-plus.db`，再启动。用户设备会自动补传备份之后的牌谱 |
| 看举报和反馈 | 用管理员账号登录后打开 `/api/admin`。三个人举报会自动隐藏帖子 |

## 开发

```bash
cd poker-plus
npm install
npm run dev     # 前端 5173，后端 8787
npm test        # 界面工具函数 + 引擎 + 接口测试
```

端到端测试见 `poker-plus/e2e/run.py` 和 `newuser.py`（新用户全流程），架构见 `poker-plus/docs/ARCHITECTURE.md`。
