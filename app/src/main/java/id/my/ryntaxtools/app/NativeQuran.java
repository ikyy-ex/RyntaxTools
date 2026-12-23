package id.my.ryntaxtools.app;

import android.app.Activity;
import android.media.MediaPlayer;
import android.net.Uri;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.util.*;
import org.json.*;

/** Al-Qur'an native: surah, juz, cari ayat, audio per ayat / berurutan, pilihan qari. */
final class NativeQuran {
    private interface Hasil { void terima(JSONObject j) throws Exception; }
    private static final class Ayat { String judul, ar, id, latin = ""; JSONObject audio = new JSONObject(); }
    private static final int PER = 20;
    private static final String CDN = "https://cdn.islamic.network/quran/audio/128/ar.alafasy/";
    private final Activity act;
    private final LinearLayout atas, isi;
    private final List<Ayat> semua = new ArrayList<>();
    private Spinner surah, juz, qari, laju;
    private EditText saring;
    private TextView status;
    private MediaPlayer mp;
    private int hal, tiket;

    private NativeQuran(Activity a, LinearLayout root) {
        act = a;
        root.addView(atas = new LinearLayout(a));
        root.addView(isi = new LinearLayout(a));
        atas.setOrientation(1);
        isi.setOrientation(1);
    }

    static void pasang(Activity a, LinearLayout root) {
        RxGaya.pasang(root);
        new NativeQuran(a, root).mulai();
    }

