package id.my.ryntaxtools.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.net.wifi.WifiManager;
import android.os.Looper;
import android.os.PowerManager;

import androidx.core.content.ContextCompat;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Notifikasi pemutar musik (gaya layar kunci / bilah notifikasi seperti Spotify):
 * sampul, judul, artis, bilah progres, tombol Sebelumnya / Putar-Jeda / Berikutnya.
 * Berjalan sebagai foreground service (mediaPlayback) supaya lagu tetap hidup saat aplikasi di latar belakang.
 */
public class MusicService extends Service {
    static final String ACT_UPDATE = "id.my.ryntaxtools.music.UPDATE";
    static final String ACT_PREV = "id.my.ryntaxtools.music.PREV";
    static final String ACT_TOGGLE = "id.my.ryntaxtools.music.TOGGLE";
    static final String ACT_NEXT = "id.my.ryntaxtools.music.NEXT";
    private static final String CH = "rx_music_native";
    private static final int NID = 770102;

    private MediaSession session;
    private final Handler main = new Handler(Looper.getMainLooper());
    private String title = "", artist = "", cover = "", artUrl = "";
    private long durMs = 0, posMs = 0, posAt = 0; /* posAt = jam saat posMs benar */
    private boolean playing = false, buffering = false;
    /** web masih MEMINTA lagu jalan (ganti lagu / memuat / buffering) walau belum ada suara: service jangan lepas foreground & wakelock. */
    private boolean want = false;
    /** masa tenggang sebelum service turun dari foreground setelah benar-benar berhenti (celah ganti lagu tidak boleh mematikan proses). */
    private static final long GRACE_MS = 8000;
    private boolean demotePending = false, demoted = false;
    private final Runnable demote = new Runnable() {
        @Override public void run() {
            demotePending = false;
            if (playing || want) return;
            demoted = true; active = false; keepAwake(false);
            try { stopForeground(false); } catch (Exception e) { /* abaikan */ }
        }
    };
    private Bitmap art;
    private boolean started = false;
    private PowerManager.WakeLock wake;
    private WifiManager.WifiLock wifi;
    private BroadcastReceiver lockRx;
    /** true selama lagu sedang diputar lewat service ini (dipakai MainActivity agar WebView tidak ikut dijeda saat layar mati). */
    static volatile boolean active = false;
    /** true selama aplikasi sedang terbuka di layar; Dynamic Island luar-aplikasi hanya tampil saat false. */
    static volatile boolean appVisible = true;
    /** true bila service sudah menerima lagu (diputar maupun dijeda): Dynamic Island luar-aplikasi muncul saat pengguna keluar dari aplikasi. */
    static volatile boolean hasTrack = false;

