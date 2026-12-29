package id.my.ryntaxtools.app;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.webkit.*;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;

import java.io.InputStream;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Map;

/* Online: perilaku sama seperti biasa. Offline: berkas web & pustaka dibaca dari dalam APK. */
public class RxOffline extends BridgeWebViewClient {
    private final Context ctx;

    private RxOffline(Bridge bridge) { super(bridge); ctx = bridge.getContext(); }

    public static void install(final Bridge bridge) {
        bridge.setWebViewClient(new RxOffline(bridge));
        if (Build.VERSION.SDK_INT >= 24) {
            ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) {
                    WebResourceResponse res = dariApk(bridge.getContext(), r);
                    return res != null ? res : bridge.getLocalServer().shouldInterceptRequest(r);
                }
            });
        }
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest r) {
        WebResourceResponse res = dariApk(ctx, r);
        return res != null ? res : super.shouldInterceptRequest(view, r);
    }

    private static boolean online(Context c) {
        try {
            ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkCapabilities n = cm.getNetworkCapabilities(cm.getActiveNetwork());
            return n != null && n.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        } catch (Throwable t) { return true; }
    }

    private static WebResourceResponse dariApk(Context c, WebResourceRequest r) {
        try {
            Uri u = r.getUrl();
            String host = u.getHost(), path = u.getPath();
            if (host == null || path == null || !"GET".equals(r.getMethod())
                    || r.getRequestHeaders().containsKey("Range") || online(c)) return null;
            String file, name = path;
            if (host.equals("ryntaxtools.my.id") || host.endsWith(".ryntaxtools.my.id")
                    || host.equals(Uri.parse(BuildConfig.SERVER).getHost())) {
                if (path.startsWith("/api/") || path.equals("/sw.js")) return null;
                if (path.isEmpty() || path.equals("/")) name = "/index.html";
                file = "public" + name;
            } else {
                StringBuilder h = new StringBuilder();
                for (byte b : MessageDigest.getInstance("MD5").digest(u.toString().getBytes("UTF-8")))
                    h.append(String.format("%02x", b));
                file = "cdn/" + h;
                if (host.equals("fonts.googleapis.com")) name = ".css";
                else if (host.equals("esm.sh") || host.equals("cdn.tailwindcss.com")) name = ".js";
            }
            InputStream in = c.getAssets().open(file);
            Map<String, String> head = new HashMap<>();
            head.put("Access-Control-Allow-Origin", "*");
            head.put("X-Rx-Apk", "1");
            return new WebResourceResponse(mime(name), "utf-8", 200, "OK", head, in);
        } catch (Exception e) { return null; /* tidak ada di APK */ }
    }

    private static String mime(String n) {
        String ext = n.substring(n.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT);
        if (ext.equals("js") || ext.equals("mjs")) return "text/javascript";
        if (ext.equals("json")) return "application/json";
        if (ext.equals("svg")) return "image/svg+xml";
        if (ext.equals("woff2")) return "font/woff2";
        String m = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        return m != null ? m : "application/octet-stream";
    }
}
