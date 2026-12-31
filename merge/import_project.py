"""Import the user's Buyunju sources without machine configuration or credentials."""
from pathlib import Path
import shutil
src=Path('E:/work/buyunju')
dest=Path('service')
dest.mkdir(exist_ok=True)
shutil.copyfile(src/'pom.xml',dest/'pom.xml')
for name in ['buyunju_api','buyunju_service','buyunju_start']:
 a,b=src/name,dest/name
 b.mkdir(exist_ok=True)
 shutil.copyfile(a/'pom.xml',b/'pom.xml')
 shutil.copytree(a/'src/main',b/'src/main',dirs_exist_ok=True,ignore=shutil.ignore_patterns('web','*.properties'))
res=dest/'buyunju_start/src/main/resources'
settings=(src/'buyunju_start/src/main/resources/application.properties').read_text('utf8')
(res/'application.properties').write_text('\n'.join(l for l in settings.splitlines() if l.startswith(('spring.http.encoding','mybatis.')))+'''
server.address=127.0.0.1
server.port=8096
spring.datasource.url=jdbc:h2:file:./data/buyunju;MODE=MySQL
spring.datasource.driver-class-name=org.h2.Driver
spring.datasource.username=sa
spring.datasource.password=
spring.datasource.validation-query=SELECT 1
spring.datasource.schema=classpath:db/auth-schema.sql,classpath:db/fortune-history-schema.sql
spring.datasource.initialization-mode=always
''','utf8')
shutil.copytree(src/'buyunju_start/src/main/resources/web','stars',dirs_exist_ok=True)
conf=dest/'buyunju_service/src/main/java/com/sugeladi/buyunju/config'
p=conf/'DruidConfig.java'
s=p.read_text('utf8')
p.write_text(s[:s.index('    /**')]+'}\n','utf8')
for name in ['InterceptorConfig','ShiroConfig']:
 p=conf/(name+'.java')
 s=p.read_text('utf8')
 paths=['/*.js','/*.css','/index.html','/manifest.webmanifest']
 s=s.replace('.excludePathPatterns("/", "/assets/**")','.excludePathPatterns("/", "/assets/**", '+', '.join('"'+a+'"' for a in paths)+')').replace('registry.addResourceHandler("/assets/**")','registry.addResourceHandler('+', '.join('"'+a+'"' for a in paths)+').addResourceLocations("classpath:/web/");\n        registry.addResourceHandler("/assets/**")')
 s=s.replace('filterChainDefinitionMap.put("/", "anon");','filterChainDefinitionMap.put("/", "anon");\n'+''.join('        filterChainDefinitionMap.put("'+path+'", "anon");\n' for path in paths))
 p.write_text(s,'utf8')

