package id.my.ryntaxtools.app;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.content.Intent;
import android.graphics.*;
import android.os.SystemClock;
import android.view.View;
import android.widget.*;
import java.io.InputStream;
import java.util.*;
import org.json.JSONArray;

/** Test IQ Ori versi native. Soal tulis dari assets/iq_soal.json, soal pola dibuat acak seperti di app.js. */
final class NativeKuis {
    private static final int BATAS = 1800;
    private static final String HURUF = "ABCD";
    private static final String[] TINGKAT = {"", "Mudah", "Sedang", "Sulit"};
    private static final String CATATAN = "Catatan: hasil ini hanya estimasi kemampuan penalaran dari kuis ini, bukan skor IQ klinis atau hasil tes psikologi terstandar.";

    /* Pilihan berupa teks, atau gambar: panah (sudut) / titik (jumlah). */
    private static final class Soal {
        String jenis, tanya, bahas;
        int tingkat, benar, gambar; /* 0 teks, 1 panah, 2 titik */
        final List<String> opsi = new ArrayList<>();
        final List<Integer> urut = new ArrayList<>();
    }

    private final Activity act;
    private LinearLayout isi;
    private final Random acak = new Random();
    private List<Soal> soal = new ArrayList<>();
    private int[] jawab;
    private int nomor;
    private long mulai, lama;
    private boolean berjalan, kunci;
    private TextView jam;
    private final Runnable detik = new Runnable() {
        @Override public void run() {
            if (!berjalan || !isi.isAttachedToWindow()) return;
            int s = sisa();
            jam.setText(waktu(Math.max(s, 0)));
            if (s <= 0) { Toast.makeText(act, "Waktu habis", Toast.LENGTH_SHORT).show(); selesai(); }
            else isi.postDelayed(this, 1000);
        }
    };

    private NativeKuis(Activity a, LinearLayout root) {
        act = a;
        isi = new LinearLayout(a);
        isi.setOrientation(LinearLayout.VERTICAL);
        root.addView(isi, new LinearLayout.LayoutParams(-1, -2));
    }

    static void pasang(Activity a, LinearLayout root) {
        RxGaya.pasang(root);
        new NativeKuis(a, root).awal();
    }

    private void awal() {
        berjalan = false;
        isi.removeAllViews();
        teks("30 soal penalaran: 10 mudah, 10 sedang, 10 sulit. Isinya deret angka, pola gambar, logika angka, penalaran logis, analisis bentuk, hubungan kata, dan pemecahan masalah. Waktu 30 menit. Jawaban benar baru ditampilkan setelah tes selesai.");
        teks(CATATAN);
        tombol("Mulai tes", () -> {
            try { susunSoal(); }
            catch (Exception e) { Toast.makeText(act, "Bank soal gagal dimuat", Toast.LENGTH_LONG).show(); return; }
            jawab = new int[soal.size()];
            Arrays.fill(jawab, -1);
            nomor = 0;
            mulai = SystemClock.elapsedRealtime();
            berjalan = true;
            tanya();
        });
    }

    private int sisa() { return BATAS - (int) ((SystemClock.elapsedRealtime() - mulai) / 1000); }
    private static String waktu(long s) { return String.format(Locale.US, "%02d:%02d", s / 60, s % 60); }
    private int antara(int a, int b) { return a + acak.nextInt(b - a + 1); }

    private void tanya() {
        isi.removeAllViews();
        kunci = false;
        Soal q = soal.get(nomor);
        teks("Soal " + (nomor + 1) + " dari " + soal.size() + "  ·  " + TINGKAT[q.tingkat]);
        jam = teks(waktu(Math.max(sisa(), 0)));
        batang(nomor, soal.size());
        teks(q.jenis);
        teks(q.tanya).setTextSize(17);
        if (q.gambar != 0) urutan(q);
        for (int k = 0; k < q.opsi.size(); k++) {
            final int pilih = k;
            Button b = tombol(HURUF.charAt(k) + ".  " + (q.gambar == 0 ? q.opsi.get(k) : ""), () -> {
                if (kunci) return;
                kunci = true;
                jawab[nomor] = pilih;
                isi.postDelayed(this::lanjut, 160);
            });
            b.setAllCaps(false);
            if (q.gambar != 0) {
                b.setCompoundDrawablesWithIntrinsicBounds(null, null, new android.graphics.drawable.BitmapDrawable(act.getResources(), lukis(q.gambar, Integer.parseInt(q.opsi.get(k)))), null);
            }
        }
        tombol("Lewati", () -> { if (!kunci) lanjut(); });
        isi.removeCallbacks(detik);
        isi.postDelayed(detik, 1000);
    }

