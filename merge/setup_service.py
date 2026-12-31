from pathlib import Path
def update(name,fn):
 p=Path(name)
 p.write_text(fn(p.read_text('utf-8')),'utf-8')
update('service/buyunju_service/src/main/java/com/sugeladi/buyunju/auth/PasswordHashes.java',lambda s:s.replace('console.printf("%s:%s%n", encoder.encodeToString(salt), encoder.encodeToString(derive(password, salt)));','''String encoded = encoder.encodeToString(salt) + ":" + encoder.encodeToString(derive(password, salt));
            if(args.length == 0 || !"create-local".equals(args[0])) {
                console.printf("%s%n", encoded);
                return;
            }
            String name = console.readLine("New username (a-z, digits, . _ -): ");
            if(name == null || !name.matches("[a-z0-9_.-]{3,64}")) {
                console.printf("Invalid username.%n");
                return;
            }
            try(java.sql.Connection c = java.sql.DriverManager.getConnection("jdbc:h2:file:./data/buyunju;MODE=MySQL","sa","");
                java.sql.Statement schema = c.createStatement()) {
                schema.execute("RUNSCRIPT FROM 'classpath:db/auth-schema.sql' CHARSET 'UTF-8'");
                try(java.sql.PreparedStatement insert=c.prepareStatement("INSERT INTO auth_account(username,password_hash) VALUES (?,?)")){
                    insert.setString(1,name);
                    insert.setString(2,encoded);
                    insert.executeUpdate();
                    console.printf("Account created.%n");
                }
            } catch(java.sql.SQLException e) {
                console.printf("Cannot create account. Stop the service and check that the username is unused. SQL state %s%n",e.getSQLState());
            }'''))
update('merge/service.py',lambda s:s[:s.index(" (dst/'start.cmd')")]+''' shutil.copyfile('merge/使用说明.txt',dst/'使用说明.txt')
 prefix='@echo off\\ncd /d "%~dp0"\\nif exist "%JAVA_HOME%\\\\bin\\\\java.exe" set "PATH=%JAVA_HOME%\\\\bin;%PATH%"\\n'
 java='java -Dfile.encoding=UTF-8 -cp "classes;lib/*" com.sugeladi.buyunju.'
 (dst/'start.cmd').write_text(prefix+'echo http://127.0.0.1:8096/\\n'+java+'LocalLauncher\\npause\\n')
 (dst/'create-account.cmd').write_text(prefix+java+'auth.PasswordHashes create-local\\npause\\n')
'''+s[s.index(" if 'zip'"):].replace("'start.cmd','使用说明.txt'","'start.cmd','create-account.cmd','使用说明.txt'"))
Path('service/buyunju_start/src/main/java/com/sugeladi/buyunju/LocalLauncher.java').write_bytes(Path('merge/LocalLauncher.java').read_bytes())

