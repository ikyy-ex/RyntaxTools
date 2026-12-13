package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.RenderEffect;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.view.Choreographer;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Outline;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.util.TypedValue;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewOutlineProvider;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * "Dynamic Island" pemutar musik di LUAR aplikasi, digambar lewat WindowManager (butuh izin
 * "Tampil di atas aplikasi lain"). Pil ringkas (sampul + gelombang) selama lagu diputar; ketuk untuk mekar
 * menjadi kartu pemutar. Ketuk di luar / geser ke atas = kembali ke pil; geser pil ke atas = tutup.
 * Posisi: tepat di tengah lubang kamera (sama seperti Dynamic Island versi web di dalam aplikasi), dibaca dari
 * DisplayCutout. Posisinya mutlak dari tepi atas layar (FLAG_LAYOUT_NO_LIMITS) supaya tidak bergeser-geser ketika
 * aplikasi di depan mengubah status bar / mode layar penuh.
 *
 * Ukuran pil (264x64 u), kartu (702x321 u), radius, posisi, dan fisika pegas TIDAK diubah. Yang ditambahkan:
 *  - pil: cincin baterai + jam di samping lubang kamera;
 *  - kartu: tiga halaman yang digeser (Pemutar, Lirik langsung, Jam) dengan titik halaman + panah, header tanggal/jam,
 *    bilah progres yang bisa diseret, lirik tersinkron yang bergulir otomatis (ketuk baris = loncat ke sana).
 */
public class IslandOverlay {
    private static final String PREF = "rx_island";
    private static IslandOverlay inst;

    static synchronized IslandOverlay get(Context c) {
        if (inst == null) inst = new IslandOverlay(c.getApplicationContext());
        return inst;
    }

