package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/* Daftar game: yang sudah native di atas, sisanya masih versi web. */
public class GameActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        setTheme(R.style.RxNative);
        super.onCreate(b);
        LinearLayout akar = new LinearLayout(this);
        akar.setOrientation(LinearLayout.VERTICAL);
        akar.setBackgroundColor(0xFF101113);
        akar.setFitsSystemWindows(true);
        int p = Math.round(RxUi.dp(this, 20));
        akar.setPadding(p, p, p, p);
        TextView judul = new TextView(this);
        judul.setText("Game");
        judul.setTextSize(28);
        judul.setTextColor(0xFFF6F6F7);
        judul.setPadding(0, 0, 0, p);
        akar.addView(judul);
        tombol(akar, "Ular Tangga (1 HP, offline)", new Intent(this, UlarTanggaActivity.class));
        tombol(akar, "Semua game dan main online (versi web)", MainActivity.intent(this).putExtra("rx_page", "game"));
        setContentView(akar);
    }

    private void tombol(LinearLayout induk, String teks, Intent tujuan) {
        Button t = new Button(this);
        t.setText(teks);
        t.setAllCaps(false);
        t.setMinHeight(Math.round(RxUi.dp(this, 64)));
        t.setOnClickListener(v -> startActivity(tujuan.addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION)));
        induk.addView(t, new LinearLayout.LayoutParams(-1, -2));
    }

    @Override protected void onStart() {
        super.onStart();
        MusicService.appVisible = true;
    }
}
