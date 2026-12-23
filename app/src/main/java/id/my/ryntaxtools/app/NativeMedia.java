package id.my.ryntaxtools.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.*;
import android.database.Cursor;
import android.graphics.*;
import android.graphics.drawable.Animatable;
import android.graphics.drawable.Drawable;
import android.media.*;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.*;
import android.widget.*;
import androidx.media3.common.Effect;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.effect.Presentation;
import androidx.media3.transformer.*;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.ShortBuffer;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/* Video to GIF, Kompres Video, Gambar ke SVG, Subtitle Generator versi native. */
class NativeMedia {
    static final List<String> IDS = Arrays.asList("video-to-gif", "kompres-video", "gambar-ke-svg", "subtitle-generator");
    static final int PILIH = 7501, SIMPAN = 7502, LAJU = 16000, POTONG = 120;
    private static final long MAKS = 500 * 1048576L;
    static final String API = "https://www.ryntaxtools.my.id";
    static final ExecutorService KERJA = Executors.newSingleThreadExecutor();
    static NativeMedia aktif;

    final Activity act;
    final String id;
    final LinearLayout box, keluaranBox;
    final TextView status;
    final ProgressBar bar;
    final Handler utama = new Handler(Looper.getMainLooper());
    Button proses;
    Uri uri;
    String nama = "file", mime = "";
    long ukuran;
    volatile int versi;
    volatile boolean sibuk;
    private File hasil, simpanDari;
    Transformer transformer;
    VideoView video;
    Runnable detak;

    interface Tugas { void jalan(int v) throws Exception; }
    private static final class Batal extends RuntimeException { }

    static void pasang(Activity act, LinearLayout root, String id) { aktif = new NativeMedia(act, root, id); }

