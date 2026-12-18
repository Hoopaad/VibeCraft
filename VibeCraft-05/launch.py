"""Local-only VibeCraft server. Layout writes never execute commands on managed hosts."""
import argparse, hashlib, hmac, json, os, platform, secrets, shutil, subprocess, threading
from datetime import datetime, timezone
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
ROOT=Path(__file__).resolve().parent
WEB=ROOT/'web'
def run(*args):
    try:return subprocess.check_output(args,stderr=subprocess.DEVNULL,text=True,timeout=4).strip()
    except (OSError,subprocess.SubprocessError):return None
def inventory():
    stamp=datetime.now(timezone.utc).isoformat()
    ram=None
    if platform.system()=='Linux':
        try:ram=int(Path('/proc/meminfo').read_text().splitlines()[0].split()[1])*1024
        except (OSError,ValueError,IndexError):pass
    else:
        val=run('sysctl','-n','hw.memsize')
        if val and val.isdigit():ram=int(val)
    disk=shutil.disk_usage(Path.home())
    containers=run('docker','ps','--format','{{json .}}')
    services=run('systemctl','list-units','--type=service','--state=running','--no-legend','--no-pager') if platform.system()=='Linux' else None
    user_services=run('systemctl','--user','list-units','--type=service','--state=running','--no-legend','--no-pager') if platform.system()=='Linux' else None
    def units(s):return [l.strip().split()[0] for l in s.splitlines() if l.strip()] if s is not None else None
    return dict(machine=platform.node(),os=platform.platform(),cpu=os.cpu_count(),ram_bytes=ram,disk=dict(total=disk.total,used=disk.used),gpu=run('nvidia-smi','--query-gpu=name,memory.used,memory.total,utilization.gpu','--format=csv,noheader'),docker=[json.loads(l) for l in containers.splitlines()] if containers is not None else None,system_services=units(services),user_services=units(user_services),ollama_models=run('ollama','ps'),timestamp=stamp)
def validate(w):
    import jsonschema
    jsonschema.validate(w,json.loads((WEB/'world.schema.json').read_text()))
    ids=set()
    for key in ['nodes','edges','dependencies','clusters','agents','instances','sessions','tasks','avatars','views','targets','drivers','capabilities']:
        for obj in w.get(key,[]):
            if obj['id'] in ids or obj['id'] in ('__proto__','constructor','prototype'):raise ValueError('Duplicate or reserved ID')
            ids.add(obj['id'])
    nodes={n['id']:n for n in w['nodes']}
    for e in w['edges']+w.get('dependencies',[]):
        if e['a'] not in nodes or e['b'] not in nodes:raise ValueError('Invalid connection endpoint')
        a,b=nodes[e['a']],nodes[e['b']]
        if (a['u'],a['v'])==(b['u'],b['v']):raise ValueError('Coincident connection endpoints')
    for n in nodes.values():
        seen=set()
        p=n
        while p.get('parent'):
            if p['id'] in seen or p['parent'] not in nodes:raise ValueError('Invalid parent chain')
            seen.add(p['id']);p=nodes[p['parent']]
    return w
def main():
    import jsonschema
    p=argparse.ArgumentParser();p.add_argument('--port',type=int,default=8765);p.add_argument('--data',type=Path,default=Path.home()/'.vibecraft-v05');a=p.parse_args()
    a.data.mkdir(mode=0o700,parents=True,exist_ok=True)
    world=a.data/'world.json'
    if not world.exists():world.write_bytes((WEB/'world.json').read_bytes())
    tokenfile=a.data/'write-token'
    if not tokenfile.exists():
        fd=os.open(tokenfile,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,'w') as f:f.write(secrets.token_urlsafe(32))
    token=tokenfile.read_text().strip();lock=threading.Lock()
    def etag(body):return '"'+hashlib.sha256(body).hexdigest()+'"'
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(WEB),**kwargs)
        def reply(self,status,body,tag=None):
            if not isinstance(body,bytes):body=json.dumps(body,ensure_ascii=False).encode()
            self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store')
            if tag:self.send_header('ETag',tag)
            self.end_headers();self.wfile.write(body)
        def do_GET(self):
            if self.path=='/api/world':
                with lock:body=world.read_bytes()
                return self.reply(200,body,etag(body))
            if self.path=='/api/inventory':return self.reply(200,inventory())
            if self.path=='/api/catalog':return self.reply(200,(WEB/'catalog.json').read_bytes())
            if self.path=='/api/schema':return self.reply(200,(WEB/'world.schema.json').read_bytes())
            super().do_GET()
        def do_PUT(self):
            if self.path!='/api/world':return self.reply(404,{'error':'Unknown endpoint'})
            if not hmac.compare_digest(self.headers.get('Authorization',''),'Bearer '+token):return self.reply(401,{'error':'Write token required'})
            try:
                size=int(self.headers.get('Content-Length','0'))
                if not 0<size<=8_000_000:raise ValueError('Invalid body size')
                w=validate(json.loads(self.rfile.read(size)))
                data=json.dumps(w,ensure_ascii=False,indent=2,allow_nan=False).encode()
                with lock:
                    if self.headers.get('If-Match')!=etag(world.read_bytes()):return self.reply(409,{'error':'World changed; reload and reapply'})
                    temp=world.with_suffix('.tmp');temp.write_bytes(data);os.replace(temp,world)
                self.reply(200,{'saved':True},etag(data))
            except (ValueError,KeyError,TypeError,jsonschema.ValidationError) as e:self.reply(400,{'error':str(e)[:500]})
    print(f'VibeCraft: http://127.0.0.1:{a.port} | write token file: {tokenfile}',flush=True)
    ThreadingHTTPServer(('127.0.0.1',a.port),Handler).serve_forever()
if __name__=='__main__':main()
