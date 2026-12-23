package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.*;
import android.database.Cursor;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.view.ViewGroup;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.net.*;
import java.util.*;

/* Cari Preset AM, AM Kirim & Verifikasi, SS ke XML. */
final class NativeBatch {
    static final List<String> IDS = Arrays.asList("alight-preset", "am-kirim-verifikasi", "ss-ke-xml");
    private static final String PROXY = "https://www.ryntaxtools.my.id/api/proxy?url=", AM = "https://api.nexadev.my.id/api/ampreset",
            DB = "https://ryntaxtools-default-rtdb.asia-southeast1.firebasedatabase.app/am_submissions";
    private interface Kerja { String jalan() throws Exception; }
    private interface Jadi { void pakai(String s) throws Exception; }
    private static NativeBatch aktif;
    private final Activity act;
    private final LinearLayout root;
    private LinearLayout daftar;
    private TextView status, hasil;
    private JSONObject data;
    private String filter = "all", xml = "";
    private Uri gambar;
    private final List<String[]> warna = new ArrayList<>();

    private NativeBatch(Activity a, LinearLayout r) { act = a; root = r; }

    static void pasang(Activity a, LinearLayout r, String id) {
        aktif = new NativeBatch(a, r);
        if (id.equals("alight-preset")) aktif.preset();
        else if (id.equals("ss-ke-xml")) aktif.palet();
        else aktif.antrean();
    }

    private void preset() {
        EditText q = isian("https://vt.tiktok.com/...");
        SharedPreferences sp = act.getSharedPreferences("rx_amx", 0);
        Runnable[] cari = new Runnable[2];
        Button go = tombol(root, "Cari", () -> cari[0].run());
        tombol(root, "📋 Tempel", () -> {
            ClipData c = papan().getPrimaryClip();
            if (c == null || c.getItemCount() == 0 || c.getItemAt(0).getText() == null) { status.setText("Clipboard kosong"); return; }
            q.setText(c.getItemAt(0).getText().toString().trim());
            cari[0].run();
        });
        tombol(root, "✖ Bersihkan", () -> { q.setText(""); status.setText(""); daftar.removeAllViews(); });
        LinearLayout riwayat = kolom(root);
        status = teks(root, "", 13);
        daftar = kolom(root);
        cari[1] = () -> {
            riwayat.removeAllViews();
            for (String h : sp.getString("h", "").split("\n")) {
                if (h.isEmpty()) continue;
                String pendek = h.replaceFirst("^https?://", "");
                tombol(riwayat, pendek.substring(0, Math.min(28, pendek.length())), () -> { q.setText(h); cari[0].run(); });
            }
        };
        cari[0] = () -> {
            String u = q.getText().toString().trim();
            if (!web(u)) { status.setText("Masukkan URL lengkap diawali https://"); return; }
            if (!u.toLowerCase(Locale.US).contains("tiktok.com")) { status.setText("URL harus berasal dari tiktok.com (mis. https://vt.tiktok.com/...)."); return; }
            if (!go.isEnabled()) return;
            go.setEnabled(false);
            status.setText("Memindai komentar video... (bisa 10-30 detik)");
            latar(() -> {
                String api = AM + "?url=" + URLEncoder.encode(u, "UTF-8");
                try {
                    String s = http(api, null, false);
                    new JSONObject(s);
                    return s;
                } catch (Exception e) {
                    return http(PROXY + URLEncoder.encode(api, "UTF-8"), null, false);
                }
            }, s -> {
                go.setEnabled(true);
                JSONObject d = new JSONObject(s);
                if (!d.optBoolean("ok", true) || "error".equals(d.optString("status"))) {
                    status.setText("Gagal mengambil data: " + d.optString("message", d.optString("error", "API mengembalikan error")));
                    return;
                }
                data = d;
                filter = "all";
                gambarPreset();
                LinkedHashSet<String> h = new LinkedHashSet<>();
                h.add(u);
                h.addAll(Arrays.asList(sp.getString("h", "").split("\n")));
                h.remove("");
                List<String> l = new ArrayList<>(h);
                sp.edit().putString("h", android.text.TextUtils.join("\n", l.subList(0, Math.min(6, l.size())))).apply();
                cari[1].run();
                JSONArray p = d.optJSONArray("presets");
                status.setText(p != null && p.length() > 0 ? p.length() + " preset ditemukan." : "Tidak ada preset ditemukan di komentar video ini.");
            }, e -> {
                go.setEnabled(true);
                daftar.removeAllViews();
                status.setText("Gagal mengambil data: " + e + ". Coba lagi sebentar.");
            });
        };
        cari[1].run();
    }

