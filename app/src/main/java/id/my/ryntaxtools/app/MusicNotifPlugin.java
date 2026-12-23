package id.my.ryntaxtools.app;

import android.content.Intent;

import androidx.core.content.ContextCompat;

import org.json.JSONObject;

import java.util.Arrays;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Jembatan web -> native untuk notifikasi pemutar musik (MediaSession + foreground service). */
@CapacitorPlugin(name = "MusicNotif")
public class MusicNotifPlugin extends Plugin {
    private static MusicNotifPlugin inst;
    private static boolean overlayAsked = false;

    @Override
    public void load() { inst = this; }

    /** Dipanggil MusicService saat tombol notifikasi / layar kunci ditekan. */
    interface Pendengar { void aksi(String aksi, double posisi); }
    static Pendengar pendengar; /* diisi pemutar native; null = teruskan ke web */

    static void emit(String action, double position) {
        if (pendengar != null) { pendengar.aksi(action, position); return; }
        MusicNotifPlugin p = inst;
        if (p == null) return;
        JSObject o = new JSObject();
        o.put("action", action);
        o.put("position", position);
        p.notifyListeners("action", o);
    }

    @PluginMethod
    public void update(PluginCall call) {
        Intent i = new Intent(getContext(), MusicService.class).setAction(MusicService.ACT_UPDATE);
        i.putExtra("title", call.getString("title", ""));
        i.putExtra("artist", call.getString("artist", ""));
        i.putExtra("cover", call.getString("cover", ""));
        Double d = call.getDouble("duration", 0.0), p = call.getDouble("position", 0.0);
        i.putExtra("durMs", Math.round((d == null ? 0 : d) * 1000));
        i.putExtra("posMs", Math.round((p == null ? 0 : p) * 1000));
        i.putExtra("at", call.getData().optLong("at", 0)); /* jam (ms) saat posisi itu dibaca di web */
        Boolean pl = call.getBoolean("playing", false);
        i.putExtra("playing", pl != null && pl);
        Boolean lk = call.getBoolean("liked", false);
        i.putExtra("liked", lk != null && lk);
        /* buffering: lagu diminta jalan tetapi belum ada suara -> jam di notifikasi / island / layar kunci dibekukan */
        Boolean bf = call.getBoolean("buffering", false);
        i.putExtra("buffering", bf != null && bf);
        /* want: web masih meminta lagu jalan (ganti lagu / memuat) -> service tetap foreground */
        Boolean wt = call.getBoolean("want", false);
        i.putExtra("want", wt != null && wt);
        try {
            ContextCompat.startForegroundService(getContext(), i);
            /* lagu diputar tetapi izin overlay belum ada: ingatkan sekali, kalau tidak pil tak akan muncul di luar aplikasi */
            if (pl != null && pl && !overlayAsked && MusicService.appVisible && getActivity() != null
                    && IslandOverlay.enabled(getContext()) && !IslandOverlay.canDraw(getContext())) {
                overlayAsked = true;
                getActivity().runOnUiThread(new Runnable() { @Override public void run() { PermissionAsk.overlay(getActivity(), false); } });
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Gagal memulai notifikasi: " + e.getMessage());
        }
    }

    /** Status Dynamic Island luar aplikasi: izin overlay + pengaturan tersimpan. */
    @PluginMethod
    public void islandStatus(PluginCall call) {
        JSObject o = new JSObject();
        o.put("granted", IslandOverlay.canDraw(getContext()));
        o.put("overlay", IslandOverlay.overlayGranted(getContext()));
        o.put("accessibility", IslandOverlay.accessibilityOn());
        o.put("enabled", IslandOverlay.enabled(getContext()));
        o.put("seconds", IslandOverlay.seconds(getContext()));
        call.resolve(o);
    }

    @PluginMethod
    public void islandConfig(PluginCall call) {
        Boolean en = call.getBoolean("enabled", true);
        Integer sec = call.getInt("seconds", 6);
        IslandOverlay.save(getContext(), en == null || en, sec == null ? 6 : sec);
        IslandOverlay.look(getContext(), call.getString("style", "hitam"), Boolean.TRUE.equals(call.getBoolean("round", false)),
                call.getInt("offset", 0), call.getString("tap", "card"), call.getString("bar", "sampul"));
        call.resolve();
    }

    /**
     * Lirik lagu yang sedang diputar untuk Dynamic Island luar aplikasi.
     * lines = [{t: detik, x: teks}] (tersinkron) atau plain = teks biasa; status: ok | loading | none | off | err | disabled.
     * Baris aktif dihitung native dari posisi lagu, jadi tidak perlu dikirim ulang tiap baris.
     */
    @PluginMethod
    public void islandLyrics(PluginCall call) {
        try {
            String status = call.getString("status", "none");
            Boolean sy = call.getBoolean("synced", false);
            JSArray arr = call.getArray("lines");
            int n = arr == null ? 0 : arr.length(), k = 0;
            long[] ts = new long[n];
            String[] xs = new String[n];
            for (int i = 0; i < n; i++) {
                try {
                    JSONObject o = arr.getJSONObject(i);
                    ts[k] = Math.round(o.optDouble("t", 0) * 1000);
                    xs[k] = o.optString("x", "");
                    k++;
                } catch (Exception skip) { /* baris rusak dilewati */ }
            }
            if (k != n) { ts = Arrays.copyOf(ts, k); xs = Arrays.copyOf(xs, k); }
            IslandOverlay.get(getContext()).setLyrics(call.getString("title", ""), call.getString("artist", ""), status,
                    sy != null && sy, ts, xs, call.getString("plain", ""));
            call.resolve();
        } catch (Exception e) {
            call.reject("Gagal mengirim lirik: " + e.getMessage());
        }
    }

    /** Layar kunci lirik: pengaturan tersimpan + status izin (izin "Tampil di atas aplikasi lain" membantu layar ini muncul). */
    @PluginMethod
    public void lockLyricsStatus(PluginCall call) {
        JSObject o = new JSObject();
        o.put("enabled", LockLyricsActivity.enabled(getContext()));
        o.put("awake", LockLyricsActivity.awake(getContext()));
        o.put("granted", IslandOverlay.canDraw(getContext()));
        call.resolve(o);
    }

    @PluginMethod
    public void lockLyricsConfig(PluginCall call) {
        Boolean en = call.getBoolean("enabled", true), aw = call.getBoolean("awake", false);
        LockLyricsActivity.save(getContext(), en == null || en, aw != null && aw);
        call.resolve();
    }

    /**
     * Tes: tampilkan layar kunci lirik sekarang (tanpa perlu mengunci HP). Bila ada lagu yang sedang diputar, yang dipakai
     * lagu itu; bila tidak, contoh lagu + lirik supaya tampilannya bisa dicoba.
     */
    @PluginMethod
    public void lockLyricsTest(PluginCall call) {
        try {
            if (!MusicService.hasTrack) {
                IslandOverlay io = IslandOverlay.get(getContext());
                String t = call.getString("title", "Tes Layar Kunci"), a = call.getString("artist", "Ryntax Music");
                io.set(t, a, null, 200000L, 0L, true);
                io.setLyrics(t, a, "ok", true,
                        new long[] { 0, 4500, 9000, 13500, 18000, 22500, 27000, 31500, 36000, 40500 },
                        new String[] { "Layar kunci kini menampilkan lirik", "Baris yang dinyanyikan menyala per kata", "Seperti karaoke, mengikuti irama lagu",
                                "Ketuk sebuah baris untuk meloncat ke sana", "Seret bilah progres untuk mencari posisi", "(Vokal latar tampil miring di bawahnya)",
                                "Geser ke atas untuk membuka kunci", "Tombol sebelumnya, putar dan berikutnya", "Aktif otomatis saat HP terkunci", "Selamat menikmati Ryntax Music" }, "");
            }
            LockLyricsActivity.launch(getContext(), true);
            call.resolve();
        } catch (Exception e) {
            call.reject("Gagal membuka layar kunci lirik: " + e.getMessage());
        }
    }

    @PluginMethod
    public void islandPermission(PluginCall call) {
        if (getActivity() != null) getActivity().runOnUiThread(new Runnable() { @Override public void run() { PermissionAsk.overlay(getActivity(), true); } });
        call.resolve();
    }

    /** Buka pengaturan Aksesibilitas supaya pengguna mengaktifkan "Dynamic Island RyntaxTools". */
    @PluginMethod
    public void islandAccessibility(PluginCall call) {
        IslandOverlay.openAccessibility(getContext());
        call.resolve();
    }

    /** Dipanggil web setelah pengguna masuk dan berada di Beranda: minta izin notifikasi lalu Dynamic Island. */
    @PluginMethod
    public void askPermissions(PluginCall call) {
        if (getActivity() != null) getActivity().runOnUiThread(new Runnable() { @Override public void run() { PermissionAsk.start(getActivity()); } });
        call.resolve();
    }

    /** Tes: tampilkan kartu sekarang (juga saat aplikasi terbuka), lalu hilang sesuai "Lama tampil". */
    @PluginMethod
    public void islandTest(PluginCall call) {
        if (!IslandOverlay.canDraw(getContext())) { call.reject("Izin 'Tampil di atas aplikasi lain' belum diberikan"); return; }
        IslandOverlay io = IslandOverlay.get(getContext());
        String t = call.getString("title", "Tes Dynamic Island"), a = call.getString("artist", "Ryntax Music");
        io.set(t, a, null, 200000L, 12000L, true);
        /* contoh lirik tersinkron supaya halaman Lirik bisa dicoba saat tes */
        io.setLyrics(t, a, "ok", true, new long[] { 0, 6000, 12000, 18000, 24000, 30000, 36000 },
                new String[] { "Ini contoh lirik langsung", "Baris aktif menyala dan membesar", "Geser kartu untuk pindah halaman",
                        "Ketuk sebuah baris untuk meloncat", "Seret bilah progres untuk mencari", "Gulir sendiri, lalu otomatis kembali", "Selamat menikmati Ryntax Music" }, "");
        io.show(true);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try { getContext().stopService(new Intent(getContext(), MusicService.class)); } catch (Exception e) { /* abaikan */ }
        call.resolve();
    }
}
