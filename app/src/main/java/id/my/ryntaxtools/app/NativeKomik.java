package id.my.ryntaxtools.app;

import android.app.Activity;
import android.app.Dialog;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.net.Uri;
import android.util.LruCache;
import android.view.View;
import android.view.ViewGroup;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/* Ryntax Komik native: cari, favorit, lanjut baca, filter bahasa, urutan, hemat data. */
class NativeKomik {
    private static final String API = "https://www.ryntaxtools.my.id/api/katalog/manga";
    private static final ExecutorService KERJA = Executors.newFixedThreadPool(4);
    private static final LruCache<String, Bitmap> CACHE = new LruCache<String, Bitmap>((int) (Runtime.getRuntime().maxMemory() / 6)) {
        @Override protected int sizeOf(String k, Bitmap b) { return b.getByteCount(); }
    };

    private final Activity act;
    private final LinearLayout isi;
    private final SharedPreferences simpan;
    private JSONArray chapter = new JSONArray();
    private JSONObject komik;
    private int versi;

    static void pasang(Activity a, LinearLayout root) { new NativeKomik(a, root); }

    private NativeKomik(Activity a, LinearLayout root) {
        act = a;
        simpan = a.getSharedPreferences("rx_komik", Context.MODE_PRIVATE);
        EditText cari = new EditText(a);
        cari.setHint("Cari judul komik");
        cari.setSingleLine();
        root.addView(cari);
        tombol(root, "Cari").setOnClickListener(v -> daftar(cari.getText().toString().trim()));
        tombol(root, "♥ Favorit").setOnClickListener(v -> tampilFavorit());
        isi = new LinearLayout(a);
        isi.setOrientation(LinearLayout.VERTICAL);
        root.addView(isi);
        RxGaya.pasang(root);
        daftar("");
    }

    private void tampilFavorit() { versi++; isi.removeAllViews(); kartu(favorit()); }
    private Button tombol(LinearLayout r, String t) { Button b = new Button(act); b.setText(t); b.setAllCaps(false); r.addView(b); RxGaya.satu(b); return b; }
    private TextView teks(LinearLayout r, String t) { TextView v = new TextView(act); v.setText(t); r.addView(v); RxGaya.satu(v); return v; }
    private JSONArray favorit() {
        try { return new JSONArray(simpan.getString("fav", "[]")); } catch (JSONException e) { return new JSONArray(); }
    }

