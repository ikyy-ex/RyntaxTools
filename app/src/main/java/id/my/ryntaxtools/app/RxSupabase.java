package id.my.ryntaxtools.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/*
 * Klien Supabase native. Proyek, publishable key, dan tabel sama dengan js/supabase-auth.js.
 * Metode jaringan bersifat blocking: panggil lewat jalankan().
 */
final class RxSupabase {
    static final String URL_PROYEK = "https://wgmblihbgvxyobxtdvxa.supabase.co";
    private static final String KUNCI = "sb_publishable_4A8Sk-kNCe2g0AfVzidVUg_8lXwNDnQ";
    private static final String SITUS = BuildConfig.SERVER + "/";
    private static final String DEEP_LINK = "id.my.ryntaxtools.app://auth-callback";

    private static final ExecutorService KERJA = Executors.newSingleThreadExecutor();
    private static final Handler UTAMA = new Handler(Looper.getMainLooper());

    interface Tugas<T> { T jalan() throws Exception; }
    interface Hasil<T> { void selesai(T nilai, String galat); }

    static <T> void jalankan(final Tugas<T> t, final Hasil<T> h) {
        KERJA.execute(() -> {
            T v = null;
            String g = null;
            try { v = t.jalan(); }
            catch (java.io.IOException e) { g = "Tidak bisa terhubung. Periksa internet."; }
            catch (Exception e) { g = e.getMessage() != null ? e.getMessage() : "Terjadi kesalahan."; }
            final T nilai = v;
            final String galat = g;
            UTAMA.post(() -> h.selesai(nilai, galat));
        });
    }

    private static SharedPreferences simpanan(Context c) {
        return c.getApplicationContext().getSharedPreferences("rx_akun", Context.MODE_PRIVATE);
    }

    /* ---------- sesi ---------- */
    static synchronized JSONObject sesi(Context c) {
        try {
            String s = simpanan(c).getString("sesi", null);
            return s == null ? null : new JSONObject(s);
        } catch (Exception e) { return null; }
    }

    static synchronized void simpanSesi(Context c, JSONObject s) throws Exception {
        if (!s.has("expires_at"))
            s.put("expires_at", System.currentTimeMillis() / 1000 + s.optLong("expires_in", 3600));
        simpanan(c).edit().putString("sesi", s.toString()).remove("keluar").apply();
    }

    static synchronized void hapusSesi(Context c) {
        simpanan(c).edit().remove("sesi").remove("tersambung").apply();
    }

    static String idPengguna(Context c) {
        JSONObject s = sesi(c);
        JSONObject u = s == null ? null : s.optJSONObject("user");
        return u == null ? null : u.optString("id", null);
    }

    static String email(Context c) {
        JSONObject s = sesi(c);
        JSONObject u = s == null ? null : s.optJSONObject("user");
        return u == null ? "" : u.optString("email");
    }

    /* Access token yang masih berlaku; diperbarui bila hampir habis. null = belum masuk. */
    static String token(Context c) throws Exception {
        /* satu penyegaran pada satu waktu; kunci terpisah supaya sesi() di UI thread tidak ikut menunggu jaringan */
        synchronized (KUNCI_SEGAR) { return tokenSegar(c); }
    }

    private static final Object KUNCI_SEGAR = new Object();

    private static String tokenSegar(Context c) throws Exception {
        JSONObject s = sesi(c);
        if (s == null) return null;
        if (s.optLong("expires_at") > System.currentTimeMillis() / 1000 + 60) return s.optString("access_token");
        try {
            JSONObject baru = new JSONObject(http(c, "POST", "/auth/v1/token?grant_type=refresh_token",
                    new JSONObject().put("refresh_token", s.optString("refresh_token")), null, null));
            simpanSesi(c, baru);
            return baru.optString("access_token");
        } catch (Ditolak e) {
            if (e.kode == 400 || e.kode == 401) {
                hapusSesi(c);
                throw new Exception("Sesi berakhir. Silakan masuk lagi.");
            }
            throw e;
        }
    }

    /* ---------- HTTP ---------- */
    static final class Ditolak extends Exception {
        final int kode;
        Ditolak(int kode, String pesan) { super(pesan); this.kode = kode; }
    }

