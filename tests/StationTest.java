package cn.qiheng.space;
import java.nio.file.*;
import java.io.*;
public class StationTest {
  public static void main(String[] args)throws Exception{
    String[] ticket=new BufferedReader(new InputStreamReader(System.in)).readLine().split("\\|");
    if(Workstation.localAddress("127.0.0.1")||Workstation.localAddress("198.51.100.1")||
        !Workstation.localAddress("192.168.3.77"))throw new AssertionError();
    Workstation w=new Workstation(ticket[1],ticket[2],ticket[3]);
    String result=new String(w.post("pair",new byte[0]),"UTF-8");
    w.session=result.split("\"session\": \"")[1].split("\"")[0];
    w.deadline=System.nanoTime()+100000000000L;
    try{w.post("pair",new byte[0]);throw new AssertionError();}catch(IOException expected){}
    System.out.println(new String(w.post("device",new byte[0]),"UTF-8"));
    byte[] bytes=w.post("train",Files.readAllBytes(Paths.get(args[0])));
    if(bytes.length<15000)throw new AssertionError();
    w.post("close",new byte[0]);
    try{w.post("device",new byte[0]);throw new AssertionError();}catch(IOException expected){}
    System.out.println("PASS TLS pairing, one-time QR, GPU training and revocation");
  }
}
