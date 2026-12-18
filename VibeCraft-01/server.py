#!/usr/bin/env python3
"""Hoopaad: read-only architecture viewer. No Docker write operations."""
import local_features as features
import resource_usage
import bcrypt,gzip,hashlib,hmac,html,json,os,re,secrets,subprocess,threading,time
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from http.cookies import SimpleCookie
from urllib.parse import urlsplit,parse_qs
from datetime import datetime,timezone

ROOT=Path(__file__).resolve().parent
DATA_DIR=Path(os.environ.get('HOOPAAD_DATA_DIR',str(ROOT/'local'))).resolve()
CONFIG=json.loads((DATA_DIR/'config.json').read_text())
PASSWORD_HASH=(DATA_DIR/'admin.bcrypt').read_bytes().strip()
SESSION_KEY=(DATA_DIR/'session.key').read_bytes()
PUBLIC_ORIGIN=CONFIG['public_origin']
COOKIE=CONFIG.get('session_cookie','__Secure-hoopaad')
CSRF_COOKIE=CONFIG.get('csrf_cookie','__Secure-hoopaad_form')
TTL=12*3600
USER_UNITS=CONFIG.get('user_units',[])
SYSTEM_UNITS=CONFIG.get('system_units',[])
lock=threading.Lock()
snapshot={'docker':None,'host':None,'collected_at':None}
resource_snapshot={}
assets={name:(ROOT/name).read_bytes() for name in ('index.html','app.js','favicon.svg')}
architecture=Path(CONFIG.get('architecture_file','architecture.svg'))
if not architecture.is_absolute(): architecture=DATA_DIR/architecture
assets['architecture.svg']=architecture.read_bytes()
architecture_gzip=gzip.compress(assets['architecture.svg'],compresslevel=5)
if CONFIG.get('favicon_file'):
    assets['favicon.svg']=(DATA_DIR/CONFIG['favicon_file']).read_bytes()
for kind,key in [('favicon.ico','favicon_ico_file'),('apple-touch-icon.png','apple_touch_file')]:
    if CONFIG.get(key): assets[kind]=(DATA_DIR/CONFIG[key]).read_bytes()
assets['index.html']=assets['index.html'].replace(b'Hoopaad',html.escape(CONFIG.get('instance_name','VibeCraft')).encode())
assets['panel.js']=(ROOT/'panel.js').read_bytes()
ICON_LINKS=('<link rel="icon" sizes="16x16 32x32" href="/rnd/favicon.ico">' if 'favicon.ico' in assets else '')+('<link rel="apple-touch-icon" href="/rnd/apple-touch-icon.png">' if 'apple-touch-icon.png' in assets else '')
assets['index.html']=assets['index.html'].replace(b'</title>',b'</title>'+ICON_LINKS.encode(),1)
REVISION=os.environ.get('HOOPAAD_REVISION','unmanaged')
def local_update_status():
    state=features.update_status(DATA_DIR)
    state['running_revision']=REVISION
    try:
        state['dirty']=bool(command(['git','-C',str(ROOT),'status','--porcelain','--untracked-files=no']))
        clone=CONFIG.get('source_clone')
        if not clone: return state
        source=features.provenance({'repositories':[{'name':'Hoopaad','path':clone}]})
        state['source_url']=source[0].get('origin') if source else None
        state['local_revision']=command(['git','-C',clone,'rev-parse','HEAD']).strip()
        state['available_revision']=command(['git','-C',clone,'rev-parse','origin/main']).strip()
        fetch=Path(clone)/'.git/FETCH_HEAD'
        if fetch.exists():state['last_sync']=fetch.stat().st_mtime
    except Exception: pass
    return state

def now():
    return datetime.now(timezone.utc).isoformat()
def command(args,timeout=8):
    return subprocess.run(args,capture_output=True,text=True,timeout=timeout,check=True).stdout
def read_docker():
    fmt='{"name":{{json .Names}},"state":{{json .State}},"status":{{json .Status}},"project":{{json (.Label "com.docker.compose.project")}},"service":{{json (.Label "com.docker.compose.service")}}}'
    result=[]
    for line in command(['/usr/bin/docker','ps','-a','--format',fmt]).splitlines():
        row=json.loads(line)
        s=row['status']
        match=re.search(r'\((healthy|unhealthy|health: starting)\)',s)
        row['health']=match.group(1).replace('health: ','') if match else 'not_reported'
        result.append(row)
    return sorted(result,key=lambda r:r['name'])
