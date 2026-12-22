package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.text.*;
import android.view.*;
import android.widget.*;

import org.json.*;

import java.util.*;

/* Beranda native: tampil tanpa WebView dan bisa dipakai offline. */
public class HomeActivity extends Activity {
    public static boolean visible;
    private final List<JSONObject> semua = new ArrayList<>(), tampil = new ArrayList<>();
    private String kategori = "Semua", cari = "";
    private BaseAdapter adapter;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Set<String> kat = new LinkedHashSet<>(Collections.singleton("Semua"));
        try (Scanner s = new Scanner(getAssets().open("tools.json"), "UTF-8")) {
            JSONArray a = new JSONArray(s.useDelimiter("\\A").next());
            for (int i = 0; i < a.length(); i++) {
                semua.add(a.getJSONObject(i));
                kat.add(a.getJSONObject(i).optString("category"));
            }
        } catch (Exception e) { /* daftar kosong: tombol versi web tetap ada */ }

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#181C1F"));
        root.setPadding(dp(16), dp(16), dp(16), 0);
        root.setFitsSystemWindows(true);
        root.addView(teks("RyntaxTools", 26, Color.WHITE));

        EditText input = new EditText(this);
        input.setHint("Cari tool…");
        input.setSingleLine();
        input.setTextColor(Color.WHITE);
        input.setHintTextColor(Color.GRAY);
        input.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence c, int x, int y, int z) { }
            public void afterTextChanged(Editable e) { }
            public void onTextChanged(CharSequence c, int x, int y, int z) { cari = c.toString().toLowerCase(); saring(); }
        });
        root.addView(input);

        LinearLayout chips = new LinearLayout(this);
        for (final String k : kat) {
            if (k.isEmpty()) continue;
            Button t = new Button(this);
            t.setText(k);
            t.setOnClickListener(v -> { kategori = k; saring(); });
            chips.addView(t);
        }
        HorizontalScrollView geser = new HorizontalScrollView(this);
        geser.addView(chips);
        root.addView(geser);

        Button web = new Button(this);
        web.setText("Musik, chat, akun & semua fitur");
        web.setOnClickListener(v -> buka(null));
        root.addView(web);

        adapter = new BaseAdapter() {
            public int getCount() { return tampil.size(); }
            public Object getItem(int i) { return tampil.get(i); }
            public long getItemId(int i) { return i; }
            public View getView(int i, View lama, ViewGroup p) {
                LinearLayout baris = new LinearLayout(HomeActivity.this);
                baris.setOrientation(LinearLayout.VERTICAL);
                baris.setPadding(dp(4), dp(12), dp(4), dp(12));
                baris.addView(teks(tampil.get(i).optString("name"), 17, Color.WHITE));
                baris.addView(teks(tampil.get(i).optString("description"), 13, Color.LTGRAY));
                return baris;
            }
        };
        ListView list = new ListView(this);
        list.setAdapter(adapter);
        list.setOnItemClickListener((p, v, i, id) -> buka(tampil.get(i).optString("id")));
        root.addView(list, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(root);
        saring();
    }

    private void saring() {
        tampil.clear();
        for (JSONObject o : semua)
            if ((kategori.equals("Semua") || kategori.equals(o.optString("category")))
                    && (o.optString("name") + " " + o.optString("description")).toLowerCase().contains(cari)) tampil.add(o);
        adapter.notifyDataSetChanged();
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        NativeTool.terima(req, res, data);
    }

    private void buka(String id) {
        if (id != null && NativeTool.punya(id)) {
            for (JSONObject o : semua)
                if (id.equals(o.optString("id"))) NativeTool.buka(this, id, o.optString("name"));
            return;
        }
        Intent i = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION);
        if (id != null) i.putExtra("rx_tool", id);
        startActivity(i);
    }

    private TextView teks(String s, int sp, int warna) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(warna);
        return t;
    }

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }

    @Override protected void onStart() { super.onStart(); visible = true; IslandOverlay.get(this).hide(); }
    @Override protected void onStop() { super.onStop(); visible = false; }

    @Override
    protected void onUserLeaveHint() { /* keluar aplikasi saat ada lagu: Dynamic Island muncul */
        MusicService.appVisible = false;
        if (MusicService.active || MusicService.hasTrack) IslandOverlay.get(this).show(false);
    }

    @Override public void onBackPressed() { moveTaskToBack(true); }
}