    private void mulai() {
        final EditText cari = isian("Cari ayat di seluruh Al-Qur'an");
        tombol(atas, "Cari", () -> {
            String k = cari.getText().toString().trim();
            if (!k.isEmpty()) ambil("https://api.alquran.cloud/v1/search/" + Uri.encode(k) + "/all/id.indonesian", null, j -> daftarJuz(j.getJSONObject("data").getJSONArray("matches"), null));
        });
        surah = pilih("Memuat daftar surah…");
        tombol(atas, "Buka surah", this::bukaSurah);
        String[] jz = new String[30];
        for (int i = 0; i < 30; i++) jz[i] = "Juz " + (i + 1);
        juz = pilih(jz);
        tombol(atas, "Buka juz (audio Al-Afasy)", () -> {
            int n = juz.getSelectedItemPosition() + 1;
            ambil("https://api.alquran.cloud/v1/juz/" + n + "/quran-uthmani", "juz-ar-" + n, ar ->
                    ambil("https://api.alquran.cloud/v1/juz/" + n + "/id.indonesian", "juz-id-" + n, id ->
                            daftarJuz(ar.getJSONObject("data").getJSONArray("ayahs"), id.getJSONObject("data").getJSONArray("ayahs"))));
        });
        qari = pilih("Misyari Rasyid Al-Afasy", "Abdullah Al-Juhany", "Abdul Muhsin Al-Qasim", "Abdurrahman As-Sudais", "Ibrahim Al-Dossari");
        laju = pilih("1x", "0.75x", "1.25x", "1.5x");
        tombol(atas, "▶ Putar berurutan", () -> putar(hal * PER, true));
        tombol(atas, "❚❚ Jeda / lanjut", () -> { if (mp != null) { if (mp.isPlaying()) mp.pause(); else mp.start(); } });
        tombol(atas, "■ Berhenti", this::henti);
        saring = isian("Saring ayat yang terbuka (nomor atau kata)");
        tombol(atas, "Saring", () -> { hal = 0; gambar(); });
        status = teks(atas, "", 14);
        atas.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
            public void onViewAttachedToWindow(View v) { }
            public void onViewDetachedFromWindow(View v) { tiket++; henti(); }
        });
        ambil("https://equran.id/api/v2/surat", "surah", j -> {
            JSONArray d = j.getJSONArray("data");
            String[] n = new String[d.length()];
            for (int i = 0; i < n.length; i++) {
                JSONObject x = d.getJSONObject(i);
                n[i] = x.getInt("nomor") + ". " + x.getString("namaLatin") + " (" + x.getString("arti") + ")";
            }
            surah.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, n));
        });
    }

    private void bukaSurah() {
        int n = surah.getSelectedItemPosition() + 1;
        ambil("https://equran.id/api/v2/surat/" + n, "surah-" + n, j -> {
            JSONObject d = j.getJSONObject("data");
            JSONArray l = d.getJSONArray("ayat");
            henti(); semua.clear(); hal = 0; saring.setText("");
            for (int i = 0; i < l.length(); i++) {
                JSONObject x = l.getJSONObject(i);
                Ayat a = new Ayat();
                a.judul = d.getString("namaLatin") + " : " + x.getInt("nomorAyat");
                a.ar = x.getString("teksArab");
                a.latin = x.optString("teksLatin");
                a.id = x.getString("teksIndonesia");
                a.audio = x.getJSONObject("audio");
                semua.add(a);
            }
            gambar();
        });
    }

    /* Data alquran.cloud: juz (arab + terjemahan) atau hasil pencarian (terjemahan saja). */
    private void daftarJuz(JSONArray l, JSONArray terjemah) throws Exception {
        henti(); semua.clear(); hal = 0; saring.setText("");
        for (int i = 0; i < l.length(); i++) {
            JSONObject x = l.getJSONObject(i);
            Ayat a = new Ayat();
            a.judul = x.getJSONObject("surah").getString("englishName") + " : " + x.getInt("numberInSurah");
            a.ar = terjemah == null ? "" : x.getString("text");
            a.id = terjemah == null ? x.getString("text") : terjemah.getJSONObject(i).getString("text");
            a.audio.put("01", CDN + x.getInt("number") + ".mp3").put("05", CDN + x.getInt("number") + ".mp3");
            semua.add(a);
        }
        gambar();
    }

    private List<Integer> tersaring() {
        String q = saring.getText().toString().trim().toLowerCase(Locale.ROOT);
        List<Integer> o = new ArrayList<>();
        for (int i = 0; i < semua.size(); i++) {
            Ayat a = semua.get(i);
            if (q.isEmpty() || a.judul.endsWith(": " + q) || a.id.toLowerCase(Locale.ROOT).contains(q)) o.add(i);
        }
        return o;
    }

    private void gambar() {
        isi.removeAllViews();
        List<Integer> l = tersaring();
        teks(isi, l.size() + " ayat" + (l.size() > PER ? " · halaman " + (hal + 1) + "/" + ((l.size() + PER - 1) / PER) : ""), 14);
        for (int i = hal * PER; i < Math.min(l.size(), (hal + 1) * PER); i++) {
            final int n = l.get(i);
            Ayat a = semua.get(n);
            teks(isi, a.judul, 14);
            if (!a.ar.isEmpty()) teks(isi, a.ar, 26).setGravity(Gravity.END);
            teks(isi, (a.latin.isEmpty() ? "" : a.latin + "\n") + a.id, 16).setTextIsSelectable(true);
            tombol(isi, "▶ Putar ayat", () -> putar(n, false));
        }
        if (hal > 0) tombol(isi, "← Sebelumnya", () -> { hal--; gambar(); });
        if ((hal + 1) * PER < l.size()) tombol(isi, "Berikutnya →", () -> { hal++; gambar(); });
    }

    private void putar(int i, boolean lanjut) {
        henti();
        if (i >= semua.size()) return;
        Ayat a = semua.get(i);
        String kode = new String[]{"05", "01", "02", "03", "04"}[qari.getSelectedItemPosition()];
        String url = a.audio.optString(kode, a.audio.optString("05"));
        if (url.isEmpty()) { status.setText("Audio ayat ini tidak tersedia."); return; }
        try {
            mp = new MediaPlayer();
            mp.setDataSource(url);
            mp.setOnPreparedListener(p -> {
                p.setPlaybackParams(p.getPlaybackParams().setSpeed(new float[]{1f, .75f, 1.25f, 1.5f}[laju.getSelectedItemPosition()]));
                p.start();
                status.setText("Memutar " + a.judul);
            });
            mp.setOnCompletionListener(p -> { if (lanjut) putar(i + 1, true); });
            mp.setOnErrorListener((p, x, y) -> { status.setText("Audio gagal dimuat. Periksa internet."); return true; });
            status.setText("Memuat audio…");
            mp.prepareAsync();
        } catch (Exception e) { status.setText("Audio gagal dimuat."); }
    }

    private void henti() {
        if (mp != null) { mp.release(); mp = null; }
    }

    /* Unduh JSON di latar; yang punya nama disimpan agar bisa dibaca offline. */
    private void ambil(String url, String nama, Hasil h) {
        final int t = ++tiket;
        status.setText("Memuat…");
        new Thread(() -> {
            JSONObject j = null;
            try {
                File f = nama == null ? null : new File(act.getFilesDir(), "quran-" + nama + ".json");
                if (f != null && f.exists()) {
                    try (Scanner in = new Scanner(f, "UTF-8")) { j = new JSONObject(in.useDelimiter("\\A").next()); }
                }
                else {
                    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                    c.setConnectTimeout(15000); c.setReadTimeout(30000);
                    String s;
                    try (Scanner in = new Scanner(c.getInputStream(), "UTF-8")) { s = in.useDelimiter("\\A").next(); }
                    j = new JSONObject(s);
                    if (f != null) try (OutputStream o = new FileOutputStream(f)) { o.write(s.getBytes("UTF-8")); }
                }
            } catch (Exception e) { /* ditangani di bawah */ }
            final JSONObject x = j;
            act.runOnUiThread(() -> {
                if (t != tiket) return;
                status.setText("");
                try { h.terima(x); } catch (Exception e) { status.setText("Gagal memuat data. Periksa internet lalu coba lagi."); }
            });
        }).start();
    }

    private EditText isian(String h) { teks(atas, h, 14); EditText e = new EditText(act); atas.addView(e); return e; }
    private Spinner pilih(String... o) { Spinner s = new Spinner(act); s.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, o)); atas.addView(s); return s; }
    private TextView teks(LinearLayout p, String t, int sp) { TextView v = new TextView(act); v.setText(t); v.setTextSize(sp); v.setTextColor(-1); p.addView(v); return v; }
    private void tombol(LinearLayout p, String t, Runnable a) { Button b = new Button(act); b.setText(t); b.setOnClickListener(v -> a.run()); p.addView(b); }
}
