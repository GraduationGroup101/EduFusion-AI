"""Disposable fake providers only; never connect to real services or generate AI output."""
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Event, Thread
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
import time

started,release=Event(),Event()
class FakeProvider(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self): self.handle_request()
    def do_POST(self): self.handle_request()
    def handle_request(self):
        body=self.rfile.read(int(self.headers.get('Content-Length',0)))
        if self.path=='/generate':
            assert self.headers.get('X-Service-Key')=='synthetic-only'
            assert body==b'synthetic-body'
            assert self.headers.get('Host')=='quiz'
            started.set()
            assert release.wait(10)
        status=200 if self.path=='/health' else 401
        self.send_response(status); self.end_headers(); self.wfile.write(b'synthetic')
server=ThreadingHTTPServer(('0.0.0.0',10000),FakeProvider)
Thread(target=server.serve_forever,daemon=True).start()
def call(port,path,body=None):
    req=Request(f'http://admission:{port}{path}',data=body,headers={'X-Service-Key':'synthetic-only'})
    try:
        with urlopen(req,timeout=12) as response: return response.status,response.read()
    except HTTPError as response: return response.code,response.read()
for attempt in range(30):
    try:
        assert call(10000,'/healthz')[0]==200
        break
    except (URLError,AssertionError): time.sleep(.2)
else: raise AssertionError('admission process did not start')
try:
    with ThreadPoolExecutor(max_workers=1) as executor:
        future=executor.submit(call,10000,'/generate',b'synthetic-body')
        try:
            assert started.wait(10)
            assert call(10000,'/generate',b'synthetic-body')[0]==429
            assert call(11000,'/visual-notes/jobs/synthetic/export.pdf')[0]==429
            assert call(11000,'/health')[0]==200
            assert call(10000,'/healthz')[0]==200
        finally: release.set()
        assert future.result()[0]==401  # Upstream authentication response is preserved.
    assert call(11000,'/visual-notes/jobs/synthetic/export.pdf')[0]==401
    assert call(10000,'/health')[0]==200
    print('PASS: shared heavy admission, health availability, original header/body and upstream rejection')
finally:
    release.set(); server.shutdown()
