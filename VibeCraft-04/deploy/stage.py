"""Read-only preview. Delegate every request to the existing R&D session verifier."""
import http.client
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

root = Path(sys.argv[1]).resolve(strict=True)
types = {'.js':'text/javascript', '.json':'application/json', '.css':'text/css',
         '.svg':'image/svg+xml', '.html':'text/html', '.png':'image/png', '.ico':'image/x-icon', '.webmanifest':'application/manifest+json'}
files = {"/"+f.relative_to(root).as_posix(): f for f in root.rglob('*')
         if f.is_file() and f.suffix in types and f.resolve().is_relative_to(root)}
files['/'] = files['/index.html']

class Stage(BaseHTTPRequestHandler):
    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        conn = http.client.HTTPConnection('127.0.0.1', 18304, timeout=6)
        try:
            conn.request('GET','/rnd/api/status',headers={'Cookie':self.headers.get('Cookie','')})
            response = conn.getresponse()
            status = response.status
            response.read()
        except (OSError,http.client.HTTPException):
            status = 503
        finally:
            conn.close()
        file = files.get(urlsplit(self.path).path)
        if status == 401:
            data = b'<!doctype html><meta name="viewport" content="width=device-width"><title>VibeCraft</title><h2>VibeCraft</h2><p><a href="/rnd/" target="_blank" rel="noopener">Sign in to Omega R&amp;D</a>, then <a href="./">reopen preview</a>.</p>'
            landing = files.get('/signed-out.html')
            if landing:
                data = landing.read_bytes()
            mime = 'text/html'
        elif status != 200:
            return self.send_error(503)
        elif not file:
            return self.send_error(404)
        else:
            data = file.read_bytes()
            mime = types[file.suffix]
        self.send_response(status)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','private, no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','same-origin')
        self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self' 'sha256-UIiVg22PC4ABTdJ22WSTrliOLGvfsog+qnGKL+MGxbk='; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
        self.end_headers()
        if self.command!='HEAD':
            self.wfile.write(data)

ThreadingHTTPServer(('127.0.0.1',18319), Stage).serve_forever()
