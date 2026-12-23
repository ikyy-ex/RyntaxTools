package id.my.ryntaxtools.app;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.*;
import android.text.style.*;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.util.regex.*;
import org.json.*;

/* Ryntax AI native: chat dan kode, memakai /api/snifox yang sama dengan web. */
public class AiActivity extends Activity {
    private static final String URL_AI = "https://www.ryntaxtools.my.id/api/snifox";
    private static boolean menunggu;
    private static AiActivity aktif;
    private SharedPreferences sp;
    private LinearLayout daftar;
    private ScrollView gulir;
    private EditText input;
    private Button kirim, mode;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        sp = getSharedPreferences("rx_ai", MODE_PRIVATE);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#0E0F14"));
        root.setFitsSystemWindows(true);

        LinearLayout atas = new LinearLayout(this);
        mode = tombol("");
        mode.setOnClickListener(v -> {
            sp.edit().putString("mode", sp.getString("mode", "chat").equals("chat") ? "code" : "chat").apply();
            labelMode();
        });
        Button baru = tombol("Chat baru"), web = tombol("Versi web");
        baru.setOnClickListener(v -> new AlertDialog.Builder(this).setMessage("Hapus percakapan ini dan mulai baru?")
                .setPositiveButton("Mulai baru", (d, i) -> {
                    sp.edit().remove("chat").putInt("sesi", sp.getInt("sesi", 0) + 1).apply();
                    gambar();
                }).setNegativeButton("Batal", null).show());
        web.setOnClickListener(v -> startActivity(new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION).putExtra("rx_page", "ai")));
        for (Button t : new Button[]{mode, baru, web}) atas.addView(t, new LinearLayout.LayoutParams(0, -2, 1));
        root.addView(atas);

        gulir = new ScrollView(this);
        daftar = new LinearLayout(this);
        daftar.setOrientation(LinearLayout.VERTICAL);
        daftar.setPadding(dp(12), dp(8), dp(12), dp(8));
        gulir.addView(daftar);
        root.addView(gulir, new LinearLayout.LayoutParams(-1, 0, 1));

        LinearLayout bawah = new LinearLayout(this);
        input = new EditText(this);
        input.setHint("Ketik pesan di sini…");
        input.setTextColor(Color.WHITE);
        input.setHintTextColor(Color.GRAY);
        input.setMaxLines(5);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        bawah.addView(input, new LinearLayout.LayoutParams(0, -2, 1));
        kirim = tombol("Kirim");
        kirim.setOnClickListener(v -> kirimPesan());
        bawah.addView(kirim);
        root.addView(bawah);
        setContentView(root);

        aktif = this;
        labelMode();
        gambar();
    }

    @Override protected void onResume() { super.onResume(); aktif = this; gambar(); }

    @Override protected void onDestroy() {
        if (aktif == this) aktif = null;
        super.onDestroy();
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private Button tombol(String s) {
        Button b = new Button(this);
        b.setText(s);
        b.setAllCaps(false);
        return b;
    }
    private void labelMode() { mode.setText(sp.getString("mode", "chat").equals("code") ? "Mode: Kode" : "Mode: Chat"); }

    private static JSONArray riwayat(SharedPreferences p) {
        try { return new JSONArray(p.getString("chat", "[]")); } catch (JSONException e) { return new JSONArray(); }
    }

    private static void tambah(SharedPreferences p, String peran, String isi) {
        JSONArray a = riwayat(p);
        try { a.put(new JSONObject().put("role", peran).put("content", isi)); } catch (JSONException ignored) {}
        while (a.length() > 100) a.remove(0);
        p.edit().putString("chat", a.toString()).apply();
    }

    private void gambar() {
        daftar.removeAllViews();
        JSONArray a = riwayat(sp);
        if (a.length() == 0) gelembung("Tanya apa saja, dari ide konten sampai penjelasan yang rumit.", false);
        for (int i = 0; i < a.length(); i++) {
            JSONObject m = a.optJSONObject(i);
            gelembung(m.optString("content"), m.optString("role").equals("user"));
        }
        if (menunggu) gelembung("Sedang menulis…", false);
        kirim.setEnabled(!menunggu);
        gulir.post(() -> gulir.fullScroll(View.FOCUS_DOWN));
    }

    private void gelembung(String isi, boolean saya) {
        TextView t = new TextView(this);
        t.setText(saya ? isi : format(isi));
        t.setTextColor(Color.WHITE);
        t.setTextSize(15);
        t.setTextIsSelectable(true);
        t.setPadding(dp(14), dp(10), dp(14), dp(10));
        GradientDrawable g = new GradientDrawable();
        g.setCornerRadius(dp(16));
        g.setColor(Color.parseColor(saya ? "#3346A8" : "#1B1D26"));
        t.setBackground(g);
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-2, -2);
        l.gravity = saya ? Gravity.END : Gravity.START;
        l.setMargins(saya ? dp(40) : 0, dp(5), saya ? 0 : dp(16), dp(5));
        daftar.addView(t, l);
        if (!saya && isi.contains("```")) {
            Matcher m = Pattern.compile("```[\\w+#.-]*\\n?([\\s\\S]*?)(```|$)").matcher(isi);
            while (m.find()) {
                final String kode = m.group(1);
                Button s = tombol("Salin kode");
                s.setOnClickListener(v -> {
                    ((android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("kode", kode));
                    Toast.makeText(this, "Disalin", Toast.LENGTH_SHORT).show();
                });
                daftar.addView(s, new LinearLayout.LayoutParams(-2, -2));
            }
        }
    }

    /* Markdown ringan: blok kode, kode inline, dan tebal. */
    private static CharSequence format(String s) {
        SpannableStringBuilder o = new SpannableStringBuilder();
        Matcher m = Pattern.compile("```[\\w+#.-]*\\n?([\\s\\S]*?)(?:```|$)|`([^`\\n]+)`|\\*\\*([^*\\n]+)\\*\\*").matcher(s);
        int akhir = 0;
        while (m.find()) {
            o.append(s, akhir, m.start());
            int mulai = o.length();
            boolean tebal = m.group(3) != null;
            o.append(tebal ? m.group(3) : m.group(1) != null ? m.group(1) : m.group(2));
            o.setSpan(tebal ? new StyleSpan(Typeface.BOLD) : new TypefaceSpan("monospace"), mulai, o.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            akhir = m.end();
        }
        o.append(s, akhir, s.length());
        return o;
    }

    private void kirimPesan() {
        String q = input.getText().toString().trim();
        if (q.isEmpty() || menunggu) return;
        input.setText("");
        tambah(sp, "user", q);
        menunggu = true;
        gambar();
        final SharedPreferences p = sp;
        final int sesi = p.getInt("sesi", 0);
        final String m = p.getString("mode", "chat");
        final JSONArray semua = riwayat(p), pesan = new JSONArray();
        for (int i = Math.max(0, semua.length() - 13); i < semua.length(); i++) pesan.put(semua.opt(i));
        new Thread(() -> {
            String balas;
            try { balas = minta(new JSONObject().put("messages", pesan).put("mode", m)); }
            catch (Exception e) { balas = "⚠ Gagal: " + (e.getMessage() == null ? "server tidak terjangkau" : e.getMessage()); }
            final String hasil = balas;
            new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> {
                menunggu = false;
                if (p.getInt("sesi", 0) == sesi) tambah(p, "assistant", hasil);
                if (aktif != null) aktif.gambar();
            });
        }).start();
    }

    private static String minta(JSONObject badan) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(URL_AI).openConnection();
        try {
            h.setConnectTimeout(15000);
            h.setReadTimeout(90000);
            h.setRequestMethod("POST");
            h.setRequestProperty("Content-Type", "application/json");
            h.setDoOutput(true);
            try (OutputStream o = h.getOutputStream()) { o.write(badan.toString().getBytes("UTF-8")); }
            int kode = h.getResponseCode();
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            try (InputStream in = kode < 400 ? h.getInputStream() : h.getErrorStream()) {
                byte[] b = new byte[4096];
                for (int n; in != null && (n = in.read(b)) > 0; ) buf.write(b, 0, n);
            }
            JSONObject d;
            try { d = new JSONObject(buf.toString("UTF-8")); }
            catch (JSONException e) { throw new IOException("permintaan gagal (" + kode + ")"); }
            if (kode >= 400) throw new IOException(d.optString("error", "permintaan gagal (" + kode + ")"));
            return d.optString("reply");
        } finally { h.disconnect(); }
    }
}
