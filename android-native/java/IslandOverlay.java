package id.my.ryntaxtools.app;

import android.app.Activity;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.DashPathEffect;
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
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.Vibrator;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.text.Layout;
import android.text.InputType;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.TextUtils;
import android.text.style.ForegroundColorSpan;
import android.text.style.RelativeSizeSpan;
import android.util.TypedValue;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewOutlineProvider;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * "Dynamic Island" pemutar musik di LUAR aplikasi, digambar lewat WindowManager (butuh izin
 * "Tampil di atas aplikasi lain"). Pil ringkas (sampul + gelombang) selama lagu diputar; ketuk untuk mekar
 * menjadi kartu pemutar. Ketuk di luar / geser ke atas = kembali ke pil; geser pil ke atas = tutup.
 * Posisi: tepat di tengah lubang kamera (sama seperti Dynamic Island versi web di dalam aplikasi), dibaca dari
 * DisplayCutout. Posisinya mutlak dari tepi atas layar (FLAG_LAYOUT_NO_LIMITS) supaya tidak bergeser-geser ketika
 * aplikasi di depan mengubah status bar / mode layar penuh.
 *
 * Ukuran pil (264x64 u), kartu (702x321 u), radius, posisi, dan fisika pegas TIDAK diubah. Isinya:
 *  - pil: sampul + gelombang di samping lubang kamera (sisa waktu Pomodoro muncul di sini saat timer jalan);
 *  - kartu: enam halaman yang digeser (Pemutar, Lirik langsung, Pomodoro, Pengingat Minum, Rak File, Daftar Tugas)
 *    dengan titik halaman + panah, bilah progres yang bisa diseret, lirik tersinkron yang bergulir otomatis
 *    (ketuk baris = loncat ke sana);
 *  - popup singkat (mode TOAST) saat headset / earphone tersambung, serta saat Pomodoro selesai atau waktunya minum.
 * Tidak ada lagi jam, tanggal, maupun cincin baterai di island.
 */
public class IslandOverlay {
    private static final String PREF = "rx_island";
    private static IslandOverlay inst;

    static synchronized IslandOverlay get(Context c) {
        if (inst == null) inst = new IslandOverlay(c.getApplicationContext());
        return inst;
    }

