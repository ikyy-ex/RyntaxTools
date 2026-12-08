package id.my.ryntaxtools.app;

import android.os.Bundle;
import android.view.Window;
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
        super.onCreate(savedInstanceState);
        hideStatusBar();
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
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
            if (c == null) return;
            c.hide(WindowInsetsCompat.Type.statusBars());
            c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } catch (Exception e) { /* abaikan */ }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideStatusBar();
    }

    @Override
    public void onResume() {
        super.onResume();
        hideStatusBar();
    }

    /*
     * Saat layar mati / aplikasi ke latar belakang, WebView ikut dijeda sehingga lagu bisa berhenti.
     * Selama MusicService memutar lagu, WebView dihidupkan lagi supaya audio terus jalan.
     */
    @Override
    public void onPause() {
        super.onPause();
        keepWebViewAlive();
    }

    @Override
    public void onStop() {
        super.onStop();
        keepWebViewAlive();
    }

    private void keepWebViewAlive() {
        if (!MusicService.active || getBridge() == null) return;
        WebView wv = getBridge().getWebView();
        if (wv == null) return;
        wv.onResume();
        wv.resumeTimers();
    }

    private void fallback(OnBackPressedCallback self) {
        self.setEnabled(false);
        getOnBackPressedDispatcher().onBackPressed();
        self.setEnabled(true);
    }
}
