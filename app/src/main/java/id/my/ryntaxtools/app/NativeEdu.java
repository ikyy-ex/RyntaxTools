package id.my.ryntaxtools.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.TextWatcher;
import android.util.LruCache;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.net.URLConnection;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Random;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/* Versi native: belajar-jepang, unsur-kimia, bendera-negara. Data: assets/edukasi_data.json. */
final class NativeEdu {
    static final List<String> IDS = Arrays.asList("belajar-jepang", "unsur-kimia", "bendera-negara");
    private static final ExecutorService UNDUH = Executors.newFixedThreadPool(3);
    private static final LruCache<String, Bitmap> CACHE = new LruCache<>(120);
    private static final Handler UTAMA = new Handler(Looper.getMainLooper());
    private static JSONObject data;
    private final Activity act;
    private final LinearLayout root;
    private final TextView hasil;

    private NativeEdu(Activity a, LinearLayout r, TextView h) { act = a; root = r; hasil = h; }

    static void pasang(Activity a, LinearLayout r, String id, TextView h) {
        NativeEdu n = new NativeEdu(a, r, h);
        try {
            if (data == null) {
                try (InputStream in = a.getAssets().open("edukasi_data.json")) {
                    data = new JSONObject(new String(baca(in), "UTF-8"));
                }
            }
            if (id.equals("belajar-jepang")) n.jepang();
            else if (id.equals("unsur-kimia")) n.unsur();
            else n.bendera();
        } catch (Exception e) { h.setText("Data tidak dapat dibaca."); }
    }

    private static byte[] baca(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[8192];
        for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
        return o.toByteArray();
    }

    private TextView teks(LinearLayout ke, String s, int sp) {
        TextView t = new TextView(act);
        t.setText(s); t.setTextSize(sp); t.setTextColor(Color.WHITE);
        t.setGravity(Gravity.CENTER_HORIZONTAL);
        t.setPadding(0, 12, 0, 12);
        ke.addView(t);
        return t;
    }
    private Button tombol(String s) {
        Button b = new Button(act);
        b.setText(s); b.setAllCaps(false);
        b.setMinWidth(0); b.setMinimumWidth(0);
        b.setPadding(4, 12, 4, 12);
        return b;
    }
    private LinearLayout kotak(int arah) {
        LinearLayout l = new LinearLayout(act);
        l.setOrientation(arah);
        return l;
    }
    private void kisi(LinearLayout ke, List<View> isi, int kolom) {
        ke.removeAllViews();
        LinearLayout baris = null;
        for (int i = 0; i < isi.size(); i++) {
            if (i % kolom == 0) { baris = kotak(LinearLayout.HORIZONTAL); ke.addView(baris); }
            baris.addView(isi.get(i), new LinearLayout.LayoutParams(0, -2, 1));
        }
        for (int i = isi.size(); i % kolom != 0; i++) baris.addView(new View(act), new LinearLayout.LayoutParams(0, 1, 1));
    }

    private void jepang() throws Exception {
        LinearLayout tab = kotak(LinearLayout.HORIZONTAL), isi = kotak(LinearLayout.VERTICAL);
        root.addView(tab);
        root.addView(isi);
        JSONArray hira = data.getJSONArray("hira"), kata = data.getJSONArray("kata");
        String[] nama = {"Hiragana", "Katakana", "Kuis"};
        for (int i = 0; i < 3; i++) {
            final int n = i;
            Button b = tombol(nama[i]);
            tab.addView(b, new LinearLayout.LayoutParams(0, -2, 1));
            b.setOnClickListener(v -> {
                if (n == 2) soal(isi, hira, 0, 0);
                else tabel(isi, n == 0 ? hira : kata);
            });
        }
        tabel(isi, hira);
        hasil.setVisibility(View.GONE);
    }