    /** true bila layanan Aksesibilitas Dynamic Island aktif: island digambar lewat jendela aksesibilitas (tanpa izin "Tampil di atas aplikasi lain"). */
    static boolean accessibilityOn() { return RxIslandService.inst != null; }
    static boolean overlayGranted(Context c) { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c); }
    /** Island boleh tampil bila layanan Aksesibilitas aktif ATAU izin overlay diberikan. */
    static boolean canDraw(Context c) { return accessibilityOn() || overlayGranted(c); }
    static void openAccessibility(Context c) {
        try {
            Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
        } catch (Exception e) { /* abaikan */ }
    }
    static boolean enabled(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE).getBoolean("enabled", true); }
    static int seconds(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE).getInt("seconds", 6); }
    static void save(Context c, boolean en, int sec) {
        c.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putBoolean("enabled", en).putInt("seconds", Math.max(0, sec)).apply();
        if (!en && inst != null) inst.hide();
    }
    static void look(Context c, String style, boolean round, int offset, String tap, String bar) {
        c.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString("style", style).putBoolean("round", round)
                .putInt("offset", Math.max(0, Math.min(16, offset))).putString("tap", tap).putString("bar", bar).apply();
        new android.os.Handler(android.os.Looper.getMainLooper()).post(new Runnable() { @Override public void run() {
            if (inst == null) return;
            inst.paint(inst.lastGrow);
            if (inst.miniCover != null) inst.miniCover.invalidateOutline();
        } });
    }
    private float lastGrow;
    private boolean lightPill, whiteBars;
    private static int shade(int c, float f) {
        return Color.rgb((int) (Color.red(c) * f), (int) (Color.green(c) * f), (int) (Color.blue(c) * f));
    }
    private int artColor = 0xFF393A3E;
    /* Gaya pil. Kartu yang terbuka selalu gelap karena teksnya putih. */
    private void paint(float grow) {
        lastGrow = grow;
        if (shape == null) return;
        String s = sp().getString("style", "hitam");
        boolean pill = mode == PILL && grow < .05f;
        boolean night = (ctx.getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        boolean light = pill && (s.equals("putih") || (s.equals("otomatis") && !night));
        /* warna sama seperti pratinjau di Pengaturan: {atas/kiri, tengah, bawah/kanan} */
        GradientDrawable.Orientation o = GradientDrawable.Orientation.TOP_BOTTOM;
        int[] col = { Color.BLACK, Color.BLACK, Color.BLACK };
        if (light) col = new int[] { 0xFFFFFFFF, 0xFFF7F8FA, 0xFFEDEFF2 };
        else if (s.equals("buram")) col = new int[] { 0xF23A3B41, 0xF2222328, 0xF217181C };
        else if (s.equals("bening")) {
            o = GradientDrawable.Orientation.LEFT_RIGHT;
            int al = pill ? 0xCC000000 : 0xFF000000;
            col = new int[] { al | 0x1F6AA8, al | 0x05579A, al | 0x05579A, al | 0xB07C1E, al | 0xB88A3C, al | 0x05579A };
        }
        else if (s.equals("sampul") || s.equals("senja")) {
            int c = s.equals("senja") ? 0xFF0A5F5A : artColor;
            col = new int[] { shade(c, .5f), shade(c, .36f), 0xFF0A1A2C };
        }
        else if (s.equals("gradasi")) col = new int[] { 0xFF033352, 0xFF07223A, 0xFF0A121C };
        if (s.startsWith("#")) { /* warna pilihan sendiri */
            try {
                int c = Color.parseColor(s);
                light = pill && (Color.red(c) * 299 + Color.green(c) * 587 + Color.blue(c) * 114) / 1000 > 150;
                if (!pill) c = shade(c, .35f);
                col = new int[] { c, c, c };
            } catch (Exception e) { /* tetap hitam */ }
        }
        shape.setOrientation(o);
        shape.setColors(col);
        if (s.equals("senja") && pill) shape.setStroke(dp(2), 0xFFB8894A);
        else shape.setStroke(dp(1), 0x17FFFFFF);
        lightPill = light;
        whiteBars = s.equals("bening");
        if (wave != null) wave.invalidate();
        if (miniTime != null) miniTime.setTextColor(light ? 0xFFD63B30 : 0xFFFF6B61);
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

    private static final int OFF = 0, PILL = 1, CARD = 2, TOAST = 3;
    private static final float PILL_W = 264, PILL_H = 64, CARD_W = 702, CARD_H = 321, TOP_MIN = 9; /* satuan u: lebar layar = 720 */
    private static final float TOAST_W = 580, TOAST_H = 132; /* popup headset / pengingat */
    private static final float TOUCH_PAD_DP = 18; /* area sentuh tak terlihat di bawah status bar */
    private static final int MUTED = 0x80FFFFFF;
    private static final int PAGES = 6, PG_PLAYER = 0, PG_LYRICS = 1, PG_POMO = 2, PG_WATER = 3, PG_SHELF = 4, PG_TODO = 5;
    private static final int BLUE = 0xFF4DA3FF, RED = 0xFFFF453A, GREEN = 0xFF30D158;
    private static final int[] POMO_SEC = { 25 * 60, 5 * 60 }; /* fokus, istirahat singkat */
    private static final long WATER_EVERY = 60L * 60L * 1000L; /* jeda pengingat minum */
    private static final int WATER_GLASS = 250; /* ml per gelas */
    private static final String BT_BATT = "android.bluetooth.device.action.BATTERY_LEVEL_CHANGED";

    private final Context ctx;
    private WindowManager wm;
    private boolean viaA11y; /* true: stage digambar lewat jendela layanan Aksesibilitas (TYPE_ACCESSIBILITY_OVERLAY) */
    private final Handler h = new Handler(Looper.getMainLooper());
    private FrameLayout stage, island, max, mini, toastV, pg0, pg1, pg2, pg3, pg4, pg5;
    private FrameLayout[] pages;
    private GradientDrawable shape;
    private ImageView cover, miniCover, cover1;
    private TextView tTitle, tArtist, tTitle1, tArtist1;
    private Seek seek0, seek1;
    private Icon bPlay, bPlay1, bLike, bLyr, chevL, chevR;
    private Wave wave;
    private TextView miniTime; /* sisa waktu Pomodoro di pil (kosong bila timer mati) */
    private LyricsView lyricsView;
    private Dots dots;
    private View tintView;
    /* popup (TOAST) */
    private Ring toastRing;
    private Icon toastIconL, toastIconR;
    private TextView toastTitle, toastSub;
    private String toastAddr = "";
    /* Pomodoro */
    private int pomoMode = 0, pomoLeft = POMO_SEC[0];
    private boolean pomoRun = false;
    private long pomoEnd = 0;
    private Ring pomoRing;
    private TextView pomoTime, pomoSub;
    private Icon pomoPlayIcon;
    private LinearLayout chipRest, chipFocus;
    /* Pengingat minum */
    private int[] waterHours = new int[24];
    private String waterDay = "";
    private long waterNext = 0;
    private int waterPanel = 0; /* 0 = busur persen, 1 = grafik per jam */
    private TextView waterAmount, waterSub;
    private FrameLayout waterBarTrack;
    private View waterBarFill;
    private Toggle waterTog;
    private Gauge gauge;
    private Bars bars;
    private MiniDots waterDots;
    /* Rak file */
    private final ArrayList<String[]> shelf = new ArrayList<String[]>(); /* {uri, nama, mime} */
    private ShelfView shelfView;
    private LinearLayout shelfEmpty;
    /* Daftar tugas */
    private final ArrayList<String> todoT = new ArrayList<String>();
    private final ArrayList<Boolean> todoD = new ArrayList<Boolean>();
    private boolean todoEdit = false;
    private int todoIdx = -1;
    private TodoView todoView;
    private TextView todoCount;
    private LinearLayout todoChipEdit;
    private FrameLayout todoRow;
    private EditText todoInput;
    private boolean inputOn = false;
    private int mode = OFF, cardW, page = 0;
    private float radius;
    private boolean playing = false, liked = false, animating = false, buffering = false;
    private long durMs = 0, baseMs = 0, baseAt = 0, lastFrame = 0;
    private String title = "", artist = "";
    private Bitmap art;
    /* lirik, warna sampul */
    private String shownKey = null;
    private Bitmap tintFor;
    private final SimpleDateFormat dfTime = new SimpleDateFormat("HH:mm", Locale.getDefault());
    private final SimpleDateFormat dfDay = new SimpleDateFormat("yyyyMMdd", Locale.US);
    private String lyTitle = "", lyArtist = "", lyStatus = "none";
    private boolean lySynced = false;
    private String[] lyX = new String[0];
    private long[] lyT = null;
    private int lyVer = 0;
    private Runnable actPlay, actPrev, actNext;

    /* pegas: lebar, tinggi (dp), tampil (0..1), isi kartu (0..1) */
    private final Spring sw = new Spring(PILL_H), sh = new Spring(PILL_H), sa = new Spring(0), sm = new Spring(0), sr = new Spring(0), /* sr = isi pil menajam */
            spg = new Spring(0), spp = new Spring(1), /* spg = halaman kartu (0..PAGES-1), spp = skala saat pil ditekan */
            stt = new Spring(0); /* stt = isi popup (TOAST) */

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
            paintLive();
            h.postDelayed(this, 500);
        }
    };
    private final Runnable collapse = new Runnable() { @Override public void run() { if (mode == CARD && page == 0) setMode(PILL); } };
    private final Runnable idleHide = new Runnable() { @Override public void run() { if (!playing && !pomoRun && mode == PILL) setMode(OFF); } };
    private final Runnable toastEnd = new Runnable() { @Override public void run() { if (mode == TOAST) afterToast(); } };
    private final Runnable pomoDone = new Runnable() { @Override public void run() { pomoFinished(); } };
    private final Runnable waterRem = new Runnable() { @Override public void run() { waterRemind(); } };
    private final BroadcastReceiver devRx = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            try {
                String a = i.getAction();
                if (a == null) return;
                if (BluetoothDevice.ACTION_ACL_CONNECTED.equals(a)) btConnected((BluetoothDevice) i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE));
                else if (BT_BATT.equals(a)) btBattery((BluetoothDevice) i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE), i.getIntExtra("android.bluetooth.device.extra.BATTERY_LEVEL", -1));
                else if (Intent.ACTION_HEADSET_PLUG.equals(a) && !isInitialStickyBroadcast() && i.getIntExtra("state", 0) == 1) {
                    toast("Headset terhubung", "Earphone kabel", "headset", 1f, BLUE, "headset", 3800);
                }
            } catch (Exception e) { /* abaikan */ }
        }
    };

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
                stt.step(.3f, 1f, dt);
            }
            boolean done = sw.settled() && sh.settled() && sa.settled() && sm.settled() && sr.settled() && spg.settled() && spp.settled() && stt.settled();
            if (done) { sw.snap(); sh.snap(); sa.snap(); sm.snap(); sr.snap(); spg.snap(); spp.snap(); stt.snap(); }
            apply();
            if (!done) { Choreographer.getInstance().postFrameCallback(this); return; }
            animating = false;
            if (mode == OFF) detach();
            else if (mode == PILL) resize(ue(PILL_W), pillWindowH()); /* jendela diperkecil agar tidak menghalangi sentuhan */
            else if (mode == TOAST) resize(ue(TOAST_W), u(TOAST_H) + dp(TOUCH_PAD_DP));
        }
    };

    private IslandOverlay(Context c) {
        ctx = c;
        wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
        shelfLoad(); todoLoad();
        if (sp().getBoolean("waterOn", false)) scheduleWater();
        try {
            IntentFilter f = new IntentFilter();
            f.addAction(BluetoothDevice.ACTION_ACL_CONNECTED); f.addAction(BT_BATT); f.addAction(Intent.ACTION_HEADSET_PLUG);
            if (Build.VERSION.SDK_INT >= 33) c.registerReceiver(devRx, f, Context.RECEIVER_EXPORTED); else c.registerReceiver(devRx, f);
        } catch (Exception e) { /* tanpa popup headset */ }
        try { /* island disembunyikan di layar kunci supaya tidak menimpa lirik */
            IntentFilter k = new IntentFilter();
            k.addAction(Intent.ACTION_SCREEN_OFF); k.addAction(Intent.ACTION_SCREEN_ON); k.addAction(Intent.ACTION_USER_PRESENT);
            BroadcastReceiver keyRx = new BroadcastReceiver() {
                @Override public void onReceive(Context x, Intent i) {
                    if (Intent.ACTION_SCREEN_OFF.equals(i.getAction())) hide();
                    else if (!locked() && keepPill()) show(false);
                }
            };
            if (Build.VERSION.SDK_INT >= 33) c.registerReceiver(keyRx, k, Context.RECEIVER_EXPORTED); else c.registerReceiver(keyRx, k);
        } catch (Exception e) { /* abaikan */ }
    }

    /** Pilih jendela induk: layanan Aksesibilitas bila aktif (di atas status bar, tanpa izin overlay), jika tidak overlay biasa. */
    private void pickHost() {
        WindowManager w = null;
        RxIslandService s = RxIslandService.inst;
        if (s != null) { try { w = (WindowManager) s.getSystemService(Context.WINDOW_SERVICE); } catch (Exception e) { w = null; } }
        if (w != null) { wm = w; viaA11y = true; }
        else { wm = (WindowManager) ctx.getSystemService(Context.WINDOW_SERVICE); viaA11y = false; }
    }

    /** Dipanggil RxIslandService saat layanan aktif / mati: pindahkan island yang sedang tampil ke jendela induk yang sesuai. */
    void hostChanged() {
        h.post(new Runnable() { @Override public void run() {
            if (stage == null || stage.getParent() == null || (RxIslandService.inst != null) == viaA11y) return;
            WindowManager.LayoutParams old = (WindowManager.LayoutParams) stage.getLayoutParams();
            int w = old.width, hg = old.height;
            try { wm.removeViewImmediate(stage); } catch (Exception e) { /* sudah dilepas sistem */ }
            pickHost();
            if (mode == OFF || !canDraw(ctx)) { mode = OFF; return; }
            try { wm.addView(stage, params(w, hg)); } catch (Exception e) { mode = OFF; }
        } });
    }

    private SharedPreferences sp() { return ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE); }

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

    /** Buffering: lagu diminta jalan tetapi belum ada suara. Posisi dibekukan supaya jam tidak berjalan tanpa suara. */
    void setBuffering(final boolean v) {
        h.post(new Runnable() { @Override public void run() {
            if (buffering == v) return;
            if (v) { baseMs = curPos(); baseAt = System.currentTimeMillis(); } /* simpan posisi saat ini lalu bekukan */
            else baseAt = System.currentTimeMillis(); /* lanjut dari posisi beku */
            buffering = v;
            if (mode != OFF) paint();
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

    private boolean locked() {
        try {
            android.app.KeyguardManager km = (android.app.KeyguardManager) ctx.getSystemService(Context.KEYGUARD_SERVICE);
            return km != null && km.isKeyguardLocked();
        } catch (Exception e) { return false; }
    }

    private void setMode(int m) {
        if (m != OFF && locked()) { if (mode == OFF) return; m = OFF; }
        h.removeCallbacks(collapse); h.removeCallbacks(tick); h.removeCallbacks(idleHide); h.removeCallbacks(toastEnd);
        if (m != CARD) endInput();
        mode = m;
        cardW = ue(CARD_W);
        spp.to = 1;
        long wait = 0; /* beri 2 frame setelah ukuran jendela berubah, supaya animasi tidak tersentak */
        if (m != OFF) {
            if (stage.getParent() == null) {
                sw.x = PILL_H; sh.x = PILL_H; sa.x = 0; sm.x = 0; sr.x = 0; stt.x = 0; /* mulai dari bulatan kecil */
                sw.v = sh.v = sa.v = sm.v = sr.v = stt.v = 0;
                page = 0; spg.x = spg.to = 0; spg.v = 0; spp.x = spp.to = 1; spp.v = 0;
                apply();
                pickHost();
                wm.addView(stage, params(cardW, u(CARD_H)));
                wait = 32;
            } else { resize(cardW, u(CARD_H)); wait = 32; }
            paint();
            h.post(tick);
        }
        sw.to = m == CARD ? CARD_W : m == PILL ? PILL_W : m == TOAST ? TOAST_W : PILL_H;
        sh.to = m == CARD ? CARD_H : m == TOAST ? TOAST_H : PILL_H;
        sa.to = m == OFF ? 0 : 1;
        sm.to = m == CARD ? 1 : 0;
        stt.to = m == TOAST ? 1 : 0;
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
        paint(grow);
        island.invalidateOutline();
        island.setPivotX(iw / 2f); island.setPivotY(0);
        float sc = (.9f + .1f * a) * spp.x;
        island.setAlpha(a); island.setScaleX(sc); island.setScaleY(sc);

        float cm = clamp((m - .25f) / .75f), k = Math.min(1f, iw / (float) cardW);
        max.setPivotX(cardW / 2f); max.setPivotY(0); max.setScaleX(k); max.setScaleY(k);
        max.setAlpha(cm); max.setVisibility(cm > .01f ? View.VISIBLE : View.INVISIBLE);
        blur(max, (1 - cm) * dp(10));

        /* halaman kartu (Pemutar / Lirik / Pomodoro / Minum / Rak / Tugas): bergeser + memudar + sedikit buram, mengikuti pegas halaman */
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
            if (chevL != null) { chevL.setAlpha(clamp(pgx)); chevR.setAlpha(clamp(PAGES - 1 - pgx)); }
        }

        /* popup headset / pengingat */
        float ta = clamp(stt.x), tw = ue(TOAST_W), kt = Math.min(1f, iw / tw);
        toastV.setPivotX(tw / 2f); toastV.setPivotY(0); toastV.setScaleX(kt); toastV.setScaleY(kt);
        toastV.setAlpha(ta); toastV.setVisibility(ta > .01f ? View.VISIBLE : View.INVISIBLE);
        blur(toastV, (1 - ta) * dp(8));

        float pm = mode == CARD ? Math.max(0, 1 - m * 5) : clamp(1 - m * 4) * Math.max(0, 1 - grow * 6);
        pm *= clamp((sr.x - .3f) / .6f) * (1 - ta);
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
        return base + dp(sp().getInt("offset", 0));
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
        int type = viaA11y ? WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY
                : Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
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
                case "timer": c.drawCircle(12, 13.5f, 7.5f, p); line(c, 10, 2.8f, 14, 2.8f); line(c, 12, 2.8f, 12, 6); line(c, 12, 13.5f, 12, 9.5f); line(c, 17.6f, 7.4f, 19, 6); break;
                case "reset": c.drawArc(new RectF(5, 5, 19, 19), -60, 300, false, p); line(c, 10.7f, 4.7f, 9.2f, 8.1f); line(c, 10.7f, 4.7f, 7f, 4.3f); break;
                case "coffee": c.drawRoundRect(new RectF(4.5f, 9, 15.5f, 19.5f), 2.5f, 2.5f, p); c.drawArc(new RectF(12.5f, 10.5f, 19.5f, 16.5f), -90, 180, false, p); line(c, 8, 3.5f, 8, 6); line(c, 11.5f, 3.5f, 11.5f, 6); break;
                case "target": c.drawCircle(12, 12, 9.5f, p); c.drawCircle(12, 12, 5.2f, p); dot(c, 12, 12, 1.5f); break;
                case "drop": {
                    Path d = new Path(); d.moveTo(12, 3); d.cubicTo(12, 3, 5.5f, 10, 5.5f, 14.5f); d.cubicTo(5.5f, 18.2f, 8.4f, 21, 12, 21);
                    d.cubicTo(15.6f, 21, 18.5f, 18.2f, 18.5f, 14.5f); d.cubicTo(18.5f, 10, 12, 3, 12, 3); c.drawPath(d, p); break;
                }
                case "sliders": line(c, 4, 8, 6.6f, 8); line(c, 11.4f, 8, 20, 8); line(c, 4, 16, 12.6f, 16); line(c, 17.4f, 16, 20, 16); c.drawCircle(9, 8, 2.4f, p); c.drawCircle(15, 16, 2.4f, p); break;
                case "tray": {
                    line(c, 12, 3, 12, 11); line(c, 8.5f, 8, 12, 11.5f); line(c, 15.5f, 8, 12, 11.5f);
                    Path t = new Path(); t.moveTo(4, 14); t.lineTo(4, 19); t.lineTo(20, 19); t.lineTo(20, 14); t.lineTo(15.5f, 14); t.lineTo(14.5f, 16.5f); t.lineTo(9.5f, 16.5f); t.lineTo(8.5f, 14); t.close();
                    c.drawPath(t, p); break;
                }
                case "pencil": {
                    Path t = new Path(); t.moveTo(4, 20); t.lineTo(4.8f, 16.2f); t.lineTo(16.5f, 4.5f); t.lineTo(19.5f, 7.5f); t.lineTo(7.8f, 19.2f); t.close();
                    c.drawPath(t, p); line(c, 14, 7, 17, 10); break;
                }
                case "plus": line(c, 12, 5, 12, 19); line(c, 5, 12, 19, 12); break;
                case "check": line(c, 5, 12.5f, 10, 17.5f); line(c, 10, 17.5f, 19, 7); break;
                case "bt": {
                    Path t = new Path(); t.moveTo(7, 7.5f); t.lineTo(17, 16.5f); t.lineTo(12, 21); t.lineTo(12, 3); t.lineTo(17, 7.5f); t.lineTo(7, 16.5f);
                    c.drawPath(t, p); break;
                }
                case "headset": c.drawArc(new RectF(4.5f, 4.5f, 19.5f, 19.5f), 180, 180, false, p); c.drawRoundRect(new RectF(3.5f, 12, 7.5f, 19.5f), 2, 2, p); c.drawRoundRect(new RectF(16.5f, 12, 20.5f, 19.5f), 2, 2, p); break;
                case "out": dot(c, 12, 10, 2); tri(c, 12, 14.5f, 15.5f, 20, 8.5f, 20); arc(c, 5.5f, 135, 270, 10); arc(c, 9.5f, 135, 270, 10); break;
                default: dot(c, 12, 12, 1.8f); arc(c, 5, 135, 90, 12); arc(c, 5, -45, 90, 12); arc(c, 9, 135, 90, 12); arc(c, 9, -45, 90, 12); break;
            }
        }
    }

    /** Lima batang gelombang; warna mengikuti sampul dan berubah seiring gerak batang (animasi, bukan membaca audio). */
    private final class Wave extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float[] speed = { 5.1f, 6.5f, 4.4f, 5.9f, 4.8f };
        private final float[] peak = { .42f, .65f, 1f, .88f, .5f };
        private final float[] hsv = new float[3], out = new float[3];
        Wave() { super(ctx); }
        @Override protected void onDraw(Canvas c) {
            double t = android.os.SystemClock.uptimeMillis() / 1000.0;
            Color.colorToHSV(artColor, hsv);
            if (hsv[1] < .18f) { hsv[0] = 205f; hsv[1] = .68f; } /* sampul abu-abu: biru */
            String pick = sp().getString("bar", "sampul");
            float fixed = pick.equals("biru") ? 217f : pick.equals("hijau") ? 138f : pick.equals("ungu") ? 258f : pick.equals("jingga") ? 25f : pick.equals("pink") ? 330f : -1f;
            if (fixed >= 0) { hsv[0] = fixed; hsv[1] = .75f; }
            for (int i = 0; i < 5; i++) {
                float move = playing ? (float) Math.abs(Math.sin(t * speed[i] + i * 1.7)) : 0f;
                float level = playing ? peak[i] * (.35f + .65f * move) : .2f;
                out[0] = pick.equals("pelangi") ? (float) ((t * 60 + i * 45 + move * 60) % 360)
                        : (hsv[0] + (fixed >= 0 ? 24f : 50f) * (move - .5f) + 360f) % 360f;
                out[1] = Math.max(.55f, hsv[1]);
                out[2] = lightPill ? .55f : .78f + .22f * move;
                if (pick.startsWith("#")) {
                    try { p.setColor(Color.parseColor(pick)); } catch (Exception e) { p.setColor(Color.WHITE); }
                } else p.setColor(whiteBars && pick.equals("sampul") ? Color.WHITE : Color.HSVToColor(out));
                float x = i * u(7.6f), half = u(38) * level / 2f, mid = getHeight() / 2f;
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
                    if (dy < -dp(20)) { swiped = true; dismissUp(); return true; }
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
                    } else if (!swiped && (mode == PILL || mode == TOAST)) setMode(CARD); /* ketukan di area tambahan */
                    hSwipe = false; swiped = false;
                } else if (a == MotionEvent.ACTION_CANCEL) { hSwipe = false; swiped = false; }
                return true;
            }
            /* tombol Kembali saat mengetik tugas: tutup kotak isian, bukan keluar dari aplikasi di belakang */
            @Override public boolean dispatchKeyEvent(KeyEvent e) {
                if (inputOn && e.getKeyCode() == KeyEvent.KEYCODE_BACK) {
                    if (e.getAction() == KeyEvent.ACTION_UP) endInput();
                    return true;
                }
                return super.dispatchKeyEvent(e);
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
        island.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { if (mode == PILL && "app".equals(sp().getString("tap", "card"))) openApp(); else if (mode == PILL || mode == TOAST) setMode(CARD); } });
        /* umpan balik sentuhan: pil sedikit mengempis saat ditekan lalu memantul kembali */
        island.setOnTouchListener(new View.OnTouchListener() {
            @Override public boolean onTouch(View v, MotionEvent e) {
                int a = e.getActionMasked();
                if ((mode == PILL || mode == TOAST) && a == MotionEvent.ACTION_DOWN) { spp.to = .93f; kick(); }
                else if ((a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) && spp.to != 1f) { spp.to = 1f; kick(); }
                return false;
            }
        });
        stage.addView(island, new FrameLayout.LayoutParams(u(PILL_W), u(PILL_H), Gravity.TOP | Gravity.CENTER_HORIZONTAL));

        /* pil ringkas: sampul | (lubang kamera) | sisa waktu Pomodoro (hanya saat timer jalan) | gelombang */
        mini = new FrameLayout(ctx);
        miniCover = art(11);
        miniCover.setOutlineProvider(new ViewOutlineProvider() {
            @Override public void getOutline(View v, Outline o) {
                o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), sp().getBoolean("round", false) ? v.getWidth() / 2f : u(11));
            }
        });
        mini.addView(miniCover, at(u(40), u(40), Gravity.CENTER_VERTICAL | Gravity.LEFT, u(20), 0, 0));
        miniTime = text(20, 0xFFFF6B61); miniTime.setTypeface(null, Typeface.BOLD); miniTime.setGravity(Gravity.CENTER_VERTICAL | Gravity.RIGHT);
        mini.addView(miniTime, at(u(62), u(40), Gravity.CENTER_VERTICAL | Gravity.RIGHT, 0, 0, u(66)));
        wave = new Wave();
        mini.addView(wave, at(u(36), u(40), Gravity.CENTER_VERTICAL | Gravity.RIGHT, 0, 0, u(20)));
        island.addView(mini, new FrameLayout.LayoutParams(match, match));

        /* kartu: enam halaman */
        max = new FrameLayout(ctx);
        pg0 = new FrameLayout(ctx); pg1 = new FrameLayout(ctx); pg2 = new FrameLayout(ctx);
        pg3 = new FrameLayout(ctx); pg4 = new FrameLayout(ctx); pg5 = new FrameLayout(ctx);
        pages = new FrameLayout[] { pg0, pg1, pg2, pg3, pg4, pg5 };
        for (FrameLayout pv : pages) max.addView(pv, new FrameLayout.LayoutParams(match, match));

        actPlay = new Runnable() { @Override public void run() {
            MusicNotifPlugin.emit(playing ? "pause" : "play", 0);
            baseMs = curPos(); baseAt = System.currentTimeMillis(); playing = !playing; paint();
        } };
        actPrev = new Runnable() { @Override public void run() { MusicNotifPlugin.emit("prev", 0); } };
        actNext = new Runnable() { @Override public void run() { MusicNotifPlugin.emit("next", 0); } };
        final View.OnClickListener open = new View.OnClickListener() { @Override public void onClick(View v) { openApp(); } };

        /* ---------- halaman 1: Pemutar (tata letak lama + tombol lirik) ---------- */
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

        /* ---------- halaman 3-6: Pomodoro, Pengingat Minum, Rak File, Daftar Tugas ---------- */
        buildPomo();
        buildWater();
        buildShelf();
        buildTodo();

        /* panah halaman + titik halaman (di atas semua halaman) */
        chevL = button("chevL", 28, "Halaman sebelumnya", new Runnable() { @Override public void run() { goPage(page - 1); } });
        chevR = button("chevR", 28, "Halaman berikutnya", new Runnable() { @Override public void run() { goPage(page + 1); } });
        max.addView(chevL, at(u(34), u(100), tl, u(2), u(110), 0));
        max.addView(chevR, at(u(34), u(100), tr, 0, u(110), u(2)));
        chevL.setAlpha(0f); chevR.setAlpha(1f);
        dots = new Dots();
        max.addView(dots, at(u(120), u(14), Gravity.TOP | Gravity.CENTER_HORIZONTAL, 0, u(298), 0));

        island.addView(max, new FrameLayout.LayoutParams(cardW, u(CARD_H), Gravity.TOP | Gravity.CENTER_HORIZONTAL));

        /* popup: [cincin + ikon] judul / keterangan [ikon] */
        toastV = new FrameLayout(ctx);
        toastRing = new Ring(5f);
        toastV.addView(toastRing, at(u(72), u(72), tl, u(36), u(50), 0));
        toastIconL = new Icon("bt", 38);
        toastV.addView(toastIconL, at(u(72), u(72), tl, u(36), u(50), 0));
        toastTitle = text(31, Color.WHITE); toastTitle.setTypeface(null, Typeface.BOLD); toastTitle.setGravity(Gravity.CENTER_VERTICAL);
        toastV.addView(toastTitle, at(u(TOAST_W - 126 - 130), u(40), tl, u(126), u(52), 0));
        toastSub = text(23, MUTED); toastSub.setGravity(Gravity.CENTER_VERTICAL);
        toastV.addView(toastSub, at(u(TOAST_W - 126 - 130), u(32), tl, u(126), u(94), 0));
        FrameLayout rb = new FrameLayout(ctx);
        GradientDrawable rbg = new GradientDrawable(); rbg.setShape(GradientDrawable.OVAL); rbg.setColor(0x14FFFFFF); rbg.setStroke(dp(1), 0x26FFFFFF);
        rb.setBackground(rbg);
        toastIconR = new Icon("headset", 40);
        rb.addView(toastIconR, new FrameLayout.LayoutParams(match, match));
        toastV.addView(rb, at(u(72), u(72), tl, u(TOAST_W - 36 - 72), u(50), 0));
        island.addView(toastV, new FrameLayout.LayoutParams(ue(TOAST_W), u(TOAST_H), Gravity.TOP | Gravity.CENTER_HORIZONTAL));
        toastV.setVisibility(View.INVISIBLE);
        for (int i = 1; i < pages.length; i++) pages[i].setVisibility(View.INVISIBLE);
    }

    private void kick() {
        if (animating) return;
        animating = true; lastFrame = 0;
        Choreographer.getInstance().postFrameCallback(frame);
    }

    /** Pindah halaman kartu (0 Pemutar, 1 Lirik, 2 Pomodoro, 3 Minum, 4 Rak, 5 Tugas). Pegas halaman menganimasikan peralihannya. */
    private void goPage(int p) {
        p = Math.max(0, Math.min(PAGES - 1, p));
        if (p == page || mode != CARD) return;
        if (page == PG_TODO) endInput();
        page = p; spg.to = p; kick(); armCollapse();
        if (lyricsView != null) lyricsView.invalidate();
        if (p == PG_POMO) paintPomo();
        else if (p == PG_WATER) paintWater();
        else if (p == PG_SHELF) shelfPaint();
        else if (p == PG_TODO) todoPaint();
    }

    /** Geser ke atas: kartu -> pil; pil / popup -> tutup (popup kembali ke pil bila masih ada lagu / timer). */
    private void dismissUp() {
        if (mode == CARD) setMode(PILL);
        else if (mode == TOAST) afterToast();
        else setMode(OFF);
    }

    private long curPos() {
        long p = baseMs + ((playing && !buffering) ? System.currentTimeMillis() - baseAt : 0);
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
        cover.setImageBitmap(art); cover1.setImageBitmap(art); miniCover.setImageBitmap(art);
        bPlay.set(playing ? "pause" : "play"); bPlay1.set(playing ? "pause" : "play");
        bLike.set(liked ? "added" : "add");
        bLyr.setAlpha(lyMsg() == null ? 1f : .45f);
        if (art != tintFor) { tintFor = art; applyTint(); }
        if (swapped) swapAnim();
        wave.invalidate();
        lyricsView.invalidate();
        paintLive();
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
        artColor = c;
        paint(lastGrow);
        tintView.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] { 0x00000000, (c & 0x00FFFFFF) | 0x6A000000 }));
    }

    /** Diperbarui tiap 500 ms selama island tampil: hitung mundur Pomodoro (kartu + pil). */
    private void paintLive() {
        if (stage == null || miniTime == null) return;
        paintPomo();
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
        boolean playing, synced, buffering;
        long durMs, baseMs, baseAt;
        long[] t;
        String[] x;
        int ver;
    }

    /** Harus dipanggil dari thread utama (sama dengan thread yang mengubah data island). */
    Snap snapshot() {
        Snap s = new Snap();
        s.title = title; s.artist = artist; s.art = art; s.playing = playing; s.buffering = buffering;
        s.durMs = durMs; s.baseMs = baseMs; s.baseAt = baseAt;
        s.msg = lyMsg(); s.synced = lySynced && lyT != null; s.t = lyT; s.x = lyX; s.ver = lyVer;
        return s;
    }

    /* ================= komponen bersama halaman baru ================= */

    /** Umpan balik sentuhan: sedikit mengecil saat ditekan (tidak menelan klik). */
    private void pressFx(View v) {
        v.setOnTouchListener(new View.OnTouchListener() {
            @Override public boolean onTouch(View view, MotionEvent e) {
                int a = e.getActionMasked();
                if (a == MotionEvent.ACTION_DOWN) view.animate().scaleX(.92f).scaleY(.92f).setDuration(90).start();
                else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) view.animate().scaleX(1f).scaleY(1f).setDuration(160).start();
                return false;
            }
        });
    }

    /** Judul halaman di kiri atas (sebelah kiri lubang kamera). */
    private TextView title(FrameLayout pg, CharSequence t) {
        TextView v = text(27, Color.WHITE);
        v.setTypeface(null, Typeface.BOLD); v.setGravity(Gravity.CENTER_VERTICAL); v.setText(t);
        pg.addView(v, at(u(250), u(36), Gravity.TOP | Gravity.LEFT, u(66), u(14), 0));
        return v;
    }

    /** Tombol kapsul: ikon + teks. Warna latar bisa diganti lewat setChipOn. */
    private LinearLayout chip(String icon, String label, int bg, float sp, final Runnable r) {
        LinearLayout l = new LinearLayout(ctx);
        l.setOrientation(LinearLayout.HORIZONTAL); l.setGravity(Gravity.CENTER);
        GradientDrawable g = new GradientDrawable(); g.setColor(bg); g.setCornerRadius(u(30));
        l.setBackground(g);
        l.setPadding(u(16), 0, u(20), 0);
        l.addView(new Icon(icon, sp + 5), new LinearLayout.LayoutParams(u(sp + 9), u(sp + 9)));
        TextView t = text(sp, Color.WHITE); t.setTypeface(null, Typeface.BOLD); t.setGravity(Gravity.CENTER_VERTICAL); t.setText(label);
        LinearLayout.LayoutParams tl = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, u(sp + 9));
        tl.leftMargin = u(4);
        l.addView(t, tl);
        l.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { r.run(); armCollapse(); } });
        pressFx(l);
        return l;
    }

    private void setChipOn(LinearLayout c, boolean on, int onColor, int offColor) {
        if (c != null && c.getBackground() instanceof GradientDrawable) ((GradientDrawable) c.getBackground()).setColor(on ? onColor : offColor);
    }

    private void buzz() {
        try {
            Vibrator v = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null) return;
            long[] pat = { 0, 120, 90, 120 };
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(android.os.VibrationEffect.createWaveform(pat, -1)); else v.vibrate(pat, -1);
        } catch (Exception e) { /* tanpa getar */ }
    }

    /* ================= popup (headset, Pomodoro selesai, waktunya minum) ================= */

    /**
     * Tampilkan popup singkat. Tidak muncul bila island dimatikan, aplikasi sedang terbuka, izin overlay belum ada,
     * atau kartu sedang dipakai (halamannya sendiri sudah menunjukkan keadaan terbaru).
     */
    void toast(final String t, final String sub, final String iconL, final float ring, final int ringColor, final String iconR, final long ms) {
        h.post(new Runnable() { @Override public void run() {
            if (!enabled(ctx) || MusicService.appVisible || !canDraw(ctx) || mode == CARD) return;
            try {
                if (stage == null) build();
                toastTitle.setText(t); toastSub.setText(sub);
                toastIconL.set(iconL); toastIconR.set(iconR);
                toastRing.set(Math.max(0f, Math.min(1f, ring)), ringColor);
                setMode(TOAST);
                h.postDelayed(toastEnd, ms);
            } catch (Exception e) { mode = OFF; detach(); }
        } });
    }

    private boolean keepPill() { return enabled(ctx) && (playing || MusicService.hasTrack || pomoRun); }

    private void afterToast() { setMode(keepPill() ? PILL : OFF); }

    private void btConnected(BluetoothDevice d) {
        if (d == null) return;
        try {
            BluetoothClass bc = d.getBluetoothClass();
            if (bc != null && bc.getMajorDeviceClass() != BluetoothClass.Device.Major.AUDIO_VIDEO) return; /* hanya perangkat audio */
        } catch (SecurityException e) { /* tanpa izin: anggap audio */ }
        String n = null;
        try { n = d.getName(); } catch (SecurityException e) { /* tanpa izin */ }
        final String name = n == null || n.isEmpty() ? "Perangkat audio" : n;
        final String addr = d.getAddress() == null ? "" : d.getAddress();
        final BluetoothDevice dev = d;
        /* kadar baterai headset baru tersedia sesaat setelah tersambung */
        h.postDelayed(new Runnable() { @Override public void run() {
            int lv = btLevel(dev);
            toastAddr = addr;
            toast(name, lv >= 0 ? "Terhubung \u00B7 " + lv + "%" : "Terhubung", "bt", lv >= 0 ? lv / 100f : 1f, BLUE, "headset", 4500);
        } }, 1400);
    }

    private void btBattery(final BluetoothDevice d, final int lv) {
        if (d == null || lv < 0 || lv > 100) return;
        h.post(new Runnable() { @Override public void run() {
            if (mode != TOAST || toastSub == null || !String.valueOf(d.getAddress()).equals(toastAddr)) return;
            toastSub.setText("Terhubung \u00B7 " + lv + "%");
            toastRing.set(lv / 100f, BLUE);
        } });
    }

    /** Baterai headset lewat API tersembunyi; -1 bila HP tidak menyediakannya. */
    private int btLevel(BluetoothDevice d) {
        try {
            Object o = d.getClass().getMethod("getBatteryLevel").invoke(d);
            if (o instanceof Integer) { int v = (Integer) o; return v >= 0 && v <= 100 ? v : -1; }
        } catch (Throwable t) { /* tidak tersedia */ }
        return -1;
    }

    /* ================= Pomodoro ================= */

    private int pomoRemain() {
        return pomoRun ? (int) Math.max(0, (pomoEnd - SystemClock.elapsedRealtime() + 999) / 1000) : pomoLeft;
    }

    private static String mmss(int s) { return String.format(Locale.US, "%02d:%02d", s / 60, s % 60); }

    private void buildPomo() {
        final int tl = Gravity.TOP | Gravity.LEFT, match = FrameLayout.LayoutParams.MATCH_PARENT;
        title(pg2, "Pomodoro");
        pomoRing = new Ring(9f);
        pg2.addView(pomoRing, at(u(150), u(150), tl, u(66), u(96), 0));
        pg2.addView(new Icon("timer", 78), at(u(150), u(150), tl, u(66), u(96), 0));
        pomoTime = text(96, Color.WHITE); pomoTime.setTypeface(null, Typeface.BOLD); pomoTime.setGravity(Gravity.CENTER);
        pg2.addView(pomoTime, at(u(300), u(116), tl, u(250), u(66), 0));
        pg2.addView(button("reset", 34, "Atur ulang", new Runnable() { @Override public void run() { pomoReset(); } }), at(u(56), u(56), tl, u(556), u(96), 0));
        pomoSub = text(25, MUTED); pomoSub.setGravity(Gravity.CENTER);
        pg2.addView(pomoSub, at(u(300), u(36), tl, u(250), u(180), 0));

        LinearLayout row = new LinearLayout(ctx);
        row.setOrientation(LinearLayout.HORIZONTAL); row.setGravity(Gravity.CENTER);
        chipRest = chip("coffee", "Rehat", 0x1FFFFFFF, 22, new Runnable() { @Override public void run() { pomoSet(1); } });
        chipFocus = chip("target", "Fokus", 0x40FFFFFF, 22, new Runnable() { @Override public void run() { pomoSet(0); } });
        LinearLayout play = new LinearLayout(ctx);
        play.setGravity(Gravity.CENTER);
        GradientDrawable pgd = new GradientDrawable(); pgd.setColor(0xFFFF3B30); pgd.setCornerRadius(u(32));
        play.setBackground(pgd);
        pomoPlayIcon = new Icon("play", 36);
        play.addView(pomoPlayIcon, new LinearLayout.LayoutParams(u(44), u(44)));
        play.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { pomoToggle(); } });
        pressFx(play);
        row.addView(chipRest, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, u(56)));
        LinearLayout.LayoutParams pl = new LinearLayout.LayoutParams(u(104), u(62));
        pl.leftMargin = u(14); pl.rightMargin = u(14);
        row.addView(play, pl);
        row.addView(chipFocus, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, u(56)));
        pg2.addView(row, at(u(440), u(64), tl, u(214), u(226), 0));
        paintPomo();
    }

    private void pomoToggle() {
        h.removeCallbacks(pomoDone);
        if (pomoRun) {
            pomoLeft = pomoRemain(); pomoRun = false;
        } else {
            if (pomoLeft <= 0) pomoLeft = POMO_SEC[pomoMode];
            pomoRun = true; pomoEnd = SystemClock.elapsedRealtime() + pomoLeft * 1000L;
            h.postDelayed(pomoDone, pomoLeft * 1000L);
        }
        paintPomo();
    }

    private void pomoReset() { h.removeCallbacks(pomoDone); pomoRun = false; pomoLeft = POMO_SEC[pomoMode]; paintPomo(); }

    private void pomoSet(int m) { h.removeCallbacks(pomoDone); pomoRun = false; pomoMode = m; pomoLeft = POMO_SEC[m]; paintPomo(); }

    private void pomoFinished() {
        boolean wasFocus = pomoMode == 0;
        pomoRun = false; pomoMode = wasFocus ? 1 : 0; pomoLeft = POMO_SEC[pomoMode];
        buzz(); paintPomo();
        toast(wasFocus ? "Fokus selesai" : "Istirahat selesai", wasFocus ? "Saatnya rehat sebentar" : "Siap fokus lagi?", "timer", 1f, RED, "check", 5000);
    }

    private void paintPomo() {
        if (pomoTime == null) return;
        int rem = pomoRemain();
        String t = mmss(rem);
        pomoTime.setText(t);
        pomoSub.setText(pomoMode == 0 ? "Waktu fokus" : "Istirahat singkat");
        pomoRing.set(Math.max(0f, Math.min(1f, rem / (float) POMO_SEC[pomoMode])), pomoMode == 0 ? RED : GREEN);
        pomoPlayIcon.set(pomoRun ? "pause" : "play");
        setChipOn(chipFocus, pomoMode == 0, 0x40FFFFFF, 0x1FFFFFFF);
        setChipOn(chipRest, pomoMode == 1, 0x40FFFFFF, 0x1FFFFFFF);
        if (miniTime != null) miniTime.setText(pomoRun ? t : "");
    }

    /* ================= Pengingat minum ================= */

    private int waterGoal() { return sp().getInt("waterGoal", 1500); }

    private void waterLoad() {
        String d = dfDay.format(new Date());
        if (d.equals(waterDay)) return;
        waterDay = d; waterHours = new int[24];
        SharedPreferences p = sp();
        if (d.equals(p.getString("waterDay", ""))) {
            String[] s = p.getString("waterLog", "").split(",");
            for (int i = 0; i < 24 && i < s.length; i++) {
                try { waterHours[i] = Integer.parseInt(s[i].trim()); } catch (Exception e) { /* kosong */ }
            }
        }
    }

    private void waterSave() {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < 24; i++) { if (i > 0) b.append(','); b.append(waterHours[i]); }
        sp().edit().putString("waterDay", waterDay).putString("waterLog", b.toString()).apply();
    }

    private int waterTotal() {
        waterLoad();
        int s = 0;
        for (int v : waterHours) s += v;
        return s;
    }

    private void waterAdd(int ml) {
        waterLoad();
        waterHours[Calendar.getInstance().get(Calendar.HOUR_OF_DAY)] += ml;
        waterSave();
        if (sp().getBoolean("waterOn", false)) scheduleWater();
        paintWater();
    }

    private void scheduleWater() {
        h.removeCallbacks(waterRem);
        waterNext = System.currentTimeMillis() + WATER_EVERY;
        h.postDelayed(waterRem, WATER_EVERY);
    }

    private void waterRemind() {
        if (!sp().getBoolean("waterOn", false)) return;
        int hr = Calendar.getInstance().get(Calendar.HOUR_OF_DAY), tot = waterTotal(), goal = waterGoal();
        if (hr >= 6 && hr < 22 && tot < goal) { /* tidak mengganggu malam hari / setelah target tercapai */
            int pct = Math.min(100, tot * 100 / Math.max(1, goal));
            buzz();
            toast("Waktunya minum", "Hari ini " + pct + "% dari target", "drop", pct / 100f, BLUE, "drop", 4500);
        }
        scheduleWater();
        paintWater();
    }

    private void buildWater() {
        final int tl = Gravity.TOP | Gravity.LEFT, match = FrameLayout.LayoutParams.MATCH_PARENT;
        SpannableString st = new SpannableString("Pengingat Minum");
        st.setSpan(new ForegroundColorSpan(BLUE), 10, 15, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        title(pg3, st);
        waterAmount = text(70, Color.WHITE); waterAmount.setTypeface(null, Typeface.BOLD); waterAmount.setGravity(Gravity.CENTER_VERTICAL);
        pg3.addView(waterAmount, at(u(236), u(90), tl, u(66), u(56), 0));
        waterTog = new Toggle();
        pg3.addView(waterTog, at(u(76), u(44), tl, u(308), u(80), 0));
        waterSub = text(22, MUTED); waterSub.setGravity(Gravity.CENTER_VERTICAL);
        pg3.addView(waterSub, at(u(310), u(30), tl, u(66), u(152), 0));
        waterBarTrack = new FrameLayout(ctx);
        GradientDrawable bt = new GradientDrawable(); bt.setColor(0x29FFFFFF); bt.setCornerRadius(u(4));
        waterBarTrack.setBackground(bt);
        waterBarFill = new View(ctx);
        GradientDrawable bf = new GradientDrawable(); bf.setColor(BLUE); bf.setCornerRadius(u(4));
        waterBarFill.setBackground(bf);
        waterBarTrack.addView(waterBarFill, new FrameLayout.LayoutParams(0, match));
        pg3.addView(waterBarTrack, at(u(250), u(8), tl, u(66), u(192), 0));

        LinearLayout row = new LinearLayout(ctx);
        row.setOrientation(LinearLayout.HORIZONTAL); row.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout drink = chip("drop", "Minum", 0x404DA3FF, 22, new Runnable() { @Override public void run() { waterAdd(WATER_GLASS); } });
        LinearLayout set = chip("sliders", "Atur", 0x1FFFFFFF, 22, new Runnable() { @Override public void run() {
            int[] goals = { 1000, 1500, 2000, 2500, 3000 };
            int cur = waterGoal(), next = goals[0];
            for (int i = 0; i < goals.length; i++) if (goals[i] == cur) { next = goals[(i + 1) % goals.length]; break; }
            sp().edit().putInt("waterGoal", next).apply();
            paintWater();
        } });
        row.addView(drink, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, u(56)));
        LinearLayout.LayoutParams sl = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, u(56)); sl.leftMargin = u(12);
        row.addView(set, sl);
        pg3.addView(row, at(u(300), u(60), tl, u(60), u(226), 0));

        /* kanan: busur persen <-> grafik per jam (ketuk untuk berganti) */
        FrameLayout wp = new FrameLayout(ctx);
        gauge = new Gauge(); bars = new Bars();
        wp.addView(gauge, new FrameLayout.LayoutParams(match, match));
        wp.addView(bars, new FrameLayout.LayoutParams(match, match));
        bars.setAlpha(0f);
        wp.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) {
            waterPanel = 1 - waterPanel;
            gauge.animate().alpha(waterPanel == 0 ? 1f : 0f).setDuration(220).start();
            bars.animate().alpha(waterPanel == 1 ? 1f : 0f).setDuration(220).start();
            waterDots.set(waterPanel);
        } });
        pg3.addView(wp, at(u(250), u(190), tl, u(392), u(60), 0));
        waterDots = new MiniDots(2);
        pg3.addView(waterDots, at(u(44), u(14), tl, u(495), u(258), 0));
        paintWater();
    }

    private void paintWater() {
        if (waterAmount == null) return;
        int tot = waterTotal(), goal = Math.max(1, waterGoal());
        float f = Math.min(1f, tot / (float) goal);
        int pct = Math.min(100, tot * 100 / goal);
        String a = String.format(Locale.US, "%.1f", tot / 1000f), g = String.format(Locale.US, " / %.1f L", goal / 1000f);
        SpannableString s = new SpannableString(a + g);
        s.setSpan(new RelativeSizeSpan(.34f), a.length(), s.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        s.setSpan(new ForegroundColorSpan(0xB3FFFFFF), a.length(), s.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        waterAmount.setText(s);
        boolean on = sp().getBoolean("waterOn", false);
        waterSub.setText(pct + "% \u00B7 " + (on && waterNext > 0 ? "Berikutnya " + dfTime.format(new Date(waterNext)) : "Pengingat mati"));
        waterTog.set(on);
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) waterBarFill.getLayoutParams();
        int nw = Math.round(u(250) * f);
        if (lp.width != nw) { lp.width = nw; waterBarFill.setLayoutParams(lp); }
        gauge.set(f);
        bars.invalidate();
    }

    /** Saklar pengingat. */
    private final class Toggle extends View {
        private boolean on;
        private float pos;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF rc = new RectF();
        Toggle() {
            super(ctx);
            setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) {
                boolean n = !sp().getBoolean("waterOn", false);
                sp().edit().putBoolean("waterOn", n).apply();
                if (n) scheduleWater(); else { h.removeCallbacks(waterRem); waterNext = 0; }
                paintWater();
            } });
            pressFx(this);
        }
        void set(boolean v) { if (v != on) { on = v; invalidate(); } }
        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), hg = getHeight(), tgt = on ? 1f : 0f;
            pos += (tgt - pos) * .3f;
            p.setStyle(Paint.Style.FILL);
            p.setColor(on ? 0xFF2F7BFF : 0x38FFFFFF);
            rc.set(0, 0, w, hg); c.drawRoundRect(rc, hg / 2f, hg / 2f, p);
            p.setColor(Color.WHITE);
            c.drawCircle(hg / 2f + pos * (w - hg), hg / 2f, hg / 2f - u(5), p);
            if (Math.abs(tgt - pos) > .01f) postInvalidateOnAnimation(); else pos = tgt;
        }
    }

    /** Busur persen target minum hari ini. */
    private final class Gauge extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final TextPaint tp = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        private final RectF rc = new RectF();
        private final Path drop = new Path();
        private float f, shown;
        Gauge() { super(ctx); }
        void set(float v) { f = v; invalidate(); }
        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), hg = getHeight(), sw = u(14), r = Math.min(w, hg) / 2f - sw, cx = w / 2f, cy = hg / 2f;
            if (r <= 0) return;
            shown += (f - shown) * .18f;
            if (Math.abs(f - shown) < .002f) shown = f; else postInvalidateOnAnimation();
            p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeWidth(sw);
            rc.set(cx - r, cy - r, cx + r, cy + r);
            p.setColor(0x2EFFFFFF); c.drawArc(rc, 135, 270, false, p);
            if (shown > .004f) { p.setColor(BLUE); c.drawArc(rc, 135, 270 * shown, false, p); }
            tp.setTypeface(Typeface.DEFAULT_BOLD); tp.setColor(Color.WHITE); tp.setTextAlign(Paint.Align.CENTER);
            tp.setTextSize(u(66));
            c.drawText(String.valueOf(Math.min(100, (int) (shown * 100 + .5f))), cx, cy + u(14), tp);
            tp.setTextSize(u(25)); tp.setColor(0xB3FFFFFF);
            c.drawText("%", cx + u(10), cy + u(52), tp);
            /* tetes air kecil di kiri tanda persen */
            float dx = cx - u(12), dy = cy + u(38), s = u(8);
            drop.reset(); drop.moveTo(dx, dy - s * 1.3f);
            drop.cubicTo(dx, dy - s * 1.3f, dx - s, dy - s * .1f, dx - s, dy + s * .35f);
            drop.cubicTo(dx - s, dy + s, dx - s * .5f, dy + s * 1.25f, dx, dy + s * 1.25f);
            drop.cubicTo(dx + s * .5f, dy + s * 1.25f, dx + s, dy + s, dx + s, dy + s * .35f);
            drop.cubicTo(dx + s, dy - s * .1f, dx, dy - s * 1.3f, dx, dy - s * 1.3f);
            p.setStyle(Paint.Style.FILL); p.setColor(BLUE); c.drawPath(drop, p);
        }
    }

    /** Grafik batang jumlah minum per jam. */
    private final class Bars extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final TextPaint tp = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        private final RectF rc = new RectF();
        Bars() { super(ctx); }
        @Override protected void onDraw(Canvas c) {
            waterLoad();
            float w = getWidth(), hg = getHeight(), left = u(4), right = w - u(62), top = u(16), bottom = hg - u(40);
            if (right <= left || bottom <= top) return;
            int hr = Calendar.getInstance().get(Calendar.HOUR_OF_DAY), first = Math.max(0, Math.min(hr - 5, 16)), mx = 300;
            for (int v : waterHours) mx = Math.max(mx, v);
            int scale = ((mx + 299) / 300) * 300;
            tp.setTextSize(u(18)); tp.setColor(0x80FFFFFF);
            p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(Math.max(1, u(1.5f))); p.setColor(0x1AFFFFFF);
            for (int i = 0; i < 3; i++) {
                float y = bottom - (bottom - top) * i / 2f;
                c.drawLine(left, y, right, y, p);
                tp.setTextAlign(Paint.Align.LEFT);
                c.drawText(i == 0 ? "0 ml" : String.valueOf(scale * i / 2), right + u(8), y + u(6), tp);
            }
            float slot = (right - left) / 8f, bw = slot * .44f;
            p.setStyle(Paint.Style.FILL);
            tp.setTextAlign(Paint.Align.CENTER);
            for (int i = 0; i < 8; i++) {
                int hour = first + i;
                if (hour > 23) break;
                float cx = left + slot * (i + .5f), val = waterHours[hour];
                if (val > 0) {
                    float bh = (bottom - top) * Math.min(1f, val / (float) scale);
                    p.setColor(hour == hr ? BLUE : 0xB32F7BFF);
                    rc.set(cx - bw / 2f, bottom - bh, cx + bw / 2f, bottom);
                    c.drawRoundRect(rc, bw / 2f, bw / 2f, p);
                }
                if (i % 2 == 0 || hour == hr) c.drawText(String.valueOf(hour), cx, bottom + u(26), tp);
            }
        }
    }

    /** Titik penanda panel (busur / grafik). */
    private final class MiniDots extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final int n;
        private int cur;
        MiniDots(int count) { super(ctx); n = count; }
        void set(int i) { cur = i; invalidate(); }
        @Override protected void onDraw(Canvas c) {
            float d = u(8), gap = u(10), x = (getWidth() - (n * d + (n - 1) * gap)) / 2f + d / 2f, cy = getHeight() / 2f;
            for (int i = 0; i < n; i++) {
                p.setColor(Color.WHITE); p.setAlpha(i == cur ? 235 : 80);
                c.drawCircle(x, cy, i == cur ? d / 2f : d / 2.6f, p);
                x += d + gap;
            }
        }
    }

    /* ================= Rak file ================= */

    private void buildShelf() {
        final int tl = Gravity.TOP | Gravity.LEFT;
        title(pg4, "Rak File");
        shelfView = new ShelfView();
        pg4.addView(shelfView, at(u(560), u(196), tl, u(66), u(66), 0));
        shelfEmpty = new LinearLayout(ctx);
        shelfEmpty.setOrientation(LinearLayout.VERTICAL); shelfEmpty.setGravity(Gravity.CENTER);
        shelfEmpty.addView(new Icon("tray", 60), new LinearLayout.LayoutParams(u(76), u(76)));
        TextView a = text(28, Color.WHITE); a.setTypeface(null, Typeface.BOLD); a.setGravity(Gravity.CENTER); a.setText("Taruh file di sini");
        shelfEmpty.addView(a, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, u(40)));
        TextView b = text(21, MUTED); b.setGravity(Gravity.CENTER); b.setText("Ketuk untuk memilih file \u00B7 tahan untuk menyeret");
        shelfEmpty.addView(b, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, u(30)));
        pg4.addView(shelfEmpty, at(u(560), u(196), tl, u(66), u(66), 0));
        shelfPaint();
    }

    private void shelfLoad() {
        shelf.clear();
        try {
            JSONArray a = new JSONArray(sp().getString("shelf", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                shelf.add(new String[] { o.optString("u"), o.optString("n"), o.optString("m") });
            }
        } catch (Exception e) { /* rak kosong */ }
    }

    private void shelfSave() {
        try {
            JSONArray a = new JSONArray();
            for (String[] it : shelf) a.put(new JSONObject().put("u", it[0]).put("n", it[1]).put("m", it[2]));
            sp().edit().putString("shelf", a.toString()).apply();
        } catch (Exception e) { /* abaikan */ }
    }

    private void shelfPaint() {
        if (shelfView == null) return;
        shelfEmpty.setVisibility(shelf.isEmpty() ? View.VISIBLE : View.GONE);
        shelfView.invalidate();
    }

    /** Dipanggil ShelfPickActivity setelah pengguna memilih file. */
    void shelfAdd(final List<Uri> list) {
        h.post(new Runnable() { @Override public void run() {
            boolean any = false;
            for (Uri u : list) {
                String us = u.toString();
                boolean dup = false;
                for (String[] it : shelf) if (it[0].equals(us)) { dup = true; break; }
                if (dup) continue;
                if (shelf.size() >= 30) { Toast.makeText(ctx, "Rak penuh (maks. 30 file)", Toast.LENGTH_SHORT).show(); break; }
                String name = null, mime = null;
                try {
                    mime = ctx.getContentResolver().getType(u);
                    Cursor c = ctx.getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null);
                    if (c != null) { try { if (c.moveToFirst()) name = c.getString(0); } finally { c.close(); } }
                } catch (Exception e) { /* pakai nama cadangan */ }
                if (name == null || name.isEmpty()) name = u.getLastPathSegment() == null ? "File" : u.getLastPathSegment();
                shelf.add(new String[] { us, name, mime == null ? "" : mime });
                any = true;
            }
            if (!any) return;
            shelfSave(); shelfPaint();
            /* buka kembali kartu langsung di halaman Rak */
            if (enabled(ctx) && canDraw(ctx)) {
                try {
                    if (stage == null) build();
                    setMode(CARD);
                    page = PG_SHELF; spg.x = spg.to = PG_SHELF; spg.v = 0;
                    kick();
                } catch (Exception e) { /* abaikan */ }
            }
        } });
    }

    private void pickFiles() {
        try {
            Intent i = new Intent(ctx, ShelfPickActivity.class);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
            setMode(PILL);
        } catch (Exception e) {
            Toast.makeText(ctx, "Tidak bisa membuka pemilih file", Toast.LENGTH_SHORT).show();
        }
    }

    private void shelfOpen(String[] it) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(Uri.parse(it[0]), it[2] == null || it[2].isEmpty() ? "*/*" : it[2]);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            ctx.startActivity(i);
            setMode(PILL);
        } catch (Exception e) {
            Toast.makeText(ctx, "Tidak ada aplikasi untuk membuka file ini", Toast.LENGTH_SHORT).show();
        }
    }

    /** Rak: kotak putus-putus; berisi ubin file yang bisa digulir. Ketuk = buka, tahan = seret keluar, silang = hapus dari rak. */
    private final class ShelfView extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final TextPaint tp = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        private final RectF rc = new RectF();
        private float scroll, x0, y0, sx0;
        private boolean down, drag, longDone;
        private int hit = -2; /* -1 = ubin tambah, >= 0 = file, -2 = kosong */
        private final Runnable lp = new Runnable() { @Override public void run() {
            if (down && !drag && hit >= 0 && hit < shelf.size()) { longDone = true; beginDrag(hit); }
        } };

        ShelfView() { super(ctx); }

        private float tileW() { return u(124); }
        private float tileH() { return u(136); }
        private float gap() { return u(14); }
        private float pad() { return u(24); }
        private float tileTop() { return (getHeight() - tileH()) / 2f; }
        private float tileX(int i) { return pad() + (i + 1) * (tileW() + gap()) - scroll; }
        private float maxScroll() { return Math.max(0f, pad() * 2 + (shelf.size() + 1) * tileW() + shelf.size() * gap() - getWidth()); }

        private int hitAt(float x, float y) {
            if (shelf.isEmpty()) return -1;
            float ty = tileTop();
            if (y < ty || y > ty + tileH()) return -2;
            for (int i = -1; i < shelf.size(); i++) { float tx = tileX(i); if (x >= tx && x <= tx + tileW()) return i; }
            return -2;
        }

        private boolean onClose(int i, float x, float y) {
            return Math.hypot(x - (tileX(i) + tileW() - u(16)), y - (tileTop() + u(16))) < u(26);
        }

        private String ext(String n) {
            int d = n.lastIndexOf('.');
            String e = d >= 0 && d < n.length() - 1 ? n.substring(d + 1) : "FILE";
            return (e.length() > 4 ? e.substring(0, 4) : e).toUpperCase(Locale.ROOT);
        }

        private void drawTile(Canvas c, int i, float x, float y, boolean shadow) {
            float tw = tileW(), th = tileH();
            p.setStyle(Paint.Style.FILL); p.setColor(shadow ? 0xE62A2D31 : 0x1FFFFFFF);
            rc.set(x, y, x + tw, y + th); c.drawRoundRect(rc, u(22), u(22), p);
            tp.setTextAlign(Paint.Align.CENTER);
            if (i < 0) {
                p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeWidth(u(4)); p.setColor(0xCCFFFFFF);
                float cx = x + tw / 2f, cy = y + th / 2f - u(10), r = u(17);
                c.drawLine(cx - r, cy, cx + r, cy, p); c.drawLine(cx, cy - r, cx, cy + r, p);
                tp.setTypeface(Typeface.DEFAULT); tp.setTextSize(u(20)); tp.setColor(0x99FFFFFF);
                c.drawText("Tambah", cx, y + th - u(24), tp);
                return;
            }
            String[] it = shelf.get(i);
            float bw = u(66), bh = u(54), bx = x + (tw - bw) / 2f, by = y + u(26);
            p.setStyle(Paint.Style.FILL); p.setColor(0x404DA3FF);
            rc.set(bx, by, bx + bw, by + bh); c.drawRoundRect(rc, u(14), u(14), p);
            tp.setTypeface(Typeface.DEFAULT_BOLD); tp.setTextSize(u(22)); tp.setColor(0xFFBBDDFF);
            c.drawText(ext(it[1]), bx + bw / 2f, by + bh / 2f + u(8), tp);
            tp.setTypeface(Typeface.DEFAULT); tp.setTextSize(u(20)); tp.setColor(Color.WHITE);
            c.drawText(TextUtils.ellipsize(it[1], tp, tw - u(20), TextUtils.TruncateAt.MIDDLE).toString(), x + tw / 2f, y + th - u(26), tp);
            if (!shadow) {
                float cx = x + tw - u(16), cy = y + u(16), r = u(11);
                p.setStyle(Paint.Style.FILL); p.setColor(0x66000000); c.drawCircle(cx, cy, u(14), p);
                p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeWidth(u(2.4f)); p.setColor(0xE6FFFFFF);
                c.drawLine(cx - r / 2f, cy - r / 2f, cx + r / 2f, cy + r / 2f, p); c.drawLine(cx + r / 2f, cy - r / 2f, cx - r / 2f, cy + r / 2f, p);
            }
        }

        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), hg = getHeight();
            p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(u(2)); p.setColor(0x47FFFFFF);
            p.setPathEffect(new DashPathEffect(new float[] { u(9), u(9) }, 0));
            rc.set(u(1), u(1), w - u(1), hg - u(1)); c.drawRoundRect(rc, u(30), u(30), p);
            p.setPathEffect(null);
            if (shelf.isEmpty()) return;
            scroll = Math.max(0f, Math.min(maxScroll(), scroll));
            c.save(); c.clipRect(u(6), 0, w - u(6), hg);
            float ty = tileTop();
            for (int i = -1; i < shelf.size(); i++) {
                float tx = tileX(i);
                if (tx + tileW() < 0 || tx > w) continue;
                drawTile(c, i, tx, ty, false);
            }
            c.restore();
        }

        private void beginDrag(int i) {
            if (Build.VERSION.SDK_INT < 24 || i < 0 || i >= shelf.size()) return;
            try {
                String[] it = shelf.get(i);
                String mime = it[2] == null || it[2].isEmpty() ? "*/*" : it[2];
                ClipData cd = new ClipData(it[1], new String[] { mime }, new ClipData.Item(Uri.parse(it[0])));
                final int idx = i;
                final float tw = tileW(), th = tileH();
                View.DragShadowBuilder sb = new View.DragShadowBuilder(this) {
                    @Override public void onProvideShadowMetrics(android.graphics.Point size, android.graphics.Point touch) {
                        size.set((int) tw, (int) th); touch.set((int) tw / 2, (int) th / 2);
                    }
                    @Override public void onDrawShadow(Canvas c) { drawTile(c, idx, 0, 0, true); }
                };
                if (startDragAndDrop(cd, sb, null, View.DRAG_FLAG_GLOBAL | View.DRAG_FLAG_GLOBAL_URI_READ)) setMode(PILL); /* kartu mengecil agar tujuan seret terlihat */
            } catch (Exception e) { /* seret tidak tersedia */ }
        }

        private void tap(float x, float y) {
            int i = hitAt(x, y);
            if (shelf.isEmpty() || i == -1) { pickFiles(); return; }
            if (i < 0 || i >= shelf.size()) return;
            if (onClose(i, x, y)) {
                shelf.remove(i); shelfSave(); shelfPaint();
            } else shelfOpen(shelf.get(i));
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    down = true; drag = false; longDone = false; x0 = e.getX(); y0 = e.getY(); sx0 = scroll;
                    hit = hitAt(x0, y0);
                    getParent().requestDisallowInterceptTouchEvent(true);
                    h.removeCallbacks(collapse);
                    if (hit >= 0) h.postDelayed(lp, 480);
                    return true;
                case MotionEvent.ACTION_MOVE: {
                    float dx = e.getX() - x0, dy = e.getY() - y0;
                    int sl = ViewConfiguration.get(ctx).getScaledTouchSlop();
                    if (!drag && !longDone) {
                        if (Math.abs(dx) > sl && Math.abs(dx) > Math.abs(dy) * 1.2f) {
                            h.removeCallbacks(lp);
                            if (maxScroll() > 0) drag = true;
                            else { getParent().requestDisallowInterceptTouchEvent(false); return true; } /* ganti halaman */
                        } else if (Math.abs(dy) > sl * 2) {
                            h.removeCallbacks(lp);
                            getParent().requestDisallowInterceptTouchEvent(false); return true; /* geser atas = tutup kartu */
                        }
                    }
                    if (drag) { scroll = Math.max(0f, Math.min(maxScroll(), sx0 - dx)); invalidate(); }
                    return true;
                }
                case MotionEvent.ACTION_UP:
                    h.removeCallbacks(lp);
                    if (down && !drag && !longDone) tap(e.getX(), e.getY());
                    down = false; drag = false; armCollapse();
                    return true;
                case MotionEvent.ACTION_CANCEL:
                    h.removeCallbacks(lp);
                    down = false; drag = false;
                    return true;
                default:
                    return super.onTouchEvent(e);
            }
        }
    }

    /* ================= Daftar tugas ================= */

    private void todoLoad() {
        todoT.clear(); todoD.clear();
        try {
            JSONArray a = new JSONArray(sp().getString("todo", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                todoT.add(o.optString("t")); todoD.add(o.optBoolean("d", false));
            }
        } catch (Exception e) { /* daftar kosong */ }
    }

    private void todoSave() {
        try {
            JSONArray a = new JSONArray();
            for (int i = 0; i < todoT.size(); i++) a.put(new JSONObject().put("t", todoT.get(i)).put("d", todoD.get(i)));
            sp().edit().putString("todo", a.toString()).apply();
        } catch (Exception e) { /* abaikan */ }
    }

    private void todoPaint() {
        if (todoView == null) return;
        int done = 0;
        for (Boolean b : todoD) if (b) done++;
        String a = String.valueOf(done), s = "/" + todoT.size();
        SpannableString sp = new SpannableString(a + s);
        sp.setSpan(new RelativeSizeSpan(.52f), a.length(), sp.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        sp.setSpan(new ForegroundColorSpan(0x99FFFFFF), a.length(), sp.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        todoCount.setText(sp);
        setChipOn(todoChipEdit, todoEdit, 0x40FFFFFF, 0x1FFFFFFF);
        todoView.invalidate();
    }

    private void buildTodo() {
        final int tl = Gravity.TOP | Gravity.LEFT;
        title(pg5, "Daftar Tugas");
        todoCount = text(84, Color.WHITE); todoCount.setTypeface(null, Typeface.BOLD); todoCount.setGravity(Gravity.CENTER_VERTICAL);
        pg5.addView(todoCount, at(u(240), u(100), tl, u(66), u(56), 0));
        TextView lbl = text(23, MUTED); lbl.setGravity(Gravity.CENTER_VERTICAL); lbl.setText("tugas selesai");
        pg5.addView(lbl, at(u(240), u(32), tl, u(70), u(158), 0));

        LinearLayout row = new LinearLayout(ctx);
        row.setOrientation(LinearLayout.HORIZONTAL); row.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout add = chip("plus", "Tambah", 0x4030D158, 21, new Runnable() { @Override public void run() {
            todoEdit = false; beginInput(-1, "");
        } });
        todoChipEdit = chip("pencil", "Edit", 0x1FFFFFFF, 21, new Runnable() { @Override public void run() {
            if (todoT.isEmpty()) return;
            todoEdit = !todoEdit; todoPaint();
        } });
        row.addView(add, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, u(52)));
        LinearLayout.LayoutParams el = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, u(52)); el.leftMargin = u(10);
        row.addView(todoChipEdit, el);
        pg5.addView(row, at(u(262), u(52), tl, u(58), u(228), 0));

        todoView = new TodoView();
        pg5.addView(todoView, at(u(338), u(152), tl, u(326), u(58), 0));

        /* kotak isian: muncul saat Tambah / mengubah tugas */
        todoRow = new FrameLayout(ctx);
        todoInput = new EditText(ctx);
        todoInput.setTextColor(Color.WHITE); todoInput.setHintTextColor(0x66FFFFFF); todoInput.setHint("Tulis tugas...");
        todoInput.setTextSize(TypedValue.COMPLEX_UNIT_PX, u(24));
        todoInput.setSingleLine(true);
        todoInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        todoInput.setImeOptions(EditorInfo.IME_ACTION_DONE | EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        todoInput.setFilters(new android.text.InputFilter[] { new android.text.InputFilter.LengthFilter(60) });
        todoInput.setPadding(u(20), 0, u(20), 0);
        GradientDrawable ibg = new GradientDrawable(); ibg.setColor(0x2EFFFFFF); ibg.setCornerRadius(u(30));
        todoInput.setBackground(ibg);
        if (Build.VERSION.SDK_INT >= 29) {
            try {
                GradientDrawable cur = new GradientDrawable(); cur.setColor(Color.WHITE); cur.setSize(Math.max(2, dp(2)), u(30));
                todoInput.setTextCursorDrawable(cur);
            } catch (Exception e) { /* kursor bawaan */ }
        }
        todoInput.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override public boolean onEditorAction(TextView v, int actionId, KeyEvent ev) { commitInput(); return true; }
        });
        todoRow.addView(todoInput, new FrameLayout.LayoutParams(u(268), u(62), Gravity.TOP | Gravity.LEFT));
        Icon ok = button("check", 34, "Simpan tugas", new Runnable() { @Override public void run() { commitInput(); } });
        GradientDrawable okbg = new GradientDrawable(); okbg.setShape(GradientDrawable.OVAL); okbg.setColor(0x6630D158);
        ok.setBackground(okbg);
        todoRow.addView(ok, new FrameLayout.LayoutParams(u(62), u(62), Gravity.TOP | Gravity.RIGHT));
        pg5.addView(todoRow, at(u(338), u(62), tl, u(326), u(220), 0));
        todoRow.setVisibility(View.GONE);
        todoPaint();
    }

    private void beginInput(int idx, String prefill) {
        if (todoInput == null) return;
        todoIdx = idx;
        todoInput.setText(prefill); todoInput.setSelection(todoInput.getText().length());
        todoRow.setVisibility(View.VISIBLE);
        inputOn = true;
        h.removeCallbacks(collapse);
        focusable(true);
        h.postDelayed(new Runnable() { @Override public void run() {
            if (!inputOn) return;
            todoInput.requestFocus();
            InputMethodManager im = (InputMethodManager) ctx.getSystemService(Context.INPUT_METHOD_SERVICE);
            if (im != null) im.showSoftInput(todoInput, InputMethodManager.SHOW_IMPLICIT);
        } }, 160);
    }

    private void commitInput() {
        String s = todoInput.getText().toString().trim();
        boolean added = false;
        if (!s.isEmpty()) {
            if (todoIdx >= 0 && todoIdx < todoT.size()) todoT.set(todoIdx, s);
            else { todoT.add(s); todoD.add(Boolean.FALSE); added = true; }
            todoSave();
        }
        endInput();
        todoPaint();
        if (added) todoView.scrollToEnd();
    }

    private void endInput() {
        if (!inputOn) return;
        inputOn = false;
        try {
            InputMethodManager im = (InputMethodManager) ctx.getSystemService(Context.INPUT_METHOD_SERVICE);
            if (im != null && todoInput != null) im.hideSoftInputFromWindow(todoInput.getWindowToken(), 0);
        } catch (Exception e) { /* abaikan */ }
        if (todoRow != null) todoRow.setVisibility(View.GONE);
        if (todoInput != null) todoInput.clearFocus();
        focusable(false);
    }

    /** Jendela overlay biasanya tidak bisa fokus (tidak mencuri tombol dari aplikasi lain); hanya dibuat fokus saat mengetik. */
    private void focusable(boolean on) {
        if (stage == null || stage.getParent() == null) return;
        try {
            WindowManager.LayoutParams lp = (WindowManager.LayoutParams) stage.getLayoutParams();
            int f = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
            int nf = on ? (lp.flags & ~f) : (lp.flags | f);
            if (on) lp.softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING;
            if (nf != lp.flags || on) { lp.flags = nf; wm.updateViewLayout(stage, lp); }
        } catch (Exception e) { /* abaikan */ }
    }

    /** Daftar tugas: ketuk = centang, mode Edit: ketuk teks = ubah, silang = hapus. Bisa digulir. */
    private final class TodoView extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final TextPaint tp = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        private final RectF rc = new RectF();
        private float scroll, grab, x0, y0;
        private boolean drag, down;

        TodoView() { super(ctx); tp.setTextSize(u(25)); }

        private float rowH() { return u(52); }
        private float maxScroll() { return Math.max(0f, todoT.size() * rowH() - getHeight()); }
        void scrollToEnd() { scroll = maxScroll(); invalidate(); }

        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), hg = getHeight(), rh = rowH();
            int n = todoT.size();
            if (n == 0) {
                tp.setTextAlign(Paint.Align.CENTER); tp.setTypeface(Typeface.DEFAULT); tp.setColor(0x80FFFFFF); tp.setStrikeThruText(false);
                c.drawText("Belum ada tugas", w / 2f, hg / 2f - u(4), tp);
                tp.setTextSize(u(20)); tp.setColor(0x59FFFFFF);
                c.drawText("Ketuk Tambah untuk mulai", w / 2f, hg / 2f + u(28), tp);
                tp.setTextSize(u(25));
                return;
            }
            scroll = Math.max(0f, Math.min(maxScroll(), scroll));
            tp.setTextAlign(Paint.Align.LEFT);
            for (int i = 0; i < n; i++) {
                float y = i * rh - scroll;
                if (y > hg || y + rh < 0) continue;
                boolean dn = todoD.get(i);
                p.setStyle(Paint.Style.FILL); p.setColor(dn ? 0x2430D158 : 0x14FFFFFF);
                rc.set(0, y + u(3), w, y + rh - u(3)); c.drawRoundRect(rc, u(18), u(18), p);
                float cx = u(26), cy = y + rh / 2f, r = u(13);
                if (dn) {
                    p.setColor(GREEN); c.drawCircle(cx, cy, r, p);
                    p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); p.setStrokeWidth(u(2.6f)); p.setColor(Color.BLACK);
                    c.drawLine(cx - r * .42f, cy + r * .02f, cx - r * .1f, cy + r * .36f, p); c.drawLine(cx - r * .1f, cy + r * .36f, cx + r * .46f, cy - r * .32f, p);
                } else {
                    p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(u(2.4f)); p.setColor(0x99FFFFFF); c.drawCircle(cx, cy, r, p);
                }
                float right = w - u(14) - (todoEdit ? u(44) : 0);
                tp.setTypeface(Typeface.DEFAULT_BOLD); tp.setColor(dn ? 0x88FFFFFF : Color.WHITE); tp.setStrikeThruText(dn);
                String t = TextUtils.ellipsize(todoT.get(i), tp, right - u(58), TextUtils.TruncateAt.END).toString();
                c.drawText(t, u(58), cy + u(9), tp);
                tp.setStrikeThruText(false);
                if (todoEdit) {
                    float ex = w - u(30), er = u(13);
                    p.setStyle(Paint.Style.FILL); p.setColor(0x38FF453A); c.drawCircle(ex, cy, u(18), p);
                    p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeWidth(u(2.6f)); p.setColor(RED);
                    c.drawLine(ex - er / 2f, cy - er / 2f, ex + er / 2f, cy + er / 2f, p); c.drawLine(ex + er / 2f, cy - er / 2f, ex - er / 2f, cy + er / 2f, p);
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
                        if (Math.abs(dx) > sl * 2 && Math.abs(dx) > Math.abs(dy) * 1.4f) { getParent().requestDisallowInterceptTouchEvent(false); return true; } /* ganti halaman */
                        if (Math.abs(dy) > sl) {
                            if (maxScroll() > 0) drag = true;
                            else { getParent().requestDisallowInterceptTouchEvent(false); return true; } /* geser atas = tutup kartu */
                        }
                    }
                    if (drag) { scroll = Math.max(0f, Math.min(maxScroll(), grab - dy)); invalidate(); }
                    return true;
                }
                case MotionEvent.ACTION_UP: {
                    if (down && !drag) {
                        int row = (int) ((e.getY() + scroll) / rowH());
                        if (row >= 0 && row < todoT.size()) {
                            if (todoEdit) {
                                if (e.getX() > getWidth() - u(56)) { todoT.remove(row); todoD.remove(row); todoSave(); if (todoT.isEmpty()) todoEdit = false; todoPaint(); }
                                else beginInput(row, todoT.get(row));
                            } else { todoD.set(row, !todoD.get(row)); todoSave(); todoPaint(); }
                        }
                    }
                    down = false; drag = false; armCollapse();
                    return true;
                }
                case MotionEvent.ACTION_CANCEL:
                    down = false; drag = false;
                    return true;
                default:
                    return super.onTouchEvent(e);
            }
        }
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

    /** Cincin progres melingkar (Pomodoro, popup headset / minum): jalur redup + busur berwarna. */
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
            int n = PAGES;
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
