package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.*;
import android.media.*;
import android.net.Uri;
import android.os.Build;
import android.text.InputFilter;
import android.text.InputType;
import android.view.*;
import android.widget.*;
import androidx.media3.common.Effect;
import androidx.media3.common.MediaItem;
import androidx.media3.effect.Presentation;
import androidx.media3.transformer.EditedMediaItem;
import androidx.media3.transformer.Effects;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/* Transisi, Template PPT, Video ke Foto Live versi native. */
final class NativeKarya extends NativeMedia {
    static final List<String> IDS = Arrays.asList("transisi-video", "template-ppt", "video-ke-foto-live");

    static void pasang(Activity act, LinearLayout root, String id) { aktif = new NativeKarya(act, root, id); }

    private NativeKarya(Activity a, LinearLayout root, String id) { super(a, root, id); }

    /* Dipanggil dari konstruktor induk: field di kelas ini sengaja tanpa nilai awal. */
    @Override void susun() {
        switch (id) {
            case "transisi-video": transisi(); break;
            case "template-ppt": ppt(); break;
            default: fotoLive();
        }
    }

    @Override void terpilih(Uri u) {
        if (id.equals("transisi-video")) { muat(slot, u); return; }
        super.terpilih(u);
        siapkanSampul();
    }

    private void buka(String... tipe) {
        if (sibuk) return;
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION).setType(tipe.length == 1 ? tipe[0] : "*/*");
        if (tipe.length > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, tipe);
        act.startActivityForResult(i, PILIH);
    }

    private static Bitmap frame(MediaMetadataRetriever r, long us, int sisi) {
        return Build.VERSION.SDK_INT >= 27
                ? r.getScaledFrameAtTime(us, MediaMetadataRetriever.OPTION_CLOSEST, sisi, sisi)
                : r.getFrameAtTime(us, MediaMetadataRetriever.OPTION_CLOSEST);
    }

    /* ====================== Transisi ====================== */
    private static final class Bahan {
        Uri uri;
        boolean video;
        Bitmap gambar;
        List<Bitmap> pratinjau;
        long ms;
    }

    private Bahan[] bahan;
    private int slot;
    private int[] efek, ukuranKanvas, durasi;
    private Kanvas kanvas;

    private int lebar() { return ukuranKanvas[0] == 2 ? 1280 : 720; }
    private int tinggi() { return ukuranKanvas[0] == 0 ? 1280 : 720; }
    private int detikDurasi() { return new int[]{2, 3, 4, 6}[durasi[0]]; }

    private void transisi() {
        bahan = new Bahan[2];
        for (int i = 0; i < 2; i++) {
            int n = i;
            tombol(box, i == 0 ? "Foto / video pertama" : "Foto / video kedua", () -> {
                slot = n;
                buka("image/png", "image/jpeg", "image/webp", "video/mp4", "video/webm", "video/quicktime");
            });
        }
        efek = pilihan("Transisi", new String[]{"Pudar", "Geser", "Sapu", "Lingkaran", "Zoom", "Lewat hitam"}, 0);
        ukuranKanvas = pilihan("Ukuran", new String[]{"9:16", "1:1", "16:9"}, 0);
        durasi = pilihan("Durasi", new String[]{"2 detik", "3 detik", "4 detik", "6 detik"}, 1);
        kanvas = new Kanvas(act);
        box.addView(kanvas);
        TextView catatan = new TextView(act);
        catatan.setText("Klip dipakai dari awal, tanpa suara.");
        box.addView(catatan);
        proses = tombol(box, "Unduh video", this::buatTransisi);
    }

    private void muat(int n, Uri u) {
        String tipe = act.getContentResolver().getType(u);
        boolean video = tipe != null && tipe.startsWith("video");
        jalankan(v -> {
            lapor(v, "Membaca berkas…", 0);
            Bahan b = new Bahan();
            b.uri = u;
            b.video = video;
            if (video) {
                MediaMetadataRetriever r = new MediaMetadataRetriever();
                try {
                    r.setDataSource(act, u);
                    b.ms = Math.max(1, info(r).ms);
                    b.pratinjau = new ArrayList<>();
                    /* cuplikan kecil 8 fps agar pratinjau tetap lancar */
                    int jumlah = (int) Math.max(1, Math.min(48, b.ms * 8 / 1000));
                    for (int i = 0; i < jumlah; i++) {
                        cek(v);
                        Bitmap f = frame(r, i * 125000L, 360);
                        if (f == null) continue;
                        float k = Math.min(1f, 360f / Math.max(f.getWidth(), f.getHeight()));
                        if (k < 1) f = Bitmap.createScaledBitmap(f, Math.max(1, (int) (f.getWidth() * k)), Math.max(1, (int) (f.getHeight() * k)), true);
                        b.pratinjau.add(f.copy(Bitmap.Config.RGB_565, false));
                        lapor(v, "Membaca berkas…", (i + 1.0) / jumlah);
                    }
                } finally { lepas(r); }
                if (b.pratinjau.isEmpty()) throw new Exception("Berkas tidak bisa dibaca di perangkat ini.");
            } else {
                b.gambar = muatGambar(u, 1920, new int[2]);
                if (b.gambar == null) throw new Exception("Berkas tidak bisa dibaca di perangkat ini.");
            }
            ui(v, () -> { bahan[n] = b; atur(false); status.setText(""); });
        });
    }

    private static final class Pelukis {
        final Paint p = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG);
        final Path bulat = new Path();
        final RectF r = new RectF();

        /* isi penuh bingkai (cover), dipotong di tepi bingkai */
        void taruh(Canvas c, Bitmap m, int w, int h, int alpha, int nomor) {
            c.save();
            c.clipRect(0, 0, w, h);
            if (m == null) {
                c.drawColor(nomor == 1 ? 0xFF374151 : 0xFF6B7280);
                p.setColor(Color.WHITE);
                p.setTextSize(40);
                p.setTextAlign(Paint.Align.CENTER);
                p.setFakeBoldText(true);
                c.drawText("Pilih berkas " + nomor, w / 2f, h / 2f, p);
            } else {
                float k = Math.max(w / (float) m.getWidth(), h / (float) m.getHeight());
                float mw = m.getWidth() * k, mh = m.getHeight() * k;
                r.set((w - mw) / 2, (h - mh) / 2, (w + mw) / 2, (h + mh) / 2);
                p.setColor(Color.BLACK);
                p.setAlpha(alpha);
                c.drawBitmap(m, null, r, p);
            }
            c.restore();
        }

        void lukis(Canvas c, Bitmap a, Bitmap b, int fx, float waktuRelatif, int w, int h) {
            float q = Math.min(1, Math.max(0, (waktuRelatif - .3f) / .4f));
            c.drawColor(Color.BLACK);
            if (q <= 0) { taruh(c, a, w, h, 255, 1); return; }
            if (q >= 1) { taruh(c, b, w, h, 255, 2); return; }
            if (fx == 5) {
                taruh(c, q < .5f ? a : b, w, h, 255, q < .5f ? 1 : 2);
                c.drawColor(Color.argb((int) (255 * (1 - Math.abs(q - .5f) * 2)), 0, 0, 0));
                return;
            }
            if (fx == 1) {
                c.save();
                c.translate(-w * q, 0);
                taruh(c, a, w, h, 255, 1);
                c.translate(w, 0);
                taruh(c, b, w, h, 255, 2);
                c.restore();
                return;
            }
            taruh(c, a, w, h, 255, 1);
            c.save();
            int alpha = 255;
            if (fx == 0) alpha = (int) (q * 255);
            else if (fx == 4) { alpha = (int) (q * 255); c.scale(2 - q, 2 - q, w / 2f, h / 2f); }
            else if (fx == 2) c.clipRect(0, 0, w * q, h);
            else {
                bulat.reset();
                bulat.addCircle(w / 2f, h / 2f, (float) Math.hypot(w, h) / 2 * q, Path.Direction.CW);
                c.clipPath(bulat);
            }
            taruh(c, b, w, h, alpha, 2);
            c.restore();
        }
    }

    private Bitmap cuplikan(Bahan b, long ms) {
        if (b == null) return null;
        if (!b.video) return b.gambar;
        return b.pratinjau.get((int) Math.min(b.pratinjau.size() - 1, (ms % b.ms) / 125));
    }

    private final class Kanvas extends View {
        private final Pelukis pelukis = new Pelukis();
        private int bentuk;

        Kanvas(Context c) { super(c); }

        @Override protected void onMeasure(int a, int b) {
            int w = MeasureSpec.getSize(a);
            setMeasuredDimension(w, (int) Math.min(RxUi.dp(getContext(), 360), w * tinggi() / (float) lebar()));
        }

        @Override protected void onDraw(Canvas c) {
            int w = lebar(), h = tinggi(), d = detikDurasi() * 1000;
            if (bentuk != ukuranKanvas[0]) { bentuk = ukuranKanvas[0]; post(this::requestLayout); }
            float k = Math.min(getWidth() / (float) w, getHeight() / (float) h);
            c.translate((getWidth() - w * k) / 2, (getHeight() - h * k) / 2);
            c.scale(k, k);
            c.clipRect(0, 0, w, h);
            long t = android.os.SystemClock.uptimeMillis() % d;
            pelukis.lukis(c, cuplikan(bahan[0], t), cuplikan(bahan[1], t), efek[0], t / (float) d, w, h);
            postInvalidateDelayed(sibuk ? 500 : 33); // diperlambat saat memproses agar encoder lebih cepat
        }

        @Override protected void onSizeChanged(int a, int b, int c, int d) { invalidate(); }
    }

    private void buatTransisi() {
        if (bahan[0] == null || bahan[1] == null) { status.setText("Pilih dua berkas dulu."); return; }
        Bahan a = bahan[0], b = bahan[1];
        int fx = efek[0], w = lebar(), h = tinggi(), dur = detikDurasi();
        jalankan(v -> {
            File out = new File(folder(), "transisi.mp4");
            encode(v, out, a, b, fx, w, h, dur);
            ui(v, () -> {
                atur(false);
                status.setText("Selesai: " + besar(out.length()));
                putar(out, null);
                tombol(keluaranBox, "Simpan MP4", () -> simpan(out, "video/mp4", "transisi.mp4"));
            });
        });
    }

    private void encode(int v, File out, Bahan a, Bahan b, int fx, int w, int h, int dur) throws Exception {
        MediaFormat m = MediaFormat.createVideoFormat("video/avc", w, h);
        m.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
        m.setInteger(MediaFormat.KEY_BIT_RATE, 6000000);
        m.setInteger(MediaFormat.KEY_FRAME_RATE, 30);
        m.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1);
        MediaMetadataRetriever[] r = new MediaMetadataRetriever[2];
        Bahan[] dua = {a, b};
        Bitmap[] kini = {a.gambar, b.gambar};
        MediaCodec enc = null;
        MediaMuxer mux = null;
        Surface s = null;
        try {
            for (int i = 0; i < 2; i++) if (dua[i].video) {
                r[i] = new MediaMetadataRetriever();
                r[i].setDataSource(act, dua[i].uri);
            }
            enc = MediaCodec.createEncoderByType("video/avc");
            enc.configure(m, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
            s = enc.createInputSurface();
            enc.start();
            mux = new MediaMuxer(out.getPath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
            Pelukis pelukis = new Pelukis();
            int n = dur * 30, trek = -1, keluar = 0, tunggu = 0;
            for (int i = 0; i <= n; i++) {
                cek(v);
                if (i < n) {
                    float rel = i / (float) n;
                    for (int j = 0; j < 2; j++) {
                        /* hanya dekode klip yang sedang terlihat */
                        if (r[j] == null || (j == 0 ? rel >= .7f : rel <= .3f)) continue;
                        Bitmap f = frame(r[j], (i * 1000000L / 30) % (dua[j].ms * 1000), Math.max(w, h));
                        if (f != null) kini[j] = f;
                    }
                    Canvas c = s.lockHardwareCanvas();
                    pelukis.lukis(c, kini[0], kini[1], fx, rel, w, h);
                    s.unlockCanvasAndPost(c);
                    lapor(v, "Membuat video… biarkan layar tetap terbuka.", i / (double) n);
                } else enc.signalEndOfInputStream();
                while (true) {
                    int x = enc.dequeueOutputBuffer(bi, 10000);
                    if (x == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                        trek = mux.addTrack(enc.getOutputFormat());
                        mux.start();
                    } else if (x >= 0) {
                        if (bi.size > 0 && (bi.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) {
                            bi.presentationTimeUs = keluar++ * 1000000L / 30;
                            mux.writeSampleData(trek, enc.getOutputBuffer(x), bi);
                        }
                        enc.releaseOutputBuffer(x, false);
                        if ((bi.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break;
                    } else if (i < n) break;
                    else if (++tunggu > 500) throw new Exception("Encoder video tidak merespons.");
                }
            }
            mux.stop();
        } finally {
            if (enc != null) enc.release();
            if (mux != null) mux.release();
            if (s != null) s.release();
            for (MediaMetadataRetriever x : r) if (x != null) lepas(x);
        }
    }

    /* ====================== Template PPT ====================== */
    private EditText kerangka;

    private EditText isian(String label, int tipe, String awal) {
        TextView t = new TextView(act);
        t.setText(label);
        box.addView(t);
        EditText e = new EditText(act);
        e.setInputType(tipe);
        e.setText(awal);
        box.addView(e);
        return e;
    }

    private void ppt() {
        EditText topik = isian("Topik", InputType.TYPE_CLASS_TEXT, "");
        topik.setFilters(new InputFilter[]{new InputFilter.LengthFilter(500)});
        EditText jumlah = angka("Jumlah slide", "7");
        int[] tema = pilihan("Tema", new String[]{"Terang", "Gelap", "Hangat", "Hijau"}, 0);
        String[][] warna = {{"FFFFFF", "1F2937", "2563EB"}, {"111827", "F9FAFB", "38BDF8"}, {"FFF7ED", "431407", "EA580C"}, {"ECFDF5", "064E3B", "059669"}};
        proses = tombol(box, "Buat kerangka dengan AI", () -> {
            String t = topik.getText().toString().trim();
            int n = (int) Math.min(12, Math.max(3, baca(jumlah, 7)));
            if (t.isEmpty()) { status.setText("Isi topik dulu."); return; }
            jalankan(v -> mintaKerangka(v, t, n));
        });
        kerangka = isian("Kerangka (bisa diedit): \"# Judul slide\", lalu \"- poin\"",
                InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE, "");
        kerangka.setMinLines(12);
        kerangka.setMaxLines(16);
        kerangka.setGravity(Gravity.TOP);
        LinearLayout bawah = kolom();
        box.addView(bawah);
        tombol(bawah, "Unduh PPTX", () -> {
            List<RxBerkas.Slide> s = RxBerkas.kerangka(kerangka.getText().toString());
            if (s.isEmpty()) { status.setText("Kerangka masih kosong. Awali judul slide dengan #."); return; }
            File f = new File(folder(), "presentasi.pptx");
            String[] w = warna[tema[0]];
            try (OutputStream o = new FileOutputStream(f)) { RxBerkas.pptx(o, s, w[0], w[1], w[2]); }
            catch (IOException e) { status.setText("Gagal membuat PPTX."); return; }
            simpan(f, "application/vnd.openxmlformats-officedocument.presentationml.presentation", "presentasi.pptx");
        });
    }

    private void mintaKerangka(int v, String topik, int n) throws Exception {
        lapor(v, "AI sedang menyusun slide…", 0);
        String token = RxSupabase.token(act);
        if (token == null) throw new Exception("Masuk ke akun Rixalys dulu untuk memakai fitur AI.");
        HttpURLConnection h = (HttpURLConnection) new URL(API + "/api/design").openConnection();
        try {
            h.setConnectTimeout(15000);
            h.setReadTimeout(65000);
            h.setDoOutput(true);
            h.setRequestProperty("Authorization", "Bearer " + token);
            h.setRequestProperty("Content-Type", "application/json");
            try (OutputStream o = h.getOutputStream()) {
                o.write(new JSONObject().put("op", "ppt").put("topic", topik).put("slides", n).toString().getBytes(StandardCharsets.UTF_8));
            }
            boolean ok = h.getResponseCode() < 400;
            ByteArrayOutputStream isi = new ByteArrayOutputStream();
            try (InputStream in = ok ? h.getInputStream() : h.getErrorStream()) {
                byte[] b = new byte[8192];
                if (in != null) for (int k; (k = in.read(b)) > 0; ) isi.write(b, 0, k);
            }
            JSONObject j;
            try { j = new JSONObject(isi.toString("UTF-8")); } catch (Exception e) { j = new JSONObject(); }
            if (!ok) throw new Exception(j.optString("error", "Permintaan ditolak server."));
            JSONArray s = j.getJSONArray("slides");
            StringBuilder t = new StringBuilder();
            for (int i = 0; i < s.length(); i++) {
                JSONObject x = s.getJSONObject(i);
                if (i > 0) t.append("\n\n");
                t.append("# ").append(x.optString("title"));
                JSONArray p = x.optJSONArray("points");
                if (p != null) for (int k = 0; k < p.length(); k++) t.append("\n- ").append(p.optString(k));
            }
            ui(v, () -> {
                atur(false);
                kerangka.setText(t);
                status.setText("Kerangka siap. Periksa isinya sebelum diunduh.");
            });
        } finally { h.disconnect(); }
    }

    /* ====================== Video ke Foto Live ====================== */
    private SeekBar geser;
    private ImageView sampul;
    private TextView titik;
    private MediaMetadataRetriever pengintip;
    private long totalMs;
    private int[] panjang;
    private int permintaan;

    private void fotoLive() {
        tombol(box, "Pilih video", () -> buka("video/*"));
        sampul = new ImageView(act);
        sampul.setAdjustViewBounds(true);
        sampul.setMaxHeight((int) RxUi.dp(act, 300));
        box.addView(sampul);
        titik = new TextView(act);
        titik.setText("Titik foto sampul: 0.0 dtk");
        box.addView(titik);
        geser = new SeekBar(act);
        box.addView(geser);
        geser.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar s, int p, boolean dariPengguna) {
                titik.setText("Titik foto sampul: " + String.format(Locale.US, "%.1f", p * .05) + " dtk");
            }
            public void onStartTrackingTouch(SeekBar s) { }
            public void onStopTrackingTouch(SeekBar s) { intip(); }
        });
        panjang = pilihan("Durasi klip (detik)", new String[]{"1,5", "2", "3", "4", "5"}, 0);
        proses = tombol(box, "Buat Foto Live", () -> {
            double mid = geser.getProgress() * .05, dur = new double[]{1.5, 2, 3, 4, 5}[panjang[0]];
            mulai(v -> buatLive(v, mid, dur));
        });
        TextView catatan = new TextView(act);
        catatan.setText("Resolusi dan suara video asli dipertahankan. Motion Photo (.jpg) bergerak di Google Foto, Galeri Samsung, dan Android lain yang mendukung.");
        box.addView(catatan);
    }

    private void siapkanSampul() {
        if (pengintip != null) synchronized (pengintip) { lepas(pengintip); }
        pengintip = new MediaMetadataRetriever();
        try {
            pengintip.setDataSource(act, uri);
            totalMs = info(pengintip).ms;
            geser.setMax((int) (totalMs / 50));
            geser.setProgress(geser.getMax() / 2);
            intip();
        } catch (Exception e) { status.setText("Video tidak bisa dibaca."); }
    }

    /* pratinjau kecil di thread terpisah; hanya permintaan terakhir yang ditampilkan */
    private void intip() {
        MediaMetadataRetriever r = pengintip;
        if (r == null) return;
        long us = Math.min(geser.getProgress() * 50L, Math.max(0, totalMs - 10)) * 1000;
        int n = ++permintaan;
        new Thread(() -> {
            try {
                Bitmap b;
                synchronized (r) { b = frame(r, us, 720); }
                utama.post(() -> { if (n == permintaan) sampul.setImageBitmap(b); });
            } catch (Exception ignored) { }
        }).start();
    }

    private void buatLive(int v, double mid, double dur) throws Exception {
        lapor(v, "Memproses…", 0);
        MediaMetadataRetriever r = new MediaMetadataRetriever();
        byte[] jpg;
        Info in;
        double tengah, awal, akhir;
        try {
            r.setDataSource(act, uri);
            in = info(r);
            double total = in.ms / 1000.0;
            if (total <= 0 || in.w <= 0) throw new Exception("Video tidak bisa dibaca.");
            tengah = Math.min(Math.max(0, mid), Math.max(0, total - .01));
            awal = Math.max(0, tengah - dur / 2);
            akhir = Math.min(total, awal + dur);
            awal = Math.max(0, akhir - dur);
            Bitmap b = r.getFrameAtTime((long) (tengah * 1e6), MediaMetadataRetriever.OPTION_CLOSEST);
            if (b == null) throw new Exception("Gagal membaca frame video.");
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.JPEG, 95, o);
            jpg = o.toByteArray();
        } finally { lepas(r); }
        File foto = new File(folder(), "sampul.jpg"), klip = new File(folder(), "klip.mp4");
        try (OutputStream o = new FileOutputStream(foto)) { o.write(jpg); }

        double skala = Math.min(1, 1920.0 / Math.max(in.w, in.h));
        int w = Math.max(2, (int) Math.round(in.w * skala / 2) * 2), h = Math.max(2, (int) Math.round(in.h * skala / 2) * 2);
        int bps = (int) Math.min(24e6, Math.max(6e6, w * h * 30 * .12));
        long dariMs = (long) (awal * 1000), sampaiMs = (long) (akhir * 1000), us = Math.round((tengah - awal) * 1e6);
        ui(v, () -> {
            MediaItem potong = new MediaItem.Builder().setUri(uri).setClippingConfiguration(
                    new MediaItem.ClippingConfiguration.Builder().setStartPositionMs(dariMs).setEndPositionMs(sampaiMs).build()).build();
            Effect ukur = Presentation.createForWidthAndHeight(w, h, Presentation.LAYOUT_SCALE_TO_FIT);
            EditedMediaItem item = new EditedMediaItem.Builder(potong)
                    .setEffects(new Effects(Collections.emptyList(), Collections.singletonList(ukur))).build();
            ekspor(v, item, bps, klip, () -> KERJA.execute(() -> {
                try { bungkus(v, jpg, foto, klip, us, in, (sampaiMs - dariMs) / 1000.0); }
                catch (Exception e) { gagal(v, "Gagal menyusun Motion Photo."); }
            }));
        });
    }

    private void bungkus(int v, byte[] jpg, File foto, File klip, long us, Info in, double detik) throws IOException {
        File motion = new File(folder(), "motion.jpg"), zip = new File(folder(), "live.zip");
        try (OutputStream o = new BufferedOutputStream(new FileOutputStream(motion))) { RxBerkas.motionPhoto(jpg, klip, us, o); }
        String d = dasar();
        try (ZipOutputStream z = new ZipOutputStream(new BufferedOutputStream(new FileOutputStream(zip)))) {
            String[] nama = {d + "-sampul.jpg", d + "-klip.mp4", "MVIMG_" + d + ".jpg"};
            File[] isi = {foto, klip, motion};
            byte[] b = new byte[65536];
            for (int i = 0; i < 3; i++) {
                z.putNextEntry(new ZipEntry(nama[i]));
                try (InputStream s = new FileInputStream(isi[i])) { for (int n; (n = s.read(b)) > 0; ) z.write(b, 0, n); }
                z.closeEntry();
            }
        }
        ui(v, () -> {
            atur(false);
            status.setText("Selesai. Foto sampul " + in.w + "×" + in.h + " & klip " + String.format(Locale.US, "%.1f", detik) + " dtk siap diunduh.");
            putar(klip, null);
            video.setOnPreparedListener(p -> { p.setLooping(true); p.start(); });
            tombol(keluaranBox, "Unduh Motion Photo (Android)", () -> simpan(motion, "image/jpeg", "MVIMG_" + d + ".jpg"));
            tombol(keluaranBox, "Unduh foto sampul (JPG)", () -> simpan(foto, "image/jpeg", d + "-sampul.jpg"));
            tombol(keluaranBox, "Unduh klip", () -> simpan(klip, "video/mp4", d + "-klip.mp4"));
            tombol(keluaranBox, "Unduh ZIP (semua)", () -> simpan(zip, "application/zip", d + "-foto-live.zip"));
        });
    }
}
