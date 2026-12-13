package id.my.ryntaxtools.app;

import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WaStickerPlugin.class);
        registerPlugin(MusicNotifPlugin.class);
        registerPlugin(RxDevicePlugin.class);
        super.onCreate(savedInstanceState);
        hideStatusBar();
        /* animasi masuk RyntaxTools (hanya saat aplikasi dibuka dari awal) */
        if (savedInstanceState == null) RxSplash.show(this);
        try { getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false); } catch (Exception e) { /* abaikan */ }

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
                                finish();
                                return;
                            }
                            fallback(self);
                        });
            }
        });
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
            dv.setOnSystemUiVisibilityChangeListener(v -> dv.postDelayed(this::hideStatusBarQuiet, 1500));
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
        hideStatusBar();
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
        if (!isChangingConfigurations()) {
            MusicService.appVisible = false;
            /* keluar aplikasi saat ada lagu (diputar / dijeda): pil muncul */
            if (MusicService.active || MusicService.hasTrack) IslandOverlay.get(this).show(false);
        }
        keepWebViewAlive();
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
