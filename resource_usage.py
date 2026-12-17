"""Read-only cgroup v2 resource attribution, without Docker stats polling or disk traversal."""
import os, json, subprocess, time
from pathlib import Path

CG = Path('/sys/fs/cgroup')
_prev = {}
_cached_paths = []
_path_time = 0

def output(args, timeout=3):
    return subprocess.run(args,capture_output=True,text=True,timeout=timeout,check=True).stdout

def kv(path):
    try:
        return {k:int(v) for k,v in (line.split()[:2] for line in path.read_text().splitlines())}
    except (OSError,ValueError): return {}

def integer(path):
    try: return int(path.read_text().strip())
    except (OSError,ValueError): return None

def discover(config):
    rows=[]
    try:
        fmt='{"id":{{json .ID}},"name":{{json .Names}},"project":{{json (.Label "com.docker.compose.project")}}}'
        for line in output(['/usr/bin/docker','ps','--no-trunc','--format',fmt]).splitlines():
            item=json.loads(line); cid=item.pop('id')
            paths=[CG/'system.slice'/('docker-'+cid+'.scope'),CG/'docker'/cid]
            p=next((x for x in paths if x.is_dir()),None)
            if p: rows.append((p,{'kind':'docker','name':item['name'],'group':item.get('project') or 'Docker'}))
    except (OSError,ValueError,subprocess.SubprocessError): pass
    for scope in ('user','system'):
        cmd=['/usr/bin/systemctl']+(['--user'] if scope=='user' else [])
        names={str(n).removesuffix('.service')+'.service' for n in config.get(scope+'_units',[])}
        try:
            if config.get('discover_active_units'):
                names.update(l.split()[0] for l in output(cmd+['list-units','--type=service','--state=active','--no-legend','--plain','--no-pager']).splitlines() if l.strip() and l.split()[0].endswith('.service'))
            if not names: continue
            raw=output(cmd+['show','--no-pager','-p','Id,ControlGroup,ActiveState']+sorted(names))
            for block in raw.strip().split('\n\n'):
                d=dict(l.split('=',1) for l in block.splitlines() if '=' in l)
                if d.get('ActiveState')!='active' or not d.get('ControlGroup'): continue
                p=(CG/d['ControlGroup'].lstrip('/'))
                if p.is_dir() and d.get('Id'):
                    rows.append((p,{'kind':'host','name':d['Id'].removesuffix('.service'),'group':'systemd · '+scope}))
        except (OSError,ValueError,subprocess.SubprocessError): pass
    # Avoid counting a parent cgroup and its children twice.
    unique={p:m for p,m in rows}
    return [(p,m) for p,m in unique.items() if not any(p in q.parents for q in unique if q!=p)]

def devices(path):
    """Prefer exact device counters; use backing disks only when necessary."""
    try:
        dev=os.stat(path).st_dev
        key=f'{os.major(dev)}:{os.minor(dev)}'
        physical=set()
        def visit(p):
            p=p.resolve()
            slaves=p/'slaves'
            if slaves.exists() and list(slaves.iterdir()):
                for item in slaves.iterdir(): visit(item)
                return
            if (p/'partition').exists(): p=p.parent
            if (p/'dev').exists(): physical.add((p/'dev').read_text().strip())
        visit(Path('/sys/dev/block')/key)
        return key,physical
    except (OSError,ValueError): return None,set()

def io_counters(p):
    data={}
    try:
        for line in (p/'io.stat').read_text().splitlines():
            key,*pairs=line.split()
            v={k:int(n) for k,n in (s.split('=',1) for s in pairs)}
            data[key]=(v.get('rbytes',0),v.get('wbytes',0))
    except (OSError,ValueError): pass
    return data

def sample(config):
    global _cached_paths,_path_time,_prev
    now=time.monotonic()
    if not _cached_paths or now-_path_time>=20:
        _cached_paths=discover(config);_path_time=now
    ncpu=os.cpu_count() or 1
    disk_map={p:devices(p) for p in config.get('storage_paths',['/'])}
    rows=[]; current={}
    for path,meta in _cached_paths:
        if not path.is_dir(): continue
        cpu=kv(path/'cpu.stat').get('usage_usec')
        mem=integer(path/'memory.current'); cached=kv(path/'memory.stat').get('inactive_file',0)
        swap=integer(path/'memory.swap.current')
        io=io_counters(path)
        old=_prev.get(path); current[path]=(now,cpu,io)
        cpu_pct=None; disk={}
        if old and now>old[0]:
            dt=now-old[0]
            if cpu is not None and old[1] is not None and cpu>=old[1]:
                cpu_pct=round(100*(cpu-old[1])/(dt*1e6*ncpu),3)
            for mount,(exact,physical) in disk_map.items():
                if not exact: continue
                keys=[exact] if exact in io or exact in old[2] else sorted(physical & (set(io)|set(old[2])))
                if not keys: continue
                rates=[max(0,io.get(k,(0,0))[i]-old[2].get(k,(0,0))[i])/dt for i in (0,1) for k in keys]
                half=len(keys); disk[mount]={'read_bps':round(sum(rates[:half])),'write_bps':round(sum(rates[half:])),'scope':'device' if keys==[exact] else 'backing'}
        if mem is not None: mem=max(0,mem-cached)
        rows.append({**meta,'cpu_percent':cpu_pct,'ram_bytes':mem,'swap_bytes':swap,'disk_io':disk})
    _prev=current
    return rows
