package id.my.ryntaxtools.nativeapp;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.*;

/** Seluruh fitur dan tampilan web RyntaxTools di dalam aplikasi. */
public class WebActivity extends Activity {
    private WebView web;
    private ValueCallback<Uri[]> picker;

    static boolean ours(Uri u) {
        String h = u.getHost();
        return "https".equals(u.getScheme()) && h != null
            && (h.equals("ryntaxtools.my.id") || h.endsWith(".ryntaxtools.my.id"));
    }

    private void external(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setFitsSystemWindows(true);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (ours(r.getUrl())) return false;
                external(r.getUrl());
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                try { startActivityForResult(p.createIntent(), 1); }
                catch (Exception e) { picker = null; return false; }
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest r) {
                boolean mic = ours(r.getOrigin()) && java.util.Arrays.asList(r.getResources())
                    .contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
                if (!mic) { r.deny(); return; }
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == 0)
                    r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                else {
                    r.deny();
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 2);
                }
            }
        });
        web.setDownloadListener((url, agent, disposition, mime, length) -> {
            try {
                String name = URLUtil.guessFileName(url, disposition, mime);
                DownloadManager.Request q = new DownloadManager.Request(Uri.parse(url));
                q.addRequestHeader("User-Agent", agent);
                q.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                q.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
                ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(q);
            } catch (Exception e) { external(Uri.parse(url)); }
        });
        if (state == null || web.restoreState(state) == null)
            web.loadUrl("https://www.ryntaxtools.my.id");
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (code != 1 || picker == null) return;
        picker.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        picker = null;
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