    private void tabel(LinearLayout isi, JSONArray a) {
        List<View> sel = new ArrayList<>();
        for (int i = 0; i < a.length(); i++) {
            String huruf = a.optJSONArray(i).optString(0), baca = a.optJSONArray(i).optString(1);
            Button b = tombol(huruf + "\n ");
            b.setTextSize(18);
            b.setOnClickListener(v -> b.setText(huruf + "\n" + baca));
            sel.add(b);
        }
        LinearLayout grid = kotak(LinearLayout.VERTICAL);
        kisi(grid, sel, 5);
        isi.removeAllViews();
        teks(isi, "Klik aksara untuk melihat romajinya. Hafalkan 5–10 aksara per sesi.", 14);
        isi.addView(grid);
    }

    private void soal(LinearLayout isi, JSONArray pool, int skor, int dijawab) {
        Random r = new Random();
        JSONArray q = pool.optJSONArray(r.nextInt(pool.length()));
        String benar = q.optString(1);
        LinkedHashSet<String> set = new LinkedHashSet<>();
        set.add(benar);
        while (set.size() < 4) set.add(pool.optJSONArray(r.nextInt(pool.length())).optString(1));
        List<String> opsi = new ArrayList<>(set);
        Collections.shuffle(opsi);
        isi.removeAllViews();
        teks(isi, "Skor " + skor + " / " + dijawab, 14);
        teks(isi, q.optString(0), 56);
        teks(isi, "Cara bacanya adalah…", 14);
        List<View> sel = new ArrayList<>();
        for (String o : opsi) {
            Button b = tombol(o);
            b.setOnClickListener(v -> {
                boolean tepat = o.equals(benar);
                Toast.makeText(act, tepat ? "Benar!" : "Kurang tepat, coba lagi", Toast.LENGTH_SHORT).show();
                soal(isi, pool, skor + (tepat ? 1 : 0), dijawab + 1);
            });
            sel.add(b);
        }
        LinearLayout grid = kotak(LinearLayout.VERTICAL);
        kisi(grid, sel, 2);
        isi.addView(grid);
    }

    private void unsur() throws Exception {
        JSONArray el = data.getJSONArray("unsur");
        JSONObject fakta = data.getJSONObject("fakta");
        LinkedHashSet<String> set = new LinkedHashSet<>();
        set.add("Semua");
        for (int i = 0; i < el.length(); i++) set.add(el.getJSONArray(i).getString(3));
        String[] kat = set.toArray(new String[0]);
        Button filter = tombol("Golongan: Semua");
        root.addView(filter);
        LinearLayout grid = kotak(LinearLayout.VERTICAL);
        root.addView(grid);
        List<View> semua = new ArrayList<>();
        List<String> golongan = new ArrayList<>();
        for (int i = 0; i < el.length(); i++) {
            JSONArray e = el.getJSONArray(i);
            String z = e.getString(0), simbol = e.getString(1), nama = e.getString(2), g = e.getString(3);
            Button b = tombol(z + "\n" + simbol + "\n" + nama);
            b.setTextSize(12);
            b.setOnClickListener(v -> new AlertDialog.Builder(act)
                    .setTitle(simbol + " · " + nama)
                    .setMessage("Nomor atom " + z + " · Golongan sifat: " + g + "\n\n"
                            + fakta.optString(simbol, "Simbol " + simbol + " adalah nama pendek unsur " + nama + ". Nomor atom " + z + " berarti jumlah proton pada inti atomnya.")
                            + "\n\nMassa atom (perkiraan) dihitung dari isotop paling stabil; untuk tabel lengkap gunakan buku kimia atau tabel periodik resmi.")
                    .setPositiveButton("Tutup", null).show());
            semua.add(b);
            golongan.add(g);
        }
        kisi(grid, semua, 4);
        filter.setOnClickListener(v -> new AlertDialog.Builder(act).setItems(kat, (d, x) -> {
            filter.setText("Golongan: " + kat[x]);
            for (View s : semua) if (s.getParent() != null) ((LinearLayout) s.getParent()).removeView(s);
            List<View> l = new ArrayList<>();
            for (int i = 0; i < semua.size(); i++)
                if (x == 0 || golongan.get(i).equals(kat[x])) l.add(semua.get(i));
            kisi(grid, l, 4);
        }).show());
        hasil.setVisibility(View.GONE);
    }

