package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.util.Scanner;
import java.util.concurrent.*;
import org.json.*;

/* Ryntax Resep Koki native: resep AI, chat koki, porsi, ganti bahan, favorit, riwayat. */
class NativeKoki {
    private static final String API = "https://www.ryntaxtools.my.id/api/koki";
    private static final ExecutorService KERJA = Executors.newFixedThreadPool(2);
    private static final String[] AKSI = {"bahan", "budget", "menu", "personal"};

    private final Activity act;
    private final SharedPreferences simpan;
    private LinearLayout isi;
    private int versi;

    static void pasang(Activity a, LinearLayout root) { new NativeKoki(a, root); }

    private NativeKoki(Activity a, LinearLayout root) {
        act = a;
        simpan = a.getSharedPreferences("rx_koki", Context.MODE_PRIVATE);
        final Spinner mode = new Spinner(a);
        mode.setAdapter(new ArrayAdapter<>(a, android.R.layout.simple_spinner_dropdown_item,
            new String[]{"Dari bahan yang ada", "Sesuai budget", "Cari menu", "Untuk kamu"}));
        root.addView(mode);
        final EditText teks = isian(root, "Bahan / budget (Rp) / menu yang dicari");
        final EditText porsi = isian(root, "Porsi (bawaan 2)");
        final EditText catatan = isian(root, "Catatan (opsional)");
        tombol(root, "Buat resep", () -> buat(mode.getSelectedItemPosition(), teks.getText().toString().trim(),
            angka(porsi), catatan.getText().toString().trim()));
        tombol(root, "♥ Favorit", () -> tampil(baca("fav")));
        tombol(root, "Riwayat", () -> tampil(baca("hist")));
        tombol(root, "Chat Koki AI", this::chat);
        tombol(root, "Katalog & daftar belanja (versi web)", () -> act.startActivity(
            new android.content.Intent(act, MainActivity.class).putExtra("rx_tool", "ryntax-resep")));
        isi = new LinearLayout(a);
        isi.setOrientation(LinearLayout.VERTICAL);
        root.addView(isi);
        RxGaya.pasang(root);
    }

    /* ---- tampilan dasar ---- */
    private EditText isian(LinearLayout r, String petunjuk) {
        EditText e = new EditText(act);
        e.setHint(petunjuk);
        r.addView(e);
        return e;
    }
    private Button tombol(LinearLayout r, String t, Runnable aksi) {
        Button b = new Button(act);
        b.setText(t);
        b.setAllCaps(false);
        b.setOnClickListener(v -> aksi.run());
        r.addView(b);
        RxGaya.satu(b);
        return b;
    }
    private TextView tulis(String t) {
        TextView v = new TextView(act);
        v.setText(t);
        v.setTextIsSelectable(true);
        isi.addView(v);
        RxGaya.satu(v);
        return v;
    }
    private static int angka(EditText e) {
        try { return Math.max(1, Math.min(50, Integer.parseInt(e.getText().toString().trim()))); }
        catch (NumberFormatException x) { return 2; }
    }
    private void bersih() { versi++; isi.removeAllViews(); }

    /* ---- simpanan ---- */
    private JSONArray baca(String k) {
        try { return new JSONArray(simpan.getString(k, "[]")); } catch (JSONException e) { return new JSONArray(); }
    }
    private void tulisSimpan(String k, JSONArray a) { simpan.edit().putString(k, a.toString()).apply(); }
    private static int cari(JSONArray a, JSONObject r) {
        for (int i = 0; i < a.length(); i++) if (a.optJSONObject(i).optString("title").equals(r.optString("title"))) return i;
        return -1;
    }

