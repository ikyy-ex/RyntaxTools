package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import android.widget.FrameLayout;

import com.getcapacitor.Bridge;

/*
 * Animasi masuk RyntaxTools (menggantikan logo besar bawaan saat aplikasi dibuka):
 *   titik -> busur memutar -> logo muncul -> nama "RyntaxTools" huruf demi huruf -> tagline -> memudar ke aplikasi.
 * Digambar langsung dengan Canvas (tanpa file video), jadi ringan dan langsung tampil.
 * Overlay ini ditutup setelah animasi selesai DAN halaman web siap (kelas rt-ready dari loader situs),
 * dengan batas waktu supaya tidak menahan pengguna bila jaringan lambat / offline.
 */
public class RxSplash extends View {
    private static final int BG = 0xFF0F1316;
    private static final long MIN_SHOW = 2900;   /* animasi minimal tampil */
    private static final long MAX_SHOW = 9000;   /* batas paling lama menunggu halaman */
    private static final long FADE_OUT = 450;

    private final long t0 = SystemClock.uptimeMillis();
    private final float dp;
    private final Paint pArc = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint pBmp = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final Paint pName = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint pTool = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint pTag = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF oval = new RectF();
    private Bitmap logo;
    private boolean closing = false;

    private static final String N1 = "Ryntax";
    private static final String N2 = "Tools";
    private static final String TAG = "EXPLORE • CREATE • PLAY";

    public RxSplash(Context c) {
        super(c);
        dp = c.getResources().getDisplayMetrics().density;
        setBackgroundColor(BG);
        setClickable(true); /* tahan sentuhan agar tidak tembus ke web saat animasi */
        try {
            int id = c.getResources().getIdentifier("rx_logo_mark", "drawable", c.getPackageName());
            if (id != 0) logo = BitmapFactory.decodeResource(c.getResources(), id);
        } catch (Throwable e) { /* tanpa logo: tetap tampil nama */ }

        pArc.setStyle(Paint.Style.STROKE);
        pArc.setStrokeCap(Paint.Cap.ROUND);
        pArc.setStrokeWidth(3.2f * dp);
        pArc.setColor(Color.WHITE);

        pName.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        pName.setTextSize(30 * dp);
        pName.setColor(Color.WHITE);
        pName.setLetterSpacing(0.02f);

        pTool.setTypeface(Typeface.create("sans-serif-light", Typeface.NORMAL));
        pTool.setTextSize(30 * dp);
        pTool.setColor(0xFFC9CCD1);
        pTool.setLetterSpacing(0.02f);

        pTag.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        pTag.setTextSize(10.5f * dp);
        pTag.setColor(0xFF8F9399);
        pTag.setLetterSpacing(0.28f);
    }

