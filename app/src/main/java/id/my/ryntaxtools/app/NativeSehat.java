package id.my.ryntaxtools.app;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.location.*;
import android.os.*;
import android.text.InputType;
import android.view.View;
import android.widget.*;
import java.text.*;
import java.util.*;
import org.json.*;

/* Versi native: jarak-lari, turun-berat, catat-haid. */
final class NativeSehat {
    static final List<String> IDS = Arrays.asList("jarak-lari", "turun-berat", "catat-haid");
    private interface Kalori { double hitung(double km); }
    private interface Catat { void simpan(double km, double detik); }
    private static final Locale ID = new Locale("id", "ID");
    private final Activity act;
    private final LinearLayout root;
    private final TextView hasil;
    private final SharedPreferences sp;

    private NativeSehat(Activity a, LinearLayout r, TextView h) {
        act = a; root = r; hasil = h;
        sp = a.getSharedPreferences("rx_sehat", Context.MODE_PRIVATE);
    }

    static void pasang(Activity a, LinearLayout r, String id, TextView h) {
        NativeSehat n = new NativeSehat(a, r, h);
        if (id.equals("jarak-lari")) n.lari();
        else if (id.equals("turun-berat")) n.berat();
        else n.haid();
    }

    private TextView label(String s) {
        TextView t = new TextView(act);
        t.setText(s); t.setTextColor(Color.WHITE); t.setPadding(0, 16, 0, 8);
        root.addView(t);
        return t;
    }
    private EditText angka(String nama, String awal) {
        label(nama);
        EditText e = new EditText(act);
        e.setText(awal); e.setTextColor(Color.WHITE);
        e.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        root.addView(e);
        return e;
    }
    private Button tombol(String s, Runnable r) {
        Button b = new Button(act);
        b.setText(s); b.setAllCaps(false);
        if (r != null) b.setOnClickListener(v -> r.run());
        root.addView(b);
        return b;
    }
    private int[] pilihan(String nama, String[] opsi) {
        label(nama);
        int[] i = {0};
        Button b = tombol(opsi[0], null);
        b.setOnClickListener(v -> new AlertDialog.Builder(act).setItems(opsi, (d, x) -> { i[0] = x; b.setText(opsi[x]); }).show());
        return i;
    }
    private LinearLayout kotak() {
        LinearLayout l = new LinearLayout(act);
        l.setOrientation(LinearLayout.VERTICAL);
        root.addView(l);
        return l;
    }
    private void baris(LinearLayout l, String s, Runnable hapus) {
        Button b = new Button(act);
        b.setText(s + "   ✕"); b.setAllCaps(false);
        b.setContentDescription("Hapus " + s);
        b.setOnClickListener(v -> new AlertDialog.Builder(act).setMessage("Hapus catatan ini?")
                .setPositiveButton("Hapus", (d, w) -> hapus.run()).setNegativeButton("Batal", null).show());
        l.addView(b);
    }
    private void toast(String s) { Toast.makeText(act, s, Toast.LENGTH_SHORT).show(); }
    private static double num(EditText e) {
        try { return Double.parseDouble(e.getText().toString().trim().replace(',', '.')); }
        catch (NumberFormatException x) { return Double.NaN; }
    }
    private static String f(double v, int max) {
        NumberFormat n = NumberFormat.getNumberInstance(ID);
        n.setMaximumFractionDigits(max);
        return n.format(v);
    }
    private JSONArray muat(String k) {
        try { return new JSONArray(sp.getString(k, "[]")); } catch (JSONException e) { return new JSONArray(); }
    }
    private void simpan(String k, JSONArray a) { sp.edit().putString(k, a.toString()).apply(); }

