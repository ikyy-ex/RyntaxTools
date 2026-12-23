package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.*;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.util.*;
import org.json.JSONObject;

/** Pas Foto dan Foto Produk Marketplace native. Potong latar tetap lewat /api/ai-image (perlu login). */
final class NativeFoto {
    static final List<String> IDS = Arrays.asList("pas-foto", "foto-produk");
    static final int PILIH = 7101, SIMPAN = 7102;
    private static NativeFoto aktif;
    private final Activity act;
    private final LinearLayout root;
    private final boolean pas;
    private Uri uri;
    private Bitmap orang, hasil;
    private byte[] keluaran;
    private float dx, dy, lx, ly;
    private Spinner ukuran, latar, bayang;
    private SeekBar geser;
    private EditText warna;
    private ImageView lihat;
    private TextView status;

    private NativeFoto(Activity a, LinearLayout r, boolean p) { act = a; root = r; pas = p; }

    static void pasang(Activity a, LinearLayout root, String id) {
        RxGaya.pasang(root);
        aktif = new NativeFoto(a, root, id.equals("pas-foto"));
        aktif.susun();
    }

    private void susun() {
        tombol(pas ? "Pilih foto wajah (tampak depan)" : "Pilih foto produk", () -> act.startActivityForResult(
                new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PILIH));
        if (pas) {
            ukuran = pilih("3×4 cm", "2×3 cm", "4×6 cm");
            latar = pilih("Latar merah", "Latar biru", "Latar putih", "Latar asli (tanpa AI)");
            teks("Perbesar");
        } else {
            ukuran = pilih("1080×1080", "1600×1600", "1200×1600", "1080×1920");
            teks("Warna latar (#rrggbb)");
            warna = new EditText(act); warna.setText("#ffffff"); root.addView(warna);
            bayang = pilih("Bayangan halus", "Tanpa bayangan");
            teks("Jarak tepi");
        }
        geser = new SeekBar(act);
        geser.setMax(pas ? 250 : 23);
        geser.setProgress(pas ? 50 : 7);
        root.addView(geser);
        geser.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar s, int p, boolean u) { gambar(); }
            public void onStartTrackingTouch(SeekBar s) { }
            public void onStopTrackingTouch(SeekBar s) { }
        });
        tombol(pas ? "Buat pas foto" : "Buat foto produk", this::proses);
        tombol("Terapkan pilihan", this::gambar);
        status = teks("");
        lihat = new ImageView(act);
        lihat.setAdjustViewBounds(true);
        lihat.setMaxHeight((int) RxUi.dp(act, 360));
        root.addView(lihat);
        if (pas) lihat.setOnTouchListener((v, e) -> {
            v.getParent().requestDisallowInterceptTouchEvent(true);
            if (e.getAction() == MotionEvent.ACTION_MOVE) {
                dx += (e.getX() - lx) / v.getWidth(); dy += (e.getY() - ly) / v.getHeight();
                gambar();
            }
            lx = e.getX(); ly = e.getY();
            return true;
        });
        tombol(pas ? "Simpan foto" : "Simpan JPG (maks 2 MB)", () -> simpan(hasil, pas ? "pasfoto.jpg" : "foto-produk.jpg"));
        if (pas) tombol("Simpan lembar 4R", this::lembar);
    }

    static void terima(int req, int res, Intent data) {
        NativeFoto n = aktif;
        if (n == null || res != Activity.RESULT_OK || data == null || data.getData() == null) return;
        if (req == PILIH) {
            n.uri = data.getData(); n.orang = n.hasil = null; n.dx = n.dy = 0;
            n.lihat.setImageDrawable(null);
            n.status.setText("Foto dipilih.");
        } else try (OutputStream o = n.act.getContentResolver().openOutputStream(data.getData())) {
            o.write(n.keluaran);
            n.status.setText("Tersimpan.");
        } catch (Exception e) { n.status.setText("Gagal menyimpan."); }
    }

    private void proses() {
        if (uri == null) { status.setText("Pilih foto dulu."); return; }
        final Uri sumber = uri;
        final boolean ai = !pas || latar.getSelectedItemPosition() < 3;
        status.setText(ai ? "Memisahkan objek dari latar dengan AI…" : "Memproses…");
        new Thread(() -> {
            Bitmap b = null;
            String salah = null;
            try { b = buka(act, sumber); if (ai) b = potong(act, b); }
            catch (Throwable e) { salah = e.getMessage() == null ? "Gagal memproses foto." : e.getMessage(); b = null; }
            final Bitmap x = b;
            final String s = salah;
            act.runOnUiThread(() -> {
                if (sumber != uri) return;
                orang = x;
                status.setText(s == null ? (pas ? "Selesai. Geser foto untuk merapikan." : "Selesai.") : s);
                gambar();
            });
        }).start();
    }

    static Bitmap buka(Activity act, Uri u) throws Exception {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        try (InputStream in = act.getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(in, null, o); }
        o.inSampleSize = 1;
        while (Math.max(o.outWidth, o.outHeight) / o.inSampleSize > 2400) o.inSampleSize *= 2;
        o.inJustDecodeBounds = false;
        Bitmap b;
        try (InputStream in = act.getContentResolver().openInputStream(u)) { b = BitmapFactory.decodeStream(in, null, o); }
        if (b == null) throw new Exception("Berkas bukan gambar.");
        if (Build.VERSION.SDK_INT >= 24) try (InputStream in = act.getContentResolver().openInputStream(u)) {
            int r = new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
            int putar = r == 6 ? 90 : r == 3 ? 180 : r == 8 ? 270 : 0;
            if (putar != 0) { Matrix m = new Matrix(); m.postRotate(putar); b = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true); }
        }
        return b;
    }

    static Bitmap potong(Activity act, Bitmap src) throws Exception {
        float k = Math.min(1f, 1600f / Math.max(src.getWidth(), src.getHeight()));
        Bitmap kecil = Bitmap.createBitmap(Math.round(src.getWidth() * k), Math.round(src.getHeight() * k), Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(kecil);
        c.drawColor(Color.WHITE);
        c.drawBitmap(src, null, new Rect(0, 0, kecil.getWidth(), kecil.getHeight()), new Paint(Paint.FILTER_BITMAP_FLAG));
        ByteArrayOutputStream jpg = new ByteArrayOutputStream();
        kecil.compress(Bitmap.CompressFormat.JPEG, 90, jpg);
        String token = RxSupabase.token(act);
        if (token == null) throw new Exception("Masuk ke akun Ryntax dulu untuk memakai fitur AI.");
        HttpURLConnection h = (HttpURLConnection) new URL("https://www.ryntaxtools.my.id/api/ai-image").openConnection();
        h.setConnectTimeout(15000); h.setReadTimeout(65000); h.setDoOutput(true);
        h.setRequestProperty("Content-Type", "application/json");
        h.setRequestProperty("Authorization", "Bearer " + token);
        try (OutputStream o = h.getOutputStream()) {
            o.write(new JSONObject().put("op", "mask").put("image", "data:image/jpeg;base64," + Base64.encodeToString(jpg.toByteArray(), Base64.NO_WRAP)).toString().getBytes("UTF-8"));
        }
        boolean ok = h.getResponseCode() < 400;
        JSONObject j;
        try (Scanner in = new Scanner(ok ? h.getInputStream() : h.getErrorStream(), "UTF-8")) { j = new JSONObject(in.useDelimiter("\\A").next()); }
        if (!ok) throw new Exception(j.optString("error", "Layanan AI gagal."));
        String url = j.getString("mask");
        Bitmap m;
        if (url.startsWith("data:")) {
            byte[] d = Base64.decode(url.substring(url.indexOf(',') + 1), Base64.DEFAULT);
            m = BitmapFactory.decodeByteArray(d, 0, d.length);
        } else try (InputStream in = new URL(url).openStream()) { m = BitmapFactory.decodeStream(in); }
        int w = src.getWidth(), t = src.getHeight();
        m = Bitmap.createScaledBitmap(m, w, t, true);
        int[] p = new int[w * t], a = new int[w * t];
        src.getPixels(p, 0, w, 0, 0, w, t);
        m.getPixels(a, 0, w, 0, 0, w, t);
        for (int i = 0; i < p.length; i++) p[i] = (p[i] & 0x00FFFFFF) | (((p[i] >>> 24) * Color.red(a[i]) / 255) << 24);
        return Bitmap.createBitmap(p, w, t, Bitmap.Config.ARGB_8888);
    }

    private void gambar() {
        if (orang == null || lihat == null) return;
        try {
            int u = ukuran.getSelectedItemPosition();
            int[][] dim = pas ? new int[][]{{354, 472}, {236, 354}, {472, 709}} : new int[][]{{1080, 1080}, {1600, 1600}, {1200, 1600}, {1080, 1920}};
            int W = dim[u][0], H = dim[u][1];
            Bitmap o = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(o);
            Paint halus = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG);
            if (pas) {
                c.drawColor(new int[]{0xFFDB1514, 0xFF1E5BB8, -1, -1}[latar.getSelectedItemPosition()]);
                float k = Math.max((float) W / orang.getWidth(), (float) H / orang.getHeight()) * (50 + geser.getProgress()) / 100f;
                float w = orang.getWidth() * k, h = orang.getHeight() * k, x = (W - w) / 2 + dx * W, y = (H - h) / 2 + dy * H;
                c.drawBitmap(orang, null, new RectF(x, y, x + w, y + h), halus);
            } else {
                c.drawColor(Color.parseColor(warna.getText().toString().trim()));
                Rect kotak = batas(orang);
                float p = Math.min(W, H) * (2 + geser.getProgress()) / 100f;
                float k = Math.min((W - 2 * p) / kotak.width(), (H - 2 * p) / kotak.height());
                int w = Math.max(1, Math.round(kotak.width() * k)), h = Math.max(1, Math.round(kotak.height() * k));
                Bitmap crop = Bitmap.createBitmap(orang, kotak.left, kotak.top, kotak.width(), kotak.height());
                Bitmap s = Bitmap.createScaledBitmap(crop, w, h, true);
                float x = (W - w) / 2f, y = (H - h) / 2f;
                if (bayang.getSelectedItemPosition() == 0) {
                    Paint kabur = new Paint();
                    kabur.setMaskFilter(new BlurMaskFilter(W * 0.015f, BlurMaskFilter.Blur.NORMAL));
                    int[] geserAlfa = new int[2];
                    Bitmap alfa = s.extractAlpha(kabur, geserAlfa);
                    Paint hitam = new Paint();
                    hitam.setColor(0x47000000);
                    c.drawBitmap(alfa, x + geserAlfa[0], y + geserAlfa[1] + W * 0.015f, hitam);
                }
                c.drawBitmap(s, x, y, halus);
            }
            hasil = o;
            lihat.setImageBitmap(o);
        } catch (Exception e) { status.setText(e.getMessage() == null ? "Pilihan tidak valid." : e.getMessage()); }
    }

    private static Rect batas(Bitmap b) throws Exception {
        int w = b.getWidth(), h = b.getHeight(), x0 = w, y0 = h, x1 = -1, y1 = -1;
        int[] baris = new int[w];
        for (int y = 0; y < h; y++) {
            b.getPixels(baris, 0, w, 0, y, w, 1);
            for (int x = 0; x < w; x++) if ((baris[x] >>> 24) > 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = y; }
        }
        if (x1 < 0) throw new Exception("Objek tidak terdeteksi. Coba foto dengan objek yang lebih jelas.");
        return new Rect(x0, y0, x1 + 1, y1 + 1);
    }

    private void lembar() {
        if (hasil == null) { status.setText("Buat pas foto dulu."); return; }
        Bitmap s = Bitmap.createBitmap(1200, 1800, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(s);
        c.drawColor(Color.WHITE);
        Paint garis = new Paint();
        garis.setStyle(Paint.Style.STROKE);
        garis.setColor(0xFF999999);
        int w = hasil.getWidth(), h = hasil.getHeight(), gap = 24, kol = (1200 - gap) / (w + gap), bar = (1800 - gap) / (h + gap);
        int ox = (1200 - kol * w - (kol - 1) * gap) / 2, oy = (1800 - bar * h - (bar - 1) * gap) / 2;
        for (int r = 0; r < bar; r++) for (int k = 0; k < kol; k++) {
            int x = ox + k * (w + gap), y = oy + r * (h + gap);
            c.drawBitmap(hasil, x, y, null);
            c.drawRect(x, y, x + w, y + h, garis);
        }
        simpan(s, "pasfoto-lembar-4R.jpg");
    }

    private void simpan(Bitmap b, String nama) {
        if (b == null) { status.setText("Buat fotonya dulu."); return; }
        int q = 95;
        do {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.JPEG, q, o);
            keluaran = o.toByteArray();
            q -= 7;
        } while (!pas && keluaran.length > 2 * 1048576 && q > 30);
        byte[] u = keluaran; /* 300 DPI agar ukuran cetak tepat */
        if (pas && u[2] == (byte) 0xff && u[3] == (byte) 0xe0 && u[6] == 0x4a) { u[13] = 1; u[14] = 1; u[15] = 44; u[16] = 1; u[17] = 44; }
        act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/jpeg").putExtra(Intent.EXTRA_TITLE, nama), SIMPAN);
    }

    private TextView teks(String t) { TextView v = new TextView(act); v.setText(t); v.setTextColor(-1); root.addView(v); return v; }
    private Spinner pilih(String... o) { Spinner s = new Spinner(act); s.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, o)); root.addView(s); return s; }
    private void tombol(String t, Runnable a) { Button b = new Button(act); b.setText(t); b.setOnClickListener(v -> a.run()); root.addView(b); }
}
