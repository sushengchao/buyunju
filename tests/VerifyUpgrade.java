import com.android.apksig.ApkVerifier;
import java.io.File;
import java.util.Arrays;
public class VerifyUpgrade {
    public static void main(String[] paths) throws Exception {
        byte[] certificate = null;
        for (String path : paths) {
            ApkVerifier.Result v = new ApkVerifier.Builder(new File(path)).build().verify();
            if (!v.isVerified() || !v.isVerifiedUsingV2Scheme() || !v.isVerifiedUsingV3Scheme() ||
                v.getSignerCertificates().size()!=1) throw new AssertionError(v.getErrors());
            byte[] current = v.getSignerCertificates().get(0).getEncoded();
            if (certificate != null && !Arrays.equals(certificate,current))
                throw new AssertionError("Different signing certificate");
            certificate = current;
        }
        System.out.println("PASS v2 / v3 verification and same signing certificate for 3.1 and 4.0");
    }
}