    /* ---- easing ---- */
    private static float clamp(float v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
    private static float seg(float t, float a, float b) { return clamp((t - a) / (b - a)); }
    private static float easeOut(float x) { float p = 1 - x; return 1 - p * p * p; }
    private static float easeInOut(float x) { return x < .5f ? 4 * x * x * x : 1 - (float) Math.pow(-2 * x + 2, 3) / 2; }
    private static float backOut(float x) { float c1 = 1.4f, c3 = c1 + 1; float p = x - 1; return 1 + c3 * p * p * p + c1 * p * p; }

    @Override
    protected void onDraw(Canvas cv) {
        super.onDraw(cv);
        float t = SystemClock.uptimeMillis() - t0; /* ms */
        int w = getWidth(), h = getHeight();
        float cx = w / 2f;
        float logoSize = Math.min(w * 0.42f, 170 * dp);
        float cy = h * 0.42f;

        /* 1) titik -> busur memutar mengelilingi tempat logo */
        float arcIn = seg(t, 80, 1150);
        float arcOut = seg(t, 1050, 1600);
        float rad = logoSize * 0.62f * (1 + 0.18f * easeOut(arcOut));
        float sweep = 12 + 318 * easeInOut(arcIn);
        float start = -90 + 360 * easeInOut(seg(t, 80, 1350));
        int a = (int) (255 * seg(t, 0, 160) * (1 - arcOut));
        if (a > 0) {
            pArc.setAlpha(a);
            oval.set(cx - rad, cy - rad, cx + rad, cy + rad);
            cv.drawArc(oval, start, sweep, false, pArc);
        }

        /* 2) logo muncul (membesar sedikit dengan efek pantul) */
        float lg = seg(t, 950, 1550);
        if (logo != null && lg > 0) {
            float sc = 0.78f + 0.22f * backOut(lg);
            pBmp.setAlpha((int) (255 * easeOut(lg)));
            float half = logoSize / 2f * sc;
            cv.drawBitmap(logo, null, new RectF(cx - half, cy - half, cx + half, cy + half), pBmp);
        }

        /* 3) nama RyntaxTools muncul huruf demi huruf */
        String all = N1 + N2;
        float w1 = pName.measureText(N1);
        float w2 = pTool.measureText(N2);
        float x = cx - (w1 + w2) / 2f;
        float yName = cy + logoSize / 2f + 52 * dp;
        for (int i = 0; i < all.length(); i++) {
            boolean first = i < N1.length();
            Paint p = first ? pName : pTool;
            String ch = String.valueOf(all.charAt(i));
            float prefix = first ? p.measureText(N1.substring(0, i)) : w1 + p.measureText(N2.substring(0, i - N1.length()));
            float k = easeOut(seg(t, 1450 + i * 60, 1450 + i * 60 + 420));
            if (k <= 0) continue;
            p.setAlpha((int) (255 * k));
            cv.drawText(ch, x + prefix, yName + (1 - k) * 12 * dp, p);
        }

        /* 4) tagline */
        float tg = easeOut(seg(t, 2250, 2800));
        if (tg > 0) {
            pTag.setAlpha((int) (255 * tg));
            float tw = pTag.measureText(TAG);
            cv.drawText(TAG, cx - tw / 2f, yName + 30 * dp + (1 - tg) * 8 * dp, pTag);
        }

        if (!closing) postInvalidateOnAnimation();
    }

    /* ---------- pemasangan & penutupan ---------- */

    public static void show(final Activity act) {
        try {
            final ViewGroup root = act.findViewById(android.R.id.content);
            if (root == null) return;
            final RxSplash v = new RxSplash(act);
            v.setLayoutParams(new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            v.setElevation(1000f * v.dp);
            root.addView(v);
            v.watch(act);
        } catch (Throwable e) { /* gagal menampilkan animasi: aplikasi tetap jalan normal */ }
    }

    private void watch(final Activity act) {
        final Handler hd = new Handler(Looper.getMainLooper());
        final Runnable[] loop = new Runnable[1];
        loop[0] = new Runnable() {
            @Override public void run() {
                if (closing) return;
                long el = SystemClock.uptimeMillis() - t0;
                if (el >= MAX_SHOW) { close(); return; }
                if (el < MIN_SHOW) { hd.postDelayed(this, 120); return; }
                WebView wv = null;
                try { Bridge b = ((com.getcapacitor.BridgeActivity) act).getBridge(); wv = b == null ? null : b.getWebView(); } catch (Throwable e) { /* abaikan */ }
                if (wv == null) { close(); return; }
                try {
                    String u = wv.getUrl();
                    if (u == null || !u.startsWith("http") || wv.getProgress() < 100) { hd.postDelayed(this, 150); return; }
                    wv.evaluateJavascript(
                            "(function(){try{var d=document.documentElement;return d.classList.contains('rt-ready')||!document.getElementById('rt-loader')}catch(e){return true}})()",
                            new ValueCallback<String>() {
                                @Override public void onReceiveValue(String val) {
                                    if (val != null && val.contains("true")) close();
                                    else hd.postDelayed(loop[0], 150);
                                }
                            });
                } catch (Throwable e) { close(); }
            }
        };
        hd.postDelayed(loop[0], 200);
    }

    private void close() {
        if (closing) return;
        closing = true;
        animate().alpha(0f).setDuration(FADE_OUT).withEndAction(new Runnable() {
            @Override public void run() {
                try { ViewGroup p = (ViewGroup) getParent(); if (p != null) p.removeView(RxSplash.this); } catch (Throwable e) { /* abaikan */ }
            }
        }).start();
    }
}
