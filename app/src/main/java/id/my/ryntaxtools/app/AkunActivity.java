package id.my.ryntaxtools.app;

import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.widget.*;

import org.json.JSONObject;

/* Profil dan login native. Juga penerima deep link login Google. */
public class AkunActivity extends LayarRx {
    private static final int SANDI = InputType.TYPE_TEXT_VARIATION_PASSWORD;
    private static final int EMAIL = InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS;
    private boolean sibuk;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        siapkan();
        if (!terimaTautan(getIntent())) tampil();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        terimaTautan(i);
    }

    private boolean terimaTautan(Intent i) {
        final Uri u = i == null ? null : i.getData();
        if (u == null) return false;
        i.setData(null);
        if (!RxSupabase.menungguGoogle(this)) { /* login dimulai dari web: teruskan */
            startActivity(new Intent(this, MainActivity.class).setData(u));
            finish();
            return true;
        }
        bersihkan();
        teks("Menyelesaikan login Google…", 16, 0xFFA8ACB1, false);
        kerja(() -> { RxSupabase.selesaiGoogle(this, u); return true; }, ok -> tampil(), this::tampil);
        return true;
    }

    private void tampil() {
        if (RxSupabase.sesi(this) == null) formMasuk();
        else profil();
    }

    private interface Lanjut<T> { void ok(T v); }

    /* Jalankan di latar; cegah tombol ditekan dua kali. */
    private <T> void kerja(RxSupabase.Tugas<T> t, Lanjut<T> ok, Runnable gagal) {
        if (sibuk) return;
        sibuk = true;
        RxSupabase.jalankan(t, (v, g) -> {
            sibuk = false;
            if (isFinishing() || isDestroyed()) return;
            if (g == null) ok.ok(v);
            else {
                pesan(g);
                if (gagal != null) gagal.run();
            }
        });
    }

    private void formMasuk() {
        bersihkan();
        teks("Masuk", 30, 0xFFF6F6F7, true);
        teks("Akun RyntaxTools yang sama dengan versi web.", 14, 0xFFA8ACB1, false);
        final EditText email = isian("Email", EMAIL), sandi = isian("Kata sandi", SANDI);
        tombol("Masuk", v -> {
            final String e = nilai(email).toLowerCase(), s = sandi.getText().toString();
            if (e.isEmpty() || s.isEmpty()) { pesan("Isi email dan kata sandi."); return; }
            kerja(() -> { RxSupabase.masuk(this, e, s); return true; }, ok -> tampil(), null);
        });
        tombol("Lanjutkan dengan Google", v -> {
            try { startActivity(new Intent(Intent.ACTION_VIEW, RxSupabase.urlGoogle(this))); }
            catch (Exception x) { RxSupabase.batalGoogle(this); pesan("Tidak bisa membuka browser."); }
        });
        tautan("Belum punya akun? Daftar", v -> formDaftar());
        tautan("Lupa kata sandi?", v -> {
            final String e = nilai(email).toLowerCase();
            if (e.isEmpty()) { pesan("Isi email dulu."); return; }
            kerja(() -> { RxSupabase.lupaSandi(this, e); return true; },
                    ok -> pesan("Tautan atur ulang dikirim ke " + e), null);
        });
    }

    private void formDaftar() {
        bersihkan();
        teks("Daftar", 30, 0xFFF6F6F7, true);
        final EditText user = isian("Username", 0), nama = isian("Nama tampilan", 0), email = isian("Email Gmail", EMAIL),
                sandi = isian("Kata sandi (tepat 8 karakter)", SANDI), ulang = isian("Ulangi kata sandi", SANDI);
        tombol("Buat akun", v -> {
            final String u = nilai(user).toLowerCase().replaceFirst("^@", ""), e = nilai(email).toLowerCase(),
                    s = sandi.getText().toString(), n = nilai(nama).isEmpty() ? u : nilai(nama);
            /* aturan sama dengan auth.register di web */
            if (!u.matches("[a-z0-9_.]{3,20}")) { pesan("Username 3-20 karakter: huruf kecil, angka, titik, garis bawah."); return; }
            if (!e.matches("[a-z0-9._%+\\-]+@(gmail|googlemail)\\.com")) { pesan("Gunakan alamat Gmail yang valid."); return; }
            if (s.length() != 8) { pesan("Kata sandi harus tepat 8 karakter."); return; }
            if (!s.equals(ulang.getText().toString())) { pesan("Konfirmasi kata sandi tidak sama."); return; }
            kerja(() -> RxSupabase.daftar(this, u, n, e, s), perluKode -> {
                if (perluKode) formKode(e);
                else tampil();
            }, null);
        });
        tautan("Sudah punya akun? Masuk", v -> formMasuk());
    }

    private void formKode(final String email) {
        bersihkan();
        teks("Verifikasi email", 26, 0xFFF6F6F7, true);
        teks("Masukkan kode yang dikirim ke " + email, 14, 0xFFA8ACB1, false);
        final EditText kode = isian("Kode verifikasi", 0);
        tombol("Verifikasi", v -> kerja(() -> { RxSupabase.verifikasi(this, email, nilai(kode)); return true; },
                ok -> tampil(), null));
        tautan("Kirim ulang kode", v -> kerja(() -> { RxSupabase.kirimUlang(this, email); return true; },
                ok -> pesan("Kode dikirim ulang."), null));
        tautan("Kembali", v -> formMasuk());
    }

    private void profil() {
        bersihkan();
        teks("Profil", 30, 0xFFF6F6F7, true);
        final TextView status = teks("Memuat…", 14, 0xFFA8ACB1, false);
        RxSupabase.jalankan(() -> RxSupabase.profil(this), (p, g) -> {
            if (isFinishing() || isDestroyed() || status.getParent() == null) return;
            if (RxSupabase.sesi(this) == null) { formMasuk(); return; }
            if (g != null) { status.setText(g); tombol("Coba lagi", v -> profil()); tombolKeluar(); return; }
            isiProfil(p == null ? new JSONObject() : p, status);
        });
    }

    private void isiProfil(JSONObject p, TextView status) {
        int xp = p.has("xp") ? p.optInt("xp") : p.optInt("reputation");
        int[] l = RxSupabase.level(xp);
        status.setText(RxSupabase.email(this));
        teks("Level " + l[0], 24, 0xFFF6F6F7, true);
        ProgressBar bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(l[2]);
        bar.setProgress(l[1]);
        isi.addView(bar, new LinearLayout.LayoutParams(-1, -2));
        teks(l[1] + " / " + l[2] + " XP ke level " + (l[0] + 1), 13, 0xFFA8ACB1, false);
        final EditText nama = isian("Nama tampilan", 0), user = isian("Username", 0);
        nama.setText(p.optString("display_name"));
        user.setText(p.optString("username"));
        tombol("Simpan", v -> {
            final String u = nilai(user).toLowerCase(), n = nilai(nama);
            if (!u.matches("[a-z0-9_.]{3,20}") || n.isEmpty()) { pesan("Periksa nama dan username."); return; }
            kerja(() -> { RxSupabase.ubahProfil(this, u, n); return true; }, ok -> pesan("Profil disimpan."), null);
        });
        bioDanFoto();
        tombol("Leaderboard", v -> startActivity(new Intent(this, PeringkatActivity.class)));
        tautan("Ganti foto, bingkai, koin, dan pengaturan lain (versi web)", v ->
                startActivity(new Intent(this, MainActivity.class).putExtra("rx_page", "me")));
        tombolKeluar();
    }

    /* Tombol simpan bio baru muncul setelah bio lama berhasil dimuat, agar tidak tertimpa kosong. */
    private void bioDanFoto() {
        final TextView info = teks("Memuat bio…", 13, 0xFFA8ACB1, false);
        final android.view.ViewGroup wadah = (android.view.ViewGroup) info.getParent();
        final android.widget.LinearLayout kotak = new android.widget.LinearLayout(this);
        kotak.setOrientation(android.widget.LinearLayout.VERTICAL);
        wadah.addView(kotak);
        RxSupabase.jalankan(() -> RxSupabase.bioFoto(this), (d, g) -> {
            if (isFinishing() || isDestroyed() || kotak.getParent() == null) return;
            if (g != null || d == null) { info.setText("Bio tidak dapat dimuat: " + g); return; }
            info.setText("Bio (maks 160 karakter)");
            android.graphics.Bitmap foto = dariDataUrl(d.optString("avatar"));
            if (foto != null) {
                android.widget.ImageView gambar = new android.widget.ImageView(this);
                gambar.setImageBitmap(foto);
                gambar.setContentDescription("Foto profil");
                int s = Math.round(96 * getResources().getDisplayMetrics().density);
                kotak.addView(gambar, new android.widget.LinearLayout.LayoutParams(s, s));
            }
            final EditText bio = new EditText(this);
            bio.setTextColor(0xFFF6F6F7);
            bio.setHint("Ceritakan sedikit tentang dirimu…");
            bio.setHintTextColor(0xFFA8ACB1);
            bio.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(160)});
            bio.setText(d.isNull("bio") ? "" : d.optString("bio"));
            kotak.addView(bio);
            android.widget.Button simpan = new android.widget.Button(this);
            simpan.setText("Simpan bio");
            simpan.setAllCaps(false);
            simpan.setOnClickListener(v -> {
                final String isiBio = bio.getText().toString().trim();
                kerja(() -> { RxSupabase.simpanBio(this, isiBio); return true; }, ok -> pesan("Bio disimpan."), null);
            });
            kotak.addView(simpan);
        });
    }

    /* Hanya foto berformat data URL; diperkecil agar hemat memori. */
    private static android.graphics.Bitmap dariDataUrl(String url) {
        int koma = url.indexOf(',');
        if (!url.startsWith("data:image/") || koma < 0) return null;
        try {
            byte[] b = android.util.Base64.decode(url.substring(koma + 1), android.util.Base64.DEFAULT);
            android.graphics.BitmapFactory.Options o = new android.graphics.BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            android.graphics.BitmapFactory.decodeByteArray(b, 0, b.length, o);
            o.inSampleSize = Math.max(1, Math.max(o.outWidth, o.outHeight) / 256);
            o.inJustDecodeBounds = false;
            return android.graphics.BitmapFactory.decodeByteArray(b, 0, b.length, o);
        } catch (IllegalArgumentException e) { return null; }
    }

    private void tombolKeluar() {
        tautan("Keluar", v -> new AlertDialog.Builder(this)
                .setTitle("Keluar dari akun?")
                .setNegativeButton("Batal", null)
                .setPositiveButton("Ya, keluar", (d, w) ->
                        kerja(() -> { RxSupabase.keluar(this); return true; }, ok -> formMasuk(), null))
                .show());
    }
}
