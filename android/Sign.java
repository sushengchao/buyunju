import com.android.apksig.*;
import java.io.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.Collections;
public class Sign{
  public static void main(String[] args)throws Exception{
    char[] pass=System.getenv("QIHENG_SIGN_PASS").toCharArray();
    KeyStore ks=KeyStore.getInstance("PKCS12");
    try(InputStream is=new FileInputStream(args[0])){ks.load(is,pass);}
    ApkSigner.SignerConfig config=new ApkSigner.SignerConfig.Builder(args[3],(PrivateKey)ks.getKey(args[3],pass),Collections.singletonList((X509Certificate)ks.getCertificate(args[3]))).build();
    File apk=new File(args[2]);
    new ApkSigner.Builder(Collections.singletonList(config)).setInputApk(new File(args[1])).setOutputApk(apk).setV4SigningEnabled(false).setV3SigningEnabled(true).setV2SigningEnabled(true).build().sign();
    ApkVerifier.Result v=new ApkVerifier.Builder(apk).build().verify();
    System.out.println("Signature valid: "+v.isVerified()+" / v2: "+v.isVerifiedUsingV2Scheme()+" / v3: "+v.isVerifiedUsingV3Scheme());
    if(!v.isVerified())throw new Exception(v.getErrors().toString());
  }
}