    /* ---- jaringan ---- */
    private static byte[] unduh(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(25000);
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
            return o.toByteArray();
        } finally { c.disconnect(); }
    }

    private interface Terima { void hasil(String json) throws JSONException; }

    private void minta(String kueri, Terima t) {
        final int v = ++versi;
        isi.removeAllViews();
        teks(isi, "Memuat…");
        KERJA.execute(() -> {
            String s = null;
            try { s = new String(unduh(API + "?" + kueri), "UTF-8"); } catch (IOException ignored) { }
            final String j = s;
            act.runOnUiThread(() -> {
                if (v != versi) return;
                isi.removeAllViews();
                try {
                    if (j == null) throw new JSONException("jaringan");
                    t.hasil(j);
                } catch (JSONException e) {
                    teks(isi, "Gagal memuat dari sumber.");
                    tombol(isi, "Coba lagi").setOnClickListener(x -> minta(kueri, t));
                }
            });
        });
    }

    /* ---- daftar & detail ---- */
    private void daftar(String q) {
        minta("q=" + Uri.encode(q), j -> {
            JSONArray a = new JSONArray(j);
            teks(isi, a.length() == 0 ? "Tidak ada judul yang cocok." : q.isEmpty() ? "Komik terpopuler." : a.length() + " judul.");
            kartu(a);
        });
    }

    private void kartu(JSONArray a) {
        LinearLayout baris = null;
        for (int i = 0; i < a.length(); i++) {
            JSONObject m = a.optJSONObject(i);
            if (i % 2 == 0) { baris = new LinearLayout(act); isi.addView(baris); }
            LinearLayout k = new LinearLayout(act);
            k.setOrientation(LinearLayout.VERTICAL);
            k.setPadding(8, 8, 8, 8);
            baris.addView(k, new LinearLayout.LayoutParams(0, -2, 1));
            gambar(k, m.optString("thumb"), 360);
            teks(k, m.optString("title"));
            k.setOnClickListener(v -> detail(m));
        }
        if (a.length() % 2 == 1) baris.addView(new View(act), new LinearLayout.LayoutParams(0, 1, 1));
    }

    private void detail(JSONObject m) {
        komik = m;
        minta("id=" + Uri.encode(m.optString("id")), j -> {
            chapter = new JSONObject(j).getJSONArray("chapters");
            gambarDetail();
        });
    }

    private void gambarDetail() {
        isi.removeAllViews();
        String id = komik.optString("id");
        tombol(isi, "← Kembali").setOnClickListener(v -> daftar(""));
        boolean suka = posisiFavorit() >= 0;
        tombol(isi, suka ? "♥ Hapus favorit" : "♡ Tambah favorit").setOnClickListener(v -> {
            JSONArray f = favorit();
            int p = posisiFavorit();
            if (p >= 0) f.remove(p); else f.put(komik);
            simpan.edit().putString("fav", f.toString()).apply();
            gambarDetail();
        });
        gambar(isi, komik.optString("thumb"), 360);
        teks(isi, komik.optString("title") + "\n" + komik.optString("desc") + "\n" + chapter.length() + " chapter");
        int terakhir = simpan.getInt("baca:" + id, -1);
        if (chapter.length() > 0) {
            int mulai = terakhir >= 0 && terakhir < chapter.length() ? terakhir : cocok(-1, 1);
            if (mulai >= 0) tombol(isi, terakhir >= 0 ? "▶ Lanjut: " + nama(mulai) : "▶ Mulai baca").setOnClickListener(v -> baca(mulai));
        }
        String bahasa = simpan.getString("lang", "all");
        String[] kode = {"all", "id", "en"}, label = {"Semua bahasa", "Indonesia", "English"};
        for (int i = 0; i < 3; i++) {
            final String k = kode[i];
            tombol(isi, (k.equals(bahasa) ? "● " : "○ ") + label[i]).setOnClickListener(v -> { simpan.edit().putString("lang", k).apply(); gambarDetail(); });
        }
        boolean baru = simpan.getBoolean("desc", false);
        tombol(isi, baru ? "↓ Terbaru" : "↑ Terlama").setOnClickListener(v -> { simpan.edit().putBoolean("desc", !baru).apply(); gambarDetail(); });
        CheckBox hemat = new CheckBox(act);
        hemat.setText("Hemat data");
        hemat.setChecked(simpan.getBoolean("saver", false));
        hemat.setOnCheckedChangeListener((b, c) -> simpan.edit().putBoolean("saver", c).apply());
        isi.addView(hemat);
        for (int n = 0; n < chapter.length(); n++) {
            final int i = baru ? chapter.length() - 1 - n : n;
            if (sesuai(i)) tombol(isi, (i == terakhir ? "• " : "") + nama(i)).setOnClickListener(v -> baca(i));
        }
    }

    private int posisiFavorit() {
        JSONArray f = favorit();
        for (int i = 0; i < f.length(); i++) if (f.optJSONObject(i).optString("id").equals(komik.optString("id"))) return i;
        return -1;
    }
    private String nama(int i) { return chapter.optJSONObject(i).optString("name"); }
    private boolean sesuai(int i) {
        String l = simpan.getString("lang", "all");
        return l.equals("all") || nama(i).trim().toLowerCase(Locale.ROOT).endsWith("[" + l + "]");
    }
    private int cocok(int i, int arah) {
        for (int j = i + arah; j >= 0 && j < chapter.length(); j += arah) if (sesuai(j)) return j;
        return -1;
    }

    /* ---- pembaca: ListView mendaur ulang tampilan, hemat memori ---- */
    private void baca(int i) {
        String kueri = "chapter=" + Uri.encode(chapter.optJSONObject(i).optString("id")) + "&saver=" + (simpan.getBoolean("saver", false) ? 1 : 0);
        Dialog d = new Dialog(act, android.R.style.Theme_Black_NoTitleBar);
        LinearLayout r = new LinearLayout(act);
        r.setOrientation(LinearLayout.VERTICAL);
        r.setBackgroundColor(Color.BLACK);
        tombol(r, "← Daftar").setOnClickListener(v -> d.dismiss());
        TextView info = teks(r, nama(i) + "\nMemuat halaman…");
        info.setTextColor(Color.WHITE);
        ListView list = new ListView(act);
        list.setDividerHeight(0);
        r.addView(list, new LinearLayout.LayoutParams(-1, 0, 1));
        LinearLayout nav = new LinearLayout(act);
        r.addView(nav);
        for (int arah : new int[]{-1, 1}) {
            int j = cocok(i, arah);
            Button b = new Button(act);
            b.setText(arah < 0 ? "← Sebelumnya" : "Berikutnya →");
            b.setEnabled(j >= 0);
            b.setOnClickListener(v -> { d.dismiss(); baca(j); });
            nav.addView(b, new LinearLayout.LayoutParams(0, -2, 1));
        }
        d.setContentView(r);
        d.setOnDismissListener(x -> gambarDetail());
        d.show();
        simpan.edit().putInt("baca:" + komik.optString("id"), i).apply();
        KERJA.execute(() -> {
            List<String> hal = new ArrayList<>();
            try {
                JSONArray p = new JSONObject(new String(unduh(API + "?" + kueri), "UTF-8")).getJSONArray("pages");
                for (int n = 0; n < p.length(); n++) hal.add(p.getString(n));
            } catch (IOException | JSONException ignored) { }
            act.runOnUiThread(() -> {
                info.setText(hal.isEmpty() ? "Gagal memuat halaman. Kembali lalu coba lagi." : nama(i) + " · " + hal.size() + " halaman");
                list.setAdapter(new BaseAdapter() {
                    public int getCount() { return hal.size(); }
                    public Object getItem(int n) { return hal.get(n); }
                    public long getItemId(int n) { return n; }
                    public View getView(int n, View lama, ViewGroup induk) {
                        ImageView v = lama != null ? (ImageView) lama : new ImageView(act);
                        v.setAdjustViewBounds(true);
                        v.setMinimumHeight(600);
                        muat(v, hal.get(n), 1080);
                        return v;
                    }
                });
            });
        });
    }

    /* ---- gambar ---- */
    private void gambar(LinearLayout r, String url, int lebar) {
        ImageView v = new ImageView(act);
        v.setAdjustViewBounds(true);
        r.addView(v, new LinearLayout.LayoutParams(-1, -2));
        muat(v, url, lebar);
    }

    private void muat(ImageView v, String url, int lebar) {
        v.setTag(url);
        Bitmap ada = CACHE.get(url);
        v.setImageBitmap(ada);
        if (ada != null || !url.startsWith("https://")) return;
        KERJA.execute(() -> {
            if (!url.equals(v.getTag())) return;
            try {
                byte[] d = unduh(url);
                BitmapFactory.Options o = new BitmapFactory.Options();
                o.inJustDecodeBounds = true;
                BitmapFactory.decodeByteArray(d, 0, d.length, o);
                o.inSampleSize = 1;
                while (o.outWidth / o.inSampleSize > lebar * 3 / 2 || o.outHeight / o.inSampleSize > 4096) o.inSampleSize *= 2;
                o.inJustDecodeBounds = false;
                o.inPreferredConfig = Bitmap.Config.RGB_565;
                Bitmap b = BitmapFactory.decodeByteArray(d, 0, d.length, o);
                if (b == null) return;
                CACHE.put(url, b);
                act.runOnUiThread(() -> { if (url.equals(v.getTag())) v.setImageBitmap(b); });
            } catch (IOException | OutOfMemoryError ignored) { }
        });
    }
}
