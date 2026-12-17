"""Optional local-only features. No telemetry or upstream writes."""
import hashlib, json, os, re, shutil, socket, subprocess, tempfile, time
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

def read_json(path, default):
    try: return json.loads(path.read_text())
    except (OSError, ValueError): return default

def atomic_json(path, value):
    path.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
    fd,tmp=tempfile.mkstemp(dir=path.parent,prefix='.tmp-')
    try:
        with os.fdopen(fd,'w') as f: json.dump(value,f,ensure_ascii=False,indent=2); f.flush(); os.fsync(f.fileno())
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp): os.unlink(tmp)

def update_status(data):
    return read_json(data/'updates/status.json',{'enabled':False,'state':'not_configured'})

def request_update(data, action, revision):
    if action not in ('accept','defer','reject','rollback'): raise ValueError('Invalid decision')
    status=update_status(data)
    if status.get('state')=='deploying' or (data/'updates/request.json').exists(): raise ValueError('A decision is already pending')
    expected=status.get('previous_revision' if action=='rollback' else 'available_revision')
    if not status.get('enabled') or not expected or revision!=expected or not re.fullmatch(r'[0-9a-f]{40}',revision):
        raise ValueError('Revision unavailable; refresh first')
    atomic_json(data/'updates/request.json',{'action':action,'revision':revision,'requested_at':time.time()})

def saved_views(data):
    views=[]
    for p in sorted((data/'views').glob('*.json')):
        obj=read_json(p,None)
        if isinstance(obj,dict): views.append(obj)
    return views

def save_view(data,obj):
    name=obj.get('name','').strip()
    if not name or len(name)>80: raise ValueError('Name must contain 1–80 characters')
    mode=obj.get('mode')
    if mode not in ('architecture','inventory'): raise ValueError('Invalid view mode')
    zoom=float(obj.get('zoom',1))
    if not 1<=zoom<=12: raise ValueError('Invalid zoom')
    view={'name':name,'mode':mode,'zoom':zoom,'scroll_x':max(0,int(obj.get('scroll_x',0))),
          'scroll_y':max(0,int(obj.get('scroll_y',0))),'search':str(obj.get('search',''))[:200],
          'saved_at':time.time(),'schema':1}
    identifier=hashlib.sha256(name.encode()).hexdigest()[:20]
    folder=data/'views'; folder.mkdir(mode=0o700,exist_ok=True)
    prior=read_json(folder/(identifier+'.json'),None)
    if prior:
        atomic_json(data/'view-history'/identifier/(str(time.time_ns())+'.json'),prior)
    atomic_json(folder/(identifier+'.json'),view)
    return view

_cpu=None
def resources(config):
    global _cpu
    result={'cpu_percent':None,'ram':None,'swap':None,'storage':[]}
    try:
        vals=[int(x) for x in Path('/proc/stat').read_text().splitlines()[0].split()[1:9]]
        total=sum(vals); idle=vals[3]+vals[4]
        if _cpu and total>_cpu[0]: result['cpu_percent']=round(100*(1-(idle-_cpu[1])/(total-_cpu[0])),1)
        _cpu=total,idle
        mem={k:int(v.split()[0])*1024 for k,v in (line.split(':',1) for line in Path('/proc/meminfo').read_text().splitlines()) if v.strip() and v.split()[0].isdigit()}
        result['ram']={'total':mem['MemTotal'],'used':mem['MemTotal']-mem['MemAvailable']}
        result['swap']={'total':mem['SwapTotal'],'used':mem['SwapTotal']-mem['SwapFree']}
    except (OSError,KeyError,ValueError): pass
    for path in config.get('storage_paths',['/']):
        try:
            u=shutil.disk_usage(path); result['storage'].append({'path':path,'total':u.total,'used':u.used,'available':u.free})
        except OSError: result['storage'].append({'path':path,'state':'unknown'})
    return result

def connections(config):
    """Report a configured path, reachability, and separately observed TCP traffic."""
    result=[]
    try:
        sockets=subprocess.run(['ss','-tinp','state','established'],capture_output=True,text=True,timeout=2,check=True).stdout
    except (OSError,subprocess.SubprocessError): sockets=''
    for link in config.get('connections',[])[:30]:
        row={k:link.get(k,'') for k in ('name','source','target','evidence')}
        row.update(state='unknown',svg_ids=link.get('svg_ids',[]),traffic_observed=False)
        if link.get('planned'): row['state']='planned'
        elif link.get('type')=='tcp':
            try:
                port=int(link['port'])
                with socket.create_connection((link['host'],port),timeout=1): row['state']='reachable'
                # An established source-process socket is distinct from a host-side probe.
                service=link.get('source_unit')
                if service:
                    pid=subprocess.run(['systemctl','--user','show',service,'-p','MainPID','--value'],capture_output=True,text=True,timeout=2).stdout.strip()
                    if pid.isdigit() and int(pid)>0:
                        blocks=re.split(r'\n(?=\S)',sockets)
                        for block in blocks:
                            first=block.splitlines()[0] if block.splitlines() else ''
                            if f'pid={pid},' in first and re.search(r':'+str(port)+r'(?:\s|$)',first):
                                row['state']='connected'
                                counts=re.findall(r'bytes_(?:sent|received):(\d+)',block)
                                key=(link.get('name',''),first.split('users:')[0].strip())
                                current=sum(map(int,counts))
                                previous=_link_counters.get(key)
                                row['traffic_observed']=bool(counts and previous is not None and current>previous)
                                _link_counters[key]=current
                                break
            except (OSError,ValueError,KeyError,subprocess.SubprocessError): row['state']='unreachable'
        result.append(row)
    if len(_link_counters)>2000:_link_counters.clear()
    return result

_link_counters={}

def provenance(config):
    def git(path,*args):
        return subprocess.run(['git','-C',path,*args],capture_output=True,text=True,timeout=3,check=True).stdout.strip()
    rows=[]
    for repo in config.get('repositories',[])[:30]:
        path=repo.get('path','')
        row={'name':repo.get('name',''),'path':path,'revision':None,'origin':None,'state':'unknown'}
        try:
            row['revision']=git(path,'rev-parse','HEAD')
            try:
                origin=git(path,'remote','get-url','origin')
                p=urlsplit(origin)
                if p.scheme in ('http','https','ssh'):
                    host=p.hostname or ''
                    if p.port: host+=':'+str(p.port)
                    origin=urlunsplit((p.scheme,host,p.path,'',''))
                elif '@' in origin and ':' in origin: origin=origin.split('@',1)[1]
                row['origin']=origin
            except (OSError,ValueError,subprocess.SubprocessError): pass
            row['state']='observed'
        except (OSError,subprocess.SubprocessError): pass
        rows.append(row)
    return rows
