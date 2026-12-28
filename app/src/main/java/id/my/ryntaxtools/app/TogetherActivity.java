package id.my.ryntaxtools.app;

import android.app.Activity;
import android.graphics.drawable.GradientDrawable;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.*;
import android.widget.*;
import org.json.*;

/** Versi native inti Together: daftar ruang, gabung, putar sinkron. */
public class TogetherActivity extends Activity {
    private final Handler h = new Handler(Looper.getMainLooper());
    private LinearLayout isi;
    private MediaPlayer mp;
    private JSONObject room;
    private boolean siap;
    private long offset;
    private int tik;
    private ScrollView gulung;
    private LinearLayout obrolan;
    private EditText tulis;
    private JSONArray anggota = new JSONArray();
    private final java.util.Map<String, String> nama = new java.util.HashMap<>();
    private final java.util.Set<String> diblokir = new java.util.HashSet<>();
    private long pesanAkhir;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        ScrollView s = gulung = new ScrollView(this);
        s.setBackgroundColor(0xFF030507);
        s.setFitsSystemWindows(true);
        isi = new LinearLayout(this);
        isi.setOrientation(LinearLayout.VERTICAL);
        int p = (int) RxUi.dp(this, 16);
        isi.setPadding(p, p, p, p);
        s.addView(isi);
        setContentView(s);
        RxSupabase.jalankan(() -> RxSupabase.ambil(this, "/rest/v1/community_blocks?select=blocked_id&blocker_id=eq." + RxSupabase.idPengguna(this)), (a, g) -> {
            for (int i = 0; a != null && i < a.length(); i++) diblokir.add(a.optJSONObject(i).optString("blocked_id"));
        });
        lobi();
        h.post(detak);
    }

    private final Runnable detak = new Runnable() {
        public void run() {
            if (room != null) {
                sinkron();
                if (++tik % 3 == 0) cek();
            }
            h.postDelayed(this, 1000);
        }
    };

    private interface Ok { void pakai(String s); }

    private void panggil(String fn, JSONObject a, Ok ok) {
        RxSupabase.jalankan(() -> RxSupabase.rpc(this, fn, a), (hasil, galat) -> runOnUiThread(() -> {
            if (isDestroyed()) return;
            if (galat != null) Toast.makeText(this, galat, Toast.LENGTH_SHORT).show();
            else ok.pakai(hasil);
        }));
    }

    private static JSONObject arg(String k, String v) {
        try { return new JSONObject().put(k, v); } catch (JSONException e) { return new JSONObject(); }
    }

    private TextView kartu(String teks, Runnable aksi) {
        TextView t = new TextView(this);
        t.setText(teks);
        t.setTextColor(0xFFE8EAED);
        t.setTextSize(15);
        int p = (int) RxUi.dp(this, 14);
        t.setPadding(p, p, p, p);
        GradientDrawable g = new GradientDrawable();
        g.setColor(0xC7161A1D);
        g.setCornerRadius(RxUi.dp(this, 18));
        g.setStroke((int) RxUi.dp(this, 1), 0x29B8BBBF);
        t.setBackground(g);
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, -2);
        l.bottomMargin = (int) RxUi.dp(this, 10);
        isi.addView(t, l);
        if (aksi != null) t.setOnClickListener(v -> aksi.run());
        return t;
    }

    private void lobi() {
        isi.removeAllViews();
        kartu("Together", null);
        EditText kode = new EditText(this);
        kode.setHint("Kode 6 karakter");
        kode.setTextColor(-1);
        kode.setHintTextColor(0xFF767A7F);
        isi.addView(kode);
        kartu("Gabung pakai kode", () -> gabung(arg("p_code", kode.getText().toString().trim().toUpperCase())));
        kartu("Muat ulang", this::lobi);
        EditText judul = new EditText(this);
        judul.setHint("Nama ruang baru");
        judul.setTextColor(-1);
        judul.setHintTextColor(0xFF767A7F);
        isi.addView(judul);
        kartu("Buat ruang publik", () -> buat(judul.getText().toString(), true));
        kartu("Buat ruang privat", () -> buat(judul.getText().toString(), false));
        panggil("together_list", new JSONObject(), s -> {
            if (room != null) return;
            try {
                JSONArray a = new JSONArray(s);
                if (a.length() == 0) kartu("Belum ada ruang publik yang aktif.", null);
                for (int i = 0; i < a.length(); i++) {
                    JSONObject r = a.getJSONObject(i);
                    String id = r.getString("id");
                    kartu(r.optString("name") + "\n" + r.optInt("listeners") + " pendengar", () -> gabung(arg("p_room", id)));
                }
            } catch (JSONException e) { kartu("Data ruang tidak terbaca.", null); }
        });
    }

    private void gabung(JSONObject a) {
        panggil("together_join", a, s -> {
            terapkan(s);
            if (room != null) ruang();
        });
    }

    private void buat(String judul, boolean publik) {
        try {
            panggil("together_create", new JSONObject().put("p_name", SensorKata.bersih(judul.trim())).put("p_public", publik), s -> {
                terapkan(s);
                if (room != null) ruang();
            });
        } catch (JSONException ignored) { }
    }

    private void ruang() {
        String draf = tulis == null ? "" : tulis.getText().toString();
        isi.removeAllViews();
        JSONObject t = room.optJSONObject("track");
        kartu(room.optString("name") + "\nKode: " + room.optString("code"), null);
        kartu(t == null ? "Belum ada lagu" : t.optString("title"), null);
        if (room.optString("host_id").equals(RxSupabase.idPengguna(this))) kartu("Putar / jeda untuk semua", () -> {
            try {
                JSONObject a = new JSONObject().put("p_room", room.getString("id"))
                        .put("p_playing", !room.optBoolean("playing")).put("p_position_ms", harap());
                panggil("together_control", a, x -> { if (room != null) terapkan(x); });
            } catch (JSONException ignored) { }
        });
        kartu("Keluar ruangan", this::keluar);
        StringBuilder d = new StringBuilder("Anggota (" + anggota.length() + ")");
        for (int i = 0; i < anggota.length(); i++) d.append("\n• ").append(anggota.optJSONObject(i).optString("name"));
        kartu(d.toString(), null);
        obrolan = new LinearLayout(this);
        obrolan.setOrientation(LinearLayout.VERTICAL);
        isi.addView(obrolan);
        tulis = new EditText(this);
        tulis.setHint("Tulis pesan");
        tulis.setTextColor(-1);
        tulis.setHintTextColor(0xFF767A7F);
        tulis.setText(draf);
        isi.addView(tulis);
        kartu("Kirim", this::kirim);
        pesanAkhir = -1;
        muatPesan();
    }

    private void terapkan(String s) {
        try {
            JSONObject st = new JSONObject(s);
            JSONObject baru = st.getJSONObject("room");
            if (st.has("server_ms")) offset = st.getLong("server_ms") - System.currentTimeMillis();
            JSONArray m = st.optJSONArray("members");
            if (m == null) m = new JSONArray();
            boolean gambar = room != null && (!lagu(room).equals(lagu(baru)) || !room.optString("host_id").equals(baru.optString("host_id")) || m.length() != anggota.length());
            anggota = m;
            for (int i = 0; i < m.length(); i++) nama.put(m.optJSONObject(i).optString("user_id"), m.optJSONObject(i).optString("name"));
            boolean ganti = room == null || room.optInt("seq") != baru.optInt("seq") || !lagu(room).equals(lagu(baru));
            room = baru;
            if (ganti) muat();
            if (gambar) ruang();
            sinkron();
        } catch (JSONException ignored) { }
    }

    private static String lagu(JSONObject r) {
        JSONObject t = r.optJSONObject("track");
        return t == null ? "" : t.optString("id");
    }

    private long harap() {
        long p = room.optLong("position_ms");
        if (room.optBoolean("playing")) p += System.currentTimeMillis() + offset - room.optLong("anchor_ms");
        return Math.max(0, p);
    }

    private void muat() {
        lepas();
        if (lagu(room).isEmpty()) return;
        mp = new MediaPlayer();
        try {
            mp.setDataSource(BuildConfig.SERVER + "/api/ryntax-music?stream=" + Uri.encode(lagu(room)));
            mp.setOnPreparedListener(m -> { siap = true; m.seekTo((int) harap()); sinkron(); });
            mp.prepareAsync();
        } catch (Exception e) { lepas(); }
    }

    private void sinkron() {
        if (mp == null || !siap) return;
        long mau = harap();
        boolean main = room.optBoolean("playing") && mau < mp.getDuration();
        if (main && !mp.isPlaying()) { mp.seekTo((int) mau); mp.start(); }
        else if (!main && mp.isPlaying()) mp.pause();
        else if (main && Math.abs(mp.getCurrentPosition() - mau) > 1500) mp.seekTo((int) mau);
    }

    private void cek() {
        muatPesan();
        String id = room.optString("id");
        panggil("together_ping", arg("p_room", id), s -> {
            if (room == null) return;
            try {
                JSONObject r = new JSONObject(s);
                if (!r.optBoolean("member")) { kembali(); return; }
                if (r.optLong("rev") != room.optLong("rev")) panggil("together_state", arg("p_room", id), x -> { if (room != null) terapkan(x); });
            } catch (JSONException ignored) { }
        });
    }

    private void kirim() {
        String teks = tulis.getText().toString().trim();
        if (room == null || teks.isEmpty()) return;
        try {
            JSONObject a = new JSONObject().put("p_room", room.getString("id")).put("p_body", SensorKata.bersih(teks)).put("p_reply", JSONObject.NULL);
            panggil("together_send", a, x -> { tulis.setText(""); muatPesan(); });
        } catch (JSONException ignored) { }
    }

    private void muatPesan() {
        if (room == null) return;
        String id = room.optString("id");
        RxSupabase.jalankan(() -> RxSupabase.ambil(this, "/rest/v1/together_messages?select=*&order=id.desc&limit=60&room_id=eq." + Uri.encode(id)), (a, g) -> {
            if (a == null || isDestroyed() || room == null || !id.equals(room.optString("id"))) return;
            long akhir = a.length() == 0 ? 0 : a.optJSONObject(0).optLong("id");
            if (akhir == pesanAkhir) return;
            pesanAkhir = akhir;
            LinearLayout asal = isi;
            isi = obrolan;
            isi.removeAllViews();
            for (int i = a.length() - 1; i >= 0; i--) {
                JSONObject m = a.optJSONObject(i);
                String u = m.optString("user_id");
                if (diblokir.contains(u)) continue;
                String n = nama.containsKey(u) ? nama.get(u) : "Anggota";
                TextView t = kartu(n + "\n" + SensorKata.bersih(m.optString("body")), null);
                if (!u.equals(RxSupabase.idPengguna(this))) t.setOnLongClickListener(v -> { tanyaBlokir(u, n); return true; });
            }
            isi = asal;
            gulung.post(() -> gulung.smoothScrollTo(0, isi.getHeight()));
        });
    }

    private void tanyaBlokir(String u, String n) {
        new android.app.AlertDialog.Builder(this).setMessage("Blokir " + n + "?").setNegativeButton("Batal", null)
                .setPositiveButton("Blokir", (d, w) -> RxSupabase.jalankan(() -> {
                    RxSupabase.tulis(this, "POST", "/rest/v1/community_blocks", new JSONObject().put("blocker_id", RxSupabase.idPengguna(this)).put("blocked_id", u));
                    return true;
                }, (ok, g) -> {
                    if (g != null) { Toast.makeText(this, g, Toast.LENGTH_SHORT).show(); return; }
                    diblokir.add(u);
                    pesanAkhir = -1;
                    muatPesan();
                })).show();
    }

    private void lepas() {
        siap = false;
        if (mp != null) { mp.release(); mp = null; }
    }

    private void kembali() { lepas(); room = null; tulis = null; anggota = new JSONArray(); lobi(); }

    private void keluar() { panggil("together_leave", new JSONObject(), s -> kembali()); }

    @Override public void onBackPressed() {
        if (room != null) keluar(); else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        h.removeCallbacksAndMessages(null);
        lepas();
        super.onDestroy();
    }
}
