package id.my.ryntaxtools.app;

import android.app.Activity;
import android.app.DatePickerDialog;
import android.content.*;
import android.graphics.Color;
import android.text.InputType;
import android.view.View;
import android.widget.*;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.*;

/* Versi native alat web: thesis-topic, research-question, fisika-akselerasi,
   tumbuhan-hari, jadwal-kerja, tutorial-affiliate. */
final class NativeAlat {
    static final List<String> IDS = Arrays.asList("thesis-topic", "research-question",
            "fisika-akselerasi", "tumbuhan-hari", "jadwal-kerja", "tutorial-affiliate");
    private static final Locale ID = new Locale("id", "ID");

    private final Activity act;
    private final LinearLayout root;
    private final TextView hasil;

    private NativeAlat(Activity a, LinearLayout r, TextView h) { act = a; root = r; hasil = h; }

    static void pasang(Activity a, LinearLayout r, String id, TextView h) {
        NativeAlat n = new NativeAlat(a, r, h);
        switch (id) {
            case "thesis-topic": n.skripsi(); break;
            case "research-question": n.penelitian(); break;
            case "fisika-akselerasi": n.fisika(); break;
            case "tumbuhan-hari": n.tanaman(); break;
            case "jadwal-kerja": n.jadwal(); break;
            default: n.affiliate();
        }
    }

    private TextView label(String s) {
        TextView t = new TextView(act);
        t.setText(s);
        t.setTextColor(Color.WHITE);
        t.setPadding(0, 16, 0, 4);
        root.addView(t);
        return t;
    }

