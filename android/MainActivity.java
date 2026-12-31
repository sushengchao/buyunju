package cn.qiheng.space;
import android.app.Activity;
import android.hardware.*;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.*;
import java.io.*;

public class MainActivity extends Activity {
  private WebView web;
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


  private boolean scanning;
  private void scanDepth(){
    if(scanning||!localPage())return;
    if(!cameraAllowed()){requestPermissions(new String[]{android.Manifest.permission.CAMERA},43);return;}
    scanning=true;
    startActivityForResult(new Intent(this,DepthScan.class),14);
  }
  public final class DepthBridge {
    @JavascriptInterface public void start(){runOnUiThread(()->scanDepth());}
    @JavascriptInterface public String take(int i){return DepthScan.take(i);}
    @JavascriptInterface public void clear(){DepthScan.clear();}
  }
  private volatile Workstation station;
  private volatile byte[] gpuAnswer;
  private volatile int gpuRequest=-1;
  private byte[] gpuBody;
  private int gpuOffset;
  private String gpuAction;
  private void disconnectGPU(){
    final Workstation prior=station;
    station=null;gpuRequest=-1;gpuAnswer=null;gpuBody=null;
    if(prior!=null)new Thread(new Runnable(){public void run(){
      try{if(prior.session!=null)prior.post("close",new byte[0]);}catch(Exception ignored){}
      prior.stop();
    }}).start();
  }
  private void replyGPU(final int id,final byte[] bytes){
    runOnUiThread(new Runnable(){public void run(){
      if(id!=gpuRequest||!localPage())return;
      gpuAnswer=bytes;
      web.evaluateJavascript("window.stationReply&&window.stationReply("+id+","+(bytes!=null)+")",null);
    }});
  }
  private void postGPU(final int id,final Workstation pc,final String action,final byte[] body){
    new Thread(new Runnable(){public void run(){
      try{
        if(pc==null||station!=pc||id!=gpuRequest)throw new IOException();
        byte[] response=pc.post(action,body);
        if("pair".equals(action)){
          org.json.JSONObject meta=new org.json.JSONObject(new String(response,"UTF-8"));
          String key=meta.getString("session");
          if(!key.matches("[a-zA-Z0-9_-]{32}")||meta.getInt("protocol")!=2)throw new IOException();
          pc.session=key;pc.deadline=System.nanoTime()+1800000000000L;
          response=new org.json.JSONObject().put("device",meta.getString("device")).put("protocol",2).put("textureTrace",meta.optInt("textureTrace",0)).toString().getBytes("UTF-8");
        }
        replyGPU(id,response);
      }catch(Exception ex){replyGPU(id,null);}
    }}).start();
  }
  public final class StationBridge {
    @JavascriptInterface public void pair(final int id,String code){
      disconnectGPU();gpuRequest=id;
      try{
        final Workstation pc=Workstation.parse(code);
        runOnUiThread(new Runnable(){public void run(){
          if(id!=gpuRequest||!localPage())return;
          new android.app.AlertDialog.Builder(MainActivity.this)
          .setTitle("授权这台 GPU 工作站？")
          .setMessage("局域网地址  "+pc.host+"\n仅为本次建模发送缩小的画面、深度、家具遮罩、机位和模型，补拍包含原机位。调整时发送几何与局部表面贴图。画面可能包含隐私。请核对电脑上显示的地址。")
          .setCancelable(false)
          .setPositiveButton("授权一次",new android.content.DialogInterface.OnClickListener(){
            public void onClick(android.content.DialogInterface d,int w){
              if(gpuRequest==id){station=pc;postGPU(id,pc,"pair",new byte[0]);}
            }})
          .setNegativeButton("取消",new android.content.DialogInterface.OnClickListener(){
            public void onClick(android.content.DialogInterface d,int w){replyGPU(id,null);}
          }).show();
        }});
      }catch(Exception e){replyGPU(id,null);}
    }
    @JavascriptInterface public boolean begin(int id,String action,int bytes){
      if(station==null||bytes<0||bytes>48000000||
         !("device".equals(action)||"train".equals(action)||"trace".equals(action)))return false;
      gpuRequest=id;gpuAction=action;gpuBody=new byte[bytes];gpuOffset=0;gpuAnswer=null;
      return true;
    }
    @JavascriptInterface public boolean chunk(int id,String data){
      if(id!=gpuRequest||gpuBody==null||data.length()>350000)return false;
      byte[] block=java.util.Base64.getDecoder().decode(data);
      if(block.length+gpuOffset>gpuBody.length)return false;
      System.arraycopy(block,0,gpuBody,gpuOffset,block.length);gpuOffset+=block.length;
      return true;
    }
    @JavascriptInterface public void submit(int id){
      if(id!=gpuRequest||gpuBody==null||gpuOffset!=gpuBody.length){replyGPU(id,null);return;}
      byte[] bytes=gpuBody;gpuBody=null;
      postGPU(id,station,gpuAction,bytes);
    }
    @JavascriptInterface public void disconnect(){disconnectGPU();}
  }