def read_host():
    result=[]
    for scope,names in [('user',USER_UNITS),('system',SYSTEM_UNITS)]:
        if CONFIG.get('discover_active_units'):
            try:
                listed=command(['/usr/bin/systemctl']+(['--user'] if scope=='user' else [])+['list-units','--type=service','--state=active','--no-legend','--plain','--no-pager'])
                names=sorted(set(names)|{l.split()[0].removesuffix('.service') for l in listed.splitlines() if l.strip() and l.split()[0].endswith('.service')})
            except Exception: pass
        if not names: continue
        cmd=['/usr/bin/systemctl']+(['--user'] if scope=='user' else [])+['show','--no-pager','--property=Id,LoadState,ActiveState,SubState']+[n+'.service' for n in names]
        blocks=command(cmd).strip().split('\n\n')
        byname={}
        for block in blocks:
            d=dict(line.split('=',1) for line in block.splitlines() if '=' in line)
            if 'Id' in d: byname[d['Id'].removesuffix('.service')]=d
        for name in names:
            d=byname.get(name,{})
            result.append({'name':name,'scope':scope,'state':d.get('ActiveState','unknown') if d.get('LoadState')=='loaded' else 'unknown','substate':d.get('SubState','unknown'),'load_state':d.get('LoadState','unknown')})
    return result
def collect():
    global snapshot
    while True:
        t=now()
        try: d=read_docker()
        except Exception as e:
            d=None
            print('Docker collection failed:',type(e).__name__,flush=True)
        try: u=read_host()
        except Exception as e:
            u=None
            print('systemd collection failed:',type(e).__name__,flush=True)
        try: extra={'connections':features.connections(CONFIG),'provenance':features.provenance(CONFIG)}
        except Exception: extra={}
        with lock:
            snapshot={'docker':d,'host':u,'collected_at':t,**extra}
        time.sleep(10)
def collect_resources():
    global resource_snapshot
    while True:
        t=now()
        try: resources=features.resources(CONFIG)
        except Exception: resources={}
        try: rows=resource_usage.sample(CONFIG)
        except Exception as e:
            rows=[]
            print('Resource attribution failed:',type(e).__name__,flush=True)
        with lock:
            resource_snapshot={'resources':resources,'resource_usage':rows,'resource_collected_at':t}
        time.sleep(4)

def issue_session():
    body=str(int(time.time())+TTL)+'.'+secrets.token_urlsafe(24)
    return body+'.'+hmac.new(SESSION_KEY,body.encode(),hashlib.sha256).hexdigest()
def valid_session(value):
    try:
        expiry,nonce,sig=value.split('.')
        body=expiry+'.'+nonce
        return int(expiry)>time.time() and hmac.compare_digest(sig,hmac.new(SESSION_KEY,body.encode(),hashlib.sha256).hexdigest())
    except (ValueError,TypeError):
        return False
