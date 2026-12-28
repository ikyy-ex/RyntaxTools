package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.*;
import android.util.LruCache;
import android.view.*;
import android.view.inputmethod.EditorInfo;
import android.widget.*;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLConnection;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.text.SimpleDateFormat;
import java.util.*;

/* Beranda Ryntax Music native: sapaan, daftar lagu, cari, mini player. Pemutar lengkap tetap di web. */
public class MusikActivity extends Activity {
    private static final String API = BuildConfig.SERVER + "/api/ryntax-music";
    /* pemutar statis: lagu tetap jalan saat pindah layar */
    private static final List<JSONObject> antre = new ArrayList<>();
    private static int urut = -1;
    private static MediaPlayer mp;
    private static boolean siap, mauPutar;
    private static Context app;
    private static Runnable segarkan;
    private static AudioFocusRequest fokus;
    private static final LruCache<String, Bitmap> SAMPUL = new LruCache<>(80);
    private static final ExecutorService SAMPUL_KERJA = Executors.newFixedThreadPool(3);

    private final List<JSONObject> daftar = new ArrayList<>();
    private BaseAdapter adapter;
    private TextView status, judul, artis, putar;
    private LinearLayout mini;
    private ProgressBar garis;
    private int permintaan;
    private final Handler jam = new Handler(Looper.getMainLooper());
    private final Runnable detak = new Runnable() {
        @Override public void run() {
            if (mp != null && siap) { garis.setMax(Math.max(1, mp.getDuration())); garis.setProgress(mp.getCurrentPosition()); }
            jam.postDelayed(this, 500);
        }
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        app = getApplicationContext();
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0)
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7);
        FrameLayout layar = new FrameLayout(this);
        layar.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0xFF152C55, 0xFF101113, 0xFF101113}));
        layar.setFitsSystemWindows(true);

        LinearLayout kepala = kolom();
        kepala.setPadding(dp(16), dp(14), dp(16), dp(8));
        kepala.addView(teks(new SimpleDateFormat("EEEE, d MMMM", new Locale("id", "ID")).format(new Date()), 13, 0xFFA8ACB1));
        kepala.addView(teks("Beranda", 30, -1));
        int j = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        kepala.addView(teks("Selamat " + (j < 11 ? "pagi" : j < 15 ? "siang" : j < 19 ? "sore" : "malam"), 15, 0xFFC9CCD4));
        EditText cari = new EditText(this);
        cari.setHint("Cari lagu atau artis");
        cari.setSingleLine();
        cari.setImeOptions(EditorInfo.IME_ACTION_SEARCH);
        cari.setTextColor(-1);
        cari.setHintTextColor(0xFF8A8E94);
        cari.setBackground(kaca(0x0EFFFFFF, 16));
        cari.setPadding(dp(16), dp(12), dp(16), dp(12));
        cari.setOnEditorActionListener((v, a, e) -> { muat(v.getText().toString().trim()); return true; });
        kepala.addView(cari);
        TextView lengkap = teks("Buka pemutar lengkap (Pustaka, Together, lirik)", 13, 0xFFC9CCD4);
        lengkap.setPadding(0, dp(12), 0, dp(4));
        lengkap.setOnClickListener(v -> startActivity(MainActivity.intent(this).putExtra("rx_page", "home")));
        kepala.addView(lengkap);
        status = teks("", 13, 0xFFA8ACB1);
        status.setOnClickListener(v -> muat(cari.getText().toString().trim()));
        kepala.addView(status);

        ListView list = new ListView(this);
        list.setDivider(null);
        list.setClipToPadding(false);
        list.setPadding(0, 0, 0, dp(150));
        list.addHeaderView(kepala, null, false);
        adapter = new BaseAdapter() {
            public int getCount() { return daftar.size(); }
            public Object getItem(int i) { return daftar.get(i); }
            public long getItemId(int i) { return i; }
            public View getView(int i, View lama, ViewGroup p) {
                LinearLayout r = lama == null ? new LinearLayout(MusikActivity.this) : (LinearLayout) lama;
                if (lama == null) {
                    r.setGravity(Gravity.CENTER_VERTICAL);
                    r.setPadding(dp(16), dp(7), dp(16), dp(7));
                    ImageView g = new ImageView(MusikActivity.this);
                    g.setScaleType(ImageView.ScaleType.CENTER_CROP);
                    r.addView(g, new LinearLayout.LayoutParams(dp(52), dp(52)));
                    LinearLayout k = kolom();
                    k.setPadding(dp(12), 0, 0, 0);
                    k.addView(satuBaris(teks("", 15, -1)));
                    k.addView(satuBaris(teks("", 13, 0xFFA8ACB1)));
                    r.addView(k, new LinearLayout.LayoutParams(0, -2, 1));
                }
                JSONObject t = daftar.get(i);
                ViewGroup k = (ViewGroup) r.getChildAt(1);
                ((TextView) k.getChildAt(0)).setText(t.optString("title"));
                ((TextView) k.getChildAt(1)).setText(t.optString("artist"));
                sampul((ImageView) r.getChildAt(0), t.optString("cover"));
                return r;
            }
        };
        list.setAdapter(adapter);
        list.setOnItemClickListener((p, v, pos, id) -> {
            int i = pos - list.getHeaderViewsCount();
            if (i < 0) return;
            antre.clear();
            antre.addAll(daftar);
            mainkan(i);
        });
        layar.addView(list);

        mini = new LinearLayout(this);
        mini.setOrientation(LinearLayout.VERTICAL);
        mini.setBackground(kaca(0xF01B1D23, 18));
        mini.setPadding(dp(14), dp(6), dp(8), dp(6));
        LinearLayout baris = new LinearLayout(this);
        baris.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout info = kolom();
        judul = satuBaris(teks("", 14, -1));
        artis = satuBaris(teks("", 12, 0xFFA8ACB1));
        info.addView(judul);
        info.addView(artis);
        baris.addView(info, new LinearLayout.LayoutParams(0, -2, 1));
        kontrol(baris, "⏮", () -> mainkan(urut - 1));
        putar = kontrol(baris, "▶", () -> atur(!mauPutar));
        kontrol(baris, "⏭", () -> mainkan(urut + 1));
        mini.addView(baris);
        garis = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        mini.addView(garis, new LinearLayout.LayoutParams(-1, dp(4)));
        FrameLayout.LayoutParams lpMini = new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM);
        lpMini.setMargins(dp(12), 0, dp(12), dp(76));
        layar.addView(mini, lpMini);
        mini.setVisibility(View.GONE);

        DockNav dock = new DockNav(this, h -> {
            if (h.equals("home")) { list.smoothScrollToPosition(0); return; }
            if (h.equals("tools")) { finish(); return; }
            Class<?> ke = h.equals("me") ? AkunActivity.class : h.equals("lead") ? PeringkatActivity.class
                    : h.equals("coll") ? CollectionActivity.class : AiActivity.class;
            startActivity(new Intent(this, ke));
        });
        dock.aktif = 0;
        FrameLayout.LayoutParams lpDock = new FrameLayout.LayoutParams(-1, dp(58), Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        lpDock.setMargins(dp(12), 0, dp(12), dp(10));
        layar.addView(dock, lpDock);
        setContentView(layar);
        muat("");
    }

    @Override protected void onResume() {
        super.onResume();
        segarkan = this::perbarui;
        perbarui();
        jam.post(detak);
    }

    @Override protected void onPause() {
        jam.removeCallbacks(detak);
        segarkan = null;
        super.onPause();
    }

    private void muat(String q) {
        final int nomor = ++permintaan;
        status.setText("Memuat lagu…");
        RxSupabase.jalankan(() -> {
            HttpURLConnection c = (HttpURLConnection) new URL(API + (q.isEmpty() ? "?random=1&limit=40" : "?type=all&q=" + Uri.encode(q))).openConnection();
            c.setConnectTimeout(12000);
            c.setReadTimeout(20000);
            try (Scanner s = new Scanner(c.getInputStream(), "UTF-8")) {
                return new JSONObject(s.useDelimiter("\\A").next()).getJSONArray("results");
            }
        }, (JSONArray a, String g) -> {
            if (nomor != permintaan || isDestroyed()) return;
            if (g != null || a == null) { status.setText("Gagal memuat lagu. Ketuk untuk mencoba lagi."); return; }
            daftar.clear();
            for (int i = 0; i < a.length(); i++) if (a.optJSONObject(i) != null) daftar.add(a.optJSONObject(i));
            status.setText(daftar.isEmpty() ? "Lagu tidak ditemukan." : "");
            adapter.notifyDataSetChanged();
        });
    }

    private void sampul(ImageView v, String url) {
        v.setTag(url);
        v.setBackground(kaca(0xFF1B1C22, 10));
        Bitmap ada = url.isEmpty() ? null : SAMPUL.get(url);
        v.setImageBitmap(ada);
        if (ada != null || url.isEmpty()) return;
        /* antrean sendiri: sampul yang lambat tidak boleh menahan login dan pemuatan data */
        SAMPUL_KERJA.execute(() -> {
            try {
                URLConnection c = new URL(url).openConnection();
                c.setConnectTimeout(8000);
                c.setReadTimeout(10000);
                try (InputStream in = c.getInputStream()) {
                    BitmapFactory.Options o = new BitmapFactory.Options();
                    o.inSampleSize = 4;
                    Bitmap bm = BitmapFactory.decodeStream(in, null, o);
                    if (bm == null) return;
                    SAMPUL.put(url, bm);
                    v.post(() -> { if (url.equals(v.getTag())) v.setImageBitmap(bm); });
                }
            } catch (Exception e) { /* tanpa sampul */ }
        });
    }

    private void perbarui() {
        if (urut < 0 || urut >= antre.size()) { mini.setVisibility(View.GONE); return; }
        if (mini.getVisibility() != View.VISIBLE) {
            mini.setVisibility(View.VISIBLE);
            mini.setTranslationY(dp(40));
            mini.setAlpha(0);
            mini.animate().translationY(0).alpha(1).setDuration(420).setInterpolator(RxUi.PEGAS);
        }
        judul.setText(antre.get(urut).optString("title"));
        artis.setText(mauPutar && !siap ? "Memuat…" : antre.get(urut).optString("artist"));
        putar.setText(mauPutar ? "⏸" : "▶");
    }

    /* ---------- pemutar ---------- */
    private static void mainkan(int i) {
        if (antre.isEmpty()) return;
        urut = (i + antre.size()) % antre.size();
        lepas();
        siap = false;
        mauPutar = true;
        mintaFokus();
        dengar();
        try {
            mp = new MediaPlayer();
            mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            mp.setWakeMode(app, PowerManager.PARTIAL_WAKE_LOCK);
            mp.setOnPreparedListener(m -> { siap = true; if (mauPutar) m.start(); kabari(); });
            mp.setOnCompletionListener(m -> mainkan(urut + 1)); /* antrean terus berputar */
            mp.setOnErrorListener((m, a, b) -> { mauPutar = false; siap = false; Toast.makeText(app, "Lagu tidak bisa diputar.", Toast.LENGTH_SHORT).show(); kabari(); return true; });
            mp.setDataSource(API + "?stream=" + Uri.encode(antre.get(urut).optString("id")));
            mp.prepareAsync();
        } catch (Exception e) { mauPutar = false; }
        kabari();
    }

    private static void dengar() {
        MusicNotifPlugin.pendengar = (aksi, posisi) -> {
            if (aksi.equals("play")) atur(true);
            else if (aksi.equals("pause") || aksi.equals("stop")) atur(false);
            else if (aksi.equals("next")) mainkan(urut + 1);
            else if (aksi.equals("prev")) mainkan(urut - 1);
            else if (aksi.startsWith("seek") && mp != null && siap) { mp.seekTo((int) (posisi * 1000)); kabari(); }
        };
    }

    private static void atur(boolean main) {
        if (mp == null || (main && !siap && !mauPutar)) { if (main) mainkan(urut); return; }
        mauPutar = main;
        if (main) { dengar(); mintaFokus(); }
        if (siap) { if (main) mp.start(); else mp.pause(); }
        kabari();
    }

    /* Dipanggil saat pemutar web dibuka agar suara tidak dobel. */
    static void jeda() {
        if (mp != null && mauPutar) atur(false);
        MusicNotifPlugin.pendengar = null;
    }

    private static void lepas() { if (mp != null) { mp.release(); mp = null; } }

    @SuppressWarnings("deprecation")
    private static void mintaFokus() {
        AudioManager am = (AudioManager) app.getSystemService(AUDIO_SERVICE);
        AudioManager.OnAudioFocusChangeListener l = f -> { if (f == AudioManager.AUDIOFOCUS_LOSS || f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) atur(false); };
        if (Build.VERSION.SDK_INT >= 26) {
            if (fokus == null) fokus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setOnAudioFocusChangeListener(l).build();
            am.requestAudioFocus(fokus);
        } else am.requestAudioFocus(l, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
    }

    /* Perbarui mini player, notifikasi, dan Dynamic Island. */
    private static void kabari() {
        if (segarkan != null) segarkan.run();
        if (urut < 0 || urut >= antre.size()) return;
        JSONObject t = antre.get(urut);
        Intent i = new Intent(app, MusicService.class).setAction(MusicService.ACT_UPDATE)
                .putExtra("title", t.optString("title")).putExtra("artist", t.optString("artist")).putExtra("cover", t.optString("cover"))
                .putExtra("durMs", (long) (siap ? mp.getDuration() : 0)).putExtra("posMs", (long) (siap ? mp.getCurrentPosition() : 0))
                .putExtra("playing", mauPutar).putExtra("buffering", mauPutar && !siap).putExtra("want", mauPutar);
        try {
            if (Build.VERSION.SDK_INT >= 26 && mauPutar) app.startForegroundService(i); else app.startService(i);
        } catch (Exception e) { android.util.Log.w("RyntaxTools", "notifikasi musik", e); }
    }

    /* ---------- alat bantu ---------- */
    private int dp(int n) { return Math.round(RxUi.dp(this, n)); }
    private LinearLayout kolom() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    private static TextView satuBaris(TextView t) { t.setSingleLine(); t.setEllipsize(android.text.TextUtils.TruncateAt.END); return t; }

    private TextView teks(String s, int sp, int warna) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(warna);
        return t;
    }

    private TextView kontrol(ViewGroup ke, String s, Runnable r) {
        TextView t = teks(s, 20, -1);
        t.setGravity(Gravity.CENTER);
        t.setOnClickListener(v -> r.run());
        RxUi.efekTekan(t, .85f);
        ke.addView(t, new LinearLayout.LayoutParams(dp(44), dp(44)));
        return t;
    }

    private GradientDrawable kaca(int isi, int radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(isi);
        d.setStroke(dp(1), 0x38FFFFFF);
        d.setCornerRadius(dp(radius));
        return d;
    }
}