    private void urutan(Soal q) {
        HorizontalScrollView geser = new HorizontalScrollView(act);
        LinearLayout baris = new LinearLayout(act);
        geser.addView(baris);
        for (int n : q.urut) {
            ImageView v = new ImageView(act);
            v.setImageBitmap(lukis(q.gambar, n));
            baris.addView(v);
            TextView p = new TextView(act);
            p.setText("  →  ");
            p.setTextColor(-1);
            baris.addView(p);
        }
        TextView t = new TextView(act);
        t.setText("?");
        t.setTextColor(-1);
        baris.addView(t);
        isi.addView(geser);
    }

    private Bitmap lukis(int jenis, int n) {
        float d = act.getResources().getDisplayMetrics().density;
        int w = jenis == 1 ? 40 : 66, h = jenis == 1 ? 40 : 36;
        Bitmap b = Bitmap.createBitmap((int) (w * d), (int) (h * d), Bitmap.Config.ARGB_8888);
        b.setDensity(act.getResources().getDisplayMetrics().densityDpi);
        Canvas c = new Canvas(b);
        c.scale(d, d);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(Color.WHITE);
        if (jenis == 1) {
            c.rotate(n, 20, 20);
            Path a = new Path();
            a.moveTo(20, 4); a.lineTo(31, 19); a.lineTo(24, 19); a.lineTo(24, 36); a.lineTo(16, 36); a.lineTo(16, 19); a.lineTo(9, 19); a.close();
            c.drawPath(a, p);
        } else for (int k = 0; k < n; k++) c.drawCircle(7 + (k % 6) * 10, 8 + (k / 6) * 12, 3.6f, p);
        return b;
    }

    private void lanjut() {
        if (!berjalan) return;
        if (++nomor >= soal.size()) selesai(); else tanya();
    }

    private void selesai() {
        berjalan = false;
        isi.removeCallbacks(detik);
        lama = Math.min(BATAS, Math.round((SystemClock.elapsedRealtime() - mulai) / 1000.0));
        hasil();
    }

