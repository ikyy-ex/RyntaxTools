package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.*;
import android.net.Uri;
import android.util.Base64;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.JSONObject;

/** Remove Background, Ganti Background, Hapus Objek. Logika disalin dari app.js dan studio-foto.js. */
final class NativeLatar {
    static final List<String> IDS = Arrays.asList("remove-bg", "ganti-background", "hapus-objek");
    static final int FOTO = 7201, LATAR = 7202, SIMPAN = 7203;
    private static final String API = "https://www.ryntaxtools.my.id";
    private static final ExecutorService KERJA = Executors.newSingleThreadExecutor();
    private static NativeLatar aktif;

    private interface Tugas { Bitmap jalan() throws Exception; }
    private interface Selesai { void terima(Bitmap b); }

    private static final class Gores { float lebar; final Path jalur = new Path(); }

    private final Activity act;
    private final LinearLayout root;
    private final String id;
    private final List<Gores> gores = new ArrayList<>();
    private Uri uri;
    private Bitmap asli, kerja, potongan, latar, hasil, keluar;
    private Bitmap.CompressFormat format;
    private boolean sibuk;
    private Spinner mode;
    private EditText warna;
    private SeekBar geser;
    private Kanvas kanvas;
    private ImageView sebelum, sesudah;
    private TextView status;

    private NativeLatar(Activity a, LinearLayout r, String i) { act = a; root = r; id = i; }

    static void pasang(Activity a, LinearLayout root, String id) {
        RxGaya.pasang(root);
        aktif = new NativeLatar(a, root, id);
        aktif.susun();
    }

