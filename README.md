# Poker+

线下德州扑克牌谱：记一手牌，一键分享，让牌友投票讨论。

## 发版（Dokploy）

代码在根目录 `Dockerfile`，一个容器同时跑网页、接口和数据库，端口仍是 80。

1. **先加持久化卷，再部署。** 在 Dokploy 打开这个应用，到 Advanced 里的 Volumes / Mounts，添加一个 Volume，容器内路径填 `/data`。
   不加的话，每次重新部署都会清空所有账号和牌谱。启动日志里如果出现“没有挂载持久化卷”，就是漏了这一步。
   lmz 的仓库一推送就自动部署，所以**先挂好卷，再合并代码**。
2. 环境变量：删掉两个 `VITE_SUPABASE_*`；加一个 `ADMIN_EMAILS`，填管理员邮箱，多个用逗号隔开。
   内测期间社区会放 10 篇测试帖子。**对外公测前**加上 `SAMPLES=off` 重新部署，会连同测试账号整批清掉，真实用户的内容不受影响。
   找回密码和举报提醒要发邮件：`SMTP_URL`（如 `smtps://账号:授权码@smtp.example.com`）和 `MAIL_FROM`（发件人）。不设就不开放自助找回。
   `CONTACT_EMAIL` 是写在协议和“联系我们”里的邮箱。
   `ADMIN_EMAILS` 里的账号登录后，在“账号与备份”里能看到“处理举报”。**先注册好这个账号再填**，因为注册不验证邮箱。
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

## iOS 版

网页和 iOS 是同一份代码，`VITE_APP=1` 时走 App 的分支（`src/lib/native.ts`）。外壳用 Capacitor 9，工程在 `poker-plus/ios`。

- 每次推 `v2`，GitHub 的云端 Mac（Xcode 27）会编译，并在模拟器里走一遍主流程，截图在 `ios-shots` 分支。
- 有 Mac 时：`npm run ios`，再用 Xcode 打开 `ios/App/App.xcodeproj`。需要 Node 24。
- App 连的是正式服务器，所以**服务器要先发到 3.5.0 以上**，App 才能登录。
- 界面文字写中文，英文在 `i18n/en.js`；`node i18n/keys.js f` 列出漏写的。
