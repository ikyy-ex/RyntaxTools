package id.my.ryntaxtools.app;

import android.app.Activity;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.*;

/* Dasar layar native: latar, judul, isian, tombol, dan animasi masuk yang seragam. */
abstract class LayarRx extends Activity {
    LinearLayout isi;

    void siapkan() {
        ScrollView s = new ScrollView(this);
        s.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{0xFF152C55, 0xFF101113, 0xFF101113}));
        s.setFitsSystemWindows(true);
        s.setFillViewport(true);
        isi = new LinearLayout(this);
        isi.setOrientation(LinearLayout.VERTICAL);
        isi.setPadding(dp(20), dp(16), dp(20), dp(32));
        s.addView(isi);
        setContentView(s);
    }

    void bersihkan() {
        isi.removeAllViews();
        isi.animate().cancel();
        isi.setAlpha(0);
        isi.setTranslationY(dp(16));
        isi.animate().alpha(1).translationY(0).setDuration(280).setInterpolator(RxUi.HALUS);
    }

    int dp(int n) { return Math.round(RxUi.dp(this, n)); }

    TextView teks(String s, int sp, int warna, boolean tebal) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(warna);
        if (tebal) t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setPadding(0, dp(4), 0, dp(4));
        isi.addView(t);
        return t;
    }

    EditText isian(String hint, int jenis) {
        EditText e = new EditText(this);
        e.setHint(hint);
        e.setSingleLine();
        e.setInputType(InputType.TYPE_CLASS_TEXT | jenis);
        e.setTextColor(0xFFF6F6F7);
        e.setHintTextColor(0xFF8A8E94);
        isi.addView(e, new LinearLayout.LayoutParams(-1, -2));
        return e;
    }

    Button tombol(String label, View.OnClickListener aksi) {
        Button b = new Button(this);
        b.setText(label);
        b.setOnClickListener(aksi);
        RxUi.efekTekan(b, .97f);
        isi.addView(b, new LinearLayout.LayoutParams(-1, -2));
        return b;
    }

    TextView tautan(String label, View.OnClickListener aksi) {
        TextView t = teks(label, 14, 0xFFC9CCD4, true);
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, dp(14), 0, dp(14));
        t.setClickable(true);
        t.setFocusable(true);
        t.setOnClickListener(aksi);
        return t;
    }

    void pesan(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }

    static String nilai(EditText e) { return e.getText().toString().trim(); }
}
