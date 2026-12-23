package id.my.ryntaxtools.app;

import android.content.Intent;
import android.os.Bundle;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.widget.*;

import org.json.JSONArray;
import org.json.JSONObject;

/* Leaderboard native: data dan urutan sama dengan renderBoard() di web. */
public class PeringkatActivity extends LayarRx {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        siapkan();
    }

    @Override
    protected void onStart() {
        super.onStart();
        muat();
    }

    private void muat() {
        bersihkan();
        teks("Leaderboard", 30, 0xFFF6F6F7, true);
        if (RxSupabase.sesi(this) == null) {
            teks("Masuk untuk melihat leaderboard.", 15, 0xFFA8ACB1, false);
            tombol("Masuk", v -> startActivity(new Intent(this, AkunActivity.class)));
            return;
        }
        final TextView status = teks("Memuat…", 14, 0xFFA8ACB1, false);
        RxSupabase.jalankan(() -> RxSupabase.peringkat(this), (a, g) -> {
            if (isFinishing() || isDestroyed() || status.getParent() == null) return;
            if (g != null) { status.setText(g); tombol("Coba lagi", v -> muat()); return; }
            daftar(a, status);
        });
    }

    private void daftar(JSONArray a, TextView status) {
        status.setText(a.length() == 0 ? "Belum ada peringkat." : "50 teratas");
        String saya = RxSupabase.idPengguna(this);
        for (int i = 0; i < a.length(); i++) {
            JSONObject p = a.optJSONObject(i);
            int xp = p.isNull("xp") ? p.optInt("reputation") : p.optInt("xp");
            boolean aku = p.optString("id").equals(saya);
            String nama = p.isNull("display_name") ? p.optString("username", "Pengguna") : p.optString("display_name");

            LinearLayout baris = new LinearLayout(this);
            baris.setGravity(Gravity.CENTER_VERTICAL);
            baris.setPadding(dp(14), dp(i < 3 ? 18 : 12), dp(14), dp(i < 3 ? 18 : 12));
            GradientDrawable bg = new GradientDrawable();
            bg.setColor(aku ? 0x26FFFFFF : i < 3 ? 0x1AFFFFFF : 0x0EFFFFFF);
            bg.setStroke(dp(1), aku ? 0x66FFFFFF : 0x21FFFFFF);
            bg.setCornerRadius(dp(18));
            baris.setBackground(bg);

            baris.addView(label(i < 3 ? new String[]{"🥇", "🥈", "🥉"}[i] : String.valueOf(i + 1), 18), new LinearLayout.LayoutParams(dp(44), -2));
            baris.addView(label(nama + (aku ? "  (Kamu)" : ""), 16), new LinearLayout.LayoutParams(0, -2, 1));
            baris.addView(label("Lv " + RxSupabase.level(xp)[0], 14));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
            lp.topMargin = dp(8);
            isi.addView(baris, lp);
        }
    }

    private TextView label(String s, int sp) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(0xFFF6F6F7);
        t.setMaxLines(1);
        return t;
    }
}
