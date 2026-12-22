package id.my.ryntaxtools.nativeapp;

import android.content.*;
import android.net.Uri;
import android.os.Build;
import android.speech.tts.TextToSpeech;
import android.text.*;
import android.view.View;
import android.widget.*;
import java.util.Locale;

final class Extra {
    private static TextToSpeech tts;

    static void add(MainActivity a) {
        a.tool("BMR & TDEE", "kg cm umur L/P aktivitas, contoh: 60 170 25 L 1.4", "Hitung", s -> {
            String[] p = s.trim().split("\\s+");
            double b = 10 * num(p[0]) + 6.25 * num(p[1]) - 5 * num(p[2]) + (p[3].equalsIgnoreCase("L") ? 5 : -161);
            return String.format(Locale.US, "BMR: %.0f kkal\nTDEE: %.0f kkal", b, b * num(p[4]));
        });
        a.tool("Jarak Tempuh Lari", "Menit dan pace (menit/km), contoh: 30 6", "Hitung", s -> {
            String[] p = s.trim().split("\\s+");
            return String.format(Locale.US, "%.2f km", num(p[0]) / num(p[1]));
        });
        a.tool("Penurunan Berat Badan", "Berat, target, kg/minggu: 70 65 0.5", "Hitung", s -> {
            String[] p = s.trim().split("\\s+");
            return "Perkiraan " + (long) Math.ceil((num(p[0]) - num(p[1])) / num(p[2])) + " minggu";
        });
        a.tool("Gaya & Akselerasi", "Massa(kg) percepatan(m/s2)", "Hitung", s -> {
            String[] p = s.trim().split("\\s+");
            return "F = " + num(p[0]) * num(p[1]) + " N";
        });
        a.tool("Pengingat Waktu Tidur", "Jam bangun, contoh: 05:00", "Hitung", s -> {
            String[] p = s.trim().split("[:.]");
            int wake = Integer.parseInt(p[0]) * 60 + Integer.parseInt(p[1]);
            StringBuilder o = new StringBuilder("Tidur pukul:");
            for (int c = 6; c >= 4; c--) {
                int t = Math.floorMod(wake - c * 90 - 15, 1440);
                o.append(String.format(Locale.US, "\n%02d:%02d (%d siklus)", t / 60, t % 60, c));
            }
            return o.toString();
        });
        a.tool("Topik Skripsi", "Bidang atau kata kunci", "Buat", s -> "1. Pengaruh " + s + " terhadap produktivitas mahasiswa\n2. Analisis penerapan " + s + " pada UMKM\n3. Persepsi masyarakat terhadap " + s);
        a.tool("Pertanyaan Riset", "Topik penelitian", "Buat", s -> "1. Bagaimana penerapan " + s + " saat ini?\n2. Faktor apa yang memengaruhi " + s + "?\n3. Seberapa besar dampak " + s + "?");
        a.tool("Template Makalah", "Judul makalah", "Buat", s -> s + "\n\nKata Pengantar\nDaftar Isi\nBAB I Pendahuluan: Latar Belakang, Rumusan Masalah, Tujuan\nBAB II Pembahasan\nBAB III Penutup: Kesimpulan, Saran\nDaftar Pustaka");
        a.tool("CV Generator", "Nama; posisi; pendidikan; pengalaman; keahlian", "Buat", s -> {
            String[] p = s.split(";");
            return p[0].trim() + "\n" + p[1].trim() + "\n\nPENDIDIKAN\n" + p[2].trim() + "\n\nPENGALAMAN\n" + p[3].trim() + "\n\nKEAHLIAN\n" + p[4].trim();
        });
        a.tool("Rapikan Teks", "Tempel teks", "Rapikan", s -> s.replaceAll("[ \\t]+", " ").replaceAll("\\n{3,}", "\n\n").trim());
        a.button("Device Info", v -> {
            a.screen("Device Info");
            text(a, Build.MANUFACTURER + " " + Build.MODEL + "\nAndroid " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")");
        });
        a.button("Google Maps", v -> {
            a.screen("Google Maps");
            EditText in = input(a, "Cari tempat");
            a.button("Buka", x -> {
                try { a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=" + Uri.encode(in.getText().toString())))); }
                catch (ActivityNotFoundException e) { Toast.makeText(a, "Aplikasi peta tidak ada", Toast.LENGTH_SHORT).show(); }
            });
        });
        a.button("Teks ke Suara", v -> {
            a.screen("Teks ke Suara");
            EditText in = input(a, "Tulis teks");
            if (tts == null) tts = new TextToSpeech(a.getApplicationContext(), r -> {});
            a.button("Ucapkan", x -> {
                tts.setLanguage(new Locale("id", "ID"));
                tts.speak(in.getText().toString(), TextToSpeech.QUEUE_FLUSH, null, "rx");
            });
        });
        for (String n : new String[]{"Catatan Keuangan", "Catatan Hutang & Piutang", "Target Harian", "Jadwal Kerja Mingguan", "Jadwal Kontrol Kesehatan", "Streak Sekolah"})
            a.button(n, v -> list(a, n));

        EditText find = new EditText(a);
        find.setHint("Cari tool...");
        find.setSingleLine();
        a.box.addView(find, 1);
        LinearLayout home = a.box;
        find.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int x, int y, int z) {}
            public void onTextChanged(CharSequence s, int x, int y, int z) {}
            public void afterTextChanged(Editable e) {
                String q = e.toString().toLowerCase(Locale.ROOT);
                for (int i = 0; i < home.getChildCount(); i++) {
                    View c = home.getChildAt(i);
                    if (c instanceof Button) c.setVisibility(((Button) c).getText().toString().toLowerCase(Locale.ROOT).contains(q) ? View.VISIBLE : View.GONE);
                }
            }
        });
    }

    // Daftar tersimpan; baris berawalan angka (+/-) dijumlahkan
    private static void list(MainActivity a, String name) {
        a.screen(name);
        SharedPreferences store = a.getSharedPreferences("lists", Context.MODE_PRIVATE);
        String data = store.getString(name, "");
        EditText in = input(a, "Tambah item (mis. -15000 makan)");
        a.button("Tambah", v -> {
            String t = in.getText().toString().trim().replace('\n', ' ');
            if (t.isEmpty()) return;
            store.edit().putString(name, data + t + "\n").apply();
            list(a, name);
        });
        double total = 0;
        String[] rows = data.split("\n");
        for (int i = 0; i < rows.length; i++) {
            if (rows[i].isEmpty()) continue;
            try { total += num(rows[i].split(" ")[0]); } catch (NumberFormatException e) { /* bukan angka */ }
            int k = i;
            a.button(rows[i] + "  ✕", v -> {
                StringBuilder o = new StringBuilder();
                for (int j = 0; j < rows.length; j++) if (j != k) o.append(rows[j]).append('\n');
                store.edit().putString(name, o.toString()).apply();
                list(a, name);
            });
        }
        if (total != 0) text(a, String.format(Locale.US, "Total: %.0f", total));
    }

    private static double num(String s) { return Double.parseDouble(s); }
    private static EditText input(MainActivity a, String hint) {
        EditText e = new EditText(a); e.setHint(hint); a.box.addView(e); return e;
    }
    private static void text(MainActivity a, String s) {
        TextView t = new TextView(a); t.setText(s); t.setTextSize(18); a.box.addView(t);
    }
}