    /** Jaga CPU & Wi-Fi tetap hidup selama lagu diputar agar tidak berhenti saat layar HP mati. */
    private void keepAwake(boolean on) {
        try {
            if (on) {
                if (wake == null) {
                    PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                    if (pm != null) { wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ryntax:music"); wake.setReferenceCounted(false); }
                }
                if (wake != null && !wake.isHeld()) wake.acquire(6 * 60 * 60 * 1000L);
                if (wifi == null) {
                    WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                    if (wm != null) { wifi = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "ryntax:music"); wifi.setReferenceCounted(false); }
                }
                if (wifi != null && !wifi.isHeld()) wifi.acquire();
            } else {
                if (wake != null && wake.isHeld()) wake.release();
                if (wifi != null && wifi.isHeld()) wifi.release();
            }
        } catch (Exception e) { /* abaikan */ }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel(CH, "Pemutar Rixalys Music", NotificationManager.IMPORTANCE_LOW);
            c.setDescription("Lagu yang sedang diputar");
            c.setShowBadge(false);
            c.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(c);
        }
        session = new MediaSession(this, "RyntaxMusic");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { MusicNotifPlugin.emit("play", 0); }
            @Override public void onPause() { MusicNotifPlugin.emit("pause", 0); }
            @Override public void onSkipToNext() { MusicNotifPlugin.emit("next", 0); }
            @Override public void onSkipToPrevious() { MusicNotifPlugin.emit("prev", 0); }
            @Override public void onSeekTo(long pos) { MusicNotifPlugin.emit("seek", pos / 1000.0); }
        });
        session.setActive(true);
        registerLockReceiver();
    }

    /**
     * Layar kunci lirik: layar menyala saat HP terkunci dan lagu diputar -> buka LockLyricsActivity (di atas layar kunci);
     * layar mati atau HP dibuka -> tutup. Penerima ini hidup selama service musik hidup.
     */
    private void registerLockReceiver() {
        try {
            lockRx = new BroadcastReceiver() {
                @Override public void onReceive(Context c, Intent i) {
                    String a = i == null ? null : i.getAction();
                    if (Intent.ACTION_SCREEN_ON.equals(a)) LockLyricsActivity.maybeShow(MusicService.this, main);
                    else if (Intent.ACTION_SCREEN_OFF.equals(a) || Intent.ACTION_USER_PRESENT.equals(a)) { LockLyricsActivity.close(); LockLyricsActivity.clearNotif(MusicService.this); }
                }
            };
            IntentFilter f = new IntentFilter();
            f.addAction(Intent.ACTION_SCREEN_ON); f.addAction(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_USER_PRESENT);
            ContextCompat.registerReceiver(this, lockRx, f, ContextCompat.RECEIVER_NOT_EXPORTED);
        } catch (Exception e) { lockRx = null; /* tanpa layar kunci lirik */ }
    }

    @Override
    public int onStartCommand(Intent i, int flags, int startId) {
        String a = i == null ? null : i.getAction();
        if (ACT_PREV.equals(a)) { MusicNotifPlugin.emit("prev", 0); ensureForeground(); }
        else if (ACT_NEXT.equals(a)) { MusicNotifPlugin.emit("next", 0); ensureForeground(); }
        else if (ACT_TOGGLE.equals(a)) { MusicNotifPlugin.emit(playing ? "pause" : "play", 0); ensureForeground(); }
        else if (ACT_UPDATE.equals(a)) {
            String oldKey = title + "|" + artist; /* diambil sebelum diperbarui agar pergantian lagu terdeteksi */
            title = nz(i.getStringExtra("title"));
            artist = nz(i.getStringExtra("artist"));
            hasTrack = !title.isEmpty() || !artist.isEmpty();
            cover = nz(i.getStringExtra("cover"));
            durMs = i.getLongExtra("durMs", 0);
            posMs = i.getLongExtra("posMs", 0);
            long now = System.currentTimeMillis(), at = i.getLongExtra("at", 0);
            posAt = at > 0 && at <= now && now - at < 5000 ? at : now;
            boolean wasPlaying = playing;
            playing = i.getBooleanExtra("playing", false);
            buffering = playing && i.getBooleanExtra("buffering", false);
            want = i.getBooleanExtra("want", false);
            if (!cover.equals(artUrl)) { art = null; artUrl = cover; loadArt(cover); }
            render();
            /* Dynamic Island luar aplikasi: muncul saat lagu berganti atau mulai diputar */
            if (!(title + "|" + artist).equals(oldKey) || (playing && !wasPlaying)) IslandOverlay.get(this).show(false);
            IslandOverlay.get(this).setLiked(i.getBooleanExtra("liked", false));
        } else if (!started) {
            /* dihidupkan ulang sistem tanpa data: tidak ada yang ditampilkan (startForeground tetap wajib dipanggil, kalau tidak aplikasi crash) */
            bareForeground();
        }
        return START_NOT_STICKY;
    }

    private static String nz(String s) { return s == null ? "" : s; }

    /**
     * Tombol notifikasi memakai PendingIntent.getForegroundService: Android WAJIB melihat startForeground() dalam 5 detik,
     * kalau tidak service di-crash ("did not then call Service.startForeground()"). Karena halaman web mungkin sedang
     * tertidur, panggilan itu dilakukan langsung di sini dari data terakhir.
     */
    private void ensureForeground() {
        if (hasTrack && session != null) render(); else bareForeground();
    }

    private int smallIcon() {
        int small = getResources().getIdentifier("ic_stat_rx", "drawable", getPackageName());
        return small == 0 ? android.R.drawable.ic_media_play : small;
    }

    /** Notifikasi seperlunya supaya syarat startForeground terpenuhi, lalu service berhenti sendiri. */
    private void bareForeground() {
        try {
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
            b.setSmallIcon(smallIcon()).setContentTitle("Rixalys Music").setShowWhen(false);
            if (Build.VERSION.SDK_INT >= 29) startForeground(NID, b.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(NID, b.build());
        } catch (Exception e) { /* abaikan */ }
        try { stopForeground(true); } catch (Exception e) { /* abaikan */ }
        stopSelf();
    }

    private void loadArt(final String url) {
        if (!url.startsWith("https://")) return;
        new Thread(() -> {
            /* sampul sering gagal sekali (jaringan HP, server sibuk): coba sampai 3x sebelum memakai ikon cadangan */
            for (int k = 0; k < 3; k++) {
                if (!url.equals(artUrl)) return; /* lagu sudah berganti */
                try {
                    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                    c.setConnectTimeout(8000); c.setReadTimeout(10000); c.setInstanceFollowRedirects(true);
                    c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) RyntaxMusic");
                    if (c.getResponseCode() / 100 != 2) { c.disconnect(); throw new java.io.IOException("HTTP " + c.getResponseCode()); }
                    InputStream in = c.getInputStream();
                    Bitmap b = BitmapFactory.decodeStream(in);
                    in.close();
                    if (b == null) return; /* bukan gambar yang bisa dibaca (mis. SVG otomatis): pakai ikon cadangan */
                    int max = 512;
                    if (b.getWidth() > max || b.getHeight() > max) {
                        float f = Math.min((float) max / b.getWidth(), (float) max / b.getHeight());
                        b = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * f)), Math.max(1, Math.round(b.getHeight() * f)), true);
                    }
                    final Bitmap fb = b;
                    main.post(() -> { if (url.equals(artUrl)) { art = fb; render(); } });
                    return;
                } catch (Exception e) {
                    try { Thread.sleep(700L * (k + 1)); } catch (InterruptedException ie) { return; }
                }
            }
        }).start();
    }

    private PendingIntent svc(String action, int code) {
        Intent it = new Intent(this, MusicService.class).setAction(action);
        int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        return Build.VERSION.SDK_INT >= 26 ? PendingIntent.getForegroundService(this, code, it, fl) : PendingIntent.getService(this, code, it, fl);
    }

    private Bitmap fallback;
    /** Sampul cadangan (ikon aplikasi) bila lagu tidak punya sampul atau gagal diunduh, supaya tidak tampil ikon nada polos. */
    private Bitmap fallbackArt() {
        if (fallback != null) return fallback;
        try {
            Drawable d = getPackageManager().getApplicationIcon(getPackageName());
            Bitmap b = Bitmap.createBitmap(256, 256, Bitmap.Config.ARGB_8888);
            Canvas cv = new Canvas(b); d.setBounds(0, 0, 256, 256); d.draw(cv);
            fallback = b;
        } catch (Exception e) { /* tanpa sampul */ }
        return fallback;
    }

    /** Posisi lagu SEKARANG. render() juga dipanggil belakangan (mis. sampul selesai diunduh), jadi posMs lama tidak boleh dipakai mentah. */
    private long currentPos() {
        long p = posMs + (playing && !buffering ? Math.max(0, System.currentTimeMillis() - posAt) : 0);
        return durMs > 0 ? Math.min(p, durMs) : p;
    }

    private void render() {
        long pos = currentPos();
        Bitmap shown = art != null ? art : fallbackArt();
        MediaMetadata.Builder md = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, "Rixalys Music")
                .putLong(MediaMetadata.METADATA_KEY_DURATION, durMs > 0 ? durMs : -1);
        if (shown != null) md.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, shown);
        session.setMetadata(md.build());
        IslandOverlay.get(this).set(title, artist, shown, durMs, pos, playing);
        IslandOverlay.get(this).setBuffering(buffering); /* posisi island berhenti selama buffering */
        long acts = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
                | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO;
        session.setPlaybackState(new PlaybackState.Builder().setActions(acts)
                .setState(buffering ? PlaybackState.STATE_BUFFERING : playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, pos, (playing && !buffering) ? 1f : 0f).build());

        int small = smallIcon();
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        b.setSmallIcon(small).setContentTitle(title).setContentText(artist).setShowWhen(false).setOnlyAlertOnce(true)
                .setVisibility(Notification.VISIBILITY_PUBLIC).setOngoing(playing).setCategory(Notification.CATEGORY_TRANSPORT);
        if (shown != null) b.setLargeIcon(shown);
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (open != null) {
            b.setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0)));
        }
        b.addAction(android.R.drawable.ic_media_previous, "Sebelumnya", svc(ACT_PREV, 1));
        b.addAction(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? "Jeda" : "Putar", svc(ACT_TOGGLE, 2));
        b.addAction(android.R.drawable.ic_media_next, "Berikutnya", svc(ACT_NEXT, 3));
        b.setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
        Notification n = b.build();

        if (Build.VERSION.SDK_INT >= 29) startForeground(NID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(NID, n);
        started = true;
        if (playing || want) {
            /* diputar ATAU web masih memintanya jalan (ganti lagu, memuat, buffering): tetap foreground + wakelock */
            main.removeCallbacks(demote); demotePending = false; demoted = false;
            active = true; keepAwake(true);
        } else if (demoted) {
            active = false; keepAwake(false);
            stopForeground(false); /* dijeda: notifikasi tetap tampil tapi bisa digeser hilang */
        } else if (!demotePending) {
            /* baru berhenti: beri masa tenggang, jangan langsung turun (celah antar-lagu pernah mematikan proses & suara) */
            demotePending = true; main.postDelayed(demote, GRACE_MS);
        }
    }

    @Override
    public void onDestroy() {
        main.removeCallbacks(demote);
        active = false;
        hasTrack = false;
        try { if (lockRx != null) unregisterReceiver(lockRx); } catch (Exception e) { /* abaikan */ }
        lockRx = null;
        LockLyricsActivity.close();
        IslandOverlay.get(this).hide();
        keepAwake(false);
        try { session.setActive(false); session.release(); } catch (Exception e) { /* abaikan */ }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
