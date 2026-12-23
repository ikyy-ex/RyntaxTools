package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.*;
import android.text.*;
import android.widget.*;
import java.io.InputStream;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.*;

/** Kamus, Tes Kepribadian, Cek Nomor SIM, Asupan Ibu Hamil versi native. */
final class NativeBelajar {
    static final List<String> IDS = Arrays.asList("kamus-id-en", "tes-psikolog", "cek-nomor-sim", "asupan-hamil", "satu-juz-sehari");
    private interface Aksi { void run() throws Exception; }
    private final Activity act;
    private final LinearLayout form, isi;
    private JSONObject data;

    private NativeBelajar(Activity a, LinearLayout root) {
        act = a;
        root.addView(form = new LinearLayout(a));
        root.addView(isi = new LinearLayout(a));
        form.setOrientation(1);
        isi.setOrientation(1);
    }

    static void pasang(Activity a, LinearLayout root, String id) {
        NativeBelajar n = new NativeBelajar(a, root);
        RxGaya.pasang(root);
        n.aman(() -> {
            try (InputStream in = a.getAssets().open("belajar.json"); Scanner s = new Scanner(in, "UTF-8")) {
                n.data = new JSONObject(s.useDelimiter("\\A").next());
            }
            if (id.equals("kamus-id-en")) n.kamus();
            else if (id.equals("tes-psikolog")) n.awalTes();
            else if (id.equals("cek-nomor-sim")) n.sim();
            else if (id.equals("asupan-hamil")) n.hamil();
            else n.juz();
        });
    }

