package id.my.ryntaxtools.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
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
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.view.WindowManager;
import android.view.animation.OvershootInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.Locale;

/**
 * "Dynamic Island" pemutar musik di LUAR aplikasi: kartu hitam melayang di atas layar (di atas aplikasi lain)
 * berisi sampul, judul, artis, progres, dan tombol Sebelumnya / Putar-Jeda / Berikutnya.
 * Digambar langsung oleh Android lewat WindowManager (TYPE_APPLICATION_OVERLAY), butuh izin
 * "Tampil di atas aplikasi lain". Tampil saat lagu berganti / mulai diputar dan aplikasi sedang tidak dibuka.
 * Ketuk kartu = buka aplikasi, geser ke atas = tutup.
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

    private final Context ctx;
    private final WindowManager wm;
    private final Handler h = new Handler(Looper.getMainLooper());
    private LinearLayout root;
    private ImageView cover;
    private TextView tTitle, tArtist, tCur, tDur;
    private FrameLayout bar;
    private View fill;
    private ImageButton bPlay;
    private boolean shown = false, playing = false;
    private long durMs = 0, baseMs = 0, baseAt = 0;
    private String title = "", artist = "";
    private Bitmap art;

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (!shown) return;
            paintProgress();
            h.postDelayed(this, 500);
        }
    };
    private final Runnable autoHide = new Runnable() { @Override public void run() { hide(); } };

    private IslandOverlay(Context c) {
        ctx = c;
        wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
    }

    private int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, ctx.getResources().getDisplayMetrics())); }

    /** Perbarui isi kartu (dipanggil dari MusicService setiap ada data baru). */
    void set(final String t, final String a, final Bitmap b, final long dur, final long pos, final boolean pl) {
        h.post(new Runnable() { @Override public void run() {
            title = t == null ? "" : t; artist = a == null ? "" : a; art = b; durMs = dur; baseMs = pos; baseAt = System.currentTimeMillis(); playing = pl;
            if (shown) paint();
        } });
    }

    /** Tampilkan kartu. force=true mengabaikan pengaturan/aplikasi terbuka (dipakai tombol Tes). */
    void show(final boolean force) {
        h.post(new Runnable() { @Override public void run() {
            if (!force && (!enabled(ctx) || MusicService.appVisible)) return;
            if (!canDraw(ctx)) return;
            try {
                if (root == null) build();
                if (!shown) {
                    if (root.getParent() != null) { root.animate().cancel(); try { wm.removeViewImmediate(root); } catch (Exception e) { /* abaikan */ } }
                    WindowManager.LayoutParams lp = params();
                    wm.addView(root, lp);
                    shown = true;
                    root.setAlpha(0f); root.setScaleX(.6f); root.setScaleY(.6f); root.setTranslationY(-dp(120));
                    root.post(new Runnable() { @Override public void run() {
                        root.setPivotX(root.getWidth() / 2f); root.setPivotY(0f);
                        root.animate().alpha(1f).scaleX(1f).scaleY(1f).translationY(0f).setDuration(420).setInterpolator(new OvershootInterpolator(1.1f)).start();
                    } });
                }
                paint();
                h.removeCallbacks(tick); h.post(tick);
                armHide();
            } catch (Exception e) { shown = false; }
        } });
    }

    private void armHide() {
        h.removeCallbacks(autoHide);
        int s = seconds(ctx);
        if (s > 0) h.postDelayed(autoHide, s * 1000L);
        else if (!playing) h.postDelayed(autoHide, 5000);
    }

    void hide() {
        h.post(new Runnable() { @Override public void run() {
            h.removeCallbacks(autoHide); h.removeCallbacks(tick);
            if (!shown || root == null) return;
            shown = false;
            final View v = root;
            v.animate().alpha(0f).translationY(-dp(90)).scaleX(.7f).scaleY(.7f).setDuration(220).withEndAction(new Runnable() { @Override public void run() {
                if (shown) return; /* sudah ditampilkan lagi */
                try { wm.removeView(v); } catch (Exception e) { /* sudah dilepas */ }
            } }).start();
        } });
    }

    private WindowManager.LayoutParams params() {
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        int w = Math.min(ctx.getResources().getDisplayMetrics().widthPixels - dp(20), dp(430));
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(w, WindowManager.LayoutParams.WRAP_CONTENT, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        int sb = 0, id = ctx.getResources().getIdentifier("status_bar_height", "dimen", "android");
        if (id > 0) sb = ctx.getResources().getDimensionPixelSize(id);
        lp.y = Math.max(sb, dp(24)) - dp(14);
        return lp;
    }

    private ImageButton btn(int icon, int size, final Runnable r) {
        ImageButton b = new ImageButton(ctx);
        b.setImageResource(icon); b.setColorFilter(Color.WHITE); b.setBackgroundColor(Color.TRANSPARENT);
        b.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        int p = dp(size == 56 ? 10 : 12); b.setPadding(p, p, p, p);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(size), dp(size));
        lp.leftMargin = dp(14); lp.rightMargin = dp(14); b.setLayoutParams(lp);
        b.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { r.run(); armHide(); } });
        return b;
    }

    private void build() {
        root = new LinearLayout(ctx) {
            float y0;
            @Override public boolean onInterceptTouchEvent(MotionEvent e) {
                int a = e.getActionMasked();
                if (a == MotionEvent.ACTION_DOWN) { y0 = e.getRawY(); h.removeCallbacks(autoHide); }
                else if (a == MotionEvent.ACTION_MOVE && e.getRawY() - y0 < -dp(24)) { hide(); return true; }
                else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) armHide();
                return false;
            }
        };
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(16), dp(14), dp(16), dp(8));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.BLACK); bg.setCornerRadius(dp(32)); bg.setStroke(dp(1), Color.parseColor("#26FFFFFF"));
        root.setBackground(bg);
        root.setElevation(dp(12));

        LinearLayout top = new LinearLayout(ctx);
        top.setOrientation(LinearLayout.HORIZONTAL); top.setGravity(Gravity.CENTER_VERTICAL);
        cover = new ImageView(ctx);
        cover.setScaleType(ImageView.ScaleType.CENTER_CROP);
        cover.setBackgroundColor(Color.parseColor("#6366F1"));
        cover.setClipToOutline(true);
        cover.setOutlineProvider(new ViewOutlineProvider() {
            @Override public void getOutline(View v, Outline o) { o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), dp(12)); }
        });
        top.addView(cover, new LinearLayout.LayoutParams(dp(54), dp(54)));
        LinearLayout col = new LinearLayout(ctx); col.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams cl = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f); cl.leftMargin = dp(14);
        tTitle = new TextView(ctx); tTitle.setTextColor(Color.WHITE); tTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17); tTitle.setSingleLine(true); tTitle.setEllipsize(android.text.TextUtils.TruncateAt.END); tTitle.setTypeface(null, android.graphics.Typeface.BOLD);
        tArtist = new TextView(ctx); tArtist.setTextColor(Color.parseColor("#99FFFFFF")); tArtist.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14); tArtist.setSingleLine(true); tArtist.setEllipsize(android.text.TextUtils.TruncateAt.END);
        col.addView(tTitle); col.addView(tArtist);
        top.addView(col, cl);
        top.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) {
            try {
                Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
                if (open != null) { open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT); ctx.startActivity(open); }
            } catch (Exception e) { /* abaikan */ }
            hide();
        } });
        root.addView(top);

        LinearLayout pr = new LinearLayout(ctx); pr.setOrientation(LinearLayout.HORIZONTAL); pr.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams pl = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT); pl.topMargin = dp(12);
        tCur = new TextView(ctx); tCur.setTextColor(Color.parseColor("#99FFFFFF")); tCur.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12); tCur.setText("0:00");
        tDur = new TextView(ctx); tDur.setTextColor(Color.parseColor("#99FFFFFF")); tDur.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12); tDur.setText("0:00");
        bar = new FrameLayout(ctx);
        GradientDrawable tr = new GradientDrawable(); tr.setColor(Color.parseColor("#40FFFFFF")); tr.setCornerRadius(dp(4));
        bar.setBackground(tr);
        fill = new View(ctx);
        GradientDrawable fg = new GradientDrawable(); fg.setColor(Color.WHITE); fg.setCornerRadius(dp(4));
        fill.setBackground(fg);
        bar.addView(fill, new FrameLayout.LayoutParams(0, FrameLayout.LayoutParams.MATCH_PARENT));
        LinearLayout.LayoutParams bl = new LinearLayout.LayoutParams(0, dp(4), 1f); bl.leftMargin = dp(10); bl.rightMargin = dp(10);
        pr.addView(tCur); pr.addView(bar, bl); pr.addView(tDur);
        root.addView(pr, pl);

        LinearLayout ct = new LinearLayout(ctx); ct.setOrientation(LinearLayout.HORIZONTAL); ct.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT); cp.topMargin = dp(6);
        ct.addView(btn(android.R.drawable.ic_media_previous, 52, new Runnable() { @Override public void run() { MusicNotifPlugin.emit("prev", 0); } }));
        bPlay = btn(android.R.drawable.ic_media_pause, 56, new Runnable() { @Override public void run() {
            MusicNotifPlugin.emit(playing ? "pause" : "play", 0);
            playing = !playing; baseMs = curPos(); baseAt = System.currentTimeMillis(); paint();
        } });
        ct.addView(bPlay);
        ct.addView(btn(android.R.drawable.ic_media_next, 52, new Runnable() { @Override public void run() { MusicNotifPlugin.emit("next", 0); } }));
        root.addView(ct, cp);
    }

    private long curPos() {
        long p = baseMs + (playing ? System.currentTimeMillis() - baseAt : 0);
        if (durMs > 0) p = Math.min(p, durMs);
        return Math.max(0, p);
    }

    private static String fmt(long ms) {
        long s = Math.max(0, ms / 1000), m = s / 60, r = s % 60;
        return String.format(Locale.US, "%d:%02d", m, r);
    }

    private void paint() {
        if (root == null) return;
        tTitle.setText(title.isEmpty() ? "Ryntax Music" : title);
        tArtist.setText(artist.isEmpty() ? "Ryntax Music" : artist);
        if (art != null) cover.setImageBitmap(art);
        bPlay.setImageResource(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play);
        paintProgress();
    }

    private void paintProgress() {
        if (root == null) return;
        long p = curPos();
        tCur.setText(fmt(p)); tDur.setText(fmt(durMs));
        int w = bar.getWidth();
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) fill.getLayoutParams();
        int nw = durMs > 0 && w > 0 ? (int) Math.min(w, w * p / durMs) : 0;
        if (lp.width != nw) { lp.width = nw; fill.setLayoutParams(lp); }
    }
}