    private void gambarPreset() {
        daftar.removeAllViews();
        JSONObject v = obj("video"), a = obj("author"), ty = obj("types");
        JSONArray l = data.optJSONArray("presets");
        if (l == null) l = new JSONArray();
        if (v.has("id") || v.has("cover") || a.has("username")) {
            LinearLayout k = kartu(daftar);
            foto(k, str(v, "cover"), -1, 220);
            foto(k, str(a, "avatar"), 44, 44);
            String nama = str(a, "nickname").isEmpty() ? str(a, "username") : str(a, "nickname");
            teks(k, nama.isEmpty() ? "Pembuat video" : nama, 16);
            if (!str(a, "username").isEmpty()) teks(k, "@" + str(a, "username"), 12);
            teks(k, str(v, "description"), 13);
            teks(k, "👁 " + angka(v, "views") + " · ❤️ " + angka(v, "likes") + " · 💬 " + angka(v, "comments"), 12);
            tautan(k, "Buka di TikTok", str(v, "url"));
            tautan(k, "Putar video", str(v, "playUrl"));
        }
        teks(daftar, "Total preset " + data.optInt("total", l.length()) + " · XML " + ty.optInt("xml") + " · Link 5MB " + ty.optInt("5mb")
                + " · Komentar dipindai " + obj("scanned").optInt("comments"), 13);
        LinearLayout f = new LinearLayout(act);
        daftar.addView(f);
        for (String[] x : new String[][]{{"all", "Semua"}, {"xml", "XML"}, {"5mb", "5MB"}})
            tombol(f, x[1], () -> { filter = x[0]; gambarPreset(); }).setAlpha(filter.equals(x[0]) ? 1 : .5f);
        int tampil = 0;
        for (int i = 0; i < l.length(); i++) {
            JSONObject p = l.optJSONObject(i);
            if (p == null) continue;
            boolean x = "xml".equalsIgnoreCase(str(p, "type"));
            if (!filter.equals("all") && !filter.equals(x ? "xml" : "5mb")) continue;
            tampil++;
            LinearLayout k = kartu(daftar);
            teks(k, (x ? "XML" : "5MB") + (p.optBoolean("pinned") ? " · 📌 Disematkan" : "") + (p.optBoolean("byAuthor") ? " · Pembuat" : ""), 14);
            foto(k, str(p, "thumb"), 44, 44);
            teks(k, str(p, "commenter").isEmpty() ? "Anonim" : str(p, "commenter"), 14);
            teks(k, "comment".equals(str(p, "source")) ? "Dari komentar" : str(p, "source"), 12);
            teks(k, str(p, "detail"), 12).setMaxLines(3);
            String dl = str(p, "download"), u = str(p, "url");
            teks(k, u, 12).setMaxLines(1);
            tautan(k, "⬇ Download XML", dl);
            tautan(k, x ? "Buka file" : "Buka di Alight Motion", u);
            tombol(k, "Salin link", () -> salin(web(dl) ? dl : u));
        }
        if (tampil == 0) teks(daftar, "Tidak ada preset untuk filter ini.", 13);
    }

    private void antrean() {
        RadioGroup g = pilihan("XML", "5MB");
        EditText link = isian("Link preset https://..."), cat = isian("Catatan (opsional): nama preset, sumber, dsb.");
        tombol(root, "Kirim ke antrean", () -> {
            String u = link.getText().toString().trim(), c = cat.getText().toString().trim(), tipe = dipilih(g).toLowerCase(Locale.US);
            if (!web(u)) { status.setText("Isi link preset yang valid (diawali http:// atau https://)."); return; }
            status.setText("Mengirim...");
            latar(() -> http(DB + ".json", new JSONObject().put("tipe", tipe).put("link", u).put("catatan", c)
                    .put("verified", false).put("waktu", System.currentTimeMillis()).toString(), false), s -> {
                status.setText("Terkirim ke antrean verifikasi.");
                link.setText("");
                cat.setText("");
                muatAntrean();
            }, e -> status.setText("Gagal mengirim. Periksa koneksi lalu coba lagi."));
        });
        tombol(root, "Muat ulang daftar", this::muatAntrean);
        status = teks(root, "", 13);
        daftar = kolom(root);
        muatAntrean();
    }

