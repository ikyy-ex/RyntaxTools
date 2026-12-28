package id.my.ryntaxtools.app;

import android.app.Activity;
import android.app.DatePickerDialog;
import android.content.Intent;
import android.graphics.*;
import android.net.Uri;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.*;
import android.widget.*;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.*;

/** iPhone Quotly, Brat Anime, Fake Story, Sertifikat Tolol, Fake Lobby ML. Gambar disalin dari kanvas di app.js. */
final class NativeKreasi {
    static final List<String> IDS = Arrays.asList("iphone-quotly", "brat-anime", "fake-story", "sertifikat-tolol", "fake-lobby-ml", "majalah-cover", "komik-generator");
    static final int LATAR = 7301, AVATAR = 7302, SIMPAN = 7303;
    private static NativeKreasi aktif;

    private final Activity act;
    private final LinearLayout root;
    private final String id;
    private final Map<String, EditText> isian = new HashMap<>();
    private final Map<String, Spinner> pilihan = new HashMap<>();
    private final Calendar tanggal = Calendar.getInstance();
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
    private final Runnable ulang = this::gambar;
    private Bitmap kanvas, latar, avatar;
    private Canvas c;
    private ImageView lihat;
    private TextView status, hasilTeks;
    private String naskah = "";

    private NativeKreasi(Activity a, LinearLayout r, String i) { act = a; root = r; id = i; }

    static void pasang(Activity a, LinearLayout root, String id) {
        RxGaya.pasang(root);
        aktif = new NativeKreasi(a, root, id);
        aktif.susun();
    }