    private static SimpleDateFormat iso() {
        SimpleDateFormat s = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        s.setTimeZone(TimeZone.getTimeZone("UTC"));
        return s;
    }
    private static String hariIni() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }
    private static long hari(String d) {
        try { return iso().parse(d).getTime() / 86400000L; } catch (ParseException e) { return 0; }
    }
    private static String dariHari(long h) { return iso().format(new Date(h * 86400000L)); }
    private static String idn(String d) {
        SimpleDateFormat s = new SimpleDateFormat("d MMMM yyyy", ID);
        s.setTimeZone(TimeZone.getTimeZone("UTC"));
        return s.format(new Date(hari(d) * 86400000L));
    }

    private static String waktu(double s) { return String.format(Locale.US, "%02d:%02d", (int) (s / 60), (int) (s % 60)); }
    private static String pace(double km, double s) { return km > 0.05 ? waktu(s / km) + " /km" : "–"; }

    private void lari() {
        EditText kg = angka("Berat badan (kg)", "60");
        TextView layar = label("");
        layar.setTextSize(22);
        TextView status = label("");
        final double[] km = {0}, sec = {0};
        final long[] t0 = {0};
        final boolean[] jalan = {false};
        final Location[] last = {null};
        LocationManager lm = (LocationManager) act.getSystemService(Context.LOCATION_SERVICE);
        Handler h = new Handler(Looper.getMainLooper());
        Kalori kkal = d -> {
            double w = num(kg);
            return Math.round(1.036 * (w > 0 ? w : 60) * d);
        };
        Runnable tampil = () -> layar.setText("Jarak: " + f(km[0], 2) + " km\nWaktu: " + waktu(sec[0])
                + "\nPace: " + pace(km[0], sec[0]) + "\nKalori: " + (long) kkal.hitung(km[0]) + " kkal");
        Runnable tik = new Runnable() {
            public void run() {
                if (!jalan[0]) return;
                sec[0] = (SystemClock.elapsedRealtime() - t0[0]) / 1000.0;
                tampil.run();
                h.postDelayed(this, 1000);
            }
        };
        LocationListener gps = new LocationListener() {
            public void onLocationChanged(Location p) {
                if (p.getAccuracy() > 35) return;
                status.setText("GPS aktif (akurasi ±" + Math.round(p.getAccuracy()) + " m)");
                if (last[0] == null) { last[0] = p; return; }
                double d = last[0].distanceTo(p) / 1000.0;
                if (d > 0.004 && d < 0.1) { km[0] += d; last[0] = p; }
            }
            public void onStatusChanged(String p, int s, Bundle b) {}
            public void onProviderEnabled(String p) {}
            public void onProviderDisabled(String p) { status.setText("GPS tidak tersedia. Aktifkan lokasi."); }
        };
        Button[] go = new Button[1];
        Runnable henti = () -> {
            jalan[0] = false;
            lm.removeUpdates(gps);
            h.removeCallbacks(tik);
            go[0].setText("▶ Mulai GPS");
        };
        go[0] = tombol("▶ Mulai GPS", () -> {
            if (jalan[0]) { henti.run(); status.setText("Dijeda. Tekan Selesai untuk menyimpan."); return; }
            if (act.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                act.requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 7101);
                status.setText("Izinkan lokasi presisi, lalu tekan Mulai lagi.");
                return;
            }
            try { lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0, gps); }
            catch (Exception e) { status.setText("Izin lokasi ditolak atau GPS tidak tersedia."); return; }
            jalan[0] = true;
            last[0] = null;
            t0[0] = SystemClock.elapsedRealtime() - (long) (sec[0] * 1000);
            status.setText("Mencari sinyal GPS... buka di luar ruangan.");
            go[0].setText("❚❚ Jeda");
            h.post(tik);
        });
        LinearLayout daftar = new LinearLayout(act);
        daftar.setOrientation(LinearLayout.VERTICAL);
        Runnable[] riwayat = new Runnable[1];
        riwayat[0] = () -> {
            daftar.removeAllViews();
            JSONArray a = muat("lari");
            double total = 0;
            for (int i = a.length() - 1; i >= 0; i--) {
                JSONObject o = a.optJSONObject(i);
                final int n = i;
                total += o.optDouble("km");
                baris(daftar, f(o.optDouble("km"), 2) + " km · " + waktu(o.optDouble("sec")) + "\n" + idn(o.optString("d"))
                        + " · pace " + pace(o.optDouble("km"), o.optDouble("sec")) + " · " + o.optLong("kc") + " kkal",
                        () -> { JSONArray x = muat("lari"); x.remove(n); simpan("lari", x); riwayat[0].run(); });
            }
            hasil.setText(a.length() > 0 ? "Total " + f(total, 2) + " km" : "Belum ada lari tersimpan.");
        };
        Catat catat = (d, s) -> {
            try {
                simpan("lari", muat("lari").put(new JSONObject().put("d", hariIni()).put("km", d)
                        .put("sec", s).put("kc", (long) kkal.hitung(d))));
                toast("Lari tersimpan");
            } catch (JSONException e) { toast("Gagal menyimpan"); }
            riwayat[0].run();
        };
        tombol("■ Selesai & simpan", () -> {
            henti.run();
            if (km[0] < 0.01) { toast("Belum ada jarak tercatat"); return; }
            catat.simpan(km[0], sec[0]);
            km[0] = 0; sec[0] = 0; status.setText(""); tampil.run();
        });
        label("Hitung manual");
        EditText md = angka("Jarak (km)", ""), mt = angka("Waktu (menit)", "");
        tombol("Hitung & simpan", () -> {
            double d = num(md), m = num(mt);
            if (!(d > 0 && m > 0)) { toast("Isi jarak dan waktu"); return; }
            status.setText("Kecepatan rata-rata " + f(d / (m / 60), 1) + " km/jam");
            catat.simpan(d, m * 60);
        });
        label("Riwayat");
        root.addView(hasil);
        root.addView(daftar);
        root.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
            public void onViewAttachedToWindow(View v) {}
            public void onViewDetachedFromWindow(View v) { henti.run(); }
        });
        tampil.run();
        riwayat[0].run();
    }

    private void berat() {
        int[] g = pilihan("Jenis kelamin", new String[]{"Laki-laki", "Perempuan"});
        EditText a = angka("Usia (tahun)", "25"), h = angka("Tinggi (cm)", "165"),
                w = angka("Berat sekarang (kg)", "75"), t = angka("Berat target (kg)", "68");
        int[] r = pilihan("Laju turun per minggu", new String[]{"0,25 kg (santai)", "0,5 kg (disarankan)", "0,75 kg (agresif)"});
        int[] akt = pilihan("Aktivitas", new String[]{"Jarang olahraga", "Ringan 1–3×/minggu", "Sedang 3–5×/minggu", "Berat 6–7×/minggu"});
        Button go = tombol("Hitung rencana", null);
        root.addView(hasil);
        go.setOnClickListener(v -> {
            double W = num(w), H = num(h), A = num(a), T = num(t), R = new double[]{.25, .5, .75}[r[0]];
            if (!(W > 0 && H > 0 && A > 0 && T > 0)) { hasil.setText("Isi semua data dengan angka yang valid."); return; }
            double tdee = (10 * W + 6.25 * H - 5 * A + (g[0] == 0 ? 5 : -161)) * new double[]{1.2, 1.375, 1.55, 1.725}[akt[0]];
            double target = Math.max(g[0] == 0 ? 1500 : 1200, tdee - R * 1100), bmi = T / Math.pow(H / 100, 2), minggu = (W - T) / R;
            String msg = W <= T ? "⚠ Berat target tidak lebih rendah dari berat sekarang.\n\n"
                    : bmi < 18.5 ? "⚠ Target Anda membuat BMI " + f(bmi, 1) + " (kurus). Pilih target yang lebih tinggi.\n\n" : "";
            hasil.setText(msg + "Kebutuhan harian: " + f(tdee, 0) + "\nTarget kalori/hari: " + f(target, 0)
                    + "\nEstimasi: " + (minggu > 0 ? (long) Math.ceil(minggu) + " minggu" : "–")
                    + "\nProtein/hari: " + f(W * 1.2, 0) + "–" + f(W * 1.6, 0) + " g"
                    + "\n\nCara menurunkan berat badan dengan sehat\n• Defisit kalori moderat dan konsisten. Turun 0,25–0,75 kg per minggu lebih aman dan lebih tahan lama.\n• Isi piring dengan protein (telur, ikan, tempe), sayur, dan karbohidrat kompleks agar kenyang lebih lama.\n• Kurangi minuman manis, gorengan, dan camilan olahan. Minum air putih 8 gelas atau lebih.\n• Olahraga: jalan cepat atau lari 150 menit per minggu, plus latihan beban 2×/minggu untuk menjaga otot.\n• Tidur 7–8 jam. Kurang tidur meningkatkan rasa lapar.\n• Timbang di jam yang sama, lihat tren mingguan, bukan angka harian."
                    + "\n\nPerkiraan memakai rumus Mifflin-St Jeor. Bukan nasihat medis. Konsultasikan ke dokter bila hamil, menyusui, di bawah 18 tahun, atau punya penyakit kronis.");
        });
        label("Catat berat hari ini");
        EditText n = angka("kg", "");
        Button add = tombol("Simpan", null);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStrokeWidth(5); p.setColor(Color.parseColor("#7C9CFF"));
        View grafik = new View(act) {
            protected void onDraw(Canvas c) {
                JSONArray x = muat("bb");
                double lo = 1e9, hi = -1e9;
                for (int i = 0; i < x.length(); i++) {
                    double v = x.optJSONObject(i).optDouble("w");
                    lo = Math.min(lo, v - 1); hi = Math.max(hi, v + 1);
                }
                float px = 0, py = 0;
                for (int i = 0; i < x.length(); i++) {
                    float cx = x.length() < 2 ? getWidth() / 2f : 10 + i * (getWidth() - 20f) / (x.length() - 1);
                    float cy = (float) (getHeight() - 10 - (x.optJSONObject(i).optDouble("w") - lo) / (hi - lo) * (getHeight() - 20));
                    c.drawCircle(cx, cy, 6, p);
                    if (i > 0) c.drawLine(px, py, cx, cy, p);
                    px = cx; py = cy;
                }
            }
        };
        root.addView(grafik, new LinearLayout.LayoutParams(-1, Math.round(120 * act.getResources().getDisplayMetrics().density)));
        TextView info = label("");
        Runnable segar = () -> {
            JSONArray x = muat("bb");
            grafik.invalidate();
            if (x.length() == 0) { info.setText(""); return; }
            JSONObject z = x.optJSONObject(x.length() - 1);
            info.setText("Terakhir: " + z.optDouble("w") + " kg (" + idn(z.optString("d")) + ")"
                    + (x.length() > 1 ? " · perubahan " + f(z.optDouble("w") - x.optJSONObject(0).optDouble("w"), 1) + " kg" : ""));
        };
        add.setOnClickListener(v -> {
            double val = num(n);
            if (!(val > 0)) { toast("Isi berat badan"); return; }
            TreeMap<String, Double> m = new TreeMap<>();
            JSONArray x = muat("bb");
            for (int i = 0; i < x.length(); i++) m.put(x.optJSONObject(i).optString("d"), x.optJSONObject(i).optDouble("w"));
            m.put(hariIni(), val);
            JSONArray y = new JSONArray();
            for (Map.Entry<String, Double> e : m.entrySet()) {
                try { y.put(new JSONObject().put("d", e.getKey()).put("w", (double) e.getValue())); }
                catch (JSONException ignored) {}
            }
            simpan("bb", y);
            n.setText(""); segar.run(); toast("Berat tersimpan");
        });
        tombol("Reset", () -> new AlertDialog.Builder(act).setMessage("Hapus semua catatan berat?")
                .setPositiveButton("Hapus", (d, i) -> { sp.edit().remove("bb").apply(); segar.run(); })
                .setNegativeButton("Batal", null).show());
        segar.run();
    }

    private void haid() {
        label("Hari pertama haid");
        String[] tgl = {hariIni()};
        Button pilih = tombol(idn(tgl[0]), null);
        pilih.setOnClickListener(v -> {
            Calendar c = Calendar.getInstance();
            new DatePickerDialog(act, (d, y, m, h) -> {
                tgl[0] = String.format(Locale.US, "%04d-%02d-%02d", y, m + 1, h);
                pilih.setText(idn(tgl[0]));
            }, c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH)).show();
        });
        Button add = tombol("Catat", null);
        root.addView(hasil);
        LinearLayout daftar = kotak();
        Runnable[] gambar = new Runnable[1];
        gambar[0] = () -> {
            daftar.removeAllViews();
            JSONArray a = muat("haid");
            List<String> l = new ArrayList<>();
            for (int i = 0; i < a.length(); i++) l.add(a.optString(i));
            Collections.sort(l);
            if (l.isEmpty()) { hasil.setText("Catat hari pertama haid terakhir untuk mulai."); return; }
            List<Long> cyc = new ArrayList<>();
            for (int i = 1; i < l.size(); i++) {
                long d = hari(l.get(i)) - hari(l.get(i - 1));
                if (d >= 15 && d <= 60) cyc.add(d);
            }
            if (cyc.size() > 6) cyc = cyc.subList(cyc.size() - 6, cyc.size());
            long sum = 0;
            for (long d : cyc) sum += d;
            long avg = cyc.isEmpty() ? 28 : Math.round((double) sum / cyc.size());
            long next = hari(l.get(l.size() - 1)) + avg, diff = hari(hariIni()) - next;
            String status = diff > 0 ? "⚠ Telat " + diff + " hari dari perkiraan (" + idn(dariHari(next)) + ")." + (diff >= 7
                    ? " Sudah seminggu lebih: pertimbangkan tes kehamilan dan konsultasi ke dokter/bidan."
                    : " Bisa dipicu stres, begadang, atau perubahan berat badan. Pantau beberapa hari lagi.")
                    : (diff == 0 ? "Perkiraan haid hari ini" : "Haid berikutnya " + (-diff) + " hari lagi") + "\nPerkiraan: " + idn(dariHari(next));
            hasil.setText(status + "\n\nSiklus rata-rata: " + avg + " hari\nMasa subur (perkiraan): "
                    + idn(dariHari(next - 18)) + " – " + idn(dariHari(next - 12)) + "\n\nRiwayat");
            for (int i = l.size() - 1; i >= 0; i--) {
                String d = l.get(i);
                baris(daftar, idn(d) + (i > 0 ? "\nsiklus " + (hari(d) - hari(l.get(i - 1))) + " hari" : ""), () -> {
                    List<String> sisa = new ArrayList<>(l);
                    sisa.remove(d);
                    simpan("haid", new JSONArray(sisa));
                    gambar[0].run();
                });
            }
        };
        add.setOnClickListener(v -> {
            JSONArray a = muat("haid");
            boolean ada = false;
            for (int i = 0; i < a.length(); i++) ada |= a.optString(i).equals(tgl[0]);
            if (!ada) simpan("haid", a.put(tgl[0]));
            gambar[0].run();
            toast("Tercatat");
        });
        label("Data tersimpan hanya di perangkat ini. Prediksi bersifat perkiraan dan tidak menggantikan pemeriksaan dokter.");
        gambar[0].run();
    }
}
