# 端到端测试：先 npm run build，再 DATA_DIR=/tmp/pp PORT=8790 npm start，然后 python3 e2e/run.py
import base64, os, time
from playwright.sync_api import sync_playwright
B='http://localhost:8790'; O='/tmp/s2'; os.makedirs(O,exist_ok=True); S={'s':'黑桃','h':'红桃','d':'方块','c':'梅花'}; M={'width':390,'height':844}
def main():
  with sync_playwright() as pw:
    b=pw.chromium.launch(); ctx=b.new_context(locale='zh-CN',viewport=M,device_scale_factor=2,has_touch=True,permissions=['clipboard-read','clipboard-write']); p=ctx.new_page(); er=[]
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
    p.goto(B+'/new'); btn('改牌局设置').click(); p.get_by_label('每人筹码').fill('260'); btn('好',True).click(); btn('我坐 BTN').click(); btn('录我的手牌').click(); cards('Ah','Kh'); p.locator('.seat').nth(1).locator('.seat-c').click(); cards('9s'); btn('只录这张').click()
    btn('跳到CO').click(); btn('加注到 6').click(); btn('加注到 18').click(); btn('弃牌',True).click(); btn('弃牌',True).click(); btn('跟注 12').click(); cards('Kd','7c','2h'); btn('过牌',True).click(); btn('下注 20').click(); p.reload(); assert btn('跟注 20').is_visible(); ok('记到一半刷新，局面还在')
    btn('跟注 20').click(); btn('跳过').click(); btn('过牌',True).click(); btn('下注 40').click(); btn('跟注 40').click(); p.get_by_label('录入第 4 张公共牌').click(); cards('Ts'); cards('3h'); p.locator('.chip.red').click(); p.locator('.btn.call').click(); p.locator('.show button').first.click(); cards('7d','7s'); assert '三条' in p.inner_text('.show'); ok('公共牌、别人的牌都能跳过再补，自动判牌')
    btn('翻牌',True).click(); p.wait_for_timeout(200); assert '过牌' in p.inner_text('.panel'); btn('恢复').click(); p.wait_for_timeout(200); assert p.locator('.show').is_visible(); ok('点进度条回到某条街，还能恢复')
    # 滑动
    # 未登录分享 -> 注册 -> 自动接着分享
    btn('保存并分享').click(); p.wait_for_selector('.share-img img'); btn('发到社区').click(); p.wait_for_url('**/login'); p.get_by_role('button',name='去注册').click(); p.locator('input[type=email]').fill(mail); p.locator('input[type=password]').fill('password1'); p.locator('form button[type=submit]').click(); p.wait_for_selector('.share-img img'); btn('发到社区').click(); p.wait_for_url('**/p/*'); purl=p.url; ok('未登录分享，注册后自动接着分享')
    p.goto(B); p.locator('.hrow a').first.click(); btn('分享这手牌').click(); p.wait_for_timeout(900); open(f'{O}/share.png','wb').write(base64.b64decode(p.locator('.share-img img').get_attribute('src').split(',')[1])); p.keyboard.press('Escape')
    # 游客：看不到没公布的部分，投票也不解锁，楼主公布后才看到
    g=watch(b.new_context(locale='zh-CN',viewport=M,device_scale_factor=2).new_page()); raw=[]; g.on('response',lambda r: raw.append(r) if '/api/posts/' in r.url else None); g.goto(purl); g.wait_for_selector('.vote')
    hid=lambda: '260' not in g.inner_text('.phand') and '三条' not in g.inner_text('.phand') and g.locator('.stage-v').count()==0 and g.get_by_text('后面未公布').count()==1
    assert hid(); h=raw[0].json()['post']['hand']; assert h['events'][-1].get('p')!=h['heroId'] and all(c is None for x in h['players'] if x['id']!=h['heroId'] for c in x['cards']); g.locator('.vote-b button').first.click(); g.wait_for_selector('.bars'); assert hid(); ok('没公布的行动和底牌不会发给别人，投票后也一样')
    g.locator('.phand .link',has_text='回放').click(); g.wait_for_timeout(300); g.screenshot(path=f'{O}/replay.png'); g.get_by_role('button',name='关闭回放').click()
    p.goto(purl); btn('看完整的').click(); assert '−260' in p.inner_text('.phand'); btn('公布后续',True).click(); p.wait_for_timeout(500); g.reload(); g.wait_for_selector('.phand'); g.wait_for_timeout(300); assert '−260' in g.inner_text('.phand') and '三条' in g.inner_text('.phand') and '楼主' in g.inner_text('.vote'); ok('楼主公布后续，所有人看到结果')
    # 改成只公开到翻牌
    p.goto(B); p.locator('.hrow a').first.click(); btn('分享这手牌').click(); p.locator('.cuts button',has_text='翻牌').click(); p.locator('.sheet .more summary').click(); p.get_by_label('停在我行动前').uncheck(); btn('更新到社区').click(); p.wait_for_url('**/p/*'); g.reload(); g.wait_for_selector('.phand'); g.wait_for_timeout(300); assert g.locator('.st').count()==2 and g.locator('.stage .pc.m').count()==3 and g.locator('.vote').count()==0; ok('可以只公开到某条街')
    # 评论、点赞、通知
    p.goto(purl); p.wait_for_selector('textarea'); p.locator('textarea').fill('我会弃'); p.keyboard.press('Enter'); p.wait_for_timeout(600); assert p.get_by_text('我会弃').is_visible(); p.screenshot(path=f'{O}/post.png'); ok('评论')
    # 离线
    p.goto(B); p.wait_for_timeout(1500); ctx.set_offline(True); p.goto(B+'/'); assert rows()==1; ok('断网能打开并看到牌谱')
    btn('记一手').click(); p.get_by_role('link',name='极速').click(); cards('Qs','Qd'); btn('跳过').click(); btn('赢',True).click(); p.get_by_label('输赢多少').fill('55'); p.screenshot(path=f'{O}/flash.png'); btn('保存',True).click(); p.wait_for_url('**/h/*'); p.goto(B+'/'); p.wait_for_timeout(700); assert rows()==2 and '待同步' in p.inner_text('.sync'); ok('断网极速记，显示待同步'); ctx.set_offline(False); p.wait_for_timeout(1500)
    # 登录过期
    ctx.clear_cookies(); p.goto(B+'/'); p.wait_for_timeout(1200); assert rows()==2 and '登录已过期' in p.inner_text('.sync'); ok('登录过期，牌谱仍在'); login(p)
    for _ in range(3): p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    p.goto(B); p.wait_for_timeout(700); p.locator('.hrow a').first.click(); p.locator('textarea').fill('回来以后改的'); p.locator('textarea').blur(); p.wait_for_timeout(900); btn('补成完整牌谱').click(); p.wait_for_url('**/play'); assert p.locator('.hero .su-s').count()==1; ok('极速记可以补成完整牌谱'); p.goto(B); p.wait_for_timeout(600)
    # 新设备
    q=watch(b.new_context(locale='zh-CN',viewport=M).new_page()); login(q); q.goto(B); q.wait_for_timeout(900); assert rows(q)==2; q.locator('.hrow a',has_text='回来以后改的').click(); assert q.locator('textarea').input_value()=='回来以后改的'; ok('新设备登录，牌谱和修改都在')
    # 收藏、文件夹、批量管理
    q.goto(B); q.locator('.hrow a').first.click(); btn('收藏',q=q).click(); q.wait_for_timeout(300); q.goto(B); q.get_by_role('link',name='收藏',exact=True).click(); q.wait_for_timeout(200); assert rows(q)==1; q.goto(B+'/folders'); q.get_by_role('tab',name='按名字').click(); q.locator('.tile',has_text='未归类').click(); btn('管理',q=q).click(); btn('全选',q=q).click(); btn('移动',q=q).click(); q.get_by_label('文件夹名字').fill('老王家'); btn('移过去',q=q).click(); q.wait_for_timeout(300)
    q.goto(B+'/folders'); q.locator('.tile',has_text='老王家').click(); assert rows(q)==2; btn('改名',q=q).click(); q.get_by_label('文件夹名字').fill('老李家'); q.locator('.mkf button').click(); q.wait_for_timeout(300); assert q.inner_text('.bar h1')=='老李家' and rows(q)==2; ok('收藏、移动、文件夹改名')
    btn('管理',q=q).click(); btn('全选',q=q).click(); btn('删除',q=q).click(); q.wait_for_timeout(200); assert rows(q)==0; btn('撤销',q=q).click(); q.wait_for_timeout(300); assert rows(q)==2; ok('批量删除可撤销')
    btn('在这里记一手',q=q).click(); cards('9s','9h',q=q); btn('跳过',q=q).click(); btn('保存',True,q).click(); q.wait_for_url('**/h/*'); assert '老李家' in q.inner_text('.bar h1'); btn('更多',q=q).click(); btn('删除',q=q).click(); q.wait_for_timeout(1200); ok('在文件夹里记的牌自动归进去')
    # 退出
    p.goto(B+'/account'); btn('退出登录').click(); p.get_by_role('button',name='退出登录').last.click(); p.wait_for_timeout(500); p.goto(B); p.wait_for_timeout(500); assert rows()==0 and p.get_by_text('登录后可看到另外').is_visible(); ok('退出后有提示，不是凭空消失')
    # 简记
    q.goto(B+'/text'); q.locator('textarea').fill('我BTN 10♠10♥ CO加注六 我加十八 CO跟 翻牌 方块K梅花七红桃二 CO过 我下二十 CO弃'); q.wait_for_selector('.story'); assert '+21' in q.inner_text('.stage'); btn('保存',True,q).click(); q.wait_for_url('**/h/*'); ok('简记口语解析并保存')
    # 旧存档、旧账本
    o=watch(b.new_context(locale='zh-CN',viewport=M).new_page()); o.goto(B+'/icon.svg'); cd=lambda x:{'rank':x[0],'suit':x[1]}; A=lambda pl,a:{'player':pl,'action':a}
    old=[{'id':1700000000000,'date':'2026/4/20 21:03:11','potSize':50,'sbAmount':1,'bbAmount':2,'isV2Mode':True,'gameNotes':'旧笔记','players':[{'id':0,'name':'BTN','isHero':False,'knownCards':[cd('Jh'),cd('Th')]},{'id':1,'name':'Hero','isHero':True,'knownCards':[cd('Qs'),cd('Qd')]}],'history':[{'isDivider':True,'cards':[]},A('Hero','Bet 10'),A('BTN','Call 10'),{'isDivider':True,'cards':[cd('9h'),cd('8h'),cd('2c')]},A('Hero','Check'),A('BTN','Bet 15'),A('Hero','Call 15'),{'isWinLog':True,'player':'👑','action':'Hero 赢下底池: 50'}]}]
    o.evaluate("([x,l])=>{localStorage.setItem('pokerSavedGames',JSON.stringify(x));localStorage.setItem('poker_ledger_records',JSON.stringify(l))}",[old,[{'id':'1','date':'2026-04-01','sb':1,'bb':2,'buyIn':200,'cashOut':350,'profit':150,'location':'老地方','createdAt':'2026-04-01T00:00:00Z'}]]); o.goto(B); o.wait_for_timeout(800); assert rows(o)==1 and '+25' in o.inner_text('.hrow'); o.reload(); o.wait_for_timeout(500); assert rows(o)==1; o.goto(B+'/tools/ledger'); o.wait_for_timeout(500); assert o.get_by_text('老地方').count(); ok('旧牌谱和旧账本自动导入且不重复')
    for u in ['/tools/equity','/tools/tableLedger','/search','/about','/feedback','/likes','/notifications','/feed','/data']: q.goto(B+u); q.wait_for_timeout(250); assert len(q.inner_text('body'))>5,u
    # 输赢分析：只看资金记录，不受牌谱影响；筛选、换角度
    an=watch(b.new_context(locale='zh-CN',viewport=M).new_page()); an.goto(B+'/icon.svg'); an.evaluate("l=>localStorage.setItem('poker_ledger_records',JSON.stringify(l))",[{'id':str(i),'date':d,'sb':1,'bb':2,'buyIn':200,'cashOut':200+x,'profit':x,'location':l,'duration':h} for i,(d,x,l,h) in enumerate([('2026-10-01',150,'家',5),('2026-10-02',-50,'澳门',4),('2026-10-03',300,'澳门',6),('2026-08-10',-100,'家',0)])])
    an.goto(B+'/flash'); cards('Ah','Kh',q=an); btn('跳过',q=an).click(); btn('赢',True,an).click(); an.locator('.wl input').fill('999'); btn('保存',True,an).click(); an.wait_for_url('**/h/*')
    an.goto(B+'/data'); an.wait_for_selector('.total'); assert an.inner_text('.total b')=='+300',an.inner_text('.total')
    V=lambda t: an.locator('.vtabs button',has_text=t).click()
    V('地点'); assert an.locator('.hb button').count()==2 and '澳门' in an.locator('.hb button').first.inner_text() and '+250' in an.locator('.hb button').first.inner_text()
    V('时间'); btn('按月',True,an).click(); assert an.locator('.cols button').count()==3; an.locator('.cols button').first.click(); an.locator('.read button').click(); assert an.locator('.sheet .lrows li').count()==1; btn('关闭',q=an).click()
    btn('日历',True,an).click(); assert an.locator('button.cd').count()==3; btn('趋势',True,an).click(); an.locator('.plot').focus(); an.keyboard.press('Home'); assert '累计' in an.inner_text('.read'); an.mouse.move(2,2); an.reload(); an.wait_for_selector('.ax'); T=[x.replace('−','-') for x in an.locator('.ax small').all_inner_texts()]; assert T==['-100','0','100','200','300'],T; assert '最大回撤' in an.inner_text('.read') and an.locator('.dip').count()==1
    an.locator('.flt button',has_text='全部地点').click(); an.locator('.sheet li button',has_text='家').click(); btn('好',True,an).click(); assert an.inner_text('.total b')=='+50'; btn('清除筛选',q=an).click(); assert an.inner_text('.total b')=='+300'
    V('盲注'); an.reload(); an.wait_for_selector('.hb'); assert '1/2' in an.inner_text('.hb')
    ok('输赢分析只看资金记录，筛选和三种看法都对')
    # 地址不变的文件必须每次核对新版，否则上线后用户还在用旧版
    for u in ['/','/index.html','/sw.js','/about']: h=p.request.get(B+u).headers; assert h.get('cache-control')=='no-cache',(u,h)
    ok('首页每次都核对新版')
    # 反复进出记牌页：退出后“记一手”必须还能用；手机里存错的旧值也要能恢复
    k=watch(b.new_context(locale='zh-CN',viewport=M).new_page()); k.goto(B); k.evaluate("localStorage.setItem('pp_mode','\"/\"')"); k.reload()
    for i,m in enumerate(['/flash','/quick','/new','/text']*2): btn('记一手',True,k).click(); k.wait_for_selector('.mtabs',timeout=3000); k.locator(f'.mtabs a[href="{m}"]').click(); k.wait_for_url('**'+m); btn('返回',q=k).click() if i%2 else k.go_back(); k.wait_for_selector('.key[data-show=true]')
    ok('反复进出，记一手一直能用')
    p.goto(B+'/feed'); p.wait_for_selector('.key[data-mode=post][data-show=true]'); btn('发布',True).click(); btn('发起讨论').click(); p.wait_for_url(lambda u:u.endswith(('/talk','/login'))); p.go_back(); p.evaluate("localStorage.removeItem('pp_after')"); p.wait_for_timeout(500); btn('发布',True).click(); btn('分享一手牌').click(); p.wait_for_timeout(300); n=p.get_by_role('heading',name='分享哪一手？').is_visible(); p.keyboard.press('Escape'); p.locator('.tabbar a').first.click(); p.wait_for_timeout(300); assert n and p.locator('.key[data-mode=post]').count()==0; ok('社区的＋能展开，分享和讨论都能进，离开社区就收走')
    ok('其余页面都能打开'); print('页面报错:',er or '无'); assert not er; b.close()
main()
