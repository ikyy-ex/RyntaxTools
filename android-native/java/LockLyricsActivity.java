package id.my.ryntaxtools.app;

import android.animation.ArgbEvaluator;
import android.animation.ValueAnimator;
import android.app.Activity;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Outline;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Choreographer;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewOutlineProvider;
import android.view.Window;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Layar kunci lirik Ryntax Music (Android).
 *
 * Saat HP terkunci, layar menyala, dan lagu sedang diputar dengan lirik yang sudah dimuat, layar ini tampil DI ATAS
 * layar kunci sistem (showWhenLocked): jam besar + tanggal, lirik tersinkron yang bergulir dan menyala per kata
 * (efek karaoke), kartu pemutar (sampul, judul, progres, sebelumnya / putar-jeda / berikutnya), dan petunjuk
 * "Geser ke atas untuk membuka". Geser ke atas = minta buka kunci (PIN / pola / sidik jari tetap diminta sistem).
 *
 * Data lirik dan posisi lagu dibaca dari IslandOverlay (sumber yang sama dengan Dynamic Island), jadi tidak ada
 * jalur data baru. Tombol kontrol memakai jalur yang sama dengan Dynamic Island (MusicNotifPlugin.emit).
 * Dipicu oleh MusicService (layar menyala saat terkunci) dan ditutup saat layar mati / HP dibuka.
 */
public class LockLyricsActivity extends Activity {
    private static final String PREF = "rx_island";
    private static final String CH = "rx_lock_lyrics";
    private static final int NID = 770104;

    /** true selama layar kunci lirik terbuka (dipakai MusicService agar tidak membuka dua kali). */
    static volatile boolean shown = false;
    private static LockLyricsActivity cur;

    /* ======================= pengaturan & pemicu (dipanggil MusicService / plugin) ======================= */