  private ValueCallback<Uri[]> videoPick;
  private SensorManager sensors;
  private final SensorEventListener heading=new SensorEventListener(){
    final float[] rotation=new float[9];
    long last;
    public void onAccuracyChanged(Sensor s,int accuracy){}
    public void onSensorChanged(SensorEvent event){
      if(sensors==null||event.timestamp-last<33000000L)return;
      last=event.timestamp;
      SensorManager.getRotationMatrixFromVector(rotation,event.values);
      if(Math.hypot(rotation[2],rotation[5])<.65)return;
      double degrees=Math.toDegrees(Math.atan2(-rotation[2],-rotation[5]));
      web.evaluateJavascript("window.sweepHeading&&window.sweepHeading("+degrees+")",null);
    }
  };
  private void trackRotation(boolean start){
    if(sensors!=null)sensors.unregisterListener(heading);
    sensors=null;
    if(!start||!cameraAllowed()||!localPage())return;
    sensors=(SensorManager)getSystemService(SENSOR_SERVICE);
    if(sensors==null)return;
    Sensor s=sensors.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR);
    if(s==null)s=sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
    if(s!=null)sensors.registerListener(heading,s,SensorManager.SENSOR_DELAY_GAME);
  }
  private static final String ROOT="https://appassets.androidplatform.net/";
  private volatile byte[] incoming;
  private volatile String imageMime;
  private PermissionRequest liveCamera;
  private boolean cameraAllowed(){
    return checkSelfPermission(android.Manifest.permission.CAMERA)==android.content.pm.PackageManager.PERMISSION_GRANTED;
  }
  public void onCreate(Bundle state) {
    super.onCreate(state);
    if(state==null)CaptureProvider.image(this).delete();
    FrameLayout base=new FrameLayout(this);
    base.setFitsSystemWindows(true);
    base.setBackgroundColor(0xff101327);
    web=new WebView(this);
    base.addView(web,new FrameLayout.LayoutParams(-1,-1));
    setContentView(base);
    WebSettings s=web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setBlockNetworkLoads(true);
    web.addJavascriptInterface(new Cloud(),"Buyunju");
    web.addJavascriptInterface(documents,"BuyunjuFiles");
    web.addJavascriptInterface(new DepthBridge(),"QihengDepth");
    web.addJavascriptInterface(new StationBridge(),"QihengStation");
    web.setWebChromeClient(new WebChromeClient(){
      @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams params){
        if(!localPage()||videoPick!=null)return false;
        boolean video=false;
        for(String type:params.getAcceptTypes())if(type.startsWith("video/"))video=true;
        if(!video)return false;
        videoPick=cb;
        try{
          Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/*");
          startActivityForResult(pick,13);
        }catch(Exception ex){videoPick=null;cb.onReceiveValue(null);msg("无法打开视频选择器");}
        return true;
      }
      @Override public void onPermissionRequest(PermissionRequest request){
        Uri origin=request.getOrigin();
        String[] resources=request.getResources();
        if(!"https".equals(origin.getScheme())||!"appassets.androidplatform.net".equals(origin.getAuthority())||
          !localPage()||resources.length!=1||
          !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resources[0])||liveCamera!=null){
          request.deny();return;
        }
        if(cameraAllowed())request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else{
          liveCamera=request;
          requestPermissions(new String[]{android.Manifest.permission.CAMERA},41);
        }
      }
      @Override public void onPermissionRequestCanceled(PermissionRequest request){
        if(request==liveCamera)liveCamera=null;
      }
    });
    web.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView view,String url) {
        if(url.startsWith(ROOT+"index.html#"))return false;
        if("qiheng:camera".equals(url)) choose(true);
        else if("qiheng:google-privacy".equals(url)){
          try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://policies.google.com/privacy?hl=zh-CN")));}
          catch(Exception ex){msg("请用浏览器访问 policies.google.com/privacy");}
        }
        else if("qiheng:photo".equals(url)) choose(false);
        else if("qiheng:heading-on".equals(url)) trackRotation(true);
        else if("qiheng:heading-off".equals(url)) trackRotation(false);
        else if("qiheng:print".equals(url)) printReport();
        else if("qiheng:exit".equals(url)) moveTaskToBack(true);
        return true;
      }
      @Override public WebResourceResponse shouldInterceptRequest(WebView view,String url){
        if(!url.startsWith(ROOT))return empty();
        String path=Uri.parse(url).getPath();
        if(path==null||path.contains("..")||path.contains("\\"))return empty();
        if(("/station/"+gpuRequest).equals(path)&&gpuAnswer!=null){
          byte[] bytes=gpuAnswer;gpuAnswer=null;
          return new WebResourceResponse("application/octet-stream",null,new ByteArrayInputStream(bytes));
        }
        if("/picked".equals(path)&&incoming!=null){
          ByteArrayInputStream data=new ByteArrayInputStream(incoming);
          incoming=null;return new WebResourceResponse(imageMime,null,data);
        }
        String mime=path.endsWith(".webp")?"image/webp":path.endsWith(".svg")?"image/svg+xml":path.endsWith(".html")?"text/html":path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":path.endsWith(".png")?"image/png":path.endsWith(".json")||path.endsWith("webmanifest")?"application/json":"application/octet-stream";
        try{return new WebResourceResponse(mime,mime.startsWith("image/")||mime.contains("octet-stream")?null:"UTF-8",getAssets().open(path.substring(1)));}
        catch(IOException e){return empty();}
      }
    });
    web.loadUrl(ROOT+"index.html");
  }
  private WebResourceResponse empty(){return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));}
  private void msg(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
  private void choose(boolean cam) {
    if(cam&&!cameraAllowed()){
      requestPermissions(new String[]{android.Manifest.permission.CAMERA},42);return;
    }
    try{
      Intent i=cam?new Intent("android.media.action.IMAGE_CAPTURE"):new Intent("android.intent.action.OPEN_DOCUMENT").addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
      if(cam){
        CaptureProvider.image(this).delete();
        i.putExtra(android.provider.MediaStore.EXTRA_OUTPUT,CaptureProvider.URI);
        i.setClipData(android.content.ClipData.newRawUri("room",CaptureProvider.URI));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
      }
      startActivityForResult(i,cam?10:11);
    }catch(Exception e){msg("此设备没有可用的相机或图片选择器，请尝试其他方式。");}
  }
  @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] result){
    super.onRequestPermissionsResult(code,permissions,result);
    if(code==43){
      if(cameraAllowed())scanDepth();else msg("相机未授权，请改用相册视频");
      return;
    }
    if(code==41&&liveCamera!=null){
      PermissionRequest request=liveCamera;
      liveCamera=null;
      if(cameraAllowed()&&localPage())request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
      else request.deny();
    }else if(code==42){
      if(cameraAllowed())choose(true);
      else msg("未授权相机，仍可从相册选择照片。");
    }
  }
  @Override protected void onPause(){
    trackRotation(false);
    if(web!=null)web.evaluateJavascript("if(window.stopRoomCamera)window.stopRoomCamera()",null);
    super.onPause();
  }
  @Override protected void onActivityResult(final int request,int result,final Intent data){
    super.onActivityResult(request,result,data);
    if(request==18){documents.picked(result==RESULT_OK&&data!=null?data.getData():null);return;}
    if(request==14){
      scanning=false;
      if(result==RESULT_OK&&data!=null&&localPage()){
        web.evaluateJavascript("window.receiveDepthScan("+data.getIntExtra("count",0)+")",null);
      }else{DepthScan.clear();msg(data!=null?data.getStringExtra("message"):"已取消深度扫描");}
      return;
    }
    if(request==13){
      ValueCallback<Uri[]> cb=videoPick;videoPick=null;
      Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
      boolean ok=false;
      try{
        if(uri!=null&&"content".equals(uri.getScheme())&&localPage()){
          String type=getContentResolver().getType(uri);
          ok=type!=null&&type.startsWith("video/");
        }
      }catch(Exception ignored){}
      if(cb!=null)cb.onReceiveValue(ok?new Uri[]{uri}:null);
      return;
    }
    if(request==10)revokeUriPermission(CaptureProvider.URI,Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
    if(result!=RESULT_OK||request!=10&&data==null){
      if(request==10)CaptureProvider.image(this).delete();
      return;
    }
    new Thread(new Runnable(){public void run(){
      try{
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        if(request==10&&CaptureProvider.image(MainActivity.this).length()==0){
          if(data==null||data.getExtras()==null)throw new IOException();
          Bitmap bmp=(Bitmap)data.getExtras().get("data");
          bmp.compress(Bitmap.CompressFormat.JPEG,92,bytes);
          imageMime="image/jpeg";
        }else{
          Uri uri=request==10?CaptureProvider.URI:data.getData();
          if(uri==null||!"content".equals(uri.getScheme()))throw new IOException();
          imageMime=getContentResolver().getType(uri);
          if(imageMime==null||!imageMime.startsWith("image/")||imageMime.contains("svg"))throw new IOException();
          InputStream in=getContentResolver().openInputStream(uri);
          try{byte[] b=new byte[65536];int len;while((len=in.read(b))!=-1){
            if(bytes.size()+len>26214400)throw new IOException();
            bytes.write(b,0,len);
          }}finally{in.close();}
        }
        incoming=bytes.toByteArray();
        runOnUiThread(new Runnable(){public void run(){web.loadUrl("javascript:window.receivePickedImage()");}});
      }catch(Exception ex){runOnUiThread(new Runnable(){public void run(){msg("无法导入图片，请从相册选择 25 MB 以内的 JPG 或 PNG。");}});}
      finally{if(request==10)CaptureProvider.image(MainActivity.this).delete();}
    }}).start();
  }
  private void printReport(){
    try{
      Object adapter=WebView.class.getMethod("createPrintDocumentAdapter",String.class).invoke(web,"卜运居空间报告");
      Object manager=getSystemService("print");
      manager.getClass().getMethod("print",String.class,Class.forName("android.print.PrintDocumentAdapter"),Class.forName("android.print.PrintAttributes")).invoke(manager,"卜运居空间报告",adapter,null);
    }catch(Exception ex){msg("此设备未启用打印服务");}
  }
  @Override public void onBackPressed(){web.loadUrl("javascript:window.backToPlan()");}
  @Override protected void onDestroy(){documents.dispose();DepthScan.clear();disconnectGPU();if(videoPick!=null)videoPick.onReceiveValue(null);web.destroy();incoming=null;super.onDestroy();}
}
