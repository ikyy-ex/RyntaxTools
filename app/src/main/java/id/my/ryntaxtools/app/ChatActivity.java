package id.my.ryntaxtools.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.InputFilter;
import android.view.Gravity;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;

/* Global Chat native: baca, kirim, hapus pesan sendiri, lapor, blokir. */
public class ChatActivity extends Activity {
    private final Handler jam = new Handler(Looper.getMainLooper());
    private final Runnable ulang = this::muat;
    private LinearLayout daftar;
    private ScrollView gulir;
    private EditText isian;
    private String uid, terakhir;
    private boolean aktif, memuat;

    @Override
    protected void onCreate(Bundle b) {
        setTheme(R.style.RxNative);
        super.onCreate(b);
        LinearLayout akar = new LinearLayout(this);
        akar.setOrientation(LinearLayout.VERTICAL);
        akar.setBackgroundColor(0xFF101113);
        akar.setFitsSystemWindows(true);
        akar.setPadding(dp(14), dp(10), dp(14), dp(10));
        TextView judul = teks("Global Chat", 24, 0xFFF6F6F7);
        judul.setPadding(0, 0, 0, dp(10));
        akar.addView(judul);
        daftar = new LinearLayout(this);
        daftar.setOrientation(LinearLayout.VERTICAL);
        gulir = new ScrollView(this);
        gulir.addView(daftar);
        akar.addView(gulir, new LinearLayout.LayoutParams(-1, 0, 1));
        LinearLayout bawah = new LinearLayout(this);
        isian = new EditText(this);
        isian.setHint("Tulis pesan");
        isian.setTextColor(0xFFF6F6F7);
        isian.setHintTextColor(0xFF8A8D96);
        isian.setMaxLines(4);
        isian.setFilters(new InputFilter[]{new InputFilter.LengthFilter(500)});
        bawah.addView(isian, new LinearLayout.LayoutParams(0, -2, 1));
        Button kirim = new Button(this);
        kirim.setText("Kirim");
        kirim.setAllCaps(false);
        kirim.setOnClickListener(v -> kirim(kirim));
        bawah.addView(kirim);
        akar.addView(bawah);
        setContentView(akar);
    }

    @Override protected void onStart() {
        super.onStart();
        MusicService.appVisible = true;
        aktif = true;
        uid = RxSupabase.idPengguna(this);
        terakhir = null;
        if (uid == null) {
            daftar.removeAllViews();
            daftar.addView(teks("Masuk lewat Profil untuk memakai Global Chat.", 15, 0xFFC9CCD4));
        } else muat();
    }

    @Override protected void onStop() {
        super.onStop();
        aktif = false;
        jam.removeCallbacks(ulang);
    }

    private void muat() {
        jam.removeCallbacks(ulang);
        if (!aktif || memuat || uid == null) return;
        memuat = true;
        final Context c = getApplicationContext();
        final String saya = uid;
        RxSupabase.jalankan(() -> {
            JSONArray blok = RxSupabase.ambil(c, "/rest/v1/community_blocks?select=blocked_id&blocker_id=eq." + Uri.encode(saya));
            Set<String> diblokir = new HashSet<>();
            for (int i = 0; i < blok.length(); i++) diblokir.add(blok.getJSONObject(i).optString("blocked_id"));
            JSONArray semua = RxSupabase.ambil(c, "/rest/v1/community_messages?select=*,profiles(username,display_name)&order=created_at.desc&limit=60");
            JSONArray tampil = new JSONArray();
            for (int i = semua.length() - 1; i >= 0; i--)
                if (!diblokir.contains(semua.getJSONObject(i).optString("user_id"))) tampil.put(semua.getJSONObject(i));
            return tampil;
        }, (pesan, galat) -> {
            memuat = false;
            if (!aktif) return;
            if (galat != null) {
                if (terakhir == null) { daftar.removeAllViews(); daftar.addView(teks("Gagal memuat: " + galat, 14, 0xFFC9CCD4)); }
            } else if (!pesan.toString().equals(terakhir)) {
                terakhir = pesan.toString();
                gambar(pesan);
            }
            jam.postDelayed(ulang, 4000);
        });
    }

