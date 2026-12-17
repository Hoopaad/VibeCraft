"""Print a private inventory to stdout. Run only on the authorized machine."""
import datetime, hashlib, json, pathlib, re, socket, subprocess, urllib.request
from pathlib import Path

home = Path.home()
now = datetime.datetime.now(datetime.timezone.utc).isoformat()
nodes, edges, external, drivers = [], [], {}, []
errors = []

def run(*args):
    try:
        result = subprocess.run(args, text=True, timeout=45 if args[0]=='find' else 8, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        if result.returncode: errors.append(args[0])
        return result.stdout.strip()
    except (OSError, subprocess.SubprocessError):
        errors.append(str(args[0]))
        return ''

def uid(name):
    return 'n'+hashlib.sha256(name.encode()).hexdigest()[:16]

def add(name, kind, source, sub, **fields):
    key = uid(source+fields.get('scope','')+name)
    nodes.append(dict(id=key, name=name, kind=kind, source=source, sub=sub, record='Observed · '+source,
                      parent='device', color='#6294cc', shape='rack', **fields))
    return nodes[-1]

def connect(a,b,why,flow='sync'):
    if a==b:return
    edges.append(dict(id=uid(a+b+why),a=a,b=b,flow=flow,direction='forward',
                      state='recorded',description=why,evidence=[why+' · '+now]))

cpu = next((line.split(':')[1].strip() for line in Path('/proc/cpuinfo').read_text().splitlines() if line.startswith('model name')), 'CPU')
add(cpu,'Resource','proc','CPU')
add('Memory','Resource','proc',Path('/proc/meminfo').read_text().splitlines()[0])
for line in run('lsblk','-dn','-o','NAME,SIZE,TYPE').splitlines():
    name,size,kind=line.split()[:3]
    if kind=='disk':add(name,'Resource','lsblk',size)['shape']='storage'
for net in Path('/sys/class/net').iterdir():
    if (net/'device').exists():add(net.name,'Resource','sysfs','Network adapter')
for line in run('nvidia-smi','--query-gpu=index,name,memory.total','--format=csv,noheader').splitlines():
    add('GPU '+line.split(',')[0],'Resource','nvidia-smi',line)['shape']='gpu'
for endpoint in ['tags','ps']:
    try:
        with urllib.request.urlopen('http://127.0.0.1:11434/api/'+endpoint,timeout=3) as r:
            for m in json.load(r)['models']:
                add(m['name'],'Model','ollama/'+endpoint,'Installed' if endpoint=='tags' else 'Resident at '+now)['shape']='inference'
    except Exception: errors.append('ollama/'+endpoint)

for scope,flags in [('system',[]),('user',['--user'])]:
    for line in run('systemctl',*flags,'list-units','--type=service','--state=active','--plain','--no-legend','--no-pager').splitlines():
        name=line.split()[0].removesuffix('.service')
        add(name,'Service','host',scope+' unit · '+line.split()[3],scope=scope)
containers={}
fmt='{{.Names}}|{{.Image}}|{{.State}}|{{.Label "com.docker.compose.project"}}|{{.Label "com.docker.compose.service"}}|{{.Label "com.docker.compose.depends_on"}}|{{.Label "com.docker.compose.project.working_dir"}}'
rows=[line.split('|') for line in run('docker','ps','-a','--format',fmt).splitlines()]
for name,image,state,project,service,deps,path in rows:
    n=add(name,'Service','docker',project+' · '+state,version=image)
    n['color']='#288fb0'
    containers[name]=n
for name,image,state,project,service,deps,path in rows:
    for component in deps.split(','):
        for other,_,_,p,s,*rest in rows:
            if project and project==p and s and s==component.partition(':')[0]:
                connect(containers[name]['id'],containers[other]['id'],'Compose depends_on (declared)','external')
for gitdir in run('find',str(home),'-maxdepth','4','-type','d','-name','.git','-prune').splitlines():
    root=Path(gitdir).parent
    ref=run('git','-C',str(root),'rev-parse','--short','HEAD')
    item=add(str(root.relative_to(home)),'Repository','git','Local checkout',version=ref or 'Unknown')
    for remote in set(run('git','-C',str(root),'remote').split()) & {'origin','upstream'}:
        url=run('git','-C',str(root),'remote','get-url',remote)
        match=re.fullmatch(r'(?:https://github.com/|git@github.com:)([\w.-]+/[\w.-]+)',url)
        if not match:continue
        repo=match[1].removesuffix('.git')
        key=uid('github/'+repo)
        external[key]=dict(id=key,name=repo,kind='Repository',color='#8062df',sub='GitHub remote',shape="storage")
        item['repository' if remote=='origin' else 'upstream']=key
        connect(key,item['id'],'git remote '+remote)
    for name,_,_,_,_,_,path in rows:
        if path and Path(path).is_relative_to(root):
            connect(item['id'],containers[name]['id'],'Compose working directory')
try:
    import yaml
    for folder in [home/'.hermes',*(home/'.hermes/profiles').glob('*')]:
        cfg=folder/'config.yaml'
        if not cfg.is_file():continue
        tools=list((yaml.safe_load(cfg.read_text()).get('mcp_servers') or {}).keys())
        skills=[f.parent.name for f in (folder/'skills').rglob('SKILL.md')]
        ident=uid('driver/'+folder.name)
        drivers.append(dict(id=ident,name='Hermes '+folder.name,interfaces=tools,tools=skills))
        add(folder.name,'AgentProfile','Hermes','Configured profile',drivers=[ident])['shape']='hermes'
except Exception:errors.append('Hermes metadata')

import math
cols=math.ceil(math.sqrt(len(nodes)))
for i,n in enumerate(nodes):
    n.update(u=(i%cols-cols/2+.5)*4.6,v=(i//cols-cols/2+.5)*4.6)
size=cols*4.6+1
for i,n in enumerate(external.values()):
    n.update(u=(i%cols-cols/2+.5)*4.6,v=size/2+4+i//cols*5)
nodes.extend(external.values())
nodes.append(dict(id='device',name=socket.gethostname(),kind='Device',u=0,v=0,dimensions=[size,.1,size],color='#6599ff',sub='Physical host'))
print(json.dumps(dict(name=socket.gethostname(),mode='Live',nodes=nodes,edges=edges,drivers=drivers,
                      telemetry=dict(timestamp=now,source='local inventory'),unavailable=sorted(set(errors)))))
