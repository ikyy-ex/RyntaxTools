package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.text.*;
import android.view.View;
import android.widget.*;
import java.io.*;
import java.util.*;
import java.util.regex.Pattern;
import org.json.*;

/* Versi native: penyakit-manusia, makanan-sehat, senam-kebugaran, keamanan-wifi.
   Datanya ada di assets/alat_data.json (disalin dari app.js). */
final class NativeInfo {
    static final List<String> IDS = Arrays.asList("penyakit-manusia", "makanan-sehat", "senam-kebugaran", "keamanan-wifi");
    private static JSONObject data;
    private final Activity act;
    private final LinearLayout root;
    private final TextView hasil;

    private NativeInfo(Activity a, LinearLayout r, TextView h) { act = a; root = r; hasil = h; }

    static void pasang(Activity a, LinearLayout r, String id, TextView h) {
        NativeInfo n = new NativeInfo(a, r, h);
        try {
            if (data == null) data = baca(a);
            switch (id) {
                case "penyakit-manusia": n.penyakit(); break;
                case "makanan-sehat": n.makanan(); break;
                case "senam-kebugaran": n.senam(); break;
                default: n.wifi();
            }
        } catch (IOException | JSONException e) { h.setText("Data tidak dapat dibaca."); }
    }

    private static JSONObject baca(Context c) throws IOException, JSONException {
        try (InputStream in = c.getAssets().open("alat_data.json")) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
            return new JSONObject(o.toString("UTF-8"));
        }
    }

    private TextView teks(LinearLayout ke, String s) {
        TextView t = new TextView(act);
        t.setText(s); t.setTextColor(Color.WHITE); t.setPadding(0, 16, 0, 8);
        ke.addView(t);
        return t;
    }
    private Button tombol(LinearLayout ke, String s) {
        Button b = new Button(act);
        b.setText(s); b.setAllCaps(false);
        ke.addView(b);
        return b;
    }
    private LinearLayout kotak(LinearLayout ke) {
        LinearLayout l = new LinearLayout(act);
        l.setOrientation(LinearLayout.VERTICAL);
        ke.addView(l);
        return l;
    }
    private EditText isian(String hint) {
        EditText e = new EditText(act);
        e.setHint(hint); e.setTextColor(Color.WHITE); e.setHintTextColor(Color.GRAY);
        e.setSingleLine(true);
        root.addView(e);
        return e;
    }
    private static void dengar(EditText e, Runnable r) {
        e.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int a, int b, int c) {}
            public void onTextChanged(CharSequence s, int a, int b, int c) { r.run(); }
            public void afterTextChanged(Editable s) {}
        });
    }

    /* Daftar yang bisa dicari, difilter per kategori, dan dibuka-tutup.
       Tampilan dibuat sekali; saat mencari hanya disembunyikan. */
    private void daftar(String hint, List<String> judul, List<String> kat, List<String> cari, List<CharSequence> isi, String kosong) {
        EditText q = isian(hint);
        Button filter = tombol(root, "Kategori: Semua");
        LinkedHashSet<String> set = new LinkedHashSet<>();
        set.add("Semua");
        set.addAll(kat);
        String[] opsi = set.toArray(new String[0]);
        String[] pilih = {"Semua"};
        List<View> item = new ArrayList<>();
        for (int i = 0; i < judul.size(); i++) {
            LinearLayout k = kotak(root);
            Button b = tombol(k, judul.get(i) + "  ·  " + kat.get(i));
            TextView t = teks(k, "");
            t.setText(isi.get(i));
            t.setVisibility(View.GONE);
            b.setOnClickListener(v -> t.setVisibility(t.getVisibility() == View.GONE ? View.VISIBLE : View.GONE));
            item.add(k);
        }
        TextView nihil = teks(root, kosong);
        Runnable saring = () -> {
            String s = q.getText().toString().trim().toLowerCase();
            int ada = 0;
            for (int i = 0; i < item.size(); i++) {
                boolean cocok = (pilih[0].equals("Semua") || pilih[0].equals(kat.get(i))) && cari.get(i).contains(s);
                item.get(i).setVisibility(cocok ? View.VISIBLE : View.GONE);
                if (cocok) ada++;
            }
            nihil.setVisibility(ada == 0 ? View.VISIBLE : View.GONE);
        };
        filter.setOnClickListener(v -> new android.app.AlertDialog.Builder(act).setItems(opsi, (d, i) -> {
            pilih[0] = opsi[i];
            filter.setText("Kategori: " + opsi[i]);
            saring.run();
        }).show());
        dengar(q, saring);
        saring.run();
        hasil.setVisibility(View.GONE);
    }

    private void penyakit() throws JSONException {
        JSONArray a = data.getJSONArray("sakit");
        List<String> j = new ArrayList<>(), k = new ArrayList<>(), c = new ArrayList<>();
        List<CharSequence> isi = new ArrayList<>();
        for (int i = 0; i < a.length(); i++) {
            JSONArray d = a.getJSONArray(i);
            j.add(d.getString(0));
            k.add(d.getString(1));
            c.add((d.getString(0) + d.getString(2) + d.getString(3) + d.getString(4)).toLowerCase());
            SpannableStringBuilder s = new SpannableStringBuilder("Gejala: " + d.getString(2) + "\n\nPenanganan awal: " + d.getString(3) + "\n\n");
            int mulai = s.length();
            s.append("Segera ke tenaga medis bila: ").append(d.getString(4));
            s.setSpan(new android.text.style.ForegroundColorSpan(Color.parseColor("#FF6B6B")), mulai, s.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            isi.add(s);
        }
        teks(root, "Ringkasan edukasi umum, bukan diagnosis. Pemeriksaan langsung oleh dokter/dokter gigi tetap diperlukan, terutama pada gejala merah yang disebut.");
        daftar("Cari gejala atau penyakit, mis. diare / gatal", j, k, c, isi,
                "Tidak ditemukan. Coba kata kunci lain atau hubungi fasilitas kesehatan terdekat.");
    }

    private void makanan() throws JSONException {
        JSONArray a = data.getJSONArray("makanan");
        List<String> j = new ArrayList<>(), k = new ArrayList<>(), c = new ArrayList<>();
        List<CharSequence> isi = new ArrayList<>();
        for (int i = 0; i < a.length(); i++) {
            JSONArray m = a.getJSONArray(i);
            j.add(m.getString(1) + " " + m.getString(0));
            k.add(m.getString(2));
            c.add((m.getString(0) + " " + m.getString(3) + " " + m.getString(4)).toLowerCase());
            isi.add("Kandungan: " + m.getString(3) + "\n\nManfaat: " + m.getString(4) + "\n\nTips: " + m.getString(5));
        }
        daftar("Cari makanan, mis. tempe", j, k, c, isi, "Makanan tidak ditemukan.");
    }

    private void senam() throws JSONException {
        android.content.SharedPreferences sp = act.getSharedPreferences("rx_senam", Context.MODE_PRIVATE);
        Set<String> selesai = new HashSet<>(sp.getStringSet("done", new HashSet<>()));
        TextView rekap = teks(root, "");
        JSONArray a = data.getJSONArray("senam");
        Map<String, Integer> detik = new HashMap<>();
        Runnable hitung = () -> {
            int s = 0;
            for (String x : selesai) if (detik.containsKey(x)) s += detik.get(x);
            rekap.setText("Gerakan selesai: " + selesai.size() + "\nWaktu tercentang: " + Math.round(s / 60f) + " mnt");
        };
        for (int i = 0; i < a.length(); i++) {
            String nama = a.getJSONArray(i).getString(0);
            JSONArray g = a.getJSONArray(i).getJSONArray(1);
            int total = 0;
            for (int n = 0; n < g.length(); n++) total += g.getJSONArray(n).getInt(1);
            teks(root, nama + " · ±" + Math.round(total / 60f) + " menit").setTextSize(18);
            for (int n = 0; n < g.length(); n++) {
                String gerak = g.getJSONArray(n).getString(0), kunci = nama + "|" + gerak;
                int d = g.getJSONArray(n).getInt(1);
                detik.put(kunci, d);
                CheckBox c = new CheckBox(act);
                c.setText(gerak + "  (" + d + " dtk)");
                c.setTextColor(Color.WHITE);
                c.setChecked(selesai.contains(kunci));
                c.setOnCheckedChangeListener((v, on) -> {
                    if (on) selesai.add(kunci); else selesai.remove(kunci);
                    sp.edit().putStringSet("done", new HashSet<>(selesai)).apply();
                    hitung.run();
                });
                root.addView(c);
            }
        }
        teks(root, "Gerakan ringan ini pengingat kebugaran umum. Berhenti dan konsultasikan ke tenaga medis bila ada nyeri sendi berlebih, sakit jantung, atau belum pernah olahraga sama sekali.");
        hitung.run();
        hasil.setVisibility(View.GONE);
    }

    private static boolean ada(String p, String regex) { return Pattern.compile(regex).matcher(p).find(); }

    private void wifi() throws JSONException {
        teks(root, "Ketik kata sandi WiFi Anda sendiri (hanya diuji di perangkat ini)");
        EditText e = isian("Kata sandi");
        int tersembunyi = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD;
        e.setInputType(tersembunyi);
        Button lihat = tombol(root, "Tampilkan / sembunyikan"), uji = tombol(root, "Uji kekuatan");
        lihat.setOnClickListener(v -> e.setInputType(e.getInputType() == tersembunyi
                ? InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD : tersembunyi));
        root.addView(hasil);
        JSONArray saran = data.getJSONArray("saran");
        uji.setOnClickListener(v -> {
            String p = e.getText().toString();
            if (p.isEmpty()) { Toast.makeText(act, "Ketik kata sandi dulu", Toast.LENGTH_SHORT).show(); return; }
            int n = p.length(), s = n >= 12 ? 30 : n >= 8 ? 18 : 8;
            if (ada(p, "[a-z]") && ada(p, "[A-Z]")) s += 18;
            if (ada(p, "[0-9]")) s += 14;
            if (ada(p, "[^a-zA-Z0-9]")) s += 16;
            if (ada(p, "(?i)(.)\\1{2,}|123456|password|admin|wifi|rumah")) s -= 25;
            s = Math.max(0, Math.min(100, s));
            boolean[] kurang = {n < 12, !ada(p, "[A-Z]"), !ada(p, "[0-9]"), !ada(p, "[^a-zA-Z0-9]"),
                    ada(p, "(?i)(.)\\1{2,}|123456|password|admin")};
            StringBuilder o = new StringBuilder("Kekuatan kata sandi: " + (s < 40 ? "Lemah" : s < 70 ? "Sedang" : "Kuat") + " · " + s + "/100\n");
            boolean adaSaran = false;
            for (int i = 0; i < kurang.length; i++)
                if (kurang[i]) { o.append("\n• ").append(saran.optString(i)); adaSaran = true; }
            if (!adaSaran) o.append("\nKata sandi tergolong kuat. Jangan memakainya ulang di akun lain.");
            hasil.setTextColor(Color.parseColor(s < 40 ? "#FF6B6B" : s < 70 ? "#FFB340" : "#4CD787"));
            hasil.setText(o);
        });
        JSONArray cek = data.getJSONArray("cek");
        for (int i = 0; i < cek.length(); i++) {
            CheckBox c = new CheckBox(act);
            c.setText(cek.getString(i));
            c.setTextColor(Color.WHITE);
            root.addView(c);
        }
    }
}
