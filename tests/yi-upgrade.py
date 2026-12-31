"""Serve the two actual release ZIPs on a private, temporary loopback port."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import subprocess,threading,zipfile,sys
from urllib.parse import urlsplit,unquote
from pathlib import Path

class Release(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_POST(self):
        if self.path!='/switch-to-4.0':
            self.send_error(404)
            return
        self.server.current=new
        self.send_response(204)
        self.end_headers()
    def do_GET(self):
        z=self.server.current
        key=unquote(urlsplit(self.path).path).lstrip('/') or 'index.html'
        if key not in z.namelist():
            self.send_error(404)
            return
        content=z.read(key)
        self.send_response(200)
        self.send_header('Content-Type',self.guess_type(key))
        self.send_header('Content-Length',str(len(content)))
        self.send_header('Cache-Control','no-cache')
        self.end_headers()
        self.wfile.write(content)
def archive(tag):
    return zipfile.ZipFile(Path('output/release-'+tag)/'卜运居-Web部署包.zip')
with archive('3.1') as old, archive('4.0') as new, ThreadingHTTPServer(('127.0.0.1',0),Release) as httpd:
    httpd.current=old
    t=threading.Thread(target=httpd.serve_forever,daemon=True)
    t.start()
    try:
        subprocess.run(['node','tests/yi-upgrade.cjs','http://127.0.0.1:'+str(httpd.server_port)+'/'],check=True,timeout=130)
    finally:
        httpd.shutdown()
        t.join()
