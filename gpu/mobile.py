"""Opt-in, short-lived mobile listener. The QR contains only the leaf
certificate (public), address and single-use invitation, never the TLS key."""
import base64
import datetime as dt
import ipaddress
import secrets
import socket
import ssl
import tempfile
import threading
import time
from pathlib import Path
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization as fmt
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID
import qrcode
from http.server import ThreadingHTTPServer
import hmac
import json
from server import Handler, Trainer


def private_ip(ip):
    return any(ipaddress.ip_address(ip) in ipaddress.ip_network(n)
               for n in ('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16'))


def identity(ip):
    key = ec.generate_private_key(ec.SECP256R1())
    now = dt.datetime.now(dt.timezone.utc)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'Qiheng')])
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name)
            .public_key(key.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(now-dt.timedelta(minutes=5)).not_valid_after(now+dt.timedelta(hours=1))
            .add_extension(x509.SubjectAlternativeName([x509.IPAddress(ipaddress.ip_address(ip))]),False)
            .sign(key,hashes.SHA256()))
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.minimum_version = ssl.TLSVersion.TLSv1_2
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)/'identity.pem'
        password = secrets.token_bytes(24).hex().encode()
        path.write_bytes(cert.public_bytes(fmt.Encoding.PEM)+key.private_bytes(
            fmt.Encoding.PEM,fmt.PrivateFormat.PKCS8,fmt.BestAvailableEncryption(password)))
        ctx.load_cert_chain(path,password=password)
    return ctx, base64.b64encode(cert.public_bytes(fmt.Encoding.DER)).decode()


class MobileHandler(Handler):
    def setup(self):
        self.request.settimeout(10)
        self.request = self.server.ctx.wrap_socket(self.request,server_side=True)
        super().setup()

    def do_POST(self):
        s = self.server
        auth = self.headers.get('Authorization','')
        if not auth.isascii() or self.headers.get('Origin') is not None:
            return self.reply(403)
        with s.lock:
            if self.path=='/qiheng/pair':
                if (not s.invite or time.monotonic()>s.until or
                        not hmac.compare_digest(auth,'Bearer '+s.invite)):
                    return self.reply(401)
                s.invite = None
                s.token = secrets.token_urlsafe(24)
                s.until = time.monotonic()+1800
                s.peer = self.client_address[0]
                return self.reply(200,json.dumps(dict(session=s.token,device=s.trainer.device.name,
                                                       protocol=2,textureTrace=23)).encode(),'application/json')
            if (not s.token or time.monotonic()>s.until or s.peer!=self.client_address[0] or
                    not hmac.compare_digest(auth,'Bearer '+s.token)):
                return self.reply(401)
            if self.path=='/qiheng/train':
                if s.submitted:
                    return self.reply(409)
                s.submitted = True
            if self.path=='/qiheng/trace' and not s.submitted:
                return self.reply(403)
            if self.path=='/qiheng/close':
                s.token = None
                s.until = 0
                return self.reply(200)
        super().do_POST()


class MobileServer(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        # No credential, input or traceback logs on client disconnection.
        pass


def serve_phone(ip,trainer,port=7864):
    if not private_ip(ip) and ip!='127.0.0.1':
        raise ValueError('Select a private workstation IPv4 address')
    ctx,certificate = identity(ip)
    s = MobileServer((ip,port),MobileHandler)
    s.ctx,s.lock,s.busy,s.trainer = ctx,threading.Lock(),threading.Lock(),trainer
    s.origins = {None}
    s.token = s.peer = None
    s.submitted = False
    s.invite = secrets.token_urlsafe(24)
    s.until = time.monotonic()+300
    return s,'QH21|'+ip+'|'+certificate+'|'+s.invite


def main():
    import tkinter as tk
    ips = sorted(set(ip for ip in socket.gethostbyname_ex(socket.gethostname())[2] if private_ip(ip)))
    if not ips:
        raise RuntimeError('请先连接可信任的局域网')
    for i,ip in enumerate(ips):
        print(i+1,ip)
    ip = ips[int(input('请选择与手机同网的地址编号 '))-1] if len(ips)>1 else ips[0]
    print('正在加载 GPU，关闭配对窗口将停止服务。')
    trainer = Trainer()
    window = tk.Tk()
    window.title('栖衡 · 授权一部手机')
    title = tk.Label(window,text=ip+'   /   '+trainer.device.name,padx=14,pady=10)
    title.pack()
    label = tk.Label(window)
    label.pack()
    status = tk.Label(window,pady=10)
    status.pack()
    server,ticket = serve_phone(ip,trainer)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    qr = qrcode.QRCode(box_size=1,border=4)
    qr.add_data(ticket)
    matrix = qr.get_matrix()
    img = tk.PhotoImage(width=len(matrix),height=len(matrix))
    img.put(' '.join('{'+ ' '.join('#102e29' if cell else '#ffffff' for cell in row)+'}' for row in matrix))
    big = img.zoom(max(3,min(7,int((window.winfo_screenheight()-230)/len(matrix)))))
    label.configure(image=big)
    def refresh():
        left = int(server.until-time.monotonic())
        if left<=0:
            window.destroy()
            return
        if server.peer:
            label.configure(image='',text='已连接手机  '+server.peer,pady=32)
        status.configure(text=('授权有效，保留此窗口  ' if server.peer else '在栖衡「视频走拍」里扫码，二维码剩余  ')+
                         str(left//60)+' 分 '+str(left%60)+' 秒')
        window.after(500,refresh)
    tk.Button(window,text='停止服务并撤销授权',command=window.destroy,pady=6).pack(pady=10)
    refresh()
    try:
        window.mainloop()
    finally:
        server.shutdown()
        server.server_close()


if __name__=='__main__':
    main()

