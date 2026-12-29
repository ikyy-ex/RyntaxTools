package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

public class HomeActivity extends Activity {
    public static boolean visible;

    @Override
    protected void onCreate(Bundle b) {
        setTheme(R.style.RxNative);
        super.onCreate(b);
        FrameLayout layar = new FrameLayout(this);
        layar.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{0xFF152C55, 0xFF101113, 0xFF101113}));
        layar.setFitsSystemWindows(true);
        LinearLayout isi = new LinearLayout(this);
        isi.setOrientation(LinearLayout.VERTICAL);
        isi.setGravity(Gravity.CENTER_VERTICAL);
        isi.setPadding(dp(20), dp(20), dp(20), dp(90));
        TextView judul = new TextView(this);
        judul.setText("Rixalys");
        judul.setTextSize(34);
        judul.setTypeface(Typeface.DEFAULT_BOLD);
        judul.setTextColor(0xFFF6F6F7);
        judul.setPadding(0, 0, 0, dp(18));
        isi.addView(judul);
        kartu(isi, "Musik", "home");
        kartu(isi, "Rixalys AI", "ai");
        kartu(isi, "Game", "game");
        kartu(isi, "Global Chat", "chat");
        layar.addView(isi);
        DockNav dock = new DockNav(this, this::navigasi);
        dock.aktif = 0;
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(-1, dp(58), Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        lp.setMargins(dp(12), 0, dp(12), dp(10));
        layar.addView(dock, lp);
        setContentView(layar);
        if (b == null) {
            if (!GerbangActivity.lewati && RxSupabase.sesi(this) == null)
                startActivity(new Intent(this, GerbangActivity.class).putExtra("splash", true));
            else RxSplash.show(this);
        }
    }

    private void kartu(LinearLayout wadah, String label, String tujuan) {
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextSize(21);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setTextColor(0xFFF6F6F7);
        t.setPadding(dp(22), dp(30), dp(22), dp(30));
        GradientDrawable g = new GradientDrawable();
        g.setColor(0x17FFFFFF);
        g.setStroke(dp(1), 0x38FFFFFF);
        g.setCornerRadius(dp(20));
        t.setBackground(g);
        t.setClickable(true);
        t.setFocusable(true);
        t.setOnClickListener(v -> navigasi(tujuan));
        RxUi.efekTekan(t, .96f);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.bottomMargin = dp(14);
        wadah.addView(t, lp);
    }

    private void navigasi(String halaman) {
        Intent i;
        if (halaman.equals("game")) i = new Intent(this, GameActivity.class);
        else if (halaman.equals("chat")) i = new Intent(this, ChatActivity.class);
        else if (halaman.equals("home")) i = new Intent(this, MusikActivity.class);
        else if (halaman.equals("ai")) i = new Intent(this, AiActivity.class);
        else if (halaman.equals("me")) i = new Intent(this, AkunActivity.class);
        else if (halaman.equals("lead")) i = new Intent(this, PeringkatActivity.class);
        else if (halaman.equals("coll")) i = new Intent(this, CollectionActivity.class);
        else i = MainActivity.intent(this).putExtra("rx_page", halaman);
        startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION));
    }

    private int dp(int n) { return Math.round(RxUi.dp(this, n)); }

    @Override protected void onStart() { super.onStart(); visible = true; MusicService.appVisible = true; IslandOverlay.get(this).hide(); }
    @Override protected void onStop() { super.onStop(); visible = false; }

    @Override
    protected void onUserLeaveHint() { /* keluar aplikasi saat ada lagu: Dynamic Island muncul */
        MusicService.appVisible = false;
        if (MusicService.active || MusicService.hasTrack) IslandOverlay.get(this).show(false);
    }

    @Override public void onBackPressed() { moveTaskToBack(true); }
}
