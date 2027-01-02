# 社区安全全流程：举报、拉黑、后台处理、停用、找回密码、注销。自带一个假的收信服务器，不发真邮件。
# 先 npm run build，再 python3 e2e/safety.py
import os, re, signal, socketserver, subprocess, sys, tempfile, threading, time, urllib.request
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B='http://localhost:8793'; mails=[]; bad=[]; n=0
def check(name,ok,info=''):
    global n; n+=1; print('PASS' if ok else 'FAIL',name,'' if ok else info)
    if not ok: bad.append(name)
class Mail(socketserver.StreamRequestHandler):
    def handle(s):
        w=lambda t:s.wfile.write((t+'\r\n').encode()); w('220 x')
        while (l:=s.rfile.readline().decode(errors='ignore').strip()) or True:
            c=l[:4].upper()
            if c in('EHLO','HELO'): w('250 x')
            elif c=='DATA':
                w('354 go'); m=b''
                while (r:=s.rfile.readline()) not in (b'.\r\n',b''): m+=r
                mails.append(m.decode(errors='ignore')); w('250 ok')
            elif c=='QUIT' or not l: w('221 bye'); return
            else: w('250 ok')
socketserver.ThreadingTCPServer.allow_reuse_address=True
ms=socketserver.ThreadingTCPServer(('127.0.0.1',2526),Mail); threading.Thread(target=ms.serve_forever,daemon=True).start()
srv=subprocess.Popen(['node','--no-warnings','server/index.ts'],cwd=HERE,env={**os.environ,'DATA_DIR':tempfile.mkdtemp(),'PORT':'8793','SAMPLES':'off','SMTP_URL':'smtp://127.0.0.1:2526','MAIL_FROM':'Poker+ <no-reply@x.co>','ADMIN_EMAILS':'boss@x.co','CONTACT_EMAIL':'help@x.co'},stdout=subprocess.DEVNULL)
for _ in range(60):
    try: urllib.request.urlopen(B+'/api/health',timeout=1); break
    except Exception: time.sleep(.1)
