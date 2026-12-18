"""Create a self-contained branded copy of a VibeCraft web directory."""
import argparse
import hashlib
import html
import io
import json
from pathlib import Path
import re
import shutil
import struct

SIZES = {'apple-touch-icon.png': 180, **{f'icon-{s}.png': s for s in (16,32,192,512)}}
SOURCE = 'https://github.com/VibeCraft-World/VibeCraft'


def icon_set(folder):
    # Optional conversion for installations that provide only a square master PNG.
    if not (folder/'logo.png').exists():
        return {f:(folder/'icons'/f).read_bytes() for f in ['icon.svg','favicon.ico',*SIZES]}
    from PIL import Image
    assets={}
    with Image.open(folder/'logo.png') as source:
        if source.width != source.height or not 512 <= source.width <= 4096:
            raise ValueError('Use a square 512 to 4096 px master PNG')
        image=source.convert('RGBA')
        for filename,side in SIZES.items():
            stream=io.BytesIO()
            image.resize((side,side),Image.Resampling.LANCZOS).save(stream,'PNG')
            assets[filename]=stream.getvalue()
        stream=io.BytesIO()
        image.save(stream,'ICO',sizes=[(16,16),(32,32),(48,48)])
        assets['favicon.ico']=stream.getvalue()
    return assets


def prepare(web, profile, output):
    cfg = json.loads(profile.read_text())
    name = cfg['name'].strip()
    color = cfg['theme']
    if not name or len(name)>60 or not re.fullmatch('#[0-9a-fA-F]{6}', color):
        raise ValueError('Supply a name and an RGB hex theme')
    if set(cfg)-{'name','theme','rnd','statusPath','loginPath','start'}:
        raise ValueError('Unexpected profile field. Never supply credentials.')
    for key in ('statusPath','loginPath'):
        if key in cfg and not re.fullmatch(r'/[a-zA-Z0-9_-][a-zA-Z0-9_./-]*',cfg[key]):
            raise ValueError('Use a same-origin absolute path without a URL or query')
    if cfg.get('start','demo') not in ('demo','server','empty'):
        raise ValueError('Invalid start mode')
    if cfg.get('start')=='server' and not cfg.get('statusPath'):
        raise ValueError('Server startup requires statusPath')
    assets=icon_set(profile.parent)
    logo='icon.svg' if 'icon.svg' in assets else 'icon-512.png'
    for filename, side in SIZES.items():
        data = assets[filename]
        if not data.startswith(b'\x89PNG\r\n\x1a\n') or struct.unpack('>II', data[16:24]) != (side,side):
            raise ValueError(f'{filename} must be {side} px square')
    if output.resolve().is_relative_to(web.resolve()):
        raise ValueError('Choose a new directory outside the source')
    index = (web/'index.html').read_text()
    main = (web/'main.js').read_text()
    if 'class="credit"' in index:
        raise ValueError('Start with a clean upstream web directory')
    label = html.escape(name)
    rev = hashlib.sha256(profile.read_bytes()+b''.join(assets.values())).hexdigest()[:12]
    head = f'''<title>{label}</title>
<meta name="application-name" content="{label}">
<meta name="apple-mobile-web-app-title" content="{label}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" content="{color}">
<meta name="description" content="{label} · System architecture">
<meta property="og:title" content="{label}">
<meta property="og:site_name" content="{label}">
<meta property="og:image" content="./icon-512.png?v={rev}">
<link rel="icon" type="image/x-icon" href="./favicon.ico?v={rev}">
<link rel="icon" type="image/png" sizes="16x16" href="./icon-16.png?v={rev}">
<link rel="icon" type="image/png" sizes="32x32" href="./icon-32.png?v={rev}">
<link rel="icon" type="image/svg+xml" sizes="any" href="./icon.svg?v={rev}">
<link rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png?v={rev}">
<link rel="manifest" crossorigin="use-credentials" href="./manifest.webmanifest?v={rev}">
'''
    if logo!='icon.svg':
        head=''.join(line+'\n' for line in head.splitlines() if 'image/svg+xml' not in line)
    for field in ('statusPath','loginPath','start'):
        if field in cfg:
            head+=f'<meta name="vc-{field}" content="{cfg[field]}">\n'
    index = index[:index.index('<title>')]+head+index[index.index('<link rel="stylesheet"'):]
    header = f'<div class="brand"><img src="./{logo}?v={rev}" alt=""><b>{label}</b></div>'
    index = index[:index.index('<div class="brand">')]+header+index[index.index('<span class="header-sep">'):]
    index = index.replace('<body>', '<body class="hosted">')
    credit = f'''<footer class="credit"><a href="{SOURCE}" target="_blank" rel="noopener noreferrer">
<img src="./engine.svg" width="15" height="15" alt="">Powered by <strong>VibeCraft</strong> · Hoopaad
</a></footer>'''
    index = index.replace('</main>', '</main>'+credit)
    index = index.replace('src="./main.js"',f'src="./main.js?v={rev}"')
    index = index.replace('</head>',f'<link rel="stylesheet" href="./identity.css?v={rev}"></head>')
    main = main.replace("document.title='VibeCraft · '+world.name", "document.title=document.querySelector('.brand b').textContent+' · '+world.name")
    manifest = dict(name=name,short_name=name,id='./',start_url='./',scope='./',
                    display='standalone',theme_color=color,background_color='#10121c',
                    icons=[dict(src=f'./icon-{size}.png?v={rev}',sizes=f'{size}x{size}',type='image/png')
                           for size in (192,512)])
    # Copy application assets only. A site can have another deployment nested below it.
    output.mkdir(parents=True,exist_ok=False)
    for item in web.iterdir():
        if item.name in ('vendor','assets'):
            shutil.copytree(item,output/item.name)
        elif item.name!='icon.svg' and item.is_file() and item.suffix in ('.js','.css','.json','.svg','.png','.woff2','.ttf'):
            shutil.copyfile(item,output/item.name)
    shutil.copyfile(Path(__file__).resolve().parents[1]/'VibeCraft-05/web/icon.svg',output/'engine.svg')
    for filename,data in assets.items():
        (output/filename).write_bytes(data)
    shutil.copyfile(Path(__file__).resolve().parents[1]/'LICENSE',output/'LICENSE.txt')
    (output/'index.html').write_text(index)
    (output/'main.js').write_text(main)
    (output/'manifest.webmanifest').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
    shutil.copyfile(Path(__file__).with_name('identity.css'),output/'identity.css')
    # Reuse the existing R&D site's public icons on the 401 page. No new public files.
    if cfg.get('rnd'):
        (output/'signed-out.html').write_text(f'''<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{label}</title><meta name="application-name" content="{label}">
<meta name="apple-mobile-web-app-title" content="{label}">
<meta name="theme-color" content="{color}">
<link rel="icon" href="/rnd/favicon.ico"><link rel="icon" href="/rnd/favicon.svg">
<link rel="apple-touch-icon" href="/rnd/apple-touch-icon.png">
<style>body{{font:16px system-ui;color:#f5f6fa;background:#10121c;display:grid;min-height:90dvh;place-items:center;text-align:center;margin:0}}a{{color:#b3d9ff}}h1{{font-size:24px}}p{{line-height:2}}</style></head>
<body><main><img src="/rnd/favicon.svg" width="68" height="68" alt=""><h1>{label}</h1>
<p><a href="/rnd/" target="_blank" rel="noopener">Sign in to R&amp;D</a><br>
<a href="./">Reopen {label}</a></p></main></body></html>''')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('web','profile','output'):
        parser.add_argument(arg,type=Path)
    prepare(**vars(parser.parse_args()))