    private static long waktu(JSONObject o, String id) {
        JSONObject x = o.optJSONObject(id);
        return x == null ? 0 : x.optLong("waktu");
    }

    private void muatAntrean() {
        daftar.removeAllViews();
        teks(daftar, "Memuat antrean...", 13);
        latar(() -> http(DB + ".json", null, false), s -> {
            daftar.removeAllViews();
            JSONObject o = s.trim().equals("null") ? new JSONObject() : new JSONObject(s);
            List<String> ids = new ArrayList<>();
            for (Iterator<String> it = o.keys(); it.hasNext(); ) ids.add(it.next());
            Collections.sort(ids, (a, b) -> Long.compare(waktu(o, b), waktu(o, a)));
            if (ids.isEmpty()) teks(daftar, "Belum ada preset yang dikirim. Jadilah yang pertama.", 13);
            for (String id : ids.subList(0, Math.min(25, ids.size()))) {
                JSONObject it = o.optJSONObject(id);
                if (it == null) continue;
                boolean sah = it.optBoolean("verified");
                LinearLayout k = kartu(daftar);
                teks(k, str(it, "tipe").toUpperCase(Locale.US) + (sah ? " · TERVERIFIKASI" : " · Menunggu verifikasi"), 14);
                teks(k, java.text.DateFormat.getDateTimeInstance(2, 2, new Locale("id", "ID")).format(new Date(it.optLong("waktu"))), 12);
                teks(k, str(it, "link"), 14);
                teks(k, str(it, "catatan"), 12);
                tautan(k, "Buka link", str(it, "link"));
                if (!sah) tombol(k, "Tandai terverifikasi", () -> latar(() -> http(DB + "/" + id + ".json", "{\"verified\":true}", true),
                        r -> muatAntrean(), e -> status.setText("Gagal, coba lagi")));
            }
        }, e -> { daftar.removeAllViews(); teks(daftar, "Gagal memuat antrean.", 13); });
    }

