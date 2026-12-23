package id.my.ryntaxtools.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.LruCache;
import android.view.MotionEvent;
import android.view.View;
import android.view.animation.Interpolator;
import android.view.animation.PathInterpolator;

import java.io.InputStream;

/* Alat bantu tampilan native: ukuran, kurva animasi (sama dengan CSS web), dan cache ikon. */
final class RxUi {
    /* cubic-bezier(.22,1,.36,1) dari rx-darkglass.css */
    static final Interpolator HALUS = new PathInterpolator(.22f, 1f, .36f, 1f);
    /* cubic-bezier(.34,1.45,.5,1): pil navigasi dari rx-dock.css */
    static final Interpolator PEGAS = new PathInterpolator(.34f, 1.45f, .5f, 1f);

    private static final LruCache<String, Bitmap> IKON = new LruCache<String, Bitmap>(6 * 1024 * 1024) {
        @Override protected int sizeOf(String k, Bitmap b) { return b.getByteCount(); }
    };

    private RxUi() { }

    static float dp(Context c, float v) { return v * c.getResources().getDisplayMetrics().density; }

    static float sp(Context c, float v) { return v * c.getResources().getDisplayMetrics().scaledDensity; }

    static Bitmap ikon(Context c, String path) {
        Bitmap b = IKON.get(path);
        if (b != null) return b;
        try (InputStream in = c.getAssets().open(path)) {
            b = BitmapFactory.decodeStream(in);
            if (b != null) IKON.put(path, b);
        } catch (Exception e) { /* ikon tidak ada: kartu tetap tampil */ }
        return b;
    }

    /* Efek tekan seperti :active di web. Mengembalikan false agar klik dan gulir tetap normal. */
    static void efekTekan(View v, final float skala) {
        v.setOnTouchListener((view, e) -> {
            int a = e.getActionMasked();
            if (a == MotionEvent.ACTION_DOWN) view.animate().scaleX(skala).scaleY(skala).setDuration(90).setInterpolator(HALUS);
            else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL)
                view.animate().scaleX(1).scaleY(1).setDuration(180).setInterpolator(HALUS);
            return false;
        });
    }
}
