package id.my.ryntaxtools.app;

import android.content.Context;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** Penyimpanan pack stiker di filesDir/wastickers/<identifier>/pack.json + file .webp + tray .png */
final class StickerStore {
    static final String META = "pack.json";

    private StickerStore() { }

    static String authority(Context c) {
        return c.getPackageName() + ".stickercontentprovider";
    }

    static boolean validId(String id) {
        return id != null && id.matches("[A-Za-z0-9_.\\- ]{1,128}") && !id.startsWith(".");
    }

    static boolean validFile(String f) {
        return f != null && f.matches("[A-Za-z0-9_.\\-]{1,64}") && !f.startsWith(".") && !f.equals(META);
    }

    static String cut(String s, int n) {
        if (s == null) return "";
        return s.length() > n ? s.substring(0, n) : s;
    }

    static File root(Context c) {
        return new File(c.getFilesDir(), "wastickers");
    }

    static File packDir(Context c, String id) {
        return new File(root(c), id);
    }

    static JSONObject readPack(Context c, String id) {
        File f = new File(packDir(c, id), META);
        if (!f.isFile()) return null;
        try (FileInputStream in = new FileInputStream(f)) {
            byte[] b = new byte[(int) f.length()];
            int off = 0;
            while (off < b.length) {
                int n = in.read(b, off, b.length - off);
                if (n < 0) break;
                off += n;
            }
            return new JSONObject(new String(b, 0, off, StandardCharsets.UTF_8));
        } catch (Exception e) {
            return null;
        }
    }

    static void writePack(Context c, String id, JSONObject meta) throws Exception {
        File dir = packDir(c, id), tmp = new File(dir, META + ".tmp"), dst = new File(dir, META);
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(meta.toString().getBytes(StandardCharsets.UTF_8));
        }
        if (!tmp.renameTo(dst)) throw new Exception("pack.json tidak bisa ditulis");
    }

    static List<JSONObject> allPacks(Context c) {
        List<JSONObject> out = new ArrayList<>();
        File[] dirs = root(c).listFiles();
        if (dirs == null) return out;
        for (File d : dirs) {
            if (!d.isDirectory()) continue;
            JSONObject p = readPack(c, d.getName());
            if (p != null) out.add(p);
        }
        return out;
    }
}
