package id.my.ryntaxtools.app;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.text.InputType;
import android.util.Base64;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.text.TextUtils;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import android.widget.*;
import java.net.*;
import java.security.*;
import java.util.*;
import android.view.View;
import android.graphics.pdf.PdfDocument;
import android.graphics.pdf.PdfRenderer;
import android.os.ParcelFileDescriptor;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;

/* Tool versi native (tanpa WebView), jalan offline. */
final class NativeTool {
    private interface Aksi { String jalan() throws Exception; }
    private interface Tambah { void accept(int x, String t); }
    private static final List<String> ADA = Arrays.asList("word-counter", "case-converter", "base64-codec", "url-codec",
            "hash-gen", "uuid-gen", "password-generator", "percentage-calculator", "bmi-calculator", "random-number",
            "lorem-ipsum", "bmr-tdee", "device-info", "stopwatch", "countdown-timer", "untung-rugi", "date-calc",
            "rapikan-teks", "image-compressor", "image-resizer", "image-converter", "json-formatter", "text-diff", "catatan-hutang", "target-harian",
            "unit-converter", "color-picker", "palette-generator", "scientific-calc", "timezone-converter",
            "text-to-pdf", "image-to-pdf", "pdf-to-image", "nik-checker",
            "currency-converter", "phishing-check", "jadwal-sholat", "anime-quote",
            "hari-libur", "svg-ke-xml",
            "pdf-merge", "pdf-split", "pdf-rotate", "docx-to-pdf", "qr-generator", "qr-reader", "image-editor", "cek-wa", "markdown-editor", "tts-customizer",
            "kompres-kb", "watermark-foto", "image-cropper",
            "ocr-teks", "sketsa-gambar", "soundboard-indonesia");
    private static final int BANYAK = 7003, DOK = 7004;
    private final List<Uri> uris = new ArrayList<>();
    private Uri pdf;
    private static final int PILIH = 7001, SIMPAN = 7002;
    private static NativeTool aktif;
    private Bitmap gambar;
    private byte[] keluaran;

    private final Activity act;
    private final LinearLayout root;
    private final TextView hasil;

    static boolean punya(String id) { return ADA.contains(id) || NativeAlat.IDS.contains(id) || NativeSehat.IDS.contains(id) || NativeInfo.IDS.contains(id) || NativeEdu.IDS.contains(id) || NativeHarian.IDS.contains(id) || NativeWaktu.IDS.contains(id) || NativeBelajar.IDS.contains(id) || id.equals("al-quran") || id.equals("video-converter") || id.equals("hd-upscaler") || id.equals("mockup-3d") || id.equals("studio-3d") || id.equals("ryntax-manga") || id.equals("google-maps") || id.equals("ryntax-resep") || NativeTulis.IDS.contains(id) || NativeFoto.IDS.contains(id) || NativeLatar.IDS.contains(id) || NativeKreasi.IDS.contains(id) || id.equals("test-iq") || id.equals("video-ke-url") || id.equals("perbaiki-chord") || NativeBatch.IDS.contains(id) || NativeAnimasi.IDS.contains(id) || NativeMedia.IDS.contains(id) || NativeKarya.IDS.contains(id); }

    static void buka(Activity act, String id, String nama) { new NativeTool(act, id, nama); }