    static boolean canDraw(Context c) { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c); }
    static boolean enabled(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE).getBoolean("enabled", true); }
    static int seconds(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE).getInt("seconds", 6); }
    static void save(Context c, boolean en, int sec) {
        c.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putBoolean("enabled", en).putInt("seconds", Math.max(0, sec)).apply();
        if (!en && inst != null) inst.hide();
    }
    static void openPermission(Context c) {
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + c.getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
        } catch (Exception e) { /* abaikan */ }
    }

    /**
     * Simpan posisi lubang kamera (potret) dari jendela aplikasi, supaya overlay bisa menempatkan pil tepat
     * di tengah kamera, juga di Android 9-10 yang tidak bisa membaca cutout dari WindowManager.
     */
    static void rememberCutout(Activity a) {
        if (Build.VERSION.SDK_INT < 28 || a == null) return;
        try {
            android.util.DisplayMetrics m = a.getResources().getDisplayMetrics();
            if (m.heightPixels < m.widthPixels) return; /* hanya potret */
            WindowInsets wi = a.getWindow().getDecorView().getRootWindowInsets();
            if (wi == null) return;
            DisplayCutout dc = wi.getDisplayCutout();
            int cy = -1, inset = 0;
            if (dc != null) {
                inset = dc.getSafeInsetTop();
                cy = cameraCenter(dc, m.widthPixels, m.heightPixels);
            }
            a.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit()
                    .putInt("cutCy", cy).putInt("cutInset", inset).putInt("cutW", m.widthPixels).apply();
        } catch (Exception e) { /* abaikan */ }
    }

    /** Titik tengah (y) lubang kamera di tepi atas, atau -1 bila tidak ada. */
    private static int cameraCenter(DisplayCutout dc, int sw, int sh) {
        if (dc == null) return -1;
        int best = -1; float bestDx = Float.MAX_VALUE;
        for (Rect r : dc.getBoundingRects()) {
            if (r.isEmpty() || r.top > sh / 6) continue; /* hanya yang menempel di atas layar */
            float dx = Math.abs((r.left + r.right) / 2f - sw / 2f);
            if (dx < bestDx) { bestDx = dx; best = (r.top + r.bottom) / 2; }
        }
        return best;
    }

    private static final int OFF = 0, PILL = 1, CARD = 2;
    private static final float PILL_W = 264, PILL_H = 64, CARD_W = 702, CARD_H = 321, TOP_MIN = 9; /* satuan u: lebar layar = 720 */
    private static final float TOUCH_PAD_DP = 18; /* area sentuh tak terlihat di bawah status bar */
    private static final int MUTED = 0x80FFFFFF;

    private final Context ctx;
    private final WindowManager wm;
    private final Handler h = new Handler(Looper.getMainLooper());
    private FrameLayout stage, island, max, mini, pg0, pg1, pg2;
    private FrameLayout[] pages;
    private GradientDrawable shape;
    private ImageView cover, miniCover, cover1;
    private TextView tTitle, tArtist, tTitle1, tArtist1;
    private Seek seek0, seek1;
    private Icon bPlay, bPlay1, bLike, bLyr, chevL, chevR;
    private Wave wave;
    private Ring miniRing, headRing, bigRing;
    private TextView miniTime, headDate, headTime, bigTime, bigDate, bigNow, bigPct;
    private LyricsView lyricsView;
    private Dots dots;
    private View tintView;
    private int mode = OFF, cardW, page = 0;
    private float radius;
    private boolean playing = false, liked = false, animating = false;
    private long durMs = 0, baseMs = 0, baseAt = 0, lastFrame = 0;
    private String title = "", artist = "";
    private Bitmap art;
    /* tampilan baru: jam/baterai, lirik, warna sampul */
    private float batt = 1f;
    private boolean charging = false;
    private long lastBatt = 0;
    private String lastClock = "", shownKey = null;
    private Bitmap tintFor;
    private final SimpleDateFormat dfTime = new SimpleDateFormat("HH:mm", Locale.getDefault());
    private final SimpleDateFormat dfDate = new SimpleDateFormat("EEE d MMM yyyy", new Locale("id", "ID"));
    private final SimpleDateFormat dfLong = new SimpleDateFormat("EEEE, d MMMM yyyy", new Locale("id", "ID"));
    private String lyTitle = "", lyArtist = "", lyStatus = "none";
    private boolean lySynced = false;
    private String[] lyX = new String[0];
    private long[] lyT = null;
    private int lyVer = 0;
    private Runnable actPlay, actPrev, actNext;

    /* pegas: lebar, tinggi (dp), tampil (0..1), isi kartu (0..1) */
    private final Spring sw = new Spring(PILL_H), sh = new Spring(PILL_H), sa = new Spring(0), sm = new Spring(0), sr = new Spring(0), /* sr = isi pil menajam */
            spg = new Spring(0), spp = new Spring(1); /* spg = halaman kartu (0..2), spp = skala saat pil ditekan */

    private static final class Spring {
        float x, v, to;
        Spring(float s) { x = to = s; }
        void step(float resp, float damp, float dt) {
            float w = (float) (2 * Math.PI) / resp;
            v += (w * w * (to - x) - 2 * damp * w * v) * dt;
            x += v * dt;
        }
        boolean settled() { return Math.abs(to - x) < .002f * (Math.abs(to) + 1) && Math.abs(v) < .05f * (Math.abs(to) + 1); }
        void snap() { x = to; v = 0; }
    }

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (mode == OFF) return;
            if (mode == CARD) paintProgress();
            paintClock();
            h.postDelayed(this, 500);
        }
    };
    private final Runnable collapse = new Runnable() { @Override public void run() { if (mode == CARD && page == 0) setMode(PILL); } };
    private final Runnable idleHide = new Runnable() { @Override public void run() { if (!playing && mode == PILL) setMode(OFF); } };

    private final Choreographer.FrameCallback frame = new Choreographer.FrameCallback() {
        @Override public void doFrame(long now) {
            float left = lastFrame == 0 ? 1f / 60 : Math.min(.05f, (now - lastFrame) / 1e9f);
            lastFrame = now;
            boolean open = mode == CARD;
            while (left > 0) {
                float dt = Math.min(left, 1f / 240); left -= dt;
                sw.step(open ? .38f : .34f, open ? .84f : .68f, dt);
                sh.step(open ? .38f : .28f, open ? .86f : .9f, dt);
                sa.step(mode == OFF ? .3f : .12f, 1f, dt);
                sr.step(.55f, 1f, dt);
                sm.step(open ? .34f : .18f, 1f, dt);
                spg.step(.34f, .9f, dt);
                spp.step(.2f, .8f, dt);
            }
            boolean done = sw.settled() && sh.settled() && sa.settled() && sm.settled() && sr.settled() && spg.settled() && spp.settled();
            if (done) { sw.snap(); sh.snap(); sa.snap(); sm.snap(); sr.snap(); spg.snap(); spp.snap(); }
            apply();
            if (!done) { Choreographer.getInstance().postFrameCallback(this); return; }
            animating = false;
            if (mode == OFF) detach();
            else if (mode == PILL) resize(ue(PILL_W), pillWindowH()); /* jendela diperkecil agar tidak menghalangi sentuhan */
        }
    };

    private IslandOverlay(Context c) {
        ctx = c;
        wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
    }

    private int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, ctx.getResources().getDisplayMetrics())); }

    /** Seperti u(), tapi dibulatkan ke angka genap: pusat jendela dan pusat pil jatuh di piksel yang sama (tanpa goyang 0,5 px). */
    private int ue(float v) { return u(v) & ~1; }

    /** Ukuran sebanding lebar layar (sisi pendek = 720 u), jadi proporsinya sama di semua HP. */
    private int u(float v) {
        android.util.DisplayMetrics m = ctx.getResources().getDisplayMetrics();
        return Math.round(v * Math.min(m.widthPixels, m.heightPixels) / 720f);
    }

    /** Perbarui isi (dipanggil dari MusicService setiap ada data baru). */
    void set(final String t, final String a, final Bitmap b, final long dur, final long pos, final boolean pl) {
        h.post(new Runnable() { @Override public void run() {
            title = t == null ? "" : t; artist = a == null ? "" : a; art = b; durMs = dur; baseMs = pos; baseAt = System.currentTimeMillis();
            boolean changed = playing != pl; playing = pl;
            if (mode != OFF) { paint(); if (changed) armIdle(); }
        } });
    }

    void setLiked(final boolean v) {
        h.post(new Runnable() { @Override public void run() { liked = v; if (mode != OFF) paint(); } });
    }

    /** Tampilkan pil. force=true mengabaikan pengaturan/aplikasi terbuka (dipakai tombol Tes). */
    void show(final boolean force) {
        h.post(new Runnable() { @Override public void run() {
            if (!force && (!enabled(ctx) || MusicService.appVisible)) return;
            if (!canDraw(ctx)) return;
            try {
                if (stage == null) build();
                if (mode == OFF) setMode(PILL); else paint();
                armIdle();
            } catch (Exception e) { mode = OFF; detach(); }
        } });
    }

    void hide() {
        h.post(new Runnable() { @Override public void run() { if (mode != OFF) setMode(OFF); } });
    }

    private void setMode(int m) {
        h.removeCallbacks(collapse); h.removeCallbacks(tick); h.removeCallbacks(idleHide);
        mode = m;
        cardW = ue(CARD_W);
        spp.to = 1;
        long wait = 0; /* beri 2 frame setelah ukuran jendela berubah, supaya animasi tidak tersentak */
        if (m != OFF) {
            if (stage.getParent() == null) {
                sw.x = PILL_H; sh.x = PILL_H; sa.x = 0; sm.x = 0; sr.x = 0; /* mulai dari bulatan kecil */
                sw.v = sh.v = sa.v = sm.v = sr.v = 0;
                page = 0; spg.x = spg.to = 0; spg.v = 0; spp.x = spp.to = 1; spp.v = 0;
                apply();
                wm.addView(stage, params(cardW, u(CARD_H)));
                wait = 32;
            } else { resize(cardW, u(CARD_H)); wait = 32; }
            paint();
            h.post(tick);
        }
        sw.to = m == CARD ? CARD_W : m == PILL ? PILL_W : PILL_H;
        sh.to = m == CARD ? CARD_H : PILL_H;
        sa.to = m == OFF ? 0 : 1;
        sm.to = m == CARD ? 1 : 0;
        sr.to = m == OFF ? 0 : 1;
        if (!animating) { animating = true; lastFrame = 0; Choreographer.getInstance().postFrameCallbackDelayed(frame, wait); }
        armCollapse(); armIdle();
    }

    private void armCollapse() {
        h.removeCallbacks(collapse);
        int s = seconds(ctx);
        if (mode == CARD && s > 0 && page == 0) h.postDelayed(collapse, s * 1000L); /* halaman lirik / jam tetap terbuka */
    }

    private void armIdle() {
        h.removeCallbacks(idleHide);
        if (!playing && mode == PILL) h.postDelayed(idleHide, 8000);
    }

    private void detach() {
        if (stage != null && stage.getParent() != null) {
            try { wm.removeViewImmediate(stage); } catch (Exception e) { /* sudah dilepas */ }
        }
    }

    private void resize(int w, int hgt) {
        if (stage.getParent() == null) return;
        WindowManager.LayoutParams lp = (WindowManager.LayoutParams) stage.getLayoutParams();
        int y = topY();
        if (lp.width == w && lp.height == hgt && lp.y == y) return;
        lp.width = w; lp.height = hgt; lp.y = y; /* y ikut dihitung ulang: layar diputar / kamera berubah */
        wm.updateViewLayout(stage, lp);
    }

    private static float clamp(float v) { return Math.max(0, Math.min(1, v)); }

    private void blur(View v, float r) {
        if (Build.VERSION.SDK_INT >= 31) v.setRenderEffect(r > .5f ? RenderEffect.createBlurEffect(r, r, Shader.TileMode.DECAL) : null);
    }

    /** Terapkan nilai pegas ke tampilan. */
    private void apply() {
        float w = Math.max(64, sw.x), hg = Math.max(52, sh.x), a = clamp(sa.x), m = clamp(sm.x);
        float grow = clamp((hg - PILL_H) / (CARD_H - PILL_H));
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) island.getLayoutParams();
        int iw = ue(w), ih = u(hg);
        if (lp.width != iw || lp.height != ih) { lp.width = iw; lp.height = ih; island.setLayoutParams(lp); }
        radius = Math.min(ih / 2f, u(32 + grow * 38));
        shape.setCornerRadius(radius);
        island.invalidateOutline();
        island.setPivotX(iw / 2f); island.setPivotY(0);
        float sc = (.9f + .1f * a) * spp.x;
        island.setAlpha(a); island.setScaleX(sc); island.setScaleY(sc);

        float cm = clamp((m - .25f) / .75f), k = Math.min(1f, iw / (float) cardW);
        max.setPivotX(cardW / 2f); max.setPivotY(0); max.setScaleX(k); max.setScaleY(k);
        max.setAlpha(cm); max.setVisibility(cm > .01f ? View.VISIBLE : View.INVISIBLE);
        blur(max, (1 - cm) * dp(10));

        /* halaman kartu (Pemutar / Lirik / Jam): bergeser + memudar + sedikit buram, mengikuti pegas halaman */
        if (mode != CARD && m < .01f && (page != 0 || spg.x != 0f)) { page = 0; spg.x = spg.to = 0; spg.v = 0; }
        float pgx = spg.x;
        if (pages != null) {
            for (int i = 0; i < pages.length; i++) {
                float d = i - pgx, ad = Math.abs(d), al = clamp(1f - ad * 1.3f);
                FrameLayout pv = pages[i];
                pv.setAlpha(al); pv.setTranslationX(d * cardW * .2f);
                pv.setVisibility(al > .01f ? View.VISIBLE : View.INVISIBLE);
                blur(pv, ad < .02f ? 0 : Math.min(1f, ad) * dp(9));
            }
            if (dots != null) dots.invalidate();
            if (chevL != null) { chevL.setAlpha(clamp(pgx)); chevR.setAlpha(clamp(2f - pgx)); }
        }

        float pm = mode == CARD ? Math.max(0, 1 - m * 5) : clamp(1 - m * 4) * Math.max(0, 1 - grow * 6);
        pm *= clamp((sr.x - .3f) / .6f);
        mini.setAlpha(pm); mini.setVisibility(pm > .01f ? View.VISIBLE : View.INVISIBLE);
        blur(mini, (1 - pm) * dp(6));
    }

    /** Potret = sisi tinggi lebih besar. Di mode lanskap kamera ada di sisi, jadi pil memakai posisi bawaan. */
    private boolean portrait() {
        android.util.DisplayMetrics m = ctx.getResources().getDisplayMetrics();
        return m.heightPixels >= m.widthPixels;
    }

    /**
     * Posisi y (px dari tepi atas layar) agar pil tepat di tengah kamera.
     * Urutan: cutout asli dari WindowManager (Android 11+) -> cutout yang disimpan MainActivity -> rumus yang sama
     * dengan versi web: max(9u, (inset atas - tinggi pil) / 2).
     */
    private int topY() {
        int pillH = u(PILL_H), cy = -1, inset = 0;
        if (portrait()) {
            android.util.DisplayMetrics m = ctx.getResources().getDisplayMetrics();
            if (Build.VERSION.SDK_INT >= 30) {
                try {
                    DisplayCutout dc = wm.getCurrentWindowMetrics().getWindowInsets().getDisplayCutout();
                    if (dc != null) { inset = dc.getSafeInsetTop(); cy = cameraCenter(dc, m.widthPixels, m.heightPixels); }
                } catch (Exception e) { /* pakai data tersimpan */ }
            }
            if (cy < 0 && inset == 0) {
                SharedPreferences sp = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE);
                int w0 = sp.getInt("cutW", 0);
                if (w0 == m.widthPixels) { cy = sp.getInt("cutCy", -1); inset = sp.getInt("cutInset", 0); }
            }
        }
        int base = cy > 0 ? Math.max(0, cy - pillH / 2) : Math.max(u(TOP_MIN), (inset - pillH) / 2);
        return base;
    }

    /**
     * Tinggi jendela saat berbentuk pil. Sentuhan di area status bar diambil Android, jadi jendela diteruskan
     * (transparan) sampai sedikit di bawah status bar: pil tetap di atas, ketukan tepat di bawahnya diterima.
     */
    private int pillWindowH() {
        return Math.max(u(PILL_H), statusBarHeight() - topY()) + dp(TOUCH_PAD_DP);
    }

    private int statusBarHeight() {
        int id = ctx.getResources().getIdentifier("status_bar_height", "dimen", "android");
        return id > 0 ? ctx.getResources().getDimensionPixelSize(id) : dp(24);
    }

    private WindowManager.LayoutParams params(int w, int hgt) {
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(w, hgt, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                        | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                        | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS /* posisi mutlak: tidak didorong status bar / bar sistem */
                        | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
                PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        lp.windowAnimations = 0;
        noMoveAnimation(lp);
        if (Build.VERSION.SDK_INT >= 28) lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        if (Build.VERSION.SDK_INT >= 30) lp.setFitInsetsTypes(0); /* y dihitung dari tepi atas layar */
        lp.y = topY();
        return lp;
    }

    /**
     * Tanpa ini Android menganimasikan sendiri perpindahan jendela saat lebarnya berubah (pil -> kartu -> pil),
     * sehingga pil tampak terlempar ke samping lalu bergeser kembali ke tengah.
     */
    private static void noMoveAnimation(WindowManager.LayoutParams lp) {
        try {
            java.lang.reflect.Field f = WindowManager.LayoutParams.class.getField("privateFlags");
            f.setInt(lp, f.getInt(lp) | 0x00000040); /* PRIVATE_FLAG_NO_MOVE_ANIMATION */
        } catch (Exception e) { /* tidak tersedia di HP ini */ }
        try {
            WindowManager.LayoutParams.class.getMethod("setCanPlayMoveAnimation", boolean.class).invoke(lp, false); /* Android baru */
        } catch (Exception e) { /* Android lama */ }
    }

    /** Ikon vektor sederhana (kanvas 24x24) supaya tidak bergantung pada ikon bawaan tiap HP. */
    private final class Icon extends View {
        private String name;
        private final float size;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        Icon(String n, float sizeDp) { super(ctx); name = n; size = sizeDp; }
        void set(String n) { if (!n.equals(name)) { name = n; invalidate(); } }
        private void line(Canvas c, float x1, float y1, float x2, float y2) { c.drawLine(x1, y1, x2, y2, p); }
        private void tri(Canvas c, float x1, float y1, float x2, float y2, float x3, float y3) {
            Path t = new Path(); t.moveTo(x1, y1); t.lineTo(x2, y2); t.lineTo(x3, y3); t.close();
            p.setStyle(Paint.Style.FILL_AND_STROKE); c.drawPath(t, p); p.setStyle(Paint.Style.STROKE);
        }
        private void dot(Canvas c, float x, float y, float r) { p.setStyle(Paint.Style.FILL); c.drawCircle(x, y, r, p); p.setStyle(Paint.Style.STROKE); }
        private void arc(Canvas c, float r, float start, float sweep, float cy) { c.drawArc(new RectF(12 - r, cy - r, 12 + r, cy + r), start, sweep, false, p); }
        @Override protected void onDraw(Canvas c) {
            float k = u(size) / 24f;
            c.translate((getWidth() - 24 * k) / 2f, (getHeight() - 24 * k) / 2f); c.scale(k, k);
            p.setColor(name.equals("out") ? 0xB3FFFFFF : name.startsWith("chev") ? 0xA6FFFFFF : Color.WHITE);
            p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.9f); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND);
            switch (name) {
                case "play": tri(c, 7.5f, 5, 19, 12, 7.5f, 19); break;
                case "pause": p.setStrokeWidth(3.8f); p.setStrokeCap(Paint.Cap.BUTT); line(c, 8, 5, 8, 19); line(c, 16, 5, 16, 19); break;
                case "prev": tri(c, 19, 5.5f, 8.5f, 12, 19, 18.5f); p.setStrokeWidth(2.6f); line(c, 5, 5.5f, 5, 18.5f); break;
                case "next": tri(c, 5, 5.5f, 15.5f, 12, 5, 18.5f); p.setStrokeWidth(2.6f); line(c, 19, 5.5f, 19, 18.5f); break;
                case "add": c.drawCircle(12, 12, 9.5f, p); line(c, 12, 7.5f, 12, 16.5f); line(c, 7.5f, 12, 16.5f, 12); break;
                case "added": c.drawCircle(12, 12, 9.5f, p); line(c, 7.5f, 12.5f, 10.5f, 15.5f); line(c, 10.5f, 15.5f, 16.5f, 9); break;
                case "chevL": line(c, 14.5f, 6, 8.5f, 12); line(c, 8.5f, 12, 14.5f, 18); break;
                case "chevR": line(c, 9.5f, 6, 15.5f, 12); line(c, 15.5f, 12, 9.5f, 18); break;
                case "lyr": c.drawRoundRect(new RectF(3, 4, 21, 17), 4.5f, 4.5f, p); tri(c, 8, 17, 8, 21.5f, 12.5f, 17); dot(c, 9, 10.5f, 1.3f); dot(c, 15, 10.5f, 1.3f); break;
                case "out": dot(c, 12, 10, 2); tri(c, 12, 14.5f, 15.5f, 20, 8.5f, 20); arc(c, 5.5f, 135, 270, 10); arc(c, 9.5f, 135, 270, 10); break;
                default: dot(c, 12, 12, 1.8f); arc(c, 5, 135, 90, 12); arc(c, 5, -45, 90, 12); arc(c, 9, 135, 90, 12); arc(c, 9, -45, 90, 12); break;
            }
        }
    }

    /** Enam batang gelombang merah; bergerak selama lagu diputar (animasi hias, bukan membaca audio). */
    private final class Wave extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float[] speed = { 5.1f, 6.5f, 4.4f, 5.9f, 4.8f, 7.1f };
        Wave() { super(ctx); p.setColor(0xFFB3B7BC); }
        @Override protected void onDraw(Canvas c) {
            double t = android.os.SystemClock.uptimeMillis() / 1000.0;
            for (int i = 0; i < 6; i++) {
                float level = playing ? .16f + .84f * (float) Math.abs(Math.sin(t * speed[i] + i * 1.7)) : .16f;
                float x = i * u(6.4f), half = u(38) * level / 2f, mid = getHeight() / 2f;
                c.drawRoundRect(new RectF(x, mid - half, x + u(4), mid + half), u(2), u(2), p);
            }
            if (playing && isShown()) postInvalidateOnAnimation();
        }
    }

    private ImageView art(final float corner) {
        ImageView v = new ImageView(ctx);
        v.setScaleType(ImageView.ScaleType.CENTER_CROP);
        v.setClipToOutline(true);
        v.setOutlineProvider(new ViewOutlineProvider() {
            @Override public void getOutline(View view, Outline o) { o.setRoundRect(0, 0, view.getWidth(), view.getHeight(), u(corner)); }
        });
        v.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[] { 0xFF393A3E, 0xFF5D6167 }));
        return v;
    }

    private TextView text(float sp, int color) {
        TextView t = new TextView(ctx);
        t.setTextColor(color); t.setTextSize(TypedValue.COMPLEX_UNIT_PX, u(sp)); t.setSingleLine(true);
        t.setEllipsize(android.text.TextUtils.TruncateAt.END); t.setIncludeFontPadding(false);
        return t;
    }

    private Icon button(String icon, float size, String label, final Runnable r) {
        final Icon b = new Icon(icon, size);
        b.setContentDescription(label);
        b.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { r.run(); armCollapse(); } });
        b.setOnTouchListener(new View.OnTouchListener() {
            @Override public boolean onTouch(View v, MotionEvent e) {
                int a = e.getActionMasked();
                if (a == MotionEvent.ACTION_DOWN) v.animate().scaleX(.84f).scaleY(.84f).setDuration(90).start();
                else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) v.animate().scaleX(1f).scaleY(1f).setDuration(160).start();
                return false;
            }
        });
        return b;
    }

    private void openApp() {
        try {
            Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
            if (open != null) { open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT); ctx.startActivity(open); }
        } catch (Exception e) { /* abaikan */ }
        setMode(OFF);
    }

    private void share() {
        try {
            Intent s = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, title + " - " + artist);
            ctx.startActivity(Intent.createChooser(s, "Bagikan lagu").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception e) { /* abaikan */ }
        setMode(PILL);
    }

    private static FrameLayout.LayoutParams at(int w, int hgt, int gravity, int left, int top, int right) {
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(w, hgt, gravity);
        lp.setMargins(left, top, right, 0);
        return lp;
    }

    private void build() {
        final int wrap = FrameLayout.LayoutParams.WRAP_CONTENT, match = FrameLayout.LayoutParams.MATCH_PARENT;
        final int tl = Gravity.TOP | Gravity.LEFT, tr = Gravity.TOP | Gravity.RIGHT;
        cardW = ue(CARD_W);
        stage = new FrameLayout(ctx) {
            float x0, y0;
            boolean swiped, hSwipe;
            @Override public boolean onInterceptTouchEvent(MotionEvent e) {
                int a = e.getActionMasked();
                if (a == MotionEvent.ACTION_DOWN) { x0 = e.getRawX(); y0 = e.getRawY(); swiped = false; hSwipe = false; h.removeCallbacks(collapse); }
                else if (a == MotionEvent.ACTION_MOVE) {
                    float dx = e.getRawX() - x0, dy = e.getRawY() - y0;
                    /* geser datar pada kartu = ganti halaman */
                    if (mode == CARD && Math.abs(dx) > dp(24) && Math.abs(dx) > Math.abs(dy) * 1.4f) { hSwipe = true; swiped = true; return true; }
                    if (dy < -dp(20)) { swiped = true; setMode(mode == CARD ? PILL : OFF); return true; }
                }
                else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) armCollapse();
                return false;
            }
            @Override public boolean onTouchEvent(MotionEvent e) {
                int a = e.getActionMasked();
                if (a == MotionEvent.ACTION_OUTSIDE && mode == CARD) setMode(PILL);
                else if (a == MotionEvent.ACTION_UP) {
                    if (hSwipe) {
                        float dx = e.getRawX() - x0;
                        if (dx < -dp(40)) goPage(page + 1); else if (dx > dp(40)) goPage(page - 1);
                        armCollapse();
                    } else if (!swiped && mode == PILL) setMode(CARD); /* ketukan di area tambahan */
                    hSwipe = false; swiped = false;
                } else if (a == MotionEvent.ACTION_CANCEL) { hSwipe = false; swiped = false; }
                return true;
            }
        };

        island = new FrameLayout(ctx);
        shape = new GradientDrawable();
        shape.setColor(Color.BLACK); shape.setStroke(dp(1), 0x17FFFFFF);
        island.setBackground(shape);
        island.setClipToOutline(true);
        island.setOutlineProvider(new ViewOutlineProvider() {
            @Override public void getOutline(View v, Outline o) { o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), radius); }
        });
        island.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { if (mode == PILL) setMode(CARD); } });
        /* umpan balik sentuhan: pil sedikit mengempis saat ditekan lalu memantul kembali */
        island.setOnTouchListener(new View.OnTouchListener() {
            @Override public boolean onTouch(View v, MotionEvent e) {
                int a = e.getActionMasked();
                if (mode == PILL && a == MotionEvent.ACTION_DOWN) { spp.to = .93f; kick(); }
                else if ((a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) && spp.to != 1f) { spp.to = 1f; kick(); }
                return false;
            }
        });
        stage.addView(island, new FrameLayout.LayoutParams(u(PILL_W), u(PILL_H), Gravity.TOP | Gravity.CENTER_HORIZONTAL));

        /* pil ringkas: sampul | cincin baterai | (lubang kamera) | jam | gelombang */
        mini = new FrameLayout(ctx);
        miniCover = art(11);
        mini.addView(miniCover, at(u(40), u(40), Gravity.CENTER_VERTICAL | Gravity.LEFT, u(20), 0, 0));
        miniRing = new Ring(3.2f);
        mini.addView(miniRing, at(u(26), u(26), Gravity.CENTER_VERTICAL | Gravity.LEFT, u(78), 0, 0));
        miniTime = text(20, 0xD9FFFFFF); miniTime.setTypeface(null, Typeface.BOLD); miniTime.setGravity(Gravity.CENTER_VERTICAL | Gravity.RIGHT);
        mini.addView(miniTime, at(u(56), u(40), Gravity.CENTER_VERTICAL | Gravity.RIGHT, 0, 0, u(66)));
        wave = new Wave();
        mini.addView(wave, at(u(36), u(40), Gravity.CENTER_VERTICAL | Gravity.RIGHT, 0, 0, u(20)));
        island.addView(mini, new FrameLayout.LayoutParams(match, match));

        /* kartu pemutar: tiga halaman */
        max = new FrameLayout(ctx);
        pg0 = new FrameLayout(ctx); pg1 = new FrameLayout(ctx); pg2 = new FrameLayout(ctx);
        pages = new FrameLayout[] { pg0, pg1, pg2 };
        for (FrameLayout pv : pages) max.addView(pv, new FrameLayout.LayoutParams(match, match));

        actPlay = new Runnable() { @Override public void run() {
            MusicNotifPlugin.emit(playing ? "pause" : "play", 0);
            baseMs = curPos(); baseAt = System.currentTimeMillis(); playing = !playing; paint();
        } };
        actPrev = new Runnable() { @Override public void run() { MusicNotifPlugin.emit("prev", 0); } };
        actNext = new Runnable() { @Override public void run() { MusicNotifPlugin.emit("next", 0); } };
        final View.OnClickListener open = new View.OnClickListener() { @Override public void onClick(View v) { openApp(); } };

        /* ---------- halaman 1: Pemutar (tata letak lama + header jam + tombol lirik) ---------- */
        cover = art(22);
        pg0.addView(cover, at(u(99), u(99), tl, u(49), u(49), 0));
        ImageView badge = new ImageView(ctx);
        try { badge.setImageDrawable(ctx.getPackageManager().getApplicationIcon(ctx.getPackageName())); } catch (Exception e) { /* tanpa lencana */ }
        pg0.addView(badge, at(u(32), u(32), tl, u(121), u(121), 0));
        LinearLayout col = new LinearLayout(ctx); col.setOrientation(LinearLayout.VERTICAL);
        tTitle = text(33, Color.WHITE); tTitle.setTypeface(null, Typeface.BOLD); tTitle.setGravity(Gravity.CENTER_VERTICAL);
        tArtist = text(25, MUTED); tArtist.setGravity(Gravity.CENTER_VERTICAL);
        col.addView(tTitle, new LinearLayout.LayoutParams(match, u(42)));
        LinearLayout.LayoutParams al = new LinearLayout.LayoutParams(match, u(32)); al.topMargin = u(3);
        col.addView(tArtist, al);
        pg0.addView(col, at(match, wrap, tl, u(171), u(61), u(178)));
        cover.setOnClickListener(open); col.setOnClickListener(open);
        pg0.addView(button("out", 46, "Buka aplikasi", new Runnable() { @Override public void run() { openApp(); } }), at(u(60), u(60), tr, 0, u(37), u(40)));
        bLyr = button("lyr", 40, "Lirik langsung", new Runnable() { @Override public void run() { goPage(1); } });
        pg0.addView(bLyr, at(u(60), u(60), tr, 0, u(37), u(108)));

        /* header: [cincin baterai] tanggal ...(lubang kamera)... jam */
        headRing = new Ring(3f);
        pg0.addView(headRing, at(u(22), u(22), tl, u(96), u(17), 0));
        headDate = text(22, 0xBFFFFFFF); headDate.setGravity(Gravity.CENTER_VERTICAL);
        pg0.addView(headDate, at(u(190), u(32), tl, u(126), u(12), 0));
        headTime = text(24, Color.WHITE); headTime.setTypeface(null, Typeface.BOLD); headTime.setGravity(Gravity.CENTER_VERTICAL);
        pg0.addView(headTime, at(u(110), u(32), tl, u(388), u(12), 0));

        seek0 = new Seek(pg0, 45, 45, 154, 70, 21);

        LinearLayout ct = new LinearLayout(ctx);
        ct.setOrientation(LinearLayout.HORIZONTAL); ct.setGravity(Gravity.CENTER_VERTICAL);
        bLike = button("add", 45, "Simpan ke Lagu Disukai", new Runnable() { @Override public void run() {
            MusicNotifPlugin.emit("like", 0); liked = !liked; paint();
        } });
        bPlay = button("pause", 60, "Putar atau jeda", actPlay);
        Icon[] list = {
            bLike,
            button("prev", 56, "Sebelumnya", actPrev),
            bPlay,
            button("next", 56, "Berikutnya", actNext),
            button("cast", 48, "Bagikan lagu", new Runnable() { @Override public void run() { share(); } })
        };
        for (int i = 0; i < list.length; i++) {
            if (i > 0) ct.addView(new View(ctx), new LinearLayout.LayoutParams(0, 1, 1f));
            ct.addView(list[i], new LinearLayout.LayoutParams(u(72), u(72)));
        }
        pg0.addView(ct, at(match, u(72), tl, u(61), u(216), u(61)));

        /* ---------- halaman 2: Lirik langsung (kiri: sampul, judul, progres, kontrol; kanan: lirik) ---------- */
        tintView = new View(ctx);
        pg1.addView(tintView, new FrameLayout.LayoutParams(match, match));
        cover1 = art(20);
        pg1.addView(cover1, at(u(84), u(84), tl, u(45), u(44), 0));
        LinearLayout col1 = new LinearLayout(ctx); col1.setOrientation(LinearLayout.VERTICAL);
        tTitle1 = text(30, Color.WHITE); tTitle1.setTypeface(null, Typeface.BOLD); tTitle1.setGravity(Gravity.CENTER_VERTICAL);
        tArtist1 = text(23, MUTED); tArtist1.setGravity(Gravity.CENTER_VERTICAL);
        col1.addView(tTitle1, new LinearLayout.LayoutParams(match, u(38)));
        LinearLayout.LayoutParams al1 = new LinearLayout.LayoutParams(match, u(30)); al1.topMargin = u(2);
        col1.addView(tArtist1, al1);
        pg1.addView(col1, at(match, wrap, tl, u(145), u(52), u(CARD_W - 335)));
        cover1.setOnClickListener(open); col1.setOnClickListener(open);
        seek1 = new Seek(pg1, 45, CARD_W - 325, 150, 58, 19);
        LinearLayout ct1 = new LinearLayout(ctx);
        ct1.setOrientation(LinearLayout.HORIZONTAL); ct1.setGravity(Gravity.CENTER_VERTICAL);
        bPlay1 = button("pause", 58, "Putar atau jeda", actPlay);
        Icon[] list1 = { button("prev", 52, "Sebelumnya", actPrev), bPlay1, button("next", 52, "Berikutnya", actNext) };
        for (int i = 0; i < list1.length; i++) {
            if (i > 0) ct1.addView(new View(ctx), new LinearLayout.LayoutParams(0, 1, 1f));
            ct1.addView(list1[i], new LinearLayout.LayoutParams(u(72), u(72)));
        }
        pg1.addView(ct1, at(u(280), u(72), tl, u(45), u(204), 0));
        lyricsView = new LyricsView();
        pg1.addView(lyricsView, at(u(296), u(262), tl, u(366), u(30), 0));

        /* ---------- halaman 3: Jam + baterai ---------- */
        bigRing = new Ring(10f);
        pg2.addView(bigRing, at(u(156), u(156), tl, u(64), u(64), 0));
        bigPct = text(40, Color.WHITE); bigPct.setTypeface(null, Typeface.BOLD); bigPct.setGravity(Gravity.CENTER);
        pg2.addView(bigPct, at(u(156), u(156), tl, u(64), u(64), 0));
        bigTime = text(100, Color.WHITE); bigTime.setTypeface(null, Typeface.BOLD); bigTime.setGravity(Gravity.CENTER_VERTICAL);
        pg2.addView(bigTime, at(u(400), u(120), tl, u(262), u(52), 0));
        bigDate = text(29, 0xB3FFFFFF); bigDate.setGravity(Gravity.CENTER_VERTICAL);
        pg2.addView(bigDate, at(u(400), u(40), tl, u(266), u(172), 0));
        bigNow = text(24, MUTED); bigNow.setGravity(Gravity.CENTER_VERTICAL);
        bigNow.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { goPage(0); } });
        pg2.addView(bigNow, at(u(400), u(34), tl, u(266), u(216), 0));

        /* panah halaman + titik halaman (di atas semua halaman) */
        chevL = button("chevL", 28, "Halaman sebelumnya", new Runnable() { @Override public void run() { goPage(page - 1); } });
        chevR = button("chevR", 28, "Halaman berikutnya", new Runnable() { @Override public void run() { goPage(page + 1); } });
        max.addView(chevL, at(u(34), u(100), tl, u(2), u(110), 0));
        max.addView(chevR, at(u(34), u(100), tr, 0, u(110), u(2)));
        chevL.setAlpha(0f); chevR.setAlpha(1f);
        dots = new Dots();
        max.addView(dots, at(u(120), u(14), Gravity.TOP | Gravity.CENTER_HORIZONTAL, 0, u(298), 0));

        island.addView(max, new FrameLayout.LayoutParams(cardW, u(CARD_H), Gravity.TOP | Gravity.CENTER_HORIZONTAL));
        pg1.setVisibility(View.INVISIBLE); pg2.setVisibility(View.INVISIBLE);
    }

    private void kick() {
        if (animating) return;
        animating = true; lastFrame = 0;
        Choreographer.getInstance().postFrameCallback(frame);
    }

    /** Pindah halaman kartu (0 = Pemutar, 1 = Lirik, 2 = Jam). Pegas halaman menganimasikan peralihannya. */
    private void goPage(int p) {
        p = Math.max(0, Math.min(2, p));
        if (p == page || mode != CARD) return;
        page = p; spg.to = p; kick(); armCollapse();
        if (lyricsView != null) lyricsView.invalidate();
    }

    private long curPos() {
        long p = baseMs + (playing ? System.currentTimeMillis() - baseAt : 0);
        if (durMs > 0) p = Math.min(p, durMs);
        return Math.max(0, p);
    }

    private static String fmt(long ms) {
        long s = Math.max(0, ms / 1000);
        return String.format(Locale.US, "%02d:%02d", s / 60, s % 60);
    }

    private void paint() {
        if (stage == null) return;
        FrameLayout.LayoutParams ml = (FrameLayout.LayoutParams) max.getLayoutParams();
        if (ml.width != cardW) { ml.width = cardW; max.setLayoutParams(ml); } /* layar diputar */
        String tt = title.isEmpty() ? "Ryntax Music" : title, aa = artist.isEmpty() ? "Ryntax Music" : artist;
        String key = title + "|" + artist;
        boolean swapped = shownKey != null && !key.equals(shownKey) && mode == CARD;
        shownKey = key;
        tTitle.setText(tt); tTitle1.setText(tt);
        tArtist.setText(aa); tArtist1.setText(aa);
        bigNow.setText("\u266A  " + tt + " \u2014 " + aa);
        cover.setImageBitmap(art); cover1.setImageBitmap(art); miniCover.setImageBitmap(art);
        bPlay.set(playing ? "pause" : "play"); bPlay1.set(playing ? "pause" : "play");
        bLike.set(liked ? "added" : "add");
        bLyr.setAlpha(lyMsg() == null ? 1f : .45f);
        if (art != tintFor) { tintFor = art; applyTint(); }
        if (swapped) swapAnim();
        wave.invalidate();
        lyricsView.invalidate();
        paintClock();
        paintProgress();
    }

    private void paintProgress() {
        if (stage == null) return;
        long p = curPos();
        seek0.paint(p); seek1.paint(p);
    }

    /** Judul, artis, dan sampul masuk dengan geser halus + memudar saat lagu berganti ketika kartu terbuka. */
    private void swapAnim() {
        View[] vs = { tTitle, tArtist, cover, tTitle1, tArtist1, cover1 };
        for (View v : vs) {
            v.setAlpha(0f); v.setTranslationY(u(10));
            v.animate().alpha(1f).translationY(0f).setDuration(340).setInterpolator(new DecelerateInterpolator()).start();
        }
    }

    /** Warna rata-rata sampul memberi rona lembut di bagian bawah halaman lirik (seperti pada referensi). */
    private void applyTint() {
        int c = 0xFF3A3A3F;
        try {
            if (art != null && !art.isRecycled()) {
                Bitmap s = Bitmap.createScaledBitmap(art, 8, 8, true);
                long r = 0, g = 0, b = 0;
                for (int y = 0; y < 8; y++) for (int x = 0; x < 8; x++) { int px = s.getPixel(x, y); r += Color.red(px); g += Color.green(px); b += Color.blue(px); }
                c = Color.rgb((int) (r / 64), (int) (g / 64), (int) (b / 64));
            }
        } catch (Exception e) { /* pakai abu-abu */ }
        tintView.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] { 0x00000000, (c & 0x00FFFFFF) | 0x6A000000 }));
    }

    /* ---------- jam & baterai ---------- */

    private void readBattery() {
        try {
            Intent i = ctx.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (i == null) return;
            int l = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), s = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
            if (l >= 0 && s > 0) batt = Math.max(0f, Math.min(1f, l / (float) s));
            int st = i.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
            charging = st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL;
        } catch (Exception e) { /* abaikan */ }
    }

    private void paintClock() {
        if (stage == null || miniTime == null) return;
        long now = System.currentTimeMillis();
        if (now - lastBatt > 10000) { lastBatt = now; readBattery(); }
        Date d = new Date(now);
        String tm = dfTime.format(d), ds = dfDate.format(d);
        String key = tm + "|" + ds + "|" + Math.round(batt * 100) + "|" + charging;
        if (key.equals(lastClock)) return;
        lastClock = key;
        int col = batt <= .15f && !charging ? 0xFFFF453A : 0xFF30D158;
        miniTime.setText(tm); headTime.setText(tm); bigTime.setText(tm);
        headDate.setText(ds); bigDate.setText(dfLong.format(d));
        miniRing.set(batt, col); headRing.set(batt, col); bigRing.set(batt, col);
        bigPct.setText(Math.round(batt * 100) + "%");
    }

    /* ---------- lirik ---------- */

    /**
     * Terima lirik dari lapisan web. Untuk lirik tersinkron (synced), baris aktif dihitung di sini dari posisi lagu
     * (jam yang sama dengan bilah progres), jadi tetap tepat tanpa perlu mengirim data setiap baris.
     */
    void setLyrics(final String t, final String a, final String status, final boolean synced, final long[] ts, final String[] xs, final String plain) {
        h.post(new Runnable() { @Override public void run() {
            lyTitle = t == null ? "" : t; lyArtist = a == null ? "" : a;
            lyStatus = status == null ? "none" : status;
            if (synced && xs != null && ts != null && xs.length > 0 && xs.length == ts.length) {
                lySynced = true; lyX = xs; lyT = ts;
            } else {
                lySynced = false; lyT = null;
                String p = plain == null ? "" : plain.trim();
                lyX = p.isEmpty() ? new String[0] : p.split("\\r?\\n");
                for (int i = 0; i < lyX.length; i++) lyX[i] = lyX[i].trim();
            }
            lyVer++;
            if (stage != null) { bLyr.setAlpha(lyMsg() == null ? 1f : .45f); lyricsView.invalidate(); }
        } });
    }

    /** Pesan pengganti lirik (null = lirik siap ditampilkan). */
    private String lyMsg() {
        if (!(title + "|" + artist).equals(lyTitle + "|" + lyArtist)) return "Mencari lirik...";
        if ("ok".equals(lyStatus)) return lyX.length > 0 ? null : "Lirik untuk lagu ini belum tersedia.";
        if ("loading".equals(lyStatus)) return "Mencari lirik...";
        if ("off".equals(lyStatus)) return "Lirik butuh koneksi internet.";
        if ("err".equals(lyStatus)) return "Gagal memuat lirik.";
        if ("disabled".equals(lyStatus)) return "Lirik dimatikan di Pengaturan.";
        return "Lirik untuk lagu ini belum tersedia.";
    }

    /** Indeks baris terakhir yang waktunya <= posMs (pencarian biner; -1 = belum mulai). */
    private int lyIndex(long posMs) {
        long[] a = lyT; if (a == null || a.length == 0) return -1;
        int lo = 0, hi = a.length - 1, r = -1;
        while (lo <= hi) { int mid = (lo + hi) >>> 1; if (a[mid] <= posMs) { r = mid; lo = mid + 1; } else hi = mid - 1; }
        return r;
    }

    /* ---------- akses baca untuk layar kunci lirik (LockLyricsActivity); tidak mengubah perilaku island ---------- */

    /** Salinan keadaan pemutar + lirik saat ini. msg != null berarti lirik belum siap (pesan penggantinya). */
    static final class Snap {
        String title = "", artist = "", msg;
        Bitmap art;
        boolean playing, synced;
        long durMs, baseMs, baseAt;
        long[] t;
        String[] x;
        int ver;
    }

    /** Harus dipanggil dari thread utama (sama dengan thread yang mengubah data island). */
    Snap snapshot() {
        Snap s = new Snap();
        s.title = title; s.artist = artist; s.art = art; s.playing = playing;
        s.durMs = durMs; s.baseMs = baseMs; s.baseAt = baseAt;
        s.msg = lyMsg(); s.synced = lySynced && lyT != null; s.t = lyT; s.x = lyX; s.ver = lyVer;
        return s;
    }

    /* ---------- komponen tambahan ---------- */

    /** Bilah progres + waktu. Bisa diketuk atau diseret (membesar saat diseret); lagu baru loncat saat jari diangkat. */
    private final class Seek {
        final FrameLayout root, track;
        final View fill;
        final TextView cur, dur;
        boolean dragging;
        float frac;

        Seek(FrameLayout parent, float left, float right, float top, float labelW, float labelSp) {
            final int tl = Gravity.TOP | Gravity.LEFT, tr = Gravity.TOP | Gravity.RIGHT, match = FrameLayout.LayoutParams.MATCH_PARENT;
            cur = text(labelSp, MUTED); dur = text(labelSp, MUTED);
            cur.setGravity(Gravity.CENTER_VERTICAL);
            dur.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
            parent.addView(cur, at(u(labelW), u(32), tl, u(left), u(top + 6), 0));
            parent.addView(dur, at(u(labelW), u(32), tr, 0, u(top + 6), u(right)));
            root = new FrameLayout(ctx);
            track = new FrameLayout(ctx);
            GradientDrawable tr0 = new GradientDrawable(); tr0.setColor(0x29FFFFFF); tr0.setCornerRadius(u(4));
            track.setBackground(tr0);
            fill = new View(ctx);
            GradientDrawable fg = new GradientDrawable(); fg.setColor(Color.WHITE); fg.setCornerRadius(u(4));
            fill.setBackground(fg);
            track.addView(fill, new FrameLayout.LayoutParams(0, match));
            root.addView(track, new FrameLayout.LayoutParams(match, u(8), Gravity.CENTER_VERTICAL));
            root.setOnTouchListener(new View.OnTouchListener() {
                @Override public boolean onTouch(View v, MotionEvent e) {
                    int a = e.getActionMasked(), w = v.getWidth();
                    if (w <= 0 || durMs <= 0) return true;
                    switch (a) {
                        case MotionEvent.ACTION_DOWN:
                            v.getParent().requestDisallowInterceptTouchEvent(true);
                            h.removeCallbacks(collapse);
                            dragging = true; frac = clamp(e.getX() / w);
                            track.animate().scaleY(1.7f).setDuration(120).start();
                            draw(); return true;
                        case MotionEvent.ACTION_MOVE:
                            if (dragging) { frac = clamp(e.getX() / w); draw(); }
                            return true;
                        case MotionEvent.ACTION_UP:
                            if (dragging) {
                                dragging = false;
                                baseMs = (long) (durMs * frac); baseAt = System.currentTimeMillis();
                                MusicNotifPlugin.emit("seek", baseMs / 1000.0);
                            }
                            track.animate().scaleY(1f).setDuration(160).start();
                            paintProgress(); armCollapse(); return true;
                        case MotionEvent.ACTION_CANCEL:
                            dragging = false;
                            track.animate().scaleY(1f).setDuration(160).start();
                            paintProgress(); armCollapse(); return true;
                        default: return true;
                    }
                }
            });
            parent.addView(root, at(match, u(44), tl, u(left + labelW + 6), u(top), u(right + labelW + 6)));
        }

        private void draw() {
            cur.setText(fmt((long) (durMs * frac)));
            setFill(frac);
        }

        private void setFill(float f) {
            int w = track.getWidth();
            FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) fill.getLayoutParams();
            int nw = w > 0 ? (int) Math.min(w, w * f) : 0;
            if (lp.width != nw) { lp.width = nw; fill.setLayoutParams(lp); }
        }

        void paint(long p) {
            if (dragging) return;
            cur.setText(fmt(p)); dur.setText(fmt(durMs));
            setFill(durMs > 0 ? Math.min(1f, p / (float) durMs) : 0f);
        }
    }

    /** Cincin progres melingkar (dipakai untuk baterai): jalur redup + busur berwarna. */
    private final class Ring extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF rc = new RectF();
        private final float stroke;
        private float frac = 1f;
        private int color = 0xFF30D158;
        Ring(float strokeU) {
            super(ctx); stroke = strokeU;
            p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND);
        }
        void set(float f, int c) { if (f != frac || c != color) { frac = f; color = c; invalidate(); } }
        @Override protected void onDraw(Canvas cv) {
            float sw = Math.max(1f, u(stroke)), r = (Math.min(getWidth(), getHeight()) - sw) / 2f, cx = getWidth() / 2f, cy = getHeight() / 2f;
            if (r <= 0) return;
            rc.set(cx - r, cy - r, cx + r, cy + r);
            p.setStrokeWidth(sw);
            p.setColor(0x38FFFFFF); cv.drawArc(rc, 0, 360, false, p);
            p.setColor(color); cv.drawArc(rc, -90, 360f * frac, false, p);
        }
    }

    /** Titik halaman: titik aktif memanjang menjadi kapsul, mengikuti pegas halaman. */
    private final class Dots extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF rc = new RectF();
        Dots() { super(ctx); }
        @Override protected void onDraw(Canvas c) {
            int n = 3;
            float dot = u(7), wide = u(22), gap = u(9), total = (n - 1) * (dot + gap) + wide, x = (getWidth() - total) / 2f, cy = getHeight() / 2f;
            for (int i = 0; i < n; i++) {
                float k = 1f - Math.min(1f, Math.abs(i - spg.x));
                float w = dot + (wide - dot) * k;
                p.setColor(Color.WHITE); p.setAlpha(Math.round(255 * (.32f + .6f * k)));
                rc.set(x, cy - dot / 2f, x + w, cy + dot / 2f);
                c.drawRoundRect(rc, dot / 2f, dot / 2f, p);
                x += w + gap;
            }
        }
    }

    /**
     * Daftar lirik: baris aktif membesar + menyala, baris lain redup dan memudar menjauhi pusat; daftar bergulir halus
     * mengikuti lagu. Seret = gulir manual (3 detik kemudian kembali mengikuti lagu); ketuk baris = loncat ke baris itu.
     */
    private final class LyricsView extends View {
        private final TextPaint tp = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        private final TextPaint mp = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        private StaticLayout[] lay = new StaticLayout[0];
        private float[] top = new float[0], emph = new float[0];
        private float total, scroll, grab, x0, y0;
        private int ver = -1, layW = -1;
        private long hold, last;
        private boolean drag, down;

        LyricsView() {
            super(ctx);
            tp.setColor(Color.WHITE); tp.setTypeface(Typeface.DEFAULT_BOLD); tp.setTextSize(u(27));
            mp.setColor(0x99FFFFFF); mp.setTypeface(Typeface.DEFAULT_BOLD); mp.setTextSize(u(25));
        }

        private void rebuild(int w) {
            int n = lyX == null ? 0 : lyX.length, lw = Math.max(40, Math.round(w / 1.16f));
            lay = new StaticLayout[n]; top = new float[n]; emph = new float[n];
            float y = 0, gap = u(20);
            for (int i = 0; i < n; i++) {
                String s = lyX[i] == null || lyX[i].isEmpty() ? "\u266A" : lyX[i];
                lay[i] = new StaticLayout(s, tp, lw, Layout.Alignment.ALIGN_NORMAL, 1.06f, 0f, false);
                top[i] = y; y += lay[i].getHeight() + gap;
            }
            total = Math.max(0f, y - gap);
            ver = lyVer; layW = w; scroll = 0; hold = 0;
        }

        private float lo() { return -getHeight() * .1f; }
        private float hi() { return Math.max(0f, total - getHeight() * .5f); }

        @Override protected void onDraw(Canvas c) {
            int w = getWidth(), hg = getHeight();
            if (w <= 0 || hg <= 0) return;
            long now = SystemClock.uptimeMillis();
            float dt = last == 0 ? 1f / 60 : Math.min(.05f, (now - last) / 1000f);
            last = now;
            if (ver != lyVer || layW != w) rebuild(w);
            String msg = lyMsg();
            if (msg != null || lay.length == 0) {
                StaticLayout m = new StaticLayout(msg == null ? "Lirik untuk lagu ini belum tersedia." : msg, mp, w, Layout.Alignment.ALIGN_CENTER, 1.1f, 0f, false);
                c.save(); c.translate(0, (hg - m.getHeight()) / 2f); m.draw(c); c.restore();
                last = 0;
                return;
            }
            boolean sync = lySynced && lyT != null;
            int idx = sync ? lyIndex(curPos() + 120) : -1; /* tampil sedikit lebih awal untuk menutup jeda render */
            float anchor = hg * .40f, want = scroll;
            if (sync) want = idx < 0 ? 0f : top[idx] + lay[idx].getHeight() / 2f - anchor;
            want = Math.max(lo(), Math.min(hi(), want));
            boolean held = drag || now < hold, busy = false;
            if (held) busy = true;
            else {
                float d = want - scroll;
                if (Math.abs(d) > .4f) { scroll += d * (1f - (float) Math.exp(-dt * 6.5f)); busy = true; } else scroll = want;
            }
            for (int i = 0; i < lay.length; i++) {
                float tgt = sync && i == idx ? 1f : 0f, d = tgt - emph[i];
                if (Math.abs(d) > .01f) { emph[i] += d * (1f - (float) Math.exp(-dt * 9f)); busy = true; } else emph[i] = tgt;
            }
            float base = sync ? .30f : .85f;
            for (int i = 0; i < lay.length; i++) {
                float lh = lay[i].getHeight(), y = top[i] - scroll;
                if (y > hg || y + lh < 0) continue;
                float dist = Math.abs(y + lh / 2f - anchor) / (hg * .6f);
                float fade = Math.max(0f, Math.min(1f, 1f - Math.max(0f, dist - .35f) * 1.2f));
                float al = (base + (1f - base) * emph[i]) * fade;
                if (al <= .01f) continue;
                tp.setAlpha(Math.round(255 * Math.min(1f, al)));
                float sc = 1f + .16f * emph[i];
                c.save(); c.translate(0, y); c.scale(sc, sc, 0, lh / 2f); lay[i].draw(c); c.restore();
            }
            if (busy || (playing && sync)) postInvalidateOnAnimation(); else last = 0;
        }

        private void tapAt(float y) {
            if (!lySynced || lyT == null || lay.length == 0) return;
            float yy = y + scroll;
            for (int i = 0; i < lay.length; i++) {
                if (yy >= top[i] - u(8) && yy <= top[i] + lay[i].getHeight() + u(8)) {
                    long t = lyT[Math.min(i, lyT.length - 1)];
                    baseMs = t; baseAt = System.currentTimeMillis();
                    MusicNotifPlugin.emit("seek", t / 1000.0);
                    if (!playing) { MusicNotifPlugin.emit("play", 0); playing = true; paint(); }
                    hold = 0; paintProgress(); invalidate();
                    return;
                }
            }
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    down = true; drag = false; x0 = e.getX(); y0 = e.getY(); grab = scroll;
                    getParent().requestDisallowInterceptTouchEvent(true);
                    h.removeCallbacks(collapse);
                    return true;
                case MotionEvent.ACTION_MOVE: {
                    float dx = e.getX() - x0, dy = e.getY() - y0;
                    int sl = ViewConfiguration.get(ctx).getScaledTouchSlop();
                    if (!drag) {
                        /* geser datar: serahkan ke kartu untuk ganti halaman */
                        if (Math.abs(dx) > sl * 2 && Math.abs(dx) > Math.abs(dy) * 1.4f) { getParent().requestDisallowInterceptTouchEvent(false); return true; }
                        if (Math.abs(dy) > sl) drag = true;
                    }
                    if (drag) {
                        scroll = Math.max(lo(), Math.min(hi(), grab - dy));
                        hold = SystemClock.uptimeMillis() + 3000;
                        invalidate();
                    }
                    return true;
                }
                case MotionEvent.ACTION_UP:
                    if (down && !drag) tapAt(e.getY());
                    if (drag) hold = SystemClock.uptimeMillis() + 3000;
                    down = false; drag = false; invalidate(); armCollapse();
                    return true;
                case MotionEvent.ACTION_CANCEL:
                    down = false; drag = false; invalidate();
                    return true;
                default:
                    return super.onTouchEvent(e);
            }
        }
    }
}
