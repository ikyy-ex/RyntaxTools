package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.RenderEffect;
import android.graphics.Shader;
import android.view.Choreographer;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Outline;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.Locale;

/**
 * "Dynamic Island" pemutar musik di LUAR aplikasi, digambar lewat WindowManager (butuh izin
 * "Tampil di atas aplikasi lain"). Pil ringkas (sampul + gelombang) selama lagu diputar; ketuk untuk mekar
 * menjadi kartu pemutar. Ketuk di luar / geser ke atas = kembali ke pil; geser pil ke atas = tutup.
 * Posisi: tepat di tengah lubang kamera (sama seperti Dynamic Island versi web di dalam aplikasi), dibaca dari
 * DisplayCutout. Posisinya mutlak dari tepi atas layar (FLAG_LAYOUT_NO_LIMITS) supaya tidak bergeser-geser ketika
 * aplikasi di depan mengubah status bar / mode layar penuh.
 */
public class IslandOverlay {
    private static final String PREF = "rx_island";
    private static IslandOverlay inst;

    static synchronized IslandOverlay get(Context c) {
        if (inst == null) inst = new IslandOverlay(c.getApplicationContext());
        return inst;
    }

    static boolean canDraw(Context c) { return RxIslandService.inst != null || Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c); }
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
    private WindowManager host; /* WindowManager tempat pil sedang dipasang */
    private boolean onTop = false; /* true = lewat Aksesibilitas, di atas status bar */
    private final Handler h = new Handler(Looper.getMainLooper());
    private FrameLayout stage, island, max, mini;
    private GradientDrawable shape;
    private ImageView cover, miniCover;
    private TextView tTitle, tArtist, tCur, tDur;
    private FrameLayout bar;
    private View fill;
    private Icon bPlay, bLike;
    private Wave wave;
    private int mode = OFF, cardW;
    private float radius;
    private boolean playing = false, liked = false, animating = false;
    private long durMs = 0, baseMs = 0, baseAt = 0, lastFrame = 0;
    private String title = "", artist = "";
    private Bitmap art;

    /* pegas: lebar, tinggi (dp), tampil (0..1), isi kartu (0..1) */
    private final Spring sw = new Spring(PILL_H), sh = new Spring(PILL_H), sa = new Spring(0), sm = new Spring(0), sr = new Spring(0); /* sr = isi pil menajam */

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
            h.postDelayed(this, 500);
        }
    };
    private final Runnable collapse = new Runnable() { @Override public void run() { if (mode == CARD) setMode(PILL); } };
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
            }
            boolean done = sw.settled() && sh.settled() && sa.settled() && sm.settled() && sr.settled();
            if (done) { sw.snap(); sh.snap(); sa.snap(); sm.snap(); sr.snap(); }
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

    /** Layanan Aksesibilitas baru aktif / dimatikan: pasang ulang pil pada jenis jendela yang sesuai. */
    void hostChanged() {
        h.post(new Runnable() { @Override public void run() {
            h.removeCallbacks(collapse); h.removeCallbacks(tick); h.removeCallbacks(idleHide);
            detach(); mode = OFF;
            if (!MusicService.appVisible && MusicService.hasTrack) show(false);
        } });
    }

    void hide() {
        h.post(new Runnable() { @Override public void run() { if (mode != OFF) setMode(OFF); } });
    }

    private void setMode(int m) {
        h.removeCallbacks(collapse); h.removeCallbacks(tick); h.removeCallbacks(idleHide);
        mode = m;
        cardW = ue(CARD_W);
        long wait = 0; /* beri 2 frame setelah ukuran jendela berubah, supaya animasi tidak tersentak */
        if (m != OFF) {
            if (stage.getParent() == null) {
                sw.x = PILL_H; sh.x = PILL_H; sa.x = 0; sm.x = 0; sr.x = 0; /* mulai dari bulatan kecil */
                sw.v = sh.v = sa.v = sm.v = sr.v = 0;
                apply();
                RxIslandService svc = RxIslandService.inst;
                onTop = svc != null && Build.VERSION.SDK_INT >= 22;
                host = onTop ? (WindowManager) svc.getSystemService(Context.WINDOW_SERVICE) : wm;
                host.addView(stage, params(cardW, u(CARD_H)));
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
        if (mode == CARD && s > 0) h.postDelayed(collapse, s * 1000L);
    }

    private void armIdle() {
        h.removeCallbacks(idleHide);
        if (!playing && mode == PILL) h.postDelayed(idleHide, 8000);
    }

    private void detach() {
        if (stage != null && stage.getParent() != null) {
            try { host.removeViewImmediate(stage); } catch (Exception e) { /* sudah dilepas */ }
        }
    }

    private void resize(int w, int hgt) {
        if (stage.getParent() == null) return;
        WindowManager.LayoutParams lp = (WindowManager.LayoutParams) stage.getLayoutParams();
        int y = topY();
        if (lp.width == w && lp.height == hgt && lp.y == y) return;
        lp.width = w; lp.height = hgt; lp.y = y; /* y ikut dihitung ulang: layar diputar / kamera berubah */
        host.updateViewLayout(stage, lp);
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
        island.setAlpha(a); island.setScaleX(.9f + .1f * a); island.setScaleY(.9f + .1f * a);

        float cm = clamp((m - .25f) / .75f), k = Math.min(1f, iw / (float) cardW);
        max.setPivotX(cardW / 2f); max.setPivotY(0); max.setScaleX(k); max.setScaleY(k);
        max.setAlpha(cm); max.setVisibility(cm > .01f ? View.VISIBLE : View.INVISIBLE);
        blur(max, (1 - cm) * dp(10));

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
        if (onTop) return u(PILL_H); /* pilnya sendiri bisa diketuk, tak perlu area tambahan */
        return Math.max(u(PILL_H), statusBarHeight() - topY()) + dp(TOUCH_PAD_DP);
    }

    private int statusBarHeight() {
        int id = ctx.getResources().getIdentifier("status_bar_height", "dimen", "android");
        return id > 0 ? ctx.getResources().getDimensionPixelSize(id) : dp(24);
    }

    private WindowManager.LayoutParams params(int w, int hgt) {
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        if (onTop) type = WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY;
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(w, hgt, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                        | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                        | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS /* posisi mutlak: tidak didorong status bar / bar sistem */
                        | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
                PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        lp.windowAnimations = 0;
        if (Build.VERSION.SDK_INT >= 28) lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        if (Build.VERSION.SDK_INT >= 30) lp.setFitInsetsTypes(0); /* y dihitung dari tepi atas layar */
        lp.y = topY();
        return lp;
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
            p.setColor(name.equals("out") ? 0xB3FFFFFF : Color.WHITE);
            p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.9f); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND);
            switch (name) {
                case "play": tri(c, 7.5f, 5, 19, 12, 7.5f, 19); break;
                case "pause": p.setStrokeWidth(3.8f); p.setStrokeCap(Paint.Cap.BUTT); line(c, 8, 5, 8, 19); line(c, 16, 5, 16, 19); break;
                case "prev": tri(c, 19, 5.5f, 8.5f, 12, 19, 18.5f); p.setStrokeWidth(2.6f); line(c, 5, 5.5f, 5, 18.5f); break;
                case "next": tri(c, 5, 5.5f, 15.5f, 12, 5, 18.5f); p.setStrokeWidth(2.6f); line(c, 19, 5.5f, 19, 18.5f); break;
                case "add": c.drawCircle(12, 12, 9.5f, p); line(c, 12, 7.5f, 12, 16.5f); line(c, 7.5f, 12, 16.5f, 12); break;
                case "added": c.drawCircle(12, 12, 9.5f, p); line(c, 7.5f, 12.5f, 10.5f, 15.5f); line(c, 10.5f, 15.5f, 16.5f, 9); break;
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
            float y0;
            @Override public boolean onInterceptTouchEvent(MotionEvent e) {
                int a = e.getActionMasked();
                if (a == MotionEvent.ACTION_DOWN) { y0 = e.getRawY(); h.removeCallbacks(collapse); }
                else if (a == MotionEvent.ACTION_MOVE && e.getRawY() - y0 < -dp(20)) { setMode(mode == CARD ? PILL : OFF); return true; }
                else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) armCollapse();
                return false;
            }
            @Override public boolean onTouchEvent(MotionEvent e) {
                if (e.getActionMasked() == MotionEvent.ACTION_OUTSIDE && mode == CARD) setMode(PILL);
                else if (e.getActionMasked() == MotionEvent.ACTION_UP && mode == PILL) setMode(CARD); /* ketukan di area tambahan */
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
        stage.addView(island, new FrameLayout.LayoutParams(u(PILL_W), u(PILL_H), Gravity.TOP | Gravity.CENTER_HORIZONTAL));

        /* pil ringkas */
        mini = new FrameLayout(ctx);
        miniCover = art(11);
        mini.addView(miniCover, at(u(40), u(40), Gravity.CENTER_VERTICAL | Gravity.LEFT, u(20), 0, 0));
        wave = new Wave();
        mini.addView(wave, at(u(36), u(40), Gravity.CENTER_VERTICAL | Gravity.RIGHT, 0, 0, u(20)));
        island.addView(mini, new FrameLayout.LayoutParams(match, match));

        /* kartu pemutar */
        max = new FrameLayout(ctx);
        cover = art(22);
        max.addView(cover, at(u(99), u(99), tl, u(49), u(49), 0));
        ImageView badge = new ImageView(ctx);
        try { badge.setImageDrawable(ctx.getPackageManager().getApplicationIcon(ctx.getPackageName())); } catch (Exception e) { /* tanpa lencana */ }
        max.addView(badge, at(u(32), u(32), tl, u(121), u(121), 0));
        LinearLayout col = new LinearLayout(ctx); col.setOrientation(LinearLayout.VERTICAL);
        tTitle = text(33, Color.WHITE); tTitle.setTypeface(null, android.graphics.Typeface.BOLD); tTitle.setGravity(Gravity.CENTER_VERTICAL);
        tArtist = text(25, MUTED); tArtist.setGravity(Gravity.CENTER_VERTICAL);
        col.addView(tTitle, new LinearLayout.LayoutParams(match, u(42)));
        LinearLayout.LayoutParams al = new LinearLayout.LayoutParams(match, u(32)); al.topMargin = u(3);
        col.addView(tArtist, al);
        max.addView(col, at(match, wrap, tl, u(171), u(61), u(112)));
        View.OnClickListener open = new View.OnClickListener() { @Override public void onClick(View v) { openApp(); } };
        cover.setOnClickListener(open); col.setOnClickListener(open);
        max.addView(button("out", 46, "Buka aplikasi", new Runnable() { @Override public void run() { openApp(); } }), at(u(60), u(60), tr, 0, u(37), u(40)));

        tCur = text(21, MUTED); tDur = text(21, MUTED);
        tCur.setGravity(Gravity.CENTER_VERTICAL);
        tDur.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
        max.addView(tCur, at(u(70), u(32), tl, u(45), u(160), 0));
        max.addView(tDur, at(u(70), u(32), tr, 0, u(160), u(45)));
        FrameLayout seek = new FrameLayout(ctx);
        bar = new FrameLayout(ctx);
        GradientDrawable track = new GradientDrawable(); track.setColor(0x29FFFFFF); track.setCornerRadius(u(4));
        bar.setBackground(track);
        fill = new View(ctx);
        GradientDrawable fg = new GradientDrawable(); fg.setColor(Color.WHITE); fg.setCornerRadius(u(4));
        fill.setBackground(fg);
        bar.addView(fill, new FrameLayout.LayoutParams(0, match));
        seek.addView(bar, new FrameLayout.LayoutParams(match, u(8), Gravity.CENTER_VERTICAL));
        seek.setOnTouchListener(new View.OnTouchListener() {
            @Override public boolean onTouch(View v, MotionEvent e) {
                if (e.getActionMasked() == MotionEvent.ACTION_UP && durMs > 0 && v.getWidth() > 0) {
                    baseMs = (long) (durMs * clamp(e.getX() / v.getWidth())); baseAt = System.currentTimeMillis();
                    MusicNotifPlugin.emit("seek", baseMs / 1000.0);
                    paintProgress(); armCollapse();
                }
                return true;
            }
        });
        max.addView(seek, at(match, u(44), tl, u(121), u(154), u(121)));

        LinearLayout ct = new LinearLayout(ctx);
        ct.setOrientation(LinearLayout.HORIZONTAL); ct.setGravity(Gravity.CENTER_VERTICAL);
        bLike = button("add", 45, "Simpan ke Lagu Disukai", new Runnable() { @Override public void run() {
            MusicNotifPlugin.emit("like", 0); liked = !liked; paint();
        } });
        bPlay = button("pause", 60, "Putar atau jeda", new Runnable() { @Override public void run() {
            MusicNotifPlugin.emit(playing ? "pause" : "play", 0);
            baseMs = curPos(); baseAt = System.currentTimeMillis(); playing = !playing; paint();
        } });
        Icon[] list = {
            bLike,
            button("prev", 56, "Sebelumnya", new Runnable() { @Override public void run() { MusicNotifPlugin.emit("prev", 0); } }),
            bPlay,
            button("next", 56, "Berikutnya", new Runnable() { @Override public void run() { MusicNotifPlugin.emit("next", 0); } }),
            button("cast", 48, "Bagikan lagu", new Runnable() { @Override public void run() { share(); } })
        };
        for (int i = 0; i < list.length; i++) {
            if (i > 0) ct.addView(new View(ctx), new LinearLayout.LayoutParams(0, 1, 1f));
            ct.addView(list[i], new LinearLayout.LayoutParams(u(72), u(72)));
        }
        max.addView(ct, at(match, u(72), tl, u(61), u(216), u(61)));
        island.addView(max, new FrameLayout.LayoutParams(cardW, u(CARD_H), Gravity.TOP | Gravity.CENTER_HORIZONTAL));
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
        tTitle.setText(title.isEmpty() ? "Ryntax Music" : title);
        tArtist.setText(artist.isEmpty() ? "Ryntax Music" : artist);
        cover.setImageBitmap(art); miniCover.setImageBitmap(art);
        bPlay.set(playing ? "pause" : "play");
        bLike.set(liked ? "added" : "add");
        wave.invalidate();
        paintProgress();
    }

    private void paintProgress() {
        if (stage == null) return;
        long p = curPos();
        tCur.setText(fmt(p)); tDur.setText(fmt(durMs));
        int w = bar.getWidth();
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) fill.getLayoutParams();
        int nw = durMs > 0 && w > 0 ? (int) Math.min(w, w * p / durMs) : 0;
        if (lp.width != nw) { lp.width = nw; fill.setLayoutParams(lp); }
    }
}
