"""Exercise the assembled service on loopback with its own in-memory database."""
import json, os, socket, subprocess, time, urllib.request, urllib.error
from pathlib import Path

base = Path('output/service-4.0').resolve()
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
url = 'http://127.0.0.1:%d/' % port
env = {k:v for k,v in os.environ.items() if not k.startswith(('BUYUNJU_', 'SPRING_'))}
cmd = ['java', '-Dfile.encoding=UTF-8', '-cp', os.pathsep.join(['classes','lib/*']),
       'com.sugeladi.buyunju.LocalLauncher', '--server.address=127.0.0.1', '--server.port='+str(port),
       '--spring.datasource.url=jdbc:h2:mem:smoke;MODE=MySQL']
with open('tmp/service40.log','wb') as log:
    process = subprocess.Popen(cmd,cwd=base,stdout=log,stderr=log,env=env,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    try:
        for _ in range(80):
            if process.poll() is not None:
                raise RuntimeError('Service exited; see tmp/service40.log')
            try:
                response=opener.open(url+'api/v1/assistant/chat',timeout=2)
                assert json.load(response)['configured'] is False
                break
            except (OSError,urllib.error.URLError):
                time.sleep(.5)
        else:
            raise TimeoutError('Local server not ready; see tmp/service40.log')
        for part in ['','yi.js','yi-core.js','yi-texts.js','yi.css']:
            body=opener.open(url+part).read()
            assert body==Path('web',part or 'index.html').read_bytes(), (part,len(body))
        def post(consent):
            data=json.dumps(dict(question='如何收纳剪刀？',passage='井渫不食',consent=consent)).encode()
            req=urllib.request.Request(url+'api/v1/assistant/zhouyi',data,{'Content-Type':'application/json'})
            try:
                r=opener.open(req)
                return r.status,json.load(r)
            except urllib.error.HTTPError as e:
                return e.code,None
        assert post(False)[0]==400
        status,body=post(True)
        assert status==200 and body['source']=='builtin', (status,body)
        print('PASS deployed Web application, five static resources, API consent and offline mode')
        subprocess.run(['node','tests/hub-service.cjs',url],check=True,timeout=110)
    finally:
        process.terminate()
        try: process.wait(10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