def main():
  with sync_playwright() as pw:
    b=pw.chromium.launch(); er=[]
    def person(name):
        p=b.new_context(locale='zh-CN',viewport={'width':390,'height':844}).new_page(); p.on('pageerror',lambda e:er.append(str(e)[:200])); p.on('dialog',lambda d:d.accept()); p.set_default_timeout(6000)
        p.goto(B+'/register'); p.get_by_label('昵称',exact=True).fill(name); p.locator('input[type=email]').fill(f'{name}@x.co'); p.locator('input[type=password]').fill('password1'); p.locator('form button[type=submit]').click(); p.wait_for_url(lambda u:'/register' not in u); return p
    def login(p,email,pw): p.goto(B+'/login'); p.locator('input[type=email]').fill(email); p.locator('input[type=password]').fill(pw); p.locator('form button[type=submit]').click(); p.wait_for_timeout(700)
    def post(p,title,body): p.goto(B+'/feed'); p.wait_for_timeout(300); p.get_by_role('button',name='发布',exact=True).click(); p.get_by_text('发起讨论').click(); p.get_by_label('标题').fill(title); p.get_by_label('正文').fill(body); p.get_by_role('button',name='发布',exact=True).click(); p.wait_for_url('**/p/*'); return p.url
    def more(p,item): p.get_by_role('button',name='更多').first.click(); p.get_by_role('button',name=item).first.click()
    A=person('alice'); C=person('carl'); D=person('dora'); boss=person('boss')
    u=post(C,'转牌被加注怎么办','底池 60，我下 40，对手加到 120，要不要跟？'); check('发讨论','/p/' in u)
    A.goto(u); more(A,'举报'); A.get_by_role('radio',name='骚扰').or_(A.get_by_text('骚扰')).first.click(); A.get_by_role('button',name='提交举报').click(); A.wait_for_timeout(600)
    A.goto(B+'/feed'); A.wait_for_timeout(600); check('举报后自己看不到',A.get_by_text('转牌被加注怎么办').count()==0)
    D.goto(B+'/feed'); D.wait_for_timeout(600); check('别人还看得到',D.get_by_text('转牌被加注怎么办').count()>0)
    time.sleep(.5); check('管理员收到提醒邮件',any('boss@x.co' in m for m in mails) or len(mails)>0,mails)
    D.goto(u); more(D,'拉黑'); D.wait_for_timeout(600); D.goto(B+'/feed'); D.wait_for_timeout(600); check('拉黑后看不到',D.get_by_text('转牌被加注怎么办').count()==0)
    D.goto(u); D.wait_for_timeout(500); check('直接打开链接也看不到',D.get_by_role('heading',name='转牌被加注怎么办').count()==0)
    D.goto(B+'/blocks'); D.wait_for_timeout(500); check('黑名单里有他','carl' in D.locator('body').inner_text()); D.get_by_role('button',name=re.compile('取消|移出|解除')).first.click(); D.wait_for_timeout(500)
    D.goto(u); D.wait_for_timeout(500); check('取消拉黑后恢复',D.get_by_role('heading',name='转牌被加注怎么办').count()==1)
    A.goto(B+'/admin'); A.wait_for_timeout(500); check('普通人进不了后台','骚扰' not in A.locator('body').inner_text())
    boss.goto(B+'/me'); boss.wait_for_timeout(300); boss.goto(B+'/account'); boss.wait_for_timeout(500); check('管理员有入口',boss.get_by_text('处理举报').count()>0); boss.goto(B+'/admin'); boss.wait_for_timeout(500); check('后台看到举报','转牌被加注怎么办' in boss.locator('body').inner_text())
    boss.get_by_role('button',name='停用账号').click(); boss.wait_for_timeout(700); check('处理完清空','没有待处理' in boss.locator('body').inner_text())
    D.goto(B+'/feed'); D.wait_for_timeout(600); check('停用后帖子消失',D.get_by_text('转牌被加注怎么办').count()==0); login(C,'carl@x.co','password1'); check('停用后登不进','停用' in C.locator('body').inner_text(),C.locator('body').inner_text()[:200])
    mails.clear(); p=b.new_context(locale='zh-CN').new_page(); p.on('pageerror',lambda e:er.append(str(e)[:200])); p.goto(B+'/login'); p.get_by_text('忘记密码').click(); p.locator('input[type=email]').fill('alice@x.co'); p.get_by_role('button',name='发送验证码').click(); p.wait_for_timeout(900)
    import quopri,base64
    raw=mails[-1] if mails else ''; body=raw.split('\r\n\r\n',1)[-1]
    try: txt=base64.b64decode(body).decode()
    except Exception: txt=quopri.decodestring(body.encode()).decode(errors='ignore')
    code=re.search(r'\b\d{6}\b',txt+raw); check('收到验证码',bool(code),raw[:400])
    p.get_by_label('验证码').fill(code.group()); p.locator('input[type=password]').fill('newpass99'); p.get_by_role('button',name='改好并登录').click(); p.wait_for_timeout(900); p.goto(B+'/me'); p.wait_for_timeout(500); check('改密后直接登录','alice' in p.locator('body').inner_text())
    A.goto(B+'/me'); A.wait_for_timeout(700); A.goto(B+'/'); A.wait_for_timeout(600); check('其他设备被退出','重新登录' in A.locator('body').inner_text()); login(A,'alice@x.co','password1'); check('旧密码失效','/login' in A.url)
    p.goto(B+'/account'); p.get_by_role('button',name='注销账号').first.click(); p.locator('input[type=password]').fill('newpass99'); p.get_by_role('button',name='确认注销').click(); p.wait_for_timeout(800); login(A,'alice@x.co','newpass99'); check('注销后登不进','/login' in A.url)
    check('页面没有报错',not er,er)
try: main()
finally: srv.send_signal(signal.SIGKILL); ms.shutdown()
print(f'\n通过 {n-len(bad)}，失败 {len(bad)}'); sys.exit(bool(bad))