LOGIN='''<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hoopaad — ورود</title><link rel="icon" href="/rnd/favicon.svg"><style>@font-face{font-family:Vazirmatn;src:url('/rnd/fonts/Vazirmatn.woff2') format('woff2');font-style:normal;font-weight:100 900;font-display:swap;unicode-range:U+0600-06FF,U+0750-077F,U+0870-089F,U+08A0-08FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFF}@font-face{font-family:Comfortaa;src:url('/rnd/fonts/Comfortaa.ttf') format('truetype');font-style:normal;font-weight:300 700;font-display:swap}*{box-sizing:border-box}body{margin:0;background:#f5f7fa;color:#142038;font:16px Vazirmatn,Comfortaa,system-ui,sans-serif;display:grid;place-items:center;min-height:100dvh;padding:24px}main{width:min(100%,390px);background:white;border:1px solid #d5dce5;border-radius:20px;padding:32px}h1{font-size:30px;margin:12px 0 4px;direction:ltr;text-align:center}p{text-align:center;color:#536174;font-size:14px;margin:0 0 26px}label{display:block;font-size:13px;margin:14px 0 5px}input,button{width:100%;padding:14px;border:1px solid #d5dce5;border-radius:9px;font:inherit;direction:ltr}button{margin-top:20px;background:#142038;color:white;border:0;cursor:pointer}img{display:block;margin:auto}.error{color:#b91c1c;margin-top:12px}</style><main><img src="/rnd/favicon.svg" width="56" height="56" alt=""><h1>Hoopaad</h1><p>نمای معماری و پایش زیرساخت</p><form method="post" action="/rnd/login"><input type="hidden" name="csrf" value="{csrf}"><label>نام کاربری</label><input name="username" autocomplete="username" required><label>رمز عبور</label><input type="password" name="password" autocomplete="current-password" required><button>ورود به نقشه زنده</button></form>{error}</main></html>'''
CSP="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'"
class Handler(BaseHTTPRequestHandler):
    server_version='Hoopaad/0.1.0'
    sys_version=''
    def setup(self):
        super().setup()
        self.connection.settimeout(10)
    def form_cookie(self):
        try:
            c=SimpleCookie(self.headers.get('Cookie',''))
            v=c[CSRF_COOKIE].value if CSRF_COOKIE in c else ''
            return v if re.fullmatch(r'[A-Za-z0-9_-]{43}',v) else ''
        except Exception: return ''
    def authenticated(self):
        try:
            c=SimpleCookie(self.headers.get('Cookie',''))
            return COOKIE in c and valid_session(c[COOKIE].value)
        except Exception: return False
    def send(self,status,data=b'',kind='text/plain; charset=utf-8',extra=None):
        self.send_response(status)
        self.send_header('Content-Type',kind)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store, private')
        self.send_header('X-Hoopaad-Revision',REVISION)
        self.send_header('Content-Security-Policy',CSP)
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Referrer-Policy','same-origin')
        for k,v in (extra or {}).items(): self.send_header(k,v)
        self.end_headers()
        if self.command!='HEAD': self.wfile.write(data)
    def login_page(self,error='',status=200):
        e='<div class="error">'+html.escape(error)+'</div>' if error else ''
        csrf=self.form_cookie() or secrets.token_urlsafe(32)
        cookie=CSRF_COOKIE+'='+csrf+'; Secure; HttpOnly; SameSite=Strict; Path=/rnd/; Max-Age='+str(TTL)
        self.send(status,LOGIN.replace('</title>','</title>'+ICON_LINKS,1).replace('Hoopaad',html.escape(CONFIG.get('instance_name','VibeCraft'))).replace('{error}',e).replace('{csrf}',csrf).encode(),'text/html; charset=utf-8',extra={'Set-Cookie':cookie})
    def do_GET(self):
        path=urlsplit(self.path).path
        fonts={'/rnd/fonts/Vazirmatn.woff2':('Vazirmatn.woff2','font/woff2'),'/rnd/fonts/Comfortaa.ttf':('Comfortaa.ttf','font/ttf'),'/rnd/fonts/Vazirmatn-OFL.txt':('Vazirmatn-OFL.txt','text/plain; charset=utf-8'),'/rnd/fonts/Comfortaa-OFL.txt':('Comfortaa-OFL.txt','text/plain; charset=utf-8')}
        if path in fonts:
            name,kind=fonts[path]
            return self.send(200,(ROOT/name).read_bytes(),kind)
        if path=='/rnd/favicon.svg':
            return self.send(200,assets['favicon.svg'],'image/svg+xml')
        if path in ('/rnd/favicon.ico','/rnd/apple-touch-icon.png'):
            name=path.rsplit('/',1)[1]
            if name in assets: return self.send(200,assets[name],'image/x-icon' if name.endswith('.ico') else 'image/png')
            return self.send(404,b'Not found')
        if path=='/rnd/':
            if not self.authenticated(): return self.login_page()
            csrf=self.form_cookie() or secrets.token_urlsafe(32)
            cookie=CSRF_COOKIE+'='+csrf+'; Secure; HttpOnly; SameSite=Strict; Path=/rnd/; Max-Age='+str(TTL)
            page=assets['index.html'].replace(b'<form action="/rnd/logout" method="post">',b'<form action="/rnd/logout" method="post"><input type="hidden" name="csrf" value="'+csrf.encode()+b'">')
            return self.send(200,page,'text/html; charset=utf-8',extra={'Set-Cookie':cookie})
        if path not in ('/rnd/api/status','/rnd/api/bindings','/rnd/api/update','/rnd/api/views','/rnd/architecture.svg','/rnd/app.js','/rnd/panel.js'):
            return self.send(404,b'Not found')
        if not self.authenticated(): return self.send(401,b'Authentication required')
        if path=='/rnd/api/update':
            return self.send(200,json.dumps(local_update_status()).encode(),'application/json; charset=utf-8')
        if path=='/rnd/api/views':
            return self.send(200,json.dumps(features.saved_views(DATA_DIR),ensure_ascii=False).encode(),'application/json; charset=utf-8')
        if path=='/rnd/api/bindings':
            return self.send(200,json.dumps({'named_docker':CONFIG.get('named_docker',[]),'named_host':CONFIG.get('named_host',{})}).encode(),'application/json; charset=utf-8')
        if path=='/rnd/api/status':
            with lock: data=json.dumps({**snapshot,**resource_snapshot},ensure_ascii=False).encode()
            return self.send(200,data,'application/json; charset=utf-8')
        name=path.rsplit('/',1)[1]
        if name=='architecture.svg':
            encodings=[part.strip().lower().split(';') for part in self.headers.get('Accept-Encoding','').split(',')]
            accepts=any(p[0]=='gzip' and not any(re.fullmatch(r'q\s*=\s*0(?:\.0+)?',x.strip()) for x in p[1:]) for p in encodings)
            if accepts: return self.send(200,architecture_gzip,'image/svg+xml',{'Content-Encoding':'gzip','Vary':'Accept-Encoding'})
            return self.send(200,assets[name],'image/svg+xml',{'Vary':'Accept-Encoding'})
        return self.send(200,assets[name],'image/svg+xml' if name.endswith('.svg') else 'application/javascript; charset=utf-8')
    def do_HEAD(self): self.do_GET()
    def do_POST(self):
        path=urlsplit(self.path).path
        if path not in ('/rnd/login','/rnd/logout','/rnd/api/update','/rnd/api/views'): return self.send(405,b'Method not allowed')
        if self.headers.get('Origin') not in (PUBLIC_ORIGIN,None,'null') or self.headers.get('Sec-Fetch-Site')=='cross-site':
            return self.login_page('درخواست از مبدأ مجاز ارسال نشده است. صفحه را دوباره باز کنید.',403)
        try: n=int(self.headers.get('Content-Length','0'))
        except ValueError: return self.send(400,b'Bad request')
        if n<0 or n>4096: return self.send(413,b'Request too large')
        data=self.rfile.read(n)
        try:
            fields=parse_qs(data.decode('utf-8'),max_num_fields=4)
            csrf=fields.get('csrf',[''])[0]
            expected=self.form_cookie()
            allowed=bool(expected) and bool(re.fullmatch(r'[A-Za-z0-9_-]{43}',csrf)) and hmac.compare_digest(csrf,expected)
        except Exception: allowed=False
        if not allowed: return self.login_page('اعتبار فرم منقضی شده است. دوباره وارد شوید.',403)
        if path in ('/rnd/api/update','/rnd/api/views'):
            if not self.authenticated(): return self.send(401,b'Authentication required')
            try:
                obj=json.loads(fields.get('payload',['{}'])[0])
                if path.endswith('/update'): features.request_update(DATA_DIR,obj.get('action'),obj.get('revision'))
                else: features.save_view(DATA_DIR,obj)
            except (ValueError,TypeError,AttributeError,OSError) as exc: return self.send(400,str(exc).encode())
            return self.send(200,b'{"ok":true}','application/json')
        if path=='/rnd/logout':
            return self.send(303,b'',extra={'Location':'/rnd/','Set-Cookie':COOKIE+'=; Secure; HttpOnly; SameSite=Strict; Path=/rnd/; Max-Age=0'})
        try:
            user=fields.get('username',[''])[0]
            pw=fields.get('password',[''])[0].encode()
            okpw=len(pw)<=72 and bcrypt.checkpw(pw,PASSWORD_HASH)
            ok=hmac.compare_digest(user.encode(),b'admin') and okpw
        except Exception: ok=False
        if not ok: return self.login_page('نام کاربری یا رمز عبور اشتباه است.',401)
        token=issue_session()
        return self.send(303,b'',extra={'Location':'/rnd/','Set-Cookie':COOKIE+'='+token+'; Secure; HttpOnly; SameSite=Strict; Path=/rnd/; Max-Age='+str(TTL)})
if __name__=='__main__':
    threading.Thread(target=collect,daemon=True).start()
    threading.Thread(target=collect_resources,daemon=True).start()
    ThreadingHTTPServer(('127.0.0.1',int(os.environ.get('HOOPAAD_PORT','18304'))),Handler).serve_forever()
