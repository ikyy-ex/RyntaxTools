package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.Random;

/* Ular Tangga native, gantian di 1 HP. Aturan sama dengan versi web. */
public class UlarTanggaActivity extends Activity {
    private static final int[][] LOMPAT = {{3, 22}, {11, 33}, {28, 55}, {50, 72}, {66, 85}, {17, 4}, {31, 9}, {39, 18}, {47, 25}, {58, 37}, {64, 43}, {76, 45}, {89, 52}, {94, 68}, {98, 62}};
    private static final int[] WARNA = {0xFFEF4444, 0xFF3B82F6, 0xFFFACC15, 0xFFA855F7};
    private static final String[] NAMA = {"Merah", "Biru", "Kuning", "Ungu"};
    private final Random acak = new Random();
    private final int[] posisi = new int[4];
    private int pemain = 2, giliran;
    private boolean selesai;
    private Papan papan;
    private TextView info;
    private Button dadu, jumlah;

    @Override
    protected void onCreate(Bundle b) {
        setTheme(R.style.RxNative);
        super.onCreate(b);
        LinearLayout akar = new LinearLayout(this);
        akar.setOrientation(LinearLayout.VERTICAL);
        akar.setBackgroundColor(0xFF101113);
        akar.setFitsSystemWindows(true);
        int p = Math.round(RxUi.dp(this, 14));
        akar.setPadding(p, p, p, p);
        info = new TextView(this);
        info.setTextColor(0xFFF6F6F7);
        info.setTextSize(18);
        info.setPadding(0, 0, 0, p);
        akar.addView(info);
        papan = new Papan(this);
        akar.addView(papan, new LinearLayout.LayoutParams(-1, 0, 1));
        dadu = tombol(akar, "Lempar dadu");
        dadu.setOnClickListener(v -> lempar());
        jumlah = tombol(akar, "");
        jumlah.setOnClickListener(v -> { pemain = pemain == 4 ? 2 : pemain + 1; ulang(); });
        setContentView(akar);
        ulang();
    }

    private Button tombol(LinearLayout induk, String teks) {
        Button t = new Button(this);
        t.setText(teks);
        t.setAllCaps(false);
        induk.addView(t);
        return t;
    }

    private void ulang() {
        for (int i = 0; i < 4; i++) posisi[i] = 0;
        giliran = 0;
        selesai = false;
        jumlah.setText("Pemain: " + pemain + " (ketuk untuk ganti, mulai ulang)");
        dadu.setText("Lempar dadu");
        info.setText("Giliran " + NAMA[0] + ". Butuh angka 1 untuk masuk papan.");
        papan.invalidate();
    }

    private void lempar() {
        if (selesai) { ulang(); return; }
        int d = 1 + acak.nextInt(6), dari = posisi[giliran], ke = dari + d;
        String pesan = NAMA[giliran] + " dapat " + d + ". ";
        if (dari == 0) ke = d == 1 ? 1 : 0;
        else if (ke > 100) { ke = dari; pesan += "Butuh angka pas untuk sampai 100. "; }
        int akhir = ke;
        for (int[] l : LOMPAT) if (l[0] == ke) akhir = l[1];
        if (akhir > ke) pesan += "Naik tangga! ";
        else if (akhir < ke) pesan += "Digigit ular! ";
        posisi[giliran] = akhir;
        papan.invalidate();
        if (akhir == 100) {
            selesai = true;
            info.setText(pesan + NAMA[giliran] + " menang!");
            dadu.setText("Main lagi");
            return;
        }
        if (d == 6 && ke != dari) pesan += "Lempar lagi!";
        else {
            giliran = (giliran + 1) % pemain;
            pesan += "Giliran " + NAMA[giliran] + ".";
        }
        info.setText(pesan);
    }

    private class Papan extends View {
        private final Paint cat = new Paint(Paint.ANTI_ALIAS_FLAG);
        private float s, kiri;

        Papan(Context c) { super(c); }

        /* kotak 1 di kiri bawah, arah baris berselang-seling */
        private float x(int n) {
            int baris = (n - 1) / 10, kolom = (n - 1) % 10;
            return kiri + (baris % 2 == 0 ? kolom : 9 - kolom) * s + s / 2;
        }

        private float y(int n) { return (9 - (n - 1) / 10) * s + s / 2; }

        @Override protected void onDraw(Canvas k) {
            s = Math.min(getWidth(), getHeight()) / 10f;
            kiri = (getWidth() - s * 10) / 2;
            cat.setTextSize(s * .28f);
            cat.setTextAlign(Paint.Align.CENTER);
            for (int n = 1; n <= 100; n++) {
                cat.setColor(((n - 1) / 10 + (n - 1) % 10) % 2 == 0 ? 0xFF1F2430 : 0xFF2B3140);
                k.drawRect(x(n) - s / 2, y(n) - s / 2, x(n) + s / 2, y(n) + s / 2, cat);
                cat.setColor(0xFFAEB4C2);
                k.drawText(String.valueOf(n), x(n), y(n) - s * .18f, cat);
            }
            cat.setStrokeCap(Paint.Cap.ROUND);
            cat.setStrokeWidth(s * .14f);
            for (int[] l : LOMPAT) {
                cat.setColor(l[1] > l[0] ? 0xCCD8964A : 0xCC22C55E);
                k.drawLine(x(l[0]), y(l[0]), x(l[1]), y(l[1]), cat);
                /* kepala ular di titik awal */
                if (l[1] < l[0]) k.drawCircle(x(l[0]), y(l[0]), s * .16f, cat);
            }
            for (int i = 0; i < pemain; i++) {
                if (posisi[i] == 0) continue;
                cat.setColor(WARNA[i]);
                k.drawCircle(x(posisi[i]) + (i % 2 == 0 ? -1 : 1) * s * .18f, y(posisi[i]) + (i < 2 ? .02f : .3f) * s, s * .16f, cat);
            }
        }
    }
}
