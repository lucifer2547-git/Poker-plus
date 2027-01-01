# Poker+ 架构

> 修改代码时请同步更新本文档和 `DEVLOG.md`。

React 18 + Vite + TailwindCSS，后端 Hono + SQLite（Node 22 自带）。一个容器，一个端口。

```
poker-plus/
├── shared/            前后端共用，纯函数，无依赖
│   ├── hand.ts        牌局引擎：stateAt / legal / pots / settle
│   ├── cards.ts       牌型大小、胜率
│   ├── shorthand.ts   专业简记解析
│   └── legacy.ts      旧存档 -> 新格式
├── server/            app.ts 接口，db.ts 表结构和每日备份，reset-password.ts
├── src/
│   ├── App.jsx        路由，每个页面一个真实地址
│   ├── lib/           store.ts 本地存储与同步，api.ts，router.ts，image.ts 分享长图，toGame.ts，demo.ts 体验版假数据
│   ├── record/        录牌、复盘、文件夹 folders.tsx、分享、分析（样式在 record.css）
│   ├── screens/       社区、登录、设置、工具
│   ├── components/    社区组件、动画回放 replay/、账本
│   └── hooks/         帖子、点赞、通知、账本
└── e2e/run.py         端到端测试
```

## 关键规则

1. **一手牌只存 `events`（行动和发牌）。** 底池、边池、轮到谁、输赢全部由 `stateAt` / `settle` 推导，不要另存。撤销就是去掉末尾事件，回放就是只取前 n 个。
2. **先写本机，再同步。** 所有改动走 `store.ts` 的 `save` / `remove`，写进 IndexedDB 才算成功。网络错误和 401 只改同步状态，不能删除或隐藏本机记录。
3. **冲突以最后修改时间为准**，删除用标记传播。服务器从旧备份恢复时，客户端会全量重推。
4. **录牌不强制。** 手牌、公共牌、输赢都允许为空；`null` 表示没记。
5. **极速记** 的牌带 `brief`，没有行动过程，输赢是手填的；分析页只把它计入输赢，不计入入池率。
6. **分享前去隐私**：`forShare` 去掉名字，服务器再清一遍牌局名和笔记。
7. 旧界面组件（动画回放）使用原来的 `game` 结构，由 `lib/toGame.ts` 从新格式推导。
8. **文件夹就是牌谱里的 `session`（牌局名）**，没有单独的表；自动生成的“12/30周三牌局”算未归类。改名、移动 = 批量改 `session`。按时间分组时，凌晨 6 点前算前一天。
9. **没公布的行动不离开服务器。** 帖子的 `cut` 是公开到第几个事件，`revealed` 是楼主是否已公布。未公布时，接口对楼主以外的人只返回 `cutHand` 裁过的牌谱（没有后续行动、输赢和对手底牌）。前端不能靠隐藏来保密。
10. **配色**：白底、浅灰分块；红色 `#ff2442` 只给主操作、选中态和牌桌。社区封面红色 = 等你来答，灰色 = 已公开结果。色板在 `tailwind.config.js`，`gray` 数字越小字越深。

## 界面约定

- 红色（`--brand` / Tailwind `brand`）只给主操作、选中态和牌桌；浅红底上的红字用 `--brand-t`。输赢用 `--lose` / `--win`。
- 正文对比度不低于 4.5，点击区域尽量 44px、不低于 40px，字号不低于 12px（牌桌小标记除外），输入框 16px。
- 新页面用 `src/record/ui.tsx` 里的 `Bar`、`Sheet`、`Num`、`Picker`、`Curve`，样式在 `record.css`，不要另写弹层。
- 只有图标的按钮必须有 `aria-label`；不用 emoji 当图标；界面用中文说法。
- 填写类页面边写边存（`ls`），删除给“撤销”。

## 接口

写操作都要带 `x-poker-plus: 1` 头（防跨站请求）。登录用 httpOnly cookie，180 天，使用中自动续期。

`/register /login /logout /me` 账号；`/sync` 牌谱和账本同步；`/posts`、`/posts/:id`、`/posts/:id/vote`、`/posts/:id/reveal`（楼主公布后续）、`/posts/:id/comments`、`/comments/:id`、`/likes`、`/notifications`、`/reports`、`/feedback`、`/users/:id`、`/avatar/:id` 社区；`/admin` 管理员。