    NativeMedia(Activity a, LinearLayout root, String id) {
        act = a; this.id = id;
        box = kolom(); root.addView(box); RxGaya.pasang(box);
        File[] lama = folder().listFiles();
        if (lama != null) for (File f : lama) f.delete();

        status = new TextView(a);
        bar = new ProgressBar(a, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(1000);
        bar.setVisibility(View.GONE);
        keluaranBox = kolom();
        susun();
        box.addView(bar);
        box.addView(status);
        box.addView(keluaranBox);
        RxGaya.pasang(keluaranBox);

        box.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
            public void onViewAttachedToWindow(View v) { }
            public void onViewDetachedFromWindow(View v) {
                versi++;
                sibuk = false;
                if (transformer != null) { transformer.cancel(); transformer = null; }
                utama.removeCallbacksAndMessages(null);
                if (video != null) video.stopPlayback();
            }
        });
    }

    void susun() {
        tombol(box, id.equals("gambar-ke-svg") ? "Pilih gambar" : id.equals("subtitle-generator") ? "Pilih video atau audio" : "Pilih video", this::pilih);
        switch (id) {
            case "video-to-gif": gif(); break;
            case "kompres-video": kompres(); break;
            case "gambar-ke-svg": svg(); break;
            default: subtitle();
        }
    }

    /* ---------- UI bersama ---------- */
    LinearLayout kolom() {
        LinearLayout l = new LinearLayout(act);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    Button tombol(ViewGroup g, String t, Runnable r) {
        Button b = new Button(act);
        b.setText(t);
        b.setOnClickListener(v -> r.run());
        g.addView(b);
        return b;
    }

    EditText angka(String label, String awal) {
        TextView t = new TextView(act);
        t.setText(label);
        box.addView(t);
        EditText e = new EditText(act);
        e.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        e.setText(awal);
        box.addView(e);
        return e;
    }

    int[] pilihan(String label, String[] isi, int awal) {
        final int[] n = {awal};
        Button b = new Button(act);
        b.setText(label + ": " + isi[awal]);
        /* bungkus sendiri supaya tidak dianggap tombol utama */
        box.addView(b);
        b.setOnClickListener(v -> new AlertDialog.Builder(act).setItems(isi, (d, i) -> { n[0] = i; b.setText(label + ": " + isi[i]); }).show());
        return n;
    }

    static double baca(EditText e, double cadangan) {
        try { return Double.parseDouble(e.getText().toString().trim().replace(',', '.')); }
        catch (NumberFormatException x) { return cadangan; }
    }

    static String besar(long b) {
        return b >= 1048576 ? String.format(Locale.US, "%.1f MB", b / 1048576.0) : (b + 1023) / 1024 + " KB";
    }

    String dasar() {
        int i = nama.lastIndexOf('.');
        return i > 0 ? nama.substring(0, i) : nama;
    }

    File folder() {
        File f = new File(act.getCacheDir(), "rx_media");
        f.mkdirs();
        return f;
    }

    private void pilih() {
        if (sibuk) return;
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION);
        if (id.equals("subtitle-generator")) i.setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"video/*", "audio/*"});
        else i.setType(id.equals("gambar-ke-svg") ? "image/*" : "video/*");
        act.startActivityForResult(i, PILIH);
    }

    void simpan(File f, String tipe, String judul) {
        simpanDari = f;
        act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(tipe).putExtra(Intent.EXTRA_TITLE, judul).addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION), SIMPAN);
    }

    static void terima(int req, int res, Intent d) {
        NativeMedia m = aktif;
        if ((req != PILIH && req != SIMPAN) || res != Activity.RESULT_OK || d == null || d.getData() == null || m == null) return;
        if (req == PILIH) m.terpilih(d.getData());
        else {
            Uri tujuan = d.getData();
            File asal = m.simpanDari;
            new Thread(() -> {
                String pesan = "Tersimpan.";
                try (InputStream in = new FileInputStream(asal); OutputStream o = m.act.getContentResolver().openOutputStream(tujuan)) {
                    byte[] b = new byte[65536];
                    for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
                } catch (Exception e) { pesan = "Gagal menyimpan file."; }
                String t = pesan;
                m.act.runOnUiThread(() -> m.status.setText(t));
            }).start();
        }
    }

    void terpilih(Uri u) {
        uri = u;
        ukuran = 0;
        mime = act.getContentResolver().getType(u) == null ? "" : act.getContentResolver().getType(u);
        try (Cursor c = act.getContentResolver().query(u, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int n = c.getColumnIndex(OpenableColumns.DISPLAY_NAME), s = c.getColumnIndex(OpenableColumns.SIZE);
                if (n >= 0) nama = c.getString(n);
                if (s >= 0) ukuran = c.getLong(s);
            }
        } catch (Exception ignored) { }
        keluaranBox.removeAllViews();
        status.setText(nama + (ukuran > 0 ? " · " + besar(ukuran) : ""));
    }

    void mulai(Tugas t) {
        if (uri == null) { status.setText("Pilih file dulu."); return; }
        if (ukuran > MAKS) { status.setText("Maksimal 500 MB agar perangkat tidak kehabisan memori."); return; }
        jalankan(t);
    }

    void jalankan(Tugas t) {
        if (sibuk) return;
        int v = ++versi;
        keluaranBox.removeAllViews();
        atur(true);
        KERJA.execute(() -> {
            try { t.jalan(v); }
            catch (Batal ignored) { }
            catch (IOException e) { gagal(v, "Gagal membaca file atau terhubung ke server."); }
            catch (OutOfMemoryError e) { gagal(v, "Memori tidak cukup. Coba file atau ukuran yang lebih kecil."); }
            catch (Exception e) { gagal(v, e.getMessage() != null ? e.getMessage() : "Terjadi kesalahan."); }
        });
    }

    void atur(boolean kerja) {
        sibuk = kerja;
        proses.setEnabled(!kerja);
        box.setKeepScreenOn(kerja);
        bar.setVisibility(kerja ? View.VISIBLE : View.GONE);
        if (kerja) bar.setProgress(0);
    }

    void cek(int v) { if (v != versi) throw new Batal(); }

    void ui(int v, Runnable r) { utama.post(() -> { if (v == versi) r.run(); }); }

    void lapor(int v, String t, double p) { ui(v, () -> { status.setText(t); bar.setProgress((int) (p * 1000)); }); }

    void gagal(int v, String t) { ui(v, () -> { atur(false); status.setText(t); }); }

    void putar(File f, Uri u) {
        video = new VideoView(act);
        keluaranBox.addView(video, new LinearLayout.LayoutParams(-1, (int) RxUi.dp(act, 240)));
        MediaController mc = new MediaController(act);
        mc.setAnchorView(video);
        video.setMediaController(mc);
        if (f != null) video.setVideoPath(f.getAbsolutePath()); else video.setVideoURI(u);
        video.seekTo(1);
    }

    /* ---------- info video ---------- */
    static final class Info { int w, h; long ms; }

    static Info info(MediaMetadataRetriever r) {
        Info i = new Info();
        i.w = (int) meta(r, MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH);
        i.h = (int) meta(r, MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT);
        long putaran = meta(r, MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION);
        if (putaran == 90 || putaran == 270) { int t = i.w; i.w = i.h; i.h = t; }
        i.ms = meta(r, MediaMetadataRetriever.METADATA_KEY_DURATION);
        return i;
    }

    private static long meta(MediaMetadataRetriever r, int k) {
        try { return Long.parseLong(r.extractMetadata(k)); } catch (Exception e) { return 0; }
    }

    static void lepas(MediaMetadataRetriever r) { try { r.release(); } catch (Exception ignored) { } }

    /* ---------- Video to GIF ---------- */
    private void gif() {
        EditText awal = angka("Mulai (detik)", "0"), lama = angka("Durasi (maks 15)", "5");
        int[] lebar = pilihan("Lebar", new String[]{"240 px", "320 px", "480 px"}, 1);
        int[] fps = pilihan("Kelancaran", new String[]{"5 fps", "10 fps", "15 fps"}, 1);
        proses = tombol(box, "Buat GIF", () -> {
            double s = Math.max(0, baca(awal, 0)), d = baca(lama, 5);
            int w = new int[]{240, 320, 480}[lebar[0]], f = new int[]{5, 10, 15}[fps[0]];
            mulai(v -> buatGif(v, s, d <= 0 ? 5 : d, w, f));
        });
    }

    private void buatGif(int v, double mulaiDtk, double durasi, int lebar, int fps) throws Exception {
        MediaMetadataRetriever r = new MediaMetadataRetriever();
        File mentah = new File(folder(), "frame.raw"), out = new File(folder(), "hasil.gif");
        try {
            lapor(v, "Membuka video…", 0);
            r.setDataSource(act, uri);
            Info in = info(r);
            if (in.w <= 0 || in.h <= 0) throw new Exception("Video ini tidak bisa diputar di perangkat. Coba MP4 atau WebM.");
            double total = in.ms > 0 ? in.ms / 1000.0 : 3600;
            if (mulaiDtk >= total) throw new Exception("Waktu mulai melewati durasi video.");
            double dur = Math.min(Math.min(15, Math.max(.5, durasi)), total - mulaiDtk);
            int w = Math.min(lebar, in.w), h = Math.max(1, Math.round(w * in.h / (float) in.w));
            int jumlah = Math.max(1, (int) Math.round(dur * fps));
            long langkah = Math.max(1, (long) jumlah * w * h / 40000), n = 0;
            int[] sampel = new int[(int) ((long) jumlah * w * h / langkah) + 1], px = new int[w * h];
            int ns = 0;
            byte[] baris = new byte[w * h * 2];
            Bitmap terakhir = null;
            /* frame disimpan di file (2 byte/piksel) supaya memori tetap kecil */
            try (OutputStream o = new BufferedOutputStream(new FileOutputStream(mentah), 1 << 16)) {
                for (int i = 0; i < jumlah; i++) {
                    cek(v);
                    long us = (long) (Math.min(total - .01, mulaiDtk + i / (double) fps) * 1e6);
                    Bitmap b = Build.VERSION.SDK_INT >= 27
                            ? r.getScaledFrameAtTime(us, MediaMetadataRetriever.OPTION_CLOSEST, Math.max(w, h), Math.max(w, h))
                            : r.getFrameAtTime(us, MediaMetadataRetriever.OPTION_CLOSEST);
                    if (b == null) b = terakhir;
                    if (b == null) throw new Exception("Gagal membaca frame video.");
                    terakhir = b;
                    Bitmap k = Bitmap.createScaledBitmap(b, w, h, true);
                    k.getPixels(px, 0, w, 0, 0, w, h);
                    for (int j = 0; j < px.length; j++, n++) {
                        if (n % langkah == 0 && ns < sampel.length) sampel[ns++] = px[j] & 0xFFFFFF;
                        char c = RxOlah.kunci(px[j]);
                        baris[j * 2] = (byte) (c >> 8);
                        baris[j * 2 + 1] = (byte) c;
                    }
                    o.write(baris);
                    lapor(v, "Mengambil frame " + (i + 1) + "/" + jumlah, i * .5 / jumlah);
                }
            }
            char[] frame = new char[w * h];
            try (DataInputStream baca = new DataInputStream(new BufferedInputStream(new FileInputStream(mentah), 1 << 16));
                 OutputStream o = new BufferedOutputStream(new FileOutputStream(out), 1 << 16)) {
                RxOlah.Gif g = new RxOlah.Gif(o, w, h, Math.round(100f / fps), RxOlah.palet(sampel, ns, 256));
                for (int i = 0; i < jumlah; i++) {
                    cek(v);
                    baca.readFully(baris);
                    for (int j = 0; j < frame.length; j++) frame[j] = (char) ((baris[j * 2] & 255) << 8 | (baris[j * 2 + 1] & 255));
                    g.frame(frame);
                    lapor(v, "Menyusun GIF…", .5 + (i + 1) * .5 / jumlah);
                }
                g.tutup();
            }
            Drawable gambar = Build.VERSION.SDK_INT >= 28 ? ImageDecoder.decodeDrawable(ImageDecoder.createSource(out)) : null;
            ui(v, () -> {
                atur(false);
                hasil = out;
                status.setText("Selesai: " + besar(out.length()) + " (" + w + "×" + h + ")");
                if (gambar != null) {
                    ImageView iv = new ImageView(act);
                    iv.setAdjustViewBounds(true);
                    iv.setImageDrawable(gambar);
                    keluaranBox.addView(iv);
                    if (gambar instanceof Animatable) ((Animatable) gambar).start();
                } else keluaranBox.addView(new Gerak(act, out.getAbsolutePath()), new LinearLayout.LayoutParams(-1, h * 2));
                tombol(keluaranBox, "Unduh GIF", () -> simpan(hasil, "image/gif", dasar() + ".gif"));
            });
        } finally {
            lepas(r);
            mentah.delete();
        }
    }

    /* pratinjau GIF untuk Android di bawah 9 */
    private static final class Gerak extends View {
        private final Movie film;

        Gerak(Context c, String path) {
            super(c);
            film = Movie.decodeFile(path);
            setLayerType(LAYER_TYPE_SOFTWARE, null);
        }

        @Override protected void onDraw(Canvas k) {
            if (film == null || film.width() == 0) return;
            float s = Math.min(getWidth() / (float) film.width(), getHeight() / (float) film.height());
            k.scale(s, s);
            film.setTime((int) (android.os.SystemClock.uptimeMillis() % Math.max(1, film.duration())));
            film.draw(k, 0, 0);
            postInvalidateDelayed(33);
        }
    }

    /* ---------- Kompres Video (encoder perangkat keras lewat Media3) ---------- */
    private void kompres() {
        EditText mb = angka("Target ukuran (MB)", "16");
        proses = tombol(box, "Kompres", () -> {
            double t = baca(mb, 0);
            mulai(v -> siapkanKompres(v, (long) (t * 1048576)));
        });
        TextView catatan = new TextView(act);
        catatan.setText("Diproses di perangkat, video tidak diunggah.");
        box.addView(catatan);
    }

    private int lajuAudio() {
        MediaExtractor ex = new MediaExtractor();
        try {
            ex.setDataSource(act, uri, null);
            for (int i = 0; i < ex.getTrackCount(); i++) {
                MediaFormat f = ex.getTrackFormat(i);
                String m = f.getString(MediaFormat.KEY_MIME);
                if (m == null || !m.startsWith("audio/")) continue;
                if (m.equals("audio/mp4a-latm") && f.containsKey(MediaFormat.KEY_BIT_RATE))
                    return Math.min(320000, f.getInteger(MediaFormat.KEY_BIT_RATE));
                return 128000;
            }
            return 0;
        } catch (Exception e) { return 128000; }
        finally { ex.release(); }
    }

    private void siapkanKompres(int v, long target) throws Exception {
        lapor(v, "Membaca video…", 0);
        if (target < 1048576) throw new Exception("Target minimal 1 MB.");
        if (ukuran > 0 && target >= ukuran) throw new Exception("Video sudah lebih kecil dari target (" + besar(ukuran) + ").");
        Info in;
        MediaMetadataRetriever r = new MediaMetadataRetriever();
        try { r.setDataSource(act, uri); in = info(r); } finally { lepas(r); }
        double dur = in.ms / 1000.0;
        if (dur <= 0 || in.w <= 0 || in.h <= 0) throw new Exception("Durasi video tidak terbaca.");
        int abps = lajuAudio();
        long vbps = (long) Math.floor(target * 8 * .95 / dur - abps);
        if (vbps < 100000) throw new Exception("Target terlalu kecil untuk durasi ini. Minimal sekitar "
                + (long) Math.ceil(dur * (100000 + abps) / 8 / .95 / 1048576) + " MB.");
        int pendek = vbps >= 4000000 ? 1080 : vbps >= 1800000 ? 720 : vbps >= 700000 ? 480 : 360;
        int sisi = Math.min(in.w, in.h);
        double skala = sisi > pendek ? pendek / (double) sisi : 1;
        int w = Math.max(2, (int) Math.round(in.w * skala / 2) * 2), h = Math.max(2, (int) Math.round(in.h * skala / 2) * 2);
        int laju = (int) Math.min(vbps, Integer.MAX_VALUE);
        ui(v, () -> jalankanTransformer(v, w, h, laju, target));
    }

    private void jalankanTransformer(int v, int w, int h, int vbps, long target) {
        File out = new File(folder(), "hasil.mp4");
        Effect ukur = Presentation.createForWidthAndHeight(w, h, Presentation.LAYOUT_SCALE_TO_FIT);
        EditedMediaItem item = new EditedMediaItem.Builder(MediaItem.fromUri(uri))
                .setEffects(new Effects(Collections.emptyList(), Collections.singletonList(ukur))).build();
        ekspor(v, item, vbps, out, () -> {
            atur(false);
            hasil = out;
            status.setText(besar(ukuran) + " → " + besar(out.length())
                    + (out.length() >= ukuran && ukuran > 0 ? "\nHasil tidak lebih kecil. Turunkan target ukuran."
                    : out.length() > target * 1.05 ? "\nSedikit di atas target. Turunkan target bila perlu." : ""));
            putar(out, null);
            tombol(keluaranBox, "Unduh video", () -> simpan(hasil, "video/mp4", dasar() + "-kecil.mp4"));
        });
    }

    /* ekspor MP4 (H.264) dengan encoder perangkat keras; dipanggil di thread utama */
    void ekspor(int v, EditedMediaItem item, int vbps, File out, Runnable selesai) {
        out.delete();
        try {
            transformer = new Transformer.Builder(act)
                    .setVideoMimeType(MimeTypes.VIDEO_H264)
                    .setEncoderFactory(new DefaultEncoderFactory.Builder(act)
                            .setRequestedVideoEncoderSettings(new VideoEncoderSettings.Builder().setBitrate(vbps).build())
                            .build())
                    .addListener(new Transformer.Listener() {
                        @Override public void onCompleted(Composition c, ExportResult r) {
                            if (v != versi) return;
                            transformer = null;
                            utama.removeCallbacks(detak);
                            selesai.run();
                        }

                        @Override public void onError(Composition c, ExportResult r, ExportException e) {
                            if (v != versi) return;
                            transformer = null;
                            utama.removeCallbacks(detak);
                            atur(false);
                            status.setText("Video gagal diproses di perangkat ini (kode " + e.errorCode + ").");
                        }
                    }).build();
            status.setText("Memproses video…");
            transformer.start(item, out.getAbsolutePath());
            ProgressHolder p = new ProgressHolder();
            detak = new Runnable() {
                public void run() {
                    if (v != versi || transformer == null) return;
                    if (transformer.getProgress(p) == Transformer.PROGRESS_STATE_AVAILABLE) bar.setProgress(p.progress * 10);
                    utama.postDelayed(this, 300);
                }
            };
            utama.post(detak);
        } catch (Exception e) {
            transformer = null;
            atur(false);
            status.setText("Video gagal diproses di perangkat ini.");
        }
    }

    /* ---------- Gambar ke SVG ---------- */
    private void svg() {
        int[] warna = pilihan("Jumlah warna", new String[]{"4", "8", "16", "24"}, 0);
        int[] detail = pilihan("Detail garis", new String[]{"Rendah (halus)", "Sedang", "Tinggi (detail)"}, 0);
        proses = tombol(box, "Ubah ke SVG", () -> {
            int n = new int[]{4, 8, 16, 24}[warna[0]];
            float eps = new float[]{1.5f, 1f, .4f}[detail[0]];
            mulai(v -> buatSvg(v, n, eps));
        });
    }

    Bitmap muatGambar(Uri uri, int maks, int[] asli) throws Exception {
        if (Build.VERSION.SDK_INT >= 28) {
            return ImageDecoder.decodeBitmap(ImageDecoder.createSource(act.getContentResolver(), uri), (d, i, s) -> {
                int w = i.getSize().getWidth(), h = i.getSize().getHeight();
                asli[0] = w; asli[1] = h;
                d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                float k = Math.min(1f, maks / (float) Math.max(w, h));
                d.setTargetSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
            });
        }
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        try (InputStream in = act.getContentResolver().openInputStream(uri)) { BitmapFactory.decodeStream(in, null, o); }
        asli[0] = o.outWidth; asli[1] = o.outHeight;
        o.inSampleSize = 1;
        while (Math.max(o.outWidth, o.outHeight) / o.inSampleSize > maks) o.inSampleSize *= 2;
        o.inJustDecodeBounds = false;
        try (InputStream in = act.getContentResolver().openInputStream(uri)) { return BitmapFactory.decodeStream(in, null, o); }
    }

    private void buatSvg(int v, int warna, float eps) throws Exception {
        lapor(v, "Memproses (bisa beberapa detik)…", 0);
        int[] asli = new int[2];
        Bitmap b = muatGambar(uri, 1200, asli);
        if (b == null) throw new Exception("Gambar tidak bisa dibaca.");
        int w = b.getWidth(), h = b.getHeight();
        int[] px = new int[w * h], sampel = new int[w * h];
        b.getPixels(px, 0, w, 0, 0, w, h);
        int ns = 0, langkah = Math.max(1, px.length / 40000);
        for (int i = 0; i < px.length; i += langkah) if ((px[i] >>> 24) >= 128) sampel[ns++] = px[i] & 0xFFFFFF;
        if (ns == 0) throw new Exception("Gambar sepenuhnya transparan.");
        int[] pal = RxOlah.palet(sampel, ns, warna);
        byte[] idx = new byte[w * h], cache = new byte[32768];
        int[] luas = new int[pal.length];
        for (int i = 0; i < px.length; i++) {
            if ((px[i] >>> 24) < 128) { idx[i] = -1; continue; }
            int k = RxOlah.kunci(px[i]);
            if (cache[k] == 0) cache[k] = (byte) (1 + RxOlah.dekat(pal, (px[i] >> 16) & 255, (px[i] >> 8) & 255, px[i] & 255));
            idx[i] = (byte) (cache[k] - 1);
            luas[idx[i]]++;
        }
        List<Integer> urut = new ArrayList<>();
        for (int i = 0; i < pal.length; i++) urut.add(i);
        urut.sort((x, y) -> luas[y] - luas[x]); // daerah luas digambar lebih dulu

        StringBuilder s = new StringBuilder("<svg xmlns=\"http://www.w3.org/2000/svg\" version=\"1.1\" width=\"" + asli[0]
                + "\" height=\"" + asli[1] + "\" viewBox=\"0 0 " + w + " " + h + "\">\n");
        Bitmap lihat = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas kanvas = new Canvas(lihat);
        Paint cat = new Paint(Paint.ANTI_ALIAS_FLAG);
        cat.setStrokeWidth(1);
        cat.setStyle(Paint.Style.FILL_AND_STROKE);
        boolean[] mask = new boolean[w * h];
        for (int n = 0; n < urut.size(); n++) {
            cek(v);
            int c = urut.get(n);
            if (luas[c] == 0) continue;
            for (int i = 0; i < mask.length; i++) mask[i] = idx[i] == c;
            Path path = new Path();
            path.setFillType(Path.FillType.EVEN_ODD);
            StringBuilder d = new StringBuilder();
            RxOlah.telusuri(mask, w, h, eps, new RxOlah.Jalur() {
                private void a(float f) {
                    d.append(' ');
                    if (f == (int) f) d.append((int) f); else d.append(Math.round(f * 100) / 100f);
                }
                public void m(float x, float y) { path.moveTo(x, y); d.append('M'); a(x); a(y); }
                public void l(float x, float y) { path.lineTo(x, y); d.append('L'); a(x); a(y); }
                public void q(float cx, float cy, float x, float y) { path.quadTo(cx, cy, x, y); d.append('Q'); a(cx); a(cy); a(x); a(y); }
                public void z() { path.close(); d.append('Z'); }
            });
            if (d.length() == 0) continue;
            String hex = String.format("#%06x", pal[c]);
            s.append("<path fill=\"").append(hex).append("\" stroke=\"").append(hex)
                    .append("\" stroke-width=\"1\" fill-rule=\"evenodd\" d=\"").append(d).append("\"/>\n");
            cat.setColor(0xFF000000 | pal[c]);
            kanvas.drawPath(path, cat);
            lapor(v, "Memproses (bisa beberapa detik)…", (n + 1.0) / urut.size());
        }
        String kode = s.append("</svg>").toString();
        File out = new File(folder(), "hasil-vektor.svg");
        try (OutputStream o = new FileOutputStream(out)) { o.write(kode.getBytes(StandardCharsets.UTF_8)); }
        ui(v, () -> {
            atur(false);
            status.setText("Selesai.");
            ImageView iv = new ImageView(act);
            iv.setAdjustViewBounds(true);
            iv.setImageBitmap(lihat);
            keluaranBox.addView(iv);
            tombol(keluaranBox, "Unduh .svg", () -> simpan(out, "image/svg+xml", "hasil-vektor.svg"));
            tombol(keluaranBox, "Salin kode SVG", () -> {
                if (kode.length() > 400000) { status.setText("Kode terlalu besar untuk disalin. Pakai Unduh .svg."); return; }
                ((ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("svg", kode));
                status.setText("Kode SVG disalin.");
            });
        });
    }

    /* ---------- Subtitle Generator ---------- */
    private EditText teksSub;

    private void subtitle() {
        String[] kode = {"id", "en", "ms", "ar", "ja", "ko", "zh", ""};
        int[] bahasa = pilihan("Bahasa ucapan", new String[]{"Indonesia", "Inggris", "Melayu", "Arab", "Jepang", "Korea", "Mandarin", "Deteksi otomatis"}, 0);
        proses = tombol(box, "Buat subtitle", () -> {
            String b = kode[bahasa[0]];
            if (teksSub != null) teksSub.setText("");
            mulai(v -> buatSubtitle(v, b));
        });
        TextView label = new TextView(act);
        label.setText("Subtitle (bisa diedit)");
        box.addView(label);
        teksSub = new EditText(act);
        teksSub.setMinLines(10);
        teksSub.setMaxLines(14);
        teksSub.setGravity(Gravity.TOP);
        teksSub.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        box.addView(teksSub);
        LinearLayout unduh = kolom();
        box.addView(unduh);
        tombol(unduh, "Unduh SRT", () -> unduhSub(false));
        tombol(unduh, "Unduh VTT", () -> unduhSub(true));
        TextView catatan = new TextView(act);
        catatan.setText("Hanya audionya yang dikirim, per potongan 2 menit, ke Groq (Whisper). Perlu akun dan internet.");
        box.addView(catatan);
    }

    private void unduhSub(boolean vtt) {
        String t = teksSub.getText().toString().trim();
        if (t.isEmpty()) { status.setText("Buat subtitle dulu."); return; }
        File f = new File(folder(), vtt ? "sub.vtt" : "sub.srt");
        try (OutputStream o = new FileOutputStream(f)) {
            o.write((vtt ? RxOlah.keVtt(t) : t + "\n").getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) { status.setText("Gagal menyiapkan file."); return; }
        simpan(f, vtt ? "text/vtt" : "application/x-subrip", dasar() + (vtt ? ".vtt" : ".srt"));
    }

    /* trek audio -> PCM 16 kHz mono di file sementara */
    private void dekode(int v, File out) throws Exception {
        MediaExtractor ex = new MediaExtractor();
        MediaCodec codec = null;
        try (OutputStream o = new BufferedOutputStream(new FileOutputStream(out), 1 << 16)) {
            ex.setDataSource(act, uri, null);
            MediaFormat fmt = null;
            for (int i = 0; i < ex.getTrackCount() && fmt == null; i++) {
                MediaFormat f = ex.getTrackFormat(i);
                String m = f.getString(MediaFormat.KEY_MIME);
                if (m != null && m.startsWith("audio/")) { fmt = f; ex.selectTrack(i); }
            }
            if (fmt == null) throw new Exception("Audio tidak bisa dibaca. Video mungkin tanpa suara atau formatnya tidak didukung.");
            if (fmt.containsKey(MediaFormat.KEY_DURATION) && fmt.getLong(MediaFormat.KEY_DURATION) > 3600000000L)
                throw new Exception("Durasi maksimal 60 menit.");
            codec = MediaCodec.createDecoderByType(fmt.getString(MediaFormat.KEY_MIME));
            codec.configure(fmt, null, null, 0);
            codec.start();
            int laju = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE), kanal = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
            boolean pecahan = false, habisMasuk = false;
            RxOlah.Ubah ubah = null;
            MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
            long diam = System.currentTimeMillis();
            while (true) {
                cek(v);
                if (!habisMasuk) {
                    int i = codec.dequeueInputBuffer(10000);
                    if (i >= 0) {
                        int n = ex.readSampleData(codec.getInputBuffer(i), 0);
                        if (n < 0) { codec.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); habisMasuk = true; }
                        else { codec.queueInputBuffer(i, 0, n, ex.getSampleTime(), 0); ex.advance(); }
                    }
                }
                int j = codec.dequeueOutputBuffer(bi, 10000);
                if (j == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    MediaFormat f = codec.getOutputFormat();
                    laju = f.getInteger(MediaFormat.KEY_SAMPLE_RATE);
                    kanal = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                    pecahan = f.containsKey("pcm-encoding") && f.getInteger("pcm-encoding") == AudioFormat.ENCODING_PCM_FLOAT;
                } else if (j >= 0) {
                    diam = System.currentTimeMillis();
                    ByteBuffer buf = codec.getOutputBuffer(j);
                    buf.position(bi.offset);
                    buf.limit(bi.offset + bi.size);
                    buf.order(ByteOrder.nativeOrder());
                    if (ubah == null) ubah = new RxOlah.Ubah(o, laju, LAJU);
                    int lebar = (pecahan ? 4 : 2) * kanal;
                    while (buf.remaining() >= lebar) {
                        int jumlah = 0;
                        for (int c = 0; c < kanal; c++)
                            jumlah += pecahan ? (int) (Math.max(-1f, Math.min(1f, buf.getFloat())) * 32767) : buf.getShort();
                        ubah.masuk(jumlah / kanal);
                    }
                    codec.releaseOutputBuffer(j, false);
                    if (ubah.total > 3600L * LAJU) throw new Exception("Durasi maksimal 60 menit.");
                    if ((bi.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break;
                } else if (System.currentTimeMillis() - diam > 15000) throw new Exception("Audio tidak bisa dibaca di perangkat ini.");
            }
        } finally {
            if (codec != null) codec.release();
            ex.release();
        }
    }

    private static byte[] wav(short[] d, int n) {
        ByteBuffer b = ByteBuffer.allocate(44 + n * 2).order(ByteOrder.LITTLE_ENDIAN);
        b.put("RIFF".getBytes()).putInt(36 + n * 2).put("WAVEfmt ".getBytes()).putInt(16)
                .putShort((short) 1).putShort((short) 1).putInt(LAJU).putInt(LAJU * 2)
                .putShort((short) 2).putShort((short) 16).put("data".getBytes()).putInt(n * 2);
        for (int i = 0; i < n; i++) b.putShort(d[i]);
        return b.array();
    }

    private JSONArray kirim(int v, byte[] wav, String bahasa) throws Exception {
        for (int coba = 0; ; coba++) {
            cek(v);
            String token = RxSupabase.token(act);
            if (token == null) throw new Exception("Masuk ke akun Ryntax dulu untuk memakai fitur AI.");
            String batas = "rx" + System.nanoTime();
            byte[] kepala = ("--" + batas + "\r\nContent-Disposition: form-data; name=\"language\"\r\n\r\n" + bahasa
                    + "\r\n--" + batas + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"audio.wav\"\r\n"
                    + "Content-Type: audio/wav\r\n\r\n").getBytes(StandardCharsets.UTF_8);
            byte[] ekor = ("\r\n--" + batas + "--\r\n").getBytes(StandardCharsets.UTF_8);
            HttpURLConnection h = (HttpURLConnection) new URL(API + "/api/transcribe").openConnection();
            try {
                h.setConnectTimeout(15000);
                h.setReadTimeout(65000);
                h.setDoOutput(true);
                h.setFixedLengthStreamingMode(kepala.length + wav.length + ekor.length);
                h.setRequestProperty("Authorization", "Bearer " + token);
                h.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + batas);
                try (OutputStream o = h.getOutputStream()) { o.write(kepala); o.write(wav); o.write(ekor); }
                int kodeHttp = h.getResponseCode();
                ByteArrayOutputStream isi = new ByteArrayOutputStream();
                try (InputStream in = kodeHttp < 400 ? h.getInputStream() : h.getErrorStream()) {
                    byte[] b = new byte[8192];
                    if (in != null) for (int n; (n = in.read(b)) > 0; ) isi.write(b, 0, n);
                }
                JSONObject j;
                try { j = new JSONObject(isi.toString("UTF-8")); } catch (Exception e) { j = new JSONObject(); }
                if (kodeHttp < 400) return j.getJSONArray("segments");
                if (kodeHttp != 429 || coba >= 3) throw new Exception(j.optString("error", "Permintaan ditolak server."));
                int tunggu = Math.min(60, j.optInt("retryAfter", 30));
                lapor(v, "Antrean penuh, mencoba lagi dalam " + tunggu + " detik…", 0);
                for (int i = 0; i < tunggu * 2; i++) { cek(v); Thread.sleep(500); }
            } finally { h.disconnect(); }
        }
    }

    private void buatSubtitle(int v, String bahasa) throws Exception {
        if (RxSupabase.token(act) == null) throw new Exception("Masuk ke akun Ryntax dulu untuk memakai fitur AI.");
        lapor(v, "Menyiapkan audio…", .02);
        File pcm = new File(folder(), "audio.pcm");
        try {
            dekode(v, pcm);
            long total = pcm.length() / 2, posisi = 0;
            int maks = POTONG * LAJU, nomor = 0;
            StringBuilder srt = new StringBuilder();
            int baris = 0;
            byte[] mentah = new byte[maks * 2];
            short[] data = new short[maks];
            try (RandomAccessFile f = new RandomAccessFile(pcm, "r")) {
                while (posisi < total) {
                    cek(v);
                    int n = (int) Math.min(maks, total - posisi);
                    f.seek(posisi * 2);
                    f.readFully(mentah, 0, n * 2);
                    ByteBuffer.wrap(mentah, 0, n * 2).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(data, 0, n);
                    if (posisi + n < total) n = RxOlah.titikPotong(data, n, LAJU);
                    lapor(v, "Mentranskripsi bagian " + (++nomor) + "…", posisi / (double) total);
                    JSONArray seg = kirim(v, wav(data, n), bahasa);
                    double geser = posisi / (double) LAJU, panjang = n / (double) LAJU;
                    for (int i = 0; i < seg.length(); i++) {
                        JSONObject s = seg.getJSONObject(i);
                        srt.append(++baris).append('\n')
                                .append(RxOlah.cap(geser + Math.min(s.optDouble("start", 0), panjang), ',')).append(" --> ")
                                .append(RxOlah.cap(geser + Math.min(s.optDouble("end", 0), panjang), ',')).append('\n')
                                .append(s.optString("text")).append("\n\n");
                    }
                    String sekarang = srt.toString();
                    ui(v, () -> teksSub.setText(sekarang)); // hasil sebagian tetap ada bila bagian berikutnya gagal
                    posisi += n;
                }
            }
            int jumlah = baris;
            ui(v, () -> {
                atur(false);
                status.setText(jumlah > 0 ? "Selesai: " + jumlah + " baris subtitle." : "Tidak ada ucapan yang terdeteksi.");
                if (mime.startsWith("video")) pratinjau(v);
            });
        } finally { pcm.delete(); }
    }

    private void pratinjau(int v) {
        FrameLayout bingkai = new FrameLayout(act);
        video = new VideoView(act);
        bingkai.addView(video, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        TextView teks = new TextView(act);
        teks.setTextColor(-1);
        teks.setGravity(Gravity.CENTER);
        teks.setShadowLayer(4, 0, 1, Color.BLACK);
        bingkai.addView(teks, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        keluaranBox.addView(bingkai, 0, new LinearLayout.LayoutParams(-1, (int) RxUi.dp(act, 240)));
        MediaController mc = new MediaController(act);
        mc.setAnchorView(video);
        video.setMediaController(mc);
        video.setVideoURI(uri);
        video.seekTo(1);
        final List<RxOlah.Baris> daftar = new ArrayList<>(RxOlah.uraiSrt(teksSub.getText().toString()));
        teksSub.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
            public void onTextChanged(CharSequence s, int a, int b, int c) { }
            public void afterTextChanged(Editable e) { daftar.clear(); daftar.addAll(RxOlah.uraiSrt(e.toString())); }
        });
        utama.removeCallbacks(detak);
        detak = new Runnable() {
            public void run() {
                if (v != versi) return;
                double t = video.getCurrentPosition() / 1000.0;
                String isi = "";
                for (RxOlah.Baris b : daftar) if (t >= b.mulai && t <= b.akhir) { isi = b.teks; break; }
                teks.setText(isi);
                utama.postDelayed(this, 200);
            }
        };
        utama.post(detak);
    }
}
