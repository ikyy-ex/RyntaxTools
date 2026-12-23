package id.my.ryntaxtools.nativeapp;

import android.content.SharedPreferences;
import android.text.InputType;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.util.Scanner;
import org.json.*;

final class Auth {
    private static final String BASE = "https://wgmblihbgvxyobxtdvxa.supabase.co";
    private static final String KEY = "sb_publishable_4A8Sk-kNCe2g0AfVzidVUg_8lXwNDnQ"; // kunci publik

    interface Done { void ok(String body) throws JSONException; }

    static final class HttpError extends IOException {
        final int code;
        HttpError(int code, String m) { super(m); this.code = code; }
    }

    private static SharedPreferences store(MainActivity a) { return a.getSharedPreferences("session", 0); }
    static boolean loggedIn(MainActivity a) { return store(a).contains("refresh"); }

    private static String http(String method, String path, String token, JSONObject body) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(BASE + path).openConnection();
        try {
            c.setRequestMethod(method);
            c.setConnectTimeout(15000);
            c.setReadTimeout(15000);
            c.setRequestProperty("apikey", KEY);
            if (token != null) c.setRequestProperty("Authorization", "Bearer " + token);
            if (body != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                try (OutputStream o = c.getOutputStream()) { o.write(body.toString().getBytes("UTF-8")); }
            }
            int code = c.getResponseCode();
            InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
            String text = "";
            if (in != null) try (Scanner s = new Scanner(in, "UTF-8")) { if (s.useDelimiter("\\A").hasNext()) text = s.next(); }
            if (code >= 400) {
                String m = "Permintaan gagal (" + code + ")";
                try { JSONObject j = new JSONObject(text); m = j.optString("msg", j.optString("error_description", m)); }
                catch (JSONException ignored) { }
                throw new HttpError(code, m);
            }
            return text;
        } finally { c.disconnect(); }
    }

    // Jalankan di latar; hasil diabaikan bila pengguna sudah pindah halaman
    static void call(MainActivity a, Button b, String method, String path, String token, JSONObject body, Done done) {
        LinearLayout screen = a.box;
        if (b != null) b.setEnabled(false);
        new Thread(() -> {
            String res = null;
            Exception err = null;
            try { res = http(method, path, token, body); } catch (Exception e) { err = e; }
            String r = res;
            Exception x = err;
            a.runOnUiThread(() -> {
                if (a.box != screen || a.isDestroyed()) return;
                if (b != null) b.setEnabled(true);
                try {
                    if (x == null) done.ok(r);
                    else if (x instanceof HttpError && path.contains("grant_type=refresh_token") && ((HttpError) x).code < 500 && ((HttpError) x).code != 429) {
                        store(a).edit().clear().apply();
                        login(a);
                    } else toast(a, x instanceof HttpError ? x.getMessage() : "Tidak bisa terhubung. Cek internet.");
                } catch (JSONException e) { toast(a, "Jawaban server tidak dikenali"); }
            });
        }).start();
    }

    private static void toast(MainActivity a, String s) { Toast.makeText(a, s, Toast.LENGTH_LONG).show(); }

    private static JSONObject json(String... kv) {
        JSONObject o = new JSONObject();
        try { for (int i = 0; i < kv.length; i += 2) o.put(kv[i], kv[i + 1]); }
        catch (JSONException e) { throw new IllegalStateException(e); }
        return o;
    }

    private static EditText input(MainActivity a, String hint, int type) {
        EditText e = new EditText(a);
        e.setHint(hint);
        e.setInputType(type);
        a.box.addView(e);
        return e;
    }
    private static String get(EditText e) { return e.getText().toString().trim(); }

    static Button action(MainActivity a, String label, java.util.function.Consumer<Button> run) {
        a.button(label, v -> run.accept((Button) v));
        return (Button) a.box.getChildAt(a.box.getChildCount() - 1);
    }

    private static void save(MainActivity a, String body) throws JSONException {
        JSONObject j = new JSONObject(body);
        store(a).edit().putString("access", j.getString("access_token"))
            .putString("refresh", j.getString("refresh_token"))
            .putLong("exp", System.currentTimeMillis() + (j.optLong("expires_in", 3600) - 60) * 1000)
            .putString("uid", j.getJSONObject("user").getString("id")).apply();
    }

    static String uid(MainActivity a) { return store(a).getString("uid", ""); }

    // Pakai token tersimpan; perbarui hanya bila hampir kedaluwarsa
    static void withToken(MainActivity a, java.util.function.Consumer<String> run) {
        if (System.currentTimeMillis() < store(a).getLong("exp", 0)) { run.accept(store(a).getString("access", "")); return; }
        call(a, null, "POST", "/auth/v1/token?grant_type=refresh_token", null,
            json("refresh_token", store(a).getString("refresh", "")), r -> {
                save(a, r);
                run.accept(store(a).getString("access", ""));
            });
    }

    private static final int EMAIL = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS;
    private static final int PASS = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD;

    static void login(MainActivity a) {
        a.page("Masuk RyntaxTools");
        a.button("Buka RyntaxTools Lengkap", v -> a.startActivity(new android.content.Intent(a, WebActivity.class)));
        a.inTool = false;
        EditText email = input(a, "Email", EMAIL), pass = input(a, "Kata sandi", PASS);
        action(a, "Masuk", b -> call(a, b, "POST", "/auth/v1/token?grant_type=password", null,
            json("email", get(email), "password", pass.getText().toString()), r -> { save(a, r); a.home(); }));
        action(a, "Masuk dengan Gmail (kirim kode)", b -> {
            String m = get(email);
            JSONObject body = json("email", m);
            try { body.put("create_user", false); } catch (JSONException e) { throw new IllegalStateException(e); }
            call(a, b, "POST", "/auth/v1/otp", null, body, r -> code(a, m, "email"));
        });
        action(a, "Daftar akun baru", b -> register(a));
    }

    private static void register(MainActivity a) {
        a.page("Buat Akun Baru");
        a.inTool = false;
        EditText user = input(a, "Username", InputType.TYPE_CLASS_TEXT), name = input(a, "Nama tampilan", InputType.TYPE_CLASS_TEXT),
            email = input(a, "Email", EMAIL), pass = input(a, "Kata sandi", PASS);
        action(a, "Daftar", b -> {
            String u = get(user).toLowerCase(java.util.Locale.ROOT), m = get(email);
            if (!u.matches("[a-z0-9._]{3,20}")) { toast(a, "Username 3-20: huruf, angka, titik, garis bawah"); return; }
            JSONObject body = json("email", m, "password", pass.getText().toString());
            try { body.put("data", json("username", u, "display_name", get(name), "full_name", get(name))); }
            catch (JSONException e) { throw new IllegalStateException(e); }
            call(a, b, "POST", "/auth/v1/signup", null, body, r -> {
                if (new JSONObject(r).has("access_token")) { save(a, r); a.home(); }
                else code(a, m, "signup");
            });
        });
        action(a, "Sudah punya akun", b -> login(a));
    }

    private static void code(MainActivity a, String email, String type) {
        a.page("Masukkan kode");
        a.inTool = false;
        EditText code = input(a, "Kode dari " + email, InputType.TYPE_CLASS_NUMBER);
        action(a, "Verifikasi", b -> call(a, b, "POST", "/auth/v1/verify", null,
            json("type", type, "email", email, "token", get(code)), r -> { save(a, r); a.home(); }));
        action(a, "Kembali", b -> login(a));
    }

    static void account(MainActivity a) {
        a.screen("Akun & Koin");
        TextView info = new TextView(a);
        info.setTextSize(18);
        info.setText("Memuat...");
        a.box.addView(info);
        action(a, "Keluar akun", b -> {
            String token = store(a).getString("access", null);
            store(a).edit().clear().apply();
            new Thread(() -> { try { http("POST", "/auth/v1/logout?scope=local", token, new JSONObject()); } catch (Exception ignored) { } }).start();
            login(a);
        });
        call(a, null, "POST", "/auth/v1/token?grant_type=refresh_token", null,
            json("refresh_token", store(a).getString("refresh", "")), r -> {
                save(a, r);
                String token = store(a).getString("access", null);
                call(a, null, "GET", "/rest/v1/profiles?select=username,display_name&id=eq." + store(a).getString("uid", ""), token, null, p -> {
                    JSONObject u = new JSONArray(p).optJSONObject(0);
                    String who = u == null ? "" : u.optString("display_name") + " (@" + u.optString("username") + ")";
                    call(a, null, "POST", "/rest/v1/rpc/rx_state", token, new JSONObject(), s ->
                        info.setText(who + "\nSaldo: " + new JSONObject(s).optLong("balance") + " RYNTAX Coins"));
                });
            });
    }
}
