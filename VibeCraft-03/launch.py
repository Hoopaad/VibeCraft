import argparse, json, os, platform, shutil, subprocess, time
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
ROOT=Path(__file__).resolve().parent
def run(*args):
    try: return subprocess.check_output(args,stderr=subprocess.DEVNULL,text=True,timeout=3).strip()
    except (OSError,subprocess.SubprocessError): return None
def inventory():
    mem=None
    if platform.system()=='Linux':
        try: mem=int(Path('/proc/meminfo').read_text().splitlines()[0].split()[1])*1024
        except (OSError,ValueError,IndexError): pass
    else:
        v=run('sysctl','-n','hw.memsize')
        if v and v.isdigit(): mem=int(v)
    disk=shutil.disk_usage(Path.home())
    return dict(machine=platform.node(),os=platform.platform(),cpu=os.cpu_count(),ram_bytes=mem,disk=dict(total=disk.total,used=disk.used),gpu=run('nvidia-smi','--query-gpu=name,memory.total','--format=csv,noheader'),tools=[dict(name=x,available=bool(shutil.which(x))) for x in ['git','docker','ollama','hermes','codex','opencode']],timestamp=time.time())
def main():
    p=argparse.ArgumentParser();p.add_argument('--port',type=int,default=8765);p.add_argument('--data',type=Path,default=Path.home()/'.vibecraft-local');a=p.parse_args()
    a.data.mkdir(mode=0o700,parents=True,exist_ok=True)
    world=a.data/'world.json'
    if not world.exists(): world.write_text((ROOT/'examples/world.json').read_text())
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(ROOT/'web'),**kwargs)
        def do_GET(self):
            if self.path in ['/api/inventory','/api/world']:
                try:
                    data=inventory() if self.path.endswith('inventory') else json.loads(world.read_text())
                    body=json.dumps(data).encode();self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)
                except (OSError,ValueError): self.send_error(500,'Invalid local data')
            elif self.path.startswith('/vendor/'):
                self.directory=str(ROOT);super().do_GET()
            else: super().do_GET()
    print(f'VibeCraft Local: http://127.0.0.1:{a.port}',flush=True)
    ThreadingHTTPServer(('127.0.0.1',a.port),Handler).serve_forever()
if __name__=='__main__': main()