    private void gambar(JSONArray pesan) {
        boolean diBawah = daftar.getHeight() - gulir.getScrollY() - gulir.getHeight() < dp(120);
        daftar.removeAllViews();
        if (pesan.length() == 0) daftar.addView(teks("Belum ada pesan.", 14, 0xFFC9CCD4));
        for (int i = 0; i < pesan.length(); i++) {
            final JSONObject m = pesan.optJSONObject(i);
            final boolean milik = uid.equals(m.optString("user_id"));
            JSONObject p = m.optJSONObject("profiles");
            String nama = isi(p, "display_name");
            if (nama.isEmpty()) nama = isi(p, "username");
            if (nama.isEmpty()) nama = "Pengguna";
            final String media = isi(m, "media_url");
            StringBuilder s = new StringBuilder(milik ? "" : nama + "\n");
            String kutip = isi(m, "reply_body");
            if (!kutip.isEmpty()) s.append("\u21aa ").append(SensorKata.bersih(kutip)).append('\n');
            if (!media.isEmpty()) s.append("video".equals(m.optString("media_type")) ? "[Video, ketuk untuk membuka]" : "[Foto, ketuk untuk membuka]").append('\n');
            s.append(SensorKata.bersih(isi(m, "content").replace("\u200B", "")));
            TextView t = teks(s.toString().trim(), 15, 0xFFF6F6F7);
            t.setPadding(dp(14), dp(10), dp(14), dp(10));
            t.setBackgroundResource(R.drawable.rx_isian);
            t.setMaxWidth(dp(290));
            if (media.startsWith("https://")) t.setOnClickListener(v -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(media))); }
                catch (Exception e) { pesanSingkat("Tidak ada aplikasi untuk membukanya."); }
            });
            t.setOnLongClickListener(v -> { menu(m, milik); return true; });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, -2);
            lp.gravity = milik ? Gravity.END : Gravity.START;
            lp.bottomMargin = dp(8);
            daftar.addView(t, lp);
        }
        if (diBawah) gulir.post(() -> gulir.fullScroll(ScrollView.FOCUS_DOWN));
    }

    private static String isi(JSONObject o, String k) { return o == null || o.isNull(k) ? "" : o.optString(k); }

    private void menu(JSONObject m, boolean milik) {
        final String id = m.optString("id"), lawan = m.optString("user_id"), saya = uid;
        final Context c = getApplicationContext();
        String[] pilihan = milik ? new String[]{"Hapus pesan"} : new String[]{"Laporkan pesan", "Blokir pengguna"};
        new AlertDialog.Builder(this).setItems(pilihan, (d, n) -> jalan(() -> {
            if (milik) RxSupabase.tulis(c, "DELETE", "/rest/v1/community_messages?id=eq." + Uri.encode(id) + "&user_id=eq." + Uri.encode(saya), null);
            else if (n == 0) {
                String kutipan = m.optString("content");
                RxSupabase.tulis(c, "POST", "/rest/v1/community_reports", new JSONObject().put("reporter_id", saya).put("reported_id", lawan)
                        .put("message_id", id).put("content", kutipan.substring(0, Math.min(300, kutipan.length()))).put("reason", "laporan pengguna"));
            } else RxSupabase.tulis(c, "POST", "/rest/v1/community_blocks", new JSONObject().put("blocker_id", saya).put("blocked_id", lawan));
        }, milik ? "Pesan dihapus." : n == 0 ? "Laporan terkirim." : "Pengguna diblokir.")).show();
    }

    private void kirim(Button tombol) {
        final String s = isian.getText().toString().trim();
        if (s.isEmpty() || uid == null) return;
        final String saya = uid;
        final Context c = getApplicationContext();
        tombol.setEnabled(false);
        RxSupabase.jalankan(() -> {
            RxSupabase.tulis(c, "POST", "/rest/v1/community_messages", new JSONObject().put("user_id", saya).put("content", SensorKata.bersih(s)));
            return true;
        }, (ok, galat) -> {
            tombol.setEnabled(true);
            if (galat != null) pesanSingkat(galat);
            else { isian.setText(""); muat(); }
        });
    }

    private interface Aksi { void jalan() throws Exception; }

    private void jalan(Aksi a, String berhasil) {
        RxSupabase.jalankan(() -> { a.jalan(); return true; }, (ok, galat) -> {
            pesanSingkat(galat != null ? galat : berhasil);
            muat();
        });
    }

    private void pesanSingkat(String s) { Toast.makeText(this, s, Toast.LENGTH_SHORT).show(); }

    private TextView teks(String s, int ukuran, int warna) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(ukuran);
        t.setTextColor(warna);
        return t;
    }

    private int dp(int n) { return Math.round(RxUi.dp(this, n)); }
}