    private EditText isi(String nama, String hint, boolean angka) {
        label(nama);
        EditText e = new EditText(act);
        e.setHint(angka ? "" : hint);
        if (angka) {
            e.setText(hint);
            e.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL | InputType.TYPE_NUMBER_FLAG_SIGNED);
        }
        e.setTextColor(Color.WHITE);
        e.setHintTextColor(Color.GRAY);
        root.addView(e);
        return e;
    }

    /* Pilihan tunggal; idx[0] menyimpan yang terpilih. */
    private void pilihan(String nama, String[] opsi, int[] idx) {
        label(nama);
        Button b = tombol(opsi[idx[0]], null);
        b.setOnClickListener(v -> new android.app.AlertDialog.Builder(act).setItems(opsi, (d, i) -> {
            idx[0] = i;
            b.setText(opsi[i]);
        }).show());
    }

    private Button tombol(String s, Runnable aksi) {
        Button b = new Button(act);
        b.setText(s);
        b.setAllCaps(false);
        if (aksi != null) b.setOnClickListener(v -> aksi.run());
        root.addView(b);
        return b;
    }

    private void toast(String s) { Toast.makeText(act, s, Toast.LENGTH_SHORT).show(); }
    private static String teks(EditText e, String bawaan) {
        String s = e.getText().toString().trim();
        return s.isEmpty() ? bawaan : s;
    }

    private void skripsi() {
        EditText b = isi("Bidang / jurusan", "Manajemen, Pendidikan, Informatika...", false);
        EditText k = isi("Kata kunci / minat", "media sosial, motivasi belajar...", false);
        String[] lv = {"SMA", "S1", "S2"}, jenis = {"Esai", "Skripsi", "Tesis"};
        int[] i = {0};
        pilihan("Jenjang", lv, i);
        tombol("Buat", () -> {
            String x = teks(k, "topik pilihan"), y = teks(b, "bidang terkait");
            List<String> p = new ArrayList<>(Arrays.asList(
                    "Pengaruh " + x + " terhadap kinerja di bidang " + y,
                    "Analisis " + x + " dalam konteks " + y + " di era digital",
                    "Studi kasus penerapan " + x + " pada " + y,
                    "Hubungan antara " + x + " dan keberhasilan di bidang " + y,
                    "Strategi pengembangan " + x + " untuk meningkatkan kualitas " + y,
                    "Persepsi masyarakat terhadap " + x + " dalam " + y,
                    "Evaluasi efektivitas " + x + " di " + y,
                    "Tantangan dan peluang " + x + " pada " + y + " di Indonesia"));
            Collections.shuffle(p);
            StringBuilder o = new StringBuilder();
            for (int n = 0; n < 6; n++) o.append(n + 1).append(". ").append(p.get(n)).append(" (").append(jenis[i[0]]).append(")\n\n");
            hasil.setText(o.toString().trim());
        });
    }

    private void penelitian() {
        EditText t = isi("Topik penelitian", "penggunaan e-wallet pada mahasiswa", false);
        String[] ap = {"Kuantitatif", "Kualitatif", "Campuran"};
        int[] i = {0};
        pilihan("Pendekatan", ap, i);
        tombol("Buat", () -> {
            String x = teks(t, "topik penelitian");
            String[][] q = {
                {"Seberapa besar pengaruh " + x + " terhadap variabel terikat yang diteliti?", "Apakah terdapat hubungan yang signifikan antara " + x + " dan faktor demografis responden?", "Faktor apa saja yang paling memengaruhi " + x + "?", "Bagaimana perbedaan " + x + " antar kelompok responden?"},
                {"Bagaimana pengalaman partisipan terkait " + x + "?", "Apa makna " + x + " bagi para pelaku di lapangan?", "Bagaimana proses dan kendala yang dihadapi dalam " + x + "?", "Mengapa " + x + " berkembang seperti yang terjadi saat ini?"},
                {"Seberapa luas " + x + " terjadi, dan bagaimana partisipan menjelaskannya?", "Apakah temuan angka tentang " + x + " selaras dengan pengalaman partisipan?", "Faktor apa yang berpengaruh pada " + x + " dan bagaimana mekanismenya?"}};
            StringBuilder o = new StringBuilder();
            for (int n = 0; n < q[i[0]].length; n++) o.append("RQ").append(n + 1).append(": ").append(q[i[0]][n]).append("\n\n");
            hasil.setText(o + "Tips: pilih 1–3 pertanyaan yang paling bisa dijawab dengan data dan waktu yang Anda punya.");
        });
    }

    private static String f(double v, int max) {
        NumberFormat n = NumberFormat.getNumberInstance(ID);
        n.setMaximumFractionDigits(max);
        return n.format(v);
    }

    private static double num(EditText e) {
        try { return Double.parseDouble(e.getText().toString().trim().replace(',', '.')); }
        catch (NumberFormatException x) { return Double.NaN; }
    }

    private void fisika() {
        int[] mode = {0};
        pilihan("Rumus", new String[]{"Gaya F = m × a", "Percepatan a = F / m", "Kecepatan v = u + a × t", "Jarak s = u·t + ½ a·t²"}, mode);
        EditText m = isi("Massa (kg)", "2", true), g = isi("Gaya (Newton)", "10", true),
                a = isi("Percepatan a (m/s²)", "2.5", true), u = isi("Kecepatan awal u (m/s)", "0", true),
                t = isi("Waktu t (detik)", "4", true);
        Runnable hitung = () -> {
            double M = num(m), F = num(g), A = num(a), U = num(u), T = num(t);
            String out;
            if (mode[0] == 0) {
                if (!(M > 0 && A > 0)) { toast("Isi massa dan percepatan ≥ 0"); return; }
                out = "Gaya yang diperlukan\n" + f(M * A, 2) + " N (Newton)\nF = " + M + " × " + A + "\nGaya besar berbanding lurus dengan massa dan percepatan (Hukum II Newton).";
            } else if (mode[0] == 1) {
                if (!(F > 0 && M > 0)) { toast("Isi gaya dan massa ≥ 0"); return; }
                out = "Percepatan benda\n" + f(F / M, 3) + " m/s²\na = " + F + " / " + M + "\nSemakin besar gaya pada massa tetap, semakin besar percepatannya.";
            } else {
                if (!(T >= 0)) { toast("Waktu tidak boleh negatif"); return; }
                double r = mode[0] == 2 ? U + A * T : U * T + .5 * A * T * T;
                if (Double.isNaN(r)) { toast("Isian tidak valid"); return; }
                out = mode[0] == 2
                        ? "Kecepatan akhir\n" + f(r, 2) + " m/s\nv = " + U + " + " + A + " × " + T + "\nBenda mula-mula bergerak dengan kecepatan u lalu dipercepat a selama t."
                        : "Jarak yang ditempuh\n" + f(r, 2) + " meter\ns = " + U + "×" + T + " + 0,5 × " + A + " × " + T + "²\nRumus GLBB untuk benda dengan percepatan konstan.";
            }
            hasil.setText(out + "\n\nSatuan dasar\n• Gaya: Newton (N) = kg·m/s².\n• Massa: kilogram (kg).\n• Percepatan: meter per sekon kuadrat (m/s²).\n• Kecepatan & jarak: m/s dan meter.");
        };
        tombol("Hitung", hitung);
        hitung.run();
    }

    private void tanaman() {
        String[] nama = {"Cabai", "Tomat", "Bayam", "Sawi hijau", "Kangkung", "Wortel", "Bawang merah", "Jagung", "Kacang tanah", "Kacang buncis", "Mentimun", "Terung", "Kubis", "Selada", "Padi (sawah)", "Kentang"};
        int[] semai = {10, 8, 5, 4, 5, 8, 12, 7, 8, 6, 7, 8, 8, 5, 10, 14};
        int[] panen = {90, 85, 35, 30, 30, 70, 90, 95, 100, 60, 50, 80, 75, 35, 110, 100};
        String[] opsi = new String[nama.length];
        for (int n = 0; n < nama.length; n++) opsi[n] = nama[n] + " (±" + semai[n] + " h semai / ±" + panen[n] + " h panen)";
        int[] i = {0};
        pilihan("Jenis tanaman", opsi, i);
        Calendar tgl = Calendar.getInstance();
        SimpleDateFormat fmt = new SimpleDateFormat("d MMMM yyyy", ID);
        label("Tanggal tanam / semai");
        Button d = tombol(fmt.format(tgl.getTime()), null);
        d.setOnClickListener(v -> new DatePickerDialog(act, (p, y, m, h) -> {
            tgl.set(y, m, h);
            d.setText(fmt.format(tgl.getTime()));
        }, tgl.get(Calendar.YEAR), tgl.get(Calendar.MONTH), tgl.get(Calendar.DAY_OF_MONTH)).show());
        Runnable hitung = () -> {
            Calendar s = (Calendar) tgl.clone(), p = (Calendar) tgl.clone();
            s.add(Calendar.DATE, semai[i[0]]);
            p.add(Calendar.DATE, panen[i[0]]);
            hasil.setText("Tanam / semai: " + fmt.format(tgl.getTime())
                    + "\nPerkiraan berkecambah: " + fmt.format(s.getTime()) + " (± " + semai[i[0]] + " hari)"
                    + "\nPerkiraan panen: " + fmt.format(p.getTime()) + " (± " + panen[i[0]] + " hari)"
                    + "\n\nTahap perawatan " + nama[i[0]]
                    + "\n• Semai 3–7 hari: jaga media lembap, jangan genangan air.\n• Pindah tanam bibit 2–4 daun sejati bila perlu, pukul pagi/sore.\n• Siram teratur, beri pupuk tipis rutin, dan pangkas daun/tunas liar.\n• Awasi hama (ulat, kutu) dan penyakit jamur pada daun basah.\n• Panen bertahap sesuai buah/daun matang agar produksi berlanjut.");
        };
        tombol("Hitung estimasi", hitung);
        label("Angka rata-rata di dataran rendah dengan perawatan baik. Di dataran tinggi, kekurangan air, atau hama, masa panen bisa melambat 1–3 minggu.");
        hitung.run();
    }

    private SharedPreferences simpanan() { return act.getSharedPreferences("rx_alat", Context.MODE_PRIVATE); }

    private void jadwal() {
        String[] hari = {"Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"};
        String[] shift = {"Kosong", "Pagi", "Siang", "Malam", "Libur"};
        SharedPreferences sp = simpanan();
        int[][] sel = new int[7][1];
        Button[] b = new Button[7];
        Runnable rekap = () -> {
            int[] c = new int[5];
            for (int[] x : sel) c[x[0]]++;
            hasil.setText("Shift pagi: " + c[1] + " hari\nShift siang: " + c[2] + " hari\nShift malam: " + c[3] + " hari\nHari libur: " + c[4] + " hari");
        };
        for (int n = 0; n < 7; n++) {
            final int h = n;
            sel[h][0] = sp.getInt("jk" + h, 0);
            b[h] = tombol(hari[h] + ": " + shift[sel[h][0]], null);
            b[h].setOnClickListener(v -> new android.app.AlertDialog.Builder(act).setTitle(hari[h]).setItems(shift, (d, i) -> {
                sel[h][0] = i;
                b[h].setText(hari[h] + ": " + shift[i]);
            }).show());
        }
        Runnable simpan = () -> {
            SharedPreferences.Editor e = sp.edit();
            for (int n = 0; n < 7; n++) e.putInt("jk" + n, sel[n][0]);
            e.apply();
            rekap.run();
        };
        tombol("Simpan jadwal", () -> { simpan.run(); toast("Jadwal tersimpan"); });
        tombol("Kosongkan", () -> {
            for (int n = 0; n < 7; n++) { sel[n][0] = 0; b[n].setText(hari[n] + ": Kosong"); }
            simpan.run();
        });
        label("Jadwal disimpan di perangkat ini.");
        rekap.run();
    }

    private void affiliate() {
        String[][] step = {
            {"Pilih niche sempit", "Fokus satu topik yang Anda kuasai (mis. gear gaming, skincare remaja, peralatan dapur). Audiens yang tepat lebih mudah dikonversi daripada target umum."},
            {"Pilih program afiliasi", "Daftar di program yang relevan: marketplace lokal (komisi kategori barang), platform SaaS, kursus, atau Amazon Associates. Cek syarat pencairan minimum dan masa cookie."},
            {"Bangun kanal konten", "Pilih 1–2 kanal dulu: blog/SEO, YouTube, TikTok/Reels, atau newsletter. Konsistensi lebih penting daripada jumlah kanal."},
            {"Buat konten yang membantu", "Ulasan produk, tutorial “masalah–solusi”, daftar rekomendasi, dan perbandingan jujur. Sebutkan kelemahan produk agar terpercaya."},
            {"Pasang link afiliasi di strategis", "Letakkan link di bio, deskripsi video, kartu produk, dan bagian atas artikel. Gunakan teks jangkar jelas, bukan “klik di sini”."},
            {"Ikuti aturan & transparansi", "Tandai konten sebagai iklan/afiliasi (#afiliasi / #sponsor), jangan melanggar kebijakan platform, dan jangan promosi produk yang belum pernah dicoba."},
            {"Analitik & optimasi", "Pantau klik, konversi, dan produk terlaris. Perbaiki judul, gambar sampul, dan urutan CTA. Uji 2 versi thumbnail/CTA (A/B sederhana)."},
            {"Bangun audiens setia", "Kumpulkan email/pengikut, jawab komentar, dan pelihara kepercayaan. Komisi jangka panjang datang dari audiens yang mengikuti rekomendasi Anda."}};
        SharedPreferences sp = simpanan();
        label("Centang langkah yang sudah Anda kerjakan; progres tersimpan di perangkat ini.");
        CheckBox[] c = new CheckBox[step.length];
        StringBuilder ringkas = new StringBuilder();
        for (int n = 0; n < step.length; n++) {
            final String kunci = "af" + n;
            c[n] = new CheckBox(act);
            c[n].setText((n + 1) + ". " + step[n][0]);
            c[n].setTextColor(Color.WHITE);
            c[n].setChecked(sp.getBoolean(kunci, false));
            c[n].setOnCheckedChangeListener((v, on) -> sp.edit().putBoolean(kunci, on).apply());
            root.addView(c[n]);
            label(step[n][1]).setAlpha(.75f);
            ringkas.append(n + 1).append(". ").append(step[n][0]).append(": ").append(step[n][1]).append('\n');
        }
        tombol("Salin ringkasan langkah", () -> {
            ((ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE))
                    .setPrimaryClip(ClipData.newPlainText("affiliate", ringkas));
            toast("Ringkasan disalin");
        });
        tombol("Reset centang", () -> { for (CheckBox x : c) x.setChecked(false); });
        hasil.setVisibility(View.GONE);
    }
}