    private void susun() {
        if (id.equals("komik-generator")) { komik(); return; }
        switch (id) {
            case "majalah-cover":
                isi("title", "Judul utama", "FUTURE / NOW", false);
                isi("sub", "Subjudul / tagline", "Gaya, teknologi, dan budaya generasi baru", false);
                isi("issue", "Edisi / tanggal", "Edisi 012 · November 2026", false);
                isi("line", "Baris cover", "Wawancara eksklusif: membangun produk di era otomatis", false);
                opsi("theme", "Nuansa", "Hitam–putih kontras", "Kertas krem retro", "Abu industrial");
                tombol("Buat cover", this::gambar);
                break;
            case "iphone-quotly":
                isi("name", "Nama pengirim", "Budi", false);
                isi("time", "Waktu", "09:41", false);
                isi("msg", "Isi pesan", "Halo! Ini contoh pesan ala iPhone.", true);
                opsi("side", "Posisi pesan", "Masuk (kiri)", "Keluar (kanan)");
                opsi("theme", "Tema", "Terang", "Gelap");
                break;
            case "brat-anime":
                isi("t", "Teks", "baka senpai", true);
                opsi("bg", "Latar", "Pink", "Hijau brat", "Putih", "Biru muda");
                opsi("fr", "Bingkai / karakter", "Tanpa bingkai", "Manga", "Sakura", "Karakter chibi");
                opsi("bl", "Blur (0–8)", "0", "1", "2", "3", "4", "5", "6", "7", "8");
                pilihan.get("bl").setSelection(1);
                break;
            case "fake-story":
                isi("u", "Username", "username", false);
                isi("m", "Musik", "Nama lagu · Artis", false);
                isi("t", "Teks di story", "Hari yang indah ✨", true);
                opsi("s", "Stiker", "❤️", "🔥", "😂", "📍 Jakarta", "🎂", "⭐");
                tombol("Pilih foto latar", () -> pilihFoto(LATAR));
                tombol("Pilih avatar (opsional)", () -> pilihFoto(AVATAR));
                tombol("Hapus foto", () -> { latar = avatar = null; gambar(); });
                break;
            case "sertifikat-tolol":
                isi("n", "Nama penerima", "Budi Santoso", false);
                opsi("p", "Predikat lucu", "Raja Rebahan", "Ahli Menunda Pekerjaan", "Pemburu Diskon Profesional", "Master Kuota Habis", "Penghuni Tetap Grup WA", "Kustom...");
                isi("k", "Predikat kustom (jika dipilih)", "", false);
                tombol("Pilih tanggal", () -> new DatePickerDialog(act, (v, y, m, d) -> { tanggal.set(y, m, d); gambar(); },
                        tanggal.get(Calendar.YEAR), tanggal.get(Calendar.MONTH), tanggal.get(Calendar.DAY_OF_MONTH)).show());
                isi("t", "Tanda tangan", "Pak Ketua", false);
                break;
            default:
                isi("n", "Nickname", "Pemain01", false);
                isi("r", "Rank / level", "Mythic · Lv. 120", false);
                isi("s", "Nama squad", "Squad Kita", false);
                opsi("f", "Frame avatar", "Emas", "Perak", "Merah", "Neon");
        }
        lihat = new ImageView(act);
        lihat.setAdjustViewBounds(true);
        root.addView(lihat, new LinearLayout.LayoutParams(-1, -2));
        tombol("Unduh PNG", () -> act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("image/png").putExtra(Intent.EXTRA_TITLE, (id.equals("majalah-cover") ? "cover-majalah" : id) + ".png"), SIMPAN));
        status = teks(id.equals("fake-story") ? "Mockup untuk konten kreatif. Jangan dipakai untuk menyamar sebagai orang lain."
                : id.equals("sertifikat-tolol") ? "Hanya untuk bercanda. Jangan dipakai untuk mempermalukan atau merundung orang."
                : id.equals("fake-lobby-ml") ? "Mockup bergaya lobi, hanya untuk hiburan." : "");
        gambar();
    }

    static void terima(int req, int res, Intent data) {
        NativeKreasi n = aktif;
        if (n == null || res != Activity.RESULT_OK || data == null || data.getData() == null) return;
        Uri u = data.getData();
        if (req == SIMPAN && n.id.equals("komik-generator")) {
            try (OutputStream o = n.act.getContentResolver().openOutputStream(u)) { o.write(n.naskah.getBytes("UTF-8")); n.status.setText("Tersimpan."); }
            catch (Exception e) { n.status.setText("Gagal menyimpan."); }
        } else if (req == SIMPAN) {
            /* salinan agar ketikan berikutnya tidak mengubah gambar yang sedang disimpan */
            final Bitmap b = n.kanvas.copy(Bitmap.Config.ARGB_8888, false);
            new Thread(() -> {
                boolean ok;
                try (OutputStream o = n.act.getContentResolver().openOutputStream(u)) { ok = b.compress(Bitmap.CompressFormat.PNG, 100, o); }
                catch (Exception e) { ok = false; }
                final String pesan = ok ? "Tersimpan." : "Gagal menyimpan.";
                n.act.runOnUiThread(() -> n.status.setText(pesan));
            }).start();
        } else new Thread(() -> {
            try {
                Bitmap b = NativeFoto.buka(n.act, u);
                n.act.runOnUiThread(() -> { if (req == LATAR) n.latar = b; else n.avatar = b; n.gambar(); });
            } catch (Throwable e) { n.act.runOnUiThread(() -> n.status.setText("Gagal membuka foto.")); }
        }).start();
    }

    private void gambar() {
        if (lihat == null) return;
        p.reset();
        p.setFlags(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        switch (id) {
            case "iphone-quotly": quotly(); break;
            case "brat-anime": brat(); break;
            case "fake-story": story(); break;
            case "majalah-cover": majalah(); break;
            case "sertifikat-tolol": sertifikat(); break;
            default: lobi();
        }
        lihat.setImageBitmap(kanvas);
    }

    private void majalah() {
        int t = dipilih("theme");
        int bg = new int[]{0xFF0A0A0A, 0xFFF2EAD8, 0xFF2B2B2B}[t], fg = new int[]{-1, 0xFF1A1A1A, 0xFFF2F2F2}[t], aksen = new int[]{0xFFFFE14D, 0xFF8A6A2A, 0xFF9A9A9A}[t];
        baru(400, 560);
        c.drawColor(bg);
        kotak(0, 0, 400, 8, 0, aksen);
        huruf(13, "sans-serif", Typeface.BOLD);
        tulis("RIXALYS PRESS · MONOCHROME EDITION", 24, atas(26), fg, Paint.Align.LEFT);
        tulis(nilai("issue"), 376, atas(26), fg, Paint.Align.RIGHT);
        String judul = nilai("title").isEmpty() ? "MAJALAH" : nilai("title");
        int ukuran = 52;
        huruf(ukuran, "sans-serif-black", Typeface.NORMAL);
        while (p.measureText(judul) > 352 && ukuran > 22) { ukuran -= 3; p.setTextSize(ukuran); }
        tulis(judul, 24, atas(70), fg, Paint.Align.LEFT);
        garis(fg, 2);
        c.drawLine(24, 70 + ukuran + 14, 376, 70 + ukuran + 14, p);
        huruf(15, "sans-serif-medium", Typeface.NORMAL);
        String sub = nilai("sub");
        tulis(sub.substring(0, Math.min(60, sub.length())), 24, atas(70 + ukuran + 28), fg, Paint.Align.LEFT);
        kotak(24, 250, 352, 210, 0, 0x59808080);
        huruf(96, "sans-serif", Typeface.BOLD);
        tulis("R", 200, atas(290), fg, Paint.Align.CENTER);
        garis(aksen, 4);
        c.drawArc(122, 272, 278, 428, 34.38f, 298.62f, false, p);
        huruf(14, "sans-serif", Typeface.BOLD);
        String baris = nilai("line");
        tulis("▲ " + baris.substring(0, Math.min(46, baris.length())), 24, atas(482), fg, Paint.Align.LEFT);
        huruf(11, "sans-serif", Typeface.NORMAL);
        tulis("www.ryntax.example · Harga Rp 25.000", 24, atas(530), aksen, Paint.Align.LEFT);
    }

    private void komik() {
        isi("theme", "Tema / ide utama", "", true);
        isian.get("theme").setHint("mis. Kucing cosplay yang tersesat di kota robot");
        opsi("genre", "Genre", "Petualangan", "Komedi", "Misteri", "Fiksi ilmiah", "Horor ringan", "Keseharian (slice of life)");
        opsi("panels", "Jumlah panel", "3 panel", "4 panel");
        isi("hero", "Tokoh utama", "", false);
        isian.get("hero").setHint("mis. Kumi si kucing oranye");
        tombol("Susun naskah komik", () -> { susunNaskah(); hasilTeks.setText(naskah); });
        hasilTeks = teks("");
        hasilTeks.setTextIsSelectable(true);
        tombol("Salin naskah", () -> {
            if (naskah.isEmpty()) return;
            ((android.content.ClipboardManager) act.getSystemService(Activity.CLIPBOARD_SERVICE)).setPrimaryClip(android.content.ClipData.newPlainText("naskah", naskah));
            status.setText("Tersalin.");
        });
        tombol("Unduh .txt", () -> {
            if (naskah.isEmpty()) { status.setText("Susun naskah dulu"); return; }
            act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("text/plain").putExtra(Intent.EXTRA_TITLE, "naskah-komik.txt"), SIMPAN);
        });
        status = teks("");
    }

    private void susunNaskah() {
        String tema = nilai("theme").trim(), tokoh = nilai("hero").trim();
        if (tema.isEmpty()) tema = "Sebuah petualangan singkat di kota yang tidak biasa.";
        if (tokoh.isEmpty()) tokoh = "Tokoh utama";
        int g = dipilih("genre"), n = dipilih("panels") + 3;
        String[] genre = {"PETUALANGAN", "KOMEDI", "MISTERI", "SCI-FI", "HOROR-RINGAN", "SLICE-OF-LIFE"};
        String[] pembuka = {"Pembukaan: suasana dunia diperkenalkan dan tujuan tokoh mulai kelihatan.", "Pembukaan: situasi konyol awal yang memancing tawa.",
                "Pembukaan: muncul petunjuk aneh yang membuat penasaran.", "Pembukaan: dunia futuristik atau teknologi baru ditampilkan.",
                "Pembukaan: suasana sunyi dan sedikit menyeramkan dibangun pelan.", "Pembukaan: rutinitas sehari-hari tokoh digambarkan hangat."};
        String tiga = "Panel 3 · Tengah jalan: " + tokoh + " mencoba cara pertama dan mengalami kegagalan lucu / tegang. Tunjukkan ekspresi gagal lalu ide baru muncul.";
        String[] adegan = {pembuka[g],
                "Panel 2 · Konflik: muncul masalah atau kejutan yang mengganggu rencana awal " + tokoh.toLowerCase() + ". Dialog penuh reaksi dan ekspresi besar.",
                n == 4 ? tiga : tiga.replace("Panel 3", "Panel 3 · Klimaks & solusi"),
                "Panel 4 · Resolusi: " + tokoh + " menyelesaikan masalah dengan cara khasnya. Tutup dengan lelucon kecil atau pesan hangat. (Panel ini hanya muncul pada 4 panel)"};
        StringBuilder s = new StringBuilder("NASKAH KOMIK — " + genre[g] + "\nTema: " + tema + "\nTokoh: " + tokoh + "\nJumlah panel: " + n + "\n\n");
        for (int i = 0; i < n; i++)
            s.append(i == 0 ? "" : "\n").append("Panel ").append(i + 1).append('\n').append(adegan[i])
             .append("\nVisual: komposisi kotak sedang, balon dialog di atas kepala tokoh, garis gestur untuk gerakan.\n");
        naskah = s.append("\nCatatan gambar: gunakan 3–4 warna blok (mis. biru, kuning, merah, hitam-putih), panel dipisah garis tebal 3px, dan konsisten dengan ekspresi tokoh tiap panel.").toString();
    }

    private void quotly() {
        int W = 640;
        boolean gelap = dipilih("theme") == 1, kanan = dipilih("side") == 1;
        String nama = nilai("name").trim(), pesan = nilai("msg");
        if (nama.isEmpty()) nama = "Nama";
        huruf(28, "sans-serif", Typeface.NORMAL);
        List<String> baris = bungkus(pesan, W * .7f - 48);
        float bw = 0;
        for (String s : baris) bw = Math.max(bw, p.measureText(s));
        bw += 48;
        int bh = baris.size() * 38 + 30;
        baru(W, 150 + bh + 80);
        c.drawColor(gelap ? 0xFF000000 : 0xFFFFFFFF);
        kotak(0, 0, W, 130, 0, gelap ? 0xFF1C1C1E : 0xFFF6F6F6);
        bulat(W / 2f, 46, 30, 0xFF8E8E93);
        huruf(28, "sans-serif", Typeface.BOLD);
        tulis(nama.substring(0, nama.offsetByCodePoints(0, 1)).toUpperCase(), W / 2f, tengah(47), -1, Paint.Align.CENTER);
        huruf(20, "sans-serif", Typeface.NORMAL);
        tulis(nama, W / 2f, tengah(100), gelap ? -1 : 0xFF000000, Paint.Align.CENTER);
        float x = kanan ? W - bw - 28 : 28, y = 160;
        kotak(x, y, bw, bh, 28, kanan ? 0xFF0A84FF : gelap ? 0xFF2C2C2E : 0xFFE9E9EB);
        huruf(28, "sans-serif", Typeface.NORMAL);
        for (int i = 0; i < baris.size(); i++) tulis(baris.get(i), x + 24, atas(y + 15 + i * 38), kanan || gelap ? -1 : 0xFF000000, Paint.Align.LEFT);
        huruf(18, "sans-serif", Typeface.NORMAL);
        tulis(nilai("time"), kanan ? x + bw : x, atas(y + bh + 12), 0xFF8E8E93, kanan ? Paint.Align.RIGHT : Paint.Align.LEFT);
    }

    private void brat() {
        int S = 800, fr = dipilih("fr"), blur = dipilih("bl");
        baru(S, S);
        c.drawColor(new int[]{0xFFFFB3D9, 0xFF8ACE00, 0xFFFFFFFF, 0xFF9ADBFF}[dipilih("bg")]);
        if (fr == 1) {
            for (int i = 0; i < S; i += 20) for (int j = 0; j < S; j += 20)
                if (i < 90 || j < 90 || i > S - 110 || j > S - 110) bulat(i + 10, j + 10, 4, 0x1F000000);
            garis(0xFF111111, 14);
            c.drawRect(20, 20, S - 20, S - 20, p);
            p.setStyle(Paint.Style.FILL);
        }
        if (fr == 2) for (int i = 0; i < 26; i++) {
            float x = (i * 211) % S, y = (i * 137) % S;
            c.save();
            c.rotate((float) Math.toDegrees(i), x, y);
            oval(x, y, 16, 9, 0xA6FF78AA);
            c.restore();
        }
        String t = nilai("t").toLowerCase();
        if (t.isEmpty()) t = "brat";
        float fs = 240;
        List<String> L = Collections.singletonList(t);
        for (; fs > 24; fs -= 8) {
            huruf(fs, "sans-serif-condensed", Typeface.BOLD);
            L = bungkus(t, S - 120);
            if (L.size() * fs * 1.05f <= S - 120 - (fr == 3 ? 170 : 0)) break;
        }
        if (blur > 0) p.setMaskFilter(new BlurMaskFilter((blur - .5f) / .57735f, BlurMaskFilter.Blur.NORMAL));
        for (int i = 0; i < L.size(); i++) tulis(L.get(i), 60, atas(60 + i * fs * 1.05f), 0xFF000000, Paint.Align.LEFT);
        p.setMaskFilter(null);
        if (fr == 3) chibi(S - 130, S - 130, 80);
    }

    private void chibi(float x, float y, float r) {
        setengah(x, y - r * .1f, r * 1.12f, 0xFF2B1B3D);
        kotak(x - r * 1.12f, y - r * .1f, r * .3f, r * 1.1f, 0, 0xFF2B1B3D);
        kotak(x + r * .82f, y - r * .1f, r * .3f, r * 1.1f, 0, 0xFF2B1B3D);
        bulat(x, y + r * .1f, r, 0xFFFFE0C8);
        setengah(x, y - r * .35f, r, 0xFF2B1B3D);
        for (int s = -1; s <= 1; s += 2) {
            oval(x + s * r * .38f, y + r * .15f, r * .14f, r * .22f, 0xFF1B1B2F);
            oval(x + s * r * .6f, y + r * .45f, r * .16f, r * .09f, 0x80FF5A8C);
        }
        garis(0xFF7A3B3B, 3);
        float m = r * .12f;
        c.drawArc(x - m, y + r * .5f - m, x + m, y + r * .5f + m, 18, 144, false, p);
        p.setStyle(Paint.Style.FILL);
    }

    private void story() {
        int W = 540, H = 960;
        baru(W, H);
        if (latar != null) {
            float k = Math.max((float) W / latar.getWidth(), (float) H / latar.getHeight()), w = latar.getWidth() * k, h = latar.getHeight() * k;
            c.drawBitmap(latar, null, new RectF((W - w) / 2, (H - h) / 2, (W + w) / 2, (H + h) / 2), p);
        } else {
            p.setShader(new LinearGradient(0, 0, W, H, new int[]{0xFFFEDA75, 0xFFD62976, 0xFF4F5BD5}, null, Shader.TileMode.CLAMP));
            c.drawRect(0, 0, W, H, p);
        }
        p.setColor(0xFF000000);
        p.setShader(new LinearGradient(0, 0, 0, 200, 0x80000000, 0x00000000, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, W, 200, p);
        p.setShader(null);
        kotak(20, 24, W - 40, 5, 3, 0x66FFFFFF);
        kotak(20, 24, (W - 40) * .35f, 5, 3, -1);
        String un = nilai("u").trim();
        if (un.isEmpty()) un = "username";
        if (avatar != null) {
            BitmapShader sh = new BitmapShader(avatar, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            Matrix m = new Matrix();
            m.setScale(52f / avatar.getWidth(), 52f / avatar.getHeight());
            m.postTranslate(30, 54);
            sh.setLocalMatrix(m);
            p.setColor(0xFF000000);
            p.setShader(sh);
            c.drawCircle(56, 80, 26, p);
            p.setShader(null);
        } else {
            bulat(56, 80, 26, 0xFF8E8E93);
            huruf(26, "sans-serif", Typeface.BOLD);
            tulis(un.substring(0, un.offsetByCodePoints(0, 1)).toUpperCase(), 56, tengah(82), -1, Paint.Align.CENTER);
        }
        huruf(24, "sans-serif", Typeface.BOLD);
        tulis(un, 98, tengah(74), -1, Paint.Align.LEFT);
        huruf(20, "sans-serif", Typeface.NORMAL);
        tulis("2 j", 98, tengah(102), 0xCCFFFFFF, Paint.Align.LEFT);
        huruf(36, "sans-serif", Typeface.BOLD);
        tulis("✕", W - 56, tengah(80), -1, Paint.Align.LEFT);
        huruf(38, "sans-serif", Typeface.BOLD);
        List<String> L = bungkus(nilai("t"), W - 160);
        float bh = L.size() * 50 + 30;
        kotak(50, H / 2f - bh / 2, W - 100, bh, 20, 0x73000000);
        for (int i = 0; i < L.size(); i++) tulis(L.get(i), W / 2f, tengah(H / 2f - bh / 2 + 40 + i * 50), -1, Paint.Align.CENTER);
        huruf(90, "sans-serif", Typeface.NORMAL);
        tulis(String.valueOf(pilihan.get("s").getSelectedItem()), W - 110, tengah(H / 2f + 220), -1, Paint.Align.CENTER);
        kotak(40, H - 220, W - 80, 56, 28, 0x80000000);
        huruf(22, "sans-serif", Typeface.NORMAL);
        tulis("♪ " + nilai("m"), 66, tengah(H - 192), -1, Paint.Align.LEFT);
        garis(-1, 2.5f);
        c.drawRoundRect(30, H - 120, W - 130, H - 60, 30, 30, p);
        p.setStyle(Paint.Style.FILL);
        tulis("Kirim pesan", 56, tengah(H - 90), -1, Paint.Align.LEFT);
        huruf(40, "sans-serif", Typeface.NORMAL);
        tulis("♡ ➤", W - 110, tengah(H - 88), -1, Paint.Align.LEFT);
    }

    private void sertifikat() {
        int W = 1000, H = 700, tinta = 0xFF111111;
        baru(W, H);
        c.drawColor(0xFFFFF8DC);
        garis(tinta, 14);
        c.drawRect(24, 24, W - 24, H - 24, p);
        garis(tinta, 3);
        c.drawRect(48, 48, W - 48, H - 48, p);
        for (int[] q : new int[][]{{48, 48}, {W - 48, 48}, {48, H - 48}, {W - 48, H - 48}}) cap(q[0], q[1], 16);
        huruf(64, "sans-serif", Typeface.BOLD);
        tulis("SERTIFIKAT TOLOL", W / 2f, 150, tinta, Paint.Align.CENTER);
        huruf(26, "sans-serif", Typeface.NORMAL);
        tulis("dengan bangga diberikan kepada", W / 2f, 210, tinta, Paint.Align.CENTER);
        huruf(74, "serif", Typeface.BOLD);
        String nm = nilai("n").trim();
        if (nm.isEmpty()) nm = "Nama Anda";
        while (p.measureText(nm) > W - 200 && nm.length() > 3) nm = nm.substring(0, nm.length() - 1);
        tulis(nm, W / 2f, 310, tinta, Paint.Align.CENTER);
        kotak(200, 330, W - 400, 4, 0, tinta);
        huruf(26, "sans-serif", Typeface.NORMAL);
        tulis("atas prestasi luar biasa sebagai", W / 2f, 390, tinta, Paint.Align.CENTER);
        String pr = String.valueOf(pilihan.get("p").getSelectedItem());
        if (pr.equals("Kustom...")) pr = nilai("k").isEmpty() ? "Juara Tanpa Nama" : nilai("k");
        kotak(150, 415, W - 300, 80, 0, 0xFFFFE14D);
        garis(tinta, 3);
        c.drawRect(150, 415, W - 150, 495, p);
        p.setStyle(Paint.Style.FILL);
        huruf(44, "sans-serif", Typeface.BOLD);
        tulis(pr, W / 2f, 470, tinta, Paint.Align.CENTER);
        huruf(24, "sans-serif", Typeface.NORMAL);
        tulis("Diberikan pada: " + new SimpleDateFormat("d MMMM yyyy", new Locale("id", "ID")).format(tanggal.getTime()), 110, 600, tinta, Paint.Align.LEFT);
        huruf(44, "cursive", Typeface.ITALIC);
        tulis(nilai("t"), W - 260, 580, tinta, Paint.Align.CENTER);
        kotak(W - 400, 596, 280, 3, 0, tinta);
        huruf(20, "sans-serif", Typeface.NORMAL);
        tulis("Tanda tangan", W - 260, 625, tinta, Paint.Align.CENTER);
        cap(W / 2f, 600, 52);
        huruf(44, "sans-serif", Typeface.BOLD);
        tulis("★", W / 2f, 616, tinta, Paint.Align.CENTER);
    }

    /* Lingkaran merah muda bergaris tepi pada sertifikat. */
    private void cap(float x, float y, float r) {
        bulat(x, y, r, 0xFFFF4FA3);
        garis(0xFF111111, 3);
        c.drawCircle(x, y, r, p);
        p.setStyle(Paint.Style.FILL);
    }

    private void lobi() {
        int W = 720, H = 405, aksen = 0xFF7DF9FF;
        baru(W, H);
        p.setShader(new LinearGradient(0, 0, W, H, 0xFF2D5BFF, 0xFF1A0B4D, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, W, H, p);
        p.setShader(null);
        p.setColor(0x14FFFFFF);
        for (int i = -2; i < 8; i++) {
            Path q = new Path();
            q.moveTo(i * 120, H); q.lineTo(i * 120 + 90, 0); q.lineTo(i * 120 + 150, 0); q.lineTo(i * 120 + 60, H); q.close();
            c.drawPath(q, p);
        }
        String nm = nilai("n").trim();
        if (nm.isEmpty()) nm = "Nickname";
        huruf(22, "sans-serif", Typeface.BOLD);
        tulis("LOBI · MOBILE LEGENDS", 28, 44, -1, Paint.Align.LEFT);
        bulat(150, 190, 74, 0x66000000);
        garis(new int[]{0xFFF5C542, 0xFFCFD8E3, 0xFFFF3B3B, 0xFF38F9D7}[dipilih("f")], 8);
        c.drawCircle(150, 190, 74, p);
        p.setStyle(Paint.Style.FILL);
        huruf(72, "sans-serif", Typeface.BOLD);
        tulis(nm.substring(0, nm.offsetByCodePoints(0, 1)).toUpperCase(), 150, 215, -1, Paint.Align.CENTER);
        huruf(30, "sans-serif", Typeface.BOLD);
        tulis(nm, 270, 150, -1, Paint.Align.LEFT);
        huruf(24, "sans-serif", Typeface.BOLD);
        tulis(nilai("r"), 270, 192, aksen, Paint.Align.LEFT);
        huruf(22, "sans-serif", Typeface.NORMAL);
        tulis("Squad: " + nilai("s"), 270, 232, -1, Paint.Align.LEFT);
        kotak(W - 250, H - 96, 210, 60, 12, aksen);
        huruf(28, "sans-serif", Typeface.BOLD);
        tulis("MULAI", W - 145, H - 56, 0xFF111111, Paint.Align.CENTER);
    }

    /* Bitmap dipakai ulang selama ukurannya sama, agar mengetik tetap lancar. */
    private void baru(int w, int h) {
        if (kanvas == null || kanvas.getWidth() != w || kanvas.getHeight() != h) {
            kanvas = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            c = new Canvas(kanvas);
        } else kanvas.eraseColor(0);
    }

    private void huruf(float ukuran, String keluarga, int gaya) { p.setTextSize(ukuran); p.setTypeface(Typeface.create(keluarga, gaya)); }
    private float atas(float y) { return y - p.ascent(); }
    private float tengah(float y) { return y - (p.ascent() + p.descent()) / 2; }
    private void tulis(String s, float x, float y, int warna, Paint.Align a) { p.setStyle(Paint.Style.FILL); p.setColor(warna); p.setTextAlign(a); c.drawText(s, x, y, p); }
    private void kotak(float x, float y, float w, float h, float r, int warna) { p.setStyle(Paint.Style.FILL); p.setColor(warna); c.drawRoundRect(x, y, x + w, y + h, r, r, p); }
    private void bulat(float x, float y, float r, int warna) { p.setStyle(Paint.Style.FILL); p.setColor(warna); c.drawCircle(x, y, r, p); }
    private void oval(float x, float y, float rx, float ry, int warna) { p.setStyle(Paint.Style.FILL); p.setColor(warna); c.drawOval(x - rx, y - ry, x + rx, y + ry, p); }
    private void setengah(float x, float y, float r, int warna) { p.setStyle(Paint.Style.FILL); p.setColor(warna); c.drawArc(x - r, y - r, x + r, y + r, 180, 180, false, p); }
    private void garis(int warna, float tebal) { p.setStyle(Paint.Style.STROKE); p.setColor(warna); p.setStrokeWidth(tebal); }

    private List<String> bungkus(String teks, float maks) {
        List<String> hasil = new ArrayList<>();
        for (String par : teks.split("\n", -1)) {
            String baris = "";
            for (String kata : par.split(" ", -1)) {
                String t = baris.isEmpty() ? kata : baris + " " + kata;
                if (p.measureText(t) > maks && !baris.isEmpty()) { hasil.add(baris); baris = kata; }
                else baris = t;
            }
            hasil.add(baris);
        }
        return hasil;
    }

    private String nilai(String k) { return isian.get(k).getText().toString(); }
    private int dipilih(String k) { return Math.max(0, pilihan.get(k).getSelectedItemPosition()); }

    private void isi(String kunci, String label, String awal, boolean panjang) {
        teks(label);
        EditText e = new EditText(act);
        if (!panjang) e.setSingleLine();
        e.setText(awal);
        isian.put(kunci, e);
        root.addView(e);
        e.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int a, int b, int d) { }
            public void onTextChanged(CharSequence s, int a, int b, int d) { }
            public void afterTextChanged(Editable s) { root.removeCallbacks(ulang); root.postDelayed(ulang, 80); }
        });
    }

    private void opsi(String kunci, String label, String... o) {
        teks(label);
        Spinner s = new Spinner(act);
        s.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, o));
        pilihan.put(kunci, s);
        root.addView(s);
        s.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            public void onItemSelected(AdapterView<?> a, View v, int i, long l) { gambar(); }
            public void onNothingSelected(AdapterView<?> a) { }
        });
    }

    private void pilihFoto(int kode) {
        act.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), kode);
    }

    private TextView teks(String t) { TextView v = new TextView(act); v.setText(t); v.setTextColor(-1); root.addView(v); return v; }
    private void tombol(String t, Runnable a) { Button b = new Button(act); b.setText(t); b.setOnClickListener(v -> a.run()); root.addView(b); }
}