    private void gambarBendera(ImageView v, String url) {
        v.setTag(url);
        Bitmap ada = CACHE.get(url);
        v.setImageBitmap(ada);
        if (ada != null) return;
        UNDUH.execute(() -> {
            try {
                URLConnection c = new URL(url).openConnection();
                c.setConnectTimeout(10000);
                c.setReadTimeout(10000);
                try (InputStream in = c.getInputStream()) {
                    byte[] b = baca(in);
                    Bitmap bm = BitmapFactory.decodeByteArray(b, 0, b.length);
                    if (bm == null) return;
                    CACHE.put(url, bm);
                    UTAMA.post(() -> { if (url.equals(v.getTag())) v.setImageBitmap(bm); });
                }
            } catch (java.io.IOException ignored) {
                /* offline: nama negara tetap tampil */
            }
        });
    }

    private void bendera() throws Exception {
        JSONArray c = data.getJSONArray("negara");
        EditText q = new EditText(act);
        q.setHint("Cari negara atau ibu kota, mis. Jepang");
        q.setSingleLine(true);
        q.setTextColor(Color.WHITE);
        q.setHintTextColor(Color.GRAY);
        root.addView(q);
        LinkedHashSet<String> set = new LinkedHashSet<>();
        set.add("Semua");
        List<View> semua = new ArrayList<>();
        List<String> benua = new ArrayList<>(), cari = new ArrayList<>();
        float dp = act.getResources().getDisplayMetrics().density;
        for (int i = 0; i < c.length(); i++) {
            JSONArray x = c.getJSONArray(i);
            String kode = x.getString(0), nama = x.getString(1), ibu = x.getString(2), wil = x.getString(3);
            set.add(wil);
            LinearLayout k = kotak(LinearLayout.VERTICAL);
            k.setPadding(8, 16, 8, 16);
            ImageView img = new ImageView(act);
            img.setContentDescription("Bendera " + nama);
            k.addView(img, new LinearLayout.LayoutParams(-1, Math.round(40 * dp)));
            gambarBendera(img, "https://flagcdn.com/w80/" + kode + ".png");
            teks(k, nama, 13);
            k.setOnClickListener(v -> {
                ImageView besar = new ImageView(act);
                besar.setAdjustViewBounds(true);
                besar.setMinimumHeight(Math.round(120 * dp));
                gambarBendera(besar, "https://flagcdn.com/w320/" + kode + ".png");
                new AlertDialog.Builder(act).setTitle(nama).setView(besar)
                        .setMessage("Ibu kota: " + ibu + "\nBenua/wilayah: " + wil + "\nKode ISO: " + kode.toUpperCase())
                        .setPositiveButton("Tutup", null).show();
            });
            semua.add(k);
            benua.add(wil);
            cari.add((nama + ibu + kode).toLowerCase());
        }
        String[] kat = set.toArray(new String[0]);
        String[] pilih = {"Semua"};
        Button filter = tombol("Benua: Semua");
        root.addView(filter);
        LinearLayout grid = kotak(LinearLayout.VERTICAL);
        root.addView(grid);
        Runnable saring = () -> {
            String s = q.getText().toString().trim().toLowerCase();
            for (View v : semua) if (v.getParent() != null) ((LinearLayout) v.getParent()).removeView(v);
            List<View> l = new ArrayList<>();
            for (int i = 0; i < semua.size(); i++)
                if ((pilih[0].equals("Semua") || pilih[0].equals(benua.get(i))) && cari.get(i).contains(s)) l.add(semua.get(i));
            kisi(grid, l, 3);
        };
        filter.setOnClickListener(v -> new AlertDialog.Builder(act).setItems(kat, (d, x) -> {
            pilih[0] = kat[x];
            filter.setText("Benua: " + kat[x]);
            saring.run();
        }).show());
        q.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int a, int b, int n) {}
            public void onTextChanged(CharSequence s, int a, int b, int n) { saring.run(); }
            public void afterTextChanged(Editable s) {}
        });
        saring.run();
        hasil.setVisibility(View.GONE);
    }
}
