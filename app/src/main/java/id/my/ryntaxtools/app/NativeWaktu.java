package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.*;
import android.os.*;
import android.text.InputType;
import android.view.View;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.*;

/** Pengingat Tidur, Batas Layar, Email Generator versi native. */
final class NativeWaktu {
    static final List<String> IDS = Arrays.asList("pengingat-tidur", "batas-layar", "email-generator");
    private interface Aksi { void run() throws Exception; }
    private final Activity act;
    private final LinearLayout root;
    private final SharedPreferences sp;

    private NativeWaktu(Activity a, LinearLayout r) { act = a; root = r; sp = a.getSharedPreferences("alltools", 0); }

    static void pasang(Activity a, LinearLayout root, String id) {
        NativeWaktu n = new NativeWaktu(a, root);
        RxGaya.pasang(root);
        n.aman(id.equals("pengingat-tidur") ? n::tidur : id.equals("batas-layar") ? n::layar : n::email);
    }

    private void izin() {
        if (Build.VERSION.SDK_INT >= 33) act.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7100);
    }

    private void tidur() throws Exception {
        JSONObject s = new JSONObject(sp.getString("alltools-tidur", "{\"on\":false,\"time\":\"22:00\",\"lead\":30}"));
        EditText bangun = isian("Saya ingin bangun pukul (HH:mm)", "05:00");
        TextView saran = teks("");
        SimpleDateFormat f = new SimpleDateFormat("HH:mm", Locale.US);
        f.setLenient(false);
        tombol("Hitung jam tidur", () -> {
            long w = f.parse(bangun.getText().toString()).getTime();
            StringBuilder o = new StringBuilder("Tidur pada salah satu jam ini:");
            for (int c = 6; c >= 3; c--) o.append('\n').append(f.format(new Date(w - (c * 90 + 15) * 60000L))).append(" · ").append(c).append(" siklus").append(c >= 5 ? " ✓" : "");
            saran.setText(o);
        });
        tombol("Hitung jam bangun (tidur sekarang)", () -> {
            StringBuilder o = new StringBuilder("Bangun pada salah satu jam ini:");
            for (int c = 3; c <= 6; c++) o.append('\n').append(f.format(new Date(System.currentTimeMillis() + (c * 90 + 15) * 60000L))).append(" · ").append(c).append(" siklus");
            saran.setText(o);
        });
        EditText jam = isian("Jam tidur (HH:mm)", s.optString("time", "22:00"));
        EditText lead = isian("Ingatkan sebelumnya (menit)", String.valueOf(s.optInt("lead", 30)));
        TextView status = teks(s.optBoolean("on") ? "Pengingat aktif." : "Pengingat nonaktif.");
        tombol("Aktifkan / perbarui pengingat", () -> {
            f.parse(jam.getText().toString());
            s.put("on", true).put("time", jam.getText().toString()).put("lead", Integer.parseInt(lead.getText().toString()));
            simpan("alltools-tidur", s); izin(); RxIngat.tidur(act); status.setText("Pengingat aktif.");
        });
        tombol("Matikan pengingat", () -> { s.put("on", false); simpan("alltools-tidur", s); RxIngat.tidur(act); status.setText("Pengingat nonaktif."); });
    }

    private void layar() throws Exception {
        JSONObject s = new JSONObject(sp.getString("alltools-layar", "{}"));
        if (s.optJSONObject("days") == null) s.put("days", new JSONObject());
        TextView info = teks("");
        Button go = tombol("", null);
        EditText lim = isian("Batas harian (menit)", String.valueOf(s.optInt("lim", 180)));
        EditText brk = isian("Istirahat mata tiap (menit)", String.valueOf(s.optInt("brk", 20)));
        Runnable lukis = () -> {
            long kini = System.currentTimeMillis(), run = s.optLong("run");
            Calendar k = Calendar.getInstance();
            k.set(Calendar.HOUR_OF_DAY, 0); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0);
            double t = s.optJSONObject("days").optDouble(hari(kini), 0) + (run > 0 ? (kini - Math.max(run, k.getTimeInMillis())) / 1000.0 : 0);
            double batas = s.optDouble("lim", 180) * 60;
            long d = run > 0 ? (kini - run) / 1000 : 0;
            info.setText((run > 0 ? "SESI AKTIF " : "SESI MATI ") + String.format(Locale.US, "%02d:%02d:%02d", d / 3600, d % 3600 / 60, d % 60)
                    + "\nDipakai hari ini: " + menit(t) + "\nBatas harian: " + menit(batas)
                    + "\n" + (t >= batas ? "⚠ Lewat " + menit(t - batas) : "Sisa " + menit(batas - t)) + " (" + Math.round(t / batas * 100) + "%)");
            go.setText(run > 0 ? "■ Berhenti pakai HP" : "▶ Mulai sesi layar");
        };
        go.setOnClickListener(v -> aman(() -> {
            long run = s.optLong("run"), kini = System.currentTimeMillis();
            if (run == 0) { s.put("run", kini); izin(); }
            else {
                JSONObject h = s.getJSONObject("days");
                for (long a = run; a < kini; ) {
                    Calendar k = Calendar.getInstance();
                    k.setTimeInMillis(a);
                    k.set(Calendar.HOUR_OF_DAY, 0); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0);
                    k.add(Calendar.DATE, 1);
                    long b = Math.min(k.getTimeInMillis(), kini);
                    h.put(hari(a), h.optDouble(hari(a), 0) + (b - a) / 1000.0);
                    a = b;
                }
                s.put("run", 0);
            }
            simpan("alltools-layar", s); RxIngat.layar(act); lukis.run();
        }));
        tombol("Simpan batas", () -> {
            s.put("lim", Math.max(1, Integer.parseInt(lim.getText().toString()))).put("brk", Math.max(1, Integer.parseInt(brk.getText().toString())));
            simpan("alltools-layar", s); RxIngat.layar(act); lukis.run();
        });
        tombol("🔔 Tes notifikasi", () -> { izin(); RxIngat.pasang(act, 4299, System.currentTimeMillis() + 3000, "Tes pengingat", "Notifikasi RyntaxTools berfungsi."); });
        Handler h = new Handler(Looper.getMainLooper());
        Runnable tik = new Runnable() { public void run() { lukis.run(); h.postDelayed(this, 1000); } };
        info.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
            public void onViewAttachedToWindow(View v) { h.removeCallbacks(tik); h.post(tik); }
            public void onViewDetachedFromWindow(View v) { h.removeCallbacks(tik); }
        });
        if (info.isAttachedToWindow()) h.post(tik); else lukis.run();
    }

    private void email() {
        String[][] T = {
            {"Lamaran kerja", "", "Saya tertarik bergabung dengan perusahaan Bapak/Ibu. Dengan pengalaman dan motivasi yang saya miliki, saya yakin dapat memberi kontribusi nyata. CV saya terlampir untuk dipertimbangkan."},
            {"Izin tidak masuk", "Pemberitahuan Izin Tidak Masuk", "Dengan ini saya memberitahukan bahwa saya tidak dapat hadir bekerja pada waktu yang disebutkan di bawah ini. Pekerjaan yang mendesak akan saya koordinasikan dengan rekan tim."},
            {"Permintaan pertemuan", "Permohonan Jadwal Pertemuan", "Saya ingin meminta waktu untuk berdiskusi singkat. Mohon informasikan jadwal yang sesuai, dan saya akan menyesuaikan."},
            {"Tindak lanjut (follow-up)", "Tindak Lanjut Pesan Sebelumnya", "Saya menulis untuk menindaklanjuti pesan saya sebelumnya. Mohon kabar terbaru agar kami dapat melanjutkan ke langkah berikutnya."},
            {"Keluhan / komplain", "Penyampaian Keluhan", "Saya ingin menyampaikan keluhan atas kendala yang saya alami. Mohon bantuan untuk meninjau dan menyelesaikannya secepat mungkin."}};
        Spinner jenis = new Spinner(act);
        String[] nama = new String[T.length];
        for (int i = 0; i < T.length; i++) nama[i] = T[i][0];
        jenis.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, nama));
        root.addView(jenis);
        EditText ke = isian("Nama penerima", ""), saya = isian("Nama Anda", ""), cat = isian("Detail tambahan (opsional)", "");
        TextView st = teks(""), out = teks("");
        out.setTextIsSelectable(true);
        tombol("Buat / variasi baru", () -> {
            int i = jenis.getSelectedItemPosition();
            String me = atau(saya, "[Nama Anda]"), note = atau(cat, "");
            out.setText("Subjek: " + (i == 0 ? "Lamaran Pekerjaan – " + me : T[i][1]) + "\n\n" + (Math.random() < .5 ? "Yth. " : "Kepada Yth. ") + atau(ke, "Bapak/Ibu") + ",\n\n"
                    + (Math.random() < .5 ? "Dengan hormat," : "Selamat pagi/siang,") + "\n\n" + T[i][2] + (note.isEmpty() ? "" : "\n\n" + note)
                    + "\n\nTerima kasih atas waktu dan perhatian Bapak/Ibu.\n\nHormat saya,\n" + me);
        });
        tombol("✨ Tulis dengan RyntaxAI", () -> {
            String p = "Tulis email formal berbahasa Indonesia. Jenis: " + jenis.getSelectedItem() + ". Penerima: " + atau(ke, "Bapak/Ibu") + ". Pengirim: " + atau(saya, "[Nama Anda]")
                    + ". Detail tambahan: " + atau(cat, "-") + ". Format: baris \"Subjek:\", salam, 2-3 paragraf singkat, penutup. Jangan menambah fakta di luar detail yang diberikan.";
            String body = new JSONObject().put("messages", new JSONArray().put(new JSONObject().put("role", "user").put("content", p))).toString();
            st.setText("RyntaxAI sedang menulis…");
            new Thread(() -> {
                String hasil = null, salah = "tidak bisa terhubung ke server";
                try {
                    HttpURLConnection c = (HttpURLConnection) new URL("https://www.ryntaxtools.my.id/api/snifox").openConnection();
                    c.setConnectTimeout(15000); c.setReadTimeout(60000); c.setDoOutput(true);
                    c.setRequestProperty("Content-Type", "application/json");
                    try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes("UTF-8")); }
                    boolean ok = c.getResponseCode() < 400;
                    try (Scanner in = new Scanner(ok ? c.getInputStream() : c.getErrorStream(), "UTF-8")) {
                        JSONObject j = new JSONObject(in.useDelimiter("\\A").next());
                        if (ok) hasil = j.getString("reply"); else salah = j.optString("error", salah);
                    }
                } catch (Exception e) { /* pakai pesan bawaan */ }
                final String h = hasil, x = salah;
                act.runOnUiThread(() -> { if (h != null) out.setText(h); st.setText(h != null ? "Selesai. Periksa kembali sebelum dipakai." : "RyntaxAI gagal: " + x); });
            }).start();
        });
        tombol("Salin", () -> ((ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("email", out.getText())));
        tombol("Bagikan .txt", () -> act.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, out.getText().toString()), "Bagikan")));
    }

    private void aman(Aksi a) { try { a.run(); } catch (Exception e) { Toast.makeText(act, "Isian tidak valid", Toast.LENGTH_SHORT).show(); } }
    private void simpan(String k, Object v) { sp.edit().putString(k, v.toString()).apply(); }
    private static String atau(EditText e, String d) { String t = e.getText().toString().trim(); return t.isEmpty() ? d : t; }
    private static String hari(long t) { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(t)); }
    private static String menit(double s) { long x = (long) Math.max(0, s); return x >= 3600 ? x / 3600 + "j " + x % 3600 / 60 + "m" : x / 60 + "m"; }
    private EditText isian(String h, String awal) {
        teks(h);
        EditText e = new EditText(act); e.setText(awal); e.setTextColor(-1);
        if (h.contains("(menit)")) e.setInputType(InputType.TYPE_CLASS_NUMBER);
        root.addView(e); return e;
    }
    private TextView teks(String t) { TextView v = new TextView(act); v.setText(t); v.setTextSize(16); v.setTextColor(-1); root.addView(v); return v; }
    private Button tombol(String t, Aksi a) { Button b = new Button(act); b.setText(t); b.setAllCaps(false); if (a != null) b.setOnClickListener(v -> aman(a)); root.addView(b); return b; }
}
