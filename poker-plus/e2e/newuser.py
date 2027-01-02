# 新用户全流程：注册 → 记录 → 发帖 → 讨论，每一步都刷新，并穿插杀服务器、断网、登录过期、数据库丢失。
# 自己启动和重启服务器。先 npm run build，再 python3 e2e/newuser.py
import json, os, shutil, signal, subprocess, sys, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); APP=os.environ.get('APP_DIR',HERE); PORT='8791'; B=f'http://localhost:{PORT}'; DATA=tempfile.mkdtemp()
S={'s':'黑桃','h':'红桃','d':'方块','c':'梅花'}; M={'width':390,'height':844}; bad=[]; good=0; srv=None
def check(name,ok,info=''):
    global good
    if ok: good+=1; print('PASS',name)
    else: bad.append(name); print('FAIL',name,info)
def start():
    global srv
    srv=subprocess.Popen(['node','--no-warnings','server/index.ts'],cwd=APP,env={**os.environ,'DATA_DIR':DATA,'PORT':PORT,'SAMPLES':'off'},stdout=subprocess.DEVNULL,stderr=open('/tmp/nu.log','a'))
    for _ in range(60):
        try: urllib.request.urlopen(B+'/api/health',timeout=1); return
        except Exception: time.sleep(.1)
    raise SystemExit('服务器起不来')
