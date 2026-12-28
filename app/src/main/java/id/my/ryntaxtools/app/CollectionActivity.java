package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.view.View;
import android.widget.*;
import java.io.*;
import java.util.*;
import org.json.*;

/* Collection native (hanya membaca): Tools favorit dan Purchased.
   Music dan Games membuka versi web karena pemutar dan game-nya ada di sana. */
public class CollectionActivity extends Activity {
    private LinearLayout isi;
    private int permintaan;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        int p = Math.round(16 * getResources().getDisplayMetrics().density);
        root.setPadding(p, p, p, p);
        TextView judul = teks(root, "Collection");
        judul.setTextSize(26);
        LinearLayout tab = new LinearLayout(this);
        root.addView(tab);
        for (String s : new String[]{"Purchased", "Music", "Games"}) {
            Button t = tombol(null, s);
            tab.addView(t, new LinearLayout.LayoutParams(0, -2, 1));
            t.setOnClickListener(v -> {
                if (s.equals("Purchased")) muat();
                else web("rx_page", "coll");
            });
        }
        isi = new LinearLayout(this);
        isi.setOrientation(LinearLayout.VERTICAL);
        root.addView(isi);
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(Color.parseColor("#0E0F14"));
        sv.setFitsSystemWindows(true);
        sv.addView(root);
        setContentView(sv);
        muat();
    }

    private TextView teks(LinearLayout ke, String s) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextColor(Color.WHITE);
        t.setPadding(0, 16, 0, 16);
        ke.addView(t);
        return t;
    }

    private Button tombol(LinearLayout ke, String s) {
        Button b = new Button(this);
        b.setText(s);
        b.setAllCaps(false);
        if (ke != null) ke.addView(b);
        return b;
    }

    private void web(String kunci, String nilai) {
        startActivity(MainActivity.intent(this)
                .addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION).putExtra(kunci, nilai));
    }

    private void muat() {
        final int no = ++permintaan;
        final Context c = getApplicationContext();
        final String uid = RxSupabase.idPengguna(c);
        isi.removeAllViews();
        if (uid == null) {
            teks(isi, "Masuk lewat Profil untuk melihat koleksi akun. Koleksi yang tersimpan tanpa akun ada di versi web.");
            tombol(isi, "Buka versi web").setOnClickListener(v -> web("rx_page", "coll"));
            return;
        }
        teks(isi, "Memuat…");
        final Handler utama = new Handler(Looper.getMainLooper());
        new Thread(() -> {
            try {
                List<String[]> baris = barang(c, uid);
                utama.post(() -> { if (no == permintaan && !isDestroyed()) tampil(baris); });
            } catch (Exception e) {
                utama.post(() -> {
                    if (no != permintaan || isDestroyed()) return;
                    isi.removeAllViews();
                    teks(isi, "Gagal memuat: " + e.getMessage());
                    tombol(isi, "Coba lagi").setOnClickListener(v -> muat());
                });
            }
        }).start();
    }

    /* Tiap baris: {id, judul, keterangan} */
    private static List<String[]> barang(Context c, String uid) throws Exception {
        JSONArray milik = RxSupabase.ambil(c, "/rest/v1/user_items?select=item_id,created_at&order=created_at.desc&user_id=eq." + Uri.encode(uid));
        JSONArray toko = RxSupabase.ambil(c, "/rest/v1/shop_items?select=*");
        Map<String, JSONObject> katalog = new HashMap<>();
        for (int i = 0; i < toko.length(); i++) katalog.put(toko.getJSONObject(i).optString("id"), toko.getJSONObject(i));
        List<String[]> out = new ArrayList<>();
        for (int i = 0; i < milik.length(); i++) {
            String id = milik.getJSONObject(i).optString("item_id");
            JSONObject x = katalog.get(id);
            out.add(new String[]{id, x == null ? id : x.optString("name"), x == null || x.isNull("descr") ? "" : x.optString("descr")});
        }
        return out;
    }

    private void tampil(List<String[]> baris) {
        isi.removeAllViews();
        if (baris.isEmpty()) teks(isi, "Belum ada barang yang dibeli.");
        for (String[] x : baris) {
            Button t = tombol(isi, x[1] + (x[2].isEmpty() ? "" : "\n" + x[2]));
            t.setOnClickListener(v -> {
                web("rx_page", "coll");
            });
        }
    }
}
