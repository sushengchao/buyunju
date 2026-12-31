"""Run the browser tests with Node Playwright and a temporary loopback server."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import subprocess,threading,functools,sys
class Server(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Server,directory='web')) as httpd:
 threading.Thread(target=httpd.serve_forever,daemon=True).start()
 for script in sys.argv[1:] or ['tests/offline.cjs','tests/verify.cjs']:
  subprocess.run(['node',script,'http://127.0.0.1:'+str(httpd.server_port)+'/'],check=True)
 httpd.shutdown()