    static boolean enabled(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE).getBoolean("lock", true); }
    static boolean awake(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE).getBoolean("lockAwake", false); }
    static void save(Context c, boolean en, boolean awake) {
        c.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putBoolean("lock", en).putBoolean("lockAwake", awake).apply();
        if (!en) close();
    }

    static boolean locked(Context c) {
        try {
            KeyguardManager km = (KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE);
            return km != null && km.isKeyguardLocked();
        } catch (Exception e) { return false; }
    }

    /** Tutup layar kunci lirik bila sedang terbuka (layar mati / HP dibuka / fitur dimatikan). Aman dipanggil dari thread mana pun. */
    static void close() {
        final LockLyricsActivity a = cur;
        if (a == null) return;
        a.runOnUiThread(new Runnable() { @Override public void run() { if (!a.isFinishing()) a.finish(); } });
    }

    static void clearNotif(Context c) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(NID);
        } catch (Exception e) { /* abaikan */ }
    }

    /**
     * Dipanggil MusicService saat layar menyala. Tampil hanya bila: fitur aktif, lagu sedang diputar, HP terkunci,
     * dan lirik sudah siap. Cara utama: buka Activity langsung (diizinkan karena izin "Tampil di atas aplikasi lain"
     * / pil Dynamic Island sedang tampil). Bila sistem menahannya, cadangan: notifikasi layar penuh.
     */
    static void maybeShow(final Context c, Handler main) {
        try {
            if (!enabled(c) || !MusicService.active || shown || !locked(c)) return;
            IslandOverlay.Snap s = IslandOverlay.get(c).snapshot();
            if (s.msg != null || s.x == null || s.x.length == 0) return; /* lirik belum siap / tidak ada */
            launch(c, false);
            final Context app = c.getApplicationContext();
            main.postDelayed(new Runnable() { @Override public void run() {
                if (!shown && enabled(app) && MusicService.active && locked(app)) fullScreenFallback(app);
            } }, 900);
        } catch (Exception e) { /* abaikan */ }
    }

    static void launch(Context c, boolean test) {
        Intent i = new Intent(c, LockLyricsActivity.class);
        i.putExtra("test", test);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_NO_ANIMATION | Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS);
        c.startActivity(i);
    }

    private static void fullScreenFallback(Context c) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= 34 && !nm.canUseFullScreenIntent()) return;
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = new NotificationChannel(CH, "Lirik layar kunci", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("Membuka layar kunci lirik saat lagu diputar");
                ch.setSound(null, null); ch.enableVibration(false); ch.setShowBadge(false);
                ch.setLockscreenVisibility(Notification.VISIBILITY_SECRET);
                nm.createNotificationChannel(ch);
            }
            Intent it = new Intent(c, LockLyricsActivity.class);
            it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NO_ANIMATION);
            PendingIntent pi = PendingIntent.getActivity(c, 7, it, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
            int small = c.getResources().getIdentifier("ic_stat_rx", "drawable", c.getPackageName());
            if (small == 0) small = android.R.drawable.ic_media_play;
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CH) : new Notification.Builder(c);
            if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH);
            b.setSmallIcon(small).setContentTitle("Ryntax Music").setContentText("Lirik layar kunci")
                    .setOnlyAlertOnce(true).setAutoCancel(true).setShowWhen(false)
                    .setVisibility(Notification.VISIBILITY_SECRET).setFullScreenIntent(pi, true);
            if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(6000);
            nm.notify(NID, b.build());
        } catch (Exception e) { /* abaikan */ }
    }

    /* ======================= tampilan ======================= */

    private static final Pattern WHOLE = Pattern.compile("^\\((.*)\\)$");
    private static final Pattern TAIL = Pattern.compile("^(.*\\S)\\s*\\(([^()]*)\\)\\s*$");

    private final Handler h = new Handler(Looper.getMainLooper());
    private boolean test, running;
    private IslandOverlay.Snap snap = new IslandOverlay.Snap();
    private String snapKey = "", shownKey = null;
    private int gen = 0;
    private long lastPoll;
    private long ovUntil, ovBase, ovAt;
    private boolean ovPlay;
    private FrameLayout root, content;
    private Bg bg;
    private TextView tDate, tClock, tTitle, tArtist, tCur, tRem;
    private ImageView cover;
    private Glyph bPrev, bPlay, bNext;
    private Bar bar;
    private LyricsView lyrics;
    private String lastClock = "", lastCur = "", lastRem = "";
    private Bitmap artShown;
    private ValueAnimator tintAnim;
    private final SimpleDateFormat dfTime = new SimpleDateFormat("HH.mm", new Locale("id", "ID"));
    private final SimpleDateFormat dfDate = new SimpleDateFormat("EEEE d MMMM", new Locale("id", "ID"));

    private int u(float v) {
        DisplayMetrics m = getResources().getDisplayMetrics();
        return Math.round(v * Math.min(m.widthPixels, m.heightPixels) / 720f);
    }

    private static float clamp(float v) { return Math.max(0f, Math.min(1f, v)); }

    private static String fmt(long ms) {
        long s = Math.max(0, ms / 1000);
        return String.format(Locale.US, "%d:%02d", s / 60, s % 60);
    }

    private int statusBar() {
        int id = getResources().getIdentifier("status_bar_height", "dimen", "android");
        return id > 0 ? getResources().getDimensionPixelSize(id) : u(40);
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        test = getIntent() != null && getIntent().getBooleanExtra("test", false);
        if (!test && !locked(this)) { finish(); return; } /* sudah dibuka sebelum layar ini sempat tampil */
        shown = true; cur = this;
        clearNotif(this);

        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 27) setShowWhenLocked(true);
        else w.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
        w.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
        if (awake(this)) w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        w.setBackgroundDrawable(new ColorDrawable(0xFF08080A));
        try {
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(Color.TRANSPARENT);
            if (Build.VERSION.SDK_INT >= 28) {
                WindowManager.LayoutParams lp = w.getAttributes();
                lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                w.setAttributes(lp);
            }
            WindowCompat.setDecorFitsSystemWindows(w, false);
            WindowInsetsControllerCompat ic = WindowCompat.getInsetsController(w, w.getDecorView());
            if (ic != null) {
                ic.hide(WindowInsetsCompat.Type.systemBars());
                ic.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } catch (Exception e) { /* abaikan */ }

        build();
        setContentView(root);
        poll();
        paintClock();
        content.setAlpha(0f);
        content.animate().alpha(1f).setDuration(260).start();
    }

    private static FrameLayout.LayoutParams at(int w, int hgt, int gravity, int left, int top, int right) {
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(w, hgt, gravity);
        lp.leftMargin = left; lp.topMargin = top; lp.rightMargin = right;
        return lp;
    }

    private TextView tv(float sizeU, int color, Typeface tf) {
        TextView t = new TextView(this);
        t.setTextSize(TypedValue.COMPLEX_UNIT_PX, u(sizeU));
        t.setTextColor(color);
        t.setTypeface(tf);
        t.setIncludeFontPadding(false);
        return t;
    }

    private void build() {
        final int match = ViewGroupLP.MATCH, wrap = ViewGroupLP.WRAP;
        root = new FrameLayout(this);
        bg = new Bg();
        root.addView(bg, new FrameLayout.LayoutParams(match, match));
        content = new FrameLayout(this);
        root.addView(content, new FrameLayout.LayoutParams(match, match));
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        content.addView(col, new FrameLayout.LayoutParams(match, match));
        Swipe swipe = new Swipe();

        /* --- kepala: gembok, tanggal, jam besar --- */
        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.VERTICAL);
        head.setGravity(Gravity.CENTER_HORIZONTAL);
        head.setPadding(0, statusBar() + u(8), 0, u(8));
        head.addView(new Glyph("lock"), new LinearLayout.LayoutParams(u(30), u(34)));
        tDate = tv(29, 0xFFFFFFFF, Typeface.create("sans-serif-medium", Typeface.NORMAL));
        tDate.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams dl = new LinearLayout.LayoutParams(wrap, wrap); dl.topMargin = u(4);
        head.addView(tDate, dl);
        tClock = tv(126, 0xFFFFFFFF, Typeface.create("sans-serif", Typeface.BOLD));
        tClock.setGravity(Gravity.CENTER);
        tClock.setLetterSpacing(-0.02f);
        tClock.setShadowLayer(u(22), 0, u(5), 0xAA000000);
        LinearLayout.LayoutParams cl = new LinearLayout.LayoutParams(wrap, wrap); cl.topMargin = u(2);
        head.addView(tClock, cl);
        head.setOnTouchListener(swipe);
        col.addView(head, new LinearLayout.LayoutParams(match, wrap));

        /* --- lirik --- */
        lyrics = new LyricsView();
        col.addView(lyrics, new LinearLayout.LayoutParams(match, 0, 1f));

        /* --- kartu pemutar --- */
        FrameLayout card = new FrameLayout(this);
        GradientDrawable cg = new GradientDrawable();
        cg.setColor(0xC4151518); cg.setCornerRadius(u(70)); cg.setStroke(Math.max(1, u(2)), 0x2EFFFFFF);
        card.setBackground(cg);
        LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(match, u(330));
        cardLp.leftMargin = u(32); cardLp.rightMargin = u(32); cardLp.bottomMargin = u(6);
        col.addView(card, cardLp);
        buildCard(card);
        card.setOnTouchListener(swipe);

        /* --- petunjuk geser ke atas + bilah beranda --- */
        FrameLayout hint = new FrameLayout(this);
        TextView ht = tv(23, 0xA6FFFFFF, Typeface.create("sans-serif", Typeface.NORMAL));
        ht.setText("Geser ke atas untuk membuka");
        hint.addView(ht, at(wrap, wrap, Gravity.TOP | Gravity.CENTER_HORIZONTAL, 0, u(24), 0));
        View homeBar = new View(this);
        GradientDrawable hb = new GradientDrawable(); hb.setColor(0xEBFFFFFF); hb.setCornerRadius(u(6));
        homeBar.setBackground(hb);
        hint.addView(homeBar, at(u(230), u(9), Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL, 0, 0, 0));
        ((FrameLayout.LayoutParams) homeBar.getLayoutParams()).bottomMargin = u(34);
        hint.setOnTouchListener(swipe);
        col.addView(hint, new LinearLayout.LayoutParams(match, u(122)));
    }

    /** Konstanta ukuran tata letak (supaya kode di atas ringkas). */
    private static final class ViewGroupLP {
        static final int MATCH = android.view.ViewGroup.LayoutParams.MATCH_PARENT, WRAP = android.view.ViewGroup.LayoutParams.WRAP_CONTENT;
    }

    private void buildCard(FrameLayout card) {
        final int tl = Gravity.TOP | Gravity.LEFT, match = ViewGroupLP.MATCH;
        cover = new ImageView(this);
        cover.setScaleType(ImageView.ScaleType.CENTER_CROP);
        cover.setBackgroundColor(0xFF26262A);
        final float rad = u(22);
        cover.setOutlineProvider(new ViewOutlineProvider() {
            @Override public void getOutline(View v, Outline o) { o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), rad); }
        });
        cover.setClipToOutline(true);
        card.addView(cover, at(u(98), u(98), tl, u(30), u(30), 0));

        tTitle = tv(32, 0xFFFFFFFF, Typeface.create("sans-serif-medium", Typeface.BOLD));
        tTitle.setSingleLine(true); tTitle.setEllipsize(TextUtils.TruncateAt.END);
        card.addView(tTitle, at(match, u(42), tl, u(150), u(36), u(30)));
        tArtist = tv(27, 0x99FFFFFF, Typeface.create("sans-serif", Typeface.NORMAL));
        tArtist.setSingleLine(true); tArtist.setEllipsize(TextUtils.TruncateAt.END);
        card.addView(tArtist, at(match, u(36), tl, u(150), u(82), u(30)));

        bar = new Bar();
        card.addView(bar, at(match, u(44), tl, u(30), u(146), u(30)));
        tCur = tv(22, 0x8CFFFFFF, Typeface.create("sans-serif", Typeface.NORMAL));
        tRem = tv(22, 0x8CFFFFFF, Typeface.create("sans-serif", Typeface.NORMAL));
        tRem.setGravity(Gravity.RIGHT);
        card.addView(tCur, at(u(160), u(30), tl, u(30), u(192), 0));
        card.addView(tRem, at(u(160), u(30), Gravity.TOP | Gravity.RIGHT, 0, u(192), u(30)));

        bPrev = new Glyph("prev"); bPlay = new Glyph("play"); bNext = new Glyph("next");
        bPrev.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { MusicNotifPlugin.emit("prev", 0); } });
        bNext.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { MusicNotifPlugin.emit("next", 0); } });
        bPlay.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { toggle(); } });
        card.addView(bPrev, at(u(110), u(100), Gravity.TOP | Gravity.CENTER_HORIZONTAL, 0, u(228), 0));
        card.addView(bPlay, at(u(110), u(100), Gravity.TOP | Gravity.CENTER_HORIZONTAL, 0, u(228), 0));
        card.addView(bNext, at(u(110), u(100), Gravity.TOP | Gravity.CENTER_HORIZONTAL, 0, u(228), 0));
        ((FrameLayout.LayoutParams) bPrev.getLayoutParams()).leftMargin = -u(190);
        ((FrameLayout.LayoutParams) bNext.getLayoutParams()).leftMargin = u(190);
    }

    /* ======================= keadaan pemutar ======================= */

    private boolean playingNow() { return System.currentTimeMillis() < ovUntil ? ovPlay : snap.playing; }

    private long pos() {
        long now = System.currentTimeMillis(), p;
        if (now < ovUntil) p = ovBase + (ovPlay ? now - ovAt : 0);
        else p = snap.baseMs + ((snap.playing && !snap.buffering) ? now - snap.baseAt : 0);
        if (snap.durMs > 0) p = Math.min(p, snap.durMs);
        return Math.max(0, p);
    }

    private void override(long base, boolean play) {
        long now = System.currentTimeMillis();
        ovBase = base; ovAt = now; ovPlay = play; ovUntil = now + 1500;
    }

    private void toggle() {
        boolean pl = playingNow();
        override(pos(), !pl);
        MusicNotifPlugin.emit(pl ? "pause" : "play", 0);
        bPlay.set(!pl ? "pause" : "play");
    }

    private void seekTo(long ms) {
        ms = Math.max(0, snap.durMs > 0 ? Math.min(ms, snap.durMs) : ms);
        override(ms, playingNow());
        MusicNotifPlugin.emit("seek", ms / 1000.0);
    }

    /** Ambil keadaan terbaru dari IslandOverlay (judul, sampul, lirik, posisi). Murah: dipanggil tiap 250 ms. */
    private void poll() {
        IslandOverlay.Snap s = IslandOverlay.get(this).snapshot();
        String k = s.title + "|" + s.artist;
        boolean chg = s.ver != snap.ver || !k.equals(snapKey);
        snap = s;
        if (chg) { snapKey = k; gen++; if (lyrics != null) lyrics.invalidate(); }
        if (!k.equals(shownKey)) {
            shownKey = k;
            tTitle.setText(s.title.isEmpty() ? "Ryntax Music" : s.title);
            tArtist.setText(s.artist.isEmpty() ? "Ryntax Music" : s.artist);
        }
        if (s.art != artShown) { artShown = s.art; cover.setImageBitmap(s.art); retint(s.art); }
        bPlay.set(playingNow() ? "pause" : "play");
        if (!test && !MusicService.hasTrack && !MusicService.active) finish(); /* lagu sudah dihentikan */
    }

    /** Warna rata-rata sampul memberi rona lembut pada latar (peralihan halus saat lagu berganti). */
    private void retint(Bitmap art) {
        int c = 0xFF3A3A3F;
        try {
            if (art != null && !art.isRecycled()) {
                Bitmap s = Bitmap.createScaledBitmap(art, 8, 8, true);
                long r = 0, g = 0, b = 0;
                for (int y = 0; y < 8; y++) for (int x = 0; x < 8; x++) { int px = s.getPixel(x, y); r += Color.red(px); g += Color.green(px); b += Color.blue(px); }
                int ar = (int) (r / 64), ag = (int) (g / 64), ab = (int) (b / 64);
                c = Color.rgb((ar * 3 + 0x70) / 4, (ag * 3 + 0x70) / 4, (ab * 3 + 0x78) / 4); /* campur sedikit abu-abu agar tetap elegan */
            }
        } catch (Exception e) { /* pakai abu-abu */ }
        if (tintAnim != null) tintAnim.cancel();
        tintAnim = ValueAnimator.ofObject(new ArgbEvaluator(), bg.tint, c);
        tintAnim.setDuration(700);
        tintAnim.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() {
            @Override public void onAnimationUpdate(ValueAnimator a) { bg.tint = (Integer) a.getAnimatedValue(); bg.invalidate(); }
        });
        tintAnim.start();
    }

    private void paintClock() {
        Date d = new Date();
        String tm = dfTime.format(d), ds = dfDate.format(d);
        String key = tm + "|" + ds;
        if (key.equals(lastClock)) return;
        lastClock = key;
        tClock.setText(tm);
        tDate.setText(ds);
    }

    private final Choreographer.FrameCallback frame = new Choreographer.FrameCallback() {
        @Override public void doFrame(long ns) {
            if (!running) return;
            long now = SystemClock.uptimeMillis();
            if (now - lastPoll > 250) { lastPoll = now; poll(); paintClock(); }
            long p = pos();
            if (!bar.drag) {
                String a = fmt(p), r = snap.durMs > 0 ? "-" + fmt(Math.max(0, snap.durMs - p)) : "";
                if (!a.equals(lastCur)) { lastCur = a; tCur.setText(a); }
                if (!r.equals(lastRem)) { lastRem = r; tRem.setText(r); }
                bar.paint(p, snap.durMs);
            }
            Choreographer.getInstance().postFrameCallback(this);
        }
    };

    @Override protected void onResume() {
        super.onResume();
        running = true;
        poll(); paintClock();
        Choreographer.getInstance().postFrameCallback(frame);
    }

    @Override protected void onPause() {
        running = false;
        super.onPause();
    }

    @Override protected void onDestroy() {
        running = false;
        if (tintAnim != null) tintAnim.cancel();
        if (cur == this) { cur = null; shown = false; }
        clearNotif(this);
        super.onDestroy();
    }

    /* ======================= buka kunci ======================= */

    private void unlockAnim() {
        content.animate().translationY(-u(300)).alpha(0f).setDuration(190).withEndAction(new Runnable() {
            @Override public void run() { requestUnlock(); }
        }).start();
    }

    private void restore() {
        content.animate().translationY(0f).alpha(1f).setDuration(240).start();
    }

    /** Minta sistem membuka kunci. PIN / pola / sidik jari tetap ditanyakan oleh sistem; dibatalkan = kembali ke layar ini. */
    private void requestUnlock() {
        try {
            KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            if (Build.VERSION.SDK_INT >= 26 && km != null && km.isKeyguardLocked()) {
                km.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
                    @Override public void onDismissSucceeded() { finish(); }
                    @Override public void onDismissCancelled() { restore(); }
                    @Override public void onDismissError() { finish(); }
                });
                return;
            }
        } catch (Exception e) { /* tutup saja */ }
        finish();
    }

    @Override public void onBackPressed() { finish(); }

    /** Geser ke atas pada kepala / kartu / petunjuk bawah = buka kunci. Isi layar ikut terangkat mengikuti jari. */
    private final class Swipe implements View.OnTouchListener {
        private float y0;
        private long t0;
        private boolean on;

        @Override public boolean onTouch(View v, MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    y0 = e.getRawY(); t0 = SystemClock.uptimeMillis(); on = true;
                    return true;
                case MotionEvent.ACTION_MOVE: {
                    if (!on) return true;
                    float dy = Math.min(0f, e.getRawY() - y0);
                    content.setTranslationY(dy * .6f);
                    content.setAlpha(Math.max(.4f, 1f + dy / (getResources().getDisplayMetrics().heightPixels * .55f)));
                    return true;
                }
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL: {
                    if (!on) return true;
                    on = false;
                    float dy = e.getRawY() - y0;
                    long dt = Math.max(1, SystemClock.uptimeMillis() - t0);
                    boolean go = e.getActionMasked() == MotionEvent.ACTION_UP && (dy < -u(130) || (dy < -u(36) && -dy / dt > 1.1f));
                    if (go) unlockAnim(); else restore();
                    return true;
                }
                default:
                    return true;
            }
        }
    }

    /* ======================= komponen ======================= */

    /** Latar: hitam pekat + cahaya lembut berwarna sampul di tengah bawah. */
    private final class Bg extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        int tint = 0xFF3A3A3F;

        Bg() { super(LockLyricsActivity.this); }

        @Override protected void onDraw(Canvas c) {
            int w = getWidth(), hg = getHeight();
            if (w <= 0 || hg <= 0) return;
            c.drawColor(0xFF08080A);
            int rgb = tint & 0x00FFFFFF;
            p.setShader(new RadialGradient(w * .55f, hg * .60f, hg * .72f,
                    new int[] { rgb | 0x6E000000, rgb | 0x28000000, 0x00000000 }, new float[] { 0f, .55f, 1f }, Shader.TileMode.CLAMP));
            c.drawRect(0, 0, w, hg, p);
            p.setShader(new LinearGradient(0, 0, 0, hg * .30f, 0xFF050506, 0x00050506, Shader.TileMode.CLAMP));
            c.drawRect(0, 0, w, hg * .30f, p);
            p.setShader(null);
        }
    }

    /** Ikon vektor sederhana: gembok, sebelumnya, putar, jeda, berikutnya. */
    private final class Glyph extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();
        private String k;

        Glyph(String k) {
            super(LockLyricsActivity.this);
            this.k = k;
            setClickable(!"lock".equals(k));
        }

        void set(String n) { if (!n.equals(k)) { k = n; invalidate(); } }

        private void tri(Canvas c, float x1, float y1, float x2, float y2, float x3, float y3) {
            path.reset(); path.moveTo(x1, y1); path.lineTo(x2, y2); path.lineTo(x3, y3); path.close();
            c.drawPath(path, p);
        }

        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), hg = getHeight(), cx = w / 2f, cy = hg / 2f, s = Math.min(w, hg);
            p.setColor(0xFFFFFFFF);
            p.setStrokeJoin(Paint.Join.ROUND); p.setStrokeCap(Paint.Cap.ROUND);
            if ("lock".equals(k)) {
                p.setStyle(Paint.Style.FILL);
                c.drawRoundRect(new RectF(cx - s * .36f, cy - s * .02f, cx + s * .36f, cy + s * .44f), s * .1f, s * .1f, p);
                p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(s * .11f);
                path.reset();
                path.moveTo(cx - s * .21f, cy - s * .02f); path.lineTo(cx - s * .21f, cy - s * .2f);
                path.arcTo(new RectF(cx - s * .21f, cy - s * .46f, cx + s * .21f, cy - s * .06f), 180f, 180f);
                path.lineTo(cx + s * .21f, cy - s * .02f);
                c.drawPath(path, p);
                p.setStyle(Paint.Style.FILL);
                return;
            }
            p.setStyle(Paint.Style.FILL);
            if ("play".equals(k)) {
                float a = s * .31f;
                tri(c, cx - a * .7f, cy - a, cx + a * 1.05f, cy, cx - a * .7f, cy + a);
            } else if ("pause".equals(k)) {
                float bw = s * .15f, bh = s * .58f, gap = s * .11f;
                c.drawRoundRect(new RectF(cx - gap - bw, cy - bh / 2, cx - gap, cy + bh / 2), bw * .3f, bw * .3f, p);
                c.drawRoundRect(new RectF(cx + gap, cy - bh / 2, cx + gap + bw, cy + bh / 2), bw * .3f, bw * .3f, p);
            } else if ("prev".equals(k)) {
                float a = s * .3f, l = cx - a * 1.15f, r = cx + a * 1.15f;
                tri(c, cx, cy - a, l, cy, cx, cy + a);
                tri(c, r, cy - a, cx, cy, r, cy + a);
            } else if ("next".equals(k)) {
                float a = s * .3f, l = cx - a * 1.15f, r = cx + a * 1.15f;
                tri(c, cx, cy - a, r, cy, cx, cy + a);
                tri(c, l, cy - a, cx, cy, l, cy + a);
            }
        }
    }

    /** Bilah progres: ketuk atau seret untuk mencari posisi (menebal saat diseret); lagu loncat saat jari diangkat. */
    private final class Bar extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        boolean drag;
        float frac;

        Bar() { super(LockLyricsActivity.this); }

        void paint(long pos, long dur) {
            if (drag) return;
            float f = dur > 0 ? Math.min(1f, pos / (float) dur) : 0f;
            if (Math.abs(f - frac) > .0004f) { frac = f; invalidate(); }
        }

        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), hg = getHeight(), th = u(drag ? 15 : 10), top = (hg - th) / 2f, r = th / 2f;
            p.setColor(0x38FFFFFF);
            c.drawRoundRect(new RectF(0, top, w, top + th), r, r, p);
            p.setColor(0xFFFFFFFF);
            float fw = Math.max(0f, Math.min(w, w * frac));
            if (fw > 0) c.drawRoundRect(new RectF(0, top, Math.max(fw, th), top + th), r, r, p);
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            int w = getWidth();
            if (w <= 0 || snap.durMs <= 0) return true;
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    getParent().requestDisallowInterceptTouchEvent(true);
                    drag = true; frac = clamp(e.getX() / w); tCur.setText(fmt((long) (snap.durMs * frac)));
                    invalidate();
                    return true;
                case MotionEvent.ACTION_MOVE:
                    if (drag) { frac = clamp(e.getX() / w); tCur.setText(fmt((long) (snap.durMs * frac))); invalidate(); }
                    return true;
                case MotionEvent.ACTION_UP:
                    if (drag) { drag = false; seekTo((long) (snap.durMs * frac)); invalidate(); }
                    return true;
                case MotionEvent.ACTION_CANCEL:
                    drag = false; invalidate();
                    return true;
                default:
                    return true;
            }
        }
    }

    /**
     * Daftar lirik gaya layar kunci: teks besar rata kiri, baris aktif putih dan terisi per kata (karaoke) seiring
     * lagu, baris lain abu-abu; daftar bergulir halus mengikuti lagu, memudar di tepi atas/bawah. Seret = gulir
     * manual (3 detik lalu kembali mengikuti lagu); ketuk baris = loncat ke baris itu.
     * Teks dalam tanda kurung "(...)" ditampilkan sebagai baris pendamping miring yang lebih kecil (vokal latar).
     */
    private final class LyricsView extends View {
        private final class Ent { StaticLayout m, s; float top, ht, wTot; int cm, cs; float[] wpx, wtm; }

        private final TextPaint dim = new TextPaint(Paint.ANTI_ALIAS_FLAG), bri = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        private final TextPaint sdim = new TextPaint(Paint.ANTI_ALIAS_FLAG), sbri = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        private final TextPaint msg = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        private final Paint mask = new Paint();
        private final Matrix mx = new Matrix();
        private final LinearGradient edge;
        private final float soft = u(48);
        private final int padL = u(38), padR = u(56);
        private Ent[] ents = new Ent[0];
        private float[] emph = new float[0];
        private float total, scroll, grab, x0, y0;
        private float rate = .012f; /* kecepatan nyanyi rata-rata lagu ini (karakter per ms), dihitung dari lirik */
        private int built = -1, layW = -1, maskH = -1;
        private long hold, last;
        private boolean drag, down;

        LyricsView() {
            super(LockLyricsActivity.this);
            Typeface main = Typeface.create("sans-serif", Typeface.BOLD);
            Typeface sub = Typeface.create("sans-serif-medium", Typeface.ITALIC);
            for (TextPaint t : new TextPaint[] { dim, bri }) { t.setColor(Color.WHITE); t.setTypeface(main); t.setTextSize(u(47)); }
            for (TextPaint t : new TextPaint[] { sdim, sbri }) { t.setColor(Color.WHITE); t.setTypeface(sub); t.setTextSize(u(33)); }
            msg.setColor(0xB3FFFFFF); msg.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); msg.setTextSize(u(30));
            mask.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.DST_IN));
            edge = new LinearGradient(0, 0, soft, 0, 0xFFFFFFFF, 0x00FFFFFF, Shader.TileMode.CLAMP);
        }

        private float lo() { return -getHeight() * .06f; }
        private float hi() { return Math.max(lo(), total - getHeight() * .5f); }

        private StaticLayout layout(String s, TextPaint p, int w) {
            return new StaticLayout(s, p, w, Layout.Alignment.ALIGN_NORMAL, 1.04f, 0f, false);
        }

        private void rebuild(int w) {
            String[] xs = snap.x == null ? new String[0] : snap.x;
            int n = xs.length, lw = Math.max(80, w - padL - padR);
            ents = new Ent[n]; emph = new float[n];
            float y = 0, gap = u(34);
            for (int i = 0; i < n; i++) {
                String raw = xs[i] == null ? "" : xs[i].trim(), main = raw, sub = "";
                if (raw.isEmpty()) main = "\u266A";
                else {
                    Matcher mw = WHOLE.matcher(raw), mt = TAIL.matcher(raw);
                    if (mw.matches()) { main = ""; sub = mw.group(1).trim(); }
                    else if (mt.matches()) { main = mt.group(1).trim(); sub = mt.group(2).trim(); }
                }
                if (main.isEmpty() && sub.isEmpty()) main = "\u266A";
                Ent e = new Ent();
                float ht = 0;
                if (!main.isEmpty()) { e.m = layout(main, dim, lw); e.cm = main.length(); ht += e.m.getHeight(); for (int j = 0; j < e.m.getLineCount(); j++) e.wTot += Math.max(1f, e.m.getLineMax(j)); }
                if (!sub.isEmpty()) { e.s = layout(sub, sdim, lw); e.cs = sub.length(); ht += e.s.getHeight() + (e.m != null ? u(8) : 0); for (int j = 0; j < e.s.getLineCount(); j++) e.wTot += Math.max(1f, e.s.getLineMax(j)); }
                e.top = y; e.ht = ht; y += ht + gap;
                words(e);
                ents[i] = e;
            }
            calcRate();
            total = Math.max(0f, y - gap);
            built = gen; layW = w; scroll = lo(); hold = 0;
        }


        /* ---------- sinkron nada: tempo & suku kata ---------- */

        private float easeW(float t) { float sm = t * t * (3f - 2f * t); return .55f * t + .45f * sm; }

        /** Bobot waktu satu kata ~ jumlah suku kata (kelompok vokal); aksara non-latin: 1 per huruf. */
        private float weight(CharSequence w) {
            int groups = 0, letters = 0; boolean inV = false;
            for (int i = 0; i < w.length(); i++) {
                char ch = w.charAt(i);
                if (!Character.isLetterOrDigit(ch)) { inV = false; continue; }
                letters++;
                boolean v = "aeiouAEIOUyY".indexOf(ch) >= 0 || ch > 0x024F;
                if (ch > 0x024F) { groups++; inV = false; }
                else if (v) { if (!inV) groups++; inV = true; } else inV = false;
            }
            return Math.max(1f, groups > 0 ? groups : letters);
        }

        private float cumPx(StaticLayout lay, float base, int off) {
            int n = lay.getText().length();
            off = Math.max(0, Math.min(n, off));
            int j = lay.getLineForOffset(Math.min(off, Math.max(0, n - 1)));
            float c = base;
            for (int k = 0; k < j; k++) c += Math.max(1f, lay.getLineMax(k));
            return c + Math.max(0f, Math.min(lay.getLineMax(j), lay.getPrimaryHorizontal(off) - lay.getLineLeft(j)));
        }

        /** Pecah baris jadi kata: posisi piksel awal tiap kata + porsi waktunya, agar warna terisi mengikuti ketukan kata. */
        private void words(Ent e) {
            java.util.ArrayList<float[]> ws = new java.util.ArrayList<float[]>();
            float cum = 0f;
            StaticLayout[] ls = { e.m, e.s };
            for (int q = 0; q < 2; q++) {
                StaticLayout lay = ls[q];
                if (lay == null) continue;
                CharSequence tx = lay.getText();
                int n = tx.length(), i = 0;
                while (i < n) {
                    while (i < n && Character.isWhitespace(tx.charAt(i))) i++;
                    if (i >= n) break;
                    int st = i;
                    while (i < n && !Character.isWhitespace(tx.charAt(i))) i++;
                    ws.add(new float[] { cumPx(lay, cum, st), weight(tx.subSequence(st, i)) });
                }
                for (int k = 0; k < lay.getLineCount(); k++) cum += Math.max(1f, lay.getLineMax(k));
            }
            int n = ws.size();
            if (n == 0) { e.wpx = null; e.wtm = null; return; }
            e.wpx = new float[n + 1]; e.wtm = new float[n + 1];
            float tot = 0f;
            for (int k = 0; k < n; k++) tot += ws.get(k)[1];
            float acc = 0f;
            for (int k = 0; k < n; k++) { e.wpx[k] = k == 0 ? 0f : ws.get(k)[0]; e.wtm[k] = acc / tot; acc += ws.get(k)[1]; }
            e.wpx[n] = e.wTot; e.wtm[n] = 1f;
        }

        /** Posisi isian (piksel) untuk kemajuan waktu f (0..1): kata berbobot besar (suku kata banyak) butuh waktu lebih lama. */
        private float warp(Ent e, float f) {
            if (e.wpx == null || f <= 0f) return f <= 0f ? 0f : f * e.wTot;
            if (f >= 1f) return e.wTot;
            int n = e.wpx.length - 1;
            for (int k = 0; k < n; k++) {
                if (f <= e.wtm[k + 1]) {
                    float d = Math.max(1e-4f, e.wtm[k + 1] - e.wtm[k]);
                    return e.wpx[k] + easeW((f - e.wtm[k]) / d) * (e.wpx[k + 1] - e.wpx[k]);
                }
            }
            return e.wTot;
        }

        /** Kecepatan nyanyi rata-rata (karakter/ms) dari baris yang jaraknya wajar; dipakai untuk baris sebelum jeda panjang / instrumen. */
        private void calcRate() {
            long[] a = snap.t;
            double ch = 0, ms = 0;
            if (a != null && a.length == ents.length) {
                for (int i = 0; i + 1 < a.length; i++) {
                    long sp = a[i + 1] - a[i];
                    int c = ents[i].cm + ents[i].cs;
                    if (sp > 250 && sp <= 7000 && c >= 3) { ch += c; ms += sp; }
                }
            }
            rate = ms > 0 ? (float) Math.max(.004, Math.min(.03, ch / ms)) : .012f;
        }

        /** Lama (ms) satu baris terisi penuh: mengikuti jarak ke baris berikutnya (tempo lagu), dibatasi bila ada jeda panjang. */
        private long fillDur(int idx) {
            long[] a = snap.t;
            long st = a[idx], nx = idx + 1 < a.length ? a[idx + 1] : st + 6000, span = Math.max(300, nx - st);
            int chars = Math.max(1, ents[idx].cm + ents[idx].cs);
            long sung = (long) Math.max(900, chars / rate * 1.5);
            long tail = Math.max(60, Math.min(250, (long) (span * .06)));
            return Math.max(250, Math.min(span - tail, sung));
        }

        /** Indeks baris terakhir yang waktunya <= posMs (pencarian biner; -1 = belum mulai). */
        private int index(long p) {
            long[] a = snap.t;
            if (a == null || a.length == 0) return -1;
            int lo = 0, hi = a.length - 1, r = -1;
            while (lo <= hi) { int mid = (lo + hi) >>> 1; if (a[mid] <= p) { r = mid; lo = mid + 1; } else hi = mid - 1; }
            return r;
        }

        /** Gambar baris-baris satu layout: teks redup penuh, lalu teks putih yang terpotong lembut sesuai kemajuan. */
        private float lines(Canvas c, StaticLayout lay, TextPaint dp, TextPaint bp, float emphv, float dimA, float cum, float fillPx) {
            CharSequence tx = lay.getText();
            for (int j = 0; j < lay.getLineCount(); j++) {
                int st = lay.getLineStart(j), en = lay.getLineEnd(j);
                while (en > st && Character.isWhitespace(tx.charAt(en - 1))) en--;
                float wj = Math.max(1f, lay.getLineMax(j)), left = lay.getLineLeft(j), base = lay.getLineBaseline(j);
                float fj = clamp((fillPx - cum) / wj);
                cum += wj;
                if (en <= st) continue;
                dp.setAlpha(Math.round(255 * Math.min(1f, dimA)));
                c.drawText(tx, st, en, left, base, dp);
                if (emphv > .01f && fj > .001f) {
                    bp.setAlpha(Math.round(255 * Math.min(1f, emphv)));
                    if (fj >= .999f) bp.setShader(null);
                    else { mx.setTranslate(left + fj * (wj + soft) - soft, 0); edge.setLocalMatrix(mx); bp.setShader(edge); }
                    c.drawText(tx, st, en, left, base, bp);
                    bp.setShader(null);
                }
            }
            return cum;
        }

        private void drawEnt(Canvas c, Ent e, float emphv, float fill, float baseDim) {
            float dimA = baseDim + (.55f - baseDim) * emphv, px = warp(e, fill), cum = 0, y = 0;
            if (e.m != null) { cum = lines(c, e.m, dim, bri, emphv, dimA, cum, px); y = e.m.getHeight() + (e.s != null ? u(8) : 0); }
            if (e.s != null) { c.save(); c.translate(0, y); lines(c, e.s, sdim, sbri, emphv, dimA, cum, px); c.restore(); }
        }

        @Override protected void onDraw(Canvas c) {
            int w = getWidth(), hg = getHeight();
            if (w <= 0 || hg <= 0) return;
            long now = SystemClock.uptimeMillis();
            float dt = last == 0 ? 1f / 60 : Math.min(.05f, (now - last) / 1000f);
            last = now;
            if (built != gen || layW != w) rebuild(w);
            String m = snap.msg;
            if (m != null || ents.length == 0) {
                StaticLayout ml = new StaticLayout(m == null ? "Lirik untuk lagu ini belum tersedia." : m, msg, w - padL - padR, Layout.Alignment.ALIGN_CENTER, 1.1f, 0f, false);
                c.save(); c.translate(padL, (hg - ml.getHeight()) / 2f); ml.draw(c); c.restore();
                last = 0;
                return;
            }
            boolean sync = snap.synced && snap.t != null && snap.t.length == ents.length;
            long p = pos();
            int idx = sync ? index(p + 100) : -1; /* tampil sedikit lebih awal untuk menutup jeda render */
            float anchor = hg * .30f, want = scroll;
            if (sync) want = idx < 0 ? lo() : ents[idx].top + ents[idx].ht / 2f - anchor;
            want = Math.max(lo(), Math.min(hi(), want));
            float kk = 1f, prog = 0f;
            if (sync && idx >= 0) {
                long st = snap.t[idx], nx = idx + 1 < snap.t.length ? snap.t[idx + 1] : st + 5000;
                kk = Math.max(.9f, Math.min(2.2f, 3000f / Math.max(800L, nx - st))); /* lagu cepat = gulir & sorot lebih sigap */
                prog = clamp((p - st) / (float) fillDur(idx));
            }
            boolean held = drag || now < hold, busy = false;
            if (held) busy = true;
            else {
                float d = want - scroll;
                if (Math.abs(d) > .4f) { scroll += d * (1f - (float) Math.exp(-dt * 6f * kk)); busy = true; } else scroll = want;
            }
            for (int i = 0; i < ents.length; i++) {
                float tgt = sync && i == idx ? 1f : 0f, d = tgt - emph[i];
                if (Math.abs(d) > .01f) { emph[i] += d * (1f - (float) Math.exp(-dt * 8f * kk)); busy = true; } else emph[i] = tgt;
            }
            float base = sync ? .36f : .86f;
            int sc = c.saveLayer(0, 0, w, hg, null);
            for (int i = 0; i < ents.length; i++) {
                Ent e = ents[i];
                float y = e.top - scroll;
                if (y > hg || y + e.ht < 0) continue;
                float fill = !sync ? 0f : i == idx ? prog : i < idx ? 1f : 0f;
                c.save(); c.translate(padL, y);
                drawEnt(c, e, emph[i], fill, base);
                c.restore();
            }
            if (maskH != hg) {
                maskH = hg;
                mask.setShader(new LinearGradient(0, 0, 0, hg, new int[] { 0x00000000, 0xFF000000, 0xFF000000, 0x00000000 }, new float[] { 0f, .10f, .84f, 1f }, Shader.TileMode.CLAMP));
            }
            c.drawRect(0, 0, w, hg, mask);
            c.restoreToCount(sc);
            if (busy || (sync && playingNow())) postInvalidateOnAnimation(); else last = 0;
        }

        private void tapAt(float y) {
            if (!(snap.synced && snap.t != null && snap.t.length == ents.length)) return;
            float yy = y + scroll;
            for (int i = 0; i < ents.length; i++) {
                if (yy >= ents[i].top - u(14) && yy <= ents[i].top + ents[i].ht + u(14)) {
                    long t = snap.t[i];
                    seekTo(t);
                    if (!playingNow()) { override(t, true); MusicNotifPlugin.emit("play", 0); }
                    hold = 0; invalidate();
                    return;
                }
            }
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    down = true; drag = false; x0 = e.getX(); y0 = e.getY(); grab = scroll;
                    return true;
                case MotionEvent.ACTION_MOVE: {
                    float dy = e.getY() - y0;
                    if (!drag && Math.abs(dy) > ViewConfiguration.get(LockLyricsActivity.this).getScaledTouchSlop()) drag = true;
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
                    down = false; drag = false; invalidate();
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
