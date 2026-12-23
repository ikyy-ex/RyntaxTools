package id.my.ryntaxtools.app;

import android.app.*;
import android.content.*;
import android.text.InputType;
import android.widget.*;
import java.text.*;
import java.util.*;
import org.json.*;

/** Catatan Keuangan, Streak Sekolah, Jadwal Kontrol versi native (kunci data sama dengan web). */
final class NativeHarian {
    static final List<String> IDS = Arrays.asList("catatan-keuangan", "streak-sekolah", "jadwal-kontrol");
    private interface Aksi { void run() throws Exception; }
    private final Activity act;
    private final LinearLayout form, daftar;
    private final SharedPreferences sp;

    private NativeHarian(Activity a, LinearLayout root) {
        act = a;
        sp = a.getSharedPreferences("alltools", 0);
        root.addView(form = new LinearLayout(a));
        root.addView(daftar = new LinearLayout(a));
        form.setOrientation(1);
        daftar.setOrientation(1);
    }

    static void pasang(Activity a, LinearLayout root, String id) {
        NativeHarian n = new NativeHarian(a, root);
        RxGaya.pasang(root);
        n.aman(id.equals("catatan-keuangan") ? n::uang : id.equals("streak-sekolah") ? n::streak : n::kontrol);
    }

    private void uang() throws Exception {
        JSONArray[] l = {new JSONArray(sp.getString("alltools-keuangan", "[]"))};
        Spinner jenis = pilih("Pengeluaran", "Pemasukan");
        Spinner kat = pilih("Makanan", "Transportasi", "Belanja", "Tagihan", "Hiburan", "Kesehatan", "Gaji", "Bonus", "Usaha", "Hadiah", "Lainnya");
        EditText jumlah = isian("Jumlah (Rp)", "");
        jumlah.setInputType(InputType.TYPE_CLASS_NUMBER);
        EditText tgl = isian("Tanggal (yyyy-mm-dd)", hari(0)), ket = isian("Catatan (opsional)", ""), bulan = isian("Lihat bulan (yyyy-mm)", hari(0).substring(0, 7));
        Aksi[] gambar = new Aksi[1];
        gambar[0] = () -> {
            daftar.removeAllViews();
            double masuk = 0, keluar = 0;
            StringBuilder csv = new StringBuilder("Tanggal,Jenis,Kategori,Jumlah,Catatan");
            List<JSONObject> v = new ArrayList<>();
            for (int i = 0; i < l[0].length(); i++) {
                JSONObject x = l[0].getJSONObject(i);
                if (x.getString("d").startsWith(bulan.getText().toString())) v.add(x);
            }
            Collections.sort(v, (p, q) -> q.optString("d").compareTo(p.optString("d")));
            for (JSONObject x : v) {
                boolean in = x.getString("t").equals("in");
                if (in) masuk += x.getDouble("a"); else keluar += x.getDouble("a");
                csv.append('\n').append(x.getString("d")).append(in ? ",Masuk," : ",Keluar,").append(x.getString("c")).append(',').append(x.getString("a")).append(",\"").append(x.optString("n").replace("\"", "\"\"")).append('"');
            }
            teks("Masuk: " + rp(masuk) + "\nKeluar: " + rp(keluar) + "\nSaldo: " + rp(masuk - keluar));
            for (JSONObject x : v) {
                teks("\n" + x.getString("d") + " · " + x.getString("c") + " " + x.optString("n") + "\n" + (x.getString("t").equals("in") ? "+" : "−") + rp(x.getDouble("a")));
                tombol("Hapus", () -> {
                    JSONArray baru = new JSONArray();
                    for (int i = 0; i < l[0].length(); i++) if (l[0].getJSONObject(i).getLong("id") != x.getLong("id")) baru.put(l[0].get(i));
                    l[0] = baru;
                    simpan("alltools-keuangan", baru);
                    gambar[0].run();
                });
            }
            if (!v.isEmpty()) tombol("Ekspor CSV", () -> act.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/csv").putExtra(Intent.EXTRA_TEXT, csv.toString()), "Ekspor CSV")));
        };
        tombolForm("Tambah", () -> {
            double a = jumlah.length() == 0 ? 0 : Double.parseDouble(jumlah.getText().toString());
            if (a <= 0) { pesan("Isi jumlah yang valid"); return; }
            l[0].put(new JSONObject().put("id", System.currentTimeMillis()).put("t", jenis.getSelectedItemPosition() == 0 ? "out" : "in")
                    .put("c", kat.getSelectedItem()).put("a", a).put("d", tgl.getText().toString()).put("n", ket.getText().toString().trim()));
            simpan("alltools-keuangan", l[0]);
            jumlah.setText(""); ket.setText("");
            gambar[0].run();
        });
        tombolForm("Tampilkan bulan", () -> gambar[0].run());
        gambar[0].run();
    }

    private void streak() throws Exception {
        JSONObject s = new JSONObject(sp.getString("alltools-streak-sekolah", "{\"entries\":[]}"));
        EditText mapel = isian("Mata pelajaran / kegiatan", ""), ket = isian("Catatan singkat (opsional)", "");
        Aksi[] gambar = new Aksi[1];
        gambar[0] = () -> {
            daftar.removeAllViews();
            JSONArray l = s.getJSONArray("entries");
            Set<String> ada = new HashSet<>();
            int kini = 0, runtut = 0;
            for (int i = 0; i < l.length(); i++) {
                String d = l.getJSONObject(i).getString("d");
                ada.add(d);
                if (d.equals(hari(0))) kini++;
            }
            for (int m = ada.contains(hari(0)) ? 0 : -1; ada.contains(hari(m)); m--) runtut++;
            StringBuilder titik = new StringBuilder();
            for (int k = -13; k <= 0; k++) titik.append(ada.contains(hari(k)) ? "■ " : "□ ");
            teks("Runtutan hari: " + runtut + "\nTotal sesi: " + l.length() + "\nPelajaran hari ini: " + kini + "\n14 hari terakhir:\n" + titik);
            for (int i = l.length() - 1; i >= Math.max(0, l.length() - 30); i--) {
                final int n = i;
                JSONObject e = l.getJSONObject(i);
                teks("\n" + e.getString("subj") + "\n" + e.getString("d") + " " + e.optString("note"));
                tombol("Hapus", () -> { l.remove(n); simpan("alltools-streak-sekolah", s); gambar[0].run(); });
            }
        };
        tombolForm("✓ Catat belajar hari ini", () -> {
            String m = mapel.getText().toString().trim();
            if (m.isEmpty()) { pesan("Isi mata pelajaran atau kegiatan dulu"); return; }
            s.getJSONArray("entries").put(new JSONObject().put("d", hari(0)).put("subj", m).put("note", ket.getText().toString().trim()));
            simpan("alltools-streak-sekolah", s);
            mapel.setText(""); ket.setText("");
            gambar[0].run();
        });
        tombolForm("Reset streak", () -> { s.put("entries", new JSONArray()); simpan("alltools-streak-sekolah", s); gambar[0].run(); });
        gambar[0].run();
    }

    private void kontrol() throws Exception {
        JSONArray[] l = {new JSONArray(sp.getString("alltools-kontrol", "[]"))};
        Spinner jenis = pilih("Dokter umum", "Dokter gigi", "Dokter mata", "Kehamilan / kandungan", "Cek gula darah", "Cek tekanan darah", "Cek kolesterol", "Lainnya");
        EditText tgl = isian("Tanggal (yyyy-mm-dd)", hari(0)), jam = isian("Jam (HH:mm)", "09:00");
        String[] ulang = {"0", "30", "90", "180", "365"};
        Spinner tiap = pilih("Tidak diulang", "Tiap 1 bulan", "Tiap 3 bulan", "Tiap 6 bulan", "Tiap 1 tahun");
        EditText tempat = isian("Tempat (RS / klinik)", ""), ket = isian("Catatan (opsional)", "");
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US);
        f.setLenient(false);
        Aksi[] gambar = new Aksi[1];
        gambar[0] = () -> {
            daftar.removeAllViews();
            for (int i = 0; i < l[0].length(); i++) {
                final int n = i;
                JSONObject x = l[0].getJSONObject(i);
                int e = Integer.parseInt(x.optString("e", "0"));
                String d = x.getString("d"), tanda = d.equals(hari(0)) ? "Hari ini" : d.compareTo(hari(0)) < 0 ? "Terlewat" : "Akan datang";
                teks("\n" + x.getString("j") + " (" + tanda + ")\n" + d + " · " + x.getString("t") + " " + x.optString("p") + "\n" + x.optString("n"));
                tombol(e > 0 ? "✓ Selesai & jadwalkan ulang" : "✓ Selesai", () -> {
                    if (e == 0) l[0].remove(n);
                    else {
                        Calendar c = Calendar.getInstance();
                        c.setTime(f.parse(d + " 12:00"));
                        do c.add(Calendar.DATE, e); while (f.format(c.getTime()).substring(0, 10).compareTo(hari(0)) < 0);
                        x.put("d", f.format(c.getTime()).substring(0, 10));
                    }
                    simpan("alltools-kontrol", l[0]); gambar[0].run();
                });
                tombol("Tambah ke Kalender", () -> {
                    Intent k = new Intent(Intent.ACTION_INSERT, android.net.Uri.parse("content://com.android.calendar/events"))
                            .putExtra("title", "Kontrol: " + x.getString("j")).putExtra("beginTime", f.parse(d + " " + x.getString("t")).getTime())
                            .putExtra("description", x.optString("p") + " " + x.optString("n"));
                    if (e > 0) k.putExtra("rrule", "FREQ=DAILY;INTERVAL=" + e);
                    act.startActivity(k);
                });
                tombol("Hapus", () -> { l[0].remove(n); simpan("alltools-kontrol", l[0]); gambar[0].run(); });
            }
            if (l[0].length() == 0) teks("Belum ada jadwal kontrol.");
        };
        tombolForm("Tambah jadwal", () -> {
            String d = tgl.getText().toString().trim(), t = jam.getText().toString().trim();
            f.parse(d + " " + t);
            l[0].put(new JSONObject().put("id", System.currentTimeMillis()).put("j", jenis.getSelectedItem()).put("d", d).put("t", t)
                    .put("e", ulang[tiap.getSelectedItemPosition()]).put("p", tempat.getText().toString().trim()).put("n", ket.getText().toString().trim()));
            List<JSONObject> urut = new ArrayList<>();
            for (int i = 0; i < l[0].length(); i++) urut.add(l[0].getJSONObject(i));
            Collections.sort(urut, (p, q) -> (p.optString("d") + p.optString("t")).compareTo(q.optString("d") + q.optString("t")));
            l[0] = new JSONArray(urut);
            simpan("alltools-kontrol", l[0]); gambar[0].run();
        });
        gambar[0].run();
    }

