  private final Documents documents=new Documents();
  private final class Documents {
    private int ticket;
    private int remaining;
    private OutputStream out;
    @JavascriptInterface public void notice(String text){
      runOnUiThread(()->{if(localPage())msg(text);});
    }
    @JavascriptInterface public void share(String text){
      runOnUiThread(()->{
        if(!localPage()||text==null||text.length()>60000)return;
        try{startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text),"分享内容"));}
        catch(Exception e){msg("无法启动分享，请使用复制");}
      });
    }
    private void ready(int id,boolean success){
      runOnUiThread(()->{if(localPage())web.evaluateJavascript("window.writeDocument("+id+","+success+")",null);});
    }
    @JavascriptInterface public void choose(int id,String name,int bytes){
      runOnUiThread(()->{
        if(!localPage()||ticket!=0||id<=0||bytes<=0||bytes>268435456||name==null||name.length()>125||!name.matches("[^/\\\\\\p{Cntrl}]+\\.(glb|ply|png|jpg|svg|ics)")){
          ready(id,false);msg("文件不可用或尚有任务在保存");return;
        }
        String mime=name.endsWith(".png")?"image/png":name.endsWith(".jpg")?"image/jpeg":name.endsWith(".svg")?"image/svg+xml":name.endsWith(".ics")?"text/calendar":name.endsWith(".glb")?"model/gltf-binary":"application/octet-stream";
        ticket=id;remaining=bytes;
        try{
          Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime);
          i.putExtra(Intent.EXTRA_TITLE,name);
          startActivityForResult(i,18);
        }catch(Exception e){ticket=0;ready(id,false);msg("未找到系统文件选择器");}
      });
    }
    synchronized void picked(Uri uri){
      int id=ticket;
      if(id==0)return;
      if(uri==null||!"content".equals(uri.getScheme())||!localPage()){ticket=0;ready(id,false);return;}
      new Thread(()->{
        synchronized(Documents.this){
          if(ticket!=id)return;
          try{
            out=getContentResolver().openOutputStream(uri,"wt");
            if(out==null)throw new IOException();
            ready(id,true);
          }catch(Exception e){ticket=0;ready(id,false);notice("无法写入，请选择其他位置");}
        }
      },"BuyunjuExport").start();
    }
    @JavascriptInterface public synchronized boolean chunk(int id,String encoded){
      if(id!=ticket||out==null||encoded==null||encoded.length()>131072)return false;
      try{
        byte[] data=android.util.Base64.decode(encoded,android.util.Base64.NO_WRAP);
        if(data.length>remaining)return false;
        out.write(data);remaining-=data.length;return true;
      }catch(Exception e){return false;}
    }
    @JavascriptInterface public synchronized void finish(int id,boolean ok){
      if(id!=ticket||out==null)return;
      try{out.close();}catch(IOException e){ok=false;}
      out=null;ticket=0;
      notice(ok&&remaining==0?"文件已保存":"保存未完成，请重新导出");
    }
    synchronized void dispose(){
      ticket=0;
      if(out!=null)try{out.close();}catch(IOException ignored){}
      out=null;
    }
  }

