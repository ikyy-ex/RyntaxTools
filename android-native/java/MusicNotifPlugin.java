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
        try {
            ContextCompat.startForegroundService(getContext(), i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Gagal memulai notifikasi: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try { getContext().stopService(new Intent(getContext(), MusicService.class)); } catch (Exception e) { /* abaikan */ }
        call.resolve();
    }
}
