package id.my.ryntaxtools.app;

import android.content.ComponentCallbacks2;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    /* ---- lifecycle WebView & pemulihan renderer ---- */
    private final Handler idleH = new Handler(Looper.getMainLooper());
    private final Runnable idlePause = this::idlePauseNow;
    private final Runnable hideBarLater = this::hideStatusBarQuiet;
    private boolean webPaused = false;
    private long rendererGoneAt = 0;
    private int rendererGoneCount = 0;
    private static final long IDLE_PAUSE_MS = 25_000L;
    /* deep link login Google: <appId>://auth-callback?code=... (diteruskan ke window.__rxAuthDeepLink di web) */
    private String pendingAuthUrl = null;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        /* paksa akselerasi GPU untuk jendela (WebView menggambar lewat GPU, bukan CPU) */
        try { getWindow().setFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED, WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED); } catch (Exception e) { /* abaikan */ }
        registerPlugin(WaStickerPlugin.class);
        registerPlugin(MusicNotifPlugin.class);
        registerPlugin(RxDevicePlugin.class);
        super.onCreate(savedInstanceState);
        RxOffline.install(getBridge());
        grabAuthIntent(getIntent());
        hideStatusBar();
        /* animasi masuk RyntaxTools (hanya saat aplikasi dibuka dari awal) */
        if (savedInstanceState == null && !getIntent().hasExtra("rx_tool")) RxSplash.show(this);
        tuneWebView();
        installRendererRecovery();

        /*
         * Tombol kembali: tanyakan dulu ke web (window.__rtBack di native-feel.js).
         *   "handled" -> web sudah menangani (tutup dialog / kembali ke Beranda / pesan "tekan sekali lagi")
         *   "exit"    -> pengguna menekan kembali dua kali di Beranda -> keluar
         *   lainnya   -> perilaku bawaan (mis. situs lama tanpa native-feel.js)
         */
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                final OnBackPressedCallback self = this;
                WebView wv = getBridge() == null ? null : getBridge().getWebView();
                if (wv == null) {
                    fallback(self);
                    return;
                }
                wv.evaluateJavascript(
                        "(function(){try{return window.__rtBack?window.__rtBack():'none'}catch(e){return 'none'}})()",
                        value -> {
                            if (value != null && value.contains("handled")) return;
                            if (value != null && value.contains("exit")) {
                                startActivity(new Intent(MainActivity.this, HomeActivity.class).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));
                                return;
                            }
                            fallback(self);
                        });
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        setIntent(intent);
        grabAuthIntent(intent);
        super.onNewIntent(intent);
        wakeWebView();
        deliverAuthUrl(0);
    }

    private void grabAuthIntent(Intent it) {
        try {
            if (it == null || it.getData() == null) return;
            if (!getPackageName().equals(it.getData().getScheme())) return;
            pendingAuthUrl = it.getDataString();
            it.setData(null); /* jangan diproses dua kali saat Activity dibuat ulang */
        } catch (Exception e) { /* abaikan */ }
    }

    /* Kirim URL ke web; ulangi sampai halaman siap (mis. aplikasi baru dibuka dari deep link) */
    private void deliverAuthUrl(final int tries) {
        final String url = pendingAuthUrl;
        if (url == null) return;
        if (tries > 60) { pendingAuthUrl = null; return; }
        final WebView wv = webView();
        if (wv == null) { idleH.postDelayed(() -> deliverAuthUrl(tries + 1), 500); return; }
        final String js = "(function(){try{return window.__rxAuthDeepLink?(window.__rxAuthDeepLink("
                + org.json.JSONObject.quote(url) + ")?'ok':'no'):'wait'}catch(e){return 'wait'}})()";
        wv.evaluateJavascript(js, value -> {
            if (value != null && value.contains("ok")) { pendingAuthUrl = null; return; }
            idleH.postDelayed(() -> deliverAuthUrl(tries + 1), 500);
        });
    }

    /* Tool yang dipilih di Beranda native dibuka begitu halaman siap */
    private void openFromHome(final int tries) {
        final String id = getIntent().getStringExtra("rx_tool");
        if (id == null || tries > 60 || webView() == null) return;
        final String js = "(function(){try{var t=TOOLS.find(function(x){return x.id===" + org.json.JSONObject.quote(id)
                + "});if(!t||document.readyState!=='complete')return 'wait';openToolDetail(t);return 'ok'}catch(e){return 'wait'}})()";
        webView().evaluateJavascript(js, v -> {
            if (v != null && v.contains("ok")) getIntent().removeExtra("rx_tool");
            else idleH.postDelayed(() -> openFromHome(tries + 1), 500);
        });
    }

    private WebView webView() {
        try { return getBridge() == null ? null : getBridge().getWebView(); } catch (Exception e) { return null; }
    }

    /* Pengaturan WebView: cepat, hemat, dan aman. Tidak mengubah tampilan sama sekali. */
    private void tuneWebView() {
        WebView wv = webView();
        if (wv == null) return;
        try {
            WebSettings st = wv.getSettings();
            st.setMediaPlaybackRequiresUserGesture(false);   /* lagu / video bisa langsung diputar */
            st.setJavaScriptEnabled(true);
            st.setDomStorageEnabled(true);                    /* localStorage / sessionStorage */
            st.setDatabaseEnabled(true);                      /* IndexedDB */
            st.setCacheMode(WebSettings.LOAD_DEFAULT);        /* pakai cache HTTP bila masih segar, jaringan hanya bila perlu */
            st.setLoadsImagesAutomatically(true);
            st.setBlockNetworkImage(false);
            /* keamanan: halaman web tidak boleh membaca berkas lokal lewat file:// */
            st.setAllowFileAccessFromFileURLs(false);
            st.setAllowUniversalAccessFromFileURLs(false);
        } catch (Exception e) { /* abaikan */ }
    }

    /*
     * Proses renderer WebView bisa dimatikan sistem (kehabisan RAM) atau crash.
     * Tanpa penanganan, seluruh aplikasi ikut tertutup. Di sini Activity dibuat ulang (WebView baru),
     * dibatasi 3x per menit supaya tidak terjadi putaran crash tanpa akhir.
     */
    private void installRendererRecovery() {
        if (Build.VERSION.SDK_INT < 26 || getBridge() == null) return;
        try {
            getBridge().addWebViewListener(new WebViewListener() {
                @Override
                public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                    long now = SystemClock.elapsedRealtime();
                    rendererGoneCount = (now - rendererGoneAt < 60_000L) ? rendererGoneCount + 1 : 1;
                    rendererGoneAt = now;
                    if (rendererGoneCount > 3) return false;
                    runOnUiThread(() -> { if (!isFinishing() && !isDestroyed()) recreate(); });
                    return true;
                }
            });
        } catch (Throwable t) { /* versi Capacitor tanpa listener: perilaku bawaan */ }
    }

    /* ---- hemat baterai: WebView dijeda bila aplikasi di latar belakang, tidak ada musik, dan web bilang aman ---- */
    private void scheduleIdlePause() {
        idleH.removeCallbacks(idlePause);
        if (!MusicService.active && !MusicService.hasTrack) idleH.postDelayed(idlePause, IDLE_PAUSE_MS);
    }

    private void idlePauseNow() {
        if (isFinishing() || MusicService.appVisible || MusicService.active || MusicService.hasTrack) return;
        final WebView wv = webView();
        if (wv == null || webPaused) return;
        /* web melaporkan apakah masih ada suara/video/mikrofon/koneksi langsung (window.__rxKeepAlive di rx-perf.js) */
        wv.evaluateJavascript("(function(){try{return window.__rxKeepAlive?!!window.__rxKeepAlive():false}catch(e){return false}})()", value -> {
            if (value != null && value.contains("true")) { scheduleIdlePause(); return; }
            if (isFinishing() || MusicService.appVisible || MusicService.active || MusicService.hasTrack) return;
            try { wv.onPause(); wv.pauseTimers(); webPaused = true; } catch (Exception e) { /* abaikan */ }
        });
    }

    private void wakeWebView() {
        idleH.removeCallbacks(idlePause);
        if (!webPaused) return;
        WebView wv = webView();
        if (wv != null) { try { wv.onResume(); wv.resumeTimers(); } catch (Exception e) { /* abaikan */ } }
        webPaused = false;
    }

    /* Sistem kekurangan RAM: minta halaman melepas cache memori (window.__rxTrim di rx-perf.js) */
    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (level < ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW) return;
        WebView wv = webView();
        if (wv == null || webPaused) return;
        try { wv.evaluateJavascript("(function(){try{window.__rxTrim&&window.__rxTrim(" + level + ")}catch(e){}})()", null); } catch (Exception e) { /* abaikan */ }
    }

    /*
     * Sembunyikan bar status (jam, baterai, sinyal) supaya tidak menimpa header aplikasi.
     * Geser dari tepi atas layar untuk memunculkannya sebentar; otomatis hilang lagi.
     */
    private void hideStatusBar() {
        try {
            Window w = getWindow();
            /* cara lama (semua versi Android): layar penuh tanpa bar status */
            w.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
            if (Build.VERSION.SDK_INT >= 28) {
                WindowManager.LayoutParams lp = w.getAttributes();
                lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                w.setAttributes(lp);
            }
            /* cara baru (Android 11+, edge-to-edge): sembunyikan bar status lewat insets controller */
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
            if (c != null) {
                c.hide(WindowInsetsCompat.Type.statusBars());
                c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
            /* bila bar sempat muncul lagi (geser dari atas, keyboard, dll) sembunyikan kembali */
            final View dv = w.getDecorView();
            dv.setOnSystemUiVisibilityChangeListener(v -> { dv.removeCallbacks(hideBarLater); dv.postDelayed(hideBarLater, 1500); });
        } catch (Exception e) { /* abaikan */ }
    }

    private void hideStatusBarQuiet() {
        try {
            Window w = getWindow();
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
            if (c != null) c.hide(WindowInsetsCompat.Type.statusBars());
        } catch (Exception e) { /* abaikan */ }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) { hideStatusBar(); IslandOverlay.rememberCutout(this); }
    }

    @Override
    public void onResume() {
        super.onResume();
        MusicService.appVisible = true;
        IslandOverlay.rememberCutout(this);
        IslandOverlay.get(this).hide(); /* Dynamic Island hanya tampil di luar aplikasi: di dalam aplikasi tidak ada pil sama sekali */
        wakeWebView();
        hideStatusBar();
        deliverAuthUrl(0);
        openFromHome(0);
    }

    /*
     * Saat layar mati / aplikasi ke latar belakang, WebView ikut dijeda sehingga lagu bisa berhenti.
     * Selama MusicService memutar lagu, WebView dihidupkan lagi supaya audio terus jalan.
     */
    @Override
    public void onPause() {
        super.onPause();
        IslandOverlay.rememberCutout(this); /* posisi kamera, supaya pil pas di tengah kamera */
        keepWebViewAlive();
    }

    @Override
    public void onStop() {
        super.onStop();
        /* onStop (bukan onPause): dialog izin di dalam aplikasi tidak dianggap keluar */
        if (!isChangingConfigurations() && !HomeActivity.visible) {
            MusicService.appVisible = false;
            /* keluar aplikasi saat ada lagu (diputar / dijeda): pil muncul */
            if (MusicService.active || MusicService.hasTrack) IslandOverlay.get(this).show(false);
            scheduleIdlePause();
        }
        keepWebViewAlive();
    }

    @Override
    public void onStart() {
        super.onStart();
        wakeWebView();
    }

    @Override
    public void onDestroy() {
        idleH.removeCallbacksAndMessages(null);
        try {
            View dv = getWindow().getDecorView();
            dv.removeCallbacks(hideBarLater);
            dv.setOnSystemUiVisibilityChangeListener(null); /* lepas referensi ke Activity (cegah memory leak) */
        } catch (Exception e) { /* abaikan */ }
        if (webPaused) { try { WebView wv = webView(); if (wv != null) { wv.resumeTimers(); } } catch (Exception e) { /* abaikan */ } webPaused = false; }
        super.onDestroy();
    }

    private void keepWebViewAlive() {
        if (!MusicService.active || getBridge() == null) return;
        WebView wv = getBridge().getWebView();
        if (wv == null) return;
        wv.onResume();
        wv.resumeTimers();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == PermissionAsk.REQ_NOTIF) PermissionAsk.afterNotif(this);
        else if (requestCode == PermissionAsk.REQ_BT) PermissionAsk.overlay(this, false);
    }

    private void fallback(OnBackPressedCallback self) {
        self.setEnabled(false);
        getOnBackPressedDispatcher().onBackPressed();
        self.setEnabled(true);
    }
}
