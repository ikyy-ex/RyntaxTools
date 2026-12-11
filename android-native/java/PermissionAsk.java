package id.my.ryntaxtools.app;

import android.Manifest;
import android.app.Activity;
import android.app.Dialog;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.provider.Settings;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.StyleSpan;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Meminta izin setelah pengguna masuk dan berada di Beranda, supaya pengguna tidak perlu mencarinya di pengaturan musik.
 * 1) Notifikasi (Android 13+): dialog izin bawaan Android.
 * 2) Tampil di atas aplikasi lain (Dynamic Island): Android tidak punya dialog bawaan untuk izin ini,
 *    jadi dipakai dialog sendiri yang tombolnya langsung membuka halaman pengaturannya.
 */
final class PermissionAsk {
    static final int REQ_NOTIF = 7701;
    private static final String PREF = "rx_ask";
    private static boolean started = false; /* sekali per aplikasi dibuka */
    private static Dialog dialog;

    private PermissionAsk() { }

    static void start(Activity a) {
        if (started) return;
        started = true;
        if (Build.VERSION.SDK_INT >= 33 && a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            a.requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, REQ_NOTIF);
        } else {
            overlay(a, false);
        }
    }

    /** force=true: diminta pengguna sendiri (menyalakan Dynamic Island), abaikan pilihan "Jangan izinkan". */
    static void overlay(final Activity a, boolean force) {
        if (a.isFinishing() || IslandOverlay.canDraw(a)) return;
        if (dialog != null && dialog.isShowing()) return;
        final SharedPreferences p = a.getSharedPreferences(PREF, Context.MODE_PRIVATE);
        if (!force && p.getBoolean("overlayNever", false)) return;

        final Dialog d = new Dialog(a);
        dialog = d;
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);

        LinearLayout box = new LinearLayout(a);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(dp(a, 20), dp(a, 28), dp(a, 20), dp(a, 12));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0xFF222629);
        bg.setCornerRadius(dp(a, 30));
        box.setBackground(bg);

        ImageView icon = new ImageView(a);
        try { icon.setImageDrawable(a.getPackageManager().getApplicationIcon(a.getPackageName())); } catch (Exception e) { /* tanpa ikon */ }
        box.addView(icon, new LinearLayout.LayoutParams(dp(a, 34), dp(a, 34)));

        String name = "RyntaxTools";
        SpannableString q = new SpannableString("Izinkan " + name + " tampil di atas aplikasi lain?");
        q.setSpan(new StyleSpan(Typeface.BOLD), 8, 8 + name.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        TextView title = text(a, q, 17, 0xFFEDEDED);
        title.setPadding(0, dp(a, 18), 0, 0);
        box.addView(title);
        TextView note = text(a, "Untuk Dynamic Island musik. Di halaman berikutnya, aktifkan RyntaxTools lalu kembali.", 13, 0xFFA8A8A8);
        note.setPadding(0, dp(a, 8), 0, dp(a, 16));
        box.addView(note);

        box.addView(button(a, "Izinkan", new Runnable() { @Override public void run() {
            d.dismiss();
            p.edit().putBoolean("overlayNever", false).apply();
            IslandOverlay.openPermission(a);
        } }));
        box.addView(button(a, "Nanti saja", new Runnable() { @Override public void run() { d.dismiss(); } }));
        box.addView(button(a, "Jangan izinkan", new Runnable() { @Override public void run() {
            d.dismiss();
            p.edit().putBoolean("overlayNever", true).apply();
        } }));

        d.setContentView(box);
        d.show();
        Window w = d.getWindow();
        if (w != null) {
            w.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
            int screen = a.getResources().getDisplayMetrics().widthPixels;
            w.setLayout(Math.min(Math.round(screen * .78f), dp(a, 420)), LinearLayout.LayoutParams.WRAP_CONTENT);
        }
    }

    private static TextView text(Context c, CharSequence s, float sp, int color) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        return t;
    }

    private static View button(Context c, String label, final Runnable r) {
        TextView b = text(c, label, 17, 0xFFFFFFFF);
        b.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        b.setMinHeight(dp(c, 52));
        TypedValue tv = new TypedValue();
        c.getTheme().resolveAttribute(android.R.attr.selectableItemBackground, tv, true);
        b.setBackgroundResource(tv.resourceId);
        b.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { r.run(); } });
        b.setLayoutParams(new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        return b;
    }

    /** Izin Aksesibilitas, dengan penjelasan lebih dulu. force=true: diminta pengguna sendiri. */
    static void accessibility(final Activity a, boolean force) {
        if (a.isFinishing() || RxIslandService.inst != null) return;
        if (dialog != null && dialog.isShowing()) return;
        final SharedPreferences p = a.getSharedPreferences(PREF, Context.MODE_PRIVATE);
        if (!force && p.getBoolean("a11yNever", false)) return;

        final Dialog d = new Dialog(a);
        dialog = d;
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);
        LinearLayout box = new LinearLayout(a);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(a, 20), dp(a, 24), dp(a, 20), dp(a, 12));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0xFF222629);
        bg.setCornerRadius(dp(a, 30));
        box.setBackground(bg);
        box.addView(text(a, "Aktifkan Dynamic Island?", 17, 0xFFEDEDED));
        TextView note = text(a, "RyntaxTools memakai layanan Aksesibilitas hanya untuk menampilkan pemutar musik di sekitar kamera agar bisa diketuk. Isi layar tidak dibaca dan tidak ada data yang dikumpulkan.\n\nDi halaman berikutnya, pilih Dynamic Island RyntaxTools lalu aktifkan.", 13, 0xFFA8A8A8);
        note.setPadding(0, dp(a, 10), 0, dp(a, 14));
        box.addView(note);
        box.addView(button(a, "Setuju", new Runnable() { @Override public void run() {
            d.dismiss();
            p.edit().putBoolean("a11yNever", false).apply();
            try { a.startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)); } catch (Exception e) { /* abaikan */ }
        } }));
        box.addView(button(a, "Nanti saja", new Runnable() { @Override public void run() { d.dismiss(); } }));
        box.addView(button(a, "Jangan tanya lagi", new Runnable() { @Override public void run() {
            d.dismiss();
            p.edit().putBoolean("a11yNever", true).apply();
        } }));
        d.setContentView(box);
        d.show();
        Window w = d.getWindow();
        if (w != null) {
            w.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
            int screen = a.getResources().getDisplayMetrics().widthPixels;
            w.setLayout(Math.min(Math.round(screen * .82f), dp(a, 420)), LinearLayout.LayoutParams.WRAP_CONTENT);
        }
    }

    private static int dp(Context c, float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics()));
    }
}