    private void aman(Aksi a) { try { a.run(); } catch (Exception e) { pesan("Isian tidak valid"); } }
    private void pesan(String s) { Toast.makeText(act, s, Toast.LENGTH_SHORT).show(); }
    private void simpan(String k, Object v) { sp.edit().putString(k, v.toString()).apply(); }
    private EditText isian(String h, String awal) { EditText e = new EditText(act); e.setHint(h); e.setText(awal); form.addView(e); return e; }
    private Spinner pilih(String... o) { Spinner s = new Spinner(act); s.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, o)); form.addView(s); return s; }
    private void teks(String t) { TextView v = new TextView(act); v.setText(t); v.setTextSize(16); v.setTextColor(-1); daftar.addView(v); }
    private void buat(LinearLayout p, String t, Aksi a) { Button b = new Button(act); b.setText(t); b.setAllCaps(false); b.setOnClickListener(v -> aman(a)); p.addView(b); }
    private void tombol(String t, Aksi a) { buat(daftar, t, a); }
    private void tombolForm(String t, Aksi a) { buat(form, t, a); }
    private static String hari(int geser) { Calendar c = Calendar.getInstance(); c.add(Calendar.DATE, geser); return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(c.getTime()); }
    private static String rp(double v) { return "Rp " + NumberFormat.getInstance(new Locale("id", "ID")).format(v); }
}
