"""Exercise the stage against a disposable mock verifier on an isolated test host."""
import http.server
import http.client
import subprocess
import threading
import time
import sys
from pathlib import Path

class Verifier(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        assert self.path == '/rnd/api/status'
        self.send_response(200 if self.headers.get('Cookie') == 'test=fixture' else 401)
        self.end_headers()

root=Path(__file__).resolve().parents[1]
with http.server.ThreadingHTTPServer(('127.0.0.1',18304),Verifier) as verifier:
    threading.Thread(target=verifier.serve_forever,daemon=True).start()
    proc=subprocess.Popen([sys.executable,str(root/'deploy/stage.py'),str(root/'web')])
    try:
        time.sleep(.6)
        assert proc.poll() is None
        for path,cookie,status in [('/world.json','',401),('/','',401),('/','test=fixture',200),('/world.json','test=fixture',200),('/../collect.py','test=fixture',404)]:
            c=http.client.HTTPConnection('127.0.0.1',18318,timeout=5)
            c.request('GET',path,headers={'Cookie':cookie})
            r=c.getresponse()
            assert r.status==status
            if status!=404:assert 'no-store' in r.getheader('Cache-Control')
            if status==401:assert b'Omega World' not in r.read()
            c.close()
    finally:
        proc.terminate()
        proc.wait()
        verifier.shutdown()
print('stage tests passed')
