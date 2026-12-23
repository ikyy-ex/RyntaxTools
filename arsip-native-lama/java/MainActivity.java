package id.my.ryntaxtools.nativeapp;

import android.app.Activity;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.widget.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Locale;
import java.util.function.Function;

public class MainActivity extends Activity {
    LinearLayout box;
    boolean inTool;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (Auth.loggedIn(this)) home(); else Auth.login(this);
    }

    @Override public void onBackPressed() {
        if (inTool) home(); else super.onBackPressed();
    }

    void page(String title) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = (int) (20 * getResources().getDisplayMetrics().density);
        box.setPadding(p, p, p, p);
        TextView head = new TextView(this);
        head.setText(title);
        head.setTextSize(24);
        head.setPadding(0, 0, 0, p);
        box.addView(head);
        scroll.addView(box);
        setContentView(scroll);
    }

    void button(String label, View.OnClickListener action) {
        Button b = new Button(this);
        b.setText(label);
        b.setOnClickListener(action);
        box.addView(b);
    }

    void home() {
        inTool = false;
        page("Ryntax Tools");
        button("Teman", v -> Friends.show(this));
        for (int i = 0; i < GameActivity.GAMES.length; i++) {
            int n = i;
            button("Game " + GameActivity.GAMES[i], v -> startActivity(new android.content.Intent(this, GameActivity.class).putExtra("game", n)));
        }
        for (int i = 0; i < ApiActivity.TOOLS.length; i++) {
            int n = i;
            button(ApiActivity.TOOLS[i][0], v -> startActivity(new android.content.Intent(this, ApiActivity.class).putExtra("tool", n)));
        }
        button("Ryntax Music", v -> startActivity(new android.content.Intent(this, MusicActivity.class)));
        button("Buka RyntaxTools Lengkap", v -> startActivity(new android.content.Intent(this, WebActivity.class)));
        button("Akun & Koin", v -> Auth.account(this));
        button("Daily Streak", v -> Social.streak(this));
        button("Global Chat", v -> Social.chat(this));
        tool("Penghitung Kata", "Tulis teks", "Hitung", s -> {
            String t = s.trim();
            return (t.isEmpty() ? 0 : t.split("\\s+").length) + " kata, " + s.length() + " karakter";
        });
        tool("Huruf Besar", "Tulis teks", "Ubah", s -> s.toUpperCase(Locale.ROOT));
        tool("Base64 Encode", "Tulis teks", "Encode",
            s -> Base64.encodeToString(s.getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP));
        tool("Base64 Decode", "Tempel Base64", "Decode",
            s -> new String(Base64.decode(s.trim(), Base64.DEFAULT), StandardCharsets.UTF_8));
        tool("Hash SHA-256", "Tulis teks", "Buat hash", MainActivity::sha256);
        tool("Generator Password", "Panjang 8-64 (kosong = 16)", "Buat", MainActivity::password);
        tool("Kalkulator BMI", "Berat(kg) tinggi(cm), contoh: 60 170", "Hitung", s -> {
            String[] a = s.trim().split("\\s+");
            double kg = Double.parseDouble(a[0]), m = Double.parseDouble(a[1]) / 100;
            if (kg <= 0 || m <= 0) throw new IllegalArgumentException();
            return String.format(Locale.US, "BMI: %.1f", kg / (m * m));
        });
        tool("Huruf Kecil", "Tulis teks", "Ubah", s -> s.toLowerCase(Locale.ROOT));
        tool("Balik Teks", "Tulis teks", "Balik", s -> new StringBuilder(s).reverse().toString());
        tool("URL Encode", "Tulis teks", "Encode", s -> android.net.Uri.encode(s));
        tool("URL Decode", "Tempel teks URL", "Decode", s -> android.net.Uri.decode(s));
        tool("Rapikan JSON", "Tempel JSON object", "Rapikan", s -> {
            try { return new org.json.JSONObject(s).toString(2); }
            catch (org.json.JSONException e) { throw new IllegalArgumentException(e); }
        });
        tool("Teks ke Biner", "Tulis teks", "Ubah", s -> {
            StringBuilder o = new StringBuilder();
            for (byte b : s.getBytes(StandardCharsets.UTF_8))
                o.append(String.format("%8s", Integer.toBinaryString(b & 0xff)).replace(' ', '0')).append(' ');
            return o.toString().trim();
        });
        tool("Celsius ke Fahrenheit", "Suhu Celsius", "Konversi",
            s -> String.format(Locale.US, "%.1f F", Double.parseDouble(s.trim()) * 9 / 5 + 32));
        tool("Persentase", "Persen dan angka, contoh: 15 200000", "Hitung", s -> {
            double[] n = two(s);
            return String.format(Locale.US, "%.2f", n[0] * n[1] / 100);
        });
        tool("Harga Diskon", "Harga dan diskon %, contoh: 50000 20", "Hitung", s -> {
            double[] n = two(s);
            return String.format(Locale.US, "Bayar: %.0f", n[0] * (100 - n[1]) / 100);
        });
        tool("Angka Acak", "Min dan max, contoh: 1 100", "Acak", s -> {
            double[] n = two(s);
            long min = (long) n[0], max = (long) n[1];
            if (max < min) throw new IllegalArgumentException();
            return String.valueOf(min + (long) (new SecureRandom().nextDouble() * (max - min + 1)));
        });
        tool("Kalkulator", "Contoh: (2+3)*4/5", "Hitung", s -> {
            pos = 0; expr = s.replace(" ", "");
            double v = sum();
            if (pos != expr.length()) throw new IllegalArgumentException();
            return String.valueOf(v);
        });
        tool("Angka Romawi", "Angka 1-3999", "Ubah", s -> {
            int n = Integer.parseInt(s.trim());
            if (n < 1 || n > 3999) throw new IllegalArgumentException();
            int[] v = {1000,900,500,400,100,90,50,40,10,9,5,4,1};
            String[] r = {"M","CM","D","CD","C","XC","L","XL","X","IX","V","IV","I"};
            StringBuilder o = new StringBuilder();
            for (int i = 0; i < v.length; i++) while (n >= v[i]) { o.append(r[i]); n -= v[i]; }
            return o.toString();
        });
        tool("Sandi ROT13", "Tulis teks", "Ubah", s -> {
            StringBuilder o = new StringBuilder();
            for (char c : s.toCharArray()) {
                if (c >= 'a' && c <= 'z') c = (char) ('a' + (c - 'a' + 13) % 26);
                else if (c >= 'A' && c <= 'Z') c = (char) ('A' + (c - 'A' + 13) % 26);
                o.append(c);
            }
            return o.toString();
        });
        tool("Cek Palindrom", "Tulis kata atau kalimat", "Cek", s -> {
            String t = s.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
            if (t.isEmpty()) throw new IllegalArgumentException();
            return new StringBuilder(t).reverse().toString().equals(t) ? "Palindrom" : "Bukan palindrom";
        });
        tool("Kilometer ke Mil", "Jarak dalam km", "Konversi",
            s -> String.format(Locale.US, "%.3f mil", Double.parseDouble(s.trim()) * 0.621371));
        tool("Kilogram ke Pound", "Berat dalam kg", "Konversi",
            s -> String.format(Locale.US, "%.3f lb", Double.parseDouble(s.trim()) * 2.204623));
        tool("Game Tebak Angka", "Tebak 1-100", "Tebak", s -> {
            int g = Integer.parseInt(s.trim());
            if (g < secret) return "Terlalu kecil";
            if (g > secret) return "Terlalu besar";
            secret = 1 + new SecureRandom().nextInt(100);
            return "Benar! Angka baru sudah diacak.";
        });
        tool("Game Suit", "batu, gunting, atau kertas", "Main", s -> {
            java.util.List<String> c = java.util.Arrays.asList("batu", "gunting", "kertas");
            int me = c.indexOf(s.trim().toLowerCase(Locale.ROOT));
            if (me < 0) throw new IllegalArgumentException();
            int cpu = new SecureRandom().nextInt(3);
            String r = me == cpu ? "Seri" : (me + 1) % 3 == cpu ? "Kamu menang" : "Kamu kalah";
            return "Komputer: " + c.get(cpu) + ". " + r;
        });
        button("Game Tic-Tac-Toe", v -> ticTacToe());
        button("Catatan", v -> notes());
        button("Stopwatch", v -> stopwatch());
        button("Senter", v -> torch());
        Extra.add(this);
    }

    private int pos, secret = 1 + new SecureRandom().nextInt(100);
    private String expr;

    private boolean eat(char c) {
        if (pos < expr.length() && expr.charAt(pos) == c) { pos++; return true; }
        return false;
    }
    private double sum() {
        double v = product();
        while (true) {
            if (eat('+')) v += product();
            else if (eat('-')) v -= product();
            else return v;
        }
    }
    private double product() {
        double v = value();
        while (true) {
            if (eat('*')) v *= value();
            else if (eat('/')) v /= value();
            else return v;
        }
    }
    private double value() {
        if (eat('-')) return -value();
        if (eat('(')) {
            double v = sum();
            if (!eat(')')) throw new IllegalArgumentException();
            return v;
        }
        int start = pos;
        while (pos < expr.length() && "0123456789.".indexOf(expr.charAt(pos)) >= 0) pos++;
        return Double.parseDouble(expr.substring(start, pos));
    }

    void screen(String name) {
        page(name);
        inTool = true;
        button("Kembali", v -> home());
    }

    private void notes() {
        screen("Catatan");
        android.content.SharedPreferences store = getPreferences(MODE_PRIVATE);
        EditText in = new EditText(this);
        in.setHint("Tersimpan otomatis");
        in.setMinLines(8);
        in.setText(store.getString("note", ""));
        in.addTextChangedListener(new android.text.TextWatcher() {
            public void beforeTextChanged(CharSequence s, int a, int b, int c) {}
            public void onTextChanged(CharSequence s, int a, int b, int c) {}
            public void afterTextChanged(android.text.Editable e) {
                store.edit().putString("note", e.toString()).apply();
            }
        });
        box.addView(in);
    }

    private void stopwatch() {
        screen("Stopwatch");
        Chronometer c = new Chronometer(this);
        c.setTextSize(48);
        box.addView(c);
        long[] saved = {0};
        boolean[] running = {false};
        button("Mulai / Jeda", v -> {
            if (running[0]) { saved[0] = android.os.SystemClock.elapsedRealtime() - c.getBase(); c.stop(); }
            else { c.setBase(android.os.SystemClock.elapsedRealtime() - saved[0]); c.start(); }
            running[0] = !running[0];
        });
        button("Reset", v -> {
            saved[0] = 0;
            c.setBase(android.os.SystemClock.elapsedRealtime());
        });
    }

    private void torch() {
        screen("Senter");
        boolean[] on = {false};
        button("Nyala / Mati", v -> {
            try {
                android.hardware.camera2.CameraManager m = getSystemService(android.hardware.camera2.CameraManager.class);
                m.setTorchMode(m.getCameraIdList()[0], !on[0]);
                on[0] = !on[0];
            } catch (Exception e) {
                Toast.makeText(this, "Senter tidak tersedia", Toast.LENGTH_SHORT).show();
            }
        });
    }

    private void ticTacToe() {
        screen("Tic-Tac-Toe");
        TextView status = new TextView(this);
        status.setText("Kamu X");
        box.addView(status);
        Button[] cell = new Button[9];
        LinearLayout row = null;
        for (int i = 0; i < 9; i++) {
            if (i % 3 == 0) { row = new LinearLayout(this); box.addView(row); }
            int k = i;
            cell[i] = new Button(this);
            cell[i].setTextSize(32);
            row.addView(cell[i], new LinearLayout.LayoutParams(0, 240, 1));
            cell[i].setOnClickListener(v -> {
                if (cell[k].length() > 0 || won(cell, "X") || won(cell, "O")) return;
                cell[k].setText("X");
                if (won(cell, "X")) { status.setText("Kamu menang!"); return; }
                java.util.List<Button> free = new java.util.ArrayList<>();
                for (Button b : cell) if (b.length() == 0) free.add(b);
                if (free.isEmpty()) { status.setText("Seri"); return; }
                free.get(new SecureRandom().nextInt(free.size())).setText("O");
                if (won(cell, "O")) status.setText("Komputer menang");
            });
        }
        button("Main lagi", v -> ticTacToe());
    }

    private static boolean won(Button[] c, String p) {
        int[][] lines = {{0,1,2},{3,4,5},{6,7,8},{0,3,6},{1,4,7},{2,5,8},{0,4,8},{2,4,6}};
        for (int[] l : lines)
            if (p.contentEquals(c[l[0]].getText()) && p.contentEquals(c[l[1]].getText())
                    && p.contentEquals(c[l[2]].getText())) return true;
        return false;
    }

    private static double[] two(String s) {
        String[] a = s.trim().split("\\s+");
        return new double[] { Double.parseDouble(a[0]), Double.parseDouble(a[1]) };
    }

    void tool(String name, String hint, String verb, Function<String, String> run) {
        button(name, v -> {
            page(name);
            inTool = true;
            EditText in = new EditText(this);
            in.setHint(hint);
            box.addView(in);
            TextView out = new TextView(this);
            out.setTextSize(18);
            out.setTextIsSelectable(true);
            button(verb, x -> {
                try { out.setText(run.apply(in.getText().toString())); }
                catch (Exception e) { out.setText("Input tidak valid"); }
            });
            box.addView(out);
            button("Kembali", x -> home());
        });
    }

    private static String sha256(String s) {
        try {
            StringBuilder h = new StringBuilder();
            for (byte b : MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)))
                h.append(String.format("%02x", b & 0xff));
            return h.toString();
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    private static String password(String s) {
        int n = s.trim().isEmpty() ? 16 : Integer.parseInt(s.trim());
        if (n < 8 || n > 64) throw new IllegalArgumentException();
        String c = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*";
        SecureRandom r = new SecureRandom();
        StringBuilder p = new StringBuilder();
        for (int i = 0; i < n; i++) p.append(c.charAt(r.nextInt(c.length())));
        return p.toString();
    }
}
