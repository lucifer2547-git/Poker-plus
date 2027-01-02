// 隐私政策和用户协议。两种语言各写一份，内容要一致。写的都是程序真实的做法，改了功能要跟着改这里。
// 初稿，正式上架前请找懂法律的人看一遍。
import { LANG } from "./i18n.ts";
type Doc = { title: string; date: string; body: [string, string[]][] };
const ZH: Record<"privacy" | "terms", Doc> = {
  privacy: { title: "隐私政策", date: "2027 年 1 月 2 日", body: [
    ["先说结论", ["不登录也能用，牌谱只存在你的手机里。登录后，牌谱会备份到我们的服务器，换手机也能找回。我们不放广告，不跟踪你，也不出售你的信息。"]],
    ["我们保存什么", ["账号：邮箱、昵称，以及你自己填的头像和简介。密码加密后保存，我们看不到原文。", "你存的内容：登录后，你的牌谱和资金记录会同步到服务器，只有你自己能看到。", "你发的内容：帖子、评论、点赞和投票。帖子和评论所有人可见；仅链接可见的帖子，拿到链接的人能看到。分享牌谱时，你的笔记和文件夹名不会发出去，牌友的名字默认隐藏。", "防滥用：为了防止刷屏和盗号，服务器会短暂记住 IP 地址，不写入数据库。App 会生成一个随机编号，用来防止没登录的人重复投票。"]],
    ["我们不收集什么", ["位置、通讯录、广告标识符，以及你在其他应用里的活动。只有你主动换头像或保存图片时，才会用到照片。"]],
    ["谁会接触到", ["服务器租用自云服务商，找回密码的邮件由邮件服务商发送。他们只为我们提供这些服务。法律要求时，我们会依法提供信息。"]],
    ["保存多久，怎么删除", ["在“账号与备份”里可以随时导出数据，也可以注销账号。注销后，账号、帖子、评论和备份立即从服务器删除；服务器的灾难备份最多再保留 14 天。手机里的牌谱由你自己决定去留。"]],
    ["未成年人", ["Poker+ 只面向年满 18 岁的成年人。发现未成年人的账号，我们会删除。"]],
    ["变更和联系", ["政策有重要变化时，会在 App 里告诉你。有问题可以写信给我们，邮箱在“关于”页面。"]],
  ] },
  terms: { title: "用户协议", date: "2027 年 1 月 2 日", body: [
    ["Poker+ 是什么", ["用来记录、复盘和讨论德州扑克牌谱的工具。这里不能下注、充值、提现，也不组织任何牌局。请遵守你所在地的法律。"]],
    ["谁可以用", ["年满 18 岁的成年人。请保管好自己的密码。"]],
    ["社区规则", ["我们不容忍令人反感的内容和辱骂他人的用户。以下内容不能发：", "赌博招募、约局、代打、推广，或者留联系方式拉人；", "辱骂、骚扰、威胁、歧视或仇恨言论；", "色情、暴力或违法内容；", "他人的隐私，或者不属于你的内容。", "看到违规内容，请点“举报”；不想看到某个人，可以拉黑。我们会在 24 小时内处理举报，删除违规内容，停用违规账号。"]],
    ["你的内容", ["你发的内容归你所有。发到社区，就表示你允许我们在 Poker+ 里展示它。你随时可以删除。"]],
    ["免责说明", ["胜率和统计只供学习参考，不构成任何建议，也不保证结果。我们会尽力保护数据，但服务可能中断，请定期导出备份。在法律允许的范围内，我们不对使用本应用造成的损失负责。"]],
    ["变更和联系", ["协议有重要变化时，会在 App 里告诉你。继续使用就表示接受。有问题可以写信给我们，邮箱在“关于”页面。"]],
  ] },
};
const EN: Record<"privacy" | "terms", Doc> = {
  privacy: { title: "Privacy Policy", date: "January 2, 2027", body: [
    ["The short version", ["You can use Poker+ without an account, and your hands stay on your phone. If you log in, we back them up so you can get them back on a new device. We don't show ads, track you or sell your information."]],
    ["What we keep", ["Your account: email, username, and a photo and bio if you add them. Passwords are stored hashed, so we can't read them.", "What you save: once you log in, your hands and sessions sync to our server. Only you can see them.", "What you post: posts, comments, likes and votes. Posts and comments are public. Link-only posts can be seen by anyone with the link. When you share a hand, your notes and folder names are never included, and other players' names are hidden unless you choose to show them.", "Abuse prevention: our server holds IP addresses in memory for a short time to stop spam and account break-ins. They aren't written to our database. The app also creates a random ID so people who aren't logged in can't vote twice."]],
    ["What we don't collect", ["Your location, contacts, advertising ID, or anything you do in other apps. We only touch your photos when you choose a profile picture or save an image."]],
    ["Who else is involved", ["We rent servers from a cloud provider, and an email provider sends password reset codes. They only do this work for us. We'll share information if the law requires it."]],
    ["How long we keep it, and how to delete it", ["Go to Account & backup to export your data or delete your account at any time. Deleting your account removes your account, posts, comments and backups from our server right away. Disaster-recovery copies are gone within 14 days. Hands on your phone stay until you delete them."]],
    ["Age", ["Poker+ is for adults 18 and over. If we learn that an account belongs to someone younger, we'll delete it."]],
    ["Changes and contact", ["We'll tell you in the app if anything important changes. Questions? Email us. The address is on the About page."]],
  ] },
  terms: { title: "Terms of Use", date: "January 2, 2027", body: [
    ["What Poker+ is", ["A tool for logging, reviewing and discussing Texas Hold'em hands. You can't bet, deposit or cash out here, and we don't run or arrange games. Please follow the laws where you live."]],
    ["Who can use it", ["Adults 18 and over. Keep your password to yourself."]],
    ["Community rules", ["We have zero tolerance for objectionable content and abusive users. Don't post:", "Gambling recruitment, game invites, staking or coaching offers, promotions, or contact details to lure people elsewhere;", "Insults, harassment, threats, discrimination or hate speech;", "Sexual, violent or illegal content;", "Other people's private information, or anything that isn't yours to share.", "If you see something that breaks these rules, tap Report. If you don't want to see someone, block them. We act on reports within 24 hours by removing the content and banning the account responsible."]],
    ["Your content", ["You own what you post. By posting it, you let us show it in Poker+. You can delete it whenever you like."]],
    ["The fine print", ["Equity numbers and stats are for study. They aren't advice and don't guarantee results. We work hard to protect your data, but the service can go down, so export a backup now and then. To the extent the law allows, we aren't liable for losses that come from using the app."]],
    ["Changes and contact", ["We'll tell you in the app if anything important changes. If you keep using Poker+, you accept the new terms. Questions? Email us. The address is on the About page."]],
  ] },
};
export const legal = (k: "privacy" | "terms") => (LANG === "en" ? EN : ZH)[k];
/** 注册按钮上方的一句话，拆成普通文字和两个链接 */
export const agree = LANG === "en" ? { a: "By signing up, you confirm you're 18 or older and agree to our ", terms: "Terms of Use", and: " and ", privacy: "Privacy Policy", end: "." } : { a: "注册即表示你已年满 18 岁，并同意", terms: "《用户协议》", and: "和", privacy: "《隐私政策》", end: "" };
