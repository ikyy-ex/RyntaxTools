package id.my.ryntaxtools.nativeapp;

import android.app.Activity;
import android.content.Intent;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Bundle;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.util.Iterator;
import org.json.*;

/** Satu layar native untuk tool yang memakai API server Ryntax. */
public class ApiActivity extends Activity {
    // {nama, petunjuk, endpoint, parameter}
    static final String[][] TOOLS = {
        {"Downloader", "Tempel tautan video", "", "url"},
        {"Berita", "Kata kunci (boleh kosong)", "berita", "q"},
        {"Resep Masakan", "Nama masakan", "resep", "q"},
        {"Jadwal Bola", "4328 Inggris, 4335 Spanyol, 4332 Italia", "bola", "league"},
        {"Cari NPSN Sekolah", "Nomor NPSN", "npsn", "npsn"},
        {"Cari Video YouTube", "Kata kunci", "tube", "q"},
        {"Cari Bilibili", "Kata kunci", "bilibili", "q"},
        {"Cari Pinterest", "Kata kunci", "pinterest", "q"},
        {"Cari Manga", "Judul manga", "manga", "q"},
    };
    private LinearLayout out;
    private String[] tool;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        tool = TOOLS[getIntent().getIntExtra("tool", 0)];
        setTitle(tool[0]);
        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(32, 32, 32, 32);
        text(root, tool[0]).setTextSize(22);
        EditText input = new EditText(this);
        input.setHint(tool[1]);
        root.addView(input);
        Button go = new Button(this);
        go.setText("Proses");
        go.setOnClickListener(v -> run(go, input.getText().toString().trim()));
        root.addView(go);
        out = new LinearLayout(this);
        out.setOrientation(LinearLayout.VERTICAL);
        root.addView(out);
        scroll.addView(root);
        setContentView(scroll);
    }

    private TextView text(LinearLayout parent, String s) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextIsSelectable(true);
        parent.addView(t);
        return t;
    }

    private void run(Button go, String value) {
        if (value.isEmpty() && tool[2].equals("bola")) value = "4328";
        if (value.isEmpty() && !tool[2].equals("berita")) {
            Toast.makeText(this, tool[1], Toast.LENGTH_SHORT).show();
            return;
        }
        String v = value;
        go.setEnabled(false);
        out.removeAllViews();
        text(out, "Memuat...");
        new Thread(() -> {
            Object result;
            try { result = fetch(v); }
            catch (Exception e) { result = "Gagal memuat. Periksa input dan internet."; }
            Object done = result;
            runOnUiThread(() -> {
                go.setEnabled(true);
                out.removeAllViews();
                render("", done);
            });
        }).start();
    }

    private Object fetch(String v) throws Exception {
        String base = "https://www.ryntaxtools.my.id/api/";
        boolean post = tool[2].isEmpty();
        String path = post ? platform(v) : tool[2] + "?" + tool[3] + "=" + URLEncoder.encode(v, "UTF-8");
        HttpURLConnection c = (HttpURLConnection) new URL(base + path).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(60000);
        if (post) {
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            try (OutputStream o = c.getOutputStream()) {
                o.write(new JSONObject().put("url", v).toString().getBytes("UTF-8"));
            }
        }
        InputStream in = c.getResponseCode() < 400 ? c.getInputStream() : c.getErrorStream();
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        try (InputStream s = in) {
            for (int n; (n = s.read(buf)) > 0; ) body.write(buf, 0, n);
        }
        return new JSONTokener(body.toString("UTF-8")).nextValue();
    }

    private static String platform(String url) {
        String h = String.valueOf(Uri.parse(url).getHost());
        if (h.contains("tiktok")) return "tiktok";
        if (h.contains("youtu")) return "youtube";
        if (h.contains("instagram")) return "instagram";
        if (h.contains("facebook") || h.contains("fb.watch")) return "facebook";
        if (h.contains("twitter") || h.equals("x.com")) return "twitter";
        return "audio";
    }

    private void render(String key, Object value) {
        if (value instanceof JSONArray) {
            JSONArray a = (JSONArray) value;
            if (a.length() == 0) text(out, "Tidak ada hasil.");
            for (int i = 0; i < Math.min(a.length(), 40); i++) {
                render(key, a.opt(i));
                text(out, " ");
            }
        } else if (value instanceof JSONObject) {
            JSONObject o = (JSONObject) value;
            for (Iterator<String> k = o.keys(); k.hasNext(); ) {
                String name = k.next();
                render(name, o.opt(name));
            }
        } else {
            String s = String.valueOf(value);
            if (s.isEmpty() || s.equals("null")) return;
            if (key.startsWith("thumb")) image(s);
            else if (s.startsWith("https://")) {
                Button b = new Button(this);
                b.setText("Buka " + key);
                b.setOnClickListener(v -> {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(s))); }
                    catch (Exception e) { Toast.makeText(this, "Tidak bisa dibuka", Toast.LENGTH_SHORT).show(); }
                });
                out.addView(b);
            } else text(out, key.isEmpty() ? s : key + ": " + s);
        }
    }

    private void image(String url) {
        ImageView view = new ImageView(this);
        view.setAdjustViewBounds(true);
        out.addView(view, new LinearLayout.LayoutParams(-1, -2));
        new Thread(() -> {
            try (InputStream in = new URL(url).openStream()) {
                BitmapFactory.Options o = new BitmapFactory.Options();
                o.inSampleSize = 2;
                android.graphics.Bitmap bitmap = BitmapFactory.decodeStream(in, null, o);
                runOnUiThread(() -> view.setImageBitmap(bitmap));
            } catch (Exception ignored) {}
        }).start();
    }
}