    private NativeTool(Activity act, String id, String nama) {
        this.act = act;
        aktif = this;
        root = new LinearLayout(act);
        root.setOrientation(LinearLayout.VERTICAL);
        int p = Math.round(16 * act.getResources().getDisplayMetrics().density);
        root.setPadding(p, p, p, p);
        TextView judul = teks(26);
        judul.setText(nama);
        root.addView(judul);
        hasil = teks(16);
        hasil.setTextIsSelectable(true);
        final EditText a, b, c;
        switch (id) {
            case "thesis-topic":
            case "research-question":
            case "fisika-akselerasi":
            case "tumbuhan-hari":
            case "jadwal-kerja":
            case "tutorial-affiliate":
                NativeAlat.pasang(act, root, id, hasil);
                break;
            case "jarak-lari":
            case "turun-berat":
            case "catat-haid":
                NativeSehat.pasang(act, root, id, hasil);
                break;
            case "penyakit-manusia":
            case "makanan-sehat":
            case "senam-kebugaran":
            case "keamanan-wifi":
                NativeInfo.pasang(act, root, id, hasil);
                break;
            case "belajar-jepang":
            case "unsur-kimia":
            case "bendera-negara":
                NativeEdu.pasang(act, root, id, hasil);
                break;
            case "catatan-keuangan":
            case "streak-sekolah":
            case "jadwal-kontrol":
                NativeHarian.pasang(act, root, id);
                break;
            case "pengingat-tidur":
            case "batas-layar":
            case "email-generator":
                NativeWaktu.pasang(act, root, id);
                break;
            case "kamus-id-en":
            case "tes-psikolog":
            case "cek-nomor-sim":
            case "asupan-hamil":
                NativeBelajar.pasang(act, root, id);
                break;
            case "al-quran":
                NativeQuran.pasang(act, root);
                break;
            case "cv-generator":
            case "penerjemah-sederhana":
                NativeTulis.pasang(act, root, id);
                break;
            case "pas-foto":
            case "foto-produk":
                NativeFoto.pasang(act, root, id);
                break;
            case "aset-transparan":
            case "animasi-teks":
            case "bidang-bangunan":
                NativeAnimasi.pasang(act, root, id);
                break;
            case "alight-preset":
            case "am-kirim-verifikasi":
            case "ss-ke-xml":
                NativeBatch.pasang(act, root, id);
                break;
            case "ryntax-resep":
                NativeKoki.pasang(act, root);
                break;
            case "google-maps":
                NativeMaps.pasang(act, root);
                break;
            case "ryntax-manga":
                NativeKomik.pasang(act, root);
                break;
            case "studio-3d":
                NativeStudio3d.pasang(act, root);
                break;
            case "mockup-3d":
                NativeMockup.pasang(act, root);
                break;
            case "hd-upscaler":
                NativeHd.pasang(act, root);
                break;
            case "video-converter":
                NativeKonversi.pasang(act, root);
                break;
            case "video-to-gif":
            case "kompres-video":
            case "gambar-ke-svg":
            case "subtitle-generator":
                NativeMedia.pasang(act, root, id);
                break;
            case "transisi-video":
            case "template-ppt":
            case "video-ke-foto-live":
                NativeKarya.pasang(act, root, id);
                break;
            case "perbaiki-chord":
                NativeChord.pasang(act, root);
                break;
            case "video-ke-url":
                NativeVideoUrl.pasang(act, root);
                break;
            case "test-iq":
                NativeKuis.pasang(act, root);
                break;
            case "majalah-cover":
            case "komik-generator":
            case "iphone-quotly":
            case "brat-anime":
            case "fake-story":
            case "sertifikat-tolol":
            case "fake-lobby-ml":
                NativeKreasi.pasang(act, root, id);
                break;
            case "remove-bg":
            case "ganti-background":
            case "hapus-objek":
                NativeLatar.pasang(act, root, id);
                break;
            case "word-counter":
                a = isian("Tulis teks…", false);
                tombol("Hitung", () -> {
                    String t = s(a), r = t.trim();
                    int kata = r.isEmpty() ? 0 : r.split("\\s+").length;
                    return "Kata: " + kata + "\nKarakter: " + t.codePointCount(0, t.length())
                            + "\nBaris: " + (t.isEmpty() ? 0 : t.split("\n", -1).length)
                            + "\nWaktu baca: " + (int) Math.ceil(kata / 200.0) + " menit";
                });
                break;
            case "case-converter":
                a = isian("Tulis teks…", false);
                tombol("UPPERCASE", () -> s(a).toUpperCase());
                tombol("lowercase", () -> s(a).toLowerCase());
                tombol("Title Case", () -> kapital(s(a), false));
                tombol("Sentence case", () -> kapital(s(a), true));
                break;
            case "base64-codec":
                a = isian("Teks / Base64", false);
                tombol("Encode", () -> Base64.encodeToString(s(a).getBytes("UTF-8"), Base64.NO_WRAP));
                tombol("Decode", () -> new String(Base64.decode(s(a), Base64.DEFAULT), "UTF-8"));
                break;
            case "url-codec":
                a = isian("Teks / URL", false);
                tombol("Encode", () -> URLEncoder.encode(s(a), "UTF-8").replace("+", "%20"));
                tombol("Decode", () -> URLDecoder.decode(s(a).replace("+", "%2B"), "UTF-8"));
                break;
            case "json-formatter":
                a = isian("Tempel JSON…", false);
                tombol("Format", () -> json(s(a), 2));
                tombol("Minify", () -> json(s(a), 0));
                break;
            case "text-diff":
                a = isian("Teks asli", false);
                b = isian("Teks baru", false);
                tombol("Bandingkan", () -> beda(s(a).split("\n", -1), s(b).split("\n", -1)));
                break;
            case "catatan-hutang":
            case "target-harian":
                NativeCatatan.pasang(act, root, id);
                break;
            case "hash-gen":
                a = isian("Tulis teks…", false);
                for (final String alg : new String[]{"MD5", "SHA-1", "SHA-256", "SHA-512"})
                    tombol(alg, () -> {
                        StringBuilder h = new StringBuilder();
                        for (byte x : MessageDigest.getInstance(alg).digest(s(a).getBytes("UTF-8")))
                            h.append(String.format("%02x", x));
                        return h.toString();
                    });
                break;
            case "uuid-gen":
                tombol("Buat UUID", () -> UUID.randomUUID().toString());
                break;
            case "password-generator":
                a = isian("Panjang (4–128, bawaan 16)", true);
                tombol("Buat password", () -> {
                    int n = s(a).isEmpty() ? 16 : Math.max(4, Math.min(128, Integer.parseInt(s(a))));
                    String huruf = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*-_=+?";
                    SecureRandom r = new SecureRandom();
                    StringBuilder o = new StringBuilder();
                    while (o.length() < n) o.append(huruf.charAt(r.nextInt(huruf.length())));
                    return o.toString();
                });
                break;
            case "percentage-calculator":
                a = isian("Angka A", true);
                b = isian("Angka B", true);
                tombol("A% dari B", () -> "" + d(a) * d(b) / 100);
                tombol("Perubahan A ke B", () -> String.format("%.2f%%", (d(b) - d(a)) / Math.abs(d(a)) * 100));
                tombol("Harga A diskon B%", () -> "" + d(a) * (100 - d(b)) / 100);
                break;
            case "bmi-calculator":
                a = isian("Berat (kg)", true);
                b = isian("Tinggi (cm)", true);
                tombol("Hitung BMI", () -> {
                    double v = d(a) / Math.pow(d(b) / 100, 2);
                    if (!(v > 0) || Double.isInfinite(v)) throw new Exception();
                    return String.format("%.1f (%s)", v, v < 18.5 ? "Kurus" : v < 25 ? "Normal" : v < 30 ? "Berlebih" : "Obesitas");
                });
                break;
            case "lorem-ipsum":
                a = isian("Jumlah paragraf (bawaan 3)", true);
                tombol("Buat", () -> {
                    int n = s(a).isEmpty() ? 3 : Math.min(50, Integer.parseInt(s(a)));
                    StringBuilder o = new StringBuilder();
                    for (int i = 0; i < n; i++)
                        o.append("Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.\n\n");
                    return o.toString().trim();
                });
                break;
            case "bmr-tdee":
                a = isian("Berat (kg)", true);
                b = isian("Tinggi (cm)", true);
                c = isian("Usia (tahun)", true);
                tombol("Hitung (pria)", () -> bmr(d(a), d(b), d(c), 5));
                tombol("Hitung (wanita)", () -> bmr(d(a), d(b), d(c), -161));
                break;
            case "device-info": {
                ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
                ((ActivityManager) act.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(m);
                android.util.DisplayMetrics l = act.getResources().getDisplayMetrics();
                hasil.setText("Perangkat: " + Build.MANUFACTURER + " " + Build.MODEL + "\nAndroid: " + Build.VERSION.RELEASE
                        + " (API " + Build.VERSION.SDK_INT + ")\nLayar: " + l.widthPixels + " × " + l.heightPixels
                        + "\nRAM: " + m.totalMem / 1048576 + " MB\nBahasa: " + Locale.getDefault());
                break;
            }
            case "stopwatch": {
                final long[] w = {0, 0};
                final StringBuilder lap = new StringBuilder();
                final Runnable[] tik = new Runnable[1];
                tik[0] = () -> {
                    if (w[0] == 0) return;
                    hasil.setText(jam(w[1] + SystemClock.elapsedRealtime() - w[0]) + lap);
                    hasil.postDelayed(tik[0], 50);
                };
                tombol("Mulai / Jeda", () -> {
                    long kini = SystemClock.elapsedRealtime();
                    hasil.removeCallbacks(tik[0]);
                    if (w[0] == 0) { w[0] = kini; hasil.post(tik[0]); }
                    else { w[1] += kini - w[0]; w[0] = 0; }
                    return jam(w[1]) + lap;
                });
                tombol("Lap", () -> {
                    String t = jam(w[1] + (w[0] == 0 ? 0 : SystemClock.elapsedRealtime() - w[0]));
                    lap.append("\n").append(t);
                    return t + lap;
                });
                tombol("Reset", () -> { w[0] = w[1] = 0; lap.setLength(0); return jam(0); });
                break;
            }
            case "countdown-timer": {
                final EditText menit = isian("Menit", true), detik = isian("Detik", true);
                final long[] akhir = {0};
                final Runnable[] tik = new Runnable[1];
                tik[0] = () -> {
                    long sisa = akhir[0] - SystemClock.elapsedRealtime();
                    if (sisa > 0) { hasil.setText(jam(sisa)); hasil.postDelayed(tik[0], 100); }
                    else {
                        hasil.setText("Waktu habis!");
                        RingtoneManager.getRingtone(act, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)).play();
                    }
                };
                tombol("Mulai", () -> {
                    long ms = (long) (((s(menit).isEmpty() ? 0 : d(menit)) * 60 + (s(detik).isEmpty() ? 0 : d(detik))) * 1000);
                    hasil.removeCallbacks(tik[0]);
                    akhir[0] = SystemClock.elapsedRealtime() + ms;
                    hasil.post(tik[0]);
                    return jam(ms);
                });
                tombol("Berhenti", () -> { hasil.removeCallbacks(tik[0]); return "Dihentikan"; });
                break;
            }
            case "untung-rugi":
                a = isian("Modal per barang", true);
                b = isian("Harga jual per barang", true);
                c = isian("Jumlah (bawaan 1)", true);
                tombol("Hitung", () -> {
                    double n = s(c).isEmpty() ? 1 : d(c), u = (d(b) - d(a)) * n;
                    return String.format("%s: %,.0f (%.1f%% dari modal)", u < 0 ? "Rugi" : "Untung", Math.abs(u), (d(b) - d(a)) / d(a) * 100);
                });
                break;
            case "date-calc":
                a = isian("Tanggal awal (2026-12-22)", false);
                b = isian("Tanggal akhir (2026-12-31)", false);
                c = isian("Jumlah hari ditambahkan", true);
                tombol("Selisih hari", () -> Math.round((tanggal(b) - tanggal(a)) / 86400000.0) + " hari");
                tombol("Tambah hari", () -> format().format(new Date(tanggal(a) + Long.parseLong(s(c)) * 86400000L)));
                break;
            case "rapikan-teks":
                a = isian("Tulis teks…", false);
                tombol("Rapikan spasi", () -> s(a).replaceAll("[ \\t]+", " ").replaceAll("(?m)^ | $", "").replaceAll("\n{3,}", "\n\n").trim());
                tombol("Hapus baris ganda", () -> TextUtils.join("\n", new LinkedHashSet<>(Arrays.asList(s(a).split("\n")))));
                break;
            case "image-compressor":
                a = isian("Kualitas 1–100 (bawaan 70)", true);
                pilih();
                tombol("Kompres & simpan", () -> simpan(gambar, Bitmap.CompressFormat.JPEG,
                        s(a).isEmpty() ? 70 : Math.max(1, Math.min(100, Integer.parseInt(s(a)))), "jpg"));
                break;
            case "image-resizer":
                a = isian("Lebar (px)", true);
                b = isian("Tinggi (px, kosong = otomatis)", true);
                pilih();
                tombol("Ubah ukuran & simpan", () -> {
                    int l = Integer.parseInt(s(a));
                    int t = s(b).isEmpty() ? Math.max(1, Math.round((float) l * gambar.getHeight() / gambar.getWidth())) : Integer.parseInt(s(b));
                    if (l > 8000 || t > 8000) throw new Exception();
                    return simpan(Bitmap.createScaledBitmap(gambar, l, t, true), Bitmap.CompressFormat.PNG, 100, "png");
                });
                break;
            case "image-converter":
                pilih();
                tombol("Simpan JPG", () -> simpan(gambar, Bitmap.CompressFormat.JPEG, 92, "jpg"));
                tombol("Simpan PNG", () -> simpan(gambar, Bitmap.CompressFormat.PNG, 100, "png"));
                tombol("Simpan WEBP", () -> simpan(gambar, Bitmap.CompressFormat.WEBP, 92, "webp"));
                break;
            case "unit-converter": {
                final String[] u = {"Panjang mm", "Panjang cm", "Panjang m", "Panjang km", "Panjang inci", "Panjang kaki", "Panjang mil",
                        "Berat g", "Berat kg", "Berat ons", "Berat lb", "Volume ml", "Volume liter", "Volume galon US",
                        "Luas m²", "Luas hektare", "Luas km²", "Kecepatan m/s", "Kecepatan km/jam", "Kecepatan mph",
                        "Data KB", "Data MB", "Data GB", "Suhu °C", "Suhu °F", "Suhu K"};
                final double[] f = {.001, .01, 1, 1000, .0254, .3048, 1609.344, .001, 1, .1, .45359237, .001, 1, 3.785411784,
                        1, 10000, 1e6, 1, 1 / 3.6, .44704, 1, 1024, 1048576};
                a = isian("Nilai", true);
                final Spinner dari = daftar(u), ke = daftar(u);
                tombol("Konversi", () -> {
                    int i = dari.getSelectedItemPosition(), j = ke.getSelectedItemPosition();
                    String g = u[i].split(" ")[0];
                    if (!u[j].startsWith(g)) return "Pilih satuan yang sejenis";
                    double v = d(a);
                    if (!g.equals("Suhu")) return angka(v * f[i] / f[j]);
                    double cel = i == 23 ? v : i == 24 ? (v - 32) / 1.8 : v - 273.15;
                    return angka(j == 23 ? cel : j == 24 ? cel * 1.8 + 32 : cel + 273.15);
                });
                break;
            }
            case "color-picker": {
                final View kotak = new View(act);
                root.addView(kotak, new LinearLayout.LayoutParams(-1, p * 8));
                final SeekBar[] geser = new SeekBar[3];
                for (int i = 0; i < 3; i++) {
                    geser[i] = new SeekBar(act);
                    geser[i].setMax(255);
                    root.addView(geser[i]);
                    geser[i].setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
                        public void onStartTrackingTouch(SeekBar x) { }
                        public void onStopTrackingTouch(SeekBar x) { }
                        public void onProgressChanged(SeekBar x, int n, boolean user) {
                            int w = Color.rgb(geser[0].getProgress(), geser[1].getProgress(), geser[2].getProgress());
                            kotak.setBackgroundColor(w);
                            hasil.setText(kode(w));
                        }
                    });
                }
                a = isian("HEX, mis. #FF8800", false);
                tombol("Pakai HEX", () -> {
                    int w = warna(s(a));
                    geser[0].setProgress(Color.red(w));
                    geser[1].setProgress(Color.green(w));
                    geser[2].setProgress(Color.blue(w));
                    return kode(w);
                });
                break;
            }
            case "palette-generator": {
                a = isian("Warna dasar HEX (kosong = acak)", false);
                final LinearLayout baris = new LinearLayout(act);
                root.addView(baris);
                tombol("Buat palet", () -> {
                    int w = s(a).trim().isEmpty() ? 0xFF000000 | new Random().nextInt(0x1000000) : warna(s(a));
                    float[] h = new float[3];
                    Color.colorToHSV(w, h);
                    baris.removeAllViews();
                    StringBuilder o = new StringBuilder();
                    for (int sudut : new int[]{0, 30, -30, 180, 120, 240}) {
                        int x = Color.HSVToColor(new float[]{(h[0] + sudut + 360) % 360, h[1], h[2]});
                        View v = new View(act);
                        v.setBackgroundColor(x);
                        baris.addView(v, new LinearLayout.LayoutParams(0, p * 6, 1));
                        o.append(String.format("#%06X\n", x & 0xFFFFFF));
                    }
                    return o.toString().trim();
                });
                break;
            }
            case "scientific-calc":
                a = isian("mis. 2*(3+4)^2, sqrt(16), sin(30)", false);
                tombol("Hitung (derajat)", () -> angka(new Hitung(s(a), true).hasil()));
                tombol("Hitung (radian)", () -> angka(new Hitung(s(a), false).hasil()));
                break;
            case "timezone-converter": {
                final String[] z = {"Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura", "Asia/Singapore", "Asia/Tokyo", "Asia/Kolkata",
                        "Asia/Dubai", "Europe/London", "Europe/Paris", "America/New_York", "America/Los_Angeles", "Australia/Sydney", "UTC"};
                a = isian("2026-12-23 14:30 (kosong = sekarang)", false);
                final Spinner dari = daftar(z), ke = daftar(z);
                tombol("Konversi", () -> {
                    SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US);
                    f.setLenient(false);
                    f.setTimeZone(TimeZone.getTimeZone((String) dari.getSelectedItem()));
                    Date w = s(a).trim().isEmpty() ? new Date() : f.parse(s(a).trim());
                    f.setTimeZone(TimeZone.getTimeZone((String) ke.getSelectedItem()));
                    return f.format(w);
                });
                break;
            }
            case "text-to-pdf":
                a = isian("Tulis teks…", false);
                tombol("Buat PDF", () -> {
                    TextPaint cat = new TextPaint(TextPaint.ANTI_ALIAS_FLAG);
                    cat.setTextSize(12);
                    StaticLayout t = new StaticLayout(s(a), cat, 515, Layout.Alignment.ALIGN_NORMAL, 1f, 0f, false);
                    PdfDocument dok = new PdfDocument();
                    for (int awal = 0, no = 1; awal < t.getLineCount(); no++) {
                        int atas = t.getLineTop(awal), akhir = awal + 1;
                        while (akhir < t.getLineCount() && t.getLineBottom(akhir) - atas <= 762) akhir++;
                        PdfDocument.Page hal = dok.startPage(new PdfDocument.PageInfo.Builder(595, 842, no).create());
                        Canvas k = hal.getCanvas();
                        k.translate(40, 40 - atas);
                        k.clipRect(0, atas, 515, t.getLineBottom(akhir - 1));
                        t.draw(k);
                        dok.finishPage(hal);
                        awal = akhir;
                    }
                    return simpanPdf(dok);
                });
                break;
            case "image-to-pdf":
                tombol("Pilih gambar (bisa banyak)", () -> minta("image/*", BANYAK, true));
                tombol("Buat PDF", () -> {
                    if (uris.isEmpty()) return "Pilih gambar dulu";
                    PdfDocument dok = new PdfDocument();
                    int no = 1;
                    for (Uri u : uris) {
                        gambar = null;
                        berkas(PILIH, u);
                        int tinggi = Math.round(595f * gambar.getHeight() / gambar.getWidth());
                        Bitmap kecil = gambar.getWidth() <= 1600 ? gambar : Bitmap.createScaledBitmap(gambar, 1600,
                                Math.max(1, gambar.getHeight() * 1600 / gambar.getWidth()), true);
                        PdfDocument.Page hal = dok.startPage(new PdfDocument.PageInfo.Builder(595, tinggi, no++).create());
                        hal.getCanvas().drawBitmap(kecil, null, new android.graphics.Rect(0, 0, 595, tinggi), null);
                        dok.finishPage(hal);
                    }
                    return simpanPdf(dok);
                });
                break;
            case "pdf-to-image":
                a = isian("Nomor halaman (bawaan 1)", true);
                tombol("Pilih PDF", () -> minta("application/pdf", DOK, false));
                tombol("Simpan halaman sebagai PNG", () -> {
                    if (pdf == null) return "Pilih PDF dulu";
                    try (ParcelFileDescriptor fd = act.getContentResolver().openFileDescriptor(pdf, "r");
                         PdfRenderer r = new PdfRenderer(fd);
                         PdfRenderer.Page hal = r.openPage(s(a).isEmpty() ? 0 : Integer.parseInt(s(a)) - 1)) {
                        Bitmap bm = Bitmap.createBitmap(hal.getWidth() * 2, hal.getHeight() * 2, Bitmap.Config.ARGB_8888);
                        bm.eraseColor(Color.WHITE);
                        hal.render(bm, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                        return simpan(bm, Bitmap.CompressFormat.PNG, 100, "png");
                    }
                });
                break;
            case "nik-checker":
                a = isian("Nomor NIK (16 digit)", true);
                a.setInputType(InputType.TYPE_CLASS_NUMBER);
                a.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(16)});
                hasil.setText("Masukkan 16 digit NIK.");
                a.addTextChangedListener(new android.text.TextWatcher() {
                    public void beforeTextChanged(CharSequence t, int i, int j, int k) { }
                    public void onTextChanged(CharSequence t, int i, int j, int k) { }
                    public void afterTextChanged(android.text.Editable t) { hasil.setText(bacaNik(t.toString())); }
                });
                TextView catatan = teks(12);
                catatan.setText("Hanya membaca struktur angka di HP Anda. Bukan verifikasi Dukcapil dan tidak ada data yang dikirim.");
                root.addView(catatan);
                break;
            case "currency-converter": kurs(); break;
            case "phishing-check": phishing(); break;
            case "jadwal-sholat": sholat(); break;
            case "anime-quote": anime(); break;
            case "hari-libur": libur(); break;
            case "svg-ke-xml": svg(); break;
            case "pdf-merge": pdfGabung(); break;
            case "pdf-split": pdfPecah(); break;
            case "pdf-rotate": pdfPutar(); break;
            case "docx-to-pdf": docx(); break;
            case "qr-generator": qrBuat(); break;
            case "qr-reader": qrBaca(); break;
            case "image-editor": editor(); break;
            case "cek-wa": cekWa(); break;
            case "markdown-editor": markdown(); break;
            case "tts-customizer": suara(); break;
            case "kompres-kb": kompres(); break;
            case "watermark-foto": watermark(); break;
            case "image-cropper": potong(); break;
            case "ocr-teks": ocr(); break;
            case "sketsa-gambar": sketsa(); break;
            case "soundboard-indonesia": papan(); break;
            default:
                a = isian("Minimum", true);
                b = isian("Maksimum", true);
                tombol("Acak", () -> "" + java.util.concurrent.ThreadLocalRandom.current()
                        .nextLong(Long.parseLong(s(a)), Long.parseLong(s(b)) + 1));
        }
        if (hasil.getParent() == null) root.addView(hasil);
        tombol("Salin hasil", null);
        tombol("Buka versi web (fitur lengkap)", () -> {
            act.startActivity(MainActivity.intent(act).addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION).putExtra("rx_tool", id));
            return hasil.getText().toString();
        });
        ScrollView sv = new ScrollView(act);
        sv.setBackgroundColor(Color.parseColor("#0E0F14"));
        sv.setFitsSystemWindows(true);
        sv.addView(root);
        Dialog dlg = new Dialog(act, R.style.RxNative);
        dlg.setContentView(sv);
        dlg.show();
    }

    private void pilih() {
        tombol("Pilih gambar", () -> {
            act.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("image/*").addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION), PILIH);
            return "";
        });
    }

    private String simpan(Bitmap bm, Bitmap.CompressFormat f, int mutu, String ext) {
        if (f == Bitmap.CompressFormat.JPEG) {
            Bitmap putih = Bitmap.createBitmap(bm.getWidth(), bm.getHeight(), Bitmap.Config.ARGB_8888);
            Canvas k = new Canvas(putih);
            k.drawColor(Color.WHITE);
            k.drawBitmap(bm, 0, 0, null);
            bm = putih;
        }
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        bm.compress(f, mutu, o);
        keluaran = o.toByteArray();
        act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("image/" + (ext.equals("jpg") ? "jpeg" : ext)).putExtra(Intent.EXTRA_TITLE, "ryntax." + ext)
                .addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION), SIMPAN);
        return "Hasil " + keluaran.length / 1024 + " KB, pilih lokasi simpan";
    }

    static void terima(int req, int res, Intent data) {
        NativeVideoUrl.terima(req, res, data);
        NativeBatch.terima(req, res, data);
        NativeAnimasi.terima(req, res, data);
        NativeKonversi.terima(req, res, data);
        NativeHd.terima(req, res, data);
        NativeMockup.terima(req, res, data);
        NativeStudio3d.terima(req, res, data);
        NativeMedia.terima(req, res, data);
        if (req >= NativeKreasi.LATAR && req <= NativeKreasi.SIMPAN) { NativeKreasi.terima(req, res, data); return; }
        if (req >= NativeLatar.FOTO && req <= NativeLatar.SIMPAN) { NativeLatar.terima(req, res, data); return; }
        if (req == NativeFoto.PILIH || req == NativeFoto.SIMPAN) { NativeFoto.terima(req, res, data); return; }
        if (req == 7006 || req == 7007) { if (res == Activity.RESULT_OK && data != null && aktif != null) aktif.proses(data); return; }
        if (aktif == null || res != Activity.RESULT_OK || data == null) return;
        if (req == BANYAK) {
            aktif.uris.clear();
            ClipData banyak = data.getClipData();
            if (banyak == null) aktif.uris.add(data.getData());
            else for (int i = 0; i < banyak.getItemCount(); i++) aktif.uris.add(banyak.getItemAt(i).getUri());
            aktif.hasil.setText(aktif.uris.size() + " gambar dipilih");
        } else if (req == DOK) {
            aktif.pdf = data.getData();
            aktif.hasil.setText("PDF dipilih");
        } else if (req == PILIH || req == SIMPAN || req == 7005) aktif.berkas(req, data.getData());
    }

    private InputStream baca(Uri u) throws Exception { return act.getContentResolver().openInputStream(u); }

    private void berkas(int req, Uri uri) {
        try {
            if (req == 7005) {
                try (java.util.Scanner in = new java.util.Scanner(act.getContentResolver().openInputStream(uri), "UTF-8")) {
                    svgIn.setText(in.useDelimiter("\\A").hasNext() ? in.next() : "");
                }
                return;
            }
            if (req == SIMPAN && svgIn != null) {
                try (OutputStream out = act.getContentResolver().openOutputStream(uri)) { out.write(keluaran); }
                android.widget.Toast.makeText(act, "Tersimpan", android.widget.Toast.LENGTH_SHORT).show();
                return;
            }
            if (req == SIMPAN) {
                try (OutputStream out = act.getContentResolver().openOutputStream(uri)) { out.write(keluaran); }
                hasil.setText("Tersimpan (" + keluaran.length / 1024 + " KB)");
                return;
            }
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            try (InputStream in = baca(uri)) { BitmapFactory.decodeStream(in, null, o); }
            o.inSampleSize = 1;
            while (Math.max(o.outWidth, o.outHeight) / o.inSampleSize > 4096) o.inSampleSize *= 2;
            o.inJustDecodeBounds = false;
            try (InputStream in = baca(uri)) { gambar = BitmapFactory.decodeStream(in, null, o); }
            if (Build.VERSION.SDK_INT >= 24) try (InputStream in = baca(uri)) {
                int r = new android.media.ExifInterface(in).getAttributeInt("Orientation", 1);
                int derajat = r == 3 ? 180 : r == 6 ? 90 : r == 8 ? 270 : 0;
                if (derajat != 0) {
                    Matrix m = new Matrix();
                    m.postRotate(derajat);
                    gambar = Bitmap.createBitmap(gambar, 0, 0, gambar.getWidth(), gambar.getHeight(), m, true);
                }
            }
            hasil.setText(gambar.getWidth() + " × " + gambar.getHeight() + " px");
        } catch (Exception e) { hasil.setText("Gagal memproses gambar"); }
    }

    private static String bmr(double berat, double tinggi, double usia, int k) {
        double v = 10 * berat + 6.25 * tinggi - 5 * usia + k;
        return String.format("BMR: %.0f kkal\nTDEE\nJarang gerak: %.0f\nRingan: %.0f\nSedang: %.0f\nBerat: %.0f\nSangat berat: %.0f",
                v, v * 1.2, v * 1.375, v * 1.55, v * 1.725, v * 1.9);
    }

    private static String jam(long ms) { return String.format("%02d:%02d.%02d", ms / 60000, ms / 1000 % 60, ms % 1000 / 10); }

    private static SimpleDateFormat format() {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        f.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
        f.setLenient(false);
        return f;
    }

    private static long tanggal(EditText e) throws Exception { return format().parse(s(e).trim()).getTime(); }

    private String minta(String mime, int kodeMinta, boolean banyak) {
        act.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime)
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, banyak).addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION), kodeMinta);
        return "";
    }

    private String simpanPdf(PdfDocument dok) throws Exception {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        dok.writeTo(o);
        dok.close();
        keluaran = o.toByteArray();
        act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/pdf").putExtra(Intent.EXTRA_TITLE, "ryntax.pdf")
                .addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION), SIMPAN);
        return "Pilih lokasi simpan";
    }

    private Spinner daftar(String[] isi) {
        Spinner sp = new Spinner(act);
        sp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, isi));
        root.addView(sp);
        return sp;
    }

    private static String angka(double v) {
        return new java.math.BigDecimal(v).round(new java.math.MathContext(10)).stripTrailingZeros().toPlainString();
    }

    private static int warna(String t) {
        t = t.trim();
        return Color.parseColor(t.startsWith("#") ? t : "#" + t);
    }

    private static String kode(int w) {
        float[] h = new float[3];
        Color.colorToHSV(w, h);
        double l = h[2] * (1 - h[1] / 2), j = l <= 0 || l >= 1 ? 0 : (h[2] - l) / Math.min(l, 1 - l);
        return String.format("#%06X\nRGB(%d, %d, %d)\nHSL(%.0f, %.0f%%, %.0f%%)", w & 0xFFFFFF,
                Color.red(w), Color.green(w), Color.blue(w), h[0], j * 100, l * 100);
    }

    /* Pembaca rumus: + - * / % ^ kurung dan fungsi. */
    private static final class Hitung {
        private final String t;
        private final boolean derajat;
        private int i;

        Hitung(String rumus, boolean derajat) {
            t = rumus.replace(" ", "").replace("×", "*").replace("÷", "/").replace("π", "pi").replace(',', '.');
            this.derajat = derajat;
        }

        double hasil() throws Exception {
            double v = jumlah();
            if (i < t.length()) throw new Exception();
            return v;
        }

        private boolean makan(char c) {
            if (i < t.length() && t.charAt(i) == c) { i++; return true; }
            return false;
        }

        private double jumlah() throws Exception {
            double v = kali();
            while (true) {
                if (makan('+')) v += kali();
                else if (makan('-')) v -= kali();
                else return v;
            }
        }

        private double kali() throws Exception {
            double v = pangkat();
            while (true) {
                if (makan('*')) v *= pangkat();
                else if (makan('/')) v /= pangkat();
                else if (makan('%')) v %= pangkat();
                else return v;
            }
        }

        private double pangkat() throws Exception {
            if (makan('-')) return -pangkat();
            double v = nilai();
            return makan('^') ? Math.pow(v, pangkat()) : v;
        }

        private double nilai() throws Exception {
            if (makan('(')) {
                double v = jumlah();
                if (!makan(')')) throw new Exception();
                return v;
            }
            int m = i;
            while (i < t.length() && Character.isLetter(t.charAt(i))) i++;
            if (i > m) {
                String n = t.substring(m, i);
                if (n.equals("pi")) return Math.PI;
                if (n.equals("e")) return Math.E;
                double x = nilai(), r = derajat ? Math.toRadians(x) : x;
                switch (n) {
                    case "sin": return bulat(Math.sin(r));
                    case "cos": return bulat(Math.cos(r));
                    case "tan": return bulat(Math.tan(r));
                    case "sqrt": return Math.sqrt(x);
                    case "log": return Math.log10(x);
                    case "ln": return Math.log(x);
                    case "abs": return Math.abs(x);
                    default: throw new Exception();
                }
            }
            while (i < t.length() && (Character.isDigit(t.charAt(i)) || t.charAt(i) == '.')) i++;
            return Double.parseDouble(t.substring(m, i));
        }

        private static double bulat(double v) { return Math.abs(v) < 1e-12 ? 0 : v; }
    }

    private static String json(String t, int indent) throws Exception {
        org.json.JSONTokener k = new org.json.JSONTokener(t);
        Object o = k.nextValue();
        if (k.nextClean() != 0) return "JSON tidak valid";
        String r;
        if (o instanceof org.json.JSONObject) {
            org.json.JSONObject j = (org.json.JSONObject) o;
            r = indent > 0 ? j.toString(indent) : j.toString();
        } else if (o instanceof org.json.JSONArray) {
            org.json.JSONArray j = (org.json.JSONArray) o;
            r = indent > 0 ? j.toString(indent) : j.toString();
        } else return "JSON tidak valid";
        return r.replace("\\/", "/");
    }

    private static String beda(String[] x, String[] y) {
        if ((long) x.length * y.length > 1000000L) return "Teks terlalu panjang";
        int[][] l = new int[x.length + 1][y.length + 1];
        for (int i = x.length - 1; i >= 0; i--)
            for (int j = y.length - 1; j >= 0; j--)
                l[i][j] = x[i].equals(y[j]) ? l[i + 1][j + 1] + 1 : Math.max(l[i + 1][j], l[i][j + 1]);
        StringBuilder r = new StringBuilder();
        int i = 0, j = 0;
        while (i < x.length || j < y.length) {
            if (i < x.length && j < y.length && x[i].equals(y[j])) { r.append("  ").append(x[i++]); j++; }
            else if (j >= y.length || (i < x.length && l[i + 1][j] >= l[i][j + 1])) r.append("- ").append(x[i++]);
            else r.append("+ ").append(y[j++]);
            r.append('\n');
        }
        return r.toString();
    }

    private static String bacaNik(String v) {
        if (v.isEmpty()) return "Masukkan 16 digit NIK.";
        if (!v.matches("[0-9]{16}")) return "NIK harus 16 digit angka (" + v.length() + "/16).";
        String[] prov = ("11:Aceh,12:Sumatera Utara,13:Sumatera Barat,14:Riau,15:Jambi,16:Sumatera Selatan,17:Bengkulu,18:Lampung,19:Kep. Bangka Belitung,21:Kepulauan Riau,"
                + "31:DKI Jakarta,32:Jawa Barat,33:Jawa Tengah,34:DI Yogyakarta,35:Jawa Timur,36:Banten,51:Bali,52:Nusa Tenggara Barat,53:Nusa Tenggara Timur,"
                + "61:Kalimantan Barat,62:Kalimantan Tengah,63:Kalimantan Selatan,64:Kalimantan Timur,65:Kalimantan Utara,71:Sulawesi Utara,72:Sulawesi Tengah,73:Sulawesi Selatan,74:Sulawesi Tenggara,75:Gorontalo,76:Sulawesi Barat,"
                + "81:Maluku,82:Maluku Utara,91:Papua,92:Papua Barat,93:Papua Selatan,94:Papua Tengah,95:Papua Pegunungan,96:Papua Barat Daya").split(",");
        String nama = "Kode tidak dikenal (" + v.substring(0, 2) + ")";
        for (String x : prov) if (x.startsWith(v.substring(0, 2) + ":")) nama = x.substring(3);
        int d = Integer.parseInt(v.substring(6, 8)), m = Integer.parseInt(v.substring(8, 10)), yy = Integer.parseInt(v.substring(10, 12));
        boolean p = d > 40;
        if (p) d -= 40;
        java.util.Calendar now = java.util.Calendar.getInstance();
        int y = (yy <= now.get(java.util.Calendar.YEAR) % 100 ? 2000 : 1900) + yy;
        java.util.Calendar t = java.util.Calendar.getInstance();
        t.clear();
        t.setLenient(false);
        t.set(y, m - 1, d);
        try { t.getTimeInMillis(); } catch (Exception e) { return "Tanggal lahir pada NIK tidak valid."; }
        int usia = now.get(java.util.Calendar.YEAR) - y;
        int bln = now.get(java.util.Calendar.MONTH);
        if (bln < m - 1 || (bln == m - 1 && now.get(java.util.Calendar.DAY_OF_MONTH) < d)) usia--;
        return "Format NIK valid\n\nProvinsi: " + nama + "\nKode kab/kota: " + v.substring(0, 4) + "\nKode kecamatan: " + v.substring(0, 6)
                + "\nTanggal lahir: " + new java.text.SimpleDateFormat("d MMMM yyyy", new java.util.Locale("id", "ID")).format(t.getTime())
                + "\nPerkiraan usia: " + usia + " tahun\nJenis kelamin: " + (p ? "Perempuan (tanggal +40)" : "Laki-laki") + "\nNomor urut: " + v.substring(12);
    }

    private void info(String x) { TextView t = teks(12); t.setText(x); root.addView(t); }
    private void dengar(EditText e, final Runnable r) {
        e.addTextChangedListener(new android.text.TextWatcher() {
            public void beforeTextChanged(CharSequence t, int i, int j, int k) { }
            public void onTextChanged(CharSequence t, int i, int j, int k) { r.run(); }
            public void afterTextChanged(android.text.Editable t) { }
        });
    }
    private void kurs() {
        final String[] kode = {"IDR","USD","EUR","SGD","MYR","JPY","SAR","AUD"}, tujuan = {"USD","IDR","EUR","SGD"};
        final double[] r = {1,16250,17580,12180,3480,108.5,4330,10580};
        final int[] p = {0, 0}, peta = {1,0,2,3};
        final Button da = new Button(act), ke = new Button(act);
        root.addView(da); root.addView(ke);
        final EditText v = isian("Jumlah", true);
        Runnable hit = () -> {
            double n; try { n = d(v); } catch (Exception e) { n = 0; }
            java.text.NumberFormat f = java.text.NumberFormat.getInstance(new java.util.Locale("id", "ID"));
            f.setMaximumFractionDigits(2);
            da.setText("Dari: " + kode[p[0]]); ke.setText("Ke: " + kode[p[1]]);
            hasil.setText(java.math.BigDecimal.valueOf(n).stripTrailingZeros().toPlainString() + " " + kode[p[0]] + " \u2248 " + f.format(n * r[p[0]] / r[p[1]]) + " " + kode[p[1]]);
        };
        da.setOnClickListener(x -> new android.app.AlertDialog.Builder(act).setItems(kode, (g, i) -> { p[0] = i; hit.run(); }).show());
        ke.setOnClickListener(x -> new android.app.AlertDialog.Builder(act).setItems(tujuan, (g, i) -> { p[1] = peta[i]; hit.run(); }).show());
        dengar(v, hit);
        v.setText("1");
        info("Kurs snapshot referensi perkiraan, bukan kurs real-time bank.");
    }
    private void phishing() {
        final EditText u = isian("URL yang ingin dicek", false);
        tombol("Periksa", () -> cekUrl(s(u).trim()));
        info("Pemeriksaan heuristik di HP, tanpa mengirim URL ke server. Bukan jaminan: status Aman tetap bisa berbahaya.");
    }
    private static String cekUrl(String raw) {
        if (raw.isEmpty()) return "";
        String full = raw.toLowerCase(java.util.Locale.ROOT), h;
        java.net.URL u;
        try {
            u = new java.net.URL(full.matches("^[a-z][a-z0-9+.-]*://.*") ? raw : "http://" + raw);
            h = java.net.IDN.toASCII(u.getHost()).toLowerCase(java.util.Locale.ROOT);
            if (h.isEmpty() || h.contains(" ")) throw new Exception();
        } catch (Exception e) { return "Format URL tidak valid."; }
        int[] n = {0};
        StringBuilder b = new StringBuilder();
        Tambah add = (x, t) -> { n[0] += x; b.append("\n- ").append(t); };
        if (u.getProtocol().equals("http") && !full.startsWith("https:")) add.accept(1, "Tidak memakai HTTPS.");
        if (raw.length() > 75) add.accept(1, "URL sangat panjang (" + raw.length() + " karakter).");
        if (h.matches("(\\d{1,3}\\.){3}\\d{1,3}")) add.accept(3, "Memakai alamat IP, bukan nama domain.");
        if (raw.contains("@")) add.accept(3, "Mengandung karakter @ yang bisa menyamarkan tujuan sebenarnya.");
        if (h.contains("xn--")) add.accept(2, "Domain memakai punycode (bisa meniru huruf lain).");
        if (h.split("\\.").length > 4) add.accept(2, "Subdomain terlalu banyak.");
        if (h.length() - h.replace("-", "").length() >= 2) add.accept(1, "Banyak tanda hubung pada domain.");
        java.util.List<String> kw = new ArrayList<>();
        for (String k : "login verify verifikasi secure account akun update password konfirmasi hadiah gratis bank signin".split(" ")) if (full.contains(k)) kw.add(k);
        if (kw.size() >= 2) add.accept(2, "Banyak kata pancingan: " + android.text.TextUtils.join(", ", kw) + ".");
        else if (kw.size() == 1) add.accept(1, "Mengandung kata pancingan: " + kw.get(0) + ".");
        if (h.matches("(.*\\.)?(bit\\.ly|tinyurl\\.com|t\\.co|goo\\.gl|s\\.id|cutt\\.ly|is\\.gd)")) add.accept(1, "Memakai layanan pemendek URL.");
        if (h.matches(".*\\.(xyz|top|click|tk|ml|gq|cf|work|zip|icu)")) add.accept(1, "Domain dengan akhiran yang sering disalahgunakan.");
        if (u.getPort() != -1 && u.getPort() != 80 && u.getPort() != 443) add.accept(1, "Memakai port tidak biasa (" + u.getPort() + ").");
        if (raw.split("%[0-9a-fA-F]{2}", -1).length > 4) add.accept(1, "Banyak karakter ter-encode (%xx).");
        return (n[0] >= 4 ? "Berisiko" : n[0] >= 2 ? "Waspada" : "Aman") + "\nSkor risiko: " + n[0] + "\n" + b;
    }
    private void sholat() {
        final android.widget.AutoCompleteTextView c = new android.widget.AutoCompleteTextView(act);
        c.setAdapter(new android.widget.ArrayAdapter<>(act, android.R.layout.simple_dropdown_item_1line, new String[]{"Jakarta","Bandung","Surabaya","Medan","Semarang","Yogyakarta","Makassar","Palembang","Denpasar","Balikpapan","Banjarmasin","Pontianak","Manado","Padang","Pekanbaru","Batam","Bandar Lampung","Malang","Bogor","Bekasi","Tangerang","Depok","Surakarta","Samarinda","Pontianak","Jayapura","Ambon","Mataram","Kupang","Banda Aceh","Jambi","Bengkulu","Pangkal Pinang","Palu","Kendari","Gorontalo","Cirebon","Tasikmalaya","Serang","Sorong"}));
        c.setThreshold(1); c.setSingleLine(); c.setText("Jakarta"); c.setTextColor(Color.WHITE);
        root.addView(c);
        Aksi muat = () -> {
            final String k = s(c).trim();
            if (k.isEmpty()) return "";
            new Thread(() -> {
                String out;
                try {
                    String tgl = new java.text.SimpleDateFormat("dd-MM-yyyy", java.util.Locale.US).format(new java.util.Date());
                    java.net.HttpURLConnection h = (java.net.HttpURLConnection) new java.net.URL("https://api.aladhan.com/v1/timingsByCity/" + tgl + "?city=" + Uri.encode(k) + "&country=Indonesia&method=20").openConnection();
                    h.setConnectTimeout(15000); h.setReadTimeout(15000);
                    String body;
                    try (java.util.Scanner in = new java.util.Scanner(h.getInputStream(), "UTF-8")) { body = in.useDelimiter("\\A").next(); }
                    org.json.JSONObject d = new org.json.JSONObject(body).getJSONObject("data"), t = d.getJSONObject("timings");
                    out = k + " \u00b7 " + d.getJSONObject("date").getString("readable") + "\n\nSubuh: " + t.getString("Fajr") + "\nTerbit: " + t.getString("Sunrise") + "\nDzuhur: " + t.getString("Dhuhr")
                            + "\nAshar: " + t.getString("Asr") + "\nMaghrib: " + t.getString("Maghrib") + "\nIsya: " + t.getString("Isha");
                } catch (Exception e) { out = "Gagal memuat jadwal. Periksa nama kota dan koneksi internet."; }
                final String o = out;
                act.runOnUiThread(() -> hasil.setText(o));
            }).start();
            return "Memuat...";
        };
        tombol("Tampilkan", muat);
        c.setOnEditorActionListener((v, i, e) -> { try { hasil.setText(muat.jalan()); } catch (Exception x) { } return true; });
        try { hasil.setText(muat.jalan()); } catch (Exception x) { }
        info("Sumber: API Aladhan (metode Kemenag RI). Hasil bisa berbeda beberapa menit dari jadwal setempat.");
    }
    private static String kutip(String[] x) { return "\u201c" + x[0] + "\u201d \u2014 " + x[1] + ", " + x[2]; }
    private void anime() {
        final String[][] q = {{"Aku akan menjadi Raja Bajak Laut!","Monkey D. Luffy","One Piece"},{"Orang yang melanggar aturan memang sampah, tapi yang meninggalkan temannya lebih buruk dari sampah.","Kakashi Hatake","Naruto"},{"Aku tidak akan lari lagi. Itulah jalan ninjaku!","Naruto Uzumaki","Naruto"},{"Manusia tidak bisa mendapatkan sesuatu tanpa mengorbankan sesuatu yang setara.","Edward Elric","Fullmetal Alchemist"},{"Dunia ini kejam, tapi juga sangat indah.","Mikasa Ackerman","Attack on Titan"},{"Kalau kau tidak bertarung, kau tidak akan bisa menang.","Eren Yeager","Attack on Titan"},{"Aku akan menjadi dewa di dunia yang baru.","Light Yagami","Death Note"},{"Yang bisa kita lakukan hanyalah memilih dengan keyakinan agar tidak menyesal nanti.","Levi Ackerman","Attack on Titan"}};
        final java.util.Random r = new java.util.Random();
        final EditText cari = isian("Cari kutipan, karakter, atau anime", false);
        root.addView(hasil);
        tombol("Kutipan acak", () -> kutip(q[r.nextInt(q.length)]));
        final LinearLayout daftar = new LinearLayout(act);
        daftar.setOrientation(LinearLayout.VERTICAL);
        root.addView(daftar);
        Runnable isi = () -> {
            daftar.removeAllViews();
            String k = s(cari).trim().toLowerCase();
            for (String[] x : q) if (android.text.TextUtils.join(" ", x).toLowerCase().contains(k)) {
                Button t = new Button(act);
                t.setAllCaps(false); t.setText(kutip(x));
                t.setOnClickListener(v -> hasil.setText(kutip(x)));
                daftar.addView(t);
            }
            if (daftar.getChildCount() == 0) { TextView t = teks(14); t.setText("Tidak ada kutipan yang cocok."); daftar.addView(t); }
        };
        dengar(cari, isi);
        isi.run();
        hasil.setText(kutip(q[r.nextInt(q.length)]));
        info("Terjemahan bebas ke bahasa Indonesia, hak cipta karakter dan serial milik pemiliknya.");
    }

    private EditText svgIn;
    private void libur() {
        final String[] tetap = {"1|1|Tahun Baru Masehi|libur","5|1|Hari Buruh Internasional|libur","6|1|Hari Lahir Pancasila|libur","8|17|HUT Kemerdekaan RI|libur","12|25|Hari Raya Natal|libur","4|21|Hari Kartini|peringatan","5|2|Hari Pendidikan Nasional|peringatan","5|20|Hari Kebangkitan Nasional|peringatan","10|28|Hari Sumpah Pemuda|peringatan","11|10|Hari Pahlawan|peringatan","11|25|Hari Guru Nasional|peringatan","12|22|Hari Ibu|peringatan"}, pindah = {"1|16|Isra Mi'raj Nabi Muhammad SAW|libur","2|17|Tahun Baru Imlek 2577|libur","3|19|Hari Suci Nyepi (Tahun Baru Saka 1948)|libur","3|21|Idul Fitri 1447 H|libur","3|22|Idul Fitri 1447 H|libur","4|3|Wafat Yesus Kristus|libur","5|14|Kenaikan Yesus Kristus|libur","5|27|Idul Adha 1447 H|libur","5|31|Hari Raya Waisak 2570|libur","6|16|Tahun Baru Islam 1448 H|libur","8|25|Maulid Nabi Muhammad SAW|libur"};
        final java.util.List<Object[]> all = new ArrayList<>();
        for (int y = 2026; y <= 2027; y++) for (String[] src : new String[][]{tetap, pindah}) for (String x : src) {
            String[] e = x.split("\\|");
            if (y == 2027 && (src == pindah || !e[3].equals("libur"))) continue;
            java.util.Calendar c = java.util.Calendar.getInstance();
            c.clear(); c.set(y, Integer.parseInt(e[0]) - 1, Integer.parseInt(e[1]));
            all.add(new Object[]{c, e[2], e[3]});
        }
        java.util.Collections.sort(all, (x, y) -> ((java.util.Calendar) x[0]).compareTo((java.util.Calendar) y[0]));
        final java.util.Calendar hari = java.util.Calendar.getInstance();
        hari.set(java.util.Calendar.HOUR_OF_DAY, 0); hari.set(java.util.Calendar.MINUTE, 0); hari.set(java.util.Calendar.SECOND, 0); hari.set(java.util.Calendar.MILLISECOND, 0);
        final java.util.Locale id = new java.util.Locale("id", "ID");
        hasil.setText("Tidak ada data libur mendatang.");
        for (Object[] e : all) {
            java.util.Calendar c = (java.util.Calendar) e[0];
            if (!e[2].equals("libur") || c.before(hari)) continue;
            long n = Math.round((c.getTimeInMillis() - hari.getTimeInMillis()) / 864e5);
            hasil.setText("Libur terdekat\n" + e[1] + "\n" + (n == 0 ? "Hari ini!" : n + " hari lagi") + "\n" + new java.text.SimpleDateFormat("EEEE, d MMMM yyyy", id).format(c.getTime()));
            break;
        }
        root.addView(hasil);
        final String[] bulan = "Semua bulan,Januari,Februari,Maret,April,Mei,Juni,Juli,Agustus,September,Oktober,November,Desember".split(",");
        final Button pilih = new Button(act);
        root.addView(pilih);
        final LinearLayout daftar = new LinearLayout(act);
        daftar.setOrientation(LinearLayout.VERTICAL);
        root.addView(daftar);
        isiLibur(all, hari, pilih, daftar, bulan, 0);
        pilih.setOnClickListener(v -> new android.app.AlertDialog.Builder(act).setItems(bulan, (g, i) -> isiLibur(all, hari, pilih, daftar, bulan, i)).show());
        info("Tanggal hari raya yang berpindah tiap tahun dan tahun 2027 hanya memuat hari tetap. Cocokkan dengan SKB 3 Menteri terbaru sebelum dipakai resmi.");
    }
    private void isiLibur(java.util.List<Object[]> all, java.util.Calendar hari, Button pilih, LinearLayout daftar, String[] bulan, int m) {
        pilih.setText("Filter bulan: " + bulan[m]);
        daftar.removeAllViews();
        for (Object[] e : all) {
            java.util.Calendar c = (java.util.Calendar) e[0];
            if (c.get(java.util.Calendar.YEAR) != 2026 || (m != 0 && c.get(java.util.Calendar.MONTH) + 1 != m)) continue;
            TextView t = teks(15);
            t.setPadding(0, 16, 0, 16);
            t.setText(e[1] + "\n" + new java.text.SimpleDateFormat("EEEE, d MMMM", new java.util.Locale("id", "ID")).format(c.getTime()) + "  \u00b7  " + (e[2].equals("libur") ? "LIBUR" : "PERINGATAN"));
            if (c.before(hari)) t.setTextColor(Color.GRAY);
            daftar.addView(t);
        }
        if (daftar.getChildCount() == 0) { TextView t = teks(14); t.setText("Tidak ada data pada bulan ini."); daftar.addView(t); }
    }
    private void svg() {
        final Button file = new Button(act);
        file.setText("Pilih file SVG"); file.setAllCaps(false);
        file.setOnClickListener(v -> act.startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("image/svg+xml").addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION), 7005));
        root.addView(file);
        svgIn = isian("Atau tempel kode SVG", false);
        svgIn.setMinLines(6); svgIn.setMaxLines(10);
        tombol("Ubah ke XML", () -> {
            String raw = s(svgIn).trim();
            if (raw.isEmpty()) return "Tempel kode SVG atau pilih file dulu.";
            try {
                javax.xml.parsers.DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(new org.xml.sax.InputSource(new java.io.StringReader(raw)));
            } catch (Exception e) { return "Kode SVG tidak valid / bukan XML yang benar."; }
            StringBuilder b = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"no\"?>\n");
            String indent = "";
            for (String n : raw.replaceAll(">\\s*<", "><").split("(?=<)")) {
                if (n.isEmpty()) continue;
                if (n.startsWith("</") && indent.length() >= 2) indent = indent.substring(2);
                b.append(indent).append(n).append('\n');
                if (n.matches("<[^!?/][^>]*[^/]>") && !n.matches("(?s).*</[^>]+>")) indent += "  ";
            }
            return b.toString().trim();
        });
        final Button unduh = new Button(act);
        unduh.setText("Unduh .xml"); unduh.setAllCaps(false);
        unduh.setOnClickListener(v -> {
            if (!hasil.getText().toString().startsWith("<?xml")) return;
            keluaran = hasil.getText().toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
            act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/xml").putExtra(Intent.EXTRA_TITLE, "hasil.xml").addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION), SIMPAN);
        });
        root.addView(unduh);
    }

    private interface Ambil { void ambil(Intent d) throws Exception; }
    private Ambil lanjut;
    private Button tkn(String l, Runnable r) { Button b = new Button(act); b.setText(l); b.setAllCaps(false); b.setOnClickListener(v -> r.run()); root.addView(b); return b; }
    private void ambilFile(String mime, boolean multi, Ambil a) { lanjut = a; act.startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multi), 7006); }
    private void proses(Intent d) { try { lanjut.ambil(d); } catch (Throwable e) { hasil.setText("Gagal: " + e.getMessage()); } }
    private java.io.InputStream masuk(Uri u) throws Exception { return act.getContentResolver().openInputStream(u); }
    private void simpanFile(String mime, String nama, byte[] b) { keluaran = b; act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, nama), SIMPAN); }
    private void salin(String t) { ((ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("hasil", t)); }
    private void simpanBox(com.tom_roush.pdfbox.pdmodel.PDDocument d, String nama) throws Exception {
        java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); d.save(o); d.close();
        final byte[] isi = o.toByteArray();
        act.runOnUiThread(() -> { if (aktif == this && !act.isFinishing()) simpanFile("application/pdf", nama, isi); });
    }

    private boolean pdfSibuk;
    private interface KerjaPdf { String jalan() throws Exception; }

    /* PDF besar diolah di latar agar layar tidak macet (ANR) */
    private void olahPdf(KerjaPdf k) {
        if (pdfSibuk) return;
        pdfSibuk = true;
        hasil.setText("Memproses PDF…");
        new Thread(() -> {
            String pesan;
            try { pesan = k.jalan(); } catch (Throwable e) { pesan = "Gagal: " + e.getMessage(); }
            final String p = pesan;
            act.runOnUiThread(() -> { pdfSibuk = false; hasil.setText(p); });
        }).start();
    }

    private void pdfGabung() {
        com.tom_roush.pdfbox.android.PDFBoxResourceLoader.init(act);
        tkn("Pilih PDF & gabung", () -> ambilFile("application/pdf", true, d -> {
            android.content.ClipData c = d.getClipData();
            if (c == null || c.getItemCount() < 2) { hasil.setText("Pilih minimal 2 file PDF."); return; }
            olahPdf(() -> {
            com.tom_roush.pdfbox.pdmodel.PDDocument out = new com.tom_roush.pdfbox.pdmodel.PDDocument();
            java.util.List<com.tom_roush.pdfbox.pdmodel.PDDocument> src = new ArrayList<>();
            for (int i = 0; i < c.getItemCount(); i++) { src.add(com.tom_roush.pdfbox.pdmodel.PDDocument.load(masuk(c.getItemAt(i).getUri()))); new com.tom_roush.pdfbox.multipdf.PDFMergerUtility().appendDocument(out, src.get(i)); }
            simpanBox(out, "gabung.pdf");
            for (com.tom_roush.pdfbox.pdmodel.PDDocument x : src) x.close();
            return c.getItemCount() + " PDF digabung.";
            });
        }));
    }
    private void pdfPecah() {
        com.tom_roush.pdfbox.android.PDFBoxResourceLoader.init(act);
        final EditText r = isian("Rentang halaman, mis. 1-3 atau 1,3,5", false); r.setText("1-3");
        tkn("Pilih PDF & pecah", () -> ambilFile("application/pdf", false, d -> {
            final String rentang = s(r);
            olahPdf(() -> {
            com.tom_roush.pdfbox.pdmodel.PDDocument x = com.tom_roush.pdfbox.pdmodel.PDDocument.load(masuk(d.getData()));
            int total = x.getNumberOfPages();
            java.util.Set<Integer> n = new java.util.HashSet<>();
            for (String q : rentang.split(",")) {
                String[] a = q.trim().split("-");
                if (q.trim().isEmpty()) continue;
                int dari = Math.max(1, Integer.parseInt(a[0].trim())), sampai = Math.min(total, Integer.parseInt(a[a.length - 1].trim()));
                for (int i = dari; i <= sampai; i++) n.add(i);
            }
            if (n.isEmpty()) { x.close(); return "Tidak ada halaman pada rentang itu (PDF berisi " + total + " halaman)."; }
            for (int i = total; i >= 1; i--) if (!n.contains(i)) x.removePage(i - 1);
            simpanBox(x, "pecahan.pdf");
            return n.size() + " halaman diambil.";
            });
        }));
    }
    private void pdfPutar() {
        com.tom_roush.pdfbox.android.PDFBoxResourceLoader.init(act);
        for (int deg : new int[]{90, -90, 180}) tkn("Pilih PDF & putar " + deg + "°", () -> ambilFile("application/pdf", false, d -> {
            olahPdf(() -> {
            com.tom_roush.pdfbox.pdmodel.PDDocument x = com.tom_roush.pdfbox.pdmodel.PDDocument.load(masuk(d.getData()));
            for (com.tom_roush.pdfbox.pdmodel.PDPage g : x.getPages()) g.setRotation((g.getRotation() + deg + 360) % 360);
            simpanBox(x, "pdf-diputar.pdf");
            return "Semua halaman diputar " + deg + "°.";
            });
        }));
    }
    private void docx() {
        tkn("Pilih DOCX & konversi ke PDF", () -> ambilFile("application/vnd.openxmlformats-officedocument.wordprocessingml.document", false, d -> {
            String t = null;
            try (java.util.zip.ZipInputStream z = new java.util.zip.ZipInputStream(masuk(d.getData()))) {
                for (java.util.zip.ZipEntry e; (e = z.getNextEntry()) != null; ) if (e.getName().equals("word/document.xml")) { t = new java.util.Scanner(z, "UTF-8").useDelimiter("\\A").next(); break; }
            }
            t = t.replace("</w:p>", "\n\n").replace("<w:tab/>", "\t").replaceAll("<[^>]+>", "").replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'").replace("&amp;", "&");
            android.graphics.pdf.PdfDocument pdf = new android.graphics.pdf.PdfDocument();
            android.graphics.Paint c = new android.graphics.Paint(); c.setTextSize(16);
            android.graphics.pdf.PdfDocument.PageInfo info = new android.graphics.pdf.PdfDocument.PageInfo.Builder(595, 842, 1).create();
            android.graphics.pdf.PdfDocument.Page h = pdf.startPage(info);
            int y = 20;
            for (String l : t.split("\n", -1)) {
                if (y > 280) { pdf.finishPage(h); h = pdf.startPage(info); y = 20; }
                h.getCanvas().drawText(l.substring(0, Math.min(95, l.length())), 56.7f, y * 2.8346f, c); y += 7;
            }
            pdf.finishPage(h);
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); pdf.writeTo(o); pdf.close();
            simpanFile("application/pdf", "dokumen.pdf", o.toByteArray());
        }));
    }
    private void qrBuat() {
        final EditText t = isian("Teks atau URL", false);
        final int[] size = {512};
        final String[] ec = {"M"};
        final android.widget.ImageView v = new android.widget.ImageView(act);
        final Bitmap[] bm = {null};
        Runnable draw = () -> {
            bm[0] = null; v.setImageDrawable(null); hasil.setText(s(t));
            if (s(t).trim().isEmpty()) return;
            try {
                java.util.Map<com.google.zxing.EncodeHintType, Object> h = new java.util.HashMap<>();
                h.put(com.google.zxing.EncodeHintType.ERROR_CORRECTION, com.google.zxing.qrcode.decoder.ErrorCorrectionLevel.valueOf(ec[0]));
                h.put(com.google.zxing.EncodeHintType.CHARACTER_SET, "UTF-8");
                com.google.zxing.common.BitMatrix m = new com.google.zxing.qrcode.QRCodeWriter().encode(s(t), com.google.zxing.BarcodeFormat.QR_CODE, size[0], size[0], h);
                int[] px = new int[size[0] * size[0]];
                for (int i = 0; i < px.length; i++) px[i] = m.get(i % size[0], i / size[0]) ? Color.BLACK : Color.WHITE;
                bm[0] = Bitmap.createBitmap(px, size[0], size[0], Bitmap.Config.ARGB_8888); v.setImageBitmap(bm[0]);
            } catch (Exception e) { hasil.setText("Teks terlalu panjang untuk QR."); }
        };
        final String[] sz = {"256", "512", "1024"}, lv = {"L", "M", "Q", "H"};
        tkn("Ukuran unduhan", () -> new android.app.AlertDialog.Builder(act).setItems(sz, (g, i) -> { size[0] = Integer.parseInt(sz[i]); draw.run(); }).show());
        tkn("Koreksi kesalahan", () -> new android.app.AlertDialog.Builder(act).setItems(lv, (g, i) -> { ec[0] = lv[i]; draw.run(); }).show());
        root.addView(v, new LinearLayout.LayoutParams(-1, 700));
        dengar(t, draw);
        tkn("Unduh PNG", () -> { if (bm[0] == null) return; java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); bm[0].compress(Bitmap.CompressFormat.PNG, 100, o); simpanFile("image/png", "qr.png", o.toByteArray()); });
        tkn("Salin gambar", () -> {
            if (bm[0] == null) return;
            try {
                java.io.File f = new java.io.File(act.getCacheDir(), "qr.png");
                try (OutputStream o = new java.io.FileOutputStream(f)) { bm[0].compress(Bitmap.CompressFormat.PNG, 100, o); }
                ((ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newUri(act.getContentResolver(), "qr", androidx.core.content.FileProvider.getUriForFile(act, act.getPackageName() + ".fileprovider", f)));
            } catch (Exception e) { hasil.setText("Gagal menyalin gambar."); }
        });
    }
    private void qrBaca() {
        tkn("Pilih gambar", () -> ambilFile("image/*", false, d -> {
            Bitmap b = BitmapFactory.decodeStream(masuk(d.getData()));
            float k = Math.min(1f, 1000f / Math.max(b.getWidth(), b.getHeight()));
            b = Bitmap.createScaledBitmap(b, (int) (b.getWidth() * k), (int) (b.getHeight() * k), true);
            int w = b.getWidth(), h = b.getHeight(); int[] px = new int[w * h]; b.getPixels(px, 0, w, 0, 0, w, h);
            try { hasil.setText(new com.google.zxing.qrcode.QRCodeReader().decode(new com.google.zxing.BinaryBitmap(new com.google.zxing.common.HybridBinarizer(new com.google.zxing.RGBLuminanceSource(w, h, px)))).getText()); }
            catch (Exception e) { hasil.setText("QR tidak ditemukan. Coba gambar yang lebih jelas."); }
        }));
        tkn("Buka kamera", () -> {
            lanjut = d -> hasil.setText(d.getStringExtra("SCAN_RESULT"));
            new com.google.zxing.integration.android.IntentIntegrator(act).setRequestCode(7007).setDesiredBarcodeFormats("QR_CODE").setPrompt("Arahkan kamera ke QR code...").setOrientationLocked(false).initiateScan();
        });
        tkn("Buka tautan", () -> { String u = hasil.getText().toString(); if (u.matches("(?i)https?://.*")) act.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(u))); });
    }
    private void editor() {
        final android.widget.ImageView v = new android.widget.ImageView(act); v.setAdjustViewBounds(true);
        final Bitmap[] src = {null}, out = {null};
        final String[] nama = {"Kecerahan", "Kontras", "Saturasi", "Abu-abu", "Blur (px)"};
        final int[] min = {20, 20, 0, 0, 0}, max = {180, 180, 200, 100, 8}, val = {100, 100, 100, 0, 0};
        Runnable draw = () -> {
            if (src[0] == null) return;
            float b = val[0] / 100f, c = val[1] / 100f, t = 127.5f * (1 - c);
            android.graphics.ColorMatrix m = new android.graphics.ColorMatrix(), x = new android.graphics.ColorMatrix();
            m.setScale(b, b, b, 1);
            m.postConcat(new android.graphics.ColorMatrix(new float[]{c,0,0,0,t, 0,c,0,0,t, 0,0,c,0,t, 0,0,0,1,0}));
            x.setSaturation(val[2] / 100f); m.postConcat(x);
            x.setSaturation(1 - val[3] / 100f); m.postConcat(x);
            int w = src[0].getWidth(), h = src[0].getHeight();
            Bitmap in = val[4] == 0 ? src[0] : Bitmap.createScaledBitmap(Bitmap.createScaledBitmap(src[0], Math.max(1, w / (val[4] + 1)), Math.max(1, h / (val[4] + 1)), true), w, h, true);
            out[0] = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            android.graphics.Paint q = new android.graphics.Paint(); q.setColorFilter(new android.graphics.ColorMatrixColorFilter(m));
            new android.graphics.Canvas(out[0]).drawBitmap(in, 0, 0, q); v.setImageBitmap(out[0]);
        };
        tkn("Pilih gambar", () -> ambilFile("image/*", false, d -> { src[0] = BitmapFactory.decodeStream(masuk(d.getData())); draw.run(); }));
        for (int i = 0; i < 5; i++) geser(nama[i], min[i], max[i], val, i, draw);
        root.addView(v);
        tkn("Unduh Hasil", () -> { if (out[0] == null) return; java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); out[0].compress(Bitmap.CompressFormat.PNG, 100, o); simpanFile("image/png", "edited.png", o.toByteArray()); });
    }
    private void geser(String nama, int min, int max, int[] val, int i, Runnable r) {
        final TextView t = teks(14); t.setText(nama + ": " + val[i]); root.addView(t);
        android.widget.SeekBar b = new android.widget.SeekBar(act); b.setMax(max - min); b.setProgress(val[i] - min);
        b.setOnSeekBarChangeListener(new android.widget.SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(android.widget.SeekBar x, int p, boolean u) { val[i] = p + min; t.setText(nama + ": " + val[i]); }
            public void onStartTrackingTouch(android.widget.SeekBar x) { }
            public void onStopTrackingTouch(android.widget.SeekBar x) { r.run(); }
        });
        root.addView(b);
    }
    private void cekWa() {
        final EditText n = isian("0812 3456 7890 atau +62 812 3456 7890", false);
        final String[] num = {""};
        Runnable norm = () -> {
            String d = s(n).replaceAll("[^0-9+]", "");
            if (d.startsWith("+")) d = d.substring(1); else if (d.startsWith("0")) d = "62" + d.substring(1); else if (d.startsWith("8")) d = "62" + d;
            d = d.replace("+", ""); num[0] = d;
            boolean id = d.startsWith("62");
            hasil.setText(d.isEmpty() ? "Masukkan nomor telepon." : "Format internasional: +" + d + "\nPanjang digit: " + d.length() + "\nFormat valid (E.164): " + (d.matches("[1-9][0-9]{7,14}") ? "Ya" : "Tidak")
                    + "\nPola seluler Indonesia: " + (id ? (d.matches("628[0-9]{8,11}") ? "Sesuai" : "Tidak sesuai") : "Bukan nomor +62") + "\nTautan: https://wa.me/" + d);
        };
        tkn("Periksa format", norm);
        tkn("Buka wa.me", () -> { norm.run(); if (num[0].matches("[1-9][0-9]{7,14}")) act.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + num[0]))); });
        tkn("Cek via backend", () -> {
            norm.run(); if (!num[0].matches("[1-9][0-9]{7,14}")) return;
            new Thread(() -> {
                String r;
                try {
                    java.net.HttpURLConnection h = (java.net.HttpURLConnection) new java.net.URL(BuildConfig.SERVER + "/api/wacheck").openConnection();
                    h.setRequestMethod("POST"); h.setDoOutput(true); h.setRequestProperty("Content-Type", "application/json");
                    try (OutputStream o = h.getOutputStream()) { o.write(("{\"number\":\"" + num[0] + "\"}").getBytes("UTF-8")); }
                    try (java.util.Scanner in = new java.util.Scanner(h.getInputStream(), "UTF-8")) { r = "Status dari backend: " + new org.json.JSONObject(in.useDelimiter("\\A").next()).optString("status", "-"); }
                } catch (Exception e) { r = "Backend gagal dihubungi"; }
                final String o = r; act.runOnUiThread(() -> hasil.append("\n" + o));
            }).start();
        });
    }
    private void markdown() {
        final EditText in = isian("Markdown", false); in.setMinLines(8);
        final TextView v = teks(15);
        final String[] html = {""};
        Runnable r = () -> { html[0] = org.commonmark.renderer.html.HtmlRenderer.builder().escapeHtml(true).build().render(org.commonmark.parser.Parser.builder().build().parse(s(in))); v.setText(android.text.Html.fromHtml(html[0])); };
        dengar(in, r);
        in.setText("# Judul\n\nTeks **tebal**, *miring*, dan `-` daftar.");
        root.addView(v);
        tkn("Salin Markdown", () -> salin(s(in)));
        tkn("Salin HTML", () -> salin(html[0]));
    }
    private android.speech.tts.TextToSpeech tts;
    private void suara() {
        final EditText t = isian("Teks", false); t.setText("Halo, ini contoh suara dari All Tools.");
        final int[] val = {10, 10};
        tts = new android.speech.tts.TextToSpeech(act.getApplicationContext(), st -> { if (st == 0) tts.setLanguage(new java.util.Locale("id", "ID")); });
        tkn("Pilih suara", () -> {
            if (tts.getVoices() == null) return;
            final java.util.List<android.speech.tts.Voice> v = new ArrayList<>(tts.getVoices());
            String[] n = new String[v.size()];
            for (int i = 0; i < n.length; i++) n[i] = v.get(i).getName() + " (" + v.get(i).getLocale() + ")";
            new android.app.AlertDialog.Builder(act).setItems(n, (g, i) -> tts.setVoice(v.get(i))).show();
        });
        geser("Kecepatan (x0,1)", 5, 20, val, 0, () -> { });
        geser("Nada (x0,1)", 0, 20, val, 1, () -> { });
        Runnable atur = () -> { tts.setSpeechRate(val[0] / 10f); tts.setPitch(val[1] / 10f); };
        tkn("Putar", () -> { atur.run(); tts.speak(s(t), 0, null, "a"); });
        tkn("Stop", () -> tts.stop());
        tkn("Unduh audio (WAV)", () -> {
            atur.run();
            final java.io.File f = new java.io.File(act.getCacheDir(), "suara.wav");
            tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
                public void onStart(String id) { }
                public void onError(String id) { }
                public void onDone(String id) {
                    if (!id.equals("w")) return;
                    try (java.io.RandomAccessFile a = new java.io.RandomAccessFile(f, "r")) { byte[] b = new byte[(int) a.length()]; a.readFully(b); act.runOnUiThread(() -> simpanFile("audio/wav", "suara.wav", b)); } catch (Exception e) { }
                }
            });
            tts.synthesizeToFile(s(t), null, f, "w");
        });
    }

    private Bitmap muat(Uri u, int maks) throws Exception {
        BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true;
        BitmapFactory.decodeStream(masuk(u), null, o);
        o.inSampleSize = 1; while (Math.max(o.outWidth, o.outHeight) / (o.inSampleSize * 2) >= maks) o.inSampleSize *= 2;
        o.inJustDecodeBounds = false;
        Bitmap b = BitmapFactory.decodeStream(masuk(u), null, o);
        float k = Math.min(1f, (float) maks / Math.max(b.getWidth(), b.getHeight()));
        return k < 1 ? Bitmap.createScaledBitmap(b, Math.round(b.getWidth() * k), Math.round(b.getHeight() * k), true) : b;
    }
    private android.widget.ImageView pratinjau() { android.widget.ImageView v = new android.widget.ImageView(act); v.setAdjustViewBounds(true); root.addView(v); return v; }
    private static byte[] kemas(Bitmap b, Bitmap.CompressFormat f, int q) { java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); b.compress(f, q, o); return o.toByteArray(); }
    private void kompres() {
        final EditText kb = isian("Batas ukuran (KB)", true); kb.setText("200");
        final Bitmap[] src = {null};
        final byte[][] out = {null};
        final boolean[] webp = {false};
        final Button[] f = {null};
        f[0] = tkn("Format: JPG", () -> { webp[0] = !webp[0]; f[0].setText(webp[0] ? "Format: WebP" : "Format: JPG"); out[0] = null; });
        tkn("Pilih foto", () -> ambilFile("image/*", false, d -> { src[0] = muat(d.getData(), 4096); out[0] = null; hasil.setText("Foto siap."); }));
        final android.widget.ImageView[] v = {null};
        tkn("Kompres", () -> {
            int batas;
            try { batas = Integer.parseInt(s(kb).trim()); } catch (Exception e) { batas = 0; }
            if (src[0] == null || batas < 10) { hasil.setText(src[0] == null ? "Pilih foto dulu." : "Batas minimal 10 KB."); return; }
            Bitmap b = src[0];
            if (!webp[0]) { b = Bitmap.createBitmap(src[0].getWidth(), src[0].getHeight(), Bitmap.Config.ARGB_8888); android.graphics.Canvas c = new android.graphics.Canvas(b); c.drawColor(Color.WHITE); c.drawBitmap(src[0], 0, 0, null); }
            Bitmap.CompressFormat fm = webp[0] ? Bitmap.CompressFormat.WEBP : Bitmap.CompressFormat.JPEG;
            while (true) {
                byte[] baik = null;
                for (int lo = 40, hi = 95; lo <= hi; ) { int q = (lo + hi) / 2; byte[] x = kemas(b, fm, q); if (x.length <= batas * 1024) { baik = x; lo = q + 1; } else hi = q - 1; }
                if (baik != null) { out[0] = baik; break; }
                if (b.getWidth() < 32 || b.getHeight() < 32) { hasil.setText("Tidak bisa mencapai batas itu."); return; }
                b = Bitmap.createScaledBitmap(b, (int) (b.getWidth() * 0.85), (int) (b.getHeight() * 0.85), true);
            }
            v[0].setImageBitmap(BitmapFactory.decodeByteArray(out[0], 0, out[0].length));
            hasil.setText(out[0].length / 1024 + " KB (" + b.getWidth() + "×" + b.getHeight() + " px)");
        });
        tkn("Unduh", () -> { if (out[0] == null) hasil.setText("Kompres dulu."); else simpanFile(webp[0] ? "image/webp" : "image/jpeg", "foto-" + s(kb) + "kb." + (webp[0] ? "webp" : "jpg"), out[0]); });
        v[0] = pratinjau();
    }
    private void watermark() {
        final Bitmap[] base = {null}, logo = {null}, out = {null};
        final int[] val = {6, 60}, pos = {0};
        final EditText teksWm = isian("Teks watermark", false); teksWm.setText("RyntaxTools");
        teksWm.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(80)});
        final EditText warna = isian("Warna teks (#rrggbb)", false); warna.setText("#ffffff");
        final android.widget.ImageView[] v = {null};
        Runnable draw = () -> {
            if (base[0] == null) return;
            out[0] = base[0].copy(Bitmap.Config.ARGB_8888, true);
            v[0].setImageBitmap(out[0]);
            android.graphics.Canvas c = new android.graphics.Canvas(out[0]);
            float W = out[0].getWidth(), H = out[0].getHeight(), k = val[0] / 100f, w, h;
            String t = s(teksWm).trim();
            android.graphics.Paint q = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG | android.graphics.Paint.FILTER_BITMAP_FLAG);
            if (logo[0] != null) { w = W * k * 3; h = w * logo[0].getHeight() / logo[0].getWidth(); }
            else {
                if (t.isEmpty()) return;
                h = Math.max(10, W * k); q.setTypeface(android.graphics.Typeface.DEFAULT_BOLD); q.setTextSize(h); w = q.measureText(t);
                if (w > W * 0.94f) { h *= W * 0.94f / w; q.setTextSize(h); w = q.measureText(t); }
                try { q.setColor(Color.parseColor(s(warna).trim())); } catch (Exception e) { q.setColor(Color.WHITE); }
                q.setShadowLayer(h * 0.06f, 0, 0, 0x73000000);
            }
            q.setAlpha(val[1] * 255 / 100);
            final float fw = w, fh = h;
            java.util.List<float[]> titik = new ArrayList<>();
            if (pos[0] == 5) {
                float D = (float) Math.hypot(W, H); c.translate(W / 2, H / 2); c.rotate(-30);
                int r = 0;
                for (float y = -D / 2; y < D / 2; y += fh * 3.2f, r++) for (float x = -D / 2 - (r % 2) * fw / 2; x < D / 2; x += fw + fh * 2) titik.add(new float[]{x, y});
            } else {
                float m = W * 0.03f;
                titik.add(pos[0] == 4 ? new float[]{(W - fw) / 2, (H - fh) / 2} : new float[]{pos[0] == 1 || pos[0] == 3 ? m : W - fw - m, pos[0] >= 2 ? m : H - fh - m});
            }
            for (float[] a : titik) {
                if (logo[0] != null) c.drawBitmap(logo[0], null, new android.graphics.RectF(a[0], a[1], a[0] + fw, a[1] + fh), q);
                else c.drawText(t, a[0], a[1] - q.ascent(), q);
            }
        };
        tkn("Pilih foto", () -> ambilFile("image/*", false, d -> { base[0] = muat(d.getData(), 3000); draw.run(); }));
        tkn("Logo (opsional)", () -> ambilFile("image/*", false, d -> { logo[0] = muat(d.getData(), 800); draw.run(); }));
        tkn("Hapus logo", () -> { logo[0] = null; draw.run(); });
        final String[] nm = {"Kanan bawah", "Kiri bawah", "Kanan atas", "Kiri atas", "Tengah", "Berulang penuh"};
        tkn("Posisi", () -> new android.app.AlertDialog.Builder(act).setItems(nm, (g, i) -> { pos[0] = i; draw.run(); }).show());
        geser("Ukuran", 2, 30, val, 0, draw);
        geser("Transparansi", 10, 100, val, 1, draw);
        tkn("Unduh hasil", () -> { if (out[0] != null) simpanFile("image/png", "foto-watermark.png", kemas(out[0], Bitmap.CompressFormat.PNG, 100)); });
        v[0] = pratinjau();
        dengar(teksWm, draw); dengar(warna, draw);
    }
    private void potong() {
        final Bitmap[] img = {null}, out = {null};
        final float[] ratio = {0}, r = {0, 0, 0, 0};
        final android.view.View cv = new android.view.View(act) {
            float sx, sy;
            @Override protected void onMeasure(int a, int b) { int w = android.view.View.MeasureSpec.getSize(a); setMeasuredDimension(w, img[0] == null ? 0 : w * img[0].getHeight() / img[0].getWidth()); }
            @Override protected void onDraw(android.graphics.Canvas c) {
                if (img[0] == null) return;
                c.drawBitmap(img[0], null, new android.graphics.Rect(0, 0, getWidth(), getHeight()), null);
                android.graphics.Paint q = new android.graphics.Paint(); q.setStyle(android.graphics.Paint.Style.STROKE); q.setStrokeWidth(5); q.setColor(0xFF38BDF8);
                q.setPathEffect(new android.graphics.DashPathEffect(new float[]{16, 10}, 0));
                c.drawRect(r[0], r[1], r[0] + r[2], r[1] + r[3], q);
            }
            @Override public boolean onTouchEvent(android.view.MotionEvent e) {
                if (e.getAction() == android.view.MotionEvent.ACTION_DOWN) { sx = e.getX(); sy = e.getY(); getParent().requestDisallowInterceptTouchEvent(true); }
                else if (e.getAction() == android.view.MotionEvent.ACTION_MOVE) {
                    float w = Math.abs(e.getX() - sx), h = ratio[0] > 0 ? w / ratio[0] : Math.abs(e.getY() - sy);
                    r[0] = Math.min(sx, e.getX()); r[1] = Math.min(sy, e.getY()); r[2] = w; r[3] = h; invalidate();
                }
                return true;
            }
        };
        final android.widget.ImageView[] v = {null};
        tkn("Pilih gambar", () -> ambilFile("image/*", false, d -> { img[0] = muat(d.getData(), 4096); r[2] = r[3] = 0; cv.requestLayout(); cv.invalidate(); }));
        final String[] nm = {"Bebas", "1:1", "16:9", "3:4"};
        final float[] rs = {0, 1, 1.777f, 0.75f};
        tkn("Rasio", () -> new android.app.AlertDialog.Builder(act).setItems(nm, (g, i) -> ratio[0] = rs[i]).show());
        root.addView(cv);
        tkn("Potong", () -> {
            if (img[0] == null || r[2] < 1 || r[3] < 1) return;
            float k = (float) img[0].getWidth() / cv.getWidth();
            int x = Math.max(0, (int) (r[0] * k)), y = Math.max(0, (int) (r[1] * k));
            int w = Math.min(img[0].getWidth() - x, (int) (r[2] * k)), h = Math.min(img[0].getHeight() - y, (int) (r[3] * k));
            if (w > 0 && h > 0) { out[0] = Bitmap.createBitmap(img[0], x, y, w, h); v[0].setImageBitmap(out[0]); }
        });
        tkn("Unduh PNG", () -> { if (out[0] != null) simpanFile("image/png", "potong.png", kemas(out[0], Bitmap.CompressFormat.PNG, 100)); });
        v[0] = pratinjau();
    }

    private void ocr() {
        final EditText out = isian("Hasil (bisa diedit)", false); out.setMinLines(10);
        tkn("Pilih foto & baca teks", () -> ambilFile("image/*", false, d -> {
            hasil.setText("Membaca teks…");
            com.google.mlkit.vision.text.TextRecognition.getClient(com.google.mlkit.vision.text.latin.TextRecognizerOptions.DEFAULT_OPTIONS)
                    .process(com.google.mlkit.vision.common.InputImage.fromBitmap(muat(d.getData(), 2400), 0))
                    .addOnSuccessListener(t -> { out.setText(t.getText()); hasil.setText("Selesai."); })
                    .addOnFailureListener(e -> hasil.setText("Gagal: " + e.getMessage()));
        }));
        tkn("Salin", () -> salin(s(out)));
        tkn("Unduh .txt", () -> simpanFile("text/plain", "teks.txt", s(out).getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }
    private static float jepit(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
    private static float[] kabur(float[] src, int w, int h, int r, int n) {
        float[] a = src.clone(), b = new float[a.length]; float win = 2 * r + 1;
        for (int p = 0; p < n; p++) {
            for (int y = 0; y < h; y++) {
                int o = y * w; float acc = 0;
                for (int x = -r; x <= r; x++) acc += a[o + Math.max(0, Math.min(w - 1, x))];
                for (int x = 0; x < w; x++) { b[o + x] = acc / win; acc += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; }
            }
            for (int x = 0; x < w; x++) {
                float acc = 0;
                for (int y = -r; y <= r; y++) acc += b[Math.max(0, Math.min(h - 1, y)) * w + x];
                for (int y = 0; y < h; y++) { a[y * w + x] = acc / win; acc += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; }
            }
        }
        return a;
    }
    private static Bitmap gambarSketsa(Bitmap src, int gaya, int[] val, boolean krem) {
        int w = src.getWidth(), h = src.getHeight(), n = w * h;
        int[] px = new int[n]; src.getPixels(px, 0, w, 0, 0, w, h);
        float[] gray = new float[n], out = new float[n];
        for (int i = 0; i < n; i++) { float al = Color.alpha(px[i]) / 255f, put = 255 * (1 - al); px[i] = Color.rgb((int) (Color.red(px[i]) * al + put), (int) (Color.green(px[i]) * al + put), (int) (Color.blue(px[i]) * al + put)); gray[i] = .299f * Color.red(px[i]) + .587f * Color.green(px[i]) + .114f * Color.blue(px[i]); }
        int r = Math.max(1, Math.round(val[0] * Math.max(w, h) / 1000f));
        if (gaya == 2) {
            float[] b = kabur(gray, w, h, Math.max(1, Math.round(r / 4f)), 2);
            java.util.Arrays.fill(out, 255);
            for (int y = 1; y < h - 1; y++) for (int x = 1; x < w - 1; x++) {
                int i = y * w + x;
                float gx = -b[i - w - 1] - 2 * b[i - 1] - b[i + w - 1] + b[i - w + 1] + 2 * b[i + 1] + b[i + w + 1];
                float gy = -b[i - w - 1] - 2 * b[i - w] - b[i - w + 1] + b[i + w - 1] + 2 * b[i + w] + b[i + w + 1];
                out[i] = 255 - jepit(((float) Math.hypot(gx, gy) - 18) * 3.2f, 0, 255);
            }
        } else {
            float[] inv = new float[n]; for (int i = 0; i < n; i++) inv[i] = 255 - gray[i];
            float[] bl = kabur(inv, w, h, r, 3);
            for (int i = 0; i < n; i++) out[i] = Math.min(255, gray[i] * 255 / (256 - bl[i]));
        }
        float con = val[1] / 100f, gam = 1 + val[2] / 50f;
        for (int i = 0; i < n; i++) {
            float v = jepit((out[i] - 128) * con + 128, 0, 255); v = 255 * (float) Math.pow(v / 255, gam);
            float R = v, G = v, B = v;
            if (gaya == 1) { float k = v / 255; R = k * (Color.red(px[i]) * .6f + 102); G = k * (Color.green(px[i]) * .6f + 102); B = k * (Color.blue(px[i]) * .6f + 102); }
            if (krem) { G *= .972f; B *= .92f; }
            px[i] = Color.rgb(Math.round(R), Math.round(G), Math.round(B));
        }
        return Bitmap.createBitmap(px, w, h, Bitmap.Config.ARGB_8888);
    }
    private void sketsa() {
        final Bitmap[] src = {null}, out = {null};
        final int[] val = {14, 110, 35}, gaya = {0}, urut = {0};
        final boolean[] krem = {false};
        final android.widget.ImageView[] v = {null};
        Runnable draw = () -> {
            if (src[0] == null) return;
            final int no = ++urut[0];
            final int[] salinan = val.clone();
            final int g = gaya[0]; final boolean k = krem[0];
            hasil.setText("Memproses…");
            new Thread(() -> {
                final Bitmap b = gambarSketsa(src[0], g, salinan, k);
                act.runOnUiThread(() -> { if (no == urut[0]) { out[0] = b; v[0].setImageBitmap(b); hasil.setText("Selesai."); } });
            }).start();
        };
        tkn("Pilih gambar", () -> ambilFile("image/*", false, d -> { src[0] = muat(d.getData(), 1400); draw.run(); }));
        final String[] nm = {"Sketsa pensil", "Pensil warna", "Garis tinta"};
        tkn("Gaya", () -> new android.app.AlertDialog.Builder(act).setItems(nm, (x, i) -> { gaya[0] = i; draw.run(); }).show());
        geser("Ketebalan / kehalusan", 2, 40, val, 0, draw);
        geser("Kontras", 50, 220, val, 1, draw);
        geser("Kegelapan garis", 0, 100, val, 2, draw);
        tkn("Latar kertas krem: ya/tidak", () -> { krem[0] = !krem[0]; draw.run(); });
        v[0] = pratinjau();
        tkn("Unduh PNG", () -> { if (out[0] != null) simpanFile("image/png", "sketsa.png", kemas(out[0], Bitmap.CompressFormat.PNG, 100)); });
    }
    private android.media.MediaPlayer pemutar;
    private int diputar = -1, tampil = 48;
    private float volume = .9f;
    private boolean hanyaFavorit;
    private void hentikan() { if (pemutar != null) { pemutar.release(); pemutar = null; } diputar = -1; }
    private void putar(int i, String url) {
        boolean sama = diputar == i; hentikan(); if (sama) return;
        try {
            pemutar = new android.media.MediaPlayer(); diputar = i;
            pemutar.setDataSource(url); pemutar.setVolume(volume, volume);
            pemutar.setOnPreparedListener(m -> m.start());
            pemutar.setOnCompletionListener(m -> hentikan());
            pemutar.setOnErrorListener((m, a, b) -> { hasil.setText("Audio gagal dimuat"); hentikan(); return true; });
            pemutar.prepareAsync();
        } catch (Exception e) { hasil.setText("Audio gagal dimuat"); hentikan(); }
    }
    private void papan() {
        final org.json.JSONArray data;
        try (java.util.Scanner in = new java.util.Scanner(act.getAssets().open("soundboard.json"), "UTF-8")) { data = new org.json.JSONArray(in.useDelimiter("\\A").next()); }
        catch (Exception e) { hasil.setText("Data suara tidak terbaca."); return; }
        final android.content.SharedPreferences simpan = act.getSharedPreferences("soundboard", Context.MODE_PRIVATE);
        final java.util.Set<String> fav = new java.util.HashSet<>(simpan.getStringSet("fav", new java.util.HashSet<>()));
        final EditText cari = isian("Cari suara", false);
        final int[] vol = {90};
        geser("Volume", 0, 100, vol, 0, () -> { volume = vol[0] / 100f; if (pemutar != null) pemutar.setVolume(volume, volume); });
        root.addView(hasil);
        final LinearLayout daftar = new LinearLayout(act); daftar.setOrientation(LinearLayout.VERTICAL);
        final Runnable[] isi = {null};
        final java.util.List<Integer> cocok = new ArrayList<>();
        isi[0] = () -> {
            daftar.removeAllViews(); cocok.clear();
            String q = s(cari).trim().toLowerCase();
            for (int i = 0; i < data.length(); i++) { org.json.JSONArray x = data.optJSONArray(i); if ((!hanyaFavorit || fav.contains(x.optString(1))) && x.optString(0).toLowerCase().contains(q)) cocok.add(i); }
            for (int n = 0; n < Math.min(tampil, cocok.size()); n++) {
                final int i = cocok.get(n);
                final String nama = data.optJSONArray(i).optString(0), url = data.optJSONArray(i).optString(1);
                LinearLayout baris = new LinearLayout(act);
                Button main = new Button(act); main.setAllCaps(false); main.setText(nama);
                main.setOnClickListener(z -> putar(i, url));
                baris.addView(main, new LinearLayout.LayoutParams(0, -2, 1));
                Button hati = new Button(act); hati.setText(fav.contains(url) ? "♥" : "♡");
                hati.setOnClickListener(z -> { if (!fav.remove(url)) fav.add(url); simpan.edit().putStringSet("fav", new java.util.HashSet<>(fav)).apply(); isi[0].run(); });
                baris.addView(hati, new LinearLayout.LayoutParams(130, -2));
                Button link = new Button(act); link.setText("🔗"); link.setOnClickListener(z -> salin(url));
                baris.addView(link, new LinearLayout.LayoutParams(130, -2));
                daftar.addView(baris);
            }
            if (cocok.isEmpty()) { TextView t = teks(14); t.setText("Tidak ada suara yang cocok."); daftar.addView(t); }
            hasil.setText(cocok.size() + " dari " + data.length() + " tombol");
        };
        tkn("Stop", this::hentikan);
        tkn("Favorit saja", () -> { hanyaFavorit = !hanyaFavorit; isi[0].run(); });
        tkn("Acak", () -> { if (cocok.isEmpty()) return; int i = cocok.get(new java.util.Random().nextInt(cocok.size())); putar(i, data.optJSONArray(i).optString(1)); hasil.setText("Acak: " + data.optJSONArray(i).optString(0)); });
        root.addView(daftar);
        tkn("Muat lagi", () -> { tampil += 48; isi[0].run(); });
        root.addOnAttachStateChangeListener(new android.view.View.OnAttachStateChangeListener() {
            public void onViewAttachedToWindow(android.view.View x) { }
            public void onViewDetachedFromWindow(android.view.View x) { hentikan(); }
        });
        dengar(cari, isi[0]);
        isi[0].run();
    }

    private static String s(EditText e) { return e.getText().toString(); }
    private static double d(EditText e) { return Double.parseDouble(s(e).trim().replace(',', '.')); }

    private static String kapital(String t, boolean kalimat) {
        char[] c = t.toLowerCase().toCharArray();
        boolean besar = true;
        for (int i = 0; i < c.length; i++) {
            if (besar && Character.isLetterOrDigit(c[i])) { c[i] = Character.toUpperCase(c[i]); besar = false; }
            if (kalimat ? ".!?\n".indexOf(c[i]) >= 0 : Character.isWhitespace(c[i])) besar = true;
        }
        return new String(c);
    }

    private TextView teks(int sp) {
        TextView t = new TextView(act);
        t.setTextSize(sp);
        t.setTextColor(Color.WHITE);
        return t;
    }

    private EditText isian(String hint, boolean angka) {
        EditText e = new EditText(act);
        e.setHint(hint);
        e.setTextColor(Color.WHITE);
        e.setHintTextColor(Color.GRAY);
        if (angka) e.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL | InputType.TYPE_NUMBER_FLAG_SIGNED);
        root.addView(e);
        RxGaya.satu(e);
        return e;
    }

    private void tombol(String label, Aksi aksi) {
        Button t = new Button(act);
        t.setText(label);
        t.setAllCaps(false);
        t.setOnClickListener(v -> {
            if (aksi == null) {
                ((ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE))
                        .setPrimaryClip(ClipData.newPlainText("hasil", hasil.getText()));
                return;
            }
            try { hasil.setText(aksi.jalan()); } catch (Exception e) { hasil.setText("Isian tidak valid"); }
        });
        root.addView(t);
        RxGaya.satu(t);
    }
}
