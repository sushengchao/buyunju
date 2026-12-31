  private boolean localPage(){
    String u=web.getUrl();
    return u!=null&&(u.equals(ROOT+"index.html")||u.startsWith(ROOT+"index.html#"));
  }
  private final class Cloud {
    private final android.content.SharedPreferences prefs=getSharedPreferences("buyunju",MODE_PRIVATE);
    private final String endpoint=prefs.getString("server","");
    @JavascriptInterface public String origin(){return endpoint;}
    @JavascriptInterface public void configure(){runOnUiThread(()->{
      if(!localPage())return;
      EditText input=new EditText(MainActivity.this);
      input.setHint("https://your.domain");
      input.setText(endpoint);
      input.setSingleLine();
      new android.app.AlertDialog.Builder(MainActivity.this).setTitle("卜运居服务")
        .setMessage("仅填写你信任的 HTTPS 服务域名。登录、手记同步和在线测算将发送到该服务。留空可恢复本机模式。")
        .setView(input).setNegativeButton("取消",null).setPositiveButton("保存并重载",(d,w)->{
          try {
            String v=input.getText().toString().trim().replaceFirst("/$","");
            if(!v.isEmpty()){
              java.net.URI uri=new java.net.URI(v);
              if(!"https".equals(uri.getScheme())||uri.getHost()==null||uri.getRawUserInfo()!=null||
                 uri.getPort()>65535||uri.getPort()==0||!v.equals("https://"+uri.getRawAuthority()))throw new IOException();
            }
            prefs.edit().putString("server",v).apply();
            web.addJavascriptInterface(new Cloud(),"Buyunju");
            web.evaluateJavascript("sessionStorage.clear()",r->web.reload());
          }catch(Exception ex){msg("请输入有效的 HTTPS 域名，不带路径或参数");}
        }).show();
    });}
    private void complete(int id,int code,String text){
      runOnUiThread(()->{
        if(localPage()&&endpoint.equals(prefs.getString("server","")))
          web.evaluateJavascript("window.cloudReply&&window.cloudReply("+id+","+code+","+org.json.JSONObject.quote(text)+")",null);
      });
    }
    @JavascriptInterface public void request(int id,String path,String method,String body,String token){
      if(endpoint.isEmpty()||path==null||!path.matches("(auth|me|zodiac|fortunes|weather|assistant)/[a-zA-Z0-9_/-]+(\\?[^#\\s]*)?")||
        !method.matches("GET|POST|PUT|DELETE|PATCH")||token.contains("\n")||token.contains("\r")||body.length()>500000){
        complete(id,0,"");return;
      }
      new Thread(()->{
        javax.net.ssl.HttpsURLConnection conn=null;
        try{
          conn=(javax.net.ssl.HttpsURLConnection)new java.net.URL(endpoint+"/api/v1/"+path).openConnection();
          conn.setConnectTimeout(9000);conn.setReadTimeout(40000);conn.setInstanceFollowRedirects(false);
          conn.setRequestMethod(method);conn.setUseCaches(false);
          conn.setRequestProperty("Accept","application/json");
          if(!token.isEmpty())conn.setRequestProperty("Authorization",token);
          if(!body.isEmpty()){
            conn.setDoOutput(true);conn.setRequestProperty("Content-Type","application/json; charset=UTF-8");
            try(OutputStream out=conn.getOutputStream()){out.write(body.getBytes("UTF-8"));}
          }
          int code=conn.getResponseCode();
          if(code==204){complete(id,code,"");return;}
          if(code<200||(code>=300&&code<400)||conn.getContentType()==null||!conn.getContentType().contains("application/json"))throw new IOException();
          try(InputStream in=code>=400?conn.getErrorStream():conn.getInputStream()){
            ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;
            while((n=in.read(b))!=-1){if(out.size()+n>4194304)throw new IOException();out.write(b,0,n);}
            complete(id,code,out.toString("UTF-8"));
          }
        }catch(Exception e){complete(id,0,"");}
        finally{if(conn!=null)conn.disconnect();}
      },"BuyunjuService").start();
    }
  }

