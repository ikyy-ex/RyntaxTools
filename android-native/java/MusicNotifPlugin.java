package id.my.ryntaxtools.app;

import android.content.Intent;

import androidx.core.content.ContextCompat;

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
    static void emit(String action, double position) {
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
        Boolean pl = call.getBoolean("playing", false);
        i.putExtra("playing", pl != null && pl);
        Boolean lk = call.getBoolean("liked", false);
        i.putExtra("liked", lk != null && lk);
        try {
            ContextCompat.startForegroundService(getContext(), i);
            /* lagu diputar tetapi Aksesibilitas belum aktif: tawarkan sekali; bila ditolak permanen, pakai izin overlay biasa */
            if (pl != null && pl && !overlayAsked && MusicService.appVisible && getActivity() != null
                    && IslandOverlay.enabled(getContext()) && RxIslandService.inst == null) {
                overlayAsked = true;
                getActivity().runOnUiThread(new Runnable() { @Override public void run() {
                    PermissionAsk.accessibility(getActivity(), false);
                    PermissionAsk.overlay(getActivity(), false); /* diabaikan bila dialog di atas tampil atau izin sudah ada */
                } });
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
        o.put("enabled", IslandOverlay.enabled(getContext()));
        o.put("seconds", IslandOverlay.seconds(getContext()));
        call.resolve(o);
    }

    @PluginMethod
    public void islandConfig(PluginCall call) {
        Boolean en = call.getBoolean("enabled", true);
        Integer sec = call.getInt("seconds", 6);
        IslandOverlay.save(getContext(), en == null || en, sec == null ? 6 : sec);
        call.resolve();
    }

    @PluginMethod
    public void islandPermission(PluginCall call) {
        if (getActivity() != null) getActivity().runOnUiThread(new Runnable() { @Override public void run() { if (IslandOverlay.canDraw(getContext())) PermissionAsk.accessibility(getActivity(), true); else PermissionAsk.overlay(getActivity(), true); } });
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
        io.set(call.getString("title", "Tes Dynamic Island"), call.getString("artist", "Ryntax Music"), null, 200000L, 12000L, true);
        io.show(true);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try { getContext().stopService(new Intent(getContext(), MusicService.class)); } catch (Exception e) { /* abaikan */ }
        call.resolve();
    }
}
