package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;

/**
 * Jembatan web -> native untuk menambahkan pack stiker ke WhatsApp tanpa aplikasi lain.
 * Alur dari JavaScript: writeFile (tiap stiker + tray) -> commitPack -> addToWhatsApp.
 * File disimpan di filesDir/wastickers/<identifier>/ dan dibaca WhatsApp lewat StickerContentProvider.
 */
@CapacitorPlugin(name = "WaSticker")
public class WaStickerPlugin extends Plugin {

    private static final String WA = "com.whatsapp";
    private static final String WA_BIZ = "com.whatsapp.w4b";

    private boolean installed(String pkg) {
        try {
            getContext().getPackageManager().getPackageInfo(pkg, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("whatsapp", installed(WA));
        r.put("business", installed(WA_BIZ));
        call.resolve(r);
    }

    @PluginMethod
    public void writeFile(PluginCall call) {
        String id = call.getString("identifier"), name = call.getString("name"), data = call.getString("data");
        if (!StickerStore.validId(id) || !StickerStore.validFile(name) || data == null) {
            call.reject("Data stiker tidak valid");
            return;
        }
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            File dir = StickerStore.packDir(getContext(), id);
            if (!dir.exists() && !dir.mkdirs()) throw new Exception("Folder pack tidak bisa dibuat");
            try (FileOutputStream out = new FileOutputStream(new File(dir, name))) {
                out.write(bytes);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Gagal menyimpan stiker: " + e.getMessage());
        }
    }

    @PluginMethod
    public void commitPack(PluginCall call) {
        String id = call.getString("identifier");
        JSArray stickers = call.getArray("stickers");
        String tray = call.getString("tray", "tray.png");
        if (!StickerStore.validId(id) || stickers == null || stickers.length() < 3 || stickers.length() > 30 || !StickerStore.validFile(tray)) {
            call.reject("Pack harus berisi 3 sampai 30 stiker");
            return;
        }
        try {
            File dir = StickerStore.packDir(getContext(), id);
            JSONObject old = StickerStore.readPack(getContext(), id);
            int version = old == null ? 1 : old.optInt("version", 0) + 1;
            JSONArray list = new JSONArray();
            java.util.HashSet<String> keep = new java.util.HashSet<>();
            keep.add(tray);
            keep.add(StickerStore.META);
            for (int i = 0; i < stickers.length(); i++) {
                JSONObject s = stickers.getJSONObject(i);
                String file = s.getString("file");
                if (!StickerStore.validFile(file) || !new File(dir, file).isFile()) throw new Exception("File " + file + " belum dikirim");
                keep.add(file);
                JSONObject o = new JSONObject();
                o.put("file", file);
                o.put("emojis", s.optJSONArray("emojis") == null ? new JSONArray().put("😀") : s.getJSONArray("emojis"));
                list.put(o);
            }
            if (!new File(dir, tray).isFile()) throw new Exception("Ikon tray belum dikirim");
            File[] all = dir.listFiles();
            if (all != null) for (File f : all) if (!keep.contains(f.getName())) f.delete();
            JSONObject meta = new JSONObject();
            meta.put("identifier", id);
            meta.put("name", StickerStore.cut(call.getString("name", "RyntaxTools"), 128));
            meta.put("publisher", StickerStore.cut(call.getString("publisher", "RyntaxTools"), 128));
            meta.put("animated", Boolean.TRUE.equals(call.getBoolean("animated", false)));
            meta.put("tray", tray);
            meta.put("version", version);
            meta.put("stickers", list);
            StickerStore.writePack(getContext(), id, meta);
            JSObject r = new JSObject();
            r.put("version", version);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Gagal menyimpan pack: " + e.getMessage());
        }
    }

    @PluginMethod
    public void addToWhatsApp(PluginCall call) {
        String id = call.getString("identifier");
        if (!StickerStore.validId(id) || StickerStore.readPack(getContext(), id) == null) {
            call.reject("Pack belum disimpan");
            return;
        }
        boolean wa = installed(WA), biz = installed(WA_BIZ);
        if (!wa && !biz) {
            call.reject("WhatsApp belum terpasang");
            return;
        }
        Intent intent = new Intent("com.whatsapp.intent.action.ENABLE_STICKER_PACK");
        intent.putExtra("sticker_pack_id", id);
        intent.putExtra("sticker_pack_authority", StickerStore.authority(getContext()));
        intent.putExtra("sticker_pack_name", call.getString("name", "RyntaxTools"));
        if (wa && !biz) intent.setPackage(WA);
        else if (biz && !wa) intent.setPackage(WA_BIZ);
        try {
            startActivityForResult(call, intent, "waResult");
        } catch (Exception e) {
            call.reject("WhatsApp tidak bisa dibuka: " + e.getMessage());
        }
    }

    @ActivityCallback
    private void waResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        if (result.getResultCode() == Activity.RESULT_OK) {
            r.put("added", true);
        } else {
            r.put("added", false);
            Intent d = result.getData();
            String err = d == null ? null : d.getStringExtra("validation_error");
            if (err != null) r.put("error", err);
        }
        call.resolve(r);
    }
}
