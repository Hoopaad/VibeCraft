"""Build static public demos from canonical source. No deployment data is read."""
import json,shutil,sys,html,re
from pathlib import Path
root=Path(__file__).resolve().parent.parent
dest=Path(sys.argv[1]).resolve()
assert not dest.exists(), "Use an empty destination"
dest.mkdir(parents=True)
def copydir(src,to):shutil.copytree(src,to,dirs_exist_ok=True)
def text(p,s):p.write_text(s)
def modify(p,f):p.write_text(f(p.read_text()))
def link(d,href):
 p=d/'index.html'
 # Include navigation in the existing header, not a second logo.
 modify(p,lambda s:s.replace('</head>','<style>.vc-versions{color:inherit;padding:5px 8px;font:12px system-ui;text-decoration:none;border:1px solid #a020ff;border-radius:6px;flex-shrink:0}.vc-versions:hover{background:#a020ff;color:white}</style></head>').replace('<div class="brand">','<div class="brand"><a class="vc-versions" href="'+href+'">Versions</a>',1))
def public05(d):
 copydir(root/'VibeCraft-05/web',d)
 modify(d/'index.html',lambda s:s.replace('</head>','<meta name="vc-start" content="self"><meta name="application-name" content="VibeCraft"></head>'))
public05(dest)
link(dest,'./versions/')
public05(dest/'v05');link(dest/'v05','../versions/')
for v in ('03','04'):
 d=dest/('v'+v);copydir(root/('VibeCraft-'+v)/'web',d);link(d,'../versions/')
d=dest/'v02';copydir(root/'VibeCraft-02/dist',d)
for a in ('favicon.ico','icon-16.png','icon-32.png','icon-192.png','icon-512.png','apple-touch-icon.png','manifest.webmanifest'):
 shutil.copy2(root/'branding/assets'/a,d/a)
link(d,'../versions/')
# V01 uses the original interactive SVG frontend and a local static architecture snapshot.
d=dest/'v01';d.mkdir()
s=root/'VibeCraft-01'
for a in ['index.html','app.js','panel.js','favicon.svg','favicon.ico','icon.svg','manifest.webmanifest','Comfortaa.ttf','Vazirmatn.woff2','apple-touch-icon.png','icon-192.png','icon-512.png']:shutil.copy2(s/a,d/a)
world=json.loads((root/'examples/vibecraft-world.json').read_text())
esc=html.escape
parts=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 650"><rect width="900" height="650" fill="#fff"/><text x="450" y="40" text-anchor="middle" font-family="sans-serif" font-size="24" fill="#24202e">VibeCraft source architecture · snapshot</text>']
positions={n['id']:(450+n['u']*31,330+n['v']*24) for n in world['nodes']}
for e in world['edges']:
 x,y=positions[e['a']];xx,yy=positions[e['b']];parts.append(f'<path d="M{x} {y}L{xx} {yy}" stroke="#a7a0b4" fill="none" stroke-width="2"/>')
for n in world['nodes']:
 x,y=positions[n['id']];parts.append(f'<g><title>{esc(n["name"])}</title><rect x="{x-66}" y="{y-20}" width="132" height="40" fill="#fff" stroke="{n["color"]}" rx="6"/><text x="{x}" y="{y+5}" text-anchor="middle" fill="#303040" font-family="sans-serif" font-size="12">{esc(n["name"])}</text></g>')
parts.append('</svg>');text(d/'architecture.svg',''.join(parts))
(d/'api').mkdir()
text(d/'api/bindings',json.dumps({'named_docker':[],'named_host':{}}))
text(d/'api/status',json.dumps({'docker':[],'host':[],'connections':[],'source':'Static source snapshot; no runtime data'}))
for name in ['index.html','app.js','panel.js']:
 modify(d/name,lambda s:s.replace('/rnd/fonts/','./').replace('/rnd/','./'))
modify(d/'index.html',lambda s:s.replace('<title>VibeCraft 01</title>','<title>VibeCraft 01 · Source snapshot</title>').replace('<span>VibeCraft</span>','<span>VibeCraft 01 · Source snapshot</span>').replace('<form action="./logout"','<form hidden action="./logout"').replace('</head>','<link rel="manifest" href="./manifest.webmanifest"><link rel="icon" href="./favicon.ico"></head>'))
modify(d/'app.js',lambda s:re.sub(r"\$\('fresh'\)\.textContent=fresh\(\)\?.*?;", "$('fresh').textContent='Source architecture snapshot · no runtime telemetry';",s,count=1))
link(d,'../versions/')
copydir(d,dest/'v01-demo')
demo=dest/'v01-demo'
shutil.copy2(root/'VibeCraft-01/examples/architecture.svg',demo/'architecture.svg')
modify(demo/'architecture.svg',lambda s:s.replace('Hoopaad · Example architecture','VibeCraft · Synthetic architecture'))
modify(demo/'index.html',lambda s:s.replace('Source snapshot','Synthetic demo'))
modify(demo/'app.js',lambda s:s.replace('Source architecture snapshot · no runtime telemetry','Synthetic architecture · no runtime telemetry'))
# Independent synthetic data is available through each 3D engine's demo mode; this landing is navigation.
v=dest/'versions';v.mkdir()
shutil.copy2(root/'branding/assets/icon.svg',v/'icon.svg');shutil.copy2(root/'branding/assets/favicon.ico',v/'favicon.ico')
text(v/'index.html','''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VibeCraft · Versions</title><link rel="icon" href="favicon.ico"><style>body{margin:0;font:16px system-ui;background:#100d16;color:#eae5f2}main{max-width:600px;margin:48px auto;padding:20px}header{display:flex;align-items:center;gap:16px}img{width:56px}a{color:inherit;text-decoration:none}section a{display:block;border:1px solid #51405f;border-radius:12px;margin:12px 0;padding:18px}section a:hover{border-color:#a020ff}small{display:block;color:#b8a9c9;margin-top:5px}</style><main><header><img src="icon.svg" alt="VibeCraft"><h1>VibeCraft</h1></header><p>Source architecture · public previews</p><section><a href="../v01/">01 · SVG viewer<small>Interactive source snapshot</small></a><a href="../v01-demo/">01 · Synthetic demo</a><a href="../v02/">02 · 3D world<small>Source architecture</small></a><a href="../v02/#demo">02 · Synthetic demo</a><a href="../v03/">03 · Hierarchy<small>Source architecture and synthetic demo</small></a><a href="../v04/">04 · Inspector<small>Source architecture and synthetic demo</small></a><a href="../v05/">05 · World editor<small>Current version · V0.5.2</small></a></section><p><a href="https://github.com/VibeCraft-World/VibeCraft">Source on GitHub ↗</a></p></main></html>''')
text(dest/'.nojekyll','')
