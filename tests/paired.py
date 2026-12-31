"""Emulate the Android transport, with real QR decoding and loopback TLS."""
import io,os,sys,threading,subprocess,base64
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'gpu'))
from mobile import serve_phone,Trainer,qrcode

s,ticket=serve_phone('127.0.0.1',Trainer())
threading.Thread(target=s.serve_forever,daemon=True).start()
try:
    f=io.BytesIO()
    qrcode.make(ticket,box_size=5,border=4).save(f,format='PNG')
    subprocess.run(['node','tests/gaussian.cjs'],check=True,input=base64.b64encode(f.getvalue()),
                   env=dict(os.environ,TEST_ANDROID_LAYOUT='yes',TEST_PAIR='yes'))
finally:
    s.shutdown()
    s.server_close()
