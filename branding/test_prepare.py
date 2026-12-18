from pathlib import Path
from tempfile import TemporaryDirectory
from prepare import prepare
import json
import shutil

base=Path(__file__).resolve().parents[1]
with TemporaryDirectory() as folder:
    root=Path(folder)
    icons=root/'icons'
    icons.mkdir()
    for icon in (base/'VibeCraft-05/web').glob('icon*'):
        shutil.copyfile(icon,icons/icon.name)
    for item in ['apple-touch-icon.png','favicon.ico']:
        shutil.copyfile(base/'VibeCraft-05/web'/item,icons/item)
    cfg=root/'profile.json'
    cfg.write_text(json.dumps(dict(name='Acme & Co VibeCraft',theme='#bb3388',rnd=True)))
    for ver in ['03','04','05']:
        web=base/('VibeCraft-'+ver)/'web'
        output=root/ver
        prepare(web,cfg,output)
        html=(output/'index.html').read_text()
        assert '<title>Acme &amp; Co VibeCraft</title>' in html
        assert 'Powered by' in html and 'https://github.com/Hoopaad/VibeCraft' in html
        assert 'Acme &amp; Co VibeCraft' in (output/'signed-out.html').read_text()
        assert (web/'world.json').read_bytes()==(output/'world.json').read_bytes()
        assert (web/'icon.svg').read_bytes()==(output/'engine.svg').read_bytes()
        manifest=json.loads((output/'manifest.webmanifest').read_text())
        assert manifest['name']==manifest['short_name']=='Acme & Co VibeCraft'
        assert manifest['scope']=='./'
        assert all((output/i['src'].split('?')[0]).is_file() for i in manifest['icons'])
        assert "document.title='VibeCraft · '" not in (output/'main.js').read_text()
        print('Branding',ver,'OK')
