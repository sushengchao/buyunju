from pathlib import Path
import os,sys,threading,subprocess,time,base64,ssl,http.client
from tempfile import TemporaryDirectory
from gpu import fixture
from mobile import serve_phone,Trainer
jdk=Path(os.getenv('QIHENG_JDK',r'E:\dev_all\idea\IntelliJ IDEA 2026.2.1\jbr'))/'bin'
s,ticket=serve_phone('127.0.0.1',Trainer())
threading.Thread(target=s.serve_forever,daemon=True).start()
try:
    _,host,certificate,invitation=ticket.split('|')
    context=ssl.create_default_context(cadata=base64.b64decode(certificate))
    def post(key):
        con=http.client.HTTPSConnection(host,7864,context=context,timeout=5)
        try:
            con.request('POST','/qiheng/pair',b'',{'Authorization':'Bearer '+key})
            return con.getresponse().status
        finally:
            con.close()
    assert post('invalid')==401
    s.until=time.monotonic()-1
    assert post(invitation)==401
    s.until=time.monotonic()+300
    print('PASS wrong and expired invitation')
    with TemporaryDirectory(dir='tmp') as dest:
        path=Path(dest)/'input.bin'
        path.write_bytes(fixture())
        subprocess.run([jdk/'javac','-encoding','UTF-8','--release','8','-d',dest,
                        'android/Workstation.java','tests/StationTest.java'],check=True)
        subprocess.run([jdk/'java','-cp',dest,'cn.qiheng.space.StationTest',path],
                       input=ticket+'\n',text=True,check=True,timeout=90)
finally:
    s.shutdown()
    s.server_close()
