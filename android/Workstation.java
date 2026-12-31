package cn.qiheng.space;

import java.io.*;
import java.net.*;
import java.security.KeyStore;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.util.Base64;
import javax.net.ssl.*;

// No system CA changes. This session only trusts the leaf scanned from the workstation.
final class Workstation {
  final String host;
  final String invitation;
  private final SSLSocketFactory tls;
  private volatile HttpsURLConnection active;
  private volatile boolean stopped;
  String session;
  boolean submitted;
  long deadline;

  static boolean localAddress(String ip) {
    String[] octets=ip.split("\\.",-1);
    if(octets.length!=4)return false;
    for(String s:octets)if(!s.matches("0|[1-9][0-9]{0,2}")||Integer.parseInt(s)>255)return false;
    int a=Integer.parseInt(octets[0]),b=Integer.parseInt(octets[1]);
    return a==10||(a==192&&b==168)||(a==172&&b>=16&&b<=31);
  }
  static Workstation parse(String code)throws Exception{
    String[] a=code.split("\\|",-1);
    if(code.length()>2048||a.length!=4||!"QH21".equals(a[0])||!localAddress(a[1])||
       !a[3].matches("[a-zA-Z0-9_-]{32}"))throw new IOException();
    return new Workstation(a[1],a[2],a[3]);
  }
  Workstation(String ip,String cert,String invite)throws Exception{
    host=ip;invitation=invite;
    byte[] der=Base64.getDecoder().decode(cert);
    X509Certificate leaf=(X509Certificate)CertificateFactory.getInstance("X.509")
        .generateCertificate(new ByteArrayInputStream(der));
    leaf.checkValidity();
    leaf.verify(leaf.getPublicKey());
    KeyStore store=KeyStore.getInstance(KeyStore.getDefaultType());
    store.load(null,null);
    store.setCertificateEntry("workstation",leaf);
    TrustManagerFactory factory=TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
    factory.init(store);
    SSLContext context=SSLContext.getInstance("TLS");
    context.init(null,factory.getTrustManagers(),null);
    tls=context.getSocketFactory();
  }
  void stop(){
    stopped=true;
    HttpsURLConnection c=active;
    if(c!=null)c.disconnect();
  }
  byte[] post(String op,byte[] body)throws Exception{
    if(stopped||(!"pair".equals(op)&&(session==null||System.nanoTime()>deadline)))throw new IOException();
    if("train".equals(op)){
      if(submitted)throw new IOException();
      submitted=true;
    }
    URL url=new URL("https",host,7864,"/qiheng/"+op);
    HttpsURLConnection c=(HttpsURLConnection)url.openConnection(Proxy.NO_PROXY);
    active=c;
    try{
      if(stopped)throw new IOException();
      c.setSSLSocketFactory(tls);
      c.setInstanceFollowRedirects(false);
      c.setConnectTimeout(7000);c.setReadTimeout(165000);
      c.setUseCaches(false);c.setRequestMethod("POST");
      c.setRequestProperty("Authorization","Bearer "+("pair".equals(op)?invitation:session));
      c.setRequestProperty("Content-Type","application/octet-stream");
      c.setDoOutput(true);c.setFixedLengthStreamingMode(body.length);
      try(OutputStream out=c.getOutputStream()){out.write(body);}
      if(c.getResponseCode()!=200)throw new IOException();
      int size=c.getContentLength();
      if(size<0||size>18000000)throw new IOException();
      byte[] result=new byte[size];
      try(DataInputStream in=new DataInputStream(c.getInputStream())){in.readFully(result);}
      return result;
    }finally{active=null;c.disconnect();}
  }
}