    /* ---- jaringan ---- */
    private static JSONObject minta(String url, JSONObject badan) throws IOException, JSONException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(70000);
        try {
            if (badan != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                try (OutputStream o = c.getOutputStream()) { o.write(badan.toString().getBytes("UTF-8")); }
            }
            boolean ok = c.getResponseCode() < 400;
            String s = "";
            InputStream in = ok ? c.getInputStream() : c.getErrorStream();
            if (in != null) try (Scanner sc = new Scanner(in, "UTF-8")) { if (sc.useDelimiter("\\A").hasNext()) s = sc.next(); }
            JSONObject j = new JSONObject(s);
            if (!ok) throw new IOException(j.optString("error", "Server sedang bermasalah."));
            return j;
        } finally { c.disconnect(); }
    }

    private interface Hasil { void terima(JSONObject j); }

    private void kirim(JSONObject badan, Hasil h) {
        final int v = versi;
        TextView tunggu = tulis("Koki sedang memasak jawaban…");
        KERJA.execute(() -> {
            JSONObject j = null;
            String galat = "Gagal terhubung. Coba lagi.";
            try { j = minta(API, badan); }
            catch (IOException e) { if (e.getMessage() != null) galat = e.getMessage(); }
            catch (JSONException ignored) { }
            final JSONObject jj = j;
            final String g = galat;
            act.runOnUiThread(() -> {
                if (v != versi) return;
                if (jj == null) { tunggu.setText(g); return; }
                isi.removeView(tunggu);
                h.terima(jj);
            });
        });
    }

    private static JSONObject obj(Object... pasangan) {
        JSONObject o = new JSONObject();
        try { for (int i = 0; i < pasangan.length; i += 2) o.put((String) pasangan[i], pasangan[i + 1]); }
        catch (JSONException ignored) { }
        return o;
    }

    /* ---- resep ---- */
    private void buat(int m, String t, int porsi, String catatan) {
        bersih();
        if (m < 3 && t.isEmpty()) { tulis("Isi dulu kolom pertama."); return; }
        JSONObject b = obj("aksi", AKSI[m], "porsi", porsi, "catatan", catatan);
        try {
            if (m == 0) b.put("bahan", t);
            if (m == 1) b.put("budget", Long.parseLong(t.replaceAll("\\D", "")));
            if (m == 2) b.put("permintaan", t);
            if (m == 3) {
                JSONArray suka = new JSONArray(), lihat = new JSONArray();
                JSONArray f = baca("fav"), h = baca("hist");
                for (int i = 0; i < f.length(); i++) suka.put(f.optJSONObject(i).optString("title"));
                for (int i = 0; i < h.length(); i++) lihat.put(h.optJSONObject(i).optString("title"));
                b.put("suka", suka).put("dilihat", lihat);
            }
        } catch (JSONException | NumberFormatException e) { tulis("Isi budget dengan angka."); return; }
        kirim(b, j -> tampil(j.optJSONArray("resep")));
    }

    private void tampil(JSONArray a) {
        bersih();
        if (a == null || a.length() == 0) { tulis("Belum ada resep."); return; }
        for (int i = 0; i < a.length(); i++) {
            JSONObject r = a.optJSONObject(i);
            if (r == null) continue;
            tombol(isi, r.optString("title") + "\n" + r.optInt("menit") + " mnt · " + r.optInt("porsi") + " porsi · ±Rp" + r.optLong("biaya"), () -> detail(r));
        }
    }

    private void detail(JSONObject r) {
        bersih();
        JSONArray hist = baca("hist"), baru = new JSONArray().put(r);
        for (int i = 0; i < hist.length() && baru.length() < 30; i++)
            if (!hist.optJSONObject(i).optString("title").equals(r.optString("title"))) baru.put(hist.optJSONObject(i));
        tulisSimpan("hist", baru);
        ImageView foto = new ImageView(act);
        foto.setAdjustViewBounds(true);
        isi.addView(foto);
        muatFoto(foto, r.optString("title"));
        StringBuilder s = new StringBuilder(r.optString("title")).append('\n').append(r.optString("desc")).append("\n\nBahan:\n");
        JSONArray ing = r.optJSONArray("ing"), step = r.optJSONArray("steps");
        for (int i = 0; ing != null && i < ing.length(); i++) s.append("• ").append(ing.optString(i)).append('\n');
        s.append("\nLangkah:\n");
        for (int i = 0; step != null && i < step.length(); i++) s.append(i + 1).append(". ").append(step.optString(i)).append('\n');
        tulis(s.toString());
        tombol(isi, cari(baca("fav"), r) >= 0 ? "♥ Hapus favorit" : "♡ Simpan favorit", () -> {
            JSONArray f = baca("fav");
            int p = cari(f, r);
            if (p >= 0) f.remove(p); else f.put(r);
            tulisSimpan("fav", f);
            detail(r);
        });
        EditText porsi = isian(isi, "Ubah porsi");
        tombol(isi, "Hitung ulang porsi", () -> kirim(obj("aksi", "porsi", "resep", r, "porsi", angka(porsi)), j -> {
            JSONObject n = j.optJSONObject("resep");
            if (n != null) detail(n);
        }));
        EditText bahan = isian(isi, "Bahan yang ingin diganti");
        tombol(isi, "Cari pengganti", () -> kirim(obj("aksi", "ganti", "resep", r, "bahan", bahan.getText().toString()), j -> {
            JSONArray alt = j.optJSONArray("alternatif");
            for (int i = 0; alt != null && i < alt.length(); i++)
                tulis("• " + alt.optJSONObject(i).optString("nama") + " — " + alt.optJSONObject(i).optString("catatan"));
        }));
    }

    private void muatFoto(ImageView v, String judul) {
        KERJA.execute(() -> {
            try {
                String u = minta(API + "?foto=" + Uri.encode(judul), null).optString("url");
                if (!u.startsWith("https://")) return;
                try (InputStream in = new URL(u).openStream()) {
                    BitmapFactory.Options o = new BitmapFactory.Options();
                    o.inSampleSize = 2;
                    Bitmap b = BitmapFactory.decodeStream(in, null, o);
                    act.runOnUiThread(() -> v.setImageBitmap(b));
                }
            } catch (IOException | JSONException ignored) { }
        });
    }

    /* ---- chat ---- */
    private void chat() {
        bersih();
        JSONArray riwayat = baca("chat");
        for (int i = 0; i < riwayat.length(); i++) {
            JSONObject m = riwayat.optJSONObject(i);
            tulis(("user".equals(m.optString("role")) ? "Kamu: " : "Koki: ") + m.optString("content"));
        }
        EditText pesan = isian(isi, "Tanya Koki AI");
        tombol(isi, "Kirim", () -> {
            String t = pesan.getText().toString().trim();
            if (t.isEmpty()) return;
            JSONArray semua = baca("chat").put(obj("role", "user", "content", t));
            JSONArray akhir = new JSONArray();
            for (int i = Math.max(0, semua.length() - 12); i < semua.length(); i++) akhir.put(semua.opt(i));
            bersih();
            tulis("Kamu: " + t);
            kirim(obj("aksi", "chat", "messages", akhir), j -> {
                semua.put(obj("role", "assistant", "content", j.optString("reply")));
                while (semua.length() > 30) semua.remove(0);
                tulisSimpan("chat", semua);
                chat();
            });
        });
        tombol(isi, "Hapus percakapan", () -> { tulisSimpan("chat", new JSONArray()); chat(); });
    }
}
