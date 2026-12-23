package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.speech.tts.TextToSpeech;
import android.text.Html;
import android.view.View;
import android.widget.*;
import java.io.InputStream;
import java.net.*;
import java.util.*;
import java.util.regex.*;
import org.json.*;

/** CV Generator dan Penerjemah ID ⇄ EN versi native. */
final class NativeTulis {
    static final List<String> IDS = Arrays.asList("cv-generator", "penerjemah-sederhana");
    private final Activity act;
    private final LinearLayout root;
    private TextToSpeech tts;

    private NativeTulis(Activity a, LinearLayout r) { act = a; root = r; }

    static void pasang(Activity a, LinearLayout root, String id) {
        RxGaya.pasang(root);
        NativeTulis n = new NativeTulis(a, root);
        if (id.equals("cv-generator")) n.cv(); else n.terjemah();
    }

    private void cv() {
        EditText n = isian("Nama lengkap", false), r = isian("Posisi yang dituju", false), e = isian("Email", false), p = isian("Telepon", false),
                sm = isian("Ringkasan profil", true), ex = isian("Pengalaman kerja (satu per baris)", true),
                ed = isian("Pendidikan (satu per baris)", true), sk = isian("Keahlian (pisahkan dengan koma)", false);
        final TextView[] out = new TextView[1];
        tombol("Buat CV", () -> {
            String nama = t(n).isEmpty() ? "NAMA LENGKAP" : t(n), kontak = t(e) + (t(e).isEmpty() || t(p).isEmpty() ? "" : " | ") + t(p);
            List<String> ahli = new ArrayList<>();
            for (String s : t(sk).split(",")) if (!s.trim().isEmpty()) ahli.add(s.trim());
            out[0].setText(nama.toUpperCase() + "\n" + t(r) + "\n" + kontak + "\n" + (t(sm).isEmpty() ? "" : "\nRINGKASAN\n" + t(sm) + "\n")
                    + bagian("PENGALAMAN", t(ex)) + bagian("PENDIDIKAN", t(ed)) + (ahli.isEmpty() ? "" : "\nKEAHLIAN\n" + TextUtilsJoin(ahli) + "\n"));
        });
        out[0] = hasil();
        tombol("Salin", () -> salin(out[0].getText()));
        tombol("Bagikan .txt", () -> act.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, out[0].getText().toString()), "Bagikan CV")));
    }

    private static String TextUtilsJoin(List<String> l) { return android.text.TextUtils.join(" • ", l); }

    private static String bagian(String judul, String isi) {
        if (isi.isEmpty()) return "";
        StringBuilder o = new StringBuilder("\n" + judul + "\n");
        for (String l : isi.split("\n")) o.append("- ").append(l.trim()).append('\n');
        return o.toString();
    }

    private void terjemah() {
        final boolean[] id2en = {true};
        TextView arah = hasil();
        arah.setText("Indonesia → Inggris");
        EditText in = isian("Teks (maks. 5000 karakter)", true);
        in.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(5000)});
        final TextView[] v = new TextView[2];
        tombol("Terjemahkan", () -> {
            String teks = in.getText().toString();
            if (teks.trim().isEmpty()) { v[0].setText("Ketik teks dulu"); return; }
            boolean ke = id2en[0];
            v[0].setText("Sedang menerjemahkan…");
            new Thread(() -> {
                String h;
                boolean online = true;
                try { h = daring(teks, ke ? "id|en" : "en|id"); }
                catch (Exception e) { online = false; h = lokal(teks, ke); }
                final String x = h;
                final boolean ok = online;
                act.runOnUiThread(() -> {
                    v[1].setText(x);
                    v[0].setText(ok ? "✔ Selesai diterjemahkan." : "Layanan gagal. Ditampilkan hasil kamus lokal (terbatas, per kata).");
                });
            }).start();
        });
        v[0] = hasil();
        v[1] = hasil();
        tombol("⇄ Tukar bahasa", () -> {
            id2en[0] = !id2en[0];
            arah.setText(id2en[0] ? "Indonesia → Inggris" : "Inggris → Indonesia");
            if (v[1].length() > 0) { in.setText(v[1].getText()); v[1].setText(""); }
            v[0].setText("");
        });
        tombol("Salin hasil", () -> salin(v[1].getText()));
        tombol("🔊 Dengarkan", () -> {
            if (tts != null) tts.shutdown();
            tts = new TextToSpeech(act, s -> {
                if (s != TextToSpeech.SUCCESS) return;
                tts.setLanguage(id2en[0] ? Locale.US : new Locale("id", "ID"));
                tts.speak(v[1].getText().toString(), TextToSpeech.QUEUE_FLUSH, null, "rx");
            });
        });
        tombol("Buka Google Translate", () -> act.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://translate.google.com/?sl=" + (id2en[0] ? "id&tl=en" : "en&tl=id") + "&text=" + Uri.encode(in.getText().toString())))));
        arah.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
            public void onViewAttachedToWindow(View x) { }
            public void onViewDetachedFromWindow(View x) { if (tts != null) tts.shutdown(); tts = null; }
        });
    }

    /* MyMemory, dipotong per kalimat maks. ±400 karakter seperti di web. */
    private static String daring(String teks, String pasangan) throws Exception {
        StringBuilder out = new StringBuilder();
        Matcher m = Pattern.compile("\\n+|[^.!?\\n]{1,400}[.!?]*[ \\t]*|[.!?]+[ \\t]*").matcher(teks);
        while (m.find()) {
            String s = m.group();
            if (s.trim().isEmpty()) { out.append(s); continue; }
            HttpURLConnection c = (HttpURLConnection) new URL("https://api.mymemory.translated.net/get?q=" + URLEncoder.encode(s.trim(), "UTF-8") + "&langpair=" + URLEncoder.encode(pasangan, "UTF-8")).openConnection();
            c.setConnectTimeout(9000); c.setReadTimeout(9000);
            try (Scanner in = new Scanner(c.getInputStream(), "UTF-8")) {
                JSONObject j = new JSONObject(in.useDelimiter("\\A").next());
                String t = j.getJSONObject("responseData").getString("translatedText");
                if (j.getInt("responseStatus") != 200 || t.contains("MYMEMORY WARNING")) throw new Exception("ditolak");
                out.append(Html.fromHtml(t).toString()).append(s.endsWith(" ") ? " " : "");
            }
        }
        return out.toString();
    }

    private String lokal(String teks, boolean id2en) {
        try (InputStream in = act.getAssets().open("belajar.json"); Scanner s = new Scanner(in, "UTF-8")) {
            JSONArray d = new JSONObject(s.useDelimiter("\\A").next()).getJSONArray("dict");
            Map<String, String> k = new HashMap<>();
            for (int i = 0; i < d.length(); i++) {
                String a = d.getJSONArray(i).getString(0), b = d.getJSONArray(i).getString(1).split("/")[0].trim();
                String dari = id2en ? a : b.toLowerCase(Locale.ROOT);
                if (!k.containsKey(dari)) k.put(dari, id2en ? b : a);
            }
            Matcher m = Pattern.compile("\\p{L}+(?:'\\p{L}+)?").matcher(teks);
            StringBuffer o = new StringBuffer();
            while (m.find()) {
                String w = m.group(), h = k.get(w.toLowerCase(Locale.ROOT));
                if (h == null) h = w;
                else if (Character.isUpperCase(w.charAt(0))) h = Character.toUpperCase(h.charAt(0)) + h.substring(1);
                m.appendReplacement(o, Matcher.quoteReplacement(h));
            }
            m.appendTail(o);
            return o.toString();
        } catch (Exception e) { return teks; }
    }

    private void salin(CharSequence s) { ((android.content.ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("hasil", s)); }
    private static String t(EditText e) { return e.getText().toString().trim(); }
    private EditText isian(String h, boolean panjang) {
        EditText e = new EditText(act); e.setHint(h); e.setSingleLine(!panjang);
        if (panjang) e.setMinLines(3);
        root.addView(e); return e;
    }
    private TextView hasil() { TextView v = new TextView(act); v.setTextSize(16); v.setTextColor(-1); v.setTextIsSelectable(true); root.addView(v); return v; }
    private void tombol(String t, Runnable a) { Button b = new Button(act); b.setText(t); b.setOnClickListener(v -> a.run()); root.addView(b); }
}
