// 默认不放。设 SAMPLES=on 重启会放一次示例帖子，管理员删掉的不会自己回来；去掉这个变量再重启，就会连同示例账号一起清掉，真实用户的内容不受影响。
import type { DatabaseSync } from "node:sqlite";
import { BIO, nickOf, samples, WHO, type Who } from "../shared/samples.ts";

const uid = (w: Who) => `sample-user-${w}`;
const NO_LOGIN = `${"0".repeat(32)}:${"0".repeat(128)}`; // 没有密码能算出这个值，所以谁也登不进去
export function seedSamples(db: DatabaseSync, on: boolean, now = Date.now()) {
  const run = (sql: string, ...a: any[]) => db.prepare(sql).run(...a);
  db.exec("BEGIN IMMEDIATE");
  try {
    if (!on) {
      run("DELETE FROM likes WHERE (type='post' AND target IN (SELECT id FROM posts WHERE user_id LIKE 'sample-user-%')) OR (type='comment' AND target IN (SELECT c.id FROM comments c JOIN posts p ON p.id=c.post_id WHERE c.user_id LIKE 'sample-user-%' OR p.user_id LIKE 'sample-user-%'))");
      run("DELETE FROM users WHERE id LIKE 'sample-user-%'");
    } else if (!db.prepare("SELECT 1 FROM users WHERE id LIKE 'sample-user-%'").get()) {
      for (const w of WHO) run("INSERT INTO users(id,email,pw,nick,bio,created) VALUES(?,?,?,?,?,?)", uid(w), `sample-${w.toLowerCase()}@example.invalid`, NO_LOGIN, nickOf(w), BIO, now);
      for (const s of samples()) {
        const at = now - s.hours * 36e5;
        run("INSERT INTO posts(id,user_id,title,body,hand,ask,cut,tags,created) VALUES(?,?,?,?,?,?,?,?,?)", s.id, uid(s.by), s.title, s.body, s.hand && JSON.stringify({ ...s.hand, playedAt: at - 36e5 }), s.ask, s.cut, JSON.stringify(s.tags), at);
        for (const w of s.likes) run("INSERT INTO likes VALUES(?,'post',?,?)", uid(w), s.id, at);
        for (const [w, c] of Object.entries(s.votes)) run("INSERT INTO votes VALUES(?,?,?)", s.id, uid(w as Who), c);
        s.comments.forEach((c, i) => run("INSERT INTO comments VALUES(?,?,?,?,?,?)", `${s.id}-${i}`, s.id, uid(c.by), c.to === undefined ? null : `${s.id}-${c.to}`, c.text, at + (i + 1) * 9 * 6e4));
      }
    }
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
}
