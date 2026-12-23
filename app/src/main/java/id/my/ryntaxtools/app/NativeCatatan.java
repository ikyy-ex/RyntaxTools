package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.*;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.*;

/** Catatan Hutang & Piutang dan Target Harian versi native. */
final class NativeCatatan {
    private interface Aksi { void run() throws Exception; }
    private final Activity act;
    private final LinearLayout form, daftar;
    private final SharedPreferences sp;

    private NativeCatatan(Activity a, LinearLayout root) {
        act = a;
        sp = a.getSharedPreferences("alltools", 0);
        form = kolom(root);
        daftar = kolom(root);
    }

    static void pasang(Activity a, LinearLayout root, String id) {
        NativeCatatan n = new NativeCatatan(a, root);
        RxGaya.pasang(root);
        n.aman(id.equals("catatan-hutang") ? n::hutang : n::target);
    }

    private void hutang() throws Exception {
        JSONArray l = new JSONArray(sp.getString("alltools-hutang", "[]"));
        EditText orang = isian("Nama orang");
        Spinner jenis = new Spinner(act);
        jenis.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Saya berutang kepadanya (keluar)", "Dia berutang ke saya (masuk)"}));
        form.addView(jenis);
        EditText jumlah = isian("Jumlah (Rp)");
        jumlah.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
        EditText tgl = isian("Tanggal");
        tgl.setText(hari(0));
        EditText ket = isian("Keterangan");
        tombol(form, "Simpan catatan", () -> {
            String p = orang.getText().toString().trim(), j = jumlah.getText().toString();
            double v = j.isEmpty() ? 0 : Double.parseDouble(j);
            if (p.isEmpty() || v <= 0) { Toast.makeText(act, "Isi nama dan jumlah yang valid", Toast.LENGTH_SHORT).show(); return; }
            String t = tgl.getText().toString().trim();
            l.put(new JSONObject().put("person", p).put("dir", jenis.getSelectedItemPosition() == 0 ? "utang" : "piutang")
                    .put("amt", v).put("date", t.isEmpty() ? hari(0) : t).put("note", ket.getText().toString().trim()).put("done", false));
            orang.setText(""); jumlah.setText(""); ket.setText("");
            gambarHutang(l);
        });
        tombol(form, "Ekspor CSV", () -> {
            StringBuilder c = new StringBuilder("\"nama\",\"jenis\",\"jumlah\",\"tanggal\",\"keterangan\",\"status\"");
            for (int i = 0; i < l.length(); i++) {
                JSONObject e = l.getJSONObject(i);
                String[] k = {e.getString("person"), e.getString("dir"), e.getString("amt"), e.getString("date"), e.getString("note"), e.getBoolean("done") ? "lunas" : "belum"};
                for (int n = 0; n < k.length; n++) c.append(n == 0 ? "\n\"" : ",\"").append(k[n].replace("\"", "\"\"")).append('"');
            }
            act.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/csv").putExtra(Intent.EXTRA_TEXT, c.toString()), "Ekspor CSV"));
        });
        gambarHutang(l);
    }

    private void gambarHutang(JSONArray l) throws Exception {
        sp.edit().putString("alltools-hutang", l.toString()).apply();
        daftar.removeAllViews();
        double keluar = 0, masuk = 0;
        for (int i = 0; i < l.length(); i++) {
            JSONObject e = l.getJSONObject(i);
            if (e.getBoolean("done")) continue;
            if (e.getString("dir").equals("utang")) keluar += e.getDouble("amt"); else masuk += e.getDouble("amt");
        }
        teks("Kita berutang: " + rp(keluar) + "\nPiutang: " + rp(masuk) + "\n"
                + (keluar > masuk ? "Kurang " + rp(keluar - masuk) : masuk > keluar ? "Lebih " + rp(masuk - keluar) + " ditagih" : "Seimbang"));
        for (int i = l.length() - 1; i >= 0; i--) {
            final int n = i;
            JSONObject e = l.getJSONObject(i);
            teks("\n" + e.getString("person") + " · " + e.getString("dir") + " · " + rp(e.getDouble("amt")) + "\n" + e.getString("date") + " " + e.getString("note"));
            tombol(daftar, e.getBoolean("done") ? "Lunas ✓" : "Tandai lunas", () -> { e.put("done", !e.getBoolean("done")); gambarHutang(l); });
            tombol(daftar, "Hapus", () -> { l.remove(n); gambarHutang(l); });
        }
    }

    private void target() throws Exception {
        JSONObject s = new JSONObject(sp.getString("alltools-target", "{\"items\":[],\"days\":{}}"));
        EditText baru = isian("Target baru, mis. Minum 8 gelas air");
        tombol(form, "Tambah", () -> {
            String v = baru.getText().toString().trim();
            if (v.isEmpty()) return;
            s.getJSONArray("items").put(new JSONObject().put("id", System.currentTimeMillis()).put("t", v).put("done", ""));
            baru.setText("");
            gambarTarget(s);
        });
        gambarTarget(s);
    }

    private void gambarTarget(JSONObject s) throws Exception {
        JSONArray l = s.getJSONArray("items");
        JSONObject days = s.getJSONObject("days");
        String kini = hari(0);
        int n = l.length(), d = 0;
        for (int i = 0; i < n; i++) if (l.getJSONObject(i).getString("done").equals(kini)) d++;
        if (n > 0) { if (d == n) days.put(kini, 1); else days.remove(kini); }
        int runtut = 0;
        for (int m = n > 0 && d == n ? 0 : -1; days.has(hari(m)); m--) runtut++;
        sp.edit().putString("alltools-target", s.toString()).apply();
        daftar.removeAllViews();
        teks("Progres hari ini: " + d + " / " + n + "\nRuntutan: " + runtut + " hari");
        for (int i = 0; i < n; i++) {
            final int x = i;
            JSONObject e = l.getJSONObject(i);
            boolean ok = e.getString("done").equals(kini);
            tombol(daftar, (ok ? "✓ " : "○ ") + e.getString("t"), () -> { e.put("done", ok ? "" : kini); gambarTarget(s); });
            tombol(daftar, "Hapus", () -> { l.remove(x); gambarTarget(s); });
        }
    }

    private void aman(Aksi a) {
        try { a.run(); } catch (Exception e) { Toast.makeText(act, "Gagal: " + e.getMessage(), Toast.LENGTH_LONG).show(); }
    }
    private LinearLayout kolom(LinearLayout p) {
        LinearLayout k = new LinearLayout(act);
        k.setOrientation(LinearLayout.VERTICAL);
        p.addView(k);
        return k;
    }
    private EditText isian(String h) { EditText e = new EditText(act); e.setHint(h); form.addView(e); return e; }
    private void teks(String t) { TextView v = new TextView(act); v.setText(t); v.setTextSize(16); daftar.addView(v); }
    private void tombol(LinearLayout p, String t, Aksi a) {
        Button b = new Button(act); b.setText(t); b.setAllCaps(false);
        b.setOnClickListener(v -> aman(a));
        p.addView(b);
    }
    private static String hari(int geser) {
        Calendar c = Calendar.getInstance();
        c.add(Calendar.DATE, geser);
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(c.getTime());
    }
    private static String rp(double v) { return "Rp " + NumberFormat.getInstance(new Locale("id", "ID")).format(v); }
}
