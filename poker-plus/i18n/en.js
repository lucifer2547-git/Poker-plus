// 英文界面。不是逐字翻译：按英语牌友平时的说法写，键是中文原文。
// 约定：自己叫 Hero、对手叫 Villain；盲注级别叫 stakes；一场叫 session；最大回撤叫 downswing。
// {0} 插值；{0|hand|hands} 按数量选单复数；{0:m} 月份；“##” 后面的字只用来区分同一个中文词的不同意思。
export default {
  // ---- 底栏和主按钮 ----
  "牌谱": "Hands", "社区": "Feed", "我的": "Profile", "主导航": "Main",
  "记一手": "Log a hand", "接着记": "Resume", "记新的": "New hand", "发布": "Post", "收起": "Close",
  "分享一手牌": "Share a hand", "发起讨论": "Start a discussion",
  "记到“{0}”": "Saving to “{0}”", "不放进这个文件夹": "Stop saving to this folder",

  // ---- 牌谱列表和文件夹 ----
  "牌谱分类": "Hand lists", "最近": "Recent", "收藏": "Starred", "文件夹": "Folders", "今天": "Today", "昨天": "Yesterday",
  "还没有牌谱": "No hands yet", "还没有收藏": "Star the hands you want to come back to", "没记完": "Unfinished", "最近一手 {0}": "Latest hand {0}", "全部 {0} 手": "All {0} hands",
  "输赢分析": "Results", "搜索手牌": "Search hands", "AK、BTN、牌友、笔记": "AK, BTN, a player, a note", "没有找到": "Nothing found",
  "怎么分": "Group folders by", "按名字": "By name", "按时间": "By date", "新建文件夹": "New folder", "未归类": "Unfiled", "接下来记的牌会放进“{0}”": "New hands will be saved to “{0}”",
  "文件夹名字": "Folder name", "名字": "Name", "新文件夹": "New folder", "建好": "Create", "移过去": "Move", "空文件夹": "Nothing in here yet", "文件夹已改名": "Folder renamed", "改名": "Rename",
  "{0} 手": "{0} {0|hand|hands}", "已选 {0} 手": "{0} selected", "把 {0} 手移到": "Move {0} {0|hand|hands} to", "已把 {0} 手移到“{1}”": "Moved {0} {0|hand|hands} to “{1}”", "删除选中的 {0} 手牌？": "Delete {0} {0|hand|hands}?", "已删除 {0} 手": "Deleted {0} {0|hand|hands}",
  "全选": "Select all", "全不选": "Deselect all", "管理": "Select", "完成": "Done", "移动": "Move", "再看 60 手": "Show 60 more", "在这里记一手": "Log a hand here",
  "已收藏": "Starred", "已取消收藏": "Removed from Starred", "取消收藏": "Unstar", "撤销": "Undo", "删除": "Delete", "已删除": "Deleted",
  "{0} 月": "{0:m}", "{0} 年 {1} 月": "{1:m} {0}",
  "已导入旧版的 {0} 条记录": "Brought over {0} {0|entry|entries} from the old version", "登录后可看到另外 {0} 手牌": "Log in to see {0} more {0|hand|hands}",
  "仅存在本机": "Saved on this device only", "{0} 条待同步": "{0} waiting to sync", "暂时连不上服务器": "Can't reach the server right now", "正在同步…": "Syncing…", "已同步": "Synced", "登录已过期，重新登录": "You've been logged out. Log in again",
  "体验版，数据只在这个浏览器里": "Demo. Everything stays in this browser", "浏览器禁止保存数据，请关闭无痕模式": "This browser won't save data. Turn off private browsing",

  // ---- 记牌 ----
  "记牌": "Log a hand", "记录方式": "How to log", "极速": "Quick", "从翻牌": "From flop", "全程": "Full", "文字": "Text",
  "我坐哪？": "Where are you sitting?", "我坐 {0}": "I'm {0}", "{0} 人": "{0}-handed", "筹码 {0}": "{0} deep", "筹码": "Stack", "改牌局设置": "Game settings",
  "牌局": "Game", "几个人": "Players", "人数": "Players", "小盲": "Small blind", "大盲": "Big blind", "每人筹码": "Starting stack", "不记": "Skip", "前注": "Ante", "没有": "None", "大盲要大于 0，且不小于小盲": "The big blind has to be at least the small blind",
  "文件夹和牌友": "Folder and players", "放进文件夹": "Save to folder", "{0} 的名字": "{0} name", "{0} 的筹码": "{0} stack", "好": "Done",
  "有一手没记完的牌，继续会丢弃它。确定吗？": "You have an unfinished hand. Starting a new one will discard it.",
  "位置": "Position", "我": "Hero", "谁进了翻牌？": "Who saw the flop?", "先点自己": "Tap your seat first", "再点对手": "Now tap who you played against", "先点自己的位置，再点至少一个对手": "Tap your seat, then at least one opponent",
  "每人投入": "Each put in", "翻牌底池": "Pot on the flop", "自动": "Auto", "恢复自动": "Back to auto", "盲注 {0}/{1}": "Blinds {0}/{1}", "改盲注": "Change blinds", "开始": "Deal the flop",
  "填一下每人投入多少": "Enter how much each player put in", "{0} 人每人 {1} 已经有 {2}，底池不能比这还少": "{0} players at {1} each is already {2}. The pot can't be smaller than that",
  "我的手牌": "Your cards", "{0} 的手牌": "{0}'s cards", "{0}的手牌": "{0}'s cards", "{0}的牌": "{0}", "我的##card": "Your", "公共牌": "Board", "{0}第 {1} 张": "{0} card {1}",
  "接着上次没存的这手": "Picking up where you left off", "清空": "Clear", "至少记一张牌、一个输赢，或者一句话": "Add a card, a result or a note first", "填一下赢了多少": "How much did you win?", "填一下输了多少": "How much did you lose?",
  "输赢": "Result", "赢": "Won", "输": "Lost", "平": "Even", "输赢多少": "Amount won or lost", "金额": "Amount", "一句话": "What happened?", "位置和对手": "Add positions and opponents", "跳过": "Skip", "保存": "Save", "保存并分享": "Save & share",
  "已保存": "Saved", "再记一手": "Log another", "没存下来：本机空间不足": "Couldn't save. Your device is out of space", "没存下来：本机空间不足或浏览器不允许": "Couldn't save. Your device may be out of space",
  "用文字记牌": "Type the hand", "怎么写": "How to write it", "花色：s 黑桃，h 红桃，d 方块，c 梅花": "Cards: Ah, Td, 7c, 2s", "行动：加注6、下20、跟、过、弃、全下": "Actions: raise 6, bet 20, call, check, fold, all in", "没提到的人自动弃牌或过牌": "Anyone you don't mention checks or folds", "填入示例": "Try an example", "没看懂：{0}": "Didn't catch: {0}", "{0}　{1} 人　{2}/{3}": "{0}\u2003{1}-handed\u2003{2}/{3}", "到牌桌继续": "Finish at the table",
  "先退出，这手会留着": "Leave. This hand will be kept", "撤销一步": "Undo last action", "回到{0}开头": "Back to the start of the {0}", "恢复": "Redo", "录我的手牌": "Add your cards", "不录": "Skip", "清除": "Clear", "给他起个名字": "Player name", "返回": "Back",
  "弃牌": "Fold", "过牌": "Check", "跟注": "Call", "下注": "Bet", "加注": "Raise", "加注到": "Raise", "全下": "All-in", "跟注 {0}": "Call {0}", "下注 {0}": "Bet {0}", "加注到 {0}": "Raise {0}", "全下 {0}": "All-in {0}", "可以过牌，不用弃": "You can check here, no need to fold",
  "2.5倍": "2.5x", "3倍": "3x", "4倍": "4x", "5倍": "5x", "1/3 池": "⅓ pot", "1/2 池": "½ pot", "3/4 池": "¾ pot", "满池": "Pot", "其他": "Other",
  "全下，总共": "All-in for", "这一轮总共": "Total for this street", "最少 {0}": "Min {0}", "筹码不够，最多 {0}": "Not enough behind. Max {0}", "删除一位": "Delete digit", "确定": "OK",
  "点谁的名字，就跳到谁": "Tap a player to skip the action to them", "{0} 这一轮已经行动过了": "{0} has already acted on this street", "{0} 人自动{1}": "Skipped {0} {0|player|players} ({1})", "本机空间不足，这一步没存下来": "Your device is out of space. That action wasn't saved",
  "{0} 赢下 {1}": "{0} wins {1}", "录入{0}的手牌": "Add {0}'s cards", "边池 {0} ": "Side pot {0}. ", "主池 {0} ": "Main pot {0}. ", "{0}谁赢了": "{0}Who won?", "保存，下一手": "Save & next hand", "只保存": "Just save",
  "保存失败：本机空间不足或浏览器不允许。这手牌还在草稿里": "Couldn't save. Your device may be out of space. The hand is still in your drafts", "已保存，记下一手": "Saved. Next hand", "已保存，按钮顺移一位": "Saved. Button moves one seat",
  "只录这张": "Just this one",

  // ---- 牌桌、行动经过 ----
  "底池": "Pot", "底池 ": "Pot ", "底池 {0}": "Pot {0}", " 平分": " chop", " 赢下": " wins", " 平分 ": " chop ", " 赢下 ": " wins ", "边池 {0}：": "Side pot {0}: ", "主池：": "Main pot: ",
  "录入第 {0} 张公共牌": "Change board card {0}", "轮到{0}": "{0} to act", "跳到{0}{1}{2}": "Skip to {0}{1}{2}", "我 {0}": "Hero", " 已弃牌": " folded", "按钮位": "Dealer button",
  "翻前": "Preflop", "翻牌": "Flop", "转牌": "Turn", "河牌": "River", "投入 {0}": "puts in {0}", "留下 {0}": "left {0}", "其他人弃牌": "Folds around", "没有行动": "No action",
  "黑桃": "Spade ", "红桃": "Heart ", "方块": "Diamond ", "梅花": "Club ", "未知牌": "Unknown card", "关闭": "Close", " 对 ": " vs ", "{0} 对 {1}": "{0} vs {1}", "对手": "Villain",
  "高牌": "High card", "一对": "Pair", "两对": "Two pair", "三条": "Three of a kind", "顺子": "Straight", "同花": "Flush", "葫芦": "Full house", "四条": "Quads", "同花顺": "Straight flush",
  "刚刚": "just now", "{0} 分钟前": "{0}m ago", "{0} 小时前": "{0}h ago",

  // ---- 一手牌的页面 ----
  "本机没有这手牌，登录后会自动同步": "This hand isn't on this device. Log in to sync it", "笔记，只有自己能看到": "Notes (only you can see these)", "笔记": "Notes", "补成完整牌谱": "Add the full action", "分享这手牌": "Share this hand", "修改或补录": "Edit hand", "更多": "More",
  "回放": "Replay", "关闭回放": "Close replay", "上一步": "Previous", "下一步": "Next", "播放": "Play", "暂停": "Pause", "进度": "Progress",

  // ---- 分享 ----
  "分享": "Share", "分享哪一手？": "Which hand?", "还没有存过牌谱": "You haven't saved any hands yet", "记一手新的": "Log a new hand", "标题": "Title", "没有标题": "No title", "自动生成": "Write it for me", "不要标题": "No title",
  "分享图：{0}": "Share image: {0}", "正在生成图片": "Making your image", "图片生成失败，可以改用链接分享": "Couldn't make the image. You can still share a link", "公开到哪条街": "Show the hand up to", "全部##hand": "All", "停在我行动前，由大家投票": "Stop at my decision and let people vote",
  "补充说明": "Anything to add?", "填入我的笔记": "Use my notes", "显示牌友的名字": "Show player names", "发到社区": "Post", "更新到社区": "Update post", "正在发布…": "Posting…", "已发到社区": "Posted", "发图片": "Share image", "复制链接": "Copy link", "链接已复制": "Link copied", "长按复制链接": "Press and hold to copy",
  "登录后接着分享，这手牌已经存好了": "Your hand is saved. Log in to share it", "登录已过期，请重新登录后再分享": "You've been logged out. Log in again to share", "体验版里请长按或右键图片保存": "In the demo, press and hold the image to save it", "图片没发出去，请重试": "Couldn't share the image. Try again",

  // ---- 自动标题里的牌力 ----
  "要跟 {0}": "{0} to call", "前面过牌": "Checked to you", "我先行动": "First to act", "打公牌": "the board", "暗三条": "Set", "三条##trips": "trips", "超对": "Overpair", "小口袋对": "Underpair", "中口袋对": "Pocket pair", "顶对": "Top pair", "底对": "Bottom pair", "中对": "Middle pair", "两头顺加同花听": "Combo draw", "同花听": "Flush draw", "两头顺听": "Open-ender", "卡顺听": "Gutshot", "{0}带{1}": "{0} + {1}", "高张": "High card",
  // 下面这些只在中文标题里用，英文标题在 describe.ts 的 titleEn 里单独写
  "{0} 拿 {1}": "{0} with {1}", "这手牌": "This hand", "{0}，大家怎么看？": "{0}. What do you think?", "{0}，打到{1}，后面怎么走？": "{0}, up to the {1}. What next?", "赢了 {0}，打得对吗？": "Won {0}. Played right?", "输了 {0}，问题在哪？": "Lost {0}. What went wrong?", "大家怎么看？": "What do you think?", "4bet 底池": "4-bet pot", "3bet 底池": "3-bet pot", "{0}{1}拿 {2}，": "{0}{1}with {2}, ", "我在 {0}，": "I'm {0}, ", "打到{0}，后面怎么走？": "Up to the {0}. What next?", "他{0}，{1}？": "Villain {0}. {1}?", "跟吗": "Call", "怎么打": "Your move", "怎么打？": "Your move?", "他过牌，下不下？": "Checked to me. Bet?", "轮到我，下不下？": "First to act. Bet?",

  // ---- 社区 ----
  "排序": "Sort", "最新": "New", "最热": "Top", "搜索": "Search", "通知": "Notifications", "通知，{0} 条未读": "Notifications, {0} unread", "还没有人分享": "Nothing here yet. Be the first to share a hand", "重新加载": "Try again", "内测中，部分帖子是测试内容": "We're in beta. Some of these are test posts", "加载中": "Loading",
  "一手牌": "A hand", "{0}的一手牌": "{0}'s hand", "匿名用户": "Anonymous", "（仅链接）": " (link only)", "　仅链接可见": "\u2003Only people with the link", "点赞": "Like", "点赞{0}": "Like{0}", "登录后才能点赞": "Log in to like posts",
  "你怎么打？": "What's your play?", "{0} 人投票": "{0} {0|vote|votes}", "还没有人投票": "No votes yet", "你": "You", "楼主": "OP", "后面未公布": "The rest is hidden for now", "看公开的": "See public view", "看完整的": "See full hand", "公布后续": "Reveal the rest", "公布后续？所有人都能看到完整行动和结果，不能再收回。": "Reveal the rest of the hand? Everyone will see all the action and the result. You can't undo this.", "已公布，参与过的人会收到通知": "Revealed. Everyone who voted or commented will be notified",
  "写评论": "Write a comment", "说说你的看法": "What would you do?", "回复 {0}": "Replying to {0}", "回复 {0}…": "Reply to {0}…", "取消回复": "Cancel reply", "发送": "Send", "回复": "Reply", "还有 {0} 条回复": "{0} more {0|reply|replies}", "{0} 条评论": "{0} {0|comment|comments}",
  "编辑文字": "Edit text", "删除帖子": "Delete post", "删除这篇帖子？评论和投票会一起删除，自己的牌谱不受影响。": "Delete this post? Its comments and votes go with it. Your saved hand stays put.", "帖子已删除": "Post deleted", "复制失败，请从地址栏复制": "Couldn't copy. Copy it from the address bar", "帖子不存在或已被删除": "This post has been deleted or never existed",
  "编辑帖子": "Edit post", "标题，可以不填": "Title (optional)", "正文": "Text", "想聊点什么？": "What's on your mind?", "补充说明，可以不填": "Anything to add? (optional)", "标签": "Tags", "加标签": "Add a tag", "添加": "Add", "删掉标签 {0}": "Remove tag {0}", "标题至少 3 个字符": "Make the title at least 3 characters", "正文至少 10 个字符": "Write at least 10 characters", "发布中…": "Posting…", "发布失败，请稍后重试": "Couldn't post. Try again in a bit", "登录已过期，重新登录后接着发": "You've been logged out. Log in and your draft will be here", "登录后才能发帖": "Log in to post", "已发布": "Posted",
  "讨论": "Discussions", "全部": "All", "搜索帖子或标签": "Search posts or tags", "搜索帖子": "Search posts", "短码": "Short stack", "诈唬": "Bluff",
  "{0} 篇帖子": "{0} {0|post|posts}", "还没有帖子": "No posts yet", "还没有点赞": "Posts you like will show up here", "全部已读": "Mark all read", "还没有通知": "No notifications yet", "未读": "Unread",

  // ---- 举报和拉黑 ----
  "举报": "Report", "举报内容": "Report", "举报原因": "Reason", "举报这条评论": "Report comment", "举报这个用户": "Report user", "赌博招募 / 私局拉人": "Recruiting for gambling or private games", "垃圾广告": "Spam", "骚扰或攻击他人": "Harassment or hate", "不当内容": "Inappropriate content", "补充说明（选填）": "Details (optional)", "提交举报": "Send report", "提交中…": "Sending…", "已举报，你不会再看到它": "Thanks for the report. You won't see this again",
  "拉黑": "Block", "拉黑 {0}": "Block {0}", "拉黑 {0}？你们互相看不到对方的帖子和评论。": "Block {0}? You won't see each other's posts or comments.", "已拉黑 {0}": "{0} is blocked", "黑名单": "Blocked users", "没有拉黑任何人": "You haven't blocked anyone", "解除": "Unblock", "已解除 {0}": "{0} is unblocked",
  "处理举报": "Moderation", "帖子": "Post", "评论": "Comment", "用户": "User", "赌博招募": "Gambling", "骚扰攻击": "Harassment", "已处理": "Done", "举报 {0}": "Reports {0}", "反馈 {0}": "Feedback {0}", "没有待处理的举报": "No open reports", "{0}　{1}　{2} 人举报　{3}{4}": "{0}\u2003{1}\u2003{2} {2|report|reports}\u2003{3}{4}", "　已自动隐藏": "\u2003Hidden automatically", "没问题": "Keep", "删除这条内容？": "Delete this?", "停用 {0}？他的帖子和评论会全部删除，不能再登录。": "Ban {0}? Their posts and comments will be deleted and they won't be able to log in.", "停用账号": "Ban user", "查看": "View", "还没有反馈": "No feedback yet", "未登录": "Not logged in",

  // ---- 我的 ----
  "登录后自动备份": "Back up your hands", "登录 / 注册": "Log in or sign up", "{0} 手牌": "{0} {0|hand|hands}", "我的帖子": "My posts", "我的点赞": "Liked", "关于": "About", "账号与备份": "Account & backup", "资金记录": "Sessions", "牌桌记账": "Home game settle-up", "胜率计算": "Equity calculator",

  // ---- 登录注册 ----
  "登录": "Log in", "注册": "Sign up", "登录后继续": "Log in to continue", "邮箱": "Email", "密码": "Password", "隐藏密码": "Hide password", "显示密码": "Show password", "登录中…": "Logging in…", "还没有账号，去注册": "New here? Sign up", "忘记密码": "Forgot password?", "请填写邮箱和密码": "Enter your email and password", "登录失败，请检查邮箱和密码": "Couldn't log in. Check your email and password",
  "昵称": "Username", "换一个随机昵称": "Suggest another username", "密码，至少 8 位，含字母和数字": "Password (8+, letters & numbers)", "注册中…": "Creating account…", "已有账号，去登录": "Already have an account? Log in", "请填写昵称": "Pick a username", "请填写邮箱": "Enter your email", "邮箱格式不正确": "That email doesn't look right", "密码至少 8 位": "Use at least 8 characters", "密码需包含字母和数字": "Use both letters and numbers", "注册失败，请稍后重试": "Couldn't sign you up. Try again in a bit", "已登录，本机牌谱会自动备份": "You're in. Your hands will back up automatically",
  "找回密码": "Reset password", "验证码发到了 {0}": "We sent a code to {0}", "验证码": "Code", "6 位验证码": "6-digit code", "验证码是 6 位数字": "The code is 6 digits", "新密码": "New password", "新密码，至少 8 位，含字母和数字": "New password (8+, letters & numbers)", "密码至少 8 位，需含字母和数字": "Use at least 8 characters with letters and numbers", "发送验证码": "Send code", "请稍等…": "One moment…", "改好并登录": "Save and log in", "没收到，重新发送": "Didn't get it? Send again", "暂时不能自助找回。{0}": "Password reset isn't available right now. {0}", "请用注册邮箱写信到 {0}。": "Email {0} from the address you signed up with.",

  // ---- 账号与备份 ----
  "这张图片打不开，换一张试试": "Couldn't open that image. Try another one", "换头像": "Change photo", "{0} 天后才能再改": "You can change this again in {0} {0|day|days}", "简介": "Bio", "取消": "Cancel", "保存中…": "Saving…", "编辑": "Edit", "保存失败，请稍后重试": "Couldn't save. Try again in a bit",
  "牌谱备份": "Your data", "导出备份文件": "Export a backup", "导入备份文件": "Import a backup", "导入了 {0} 条记录": "Imported {0} {0|entry|entries}", "这些记录本机都已经有了": "You already have everything in that file", "导出失败，请重试": "Couldn't export. Try again", "体验版不能导出文件，正式版可以": "Exporting isn't available in the demo", "这不是 Poker+ 的备份文件": "That isn't a Poker+ backup", "文件里没有找到牌谱": "No hands found in that file",
  "修改密码": "Change password", "原密码": "Current password", "密码已修改": "Password changed", "确认修改": "Change password", "退出登录": "Log out", "退出登录？": "Log out?", "牌谱会留在本机": "Your hands stay on this device", "还有 {0} 条没同步到服务器。退出后它们仍留在本机，下次登录会继续同步。确定退出？": "{0} {0|entry hasn't|entries haven't} synced yet. They'll stay on this device and sync next time you log in. Log out anyway?",
  "注销账号": "Delete account", "服务器上的账号、帖子、评论和牌谱备份会永久删除，无法恢复。本机上的牌谱会保留。": "This permanently deletes your account, posts, comments and backed-up hands from our server. It can't be undone. Hands on this device stay here.", "输入密码确认": "Enter your password to confirm", "注销中…": "Deleting…", "确认注销": "Delete my account", "账号已注销，牌谱还留在本机": "Account deleted. Your hands are still on this device",
  "意见反馈": "Send feedback", "功能异常": "Something's broken", "功能建议": "Idea", "内容举报": "Content issue", "反馈类型": "Type", "详细描述": "Details", "问题或想法": "What's going on?", "至少 10 个字": "At least 10 characters", "提交": "Send", "收到了，谢谢": "Got it, thanks",
  "仅供德州扑克学习与复盘使用，不涉及任何形式的赌博或金钱交易。": "For logging and studying Texas Hold'em hands. No gambling or real-money play.", "版本 {0}　© 2026 Poker+": "Version {0}\u2003© 2026 Poker+", "用户协议": "Terms of Use", "隐私政策": "Privacy Policy", "联系我们": "Contact us", "语言": "Language", "中文##lang": "中文",

  // ---- 资金记录 ----
  "记一场": "Log a session", "编辑这一场": "Edit session", "还没有记录": "No sessions yet", "分析": "Results", "买入": "Buy-in", "离桌": "Cash-out", "这一场 ": "Result ", "日期": "Date", "地点": "Location", "选填": "Optional", "时长（小时）": "Hours played", "几个人打": "Players", "无": "None", "标准前注": "Everyone antes", "大盲前注": "Big blind ante", "BTN 前注": "Button ante", "前注金额": "Ante amount", "Straddle 金额": "Straddle amount", "备注": "Notes", "删除这一场": "Delete session", "已删除这一场": "Session deleted",
  "填一下买入金额": "Enter your buy-in", "填一下离桌金额，输光了填 0": "Enter what you left with, or 0 if you busted", "填一下小盲": "Enter the small blind", "大盲不能小于小盲": "The big blind can't be smaller than the small blind", "选一下日期": "Pick a date",
  "没写日期": "No date", "没填地点": "No location", "没填盲注": "No stakes", "没填时长": "No hours logged", "{0}{1} 月 {2} 日": "{1:m} {2}{0}", "{0} 年 ": ", {0}", "{0} 日　周{1}": "{1} {0}", "{0} 小时": "{0}h",

  // ---- 输赢分析 ----
  "先记一场买入和离桌，这里就有图表": "Log a session and your graph starts here", "去记一场": "Log a session", "筛选": "Filters", "清除筛选": "Clear filters", "没有符合的记录": "No sessions match", "全部时间": "All time", "本月": "This month", "近 90 天": "Last 90 days", "{0} 至 {1}": "{0} to {1}", "最早": "Start", "全部地点": "All locations", "全部盲注": "All stakes", "{0}等 {1} 个": "{1} selected",
  "总输赢": "Total", "场次": "Sessions", "赢的场次": "Winning", "场均": "Avg", "每小时": "Hourly", "按什么看": "View by", "统计什么": "Measure", "时间怎么看": "Time view", "时间": "Time", "盲注": "Stakes", "趋势": "Graph", "日历": "Calendar", "按周": "Week", "按月": "Month", "按年": "Year", "星期": "Day",
  "累计": "Running total", "累计输赢": "Cumulative results", "{0}，累计 {1}": "{0}, running total {1}", "最高{0}": "Peak {0}", "最低{0}": "Low {0}", "最大回撤{0}": "Max downswing {0}",
  "{0} 场": "{0} {0|session|sessions}", "　{0} 场": "\u2003{0} {0|session|sessions}", "　没打": "\u2003Didn't play", "没打": "didn't play", "点柱子看是哪几场": "Tap a bar to see those sessions", "{0} 场，{1}": "{0} {0|session|sessions}, {1}", "全部 {0} 个": "Show all {0}", "没有日期": "No dates to show", "上个月": "Previous month", "下个月": "Next month", "{0} 月 {1} 日，{2} 场，{3}": "{0:m} {1}, {2} {2|session|sessions}, {3}", "{0} 年": "{0}", "{0}那周": "Week of {0}",
  "一": "Mon", "二": "Tue", "三": "Wed", "四": "Thu", "五": "Fri", "六": "Sat", "日": "Sun", "周{0}": "{0}", "每一场": "Sessions", "看这 {0} 场": "View {0} {0|session|sessions}", "从": "From", "到": "To",

  // ---- 牌桌记账 ----
  "玩家{0}": "Player {0}", "第 {0} 位的名字": "Player {0} name", "{0}少买一手": "{0}: one less buy-in", "{0}买了几手": "{0}: buy-ins", "{0}多买一手": "{0}: one more buy-in", "{0}剩余筹码": "{0}: chips left", "已清空，名字保留": "Cleared. Names are still here", "牌桌结算": "Settle-up", "{0} 给 {1} {2}": "{0} pays {1} {2}", "所有人持平，不用转账": "Everyone's even. Nothing to settle", "已复制，可以发到群里": "Copied. Drop it in the group chat", "复制失败，请截图发到群里": "Couldn't copy. Send a screenshot instead",
  "{0} 人##table": "{0} players", "一手 {0} 码 = {1}{2}": "1 buy-in = {0} chips = {1}{2}", "改设置": "Settings", "买了几手": "Buy-ins", "剩余筹码": "Chips left", "谁给谁": "Who pays who", "给": "pays", "复制结果": "Copy results", "还差 {0} 人没填": "{0} {0|player|players} to go", "多出 {0} 码": "{0} chips too many", "少了 {0} 码": "{0} chips missing", "{0}，再数一遍": "{0}. Count again", "设置": "Settings", "一手多少码": "Chips per buy-in", "一手多少钱": "Price per buy-in", "货币": "Currency", "人民币 ¥": "CNY ¥", "美元 $": "USD $",

  // ---- 胜率计算 ----
  "已清空": "Cleared", "修改": "Change", "录": "Add", "{0}公共牌": "{0} the board", "{0}第 {1} 手牌": "{0} hand {1}", "点空位录牌": "Tap to add cards", "平分 {0}%": "Tie {0}%", "移除第 {0} 手牌": "Remove hand {0}", "第 {0} 手牌": "Hand {0}", "就这些": "That's the board", "清掉": "Clear",

  // ---- 网络和服务器提示 ----
  "连不上服务器，请检查网络后重试": "Can't connect. Check your internet and try again", "服务器暂时不可用，请稍后重试": "We're having trouble on our end. Try again in a bit", "服务器出错了，请稍后再试": "Something went wrong on our end. Try again in a bit",
  "邮箱格式不对": "That email doesn't look right", "给自己起个昵称": "Pick a username", "注册太频繁，请一小时后再试": "Too many sign-ups from here. Try again in an hour", "这个昵称不能用，换一个": "You can't use that username. Try another", "这个昵称已经有人用了，换一个": "That username is taken. Try another", "这个账号因违反社区规则已停用": "This account was banned for breaking the community rules", "这个邮箱已经注册，请直接登录": "You already have an account with this email. Log in instead", "尝试次数太多，请 10 分钟后再试": "Too many tries. Wait 10 minutes and try again", "尝试次数太多，请稍后再试": "Too many tries. Try again later", "邮箱或密码不对": "Wrong email or password",
  "暂时不能自助找回，请联系我们": "Password reset isn't available right now. Please contact us", "请求太频繁，请稍后再试": "Too many requests. Try again later", "验证码不对或已过期，请重新获取": "That code is wrong or expired. Get a new one", "请先登录": "Log in first", "昵称 30 天只能改一次，还要等 {0} 天": "You can change your username once every 30 days. {0} {0|day|days} to go", "头像图片太大或格式不支持": "That photo is too big or not a supported format", "原密码不对": "Current password is wrong", "新密码至少 8 位": "Use at least 8 characters", "密码不对": "Wrong password", "登录已过期，请重新登录": "You've been logged out. Log in again",
  "登录后才能拉黑": "Log in to block people", "拉黑对象不对": "You can't block this account", "用户不存在": "This user doesn't exist", "登录后才能发到社区": "Log in to post", "帖子编号不对，请重试": "Something went wrong. Try again", "编号冲突，请重试": "Something went wrong. Try again", "牌谱数据不完整，无法发布": "This hand is incomplete and can't be posted", "标题至少 3 个字": "Make the title at least 3 characters", "正文至少 10 个字": "Write at least 10 characters", "内容里有不能发布的词": "Your text includes something we don't allow", "“{0}”不能发布，换个说法再试。这里只讨论牌技，不能约局、留联系方式或推广。": "“{0}” isn't allowed. This is a place to talk strategy, not to set up games, share contacts or promote things.", "发得太快了，休息一会儿再发": "You're posting too fast. Take a short break",
  "这篇内容已被删除或链接不完整": "This post was deleted or the link is incomplete", "只能删除自己的帖子": "You can only delete your own posts", "只有楼主能公布后续": "Only the poster can reveal the rest", "这手牌没有投票": "This hand has no vote", "选项不对": "That's not one of the options", "投票太频繁，请稍后再试": "You're voting too fast. Try again later", "登录后才能评论": "Log in to comment", "这篇内容已被删除": "This post was deleted", "写点什么再发送": "Write something first", "对方不接收你的评论": "You can't comment on this post", "评论太频繁，请稍后再试": "You're commenting too fast. Try again later", "只能删除自己的评论": "You can only delete your own comments", "点赞对象不对": "Something went wrong. Try again", "这条内容已被删除": "This was deleted", "登录后才能举报": "Log in to report", "举报对象不对": "Something went wrong. Try again", "再多写几个字": "Write a little more", "提交太频繁，请稍后再试": "Too many submissions. Try again later", "需要管理员账号": "Admins only", "处理对象不对": "Something went wrong. Try again", "不能停用这个账号": "You can't ban this account",
  "公布了后续，来看看结果": "revealed the rest of the hand", "回复了你的评论：“{0}”": "replied to you: “{0}”", "评论了你的帖子：“{0}”": "commented on your post: “{0}”", "赞了你的评论": "liked your comment", "赞了你的帖子": "liked your post",

  // ---- 文字记牌的提示 ----
  "{0} 出现了两次": "{0} shows up twice", "{0} 是谁的牌？前面加上位置": "Whose cards are {0}? Put a position in front", "{0} 的张数不对": "{0} isn't the right number of cards", "其他人都弃牌了，后面不会再发牌。检查一下有没有漏写跟注": "Everyone else folded, so there are no more cards. Did you leave out a call?", "公共牌已经发完了": "The board is already complete", "翻牌要写三张": "The flop needs three cards", "{0} 应该只有一张": "{0} should be a single card", "“{0}”前面这手牌已经结束了": "The hand was already over before “{0}”", "{0} 在“{1}”这里还没轮到行动": "It isn't {0}'s turn at “{1}”", "{0} 面对下注，不能过牌": "{0} is facing a bet and can't check", "“{0}”太小，至少要到 {1}": "“{0}” is too small. It has to be at least {1}", "全下要写金额，或者在开头写筹码，例如“筹码200”": "Add the all-in amount, or put stacks at the top, like “stack 200”",
};
