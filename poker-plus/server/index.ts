import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { backup, isPersistent, openDb } from "./db.ts";
import { createApp } from "./app.ts";
import { seedSamples } from "./samples.ts";
import { createTransport } from "nodemailer";

const DATA = process.env.DATA_DIR ?? "./data";
const PORT = Number(process.env.PORT ?? 8787);
// 容器里数据目录必须挂载到外面，否则每次重新部署都会清空
const mounted = !process.env.IN_DOCKER || isPersistent(readFileSync("/proc/self/mountinfo", "utf8"), DATA);
if (!mounted) console.warn(`⚠️ ${DATA} 没有挂载持久化卷：重新部署会丢失所有账号和牌谱！请在部署平台给它加一个 Volume。`);
const db = openDb(DATA);
// 放不进去（比如昵称被占了）也不能影响服务启动
try { seedSamples(db, process.env.SAMPLES !== "off"); } catch (e) { console.error("测试帖子没放进去", e); }
const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
// 发邮件（找回密码、举报提醒）。SMTP_URL 形如 smtps://账号:授权码@smtp.example.com；不设就不开放自助找回
const smtp = process.env.SMTP_URL ? createTransport(process.env.SMTP_URL) : null, from = process.env.MAIL_FROM;
if (smtp && !from) console.warn("⚠️ 设了 SMTP_URL 但没设 MAIL_FROM，邮件不会发送");
const { app, postMeta } = createApp(db, {
  contact: process.env.CONTACT_EMAIL ?? "",
  mail: smtp && from ? (to, subject, text) => smtp.sendMail({ from, to, subject, text }) : undefined,
  persistent: () => mounted,
  trustProxy: process.env.TRUST_PROXY === "1",
  admins,
});

const dist = join(import.meta.dirname, "../dist");
if (existsSync(dist)) {
  const root = relative(process.cwd(), dist) || ".";
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]!);
  app.use("/assets/*", async (c, next) => { await next(); if (c.res.ok) c.header("cache-control", "public, max-age=31536000, immutable"); });
  app.get("/p/:id", (c) => {
    const m = postMeta(c.req.param("id"));
    c.header("cache-control", "no-cache");
    if (!m) return c.html(html);
    const t = esc(m.title || `${m.nick} 的一手牌`);
    return c.html(html.replace(/<title>.*?<\/title>/, () => `<title>${t} | Poker+</title><meta property="og:title" content="${t}"><meta property="og:description" content="${esc(m.nick)} 分享了一手牌，点开看完整过程，说说你会怎么打"><meta property="og:type" content="article">`));
  });
  // 首页、sw.js 这些地址不变的文件每次都要问服务器有没有新版。不写的话浏览器会自己决定缓存多久，发了新版用户还在用旧版
  app.use("*", async (c, next) => { await next(); if (!c.res.headers.has("cache-control")) c.header("cache-control", "no-cache"); });
  app.use("*", serveStatic({ root }));
  app.get("*", (c) => { c.header("cache-control", "no-cache"); return c.html(html); });
}

const doBackup = () => { try { backup(db, DATA); } catch (e) { console.error("备份失败", e); } };
doBackup();
setInterval(doBackup, 3600e3).unref();
const server = serve({ fetch: app.fetch, port: PORT }, (i) => console.log(`Poker+ 已启动：http://localhost:${i.port}`));
for (const s of ["SIGTERM", "SIGINT"] as const) process.on(s, () => server.close(() => { db.close(); process.exit(0); }));