    private static String http(Context c, String cara, String path, JSONObject badan, String token, String prefer) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(URL_PROYEK + path).openConnection();
        try {
            h.setRequestMethod(cara);
            h.setConnectTimeout(15000);
            h.setReadTimeout(20000);
            h.setRequestProperty("apikey", KUNCI);
            if (token != null) h.setRequestProperty("Authorization", "Bearer " + token);
            if (prefer != null) h.setRequestProperty("Prefer", prefer);
            if (badan != null) {
                h.setDoOutput(true);
                h.setRequestProperty("Content-Type", "application/json");
                try (OutputStream o = h.getOutputStream()) { o.write(badan.toString().getBytes("UTF-8")); }
            }
            int kode = h.getResponseCode();
            String teks = baca(kode < 400 ? h.getInputStream() : h.getErrorStream());
            if (kode >= 400) throw new Ditolak(kode, pesan(teks, kode));
            return teks;
        } finally { h.disconnect(); }
    }

    private static String baca(InputStream in) throws Exception {
        if (in == null) return "";
        try (InputStream i = in) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
            return o.toString("UTF-8");
        }
    }

    private static String pesan(String teks, int kode) {
        String m = "";
        try {
            JSONObject o = new JSONObject(teks);
            for (String k : new String[]{"msg", "error_description", "message", "error"}) {
                m = o.optString(k);
                if (!m.isEmpty()) break;
            }
        } catch (Exception e) { /* bukan JSON */ }
        String kecil = m.toLowerCase();
        if (kecil.contains("invalid login")) return "Email atau kata sandi salah.";
        if (kecil.contains("not confirmed")) return "Email belum diverifikasi.";
        if (kecil.contains("already registered")) return "Email ini sudah terdaftar. Silakan masuk.";
        if (kecil.contains("expired") || kecil.contains("otp")) return "Kode salah atau sudah kedaluwarsa.";
        if (kode == 429) return "Terlalu banyak percobaan. Tunggu sebentar.";
        return m.isEmpty() ? "Permintaan ditolak (" + kode + ")." : m;
    }

    private static JSONObject kirim(Context c, String path, JSONObject badan) throws Exception {
        String t = http(c, "POST", path, badan, null, null);
        return t.isEmpty() ? new JSONObject() : new JSONObject(t);
    }

    /* ---------- autentikasi ---------- */
    static void masuk(Context c, String email, String sandi) throws Exception {
        simpanSesi(c, kirim(c, "/auth/v1/token?grant_type=password",
                new JSONObject().put("email", email).put("password", sandi)));
        sinkronProfil(c);
    }

    /* true = perlu kode verifikasi */
    static boolean daftar(Context c, String username, String nama, String email, String sandi) throws Exception {
        JSONArray ada = new JSONArray(http(c, "GET", "/rest/v1/profiles?select=id&username=eq." + Uri.encode(username), null, null, null));
        if (ada.length() > 0) throw new Exception("Username sudah dipakai.");
        JSONObject r = kirim(c, "/auth/v1/signup?redirect_to=" + Uri.encode(SITUS),
                new JSONObject().put("email", email).put("password", sandi)
                        .put("data", new JSONObject().put("username", username).put("display_name", nama)));
        if (r.has("access_token")) {
            simpanSesi(c, r);
            sinkronProfil(c);
            return false;
        }
        JSONArray identitas = r.optJSONArray("identities");
        if (identitas != null && identitas.length() == 0) throw new Exception("Email ini sudah terdaftar. Silakan masuk.");
        return true;
    }

    static void verifikasi(Context c, String email, String kode) throws Exception {
        simpanSesi(c, kirim(c, "/auth/v1/verify",
                new JSONObject().put("type", "signup").put("email", email).put("token", kode)));
        sinkronProfil(c);
    }

    static void kirimUlang(Context c, String email) throws Exception {
        kirim(c, "/auth/v1/resend", new JSONObject().put("type", "signup").put("email", email));
    }

    /* Masuk dengan kode Gmail, sama dengan signInWithOtp di web. */
    static void kirimKode(Context c, String email) throws Exception {
        String dasar = email.split("@")[0].replaceAll("[^a-z0-9_.]", "");
        if (dasar.length() > 16) dasar = dasar.substring(0, 16);
        String user = (dasar.length() < 3 ? dasar + "usr" : dasar) + (100 + new java.util.Random().nextInt(900));
        kirim(c, "/auth/v1/otp?redirect_to=" + Uri.encode(SITUS), new JSONObject().put("email", email).put("create_user", true)
                .put("data", new JSONObject().put("username", user).put("display_name", dasar).put("full_name", dasar)));
    }

    static void masukKode(Context c, String email, String kode) throws Exception {
        simpanSesi(c, kirim(c, "/auth/v1/verify", new JSONObject().put("type", "email").put("email", email).put("token", kode)));
        sinkronProfil(c);
    }

    static void lupaSandi(Context c, String email) throws Exception {
        kirim(c, "/auth/v1/recover?redirect_to=" + Uri.encode(SITUS), new JSONObject().put("email", email));
    }

    /* Login Google (PKCE) di browser; hasil kembali lewat deep link ke AkunActivity. */
    static Uri urlGoogle(Context c) throws Exception {
        byte[] acak = new byte[48];
        new SecureRandom().nextBytes(acak);
        int f = Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP;
        String v = Base64.encodeToString(acak, f);
        String tantangan = Base64.encodeToString(MessageDigest.getInstance("SHA-256").digest(v.getBytes("US-ASCII")), f);
        simpanan(c).edit().putString("verifier", v).apply();
        return Uri.parse(URL_PROYEK + "/auth/v1/authorize?provider=google&prompt=select_account&redirect_to="
                + Uri.encode(DEEP_LINK) + "&code_challenge=" + tantangan + "&code_challenge_method=s256");
    }

    static boolean menungguGoogle(Context c) { return simpanan(c).contains("verifier"); }

    static void batalGoogle(Context c) { simpanan(c).edit().remove("verifier").apply(); }

    static void selesaiGoogle(Context c, Uri u) throws Exception {
        String verifier = simpanan(c).getString("verifier", "");
        batalGoogle(c);
        String kode = u.getQueryParameter("code");
        if (kode == null) throw new Exception("Login Google dibatalkan atau tidak lengkap.");
        simpanSesi(c, kirim(c, "/auth/v1/token?grant_type=pkce",
                new JSONObject().put("auth_code", kode).put("code_verifier", verifier)));
        sinkronProfil(c);
    }

    static void keluar(Context c) {
        try {
            String t = token(c);
            if (t != null) http(c, "POST", "/auth/v1/logout?scope=local", null, t, null);
        } catch (Exception e) { /* tetap keluar di perangkat ini */ }
        hapusSesi(c);
        simpanan(c).edit().putBoolean("keluar", true).apply();
    }

    /* Web sudah ikut keluar: login berikutnya di web boleh diterima lagi */
    static void selesaiKeluarWeb(Context c) { simpanan(c).edit().remove("keluar").apply(); }

    static boolean mintaKeluarWeb(Context c) { return simpanan(c).getBoolean("keluar", false); }

    /* ---------- profil & peringkat ---------- */
    static JSONObject profil(Context c) throws Exception {
        String t = token(c), id = idPengguna(c);
        if (t == null || id == null) return null;
        String path = "/rest/v1/profiles?id=eq." + Uri.encode(id) + "&select=";
        String hasil;
        try { hasil = http(c, "GET", path + "username,display_name,xp", null, t, null); }
        catch (Ditolak e) { hasil = http(c, "GET", path + "username,display_name,reputation", null, t, null); }
        JSONArray a = new JSONArray(hasil);
        return a.length() == 0 ? null : a.getJSONObject(0);
    }

    static void ubahProfil(Context c, String username, String nama) throws Exception {
        String t = token(c), id = idPengguna(c);
        if (t == null) throw new Exception("Belum masuk.");
        JSONArray ada = new JSONArray(http(c, "GET", "/rest/v1/profiles?select=id&username=eq." + Uri.encode(username)
                + "&id=neq." + Uri.encode(id), null, t, null));
        if (ada.length() > 0) throw new Exception("Username sudah dipakai.");
        http(c, "POST", "/rest/v1/profiles?on_conflict=id",
                new JSONObject().put("id", id).put("username", username).put("display_name", nama), t,
                "resolution=merge-duplicates,return=minimal");
    }

    /* Buat baris profiles bila belum ada (setara ensureProfile di web). Gagal tidak membatalkan login. */
    private static void sinkronProfil(Context c) {
        try {
            if (profil(c) != null) return;
            JSONObject u = sesi(c).optJSONObject("user");
            JSONObject m = u.optJSONObject("user_metadata");
            if (m == null) m = new JSONObject();
            String asal = m.optString("username", m.optString("full_name", u.optString("email").split("@")[0]));
            String un = asal.toLowerCase().replaceAll("[^a-z0-9_.]", "");
            if (un.length() > 20) un = un.substring(0, 20);
            if (un.length() < 3) un = (un + "user").substring(0, 3);
            ubahProfil(c, un, m.optString("display_name", m.optString("full_name", un)));
        } catch (Exception e) { android.util.Log.w("Rixalys", "sinkron profil: " + e.getMessage()); }
    }

    /* Baca tabel milik pengguna yang sedang masuk. */
    static String rpc(Context c, String fn, JSONObject a) throws Exception {
        String t = token(c);
        if (t == null) throw new Exception("Belum masuk.");
        return http(c, "POST", "/rest/v1/rpc/" + fn, a, t, null);
    }

    static void tulis(Context c, String cara, String path, JSONObject badan) throws Exception {
        String t = token(c);
        if (t == null) throw new Exception("Belum masuk.");
        http(c, cara, path, badan, t, "return=minimal");
    }

    static JSONArray ambil(Context c, String path) throws Exception {
        String t = token(c);
        if (t == null) throw new Exception("Belum masuk.");
        return new JSONArray(http(c, "GET", path, null, t, null));
    }

    static JSONObject bioFoto(Context c) throws Exception {
        String id = idPengguna(c);
        if (id == null) throw new Exception("Belum masuk.");
        JSONArray a = ambil(c, "/rest/v1/user_avatars?select=avatar,bio&user_id=eq." + Uri.encode(id));
        return a.length() == 0 ? new JSONObject() : a.getJSONObject(0);
    }

    static void simpanBio(Context c, String bio) throws Exception {
        String t = token(c);
        if (t == null) throw new Exception("Belum masuk.");
        http(c, "POST", "/rest/v1/rpc/rx_bio_save", new JSONObject().put("p_bio", bio), t, null);
    }

    static JSONArray peringkat(Context c) throws Exception {
        String t = token(c);
        if (t == null) throw new Exception("Masuk untuk melihat leaderboard.");
        String path = "/rest/v1/profiles?limit=50&select=id,username,display_name,reputation";
        try { return new JSONArray(http(c, "GET", path + ",xp&order=xp.desc", null, t, null)); }
        catch (Ditolak e) { return new JSONArray(http(c, "GET", path + "&order=reputation.desc", null, t, null)); }
    }

    /* Rumus level sama dengan RT.xp.levelOf di js/fitur.js: {level, xp dalam level, xp dibutuhkan} */
    static int[] level(int xp) {
        int l = 1, butuh = 80, akum = 0;
        while (xp >= akum + butuh) {
            akum += butuh;
            l++;
            butuh = (int) Math.round(butuh * 1.25);
        }
        return new int[]{l, xp - akum, butuh};
    }

    /* ---------- jembatan sesi dengan bagian yang masih WebView ---------- */
    private static final String KUNCI_WEB = "sb-wgmblihbgvxyobxtdvxa-auth-token";

    /* Skrip untuk menyamakan sesi web dengan native: yang lebih baru (expires_at) menang. */
    static String skripSamakan(Context c) {
        JSONObject s = sesi(c);
        String k = JSONObject.quote(KUNCI_WEB);
        if (s == null) {
            if (!mintaKeluarWeb(c)) return null;
            return "(function(){try{localStorage.removeItem(" + k + ");if(!window.RYNTAX_SUPABASE)return 'wait';"
                    + "window.RYNTAX_SUPABASE.auth.signOut({scope:'local'});return 'keluar'}catch(e){return 'wait'}})()";
        }
        return "(function(){try{var n=" + s + ",w=JSON.parse(localStorage.getItem(" + k + ")||'null');"
                + "if(w&&w.expires_at>=n.expires_at)return;localStorage.setItem(" + k + ",JSON.stringify(n));"
                + "if(window.RYNTAX_SUPABASE)window.RYNTAX_SUPABASE.auth.setSession({access_token:n.access_token,refresh_token:n.refresh_token})}catch(e){}})()";
    }

    static String skripBacaWeb() {
        return "(function(){try{return localStorage.getItem(" + JSONObject.quote(KUNCI_WEB) + ")||''}catch(e){return null}})()";
    }

    /* nilai = hasil evaluateJavascript dari skripBacaWeb (string ber-kutip JSON) */
    static void terimaDariWeb(Context c, String nilai) {
        try {
            if (nilai == null || nilai.equals("null")) return;
            String teks = new JSONArray("[" + nilai + "]").getString(0);
            if (teks.isEmpty()) {
                /* web pernah punya sesi ini lalu hilang = pengguna keluar di web */
                if (simpanan(c).getBoolean("tersambung", false)) hapusSesi(c);
                return;
            }
            JSONObject w = new JSONObject(teks), n = sesi(c);
            if (mintaKeluarWeb(c)) return;
            if (n == null || w.optLong("expires_at") >= n.optLong("expires_at")) simpanSesi(c, w);
            simpanan(c).edit().putBoolean("tersambung", true).apply();
        } catch (Exception e) { /* halaman bukan situs Rixalys */ }
    }
}
