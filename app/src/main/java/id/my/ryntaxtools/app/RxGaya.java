package id.my.ryntaxtools.app;

import android.graphics.drawable.GradientDrawable;
import android.view.*;
import android.widget.*;

/** Satu gaya untuk tool native: isian gelap bergaris, tombol utama putih, tombol lain gelap. */
final class RxGaya {
    private RxGaya() { }

    /* Gaya untuk semua isi layar, termasuk yang ditambahkan belakangan (daftar, hasil). */
    static void pasang(ViewGroup g) {
        g.setOnHierarchyChangeListener(new ViewGroup.OnHierarchyChangeListener() {
            public void onChildViewAdded(View p, View c) { satu(c); }
            public void onChildViewRemoved(View p, View c) { }
        });
        for (int i = 0; i < g.getChildCount(); i++) satu(g.getChildAt(i));
    }

    static void satu(View v) {
        if (v instanceof AdapterView) { v.setBackground(kotak(v, 0xFF14151A, 0x2EFFFFFF)); jarak(v); }
        else if (v instanceof EditText) {
            v.setBackground(kotak(v, 0xFF14151A, 0x2EFFFFFF));
            ((EditText) v).setTextColor(-1);
            ((EditText) v).setHintTextColor(0xFF8B8F96);
            isi(v); jarak(v);
        } else if (v instanceof Button) {
            Button b = (Button) v;
            boolean utama = utama(b);
            b.setBackground(kotak(v, utama ? -1 : 0xFF1B1C22, utama ? -1 : 0x2EFFFFFF));
            b.setTextColor(utama ? 0xFF0E0F14 : -1);
            b.setAllCaps(false);
            b.setStateListAnimator(null);
            isi(v); jarak(v);
            RxUi.efekTekan(v, .97f);
        } else if (v instanceof ViewGroup) pasang((ViewGroup) v);
        else if (v instanceof TextView) {
            v.setPadding(0, (int) RxUi.dp(v.getContext(), 4), 0, (int) RxUi.dp(v.getContext(), 4));
            ((TextView) v).setLineSpacing(0, 1.15f);
        }
    }

    /* Tombol pertama di kelompoknya jadi tombol utama, kecuali tombol hapus / batal. */
    private static boolean utama(Button b) {
        String t = b.getText().toString();
        if (t.startsWith("Hapus") || t.startsWith("Reset") || t.startsWith("Matikan")) return false;
        ViewGroup p = (ViewGroup) b.getParent();
        if (p == null) return false;
        for (int i = 0; i < p.indexOfChild(b); i++) if (p.getChildAt(i) instanceof Button) return false;
        return true;
    }

    private static GradientDrawable kotak(View v, int isi, int garis) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(isi);
        d.setCornerRadius(RxUi.dp(v.getContext(), 12));
        d.setStroke((int) RxUi.dp(v.getContext(), 1), garis);
        return d;
    }

    private static void isi(View v) {
        int x = (int) RxUi.dp(v.getContext(), 14), y = (int) RxUi.dp(v.getContext(), 11);
        v.setPadding(x, y, x, y);
    }

    private static void jarak(View v) {
        if (v.getLayoutParams() instanceof LinearLayout.LayoutParams) {
            ((LinearLayout.LayoutParams) v.getLayoutParams()).topMargin = (int) RxUi.dp(v.getContext(), 10);
            v.requestLayout();
        }
    }
}
