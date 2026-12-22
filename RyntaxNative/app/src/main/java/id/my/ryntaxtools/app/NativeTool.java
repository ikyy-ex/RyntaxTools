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
    private static final List<String> ADA = Arrays.asList("word-counter", "case-converter", "base64-codec", "url-codec",
            "hash-gen", "uuid-gen", "password-generator", "percentage-calculator", "bmi-calculator", "random-number",
            "lorem-ipsum", "bmr-tdee", "device-info", "stopwatch", "countdown-timer", "untung-rugi", "date-calc",
            "rapikan-teks", "image-compressor", "image-resizer", "image-converter",
            "unit-converter", "color-picker", "palette-generator", "scientific-calc", "timezone-converter",
            "text-to-pdf", "image-to-pdf", "pdf-to-image");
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

    static boolean punya(String id) { return ADA.contains(id); }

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
                    String c = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*-_=+?";
                    SecureRandom r = new SecureRandom();
                    StringBuilder o = new StringBuilder();
                    while (o.length() < n) o.append(c.charAt(r.nextInt(c.length())));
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
            default:
                a = isian("Minimum", true);
                b = isian("Maksimum", true);
                tombol("Acak", () -> "" + java.util.concurrent.ThreadLocalRandom.current()
                        .nextLong(Long.parseLong(s(a)), Long.parseLong(s(b)) + 1));
        }
        root.addView(hasil);
        tombol("Salin hasil", null);
        tombol("Buka versi web (fitur lengkap)", () -> {
            act.startActivity(new Intent(act, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION).putExtra("rx_tool", id));
            return hasil.getText().toString();
        });
        ScrollView sv = new ScrollView(act);
        sv.setBackgroundColor(Color.parseColor("#181C1F"));
        sv.setFitsSystemWindows(true);
        sv.addView(root);
        Dialog dlg = new Dialog(act, android.R.style.Theme_DeviceDefault_NoActionBar);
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
        } else if (req == PILIH || req == SIMPAN) aktif.berkas(req, data.getData());
    }

    private InputStream baca(Uri u) throws Exception { return act.getContentResolver().openInputStream(u); }

    private void berkas(int req, Uri uri) {
        try {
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
    }
}