    private void palet() {
        tombol(root, "Pilih gambar screenshot", () -> act.startActivityForResult(
                new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), 7401));
        teks(root, "Jumlah warna diambil", 13);
        RadioGroup g = pilihan("5", "8", "12");
        tombol(root, "Proses", () -> {
            if (gambar == null) { status.setText("Pilih gambar screenshot dulu."); return; }
            status.setText("Memproses...");
            Uri u = gambar;
            int k = Integer.parseInt(dipilih(g));
            latar(() -> hitung(u, k), s -> {
                xml = s;
                hasil.setText(s);
                daftar.removeAllViews();
                for (String[] w : warna) {
                    TextView t = teks(daftar, w[0] + " · " + w[1] + "%", 14);
                    t.setBackgroundColor(Color.parseColor(w[0]));
                    t.setShadowLayer(4, 0, 0, Color.BLACK);
                    t.setPadding(px(10), px(8), px(10), px(8));
                }
                status.setText("Selesai. " + warna.size() + " warna diambil.");
            }, e -> status.setText("Gagal memproses gambar."));
        });
        status = teks(root, "", 13);
        daftar = kolom(root);
        hasil = teks(root, "", 12);
        hasil.setTypeface(Typeface.MONOSPACE);
        hasil.setTextIsSelectable(true);
        tombol(root, "Unduh .xml", () -> {
            if (!xml.isEmpty()) act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("application/xml").putExtra(Intent.EXTRA_TITLE, "palet-warna.xml"), 7402);
        });
        tombol(root, "Salin", () -> { if (!xml.isEmpty()) salin(xml); });
    }

    /* K-means palet warna, sama dengan versi web (sampel tiap piksel ke-7). */
    private String hitung(Uri u, int k) throws Exception {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        try (InputStream in = act.getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(in, null, o); }
        int lebar = o.outWidth, tinggi = o.outHeight;
        o.inJustDecodeBounds = false;
        o.inSampleSize = Math.max(1, Math.max(lebar, tinggi) / 300);
        Bitmap b;
        try (InputStream in = act.getContentResolver().openInputStream(u)) { b = BitmapFactory.decodeStream(in, null, o); }
        float skala = Math.min(1f, 300f / Math.max(b.getWidth(), b.getHeight()));
        b = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * skala)), Math.max(1, Math.round(b.getHeight() * skala)), true);
        int[] p = new int[b.getWidth() * b.getHeight()];
        b.getPixels(p, 0, b.getWidth(), 0, 0, b.getWidth(), b.getHeight());
        int[][] c = new int[k][];
        Random acak = new Random();
        for (int j = 0; j < k; j++) {
            int x = p[acak.nextInt((p.length + 6) / 7) * 7];
            c[j] = new int[]{Color.red(x), Color.green(x), Color.blue(x)};
        }
        long[][] t = null;
        for (int putaran = 0; putaran <= 8; putaran++) {
            t = new long[k][4];
            for (int i = 0; i < p.length; i += 7) {
                int r = Color.red(p[i]), g = Color.green(p[i]), bi = Color.blue(p[i]), pilih = 0, dekat = Integer.MAX_VALUE;
                for (int j = 0; j < k; j++) {
                    int d = (r - c[j][0]) * (r - c[j][0]) + (g - c[j][1]) * (g - c[j][1]) + (bi - c[j][2]) * (bi - c[j][2]);
                    if (d < dekat) { dekat = d; pilih = j; }
                }
                t[pilih][0] += r;
                t[pilih][1] += g;
                t[pilih][2] += bi;
                t[pilih][3]++;
            }
            if (putaran < 8) for (int j = 0; j < k; j++)
                if (t[j][3] > 0) for (int n = 0; n < 3; n++) c[j][n] = (int) Math.round((double) t[j][n] / t[j][3]);
        }
        final long[][] jumlah = t;
        Integer[] urut = new Integer[k];
        for (int j = 0; j < k; j++) urut[j] = j;
        Arrays.sort(urut, (x, y) -> Long.compare(jumlah[y][3], jumlah[x][3]));
        String nama = "gambar";
        try (Cursor q = act.getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (q != null && q.moveToFirst()) nama = q.getString(0);
        }
        StringBuilder s = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"no\"?>\n<palet sumber=\"")
                .append(nama.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;"))
                .append("\" lebar=\"").append(lebar).append("\" tinggi=\"").append(tinggi).append("\">\n");
        List<String[]> baru = new ArrayList<>();
        for (int j : urut) {
            double persen = Math.round(jumlah[j][3] * 1000.0 / Math.max(1, (p.length + 6) / 7)) / 10.0;
            String pct = persen % 1 == 0 ? String.valueOf((long) persen) : String.valueOf(persen);
            String hex = String.format("#%02x%02x%02x", c[j][0], c[j][1], c[j][2]);
            baru.add(new String[]{hex, pct});
            s.append("  <color hex=\"").append(hex).append("\" r=\"").append(c[j][0]).append("\" g=\"").append(c[j][1])
                    .append("\" b=\"").append(c[j][2]).append("\" persentase=\"").append(pct).append("\"/>\n");
        }
        act.runOnUiThread(() -> { warna.clear(); warna.addAll(baru); });
        return s.append("</palet>").toString();
    }

    static void terima(int req, int res, Intent d) {
        if (res != Activity.RESULT_OK || d == null || aktif == null) return;
        if (req == 7401) {
            aktif.gambar = d.getData();
            aktif.status.setText("Gambar dipilih.");
        }
        if (req == 7402) try (OutputStream o = aktif.act.getContentResolver().openOutputStream(d.getData())) {
            o.write(aktif.xml.getBytes("UTF-8"));
            aktif.status.setText("Tersimpan.");
        } catch (Exception e) {
            aktif.status.setText("Gagal menyimpan.");
        }
    }

    private void latar(Kerja k, Jadi ok, Jadi gagal) {
        new Thread(() -> {
            String h = null, e = null;
            try { h = k.jalan(); } catch (Exception x) { e = String.valueOf(x.getMessage()); }
            final String s = h, salah = e;
            act.runOnUiThread(() -> {
                try { if (s != null) ok.pakai(s); else gagal.pakai(salah); }
                catch (Exception x) { status.setText("Data tidak bisa dibaca."); }
            });
        }).start();
    }

    private static String http(String url, String badan, boolean patch) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        try {
            h.setConnectTimeout(15000);
            h.setReadTimeout(55000);
            h.setRequestProperty("Accept", "application/json");
            if (badan != null) {
                h.setRequestMethod("POST");
                if (patch) h.setRequestProperty("X-HTTP-Method-Override", "PATCH");
                h.setRequestProperty("Content-Type", "application/json");
                h.setDoOutput(true);
                try (OutputStream o = h.getOutputStream()) { o.write(badan.getBytes("UTF-8")); }
            }
            if (h.getResponseCode() >= 300) throw new IOException("HTTP " + h.getResponseCode());
            try (InputStream in = h.getInputStream()) {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                for (int n; (n = in.read(buf)) > 0; ) b.write(buf, 0, n);
                return b.toString("UTF-8");
            }
        } finally {
            h.disconnect();
        }
    }

    private int px(int dp) { return (int) (dp * act.getResources().getDisplayMetrics().density); }
    private static boolean web(String u) { return u.matches("(?i)https?://.+"); }
    private static String str(JSONObject o, String k) { return o.isNull(k) ? "" : o.optString(k); }
    private JSONObject obj(String k) { JSONObject o = data.optJSONObject(k); return o == null ? new JSONObject() : o; }
    private static String angka(JSONObject o, String k) {
        double n = o.optDouble(k, -1);
        if (n < 0) return "-";
        if (n >= 1e6) return String.format(new Locale("id"), "%.1f jt", n / 1e6);
        return n >= 1e4 ? String.format(new Locale("id"), "%.1f rb", n / 1e3) : String.valueOf((long) n);
    }

    private ClipboardManager papan() { return (ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE); }
    private void salin(String s) {
        papan().setPrimaryClip(ClipData.newPlainText("hasil", s));
        Toast.makeText(act, "Tersalin", Toast.LENGTH_SHORT).show();
    }

    private void tautan(ViewGroup p, String label, String url) {
        if (!web(url)) return;
        tombol(p, label, () -> {
            try { act.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
            catch (ActivityNotFoundException e) { salin(url); }
        });
    }

    private void foto(ViewGroup p, String url, int lebar, int tinggi) {
        if (!web(url)) return;
        ImageView v = new ImageView(act);
        p.addView(v, new LinearLayout.LayoutParams(lebar < 0 ? -1 : px(lebar), px(tinggi)));
        v.setScaleType(ImageView.ScaleType.CENTER_CROP);
        new Thread(() -> {
            try (InputStream in = new URL(url).openStream()) {
                Bitmap b = BitmapFactory.decodeStream(in);
                act.runOnUiThread(() -> v.setImageBitmap(b));
            } catch (Exception ignored) { }
        }).start();
    }

    private LinearLayout kolom(ViewGroup p) {
        LinearLayout l = new LinearLayout(act);
        l.setOrientation(LinearLayout.VERTICAL);
        p.addView(l);
        return l;
    }

    private LinearLayout kartu(ViewGroup p) {
        LinearLayout k = kolom(p);
        GradientDrawable g = new GradientDrawable();
        g.setColor(0x1FFFFFFF);
        g.setCornerRadius(px(14));
        k.setBackground(g);
        k.setPadding(px(12), px(12), px(12), px(12));
        ((LinearLayout.LayoutParams) k.getLayoutParams()).topMargin = px(10);
        return k;
    }

    private TextView teks(ViewGroup p, String s, int sp) {
        TextView t = new TextView(act);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(Color.WHITE);
        p.addView(t);
        return t;
    }

    private Button tombol(ViewGroup p, String s, Runnable r) {
        Button b = new Button(act);
        b.setText(s);
        b.setAllCaps(false);
        b.setOnClickListener(v -> r.run());
        p.addView(b);
        return b;
    }

    private EditText isian(String hint) {
        EditText e = new EditText(act);
        e.setHint(hint);
        e.setTextColor(Color.WHITE);
        e.setHintTextColor(Color.GRAY);
        root.addView(e);
        return e;
    }

    private RadioGroup pilihan(String... isi) {
        RadioGroup g = new RadioGroup(act);
        g.setOrientation(LinearLayout.HORIZONTAL);
        root.addView(g);
        for (String s : isi) {
            RadioButton r = new RadioButton(act);
            r.setText(s);
            r.setTextColor(Color.WHITE);
            g.addView(r);
        }
        ((RadioButton) g.getChildAt(0)).setChecked(true);
        return g;
    }

    private static String dipilih(RadioGroup g) { return ((RadioButton) g.findViewById(g.getCheckedRadioButtonId())).getText().toString(); }
}
