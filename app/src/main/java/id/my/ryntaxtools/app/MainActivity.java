package id.my.ryntaxtools.app;

import android.content.ComponentCallbacks2;
import android.content.Context;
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

    /* Pakai WebView yang sudah ada (musik dan halaman tidak dimuat ulang) */
    static Intent intent(Context c) {
        return new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
    }

    /* Kembali ke Beranda native tanpa menutup WebView */
    private void keBeranda() {
        startActivity(new Intent(this, HomeActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_NO_USER_ACTION));
    }

    /* true = halaman sekarang dibuka dari tool di Beranda native */
    private boolean toolDariBeranda;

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
        if (savedInstanceState == null && !getIntent().hasExtra("rx_tool") && !getIntent().hasExtra("rx_page")) RxSplash.show(this);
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
                WebView wv = getBridge() == null ? null : getBridge().getWebView();
                if (wv == null) {
                    keBeranda();
                    return;
                }
                /* Tool dari Beranda native: begitu web mundur ke berandanya sendiri, langsung ke Beranda native */
                wv.evaluateJavascript(
                        "(function(){try{if(!window.__rtBack)return 'none';var h=function(){var p=document.querySelector('.page.active');return !p||p.id==='home-page'};"
                                + "var a=h(),r=window.__rtBack();return " + toolDariBeranda + "&&!a&&h()?'exit':r}catch(e){return 'none'}})()",
                        value -> {
                            if (value != null && value.contains("handled")) return;
                            if ((value == null || !value.contains("exit")) && wv.canGoBack()) { wv.goBack(); return; }
                            toolDariBeranda = false;
                            keBeranda();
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

    /* Tool atau halaman yang dipilih di Beranda native dibuka begitu web siap */
    private int openTries = 0;
    private final Runnable bukaDariBeranda = () -> openFromHome(openTries + 1);

    private void openFromHome(final int tries) {
        idleH.removeCallbacks(bukaDariBeranda); /* hanya satu antrean percobaan */
        openTries = tries;
        final String id = getIntent().getStringExtra("rx_tool");
        final String page = getIntent().getStringExtra("rx_page");
        if ((id == null && page == null) || tries > 60 || webView() == null) return;
        final String js;
        if (id != null) {
            js = "(function(){try{if(document.readyState!=='complete')return 'wait';var k="
                    + org.json.JSONObject.quote(id) + ",f=function(x){return x.id===k};"
                    + "var t=(window.tools||[]).find(f)||TOOLS.find(f);if(!t)return 'wait';openToolDetail(t);return 'ok'}catch(e){return 'wait'}})()";
        } else {
            js = "(function(){try{if(document.readyState!=='complete')return 'wait';var k=" + org.json.JSONObject.quote(page)
                    + ";var q=k==='ai'?'#rx-dock [data-d=\"ai\"]':'#rx-dock [data-d=\"'+k+'\"]';"
                    + "var e=document.querySelector(q);if(!e)return 'wait';e.click();return 'ok'}catch(e){return 'wait'}})()";
        }
        webView().evaluateJavascript(js, v -> {
            if (v != null && v.contains("ok")) {
                toolDariBeranda = id != null;
                getIntent().removeExtra("rx_tool");
                getIntent().removeExtra("rx_page");
            } else {
                idleH.postDelayed(bukaDariBeranda, 500);
            }
        });
    }

    /* Samakan sesi login native dengan web; diulang sebentar karena halaman mungkin belum dimuat */
    private void samakanSesi(final int ke) {
        final WebView wv = webView();
        final String js = RxSupabase.skripSamakan(this);
        if (ke == 0) RxSupabase.batalGoogle(this); /* login Google native yang ditinggalkan tidak lagi ditunggu */
        if (wv != null && js != null) wv.evaluateJavascript(js, v -> {
            if (v != null && v.contains("keluar")) RxSupabase.selesaiKeluarWeb(this);
        });
        if (ke < 4) idleH.postDelayed(() -> samakanSesi(ke + 1), 1500);
        else bacaSesiWeb();
    }

    private void bacaSesiWeb() {
        final WebView wv = webView();
        if (wv != null) wv.evaluateJavascript(RxSupabase.skripBacaWeb(), v -> RxSupabase.terimaDariWeb(this, v));
        /* pindahkan data lama dari web ke native, sekali saja per kunci */
        final android.content.SharedPreferences sp = getSharedPreferences("alltools", 0);
        if (wv != null) for (final String k : new String[]{"alltools-keuangan", "alltools-streak-sekolah", "alltools-kontrol", "alltools-tidur", "alltools-layar", "alltools-juz"})
            if (!sp.contains(k)) wv.evaluateJavascript("localStorage.getItem('" + k + "')", v -> {
                try {
                    Object o = new org.json.JSONTokener(v).nextValue();
                    if (!(o instanceof String)) return;
                    sp.edit().putString(k, (String) o).apply();
                    /* batalkan notifikasi versi web agar tidak ganda, lalu jadwalkan versi native */
                    if (k.equals("alltools-tidur")) { wv.evaluateJavascript("window.RxNotif&&RxNotif.cancel([4101])", null); RxIngat.tidur(this); }
                    if (k.equals("alltools-layar")) { wv.evaluateJavascript("window.RxNotif&&RxNotif.cancel([4201,4210,4211,4212,4213,4214,4215,4216,4217,4218,4219,4220,4221])", null); RxIngat.layar(this); }
                } catch (Exception e) { /* belum ada data */ }
            });
    }

    private WebView webView() {
        try { return getBridge() == null ? null : getBridge().getWebView(); } catch (Exception e) { return null; }
    }

    /* Minta mode layar dengan refresh rate tertinggi pada resolusi yang sama (90/120 Hz). */
    private void refreshTertinggi() {
        if (android.os.Build.VERSION.SDK_INT < 23) return;
        android.view.Display d = getWindowManager().getDefaultDisplay();
        android.view.Display.Mode kini = d.getMode(), top = kini;
        for (android.view.Display.Mode m : d.getSupportedModes())
            if (m.getPhysicalWidth() == kini.getPhysicalWidth()
                    && m.getPhysicalHeight() == kini.getPhysicalHeight()
                    && m.getRefreshRate() > top.getRefreshRate()) top = m;
        android.view.WindowManager.LayoutParams lp = getWindow().getAttributes();
        lp.preferredDisplayModeId = top.getModeId();
        getWindow().setAttributes(lp);
    }

    /* Pengaturan WebView: cepat, hemat, dan aman. Tidak mengubah tampilan sama sekali. */
    private void tuneWebView() {
        WebView wv = webView();
        if (wv == null) return;
        try {
            /* performa: renderer diprioritaskan, layar di Hz tertinggi */
            if (android.os.Build.VERSION.SDK_INT >= 26)
                wv.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
            refreshTertinggi();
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
        MusikActivity.jeda();
        super.onResume();
        MusicService.appVisible = true;
        IslandOverlay.rememberCutout(this);
        IslandOverlay.get(this).hide(); /* Dynamic Island hanya tampil di luar aplikasi: di dalam aplikasi tidak ada pil sama sekali */
        wakeWebView();
        hideStatusBar();
        deliverAuthUrl(0);
        openFromHome(0);
        samakanSesi(0);
    }

    /*
     * Saat layar mati / aplikasi ke latar belakang, WebView ikut dijeda sehingga lagu bisa berhenti.
     * Selama MusicService memutar lagu, WebView dihidupkan lagi supaya audio terus jalan.
     */
    @Override
    public void onPause() {
        super.onPause();
        bacaSesiWeb();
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
}