    private void susun() {
        tombol("Pilih foto", () -> pilih(FOTO));
        if (id.equals("remove-bg")) {
            teks("Toleransi warna latar (mode lokal)");
            geser = geser(115, 35);
            tombol("Hapus (lokal)", this::lokal);
            tombol("Hapus via API", this::api);
            teks("Sebelum");
            sebelum = gambar();
            teks("Sesudah");
            sesudah = gambar();
            tombol("Unduh PNG", () -> simpan(hasil, "tanpa-background.png", true));
            teks("Mode lokal cocok untuk latar polos satu warna (acuan: sudut kiri atas).");
        } else if (id.equals("ganti-background")) {
            teks("Latar baru");
            mode = new Spinner(act);
            mode.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item,
                    new String[]{"Warna", "Gambar sendiri", "Blur latar asli", "Transparan"}));
            root.addView(mode);
            mode.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
                public void onItemSelected(AdapterView<?> p, View v, int i, long l) { susunLatar(); }
                public void onNothingSelected(AdapterView<?> p) { }
            });
            teks("Warna (#rrggbb)");
            warna = new EditText(act);
            warna.setSingleLine();
            warna.setText("#ffffff");
            root.addView(warna);
            tombol("Pilih gambar latar", () -> pilih(LATAR));
            tombol("Proses", this::proses);
            tombol("Terapkan warna", this::susunLatar);
            sesudah = gambar();
            tombol("Unduh", () -> {
                if (potongan == null) { status.setText("Proses foto dulu."); return; }
                if (mode.getSelectedItemPosition() == 1 && latar == null) { status.setText("Pilih gambar latar dulu."); return; }
                boolean png = mode.getSelectedItemPosition() == 3;
                simpan(hasil, "foto-background." + (png ? "png" : "jpg"), png);
            });
            teks("Memakai AI di server: foto dikirim ke fal.ai. Perlu akun dan internet.");
        } else {
            teks("Ukuran kuas");
            geser = geser(14, 3);
            kanvas = new Kanvas();
            root.addView(kanvas, new LinearLayout.LayoutParams(-1, -2));
            tombol("Hapus objek", this::hapus);
            tombol("Urungkan goresan", () -> { if (!sibuk && !gores.isEmpty()) { gores.remove(gores.size() - 1); kanvas.invalidate(); } });
            tombol("Kembali ke asli", () -> { if (!sibuk) { kerja = asli; gores.clear(); kanvas.invalidate(); } });
            tombol("Unduh", () -> simpan(kerja, "foto-bersih.jpg", false));
            teks("Sapukan kuas menutupi seluruh objek dan bayangannya. Diproses AI di server (Bria Eraser).");
        }
        status = teks("");
    }

    static void terima(int req, int res, Intent data) {
        NativeLatar n = aktif;
        if (n == null || res != Activity.RESULT_OK || data == null || data.getData() == null) return;
        Uri u = data.getData();
        if (req == SIMPAN) n.tulis(u);
        else if (req == LATAR) n.latar(u);
        else n.foto(u);
    }

    /* Semua kerja berat di satu thread latar; hasil dikembalikan ke UI bila layar masih sama. */
    private void jalankan(String pesan, Tugas t, Selesai s) {
        if (sibuk) return;
        sibuk = true;
        status.setText(pesan);
        KERJA.execute(() -> {
            Bitmap b = null;
            String salah = null;
            try { b = t.jalan(); }
            catch (OutOfMemoryError e) { salah = "Memori tidak cukup. Coba foto yang lebih kecil."; }
            catch (Exception e) { salah = e.getMessage() == null ? "Gagal memproses foto." : e.getMessage(); }
            final Bitmap x = b;
            final String m = salah;
            act.runOnUiThread(() -> {
                sibuk = false;
                if (aktif != this) return;
                status.setText(m == null ? "Selesai." : m);
                if (m == null) s.terima(x);
            });
        });
    }

    private void foto(Uri u) {
        if (sibuk) { status.setText("Tunggu proses selesai dulu."); return; }
        uri = u;
        asli = kerja = potongan = hasil = null;
        gores.clear();
        if (sesudah != null) sesudah.setImageDrawable(null);
        jalankan("Membuka foto…", () -> {
            Bitmap b = NativeFoto.buka(act, u);
            if (id.equals("remove-bg")) return kecil(b, 900);
            return id.equals("hapus-objek") ? rata(kecil(b, 2048)) : b;
        }, b -> {
            asli = kerja = b;
            if (sebelum != null) sebelum.setImageBitmap(b);
            if (kanvas != null) { kanvas.requestLayout(); kanvas.invalidate(); status.setText("Sapukan kuas pada objek."); }
            else status.setText("Gambar siap diproses.");
        });
    }

    private void latar(Uri u) {
        jalankan("Membuka gambar latar…", () -> NativeFoto.buka(act, u), b -> {
            latar = b;
            mode.setSelection(1);
            susunLatar();
        });
    }

    private void lokal() {
        if (asli == null) { status.setText("Pilih gambar dulu."); return; }
        final Bitmap src = asli;
        final float tol = geser.getProgress() + 5;
        jalankan("Memproses…", () -> {
            int w = src.getWidth(), h = src.getHeight();
            int[] p = new int[w * h];
            src.getPixels(p, 0, w, 0, 0, w, h);
            int r0 = Color.red(p[0]), g0 = Color.green(p[0]), b0 = Color.blue(p[0]);
            for (int i = 0; i < p.length; i++) {
                int r = Color.red(p[i]) - r0, g = Color.green(p[i]) - g0, b = Color.blue(p[i]) - b0;
                double d = Math.sqrt(r * r + g * g + b * b);
                if (d < tol) p[i] &= 0x00FFFFFF;
                else if (d < tol * 1.4) p[i] = (p[i] & 0x00FFFFFF) | ((int) Math.round(255 * (d - tol) / (tol * 0.4)) << 24);
            }
            return Bitmap.createBitmap(p, w, h, Bitmap.Config.ARGB_8888);
        }, this::tampil);
    }

    private void api() {
        if (uri == null || asli == null) { status.setText("Pilih gambar dulu."); return; }
        final Uri u = uri;
        jalankan("Memproses lewat API…", () -> {
            byte[] isi;
            try (InputStream in = act.getContentResolver().openInputStream(u)) { isi = baca(in); }
            String tipe = act.getContentResolver().getType(u);
            if (isi.length > 4 * 1024 * 1024) throw new Exception("Gambar maksimal 4 MB.");
            String batas = "rx" + System.currentTimeMillis();
            HttpURLConnection h = buka("/api/rembg");
            h.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + batas);
            try (OutputStream o = h.getOutputStream()) {
                o.write(("--" + batas + "\r\nContent-Disposition: form-data; name=\"image_file\"; filename=\"image\"\r\nContent-Type: " + tipe + "\r\n\r\n").getBytes("UTF-8"));
                o.write(isi);
                o.write(("\r\n--" + batas + "--\r\n").getBytes("UTF-8"));
            }
            byte[] d = jawaban(h);
            Bitmap b = BitmapFactory.decodeByteArray(d, 0, d.length);
            if (b == null) throw new Exception("Balasan server bukan gambar.");
            return b;
        }, this::tampil);
    }

    private void proses() {
        if (uri == null || asli == null) { status.setText("Pilih foto dulu."); return; }
        final Bitmap src = asli;
        jalankan("Memisahkan objek dari latar dengan AI…",
                () -> potongan != null ? potongan : NativeFoto.potong(act, src),
                b -> { potongan = b; susunLatar(); });
    }

    private void susunLatar() {
        if (potongan == null) return;
        int w = potongan.getWidth(), h = potongan.getHeight(), m = mode.getSelectedItemPosition();
        Bitmap o = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(o);
        Paint halus = new Paint(Paint.FILTER_BITMAP_FLAG);
        if (m == 0) {
            try { c.drawColor(Color.parseColor(warna.getText().toString().trim())); }
            catch (IllegalArgumentException e) { status.setText("Warna tidak valid. Contoh: #ff0000"); return; }
        } else if (m == 1 && latar != null) {
            float k = Math.max((float) w / latar.getWidth(), (float) h / latar.getHeight());
            float lw = latar.getWidth() * k, lh = latar.getHeight() * k;
            c.drawBitmap(latar, null, new RectF((w - lw) / 2, (h - lh) / 2, (w + lw) / 2, (h + lh) / 2), halus);
        } else if (m == 2) {
            c.drawBitmap(kecil(asli, Math.max(24, Math.max(asli.getWidth(), asli.getHeight()) / 28)), null, new Rect(0, 0, w, h), halus);
        }
        c.drawBitmap(potongan, 0, 0, null);
        tampil(o);
    }

    private void hapus() {
        if (kerja == null) { status.setText("Pilih foto dulu."); return; }
        if (gores.isEmpty()) { status.setText("Tandai dulu objek yang ingin dihapus."); return; }
        final Bitmap src = kerja;
        final List<Gores> daftar = new ArrayList<>(gores);
        jalankan("AI sedang menghapus objek…", () -> {
            Bitmap k = kecil(src, 1536);
            float s = (float) k.getWidth() / src.getWidth();
            Bitmap mask = Bitmap.createBitmap(k.getWidth(), k.getHeight(), Bitmap.Config.ARGB_8888);
            Canvas mc = new Canvas(mask);
            mc.drawColor(Color.BLACK);
            mc.scale(s, s);
            lukis(mc, daftar, Color.WHITE, 6 / s);
            String token = RxSupabase.token(act);
            if (token == null) throw new Exception("Masuk ke akun Ryntax dulu untuk memakai fitur AI.");
            HttpURLConnection h = buka("/api/ai-image");
            h.setRequestProperty("Content-Type", "application/json");
            h.setRequestProperty("Authorization", "Bearer " + token);
            JSONObject kirim = new JSONObject().put("op", "erase")
                    .put("image", data(k, Bitmap.CompressFormat.JPEG, "jpeg"))
                    .put("mask", data(mask, Bitmap.CompressFormat.PNG, "png"));
            try (OutputStream o = h.getOutputStream()) { o.write(kirim.toString().getBytes("UTF-8")); }
            String url = new JSONObject(new String(jawaban(h), "UTF-8")).getString("url");
            Bitmap jadi;
            try (InputStream in = new URL(url).openStream()) { jadi = BitmapFactory.decodeStream(in); }
            if (jadi == null) throw new Exception("Hasil AI tidak bisa diunduh.");
            /* hanya area yang ditandai yang diganti; piksel lain tetap kualitas asli */
            Bitmap tambal = Bitmap.createBitmap(src.getWidth(), src.getHeight(), Bitmap.Config.ARGB_8888);
            Canvas tc = new Canvas(tambal);
            lukis(tc, daftar, Color.BLACK, 16 / s);
            Paint di = new Paint(Paint.FILTER_BITMAP_FLAG);
            di.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC_IN));
            tc.drawBitmap(jadi, null, new Rect(0, 0, src.getWidth(), src.getHeight()), di);
            Bitmap baru = src.copy(Bitmap.Config.ARGB_8888, true);
            new Canvas(baru).drawBitmap(tambal, 0, 0, null);
            return baru;
        }, b -> {
            kerja = b;
            gores.clear();
            kanvas.invalidate();
            status.setText("Selesai. Tandai lagi bila masih ada sisa.");
        });
    }

    private static void lukis(Canvas c, List<Gores> daftar, int warna, float tambah) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setColor(warna);
        for (Gores g : daftar) { p.setStrokeWidth(g.lebar + tambah); c.drawPath(g.jalur, p); }
    }

    /* Menggambar langsung di layar, tanpa membuat bitmap baru setiap gerakan jari. */
    private final class Kanvas extends View {
        private final Paint halus = new Paint(Paint.FILTER_BITMAP_FLAG);
        private Gores kini;

        Kanvas() { super(act); }

        @Override protected void onMeasure(int ws, int hs) {
            int w = MeasureSpec.getSize(ws);
            setMeasuredDimension(w, kerja == null ? 0 : Math.round((float) w * kerja.getHeight() / kerja.getWidth()));
        }

        @Override protected void onDraw(Canvas c) {
            if (kerja == null) return;
            float s = (float) getWidth() / kerja.getWidth();
            c.scale(s, s);
            c.drawBitmap(kerja, 0, 0, halus);
            int lapis = c.saveLayerAlpha(0, 0, kerja.getWidth(), kerja.getHeight(), 140);
            lukis(c, gores, 0xFFFF3C3C, 0);
            c.restoreToCount(lapis);
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            if (kerja == null || sibuk) return false;
            getParent().requestDisallowInterceptTouchEvent(true);
            float s = (float) kerja.getWidth() / getWidth(), x = e.getX() * s, y = e.getY() * s;
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
                kini = new Gores();
                kini.lebar = Math.max(kerja.getWidth(), kerja.getHeight()) * (geser.getProgress() + 1) / 100f;
                kini.jalur.moveTo(x, y);
                kini.jalur.lineTo(x + 0.1f, y);
                gores.add(kini);
            } else if (kini != null) kini.jalur.lineTo(x, y);
            invalidate();
            return true;
        }
    }

    private void tampil(Bitmap b) { hasil = b; sesudah.setImageBitmap(b); }

    private void simpan(Bitmap b, String nama, boolean png) {
        if (b == null || sibuk) { status.setText("Belum ada hasil untuk disimpan."); return; }
        keluar = b;
        format = png ? Bitmap.CompressFormat.PNG : Bitmap.CompressFormat.JPEG;
        act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(png ? "image/png" : "image/jpeg").putExtra(Intent.EXTRA_TITLE, nama), SIMPAN);
    }

    private void tulis(Uri u) {
        final Bitmap b = keluar;
        if (b == null) return;
        jalankan("Menyimpan…", () -> {
            try (OutputStream o = act.getContentResolver().openOutputStream(u)) { b.compress(format, 94, o); }
            return b;
        }, x -> status.setText("Tersimpan."));
    }

    private static Bitmap kecil(Bitmap b, int maks) {
        float k = Math.min(1f, (float) maks / Math.max(b.getWidth(), b.getHeight()));
        return k == 1f ? b : Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * k)), Math.max(1, Math.round(b.getHeight() * k)), true);
    }

    private static Bitmap rata(Bitmap b) {
        Bitmap o = Bitmap.createBitmap(b.getWidth(), b.getHeight(), Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(o);
        c.drawColor(Color.WHITE);
        c.drawBitmap(b, 0, 0, null);
        return o;
    }

    private static String data(Bitmap b, Bitmap.CompressFormat f, String jenis) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        b.compress(f, 90, o);
        return "data:image/" + jenis + ";base64," + Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP);
    }

    private static HttpURLConnection buka(String jalur) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(API + jalur).openConnection();
        h.setConnectTimeout(15000);
        h.setReadTimeout(65000);
        h.setDoOutput(true);
        return h;
    }

    private static byte[] jawaban(HttpURLConnection h) throws Exception {
        boolean ok = h.getResponseCode() < 400;
        try (InputStream in = ok ? h.getInputStream() : h.getErrorStream()) {
            byte[] d = in == null ? new byte[0] : baca(in);
            if (ok) return d;
            String pesan = "Permintaan ditolak server.";
            try { pesan = new JSONObject(new String(d, "UTF-8")).optString("error", pesan); } catch (Exception ignored) { }
            throw new Exception("HTTP " + h.getResponseCode() + ": " + pesan);
        } finally { h.disconnect(); }
    }

    private static byte[] baca(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        for (int n; (n = in.read(buf)) > 0; ) o.write(buf, 0, n);
        return o.toByteArray();
    }

    private void pilih(int kode) {
        act.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), kode);
    }

    private SeekBar geser(int maks, int awal) { SeekBar s = new SeekBar(act); s.setMax(maks); s.setProgress(awal); root.addView(s); return s; }
    private ImageView gambar() { ImageView v = new ImageView(act); v.setAdjustViewBounds(true); root.addView(v, new LinearLayout.LayoutParams(-1, -2)); return v; }
    private TextView teks(String t) { TextView v = new TextView(act); v.setText(t); v.setTextColor(-1); root.addView(v); return v; }
    private void tombol(String t, Runnable a) { Button b = new Button(act); b.setText(t); b.setOnClickListener(v -> a.run()); root.addView(b); }
}
