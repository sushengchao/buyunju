"""Run original habitat suites against the integrated application in clean contexts."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
import threading,subprocess,sys,os
root=Path('tmp/release-tests')
root.mkdir(exist_ok=True,parents=True)
class Server(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.startswith('/api/v1/assistant/chat'):
   self.send_response(200);self.send_header("Content-Type","application/json");self.end_headers();self.wfile.write(b'{"configured":false}');return
  super().do_GET()
def run(name):
 s=Path('tests/'+name+'.cjs').read_text('utf8')
 s=s.replace("require('../web/","require('../../web/").replace("require('./paired.cjs')","require('../../tests/paired.cjs')").replace("base+'index.html'","base+'index.html#space'")
 s=s.replace("el('h1')","el('#app h1')").replace("'dialog h2'","'#popup h2'").replace("el('dialog')","el('#popup')").replace("output/app/","tmp/release-tests/")
 script=root/(name+'.cjs')
 script.write_text(s,'utf8')
 log=root/(name+'.log')
 with log.open('wb') as f:
  try:
   r=subprocess.run(['node',script,'http://127.0.0.1:'+str(httpd.server_port)+'/index.html#space'],stdout=f,stderr=subprocess.STDOUT,timeout=330)
   code=r.returncode
  except subprocess.TimeoutExpired:code=124
 print(name,code,flush=True)
 return code
with ThreadingHTTPServer(('127.0.0.1',0),partial(Server,directory='web')) as httpd:
 threading.Thread(target=httpd.serve_forever,daemon=True).start()
 codes=[run(name) for name in sys.argv[1:]]
 httpd.shutdown()
 sys.exit(int(any(codes)))

