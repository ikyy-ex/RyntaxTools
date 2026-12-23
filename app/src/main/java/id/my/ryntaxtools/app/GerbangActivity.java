package id.my.ryntaxtools.app;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.InputFilter;
import android.text.InputType;
import android.view.*;
import android.view.animation.LinearInterpolator;
import android.widget.*;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;

/* Layar pembuka (rx-gate.js), form masuk (supabase-auth.js) dan sambutan, versi native. */
public class GerbangActivity extends Activity {
    static boolean lewati;               /* sama seperti sessionStorage: berlaku selama proses hidup */
    private static final int PUTIH = 0xFFF4F5F7, GELAP = 0xFF0E0F14, KARTU = 0xFF14151A, REDUP = 0xFF9A9CA6, GARIS = 0x24FFFFFF;
    private final List<ValueAnimator> anim = new ArrayList<>();
    private boolean sibuk, diForm, disambut;
    private String mode = "login", emailKode = "";
    private LinearLayout lembar;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (getIntent().getBooleanExtra("form", false)) form("login"); else gerbang();
        if (b == null && getIntent().getBooleanExtra("splash", false)) RxSplash.show(this);
    }

    @Override protected void onResume() {
        super.onResume();
        if (!disambut && RxSupabase.sesi(this) != null) sambutan(false); /* kembali dari login Google */
    }

    @Override protected void onDestroy() { hentikan(); super.onDestroy(); }

    @Override public void onBackPressed() {
        if (disambut) finish();
        else if (diForm && !getIntent().getBooleanExtra("form", false)) gerbang();
        else if (diForm) finish();
        else finishAffinity();
    }

    private void gerbang() {
        diForm = false;
        LinearLayout r = kolom();
        r.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0xFF161616, 0xFF0A0A0A, 0xFF000000}));
        r.setPadding(dp(20), 0, dp(20), dp(20));
        LinearLayout hero = kolom();
        hero.setGravity(Gravity.CENTER);
        hero.addView(logo(), new LinearLayout.LayoutParams(dp(104), dp(104)));
        TextView nama = teks(hero, "RYNTAXTools", 24, -1);
        nama.setTypeface(Typeface.DEFAULT_BOLD);
        nama.setGravity(Gravity.CENTER);
        TextView sub = teks(hero, "EXPLORE • CREATE • PLAY", 11, 0xFF8F9399);
        sub.setLetterSpacing(.24f);
        sub.setGravity(Gravity.CENTER);
        r.addView(hero, new LinearLayout.LayoutParams(-1, 0, 1));
        tombol(r, "Masuk dengan Gmail", true, v -> form("gmail"));
        TextView skip = tautan(r, "Lewati", v -> { lewati = true; finish(); });
        skip.setTextColor(-1);
        pasang(r);
        muncul(r, 0);
    }

    private void form(String m) {
        diForm = true;
        mode = m;
        ScrollView s = new ScrollView(this);
        s.setFillViewport(true);
        s.setBackgroundColor(GELAP);
        LinearLayout r = kolom();
        r.setGravity(Gravity.CENTER_VERTICAL);
        r.setPadding(dp(10), dp(16), dp(10), dp(16));
        LinearLayout merek = new LinearLayout(this);
        merek.setGravity(Gravity.CENTER);
        merek.addView(logo(), new LinearLayout.LayoutParams(dp(34), dp(34)));
        TextView n = teks(merek, "  RyntaxTools", 21, -1);
        n.setTypeface(Typeface.create(Typeface.SERIF, Typeface.BOLD_ITALIC));
        r.addView(merek);
        TextView judul = teks(r, "", 32, -1), ket = teks(r, "", 14, REDUP);
        judul.setTypeface(Typeface.create(Typeface.SERIF, Typeface.BOLD_ITALIC));
        judul.setGravity(Gravity.CENTER);
        ket.setGravity(Gravity.CENTER);
        ket.setPadding(dp(24), dp(8), dp(24), dp(20));
        lembar = kolom();
        lembar.setBackground(kotak(KARTU, 0x38FFFFFF, 30));
        lembar.setPadding(dp(18), dp(20), dp(18), dp(12));
        r.addView(lembar);
        s.addView(r);
        pasang(s);
        isiForm(judul, ket);
        muncul(merek, 0);
        muncul(judul, 80);
        muncul(lembar, 100);
    }

    private void isiForm(TextView judul, TextView ket) {
        lembar.removeAllViews();
        final boolean tab = mode.equals("login") || mode.equals("register");
        judul.setText(mode.equals("login") ? "Selamat datang kembali." : mode.equals("register") ? "Buat akunmu."
                : mode.equals("gmail") ? "Masuk dengan Gmail" : mode.equals("reset") ? "Lupa sandi?" : "Verifikasi email.");
        ket.setText(mode.equals("login") ? "Lanjutkan dari tempat terakhirmu — tools favoritmu sudah menunggu."
                : mode.equals("register") ? "Gabung sekarang dan buka semua tools, game, dan AI."
                : mode.equals("gmail") ? "Kami kirim kode verifikasi ke Gmail kamu"
                : mode.equals("reset") ? "Kami kirim tautan atur ulang ke email akunmu" : "Masukkan kode yang kami kirim ke " + emailKode);
        if (tab) tab(judul, ket);
        if (mode.equals("login")) {
            final EditText e = isian("Alamat email", 32), p = isian("Kata sandi", 128);
            tautan(lembar, "Lupa sandi?", v -> ganti("reset", judul, ket));
            utama("Masuk", () -> {
                final String em = email(e), sd = p.getText().toString();
                if (!em.matches("\\S+@\\S+\\.\\S+")) { salah(e, "Alamat email tidak valid."); return; }
                if (sd.isEmpty()) { salah(p, "Masukkan kata sandi."); return; }
                kerja(() -> { RxSupabase.masuk(this, em, sd); return true; }, () -> sambutan(false));
            });
        } else if (mode.equals("register")) {
            final EditText n = isian("Nama lengkap", 0), u = isian("Username", 0), e = isian("Alamat Gmail", 32),
                    p = isian("Sandi (8 karakter)", 128), p2 = isian("Ulangi sandi", 128);
            final CheckBox setuju = new CheckBox(this);
            setuju.setText("Saya setuju dengan Syarat & Kebijakan Privasi");
            setuju.setTextColor(REDUP);
            lembar.addView(setuju);
            utama("Buat Akun", () -> {
                final String nm = n.getText().toString().trim(), us = u.getText().toString().trim().toLowerCase().replaceFirst("^@", ""),
                        em = email(e), sd = p.getText().toString();
                if (nm.isEmpty()) { salah(n, "Masukkan nama lengkap."); return; }
                if (!us.matches("[a-z0-9_.]{3,20}")) { salah(u, "3-20 karakter: huruf kecil, angka, titik, atau _."); return; }
                if (!gmail(em)) { salah(e, "Gunakan alamat Gmail yang valid."); return; }
                if (sd.length() != 8) { salah(p, "Sandi harus tepat 8 karakter."); return; }
                if (!sd.equals(p2.getText().toString())) { salah(p2, "Konfirmasi sandi tidak sama."); return; }
                if (!setuju.isChecked()) { pesan("Centang persetujuan untuk melanjutkan."); return; }
                final boolean[] perlu = new boolean[1];
                kerja(() -> { perlu[0] = RxSupabase.daftar(this, us, nm, em, sd); return true; }, () -> {
                    if (perlu[0]) { emailKode = em; ganti("sverif", judul, ket); } else sambutan(true);
                });
            });
        } else if (mode.equals("gmail") || mode.equals("reset")) {
            final boolean reset = mode.equals("reset");
            final EditText e = isian(reset ? "Email akun" : "Alamat Gmail", 32);
            utama(reset ? "Kirim tautan reset" : "Kirim kode ke Gmail", () -> {
                final String em = email(e);
                if (reset ? !em.matches("\\S+@\\S+\\.\\S+") : !gmail(em)) { salah(e, "Alamat email tidak valid."); return; }
                kerja(() -> { if (reset) RxSupabase.lupaSandi(this, em); else RxSupabase.kirimKode(this, em); return true; }, () -> {
                    if (reset) pesan("Tautan atur ulang dikirim ke " + em);
                    else { emailKode = em; ganti("otp", judul, ket); }
                });
            });
            tautan(lembar, "Kembali ke Masuk", v -> ganti("login", judul, ket));
        } else {
            final boolean daftar = mode.equals("sverif");
            final EditText k = isian("Kode verifikasi", 2);
            k.setFilters(new InputFilter[]{new InputFilter.LengthFilter(6)});
            utama("Verifikasi & lanjutkan", () -> {
                final String kode = k.getText().toString().trim();
                if (!kode.matches("\\d{6}")) { salah(k, "Masukkan kode 6 angka dari Gmail."); return; }
                kerja(() -> { if (daftar) RxSupabase.verifikasi(this, emailKode, kode); else RxSupabase.masukKode(this, emailKode, kode); return true; },
                        () -> sambutan(daftar));
            });
            tautan(lembar, "Kirim ulang kode", v -> kerja(() -> { if (daftar) RxSupabase.kirimUlang(this, emailKode); else RxSupabase.kirimKode(this, emailKode); return true; },
                    () -> pesan("Kode dikirim ulang.")));
            tautan(lembar, "Ganti email", v -> ganti(daftar ? "register" : "gmail", judul, ket));
        }
        if (tab) {
            TextView atau = teks(lembar, "atau lanjutkan dengan", 12, REDUP);
            atau.setGravity(Gravity.CENTER);
            atau.setPadding(0, dp(14), 0, dp(4));
            tombol(lembar, "✉  Masuk dengan kode OTP", false, v -> ganti("gmail", judul, ket));
            tautan(lembar, "Lanjutkan dengan Google", v -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, RxSupabase.urlGoogle(this))); }
                catch (Exception x) { RxSupabase.batalGoogle(this); pesan("Tidak bisa membuka browser."); }
            });
        }
    }

    private void ganti(String m, TextView judul, TextView ket) {
        if (sibuk) return;
        mode = m;
        isiForm(judul, ket);
        muncul(judul, 0);
        muncul(ket, 0);
        muncul(lembar, 0);
    }

    private void tab(TextView judul, TextView ket) {
        final boolean daftar = mode.equals("register");
        FrameLayout f = new FrameLayout(this);
        f.setBackground(kotak(KARTU, GARIS, 17));
        f.setPadding(dp(5), dp(5), dp(5), dp(5));
        final View pil = new View(this);
        pil.setBackground(kotak(0xFF2A2B33, GARIS, 13));
        f.addView(pil, new FrameLayout.LayoutParams(0, dp(40)));
        LinearLayout baris = new LinearLayout(this);
        for (String[] t : new String[][]{{"login", "Masuk"}, {"register", "Daftar"}}) {
            TextView x = teks(baris, t[1], 14, t[0].equals(mode) ? -1 : REDUP);
            x.setGravity(Gravity.CENTER);
            x.setLayoutParams(new LinearLayout.LayoutParams(0, dp(40), 1));
            x.setOnClickListener(v -> { if (!mode.equals(t[0])) ganti(t[0], judul, ket); });
        }
        f.addView(baris);
        lembar.addView(f);
        f.post(() -> {
            int w = (f.getWidth() - dp(10)) / 2;
            pil.getLayoutParams().width = w;
            pil.requestLayout();
            pil.setTranslationX(daftar ? 0 : w);
            pil.animate().translationX(daftar ? w : 0).setDuration(420).setInterpolator(RxUi.PEGAS);
        });
    }

    private void sambutan(boolean baru) {
        if (disambut) return;
        disambut = true;
        hentikan();
        FrameLayout r = new FrameLayout(this);
        r.setBackgroundColor(GELAP);
        LinearLayout kolase = new LinearLayout(this);
        String[][] nama = {{"Downloader", "Ryntax AI", "Games", "Music"}, {"Tools Center", "Komunitas", "Ryntax Cloud", "Toko Koin"},
                {"Get Code HTML", "QR Code", "Favorit", "Riwayat"}};
        for (int c = 0; c < 3; c++) {
            final LinearLayout k = kolom();
            for (int ulang = 0; ulang < 4; ulang++) for (int i = 0; i < 4; i++) {
                TextView t = new TextView(this);
                t.setText(nama[c][i]);
                t.setTextColor(-1);
                t.setTypeface(Typeface.DEFAULT_BOLD);
                t.setGravity(Gravity.BOTTOM);
                t.setPadding(dp(12), dp(12), dp(12), dp(12));
                t.setBackground(kotak(0xFF1B1C22 + (i * 0x050505), GARIS, 18));
                LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, dp(120 + ((i + c) % 3) * 22));
                p.setMargins(dp(5), dp(5), dp(5), dp(5));
                k.addView(t, p);
            }
            kolase.addView(k, new LinearLayout.LayoutParams(0, -2, 1));
            final boolean turun = c == 1;
            k.post(() -> {
                if (!disambut || isDestroyed()) return;
                final float satu = k.getChildAt(4).getTop() - k.getChildAt(0).getTop();
                ValueAnimator a = ValueAnimator.ofFloat(0, 1);
                a.setDuration(16000);
                a.setRepeatCount(ValueAnimator.INFINITE);
                a.setInterpolator(new LinearInterpolator());
                a.addUpdateListener(x -> { float f = (float) x.getAnimatedValue(); k.setTranslationY(-satu * (turun ? 1 - f : f)); });
                a.start();
                anim.add(a);
            });
        }
        /* UNSPECIFIED: kolom boleh lebih tinggi dari layar */
        ScrollView wadah = new ScrollView(this);
        wadah.setVerticalScrollBarEnabled(false);
        wadah.setOnTouchListener((v, e) -> true);
        wadah.addView(kolase);
        r.addView(wadah);
        View bayang = new View(this);
        bayang.setBackground(new GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, new int[]{GELAP, 0xF20E0F14, 0x330E0F14}));
        r.addView(bayang);
        LinearLayout b = kolom();
        b.setPadding(dp(24), 0, dp(24), dp(24));
        teks(b, baru ? "✓  Akun berhasil dibuat" : "✓  Berhasil masuk", 13, 0xFFC9CCD4);
        TextView h = teks(b, "Semua tools.\nSiap dipakai.", 34, -1);
        h.setTypeface(Typeface.DEFAULT_BOLD);
        final TextView halo = teks(b, "Halo! Downloader, AI, game, musik, dan komunitas ada dalam satu tempat.", 14, REDUP);
        tombol(b, "Mulai Sekarang  →", true, v -> finish());
        teks(b, "Tools · Game · Ryntax AI · Komunitas", 12, REDUP).setGravity(Gravity.CENTER);
        r.addView(b, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        pasang(r);
        muncul(b, 120);
        RxSupabase.jalankan(() -> RxSupabase.profil(this), (p, g) -> {
            if (isDestroyed() || p == null) return;
            String n = p.isNull("display_name") ? p.optString("username") : p.optString("display_name");
            if (!n.trim().isEmpty()) halo.setText("Halo, " + n.trim().split("\\s+")[0] + "! Downloader, AI, game, musik, dan komunitas ada dalam satu tempat — tinggal pilih dan mulai.");
        });
    }

    /* ---------- alat bantu ---------- */
    private void hentikan() { for (ValueAnimator a : anim) a.cancel(); anim.clear(); }

    private void kerja(RxSupabase.Tugas<Boolean> t, Runnable ok) {
        if (sibuk) return;
        sibuk = true;
        lembar.animate().alpha(.55f).setDuration(150);
        RxSupabase.jalankan(t, (v, g) -> {
            sibuk = false;
            if (isDestroyed()) return;
            lembar.animate().alpha(1).setDuration(150);
            if (g == null) ok.run(); else { pesan(g); goyang(lembar); }
        });
    }

    private void pasang(View v) {
        v.setFitsSystemWindows(true);
        setContentView(v);
    }

    private int dp(int n) { return Math.round(RxUi.dp(this, n)); }
    private void pesan(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }
    private static String email(EditText e) { return e.getText().toString().trim().toLowerCase(); }
    private static boolean gmail(String e) { return e.matches("[a-z0-9._%+\\-]+@(gmail|googlemail)\\.com"); }
    private void goyang(View v) { v.setTranslationX(dp(6)); v.animate().translationX(0).setDuration(420).setInterpolator(RxUi.PEGAS); }
    private void salah(EditText e, String s) { e.setError(s); e.requestFocus(); goyang(e); }

    private void muncul(View v, int tunda) {
        v.setAlpha(0);
        v.setTranslationY(dp(18));
        v.animate().alpha(1).translationY(0).setStartDelay(tunda).setDuration(460).setInterpolator(RxUi.HALUS);
    }

    private LinearLayout kolom() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    private ImageView logo() {
        ImageView i = new ImageView(this);
        i.setImageResource(R.drawable.rx_logo_mark);
        return i;
    }

    private GradientDrawable kotak(int isi, int garis, int radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(isi);
        d.setStroke(dp(1), garis);
        d.setCornerRadius(dp(radius));
        return d;
    }

    private TextView teks(ViewGroup ke, String s, int sp, int warna) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(warna);
        t.setPadding(0, dp(4), 0, dp(4));
        ke.addView(t);
        return t;
    }

    private TextView tautan(ViewGroup ke, String s, View.OnClickListener k) {
        TextView t = teks(ke, s, 14, 0xFFC9CCD4);
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, dp(12), 0, dp(12));
        t.setOnClickListener(k);
        return t;
    }

    private void tombol(ViewGroup ke, String s, boolean putih, View.OnClickListener k) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(15);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.CENTER);
        t.setTextColor(putih ? GELAP : -1);
        t.setBackground(kotak(putih ? PUTIH : 0x0FFFFFFF, putih ? PUTIH : 0x38FFFFFF, 26));
        t.setOnClickListener(k);
        RxUi.efekTekan(t, .97f);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, dp(52));
        p.topMargin = dp(10);
        ke.addView(t, p);
    }

    private void utama(String s, Runnable r) { tombol(lembar, s, true, v -> r.run()); }

    private EditText isian(String hint, int jenis) {
        EditText e = new EditText(this);
        e.setHint(hint);
        e.setSingleLine();
        e.setInputType(jenis == 2 ? InputType.TYPE_CLASS_NUMBER : InputType.TYPE_CLASS_TEXT | jenis);
        e.setTextColor(-1);
        e.setHintTextColor(0xFF6B6D77);
        e.setTextSize(15);
        e.setBackground(kotak(KARTU, GARIS, 14));
        e.setPadding(dp(16), dp(14), dp(16), dp(14));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
        p.topMargin = dp(10);
        lembar.addView(e, p);
        return e;
    }
}
