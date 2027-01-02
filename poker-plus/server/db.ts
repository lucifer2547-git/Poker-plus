import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";

export function openDb(dir: string) {
  if (dir !== ":memory:") mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(dir === ":memory:" ? ":memory:" : join(dir, "poker-plus.db"));
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS users(
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, pw TEXT NOT NULL,
      nick TEXT NOT NULL UNIQUE COLLATE NOCASE, nick_changed INTEGER, bio TEXT NOT NULL DEFAULT '',
      avatar BLOB, avatar_type TEXT, avatar_v INTEGER, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS tokens(
      hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS records(
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL, kind TEXT NOT NULL,
      data TEXT NOT NULL, updated INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, rev INTEGER NOT NULL,
      PRIMARY KEY(user_id, id));
    CREATE INDEX IF NOT EXISTS records_rev ON records(user_id, rev);
    CREATE TABLE IF NOT EXISTS posts(
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL, body TEXT NOT NULL, hand TEXT, ask INTEGER, cut INTEGER, revealed INTEGER NOT NULL DEFAULT 0, tags TEXT NOT NULL DEFAULT '[]',
      listed INTEGER NOT NULL DEFAULT 1, hidden INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS posts_feed ON posts(listed, hidden, created DESC);
    CREATE INDEX IF NOT EXISTS posts_user ON posts(user_id, created DESC);
    CREATE TABLE IF NOT EXISTS comments(
      id TEXT PRIMARY KEY, post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
      body TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS comments_post ON comments(post_id, created);
    CREATE TABLE IF NOT EXISTS likes(
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, type TEXT NOT NULL, target TEXT NOT NULL, created INTEGER NOT NULL,
      PRIMARY KEY(type, target, user_id));
    CREATE INDEX IF NOT EXISTS likes_user ON likes(user_id, type, created DESC);
    CREATE TABLE IF NOT EXISTS votes(
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, voter TEXT NOT NULL, choice TEXT NOT NULL, PRIMARY KEY(post_id, voter));
    CREATE TABLE IF NOT EXISTS notifications(
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL, post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, message TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS notif_user ON notifications(user_id, created DESC);
    CREATE TABLE IF NOT EXISTS reports(
      type TEXT NOT NULL, target TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL, detail TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(type, target, user_id));
    CREATE TABLE IF NOT EXISTS blocks(
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, target TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created INTEGER NOT NULL, PRIMARY KEY(user_id, target));
    CREATE TABLE IF NOT EXISTS bans(email TEXT PRIMARY KEY COLLATE NOCASE, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS resets(
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, hash TEXT NOT NULL, expires INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY, user_id TEXT, content TEXT NOT NULL, created INTEGER NOT NULL);
  `);
  return db;
}

/** 每天一份完整备份，保留最近 14 份 */
export function backup(db: DatabaseSync, dir: string) {
  const out = join(dir, "backups");
  mkdirSync(out, { recursive: true });
  const name = `poker-plus-${new Date().toISOString().slice(0, 10)}.db`;
  if (!readdirSync(out).includes(name)) db.prepare("VACUUM INTO ?").run(join(out, name));
  const all = readdirSync(out).filter((f) => /^poker-plus-[\d-]+\.db$/.test(f)).sort();
  for (const f of all.slice(0, -14)) unlinkSync(join(out, f));
}

/** 数据目录有没有挂到容器外面。匿名卷（名字是 64 位随机串）每次部署都会换新的，等于没挂。 */
export function isPersistent(mountinfo: string, dir: string) {
  const m = mountinfo.split("\n").map((l) => l.split(" ")).filter((f) => f[4] === dir).pop();
  return !!m && !/\/volumes\/[0-9a-f]{64}\/_data$/.test(m[3]);
}