def kill(): srv.send_signal(signal.SIGKILL); srv.wait()
def main():
  with sync_playwright() as pw:
    b=pw.chromium.launch(); er=[]
    def person():
        cx=b.new_context(locale='zh-CN',viewport=M,has_touch=True,permissions=['clipboard-read','clipboard-write']); p=cx.new_page(); p.on('pageerror',lambda e:er.append(f'{p.url} {str(e)[:200]}')); p.on('dialog',lambda d:d.accept()); p.set_default_timeout(6000); return cx,p
    btn=lambda p,n,e=False:p.get_by_role('button',name=n,exact=e)
    def cards(p,*cs):
        for x in cs: btn(p,S[x[1]]+x[0].replace('T','10'),True).click()
    rows=lambda p:p.locator('.hrow').count()
    def step(name,f):
        try: f()
        except Exception as e: check(name,False,str(e).split('\n')[0][:160])
    def reg(p,mail,pw='password1',go=True):
        if go: p.goto(B+'/register')
        p.locator('input[type=email]').fill(mail); p.locator('input[type=password]').fill(pw); p.locator('form button[type=submit]').click()
    def reload(p,t=500): p.reload(); p.wait_for_timeout(t)
    def server_hands(p): return p.evaluate("async()=>(await (await fetch('/api/sync',{method:'POST',headers:{'content-type':'application/json','x-poker-plus':'1'},body:'{\"since\":0,\"changes\":[]}'})).json()).changes.filter(x=>x.kind==='hand'&&!x.deleted).length")

    ca,a=person()
    # ---- 1 第一次打开
    def s():
        a.goto(B); a.wait_for_timeout(1200); check('首页能打开，空状态有引导', a.get_by_text('还没有牌谱').is_visible()); reload(a); check('空首页刷新正常', a.get_by_text('还没有牌谱').is_visible())
    step('第一次打开',s)
    def s():
        cx,p=person(); p.goto(B); p.wait_for_timeout(1500); cx.set_offline(True); p.goto(B+'/flash'); p.wait_for_timeout(500); check('只打开过一次，断网后仍能打开并记牌', p.get_by_role('group',name='公共牌').count()>0); cx.close()
    step('只打开过一次，断网后仍能打开并记牌',s)
    # ---- 2 没注册先记牌
    def s():
        a.goto(B+'/flash'); cards(a,'Ah','Kh','Kd','7c'); btn(a,'跳过').click(); a.get_by_label('一句话').fill('写到一半'); a.wait_for_timeout(150); reload(a); t=a.locator('textarea').input_value(); check('极速记填到一半刷新，牌和文字还在', t=='写到一半' and a.locator('.fl .su-h').count()==2, t)
    step('极速记填到一半刷新，牌和文字还在',s)
    def s():
        a.goto(B+'/flash'); a.wait_for_timeout(200)
        if a.locator('.fl .su-h').count()==0: cards(a,'Ah','Kh'); btn(a,'跳过').click()
        btn(a,'赢',True).click(); a.get_by_label('输赢多少').fill('120'); btn(a,'保存',True).click(); a.wait_for_url('**/h/*'); reload(a); check('保存后刷新，手牌详情还在', '+120' in a.inner_text('body')); a.locator('textarea').fill('刷新前刚写的笔记'); reload(a); check('笔记写完立刻刷新，不丢', a.locator('textarea').input_value()=='刷新前刚写的笔记')
        a.goto(B+'/flash'); a.wait_for_timeout(200); check('保存后再进极速记是空白的', a.locator('.fl .su-h').count()==0)
    step('极速记保存',s)
    def s():
        a.goto(B+'/new'); btn(a,'改牌局设置').click(); a.get_by_label('每人筹码').fill('200'); btn(a,'好',True).click(); btn(a,'我坐 BTN').click(); btn(a,'录我的手牌').click(); cards(a,'Qs','Qd'); btn(a,'跳到CO').click(); btn(a,'加注到 6').click(); reload(a); check('牌桌上记到一半刷新，局面还在', a.locator('.hero .su-s').count()==1 and a.get_by_role('button',name='跟注 6').count()>0)
        btn(a,'加注到 18').click(); btn(a,'弃牌',True).click(); btn(a,'弃牌',True).click(); btn(a,'跟注 12').click(); reload(a); cards(a,'Jd','8c','2h'); btn(a,'过牌',True).click(); btn(a,'下注 20').click(); btn(a,'跟注 20').click(); reload(a); cards(a,'Js'); btn(a,'过牌',True).click(); btn(a,'过牌',True).click(); cards(a,'3h'); btn(a,'过牌',True).click(); btn(a,'过牌',True).click(); btn(a,'我',True).click(); reload(a); check('选完赢家刷新，结果还在', '+41' in a.inner_text('.end'), a.inner_text('.end')[:80]); btn(a,'只保存').click(); a.wait_for_url('**/h/*'); a.goto(B); a.wait_for_timeout(300); check('没注册时两手牌都在', rows(a)==2, rows(a))
    step('全量记牌',s)
    # ---- 3 注册
    def s():
        a.goto(B+'/register'); a.locator('input[type=email]').fill('new@x.co'); a.locator('input[type=password]').fill('short1'); a.locator('form button[type=submit]').click(); a.wait_for_timeout(200); check('密码太短有提示', a.get_by_text('至少 8 位').count()>0)
        # 注册请求一返回就刷新，正好卡在“把本机牌谱归到账号”之前
        a.locator('input[type=password]').fill('password1')
        with a.expect_response('**/api/register'): a.locator('form button[type=submit]').click()
        a.reload(); a.wait_for_timeout(1500); a.goto(B); a.wait_for_timeout(1200); check('点完注册立刻刷新：已登录，两手牌都在', rows(a)==2 and '已同步' in a.inner_text('.sync'), (rows(a),a.inner_text('.sync'))); check('两手牌都已备份到服务器', server_hands(a)==2, server_hands(a))
    step('注册',s)
    def s():
        # 旧标签页在注册前就开着，还以为没登录
        cx,p=person(); p.goto(B); p2=cx.new_page(); p2.goto(B); reg(p,'tabs@x.co'); p.wait_for_timeout(1000); btn(p2,'记一手').click(); cards(p2,'9s','9h'); btn(p2,'跳过').click(); btn(p2,'保存',True).click(); p2.wait_for_timeout(500); p.goto(B); p.wait_for_timeout(1200); check('两个标签页，另一页记的牌不会消失', rows(p)==1 and server_hands(p)==1, rows(p)); cx.close()
    step('两个标签页，另一页记的牌不会消失',s)
    def s():
        cx,p=person(); reg(p,'new@x.co'); p.wait_for_timeout(600); check('邮箱重复有提示', p.get_by_text('已经注册').count()>0); ok=0
        for i in range(12):
            r=cx.request.post(B+'/api/register',headers={'x-poker-plus':'1'},data={'email':f'g{i}@x.co','password':'password1','nick':f'同桌{i}号'}); ok+=r.status==200
        check('一桌人用同一个 WiFi 连续注册不会被拦', ok==12, f'只成功 {ok} 个'); cx.close()
    step('同一 WiFi 注册',s)
    # ---- 4 发帖
    url=[None]
    def s():
        a.goto(B); a.wait_for_timeout(500); a.locator('.hrow a').first.click(); btn(a,'分享这手牌').click(); a.wait_for_selector('.share-img img'); check('自动写好标题', len(a.get_by_label('标题').input_value())>8); btn(a,'不要标题').click(); check('可以不要标题，也能再生成', a.get_by_label('标题').input_value()=='' and btn(a,'自动生成').count()==1); a.locator('.cuts button',has_text='翻牌').click(); btn(a,'发到社区').dblclick(); a.wait_for_url('**/p/*'); url[0]=a.url; reload(a); check('发帖后刷新，帖子还在', a.locator('.vote').count()==1)
        a.goto(B+'/feed'); a.wait_for_selector('.cover'); check('连点两下只发一篇', a.locator('article').count()==1, a.locator('article').count()); reload(a,800); check('社区刷新正常', a.locator('article').count()==1)
    step('发帖',s)
    def s():
        a.goto(B+'/talk'); a.locator('input').first.fill('第一次来，大家好'); a.locator('textarea').fill('想问问线下局翻前应该打多紧？'); reload(a); check('讨论写到一半刷新，内容还在', a.locator('textarea').input_value().startswith('想问问')); btn(a,'发布').click(); a.wait_for_timeout(800); a.goto(B+'/feed'); a.wait_for_timeout(700); check('讨论发布成功', a.locator('article').count()==2)
        a.goto(B+'/talk'); a.wait_for_timeout(200); a.locator('input').first.fill('这手牌我以为稳赢'); a.locator('textarea').fill('结果河牌被反超了，大家怎么看？'); btn(a,'发布').click(); a.wait_for_timeout(600); t=a.inner_text('body'); check('被关键词拦住时，说清楚是哪个词', a.url.endswith('/talk') and '“稳赢”' in t, t[-90:]); a.evaluate("localStorage.removeItem('pp_talk')")
    step('发起讨论',s)
    # ---- 5 朋友点链接进来：投票 → 写评论 → 被要求注册 → 回来接着发
    cc,c=person()
    def s():
        c.goto(url[0]); c.wait_for_selector('.vote-b'); c.locator('.vote-b button').first.click(); c.wait_for_selector('.bars'); reload(c); check('游客投票后刷新，票还在', c.locator('.bars .mine').count()==1)
        c.locator('textarea').fill('我会过牌控池，你呢'); btn(c,'发送').click(); c.wait_for_timeout(400); btn(c,'注册').click(); c.wait_for_timeout(300); reload(c,300); reg(c,'friend@x.co',go=False); c.wait_for_timeout(1500); check('注册完回到原来那篇帖子', c.url==url[0], c.url)
        if c.url!=url[0]: c.goto(url[0]); c.wait_for_timeout(600)
        t=c.locator('textarea').input_value(); check('刚才写的评论还在', t=='我会过牌控池，你呢', t); check('注册后还认得刚才投的票，不能重复投', c.locator('.bars .mine').count()==1 and c.locator('.vote-b').count()==0)
        c.locator('textarea').fill('我会过牌控池，你呢'); btn(c,'发送').dblclick(); c.wait_for_timeout(900); reload(c,800); check('评论后刷新还在，而且只有一条', c.get_by_text('1 条评论',exact=True).count()==1); check('发出后输入框是空的', c.locator('textarea').input_value()=='')
    step('朋友从链接进来参与讨论',s)
    def s():
        a.goto(B+'/feed'); a.wait_for_timeout(900); check('楼主收到通知红点', a.locator('.feed-h .dot').count()==1); a.goto(B+'/notifications'); a.wait_for_timeout(700); check('通知列表里有这条评论', a.get_by_text('我会过牌控池').count()>0); reload(a,700)
        a.goto(url[0]); a.wait_for_timeout(700); a.get_by_text('回复',exact=True).first.click(); a.locator('textarea').fill('我当时下了 20'); btn(a,'发送').click(); a.wait_for_timeout(700); reload(c,800); check('对方刷新后看到回复', c.get_by_text('我当时下了 20').count()==1); c.locator('.cmt button[aria-label^=点赞]').click(); c.wait_for_timeout(500); reload(c,800); check('点赞后刷新还在', c.locator('.cmt button[aria-label^=点赞]').get_attribute('aria-pressed')=='true')
    step('来回讨论',s)
    # ---- 6 服务器突然被杀，再起来
    def s():
        kill(); c.locator('textarea').fill('服务器挂了也别丢我的字'); btn(c,'发送').click(); c.wait_for_timeout(800); check('服务器不在时发送失败，文字保留', c.locator('textarea').input_value()=='服务器挂了也别丢我的字')
        a.goto(B+'/') ; a.wait_for_timeout(700); check('服务器不在时，自己的牌谱照样能看', rows(a)==2, rows(a)); a.goto(B+'/flash'); cards(a,'5s','5h'); btn(a,'跳过').click(); btn(a,'保存',True).click(); a.wait_for_url('**/h/*')
        start(); btn(c,'发送').click(); c.wait_for_timeout(900); reload(c,800); check('服务器重启后接着发，登录和评论都在', c.get_by_text('服务器挂了也别丢我的字').count()==1 and c.get_by_text('3 条评论',exact=True).count()==1); a.goto(B); a.wait_for_timeout(1500); check('重启前记的牌自动补传', rows(a)==3 and server_hands(a)==3,(rows(a),server_hands(a)))
    step('服务器被杀后恢复',s)
    # ---- 7 登录过期时评论
    def s():
        cc.clear_cookies(); c.goto(url[0]); c.wait_for_timeout(800); c.locator('textarea').fill('过期了也能接着发'); btn(c,'发送').click(); c.wait_for_timeout(700); m=btn(c,'登录'); check('登录过期时评论，直接引导重新登录', m.count()==1); 
        if m.count(): m.click()
        else: c.goto(B+'/login')
        c.wait_for_timeout(300); c.locator('input[type=email]').fill('friend@x.co'); c.locator('input[type=password]').fill('password1'); c.locator('form button[type=submit]').click(); c.wait_for_timeout(1200); check('重新登录后回到帖子，字还在', c.url==url[0] and c.locator('textarea').input_value()=='过期了也能接着发', c.url)
    step('登录过期时评论',s)
    # ---- 8 改公开范围、公布后续
    def s():
        a.goto(B); a.wait_for_timeout(500); a.locator('.hrow a').nth(1).click(); btn(a,'分享这手牌').click(); a.wait_for_selector('.share-img img'); a.locator('.cuts button',has_text='转牌').click(); btn(a,'更新到社区').click(); a.wait_for_url('**/p/*'); c.goto(url[0]); c.wait_for_timeout(800); check('楼主换了提问的街，旧票清空、可以重新投', c.locator('.vote-b').count()==1); c.locator('.vote-b button').first.click(); c.wait_for_timeout(500)
        a.goto(url[0]); btn(a,'公布后续',True).click(); a.wait_for_timeout(600); reload(a,700); reload(c,800); check('公布后双方刷新都看到结果', '+41' in a.inner_text('.phand') and '+41' in c.inner_text('.phand')); c.goto(B+'/notifications'); c.wait_for_timeout(700); check('参与者收到公布通知', c.get_by_text('公布了后续').count()>0)
    step('公布后续',s)
    # ---- 9 从帖子返回社区
    def s():
        for i in range(14): ca.request.post(B+'/api/posts',headers={'x-poker-plus':'1'},data={'id':f'fill-post-{i}','title':f'讨论第 {i} 篇','body':'填充内容填充内容填充内容'})
        a.goto(B+'/feed'); a.wait_for_selector('article'); a.wait_for_timeout(500); a.evaluate('scrollTo(0,900)'); a.wait_for_timeout(300); y=a.evaluate('scrollY'); a.evaluate("[...document.querySelectorAll('article>a')].find(e=>{const r=e.getBoundingClientRect();return r.top>120&&r.top<500}).click()"); a.wait_for_url('**/p/*'); a.wait_for_timeout(500); btn(a,'返回').click(); a.wait_for_timeout(900); y2=a.evaluate('scrollY'); check('看完帖子返回，社区停在原来的位置', y>300 and abs(y-y2)<80,(y,y2))
    step('看完帖子返回',s)
    def s():
        a.goto(B+'/feed'); a.wait_for_selector('article'); a.wait_for_timeout(300); a.goto(B+'/u/'+a.evaluate("JSON.parse(localStorage.pp_user).id")); a.wait_for_timeout(500); a.locator('article a',has_text='填充内容').first.click(); a.wait_for_url('**/p/*'); a.get_by_role('button',name='更多').click(); btn(a,'编辑文字').click(); a.wait_for_url('**/edit/*'); a.locator('textarea').fill('填充内容改到一半的正文内容'); reload(a,900); check('编辑帖子到一半刷新，改动还在', a.locator('textarea').count()==1 and '改到一半' in a.locator('textarea').input_value(), a.url); btn(a,'保存').click(); a.wait_for_timeout(700); reload(a,700); check('保存后回到帖子，刷新仍是新内容', '/p/' in a.url and a.get_by_text('改到一半').count()==1, a.url)
    step('编辑帖子时刷新',s)

    # ---- 工具页：填到一半刷新、记账、算胜率
    def s():
        a.goto(B+'/tools/tableLedger'); btn(a,'改设置').click(); btn(a,'2',True).click(); btn(a,'好',True).click()
        for i,(h,x) in enumerate([('2','250'),('1','50')]): r=a.locator('.tp').nth(i); r.locator('.step input').fill(h); r.locator('.tp-c input').fill(x)
        reload(a); check('牌桌记账刷新还在，转账算对', '玩家2' in a.inner_text('.pays') and '¥50' in a.inner_text('.pays')); a.locator('.tp-c input').first.fill('240'); check('筹码对不上会提示差多少', a.get_by_text('少了 10 码').count()==1)
        a.goto(B+'/tools/ledger'); btn(a,'记一场').click(); a.get_by_label('买入').fill('200'); btn(a,'保存',True).click(); check('少填会说明缺什么', a.get_by_text('填一下离桌金额').count()==1)
        a.get_by_label('离桌').fill('350'); a.get_by_label('小盲').fill('1'); a.get_by_label('大盲',exact=True).fill('2'); btn(a,'保存',True).click(); a.wait_for_timeout(900); reload(a); check('资金记录刷新还在', '+150' in a.inner_text('.lrows'))
        a.locator('.lrows button').first.click(); btn(a,'删除这一场').click(); btn(a,'撤销',True).click(); a.wait_for_timeout(300); check('删掉一场能撤销', '+150' in a.inner_text('.lrows'))
        a.goto(B+'/tools/equity'); a.locator('.eq-c').first.click(); cards(a,'Ah','Ad','Kh','Kd'); a.wait_for_selector('.eq-w.lead'); w=float(a.locator('.eq-w').first.inner_text().replace('%','').strip()); check('AA 对 KK 胜率在 80 到 84 之间', 79<w<84.5)
    step('工具页',s)
    # ---- 10 每个地址直接刷新
    def s():
        paths=['/','/flash','/new','/quick','/text','/folders','/folder/star','/folder/n/','/feed','/talk','/search','/notifications','/me','/account','/find','/likes','/about','/feedback','/data','/tools','/tools/ledger','/tools/tableLedger','/tools/equity',url[0][len(B):]]; wrong=[]
        for u in paths:
            a.goto(B+u); reload(a,250)
            if a.evaluate('location.pathname')!=u or len(a.inner_text('body'))<4: wrong.append(u)
        check(f'{len(paths)} 个页面逐个刷新都停在原页', not wrong, wrong)
        small=set()
        for u in ['/register','/login','/talk','/search','/feedback','/flash','/new','/quick','/tools/tableLedger',url[0][len(B):]]:
            a.goto(B+u); a.wait_for_timeout(250); n=a.evaluate("[...document.querySelectorAll('input:not([type=checkbox]):not([type=file]),textarea,select')].filter(e=>parseFloat(getComputedStyle(e).fontSize)<16).length"); n and small.add(f'{u}:{n}')
        check('输入框字号都不小于 16，iPhone 点了不会放大页面', not small, small)
    step('逐页刷新',s)
    # ---- 11 换手机、退出再登录
    def s():
        cx,p=person(); p.goto(B+'/login'); p.locator('input[type=email]').fill('new@x.co'); p.locator('input[type=password]').fill('password1'); p.locator('form button[type=submit]').click(); p.wait_for_timeout(1200); p.goto(B); p.wait_for_timeout(900); check('换手机登录，三手牌都在', rows(p)==3, rows(p)); cx.close()
        a.goto(B+'/account'); btn(a,'退出登录').click(); btn(a,'退出登录').last.click(); a.wait_for_timeout(500); reload(a); a.goto(B+'/login'); a.locator('input[type=email]').fill('new@x.co'); a.locator('input[type=password]').fill('password1'); a.locator('form button[type=submit]').click(); a.wait_for_timeout(1200); a.goto(B); a.wait_for_timeout(700); check('退出、刷新、再登录，牌都在', rows(a)==3, rows(a))
    step('换手机、退出再登录',s)
    # ---- 12 最坏情况：服务器数据全没了（没挂持久化卷就重新部署）
    def s():
        global DATA
        kill(); DATA=tempfile.mkdtemp(); start(); a.goto(B); a.wait_for_timeout(1000); check('服务器数据丢失后，本机牌谱仍在', rows(a)==3, rows(a)); reg(a,'new@x.co'); a.wait_for_timeout(1500); a.goto(B); a.wait_for_timeout(1000); check('用同一邮箱重新注册，牌谱自动恢复并重新备份', rows(a)==3 and server_hands(a)==3,(rows(a),server_hands(a)))
    step('服务器数据丢失',s)
    check('全程没有页面报错', not er, er[:3]); b.close()
start()
try: main()
finally: kill()
print(f'\n通过 {good}，失败 {len(bad)}'); [print(' -',x) for x in bad]; sys.exit(bool(bad))
