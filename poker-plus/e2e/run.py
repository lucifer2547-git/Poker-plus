# 端到端测试：先 npm run build，再 DATA_DIR=/tmp/pp PORT=8790 npm start，然后 python3 e2e/run.py
import base64, os, time
from playwright.sync_api import sync_playwright
B='http://localhost:8790'; O='/tmp/s2'; os.makedirs(O,exist_ok=True); S={'s':'黑桃','h':'红桃','d':'方块','c':'梅花'}; M={'width':390,'height':844}
def main():
  with sync_playwright() as pw:
    b=pw.chromium.launch(); ctx=b.new_context(viewport=M,device_scale_factor=2,has_touch=True,permissions=['clipboard-read','clipboard-write']); p=ctx.new_page(); er=[]
    def watch(q): q.on('pageerror',lambda e:er.append(str(e)[:300])); q.on('dialog',lambda d:d.accept()); return q
    watch(p); mail=f'u{int(time.time())}@x.co'
    def btn(n,e=False,q=p): return q.get_by_role('button',name=n,exact=e)
    def cards(*cs,q=p):
        for x in cs: btn(S[x[1]]+x[0].replace('T','10'),True,q).click()
    rows=lambda q=p:q.locator('.hrow').count()
    def login(q,reg=False):
        q.goto(B+('/register' if reg else '/login')); q.locator('input[type=email]').fill(mail); q.locator('input[type=password]').fill('password1'); q.locator('form button[type=submit]').click(); q.wait_for_timeout(1200)
    def ok(t): print('PASS',t)
    # 全量：记到一半刷新；补录弃牌的人；公共牌先跳过再补
    p.goto(B+'/new'); p.get_by_label('每人筹码').fill('260'); btn('进桌').click(); btn('录我的手牌').click(); cards('Ah','Kh'); p.locator('.seat').nth(1).locator('.seat-c').click(); cards('9s'); btn('只录这张').click()
    btn('跳到CO').click(); btn('加注到 6').click(); btn('加注到 18').click(); btn('弃牌',True).click(); btn('弃牌',True).click(); btn('跟注 12').click(); cards('Kd','7c','2h'); btn('过牌',True).click(); btn('下注 20').click(); p.reload(); assert p.get_by_text('要跟 20').is_visible(); ok('记到一半刷新，局面还在')
    btn('跟注 20').click(); btn('不录，继续').click(); btn('过牌',True).click(); btn('下注 40').click(); btn('跟注 40').click(); p.get_by_label('录入第 4 张公共牌').click(); cards('Ts'); cards('3h'); p.locator('.chip.red').click(); p.locator('.btn.call').click(); p.locator('.show button').first.click(); cards('7d','7s'); assert '三条' in p.inner_text('.show'); ok('公共牌、别人的牌都能跳过再补，自动判牌')
    btn('翻牌',True).click(); p.wait_for_timeout(200); assert '过牌' in p.inner_text('.panel'); btn('恢复').click(); p.wait_for_timeout(200); assert p.locator('.show').is_visible(); ok('点进度条回到某条街，还能恢复')
    # 滑动
    # 未登录分享 -> 注册 -> 自动接着分享
    btn('保存并分享').click(); p.wait_for_selector('.share-img img'); btn('发到社区').click(); p.wait_for_url('**/login'); p.get_by_text('立即注册').click(); p.locator('input[type=email]').fill(mail); p.locator('input[type=password]').fill('password1'); p.locator('form button[type=submit]').click(); p.wait_for_selector('.share-img img'); btn('发到社区').click(); p.wait_for_url('**/p/*'); purl=p.url; ok('未登录分享，注册后自动接着分享')
    p.goto(B); p.locator('.hrow').first.click(); btn('分享这手牌').click(); p.wait_for_timeout(900); open(f'{O}/share.png','wb').write(base64.b64decode(p.locator('.share-img img').get_attribute('src').split(',')[1])); p.keyboard.press('Escape')
    # 游客
    g=watch(b.new_context(viewport=M,device_scale_factor=2).new_page()); g.goto(purl); g.wait_for_selector('.vote'); t=g.inner_text('.phand'); assert '-260' not in t and '−260' not in t and '三条' not in t and g.locator('.fsum-v').count()==0; g.locator('.vote-b button').first.click(); g.wait_for_selector('.bars'); assert '−260' in g.inner_text('.phand'); ok('游客看不到结果，投票后解锁'); g.get_by_text('播放复盘动画').click(); g.wait_for_timeout(300); g.screenshot(path=f'{O}/replay.png'); g.get_by_text('✕').click()
    # 评论、点赞、通知
    p.goto(purl); p.wait_for_selector('textarea'); p.locator('textarea').fill('我会弃'); p.keyboard.press('Enter'); p.wait_for_timeout(600); assert p.get_by_text('我会弃').is_visible(); p.screenshot(path=f'{O}/post.png'); ok('评论')
    # 离线
    p.goto(B); p.wait_for_timeout(1500); ctx.set_offline(True); p.goto(B+'/'); assert rows()==1; ok('断网能打开并看到牌谱')
    p.get_by_role('link',name='极速记').click(); cards('Qs','Qd'); btn('先不录').click(); btn('赢',True).click(); p.get_by_label('输赢多少').fill('55'); p.screenshot(path=f'{O}/flash.png'); btn('保存',True).click(); p.wait_for_url('**/h/*'); p.goto(B+'/'); p.wait_for_timeout(700); assert rows()==2 and '待同步' in p.inner_text('.sync'); ok('断网极速记，显示待同步'); ctx.set_offline(False); p.wait_for_timeout(1500)
    # 登录过期
    ctx.clear_cookies(); p.goto(B+'/'); p.wait_for_timeout(1200); assert rows()==2 and '登录已过期' in p.inner_text('.sync'); ok('登录过期，牌谱仍在'); login(p)
    for _ in range(3): p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    p.goto(B); p.wait_for_timeout(700); p.locator('.hrow',has_text='极速').click(); p.locator('textarea').fill('回来以后改的'); p.locator('textarea').blur(); p.wait_for_timeout(900); btn('补成完整牌谱').click(); p.wait_for_url('**/play'); assert p.locator('.hero .su-s').count()==1; ok('极速记可以补成完整牌谱'); p.goto(B); p.wait_for_timeout(600)
    # 新设备
    q=watch(b.new_context(viewport=M).new_page()); login(q); q.goto(B); q.wait_for_timeout(900); assert rows(q)==2; q.locator('.hrow',has_text='极速').click(); assert q.locator('textarea').input_value()=='回来以后改的'; ok('新设备登录，牌谱和修改都在')
    # 退出
    p.goto(B+'/me'); btn('退出登录').click(); p.get_by_role('button',name='退出登录').last.click(); p.wait_for_timeout(500); p.goto(B); p.wait_for_timeout(500); assert rows()==0 and p.get_by_text('手牌属于已退出的账号').is_visible(); ok('退出后有提示，不是凭空消失')
    # 简记
    q.goto(B+'/text'); q.locator('textarea').fill('我BTN 10♠10♥ CO加注六 我加十八 CO跟 翻牌 方块K梅花七红桃二 CO过 我下二十 CO弃'); q.wait_for_selector('.cols'); assert '+21' in q.inner_text('.tx-h'); btn('只保存',True,q).click(); q.wait_for_url('**/h/*'); ok('简记口语解析并保存')
    # 旧存档、旧账本
    o=watch(b.new_context(viewport=M).new_page()); o.goto(B+'/icon.svg'); cd=lambda x:{'rank':x[0],'suit':x[1]}; A=lambda pl,a:{'player':pl,'action':a}
    old=[{'id':1700000000000,'date':'2026/4/20 21:03:11','potSize':50,'sbAmount':1,'bbAmount':2,'isV2Mode':True,'gameNotes':'旧笔记','players':[{'id':0,'name':'BTN','isHero':False,'knownCards':[cd('Jh'),cd('Th')]},{'id':1,'name':'Hero','isHero':True,'knownCards':[cd('Qs'),cd('Qd')]}],'history':[{'isDivider':True,'cards':[]},A('Hero','Bet 10'),A('BTN','Call 10'),{'isDivider':True,'cards':[cd('9h'),cd('8h'),cd('2c')]},A('Hero','Check'),A('BTN','Bet 15'),A('Hero','Call 15'),{'isWinLog':True,'player':'👑','action':'Hero 赢下底池: 50'}]}]
    o.evaluate("([x,l])=>{localStorage.setItem('pokerSavedGames',JSON.stringify(x));localStorage.setItem('poker_ledger_records',JSON.stringify(l))}",[old,[{'id':'1','date':'2026-04-01','sb':1,'bb':2,'buyIn':200,'cashOut':350,'profit':150,'location':'老地方','createdAt':'2026-04-01T00:00:00Z'}]]); o.goto(B); o.wait_for_timeout(800); assert rows(o)==1 and '+25' in o.inner_text('.hrow'); o.reload(); o.wait_for_timeout(500); assert rows(o)==1; o.goto(B+'/tools/ledger'); o.wait_for_timeout(500); assert o.get_by_text('老地方').count(); ok('旧牌谱和旧账本自动导入且不重复')
    for u in ['/tools/equity','/tools/tableLedger','/search','/about','/feedback','/likes','/notifications','/feed','/data']: q.goto(B+u); q.wait_for_timeout(250); assert len(q.inner_text('body'))>5,u
    ok('其余页面都能打开'); print('页面报错:',er or '无'); assert not er; b.close()
main()
