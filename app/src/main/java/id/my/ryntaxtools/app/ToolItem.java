package id.my.ryntaxtools.app;

import org.json.JSONArray;
import org.json.JSONObject;

/* Data satu tool; nama kategori dan warna sampul sama dengan js/rx-avesa.js + css/rx-avesa.css. */
final class ToolItem {
    /* {id, judul bagian, label tab/chip} - urutan tab sama dengan CATS di js/fitur.js */
    static final String[][] KATEGORI = {
            {"downloader", "Downloader", "Downloader"}, {"media", "Media & Hiburan", "Media"},
            {"gambar", "Gambar & Desain", "Gambar"}, {"kreatif", "Kreatif & Meme", "Kreatif"},
            {"dokumen", "PDF & Dokumen", "PDF"}, {"teks", "Teks", "Teks"}, {"developer", "Developer", "Dev"},
            {"kalkulator", "Kalkulator", "Hitung"}, {"keuangan", "Keuangan", "Uang"},
            {"kesehatan", "Kesehatan", "Sehat"}, {"edukasi", "Edukasi & Sains", "Belajar"},
            {"ibadah", "Ibadah", "Ibadah"}, {"ai", "AI", "AI"}, {"info", "Cek & Info", "Info"},
            {"utilitas", "Utilitas", "Utilitas"}};
    /* urutan bagian pada tab SEMUA (ORDER di js/rx-avesa.js) */
    static final String[] URUT_BAGIAN = {"gambar", "dokumen", "media", "downloader", "ai", "kreatif", "teks",
            "edukasi", "developer", "kalkulator", "keuangan", "kesehatan", "ibadah", "info", "utilitas"};

    final String id, name, description, category, chipKanan, cari;
    final boolean chipPanas;
    final int miring;

    ToolItem(JSONObject o) {
        id = o.optString("id");
        name = o.optString("name");
        description = o.optString("description");
        category = o.optString("category");
        cari = (name + " " + description + " " + o.optString("keywords")).toLowerCase();

        String badge = null;
        JSONArray b = o.optJSONArray("badges");
        for (int i = 0; b != null && i < b.length() && badge == null; i++) {
            String x = b.optString(i);
            if (!x.isEmpty() && !x.equals("DISEMATKAN"))
                badge = x.substring(0, 1).toUpperCase() + x.substring(1).toLowerCase();
        }
        chipPanas = badge == null && o.optBoolean("hot");
        chipKanan = badge != null ? badge : chipPanas ? "Hot" : null;

        int h = 0;
        for (int i = 0; i < id.length(); i++) h = h * 31 + id.charAt(i);
        miring = Math.abs(h % 15) - 7;
    }

    static String[] info(String id) {
        for (String[] k : KATEGORI) if (k[0].equals(id)) return k;
        return new String[]{id, id, id};
    }

    String labelPendek() { return info(category)[2]; }

    int[] gradasi() {
        switch (category) {
            case "downloader": return new int[]{0xFFA7ABAF, 0xFF3B3D41, 0xFF171B1E};
            case "media": return new int[]{0xFF71757B, 0xFF26292D, 0xFF121619};
            case "gambar": return new int[]{0xFF8F9398, 0xFF292C30, 0xFF0A0A0D};
            case "kreatif": return new int[]{0xFF676B71, 0xFF1E2225, 0xFF111518};
            case "dokumen": return new int[]{0xFF8B8F94, 0xFF2A2D30, 0xFF121619};
            case "teks": return new int[]{0xFFABAFB4, 0xFF393A3E, 0xFF13171A};
            case "developer": return new int[]{0xFF93979D, 0xFF2E3034, 0xFF14181B};
            case "kalkulator": return new int[]{0xFFAAAEB2, 0xFF36373B, 0xFF13171A};
            case "keuangan": return new int[]{0xFF7C8086, 0xFF2B2E32, 0xFF101417};
            case "kesehatan": return new int[]{0xFF9A9EA3, 0xFF303337, 0xFF121619};
            case "edukasi": return new int[]{0xFF70747A, 0xFF24272B, 0xFF0F1316};
            case "ibadah": return new int[]{0xFF8D9196, 0xFF2C2F33, 0xFF111518};
            case "ai": return new int[]{0xFFA0A4A9, 0xFF33363A, 0xFF0C0F12};
            case "info": return new int[]{0xFF7A7E84, 0xFF282B2F, 0xFF101417};
            case "utilitas": return new int[]{0xFF868A90, 0xFF2D3034, 0xFF14181B};
            default: return new int[]{0xFF8F9398, 0xFF292C30, 0xFF0E1113};
        }
    }
}
