// 用法：node server/reset-password.ts 用户邮箱
// 生成一个临时密码并让该用户所有设备重新登录。用户的牌谱不受影响。
import { randomBytes } from "node:crypto";
import { openDb } from "./db.ts";
import { hashPw } from "./app.ts";
const email = process.argv[2];
const db = openDb(process.env.DATA_DIR ?? "./data");
const u = email && (db.prepare("SELECT id FROM users WHERE email=?").get(email) as any);
if (!u) { console.error("没有找到这个邮箱"); process.exit(1); }
const pw = randomBytes(6).toString("base64url");
db.prepare("UPDATE users SET pw=? WHERE id=?").run(await hashPw(pw), u.id);
db.prepare("DELETE FROM tokens WHERE user_id=?").run(u.id);
console.log(`临时密码：${pw}`);
