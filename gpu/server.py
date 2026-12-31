"""Qiheng single GPU companion. Local desktop use only."""
import hmac
import json
import os
import secrets
import select
import socket
import struct
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

os.environ.setdefault('PYOPENCL_NO_CACHE','1')
from trainer import Trainer
from raylight import light_pass


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(45)

    def log_message(self, *args):
        pass

    def reply(self, status, data=b'', mime='application/octet-stream'):
        self.send_response(status)
        self.send_header('Cache-Control','no-store')
        origin = self.headers.get('Origin')
        if origin and origin in self.server.origins:
            self.send_header('Access-Control-Allow-Origin',origin)
            self.send_header('Access-Control-Allow-Headers','Authorization, Content-Type')
            self.send_header('Access-Control-Allow-Methods','POST, OPTIONS')
            self.send_header('Vary','Origin')
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self.reply(204 if self.headers.get('Origin') in self.server.origins else 403)

    def do_POST(self):
        if self.headers.get('Origin') not in self.server.origins:
            return self.reply(403)
        auth = self.headers.get('Authorization','')
        if not auth.isascii() or not hmac.compare_digest(auth, 'Bearer '+self.server.token):
            return self.reply(401)
        if self.path=='/qiheng/device':
            return self.reply(200,json.dumps(dict(device=self.server.trainer.device.name,
                                                   protocol=2,textureTrace=23)).encode(),'application/json')
        if self.path not in ('/qiheng/train','/qiheng/trace'):
            return self.reply(404)
        if self.headers.get('Content-Type')!='application/octet-stream':
            return self.reply(415)
        try:
            length = int(self.headers.get('Content-Length',''))
        except ValueError:
            return self.reply(400)
        if not 4<=length<=48*1024**2:
            return self.reply(413)
        if not self.server.busy.acquire(blocking=False):
            return self.reply(429)
        try:
            data = self.rfile.read(length)
            if len(data)!=length:
                return self.reply(400)

            def disconnected():
                if hasattr(self.server,"peer") and not self.server.token:
                    return True
                readable,_,_ = select.select([self.connection],[],[],0)
                if not readable:
                    return False
                if hasattr(self.connection,'pending'):
                    # SSLSocket does not support MSG_PEEK.
                    return not self.connection.recv(1)
                return not self.connection.recv(1,socket.MSG_PEEK)

            try:
                if self.path=='/qiheng/trace':
                    result = light_pass(self.server.trainer,data,disconnected)
                else:
                    result = self.server.trainer.fit(data,disconnected)
            except InterruptedError:
                return
            except (KeyError,IndexError,TypeError,ValueError,OverflowError,struct.error):
                return self.reply(400)
            except Exception as exc:
                print('GPU job failed', type(exc).__name__, flush=True)
                return self.reply(503)
            self.reply(200,result)
        except (ConnectionError,TimeoutError):
            pass
        finally:
            self.server.busy.release()


def start(port=7863):
    trainer = Trainer()
    server = ThreadingHTTPServer(('127.0.0.1',port),Handler)
    server.origins = {'null',
                                   'http://127.0.0.1:7862','http://localhost:7862',
                                   'http://127.0.0.1:8096','http://localhost:8096'}
    server.busy = threading.Lock()
    server.trainer = trainer
    server.token = secrets.token_urlsafe(15)
    return server


if __name__=='__main__':
    server = start()
    print('GPU:',server.trainer.device.name)
    print('Local endpoint: http://127.0.0.1:'+str(server.server_port))
    print('Pairing code:',server.token,flush=True)
    print('Keep this window open. Ctrl+C stops the service and invalidates the code.',flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()

