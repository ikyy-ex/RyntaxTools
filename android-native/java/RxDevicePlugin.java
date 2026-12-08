package id.my.ryntaxtools.app;

import android.Manifest;
import android.content.pm.ActivityInfo;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Jembatan web -> native untuk:
 *  1) Rotasi layar: setLandscape({on}) -> landscape otomatis saat game, kembali normal setelah keluar.
 *  2) Izin perangkat lewat dialog sistem Android ("Izinkan RyntaxTools mengambil gambar dan merekam video?"):
 *     ensure({type: camera|microphone|location|notifications}) -> {granted: bool}
 */
@CapacitorPlugin(
    name = "RxDevice",
    permissions = {
        @Permission(alias = "camera", strings = { Manifest.permission.CAMERA }),
        @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }),
        @Permission(alias = "location", strings = { Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION }),
        @Permission(alias = "notifications", strings = { "android.permission.POST_NOTIFICATIONS" })
    }
)
public class RxDevicePlugin extends Plugin {

    @PluginMethod
    public void setLandscape(final PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", true));
        getActivity().runOnUiThread(() -> {
            try {
                getActivity().setRequestedOrientation(on
                        ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE   /* landscape otomatis, tanpa perlu rotasi otomatis HP menyala */
                        : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
                call.resolve();
            } catch (Exception e) {
                call.reject("Gagal mengatur rotasi: " + e.getMessage());
            }
        });
    }

    private String alias(PluginCall call) {
        String t = call.getString("type", "");
        if ("camera".equals(t) || "microphone".equals(t) || "location".equals(t) || "notifications".equals(t)) return t;
        return null;
    }

    private boolean needed(String a) {
        /* notifikasi hanya perlu izin runtime di Android 13+ */
        return !"notifications".equals(a) || Build.VERSION.SDK_INT >= 33;
    }

    @PluginMethod
    public void ensure(PluginCall call) {
        String a = alias(call);
        if (a == null) { call.reject("Jenis izin tidak dikenal"); return; }
        if (!needed(a) || getPermissionState(a) == PermissionState.GRANTED) { reply(call, true); return; }
        requestPermissionForAlias(a, call, "onPerm"); /* memunculkan dialog izin sistem Android */
    }

    @PluginMethod
    public void check(PluginCall call) {
        String a = alias(call);
        if (a == null) { call.reject("Jenis izin tidak dikenal"); return; }
        reply(call, !needed(a) || getPermissionState(a) == PermissionState.GRANTED);
    }

    @PermissionCallback
    private void onPerm(PluginCall call) {
        String a = alias(call);
        reply(call, a != null && getPermissionState(a) == PermissionState.GRANTED);
    }

    private void reply(PluginCall call, boolean ok) {
        JSObject o = new JSObject();
        o.put("granted", ok);
        call.resolve(o);
    }
}