    private void hasil() {
        isi.removeAllViews();
        int benar = 0, kosong = 0, bobot = 0, maks = 0;
        Map<String, int[]> perJenis = new LinkedHashMap<>();
        for (int k = 0; k < soal.size(); k++) {
            Soal q = soal.get(k);
            maks += q.tingkat;
            int[] j = perJenis.get(q.jenis);
            if (j == null) perJenis.put(q.jenis, j = new int[2]);
            j[1]++;
            if (jawab[k] < 0) kosong++;
            else if (jawab[k] == q.benar) { benar++; bobot += q.tingkat; j[0]++; }
        }
        final int skor = Math.round(70 + 75f * bobot / maks), persen = Math.round(benar * 100f / soal.size()), jumlah = benar;
        float f = (float) bobot / maks;
        String level = f >= .9f ? "Penalaran sangat kuat" : f >= .75f ? "Penalaran kuat" : f >= .55f ? "Penalaran di atas rata-rata" : f >= .35f ? "Penalaran rata-rata" : "Penalaran masih perlu dilatih";
        teks("Estimasi skor");
        TextView angka = teks("0");
        angka.setTextSize(48);
        ValueAnimator an = ValueAnimator.ofInt(0, skor).setDuration(1200);
        an.addUpdateListener(v -> angka.setText(String.valueOf(v.getAnimatedValue())));
        an.start();
        teks(level).setTextSize(18);
        teks("Benar: " + benar + "\nSalah: " + (soal.size() - benar - kosong) + "\nTidak dijawab: " + kosong + "\nPersentase benar: " + persen + "%\nWaktu: " + waktu(lama));
        teks("Evaluasi per jenis soal");
        for (Map.Entry<String, int[]> e : perJenis.entrySet()) {
            teks(e.getKey() + "  " + e.getValue()[0] + "/" + e.getValue()[1]);
            batang(e.getValue()[0], e.getValue()[1]);
        }
        teks("Estimasi skor penalaran dihitung dari bobot soal (mudah 1, sedang 2, sulit 3), dipetakan ke skala 70–145.");
        teks(CATATAN);
        tombol("Ulangi Tes", this::awal);
        tombol("Lihat Pembahasan", this::bahas);
        tombol("Bagikan Hasil", () -> act.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain")
                .putExtra(Intent.EXTRA_TEXT, "Estimasi skor penalaran saya di Rixalys All Tools (Test IQ Ori): " + skor + " · benar " + jumlah + "/" + soal.size() + ". Ini kuis hiburan, bukan IQ klinis."), "Bagikan Hasil")));
    }

    private void bahas() {
        isi.removeAllViews();
        tombol("← Kembali ke hasil", this::hasil);
        for (int k = 0; k < soal.size(); k++) {
            Soal q = soal.get(k);
            int u = jawab[k];
            teks("Soal " + (k + 1) + " · " + q.jenis + " · " + TINGKAT[q.tingkat]);
            teks(q.tanya).setTextSize(16);
            if (q.gambar != 0) urutan(q);
            TextView t = teks("Jawaban Anda: " + (u < 0 ? "tidak dijawab" : HURUF.charAt(u) + (q.gambar == 0 ? ". " + q.opsi.get(u) : "")));
            if (u >= 0) t.setTextColor(u == q.benar ? 0xFF22C55E : 0xFFF87171);
            teks("Jawaban benar: " + HURUF.charAt(q.benar) + (q.gambar == 0 ? ". " + q.opsi.get(q.benar) : ""));
            if (q.gambar != 0) {
                ImageView v = new ImageView(act);
                v.setImageBitmap(lukis(q.gambar, Integer.parseInt(q.opsi.get(q.benar))));
                v.setScaleType(ImageView.ScaleType.FIT_START);
                isi.addView(v);
            }
            teks(q.bahas + "\n");
        }
    }

    private Soal buat(String jenis, int tingkat, String tanya, String benar, List<String> salah, String bahas) {
        Soal q = new Soal();
        q.jenis = jenis; q.tingkat = tingkat; q.tanya = tanya; q.bahas = bahas;
        q.opsi.add(benar);
        q.opsi.addAll(salah);
        Collections.shuffle(q.opsi, acak);
        q.benar = q.opsi.indexOf(benar);
        return q;
    }

    private Soal deret(int tingkat, int[] suku, int benar, String bahas) {
        Set<String> dekat = new LinkedHashSet<>();
        for (int k = 0; dekat.size() < 3 && k < 80; k++) {
            int v = benar + antara(1, 4) * (acak.nextBoolean() ? -1 : 1);
            if (v != benar) dekat.add(String.valueOf(v));
        }
        String t = Arrays.toString(suku);
        return buat("Deret angka", tingkat, "Lanjutkan deret: " + t.substring(1, t.length() - 1) + ", …", String.valueOf(benar), new ArrayList<>(dekat), bahas);
    }

    private Soal pola(int tingkat, int gambar, int benar, List<Integer> lain, String bahas) {
        Collections.shuffle(lain, acak);
        List<String> salah = new ArrayList<>();
        for (int i = 0; i < 3; i++) salah.add(String.valueOf(lain.get(i)));
        Soal q = buat("Pola gambar", tingkat, gambar == 1 ? "Panah berputar mengikuti pola. Gambar mana yang melanjutkan urutan?"
                : "Jumlah titik mengikuti pola. Gambar mana yang berikutnya?", String.valueOf(benar), salah, bahas);
        q.gambar = gambar;
        return q;
    }

    private Soal panah(int tingkat, int[] putar, String bahas) {
        int sudut = antara(0, 7) * 45;
        List<Integer> urut = new ArrayList<>();
        for (int d : putar) { urut.add(sudut); sudut = (sudut + d) % 360; }
        List<Integer> lain = new ArrayList<>();
        for (int s = 0; s < 360; s += 45) if (s != sudut) lain.add(s);
        Soal q = pola(tingkat, 1, sudut, lain, bahas);
        q.urut.addAll(urut);
        return q;
    }

    private Soal titik(int tingkat, int[] n, String bahas) {
        int benar = n[n.length - 1];
        List<Integer> lain = new ArrayList<>();
        for (int i = 1; i <= 12; i++) if (i != benar) lain.add(i);
        Soal q = pola(tingkat, 2, benar, lain, bahas);
        for (int i = 0; i < n.length - 1; i++) q.urut.add(n[i]);
        return q;
    }

    private void susunSoal() throws Exception {
        byte[] data;
        try (InputStream in = act.getAssets().open("iq_soal.json")) {
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
            byte[] b = new byte[4096];
            for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
            data = o.toByteArray();
        }
        JSONArray tulis = new JSONArray(new String(data, "UTF-8"));
        soal = new ArrayList<>();
        for (int d = 1; d <= 3; d++) {
            List<Soal> kolam = new ArrayList<>();
            for (int i = 0; i < tulis.length(); i++) {
                JSONArray h = tulis.getJSONArray(i);
                if (h.getInt(1) != d) continue;
                List<String> salah = new ArrayList<>();
                for (int k = 0; k < 3; k++) salah.add(h.getJSONArray(4).getString(k));
                kolam.add(buat(h.getString(0), d, h.getString(2), h.getString(3), salah, h.getString(5)));
            }
            if (d == 1) {
                int a = antara(2, 12), x = antara(2, 7), n = antara(1, 3);
                kolam.add(deret(1, new int[]{a, a + x, a + 2 * x, a + 3 * x, a + 4 * x}, a + 5 * x, "Selisih tetap " + x + ", jadi berikutnya " + (a + 5 * x) + "."));
                kolam.add(panah(1, new int[]{90, 90, 90}, "Setiap langkah berputar 90° searah jarum jam."));
                kolam.add(titik(1, new int[]{n, n + 1, n + 2, n + 3}, "Titik bertambah 1 tiap langkah."));
            } else if (d == 2) {
                int a = antara(2, 4), r = antara(2, 3), m = antara(1, 9), x = antara(2, 4), y = antara(5, 8);
                kolam.add(deret(2, new int[]{a, a * r, a * r * r, a * r * r * r}, a * r * r * r * r, "Setiap angka dikali " + r + "."));
                kolam.add(deret(2, new int[]{m, m + x, m + x + y, m + 2 * x + y, m + 2 * x + 2 * y}, m + 3 * x + 2 * y, "Selisih bergantian +" + x + " dan +" + y + "."));
                kolam.add(panah(2, new int[]{45, 45, 45}, "Setiap langkah berputar 45°."));
                kolam.add(titik(2, new int[]{1, 3, 5, 7, 9}, "Titik bertambah 2 tiap langkah."));
            } else {
                int c = antara(1, 6), a = antara(1, 5);
                kolam.add(deret(3, new int[]{1 + c, 4 + c, 9 + c, 16 + c, 25 + c}, 36 + c, "Pola n² + " + c + "; suku ke-6 = 36 + " + c + "."));
                kolam.add(deret(3, new int[]{a, a + 1, a + 3, a + 6, a + 10}, a + 15, "Selisihnya 1, 2, 3, 4, lalu 5."));
                kolam.add(panah(3, new int[]{45, 90, 135}, "Putaran bertambah 45° tiap langkah (45°, 90°, 135°)."));
                kolam.add(titik(3, new int[]{1, 2, 4, 7, 11}, "Penambahan titik naik: +1, +2, +3, +4."));
            }
            Collections.shuffle(kolam, acak);
            soal.addAll(kolam.subList(0, Math.min(10, kolam.size())));
        }
    }

    private void batang(int n, int dari) {
        ProgressBar p = new ProgressBar(act, null, android.R.attr.progressBarStyleHorizontal);
        p.setMax(dari);
        p.setProgress(n);
        isi.addView(p, new LinearLayout.LayoutParams(-1, -2));
    }
    private TextView teks(String t) { TextView v = new TextView(act); v.setText(t); v.setTextColor(-1); isi.addView(v); return v; }
    private Button tombol(String t, Runnable a) { Button b = new Button(act); b.setText(t); b.setOnClickListener(v -> a.run()); isi.addView(b); return b; }
}
