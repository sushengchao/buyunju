package cn.qiheng.space;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.media.Image;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.os.Bundle;
import android.util.Base64;
import android.view.Gravity;
import android.widget.*;
import com.google.ar.core.*;
import com.google.ar.core.exceptions.NotYetAvailableException;
import java.io.ByteArrayOutputStream;
import java.nio.*;
import java.util.ArrayList;
import org.json.*;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

// One tracking session, CPU camera pixels and co-registered depth. No files.
public final class DepthScan extends Activity implements GLSurfaceView.Renderer {
  private static volatile String[] packets;
  static void clear(){packets=null;}
  static synchronized String take(int i){
    String[] a=packets;
    if(a==null||i<0||i>=a.length)return null;
    String v=a[i];a[i]=null;
    if(i==a.length-1)clear();
    return v;
  }
  static class Shot {
    Anchor base;Pose relative;JSONObject data;
    Pose current(){return base.getPose().compose(relative);}
  }
  final ArrayList<Shot> shots=new ArrayList<>();
  Session session;
  GLSurfaceView gl;
  ImageView preview;
  TextView status;
  Button done;
  boolean requested;
  volatile boolean active;
  volatile boolean finishRequested,exiting;
  int texture;
  long start,last,display;
  private void exit(String reason){
    if(exiting)return;
    exiting=true;
    runOnUiThread(()->{
      if(reason!=null)clear();
      setResult(reason==null?RESULT_OK:RESULT_CANCELED,new Intent().putExtra("message",reason).putExtra("count",shots.size()));
      finish();
    });
  }
  @Override public void onCreate(Bundle b){
    super.onCreate(b);clear();
    FrameLayout root=new FrameLayout(this);
    root.setBackgroundColor(Color.BLACK);
    gl=new GLSurfaceView(this);gl.setEGLContextClientVersion(2);gl.setRenderer(this);
    gl.onPause();
    root.addView(gl,new FrameLayout.LayoutParams(1,1));
    preview=new ImageView(this);root.addView(preview);
    status=new TextView(this);status.setTextColor(Color.WHITE);status.setBackgroundColor(0xba123d35);
    status.setTextSize(16);status.setPadding(24,18,24,18);status.setText("正在启动深度相机，请横握手机");
    root.addView(status,new FrameLayout.LayoutParams(-1,-2,Gravity.TOP));
    done=new Button(this);done.setText("完成扫描");done.setEnabled(false);
    done.setOnClickListener(v->{done.setEnabled(false);finishRequested=true;});
    root.addView(done,new FrameLayout.LayoutParams(-2,-2,Gravity.BOTTOM|Gravity.RIGHT));
    Button cancel=new Button(this);cancel.setText("取消");cancel.setOnClickListener(v->exit("已取消深度扫描"));
    root.addView(cancel,new FrameLayout.LayoutParams(-2,-2,Gravity.BOTTOM|Gravity.LEFT));
    setContentView(root);
  }
  @Override public void onResume(){
    super.onResume();
    if(exiting)return;
    try{
      if(session==null){
        if(ArCoreApk.getInstance().requestInstall(this,!requested)==ArCoreApk.InstallStatus.INSTALL_REQUESTED){
          requested=true;return;
        }
        session=new Session(this);
        if(!session.isDepthModeSupported(Config.DepthMode.AUTOMATIC)){
          exit("此设备不支持 ARCore 深度，请改用视频走拍");return;
        }
        Config config=new Config(session);
        config.setDepthMode(Config.DepthMode.AUTOMATIC);
        config.setFocusMode(Config.FocusMode.AUTO);
        session.configure(config);
      }
      android.util.DisplayMetrics dm=getResources().getDisplayMetrics();
      session.setDisplayGeometry(getWindowManager().getDefaultDisplay().getRotation(),dm.widthPixels,dm.heightPixels);
      session.resume();active=true;gl.onResume();
    }catch(Exception|LinkageError e){exit("无法使用 ARCore，请检查设备支持、相机权限和 Google Play AR 服务，或改用视频走拍");}
  }
  @Override public void onPause(){
    if(active){
      gl.onPause();session.pause();active=false;
      if(!exiting)exit("深度扫描已中断，请保持应用在前台");
    }
    super.onPause();
  }
  @Override public void onDestroy(){
    if(session!=null){Session old=session;new Thread(old::close).start();}
    super.onDestroy();
  }
  public void onSurfaceCreated(GL10 unused,EGLConfig config){
    int[] ids=new int[1];GLES20.glGenTextures(1,ids,0);texture=ids[0];
    GLES20.glBindTexture(0x8D65,texture);
    GLES20.glTexParameteri(0x8D65,GLES20.GL_TEXTURE_MIN_FILTER,GLES20.GL_LINEAR);
    GLES20.glTexParameteri(0x8D65,GLES20.GL_TEXTURE_MAG_FILTER,GLES20.GL_LINEAR);
  }
  public void onSurfaceChanged(GL10 gl,int w,int h){}
  private static double dist(Pose a,Pose b){
    float x=a.tx()-b.tx(),y=a.ty()-b.ty(),z=a.tz()-b.tz();return Math.sqrt(x*x+y*y+z*z);
  }
  private static double facing(Pose a,Pose b){
    float[] x=a.getZAxis(),y=b.getZAxis();return x[0]*y[0]+x[1]*y[1]+x[2]*y[2];
  }
  private void complete() throws Exception{
    ArrayList<String> out=new ArrayList<>();
    for(Shot s:shots){
      if(s.base.getTrackingState()!=TrackingState.TRACKING)continue;
      Pose p=s.current();
      s.data.put("position",new JSONArray(p.getTranslation())).put("rotation",new JSONArray(p.getRotationQuaternion()));
      out.add(s.data.toString());
    }
    if(out.size()!=shots.size()){exit("跟踪中断，请沿原路径重新扫描");return;}
    if(exiting)return;
    packets=out.toArray(new String[0]);exit(null);
  }
  public void onDrawFrame(GL10 unused){
    if(exiting||session==null||!active)return;
    try{
      session.setCameraTextureName(texture);
      Frame f=session.update();
      if(finishRequested){complete();return;}
      long now=f.getTimestamp();
      if(now-display<120000000L)return;
      display=now;
      Camera c=f.getCamera();
      boolean ok=c.getTrackingState()==TrackingState.TRACKING;
      Pose p=c.getPose();
      Shot prev=shots.isEmpty()?null:shots.get(shots.size()-1);
      boolean ready=ok&&shots.size()<48&&(prev==null||now-last>380000000L&&
        (dist(prev.current(),p)>.38||facing(prev.current(),p)<.953));
      try(Image image=f.acquireCameraImage()){
        Bitmap photo=color(image);
        String note=!ok?"正在定位，请缓慢侧移，保持纹理可见":"缓慢行走，过门时拍到两边门框，转弯时放慢";
        if(ready){
          try(Image depth=f.acquireDepthImage16Bits()){
            if(Math.abs(depth.getTimestamp()-now)<100000000L&&Math.abs(image.getTimestamp()-now)<50000000L){
              byte[] raw=aligned(f,image,depth);
              if(raw!=null){
                Shot s=new Shot();
                s.base=prev==null||dist(prev.base.getPose(),p)>3?session.createAnchor(p):prev.base;
                s.relative=s.base.getPose().inverse().compose(p);
                if(prev==null)start=now;
                ByteArrayOutputStream jpg=new ByteArrayOutputStream();photo.compress(Bitmap.CompressFormat.JPEG,91,jpg);
                CameraIntrinsics k=c.getImageIntrinsics();
                s.data=new JSONObject().put("time",(now-start)/1e9).put("w",image.getWidth()).put("h",image.getHeight())
                  .put("f",new JSONArray(k.getFocalLength())).put("center",new JSONArray(k.getPrincipalPoint()))
                  .put("jpeg",Base64.encodeToString(jpg.toByteArray(),Base64.NO_WRAP)).put("mm",Base64.encodeToString(raw,Base64.NO_WRAP));
                shots.add(s);last=now;
              }else note="深度覆盖不足，请避开强反光并缓慢侧移";
            }
          }catch(NotYetAvailableException wait){note="等待深度，请缓慢侧移";}
        }
        int n=shots.size();String hint=n+" / 48   ·   "+(n>=48?"已达上限，请完成扫描":note);
        runOnUiThread(()->{if(!exiting){preview.setImageBitmap(photo);status.setText(hint);done.setEnabled(n>=3&&!finishRequested);}});
      }
    }catch(NotYetAvailableException wait){}catch(Exception|LinkageError e){exit("深度采集失败，请重新扫描或使用视频走拍");}
  }
  private static byte[] aligned(Frame f,Image rgb,Image depth){
    float[] uv=new float[6];
    f.transformCoordinates2d(Coordinates2d.IMAGE_PIXELS,new float[]{0,0,rgb.getWidth(),0,0,rgb.getHeight()},Coordinates2d.TEXTURE_NORMALIZED,uv);
    Image.Plane plane=depth.getPlanes()[0];
    ByteBuffer src=plane.getBuffer().order(ByteOrder.nativeOrder());
    int n=192,count=0;
    ByteBuffer dst=ByteBuffer.allocate(n*n*2).order(ByteOrder.LITTLE_ENDIAN);
    for(int y=0;y<n;y++)for(int x=0;x<n;x++){
      float a=(x+.5f)/n,b=(y+.5f)/n;
      int u=(int)Math.floor((uv[0]+a*(uv[2]-uv[0])+b*(uv[4]-uv[0]))*depth.getWidth());
      int v=(int)Math.floor((uv[1]+a*(uv[3]-uv[1])+b*(uv[5]-uv[1]))*depth.getHeight());
      int d=0;
      if(u>=0&&u<depth.getWidth()&&v>=0&&v<depth.getHeight())
        d=src.getShort(v*plane.getRowStride()+u*plane.getPixelStride())&65535;
      if(d<200||d>12000)d=0;else count++;
      dst.putShort((short)d);
    }
    return count>n*n*.35?dst.array():null;
  }
  private static int clamp(int x){return Math.max(0,Math.min(255,x));}
  private static Bitmap color(Image img){
    Image.Plane[] p=img.getPlanes();
    ByteBuffer y=p[0].getBuffer(),u=p[1].getBuffer(),v=p[2].getBuffer();
    int w=img.getWidth(),h=img.getHeight(),step=Math.max(1,(w+799)/800);
    int[] data=new int[(w/step)*(h/step)];
    int ry=p[0].getRowStride(),ru=p[1].getRowStride(),rv=p[2].getRowStride();
    int sy=p[0].getPixelStride(),su=p[1].getPixelStride(),sv=p[2].getPixelStride();
    for(int j=0;j<h/step;j++)for(int i=0;i<w/step;i++){
      int a=i*step,b=j*step;
      int Y=298*((y.get(b*ry+a*sy)&255)-16),U=(u.get(b/2*ru+a/2*su)&255)-128,V=(v.get(b/2*rv+a/2*sv)&255)-128;
      data[j*(w/step)+i]=Color.rgb(clamp((Y+409*V+128)>>8),clamp((Y-100*U-208*V+128)>>8),clamp((Y+516*U+128)>>8));
    }
    return Bitmap.createBitmap(data,w/step,h/step,Bitmap.Config.ARGB_8888);
  }
}