    private void kamus() throws Exception {
        JSONArray w = data.getJSONArray("kamus");
        EditText cari = isian("Cari kata (Indonesia / Inggris)");
        TextView hasil = teks(isi, "");
        Aksi saring = () -> {
            String q = cari.getText().toString().trim().toLowerCase(Locale.ROOT);
            StringBuilder o = new StringBuilder();
            int n = 0;
            for (int i = 0; i < w.length(); i++) {
                JSONArray k = w.getJSONArray(i);
                if (!k.getString(0).contains(q) && !k.getString(1).toLowerCase(Locale.ROOT).contains(q)) continue;
                o.append('\n').append(k.getString(0)).append("  →  ").append(k.getString(1));
                n++;
            }
            hasil.setText(n + " kata ditemukan\n" + o);
        };
        cari.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
            public void onTextChanged(CharSequence s, int a, int b, int c) { aman(saring); }
            public void afterTextChanged(Editable s) { }
        });
        saring.run();
    }

    private void awalTes() {
        isi.removeAllViews();
        teks(isi, "Jawab 12 situasi dengan pilihan yang paling mendekati kebiasaan sehari-hari Anda. Tidak ada jawaban benar atau salah.");
        tombol(isi, "Mulai tes", () -> soal(0, new int[3]));
        teks(isi, "Ini kuis pengenalan diri ringan, bukan alat diagnosis psikolog klinis.");
    }

    private void soal(int i, int[] skor) throws Exception {
        isi.removeAllViews();
        JSONArray q = data.getJSONArray("soal");
        if (i < q.length()) {
            JSONArray s = q.getJSONArray(i), o = s.getJSONArray(1);
            teks(isi, "Soal " + (i + 1) + " / " + q.length() + "\n\n" + s.getString(0));
            for (int k = 0; k < o.length(); k++) {
                final int p = k;
                tombol(isi, (char) ('A' + k) + ". " + o.getString(k), () -> { skor[p]++; soal(i + 1, skor); });
            }
            return;
        }
        int m = skor[1] > skor[0] ? 1 : 0;
        if (skor[2] > skor[m]) m = 2;
        JSONArray t = data.getJSONArray("tipe");
        StringBuilder r = new StringBuilder("Tipe utama Anda\n" + t.getJSONArray(m).getString(0) + "\n\n" + t.getJSONArray(m).getString(1) + "\n");
        for (int k = 0; k < 3; k++) r.append('\n').append(t.getJSONArray(k).getString(0)).append(": ").append(Math.round(skor[k] * 100f / q.length())).append('%');
        teks(isi, r.toString());
        tombol(isi, "Ulangi tes", this::awalTes);
        teks(isi, "Preferensi bisa berubah sesuai situasi. Gunakan hasil sebagai bahan refleksi, bukan label tetap.");
    }

    private void sim() throws Exception {
        EditText in = isian("Nomor HP (satu per baris, atau dipisah koma)");
        in.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        tombol(form, "Cek nomor", () -> {
            isi.removeAllViews();
            Set<String> lihat = new HashSet<>(), valid = new LinkedHashSet<>();
            StringBuilder o = new StringBuilder(), csv = new StringBuilder("input,format_lokal,operator,valid,duplikat,keterangan");
            int n = 0;
            for (String x : in.getText().toString().split("[\\n,;]+")) {
                x = x.trim();
                if (x.isEmpty() || n >= 300) continue;
                n++;
                String d = x.replaceAll("[^0-9+]", ""), lokal = "", op = "", ket;
                boolean plus = d.startsWith("+"), ok = false;
                d = d.replace("+", "");
                if (d.startsWith("00")) d = d.substring(2);
                else if (!plus && d.startsWith("0")) d = "62" + d.substring(1);
                else if (!plus && d.startsWith("8")) d = "62" + d;
                if (!d.startsWith("62")) ket = "Bukan nomor Indonesia";
                else {
                    lokal = "0" + d.substring(2);
                    JSONObject p = operator(lokal);
                    if (lokal.length() < 2 || lokal.charAt(1) != '8') ket = "Bukan nomor seluler";
                    else if (p == null) ket = "Prefix tidak terdaftar";
                    else {
                        op = p.getString("op") + " (" + p.getString("brand") + ")";
                        ok = lokal.length() >= 10 && lokal.length() <= 13;
                        ket = ok ? "Format valid" : "Nomor seluler Indonesia 10–13 digit";
                    }
                }
                boolean dup = !lihat.add(d);
                if (ok) valid.add(lokal);
                o.append("\n\n").append(x).append(ok ? "  ✓ " : "  ✗ ").append(ket).append(dup ? " · duplikat" : "").append('\n').append(op).append(ok ? "\n" + lokal + " · +" + d : "");
                csv.append('\n').append('"').append(x.replace("\"", "\"\"")).append("\",").append(lokal).append(",\"").append(op).append("\",").append(ok ? "ya," : "tidak,").append(dup ? "ya," : "tidak,").append(ket);
            }
            teks(isi, "Diperiksa: " + n + " · valid unik: " + valid.size() + o);
            if (!valid.isEmpty()) tombol(isi, "Salin yang valid", () -> ((android.content.ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("nomor", TextUtils.join("\n", valid))));
            if (n > 0) tombol(isi, "Bagikan CSV", () -> act.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/csv").putExtra(Intent.EXTRA_TEXT, csv.toString()), "CSV")));
        });
        JSONArray u = data.getJSONArray("ussd");
        StringBuilder s = new StringBuilder("Lupa nomor sendiri?");
        for (int i = 0; i < u.length(); i++) {
            JSONArray k = u.getJSONArray(i);
            s.append("\n\n").append(k.getString(0)).append(": ").append(k.getString(1)).append('\n').append(k.getString(2));
        }
        teks(form, s.toString());
    }

    private JSONObject operator(String lokal) throws JSONException {
        if (lokal.length() < 4) return null;
        JSONArray o = data.getJSONArray("ops");
        for (int i = 0; i < o.length(); i++) {
            JSONArray p = o.getJSONObject(i).getJSONArray("p");
            for (int k = 0; k < p.length(); k++) if (lokal.startsWith(p.getString(k))) return o.getJSONObject(i);
        }
        return null;
    }

    private void hamil() {
        EditText hpht = isian("HPHT (yyyy-mm-dd)"), bb = isian("Berat sebelum hamil (kg)"), tb = isian("Tinggi (cm)");
        bb.setText("55"); tb.setText("160");
        tombol(form, "Lihat rekomendasi", () -> {
            isi.removeAllViews();
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            f.setLenient(false);
            Date l = f.parse(hpht.getText().toString().trim());
            long d = Math.round((f.parse(f.format(new Date())).getTime() - l.getTime()) / 86400000.0);
            if (d < 0 || d > 300) { teks(isi, "HPHT tidak masuk akal (harus dalam 40 minggu terakhir)."); return; }
            double bmi = Double.parseDouble(bb.getText().toString()) / Math.pow(Double.parseDouble(tb.getText().toString()) / 100, 2);
            int t = d / 7 < 14 ? 0 : d / 7 < 28 ? 1 : 2;
            String[][] N = {
                {"Trimester 1 (minggu 1–13)", "+180 kkal", "+1 g", "Fokus asam folat (600 mcg) dan cairan. Makan porsi kecil tapi sering untuk mengatasi mual."},
                {"Trimester 2 (minggu 14–27)", "+300 kkal", "+10 g", "Naikkan protein, zat besi, dan kalsium untuk pertumbuhan janin dan darah ibu."},
                {"Trimester 3 (minggu 28–40)", "+300 kkal", "+30 g", "Protein tertinggi. Pilih makanan padat gizi, porsi kecil, hindari terlalu kenyang."}};
            Calendar c = Calendar.getInstance();
            c.setTime(l); c.add(Calendar.DATE, 280);
            teks(isi, "Usia kehamilan: " + d / 7 + " mgg " + d % 7 + " hr\nTrimester: " + (t + 1)
                    + "\nPerkiraan lahir (HPL): " + new SimpleDateFormat("d MMMM yyyy", new Locale("id", "ID")).format(c.getTime())
                    + "\nKenaikan BB total: " + (bmi < 18.5 ? "12.5–18" : bmi < 25 ? "11.5–16" : bmi < 30 ? "7–11.5" : "5–9") + " kg\n\n" + N[t][0]
                    + "\nTambahan energi " + N[t][1] + " per hari · tambahan protein " + N[t][2] + " per hari (mengacu AKG Kemenkes, perkiraan).\n" + N[t][3]
                    + "\n\nDianjurkan\n• Protein: telur matang, ikan (kembung, lele, salmon matang), ayam, tempe, tahu.\n• Zat besi: daging merah matang, bayam, hati ayam (sesekali), kacang-kacangan. Padukan dengan vitamin C (jeruk, jambu).\n• Kalsium: susu atau yogurt, keju pasteurisasi, ikan teri, sayur hijau.\n• Asam folat dan serat: sayur hijau, buah, beras merah, oatmeal.\n• Minum air putih 8–10 gelas per hari."
                    + "\n\nHindari / batasi\n• Daging, ikan, atau telur mentah/setengah matang; susu dan keju tanpa pasteurisasi.\n• Alkohol dan rokok. Kafein maksimal ± 200 mg per hari (sekitar 1–2 cangkir kopi).\n• Ikan tinggi merkuri (hiu, marlin, tuna besar). Jamu atau suplemen tanpa anjuran dokter."
                    + "\n\nSegera ke dokter/IGD bila: perdarahan, nyeri perut hebat, gerakan janin berkurang, sakit kepala berat dengan bengkak mendadak/pandangan kabur, demam tinggi, atau muntah terus-menerus."
                    + "\n\nInformasi umum, bukan pengganti pemeriksaan bidan/dokter. Suplemen (asam folat, zat besi, kalsium) ikuti resep tenaga kesehatan.");
        });
    }

    private void juz() throws Exception {
        android.content.SharedPreferences sp = act.getSharedPreferences("alltools", 0);
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        f.setLenient(false);
        JSONObject s = new JSONObject(sp.getString("alltools-juz", "{\"start\":\"" + f.format(new Date()) + "\",\"done\":[]}"));
        JSONArray awal = data.getJSONArray("juz");
        EditText mulai = isian("Tanggal mulai (yyyy-mm-dd)");
        mulai.setText(s.getString("start"));
        Aksi[] gambar = new Aksi[1];
        gambar[0] = () -> {
            isi.removeAllViews();
            long beda = Math.round((f.parse(f.format(new Date())).getTime() - f.parse(s.getString("start")).getTime()) / 86400000.0);
            int t = (int) Math.min(30, Math.max(1, beda + 1));
            Set<Integer> sudah = new HashSet<>();
            JSONArray l = s.getJSONArray("done");
            for (int i = 0; i < l.length(); i++) sudah.add(l.getInt(i));
            int tertinggal = 0;
            for (int j = 1; j <= t; j++) if (!sudah.contains(j)) tertinggal++;
            teks(isi, "Target hari ini · hari ke-" + t + " dari 30\nJuz " + t + "\nMulai dari " + awal.getString(t - 1) + (t < 30 ? " sampai sebelum " + awal.getString(t) : " sampai akhir (An-Nas)")
                    + "\n" + sudah.size() + " dari 30 juz selesai" + (tertinggal > 0 ? " · " + tertinggal + " juz tertinggal" : sudah.size() == 30 ? " · Alhamdulillah, khatam!" : ""));
            LinearLayout baris = null;
            for (int j = 1; j <= 30; j++) {
                if (j % 5 == 1) isi.addView(baris = new LinearLayout(act));
                final int n = j;
                Button b = new Button(act);
                b.setText(sudah.contains(j) ? "✓ " + j : String.valueOf(j));
                b.setOnClickListener(v -> aman(() -> {
                    if (!sudah.remove(n)) sudah.add(n);
                    s.put("done", new JSONArray(sudah));
                    sp.edit().putString("alltools-juz", s.toString()).apply();
                    gambar[0].run();
                }));
                baris.addView(b, new LinearLayout.LayoutParams(0, -2, 1));
            }
            teks(isi, "Satu juz ± 20 halaman mushaf. Bagi rata: 4 halaman setelah tiap sholat wajib (Subuh, Zuhur, Asar, Magrib, Isya).");
        };
        tombol(form, "Simpan tanggal mulai", () -> {
            f.parse(mulai.getText().toString().trim());
            s.put("start", mulai.getText().toString().trim());
            sp.edit().putString("alltools-juz", s.toString()).apply();
            gambar[0].run();
        });
        gambar[0].run();
    }

    private void aman(Aksi a) { try { a.run(); } catch (Exception e) { Toast.makeText(act, "Isian tidak valid", Toast.LENGTH_SHORT).show(); } }
    private EditText isian(String h) { teks(form, h); EditText e = new EditText(act); e.setTextColor(-1); form.addView(e); return e; }
    private TextView teks(LinearLayout p, String t) { TextView v = new TextView(act); v.setText(t); v.setTextSize(16); v.setTextColor(-1); p.addView(v); return v; }
    private void tombol(LinearLayout p, String t, Aksi a) { Button b = new Button(act); b.setText(t); b.setAllCaps(false); b.setOnClickListener(v -> aman(a)); p.addView(b); }
}
