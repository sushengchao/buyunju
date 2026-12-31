"""Run the GPU flow with a short-lived local service and synthetic clip."""
import os, sys, subprocess, threading, urllib.request, urllib.error
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'gpu'))
from server import start

srv = start()
threading.Thread(target=srv.serve_forever,daemon=True).start()
web = ThreadingHTTPServer(('127.0.0.1',7862),partial(SimpleHTTPRequestHandler,directory='web')) if '--site' in sys.argv else None
if web:
    threading.Thread(target=web.serve_forever,daemon=True).start()
try:
    for origin,token,status in [('null','wrong',401),('https://untrusted.invalid',srv.token,403)]:
        req=urllib.request.Request('http://127.0.0.1:7863/qiheng/device',data=b'',headers={'Origin':origin,'Authorization':'Bearer '+token})
        try:
            urllib.request.urlopen(req)
            raise AssertionError('invalid access')
        except urllib.error.HTTPError as e:
            assert e.code==status
    subprocess.run(['node','tests/gaussian.cjs']+(['http://127.0.0.1:7862/'] if web else []),
                   check=True,env=dict(os.environ,QIHENG_TEST_TOKEN=srv.token))
finally:
    srv.shutdown()
    srv.server_close()
    if web:
        web.shutdown()
        web.server_close()

