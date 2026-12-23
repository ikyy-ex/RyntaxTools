package id.my.ryntaxtools.nativeapp;

import android.app.Activity;
import android.content.Intent;
import android.os.*;
import android.view.inputmethod.EditorInfo;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.util.*;
import org.json.*;

public class MusicActivity extends Activity {
    static final String API = "https://www.ryntaxtools.my.id/api/ryntax-music";
    private final List<String[]> tracks = new ArrayList<>();
    private ArrayAdapter<String> adapter;
    private TextView status;
    private int request;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setFitsSystemWindows(true);
        EditText search = new EditText(this);
        search.setHint("Cari lagu atau artis");
        search.setSingleLine();
        search.setImeOptions(EditorInfo.IME_ACTION_SEARCH);
        search.setOnEditorActionListener((v, id, e) -> { load(search.getText().toString().trim()); return true; });
        root.addView(search);
        status = new TextView(this);
        status.setPadding(24, 12, 24, 12);
        root.addView(status);
        ListView list = new ListView(this);
        adapter = new ArrayAdapter<>(this, android.R.layout.simple_list_item_1);
        list.setAdapter(adapter);
        list.setOnItemClickListener((p, v, pos, id) -> {
            PlayerService.queue.clear();
            PlayerService.queue.addAll(tracks);
            PlayerService.index = pos;
            control(null);
        });
        root.addView(list, new LinearLayout.LayoutParams(-1, 0, 1));
        LinearLayout bar = new LinearLayout(this);
        String[][] keys = {{"Sebelumnya", "prev"}, {"Putar / Jeda", "toggle"}, {"Berikutnya", "next"}};
        for (String[] k : keys) {
            Button b = new Button(this);
            b.setText(k[0]);
            b.setOnClickListener(v -> { if (!PlayerService.queue.isEmpty()) control(k[1]); });
            bar.addView(b, new LinearLayout.LayoutParams(0, -2, 1));
        }
        root.addView(bar);
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
        load("");
    }

    private void control(String action) {
        Intent i = new Intent(this, PlayerService.class).setAction(action);
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(i); else startService(i);
    }

    private void load(String q) {
        int mine = ++request;
        status.setText("Memuat...");
        new Thread(() -> {
            List<String[]> found = new ArrayList<>();
            String error = null;
            try {
                String url = q.isEmpty() ? API + "?list=1&limit=100" : API + "?type=all&q=" + URLEncoder.encode(q, "UTF-8");
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(20000);
                StringBuilder body = new StringBuilder();
                try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"))) {
                    String line;
                    while ((line = r.readLine()) != null) body.append(line);
                }
                JSONArray a = new JSONObject(body.toString()).getJSONArray("results");
                for (int n = 0; n < a.length(); n++) {
                    JSONObject t = a.getJSONObject(n);
                    found.add(new String[]{t.getString("id"), t.optString("title"), t.optString("artist"), t.optString("cover")});
                }
            } catch (Exception e) { error = "Gagal memuat. Periksa internet, lalu cari lagi."; }
            String message = error;
            runOnUiThread(() -> {
                if (mine != request) return;
                tracks.clear();
                tracks.addAll(found);
                adapter.clear();
                for (String[] t : found) adapter.add(t[1] + "\n" + t[2]);
                status.setText(message != null ? message : found.size() + " lagu");
            });
        }).start();
    }
}
