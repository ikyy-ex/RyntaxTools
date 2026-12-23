package id.my.ryntaxtools.app;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.widget.FrameLayout;
import android.widget.ImageView;

/*
 * Dock kaca bawah (rx-dock): AI | Beranda, Tools, Leaderboard, Profil | Collection.
 * Saat digulir ke bawah navigasi menciut jadi satu tombol aktif. Animasinya hanya
 * menggambar ulang / translasi, tanpa layout ulang.
 */
final class DockNav extends FrameLayout {
    interface Pilih { void pilih(String halaman); }

    private static final String[] NAV = {"home", "tools", "lead", "me"};
    private static final String[] NAMA = {"Beranda", "Tools", "Leaderboard", "Profil"};
    private static final int AKTIF = 1; /* Beranda native = halaman Tools */

    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private final ImageView[] nav = new ImageView[4];
    private final ImageView ai, coll;
    private final ValueAnimator anim = new ValueAnimator();
    private float kecil; /* 0 = penuh, 1 = menciut */
    private boolean target;

    DockNav(Context c, Pilih aksi) {
        super(c);
        setWillNotDraw(false);
        ai = tombol("ai", "Ryntax AI", aksi);
        coll = tombol("coll", "Collection", aksi);
        for (int i = 0; i < 4; i++) nav[i] = tombol(NAV[i], NAMA[i], aksi);
        anim.setDuration(420);
        anim.setInterpolator(RxUi.HALUS);
        anim.addUpdateListener(a -> { kecil = (float) a.getAnimatedValue(); posisi(); });
    }

    private ImageView tombol(final String key, String label, Pilih aksi) {
        ImageView v = new ImageView(getContext());
        v.setImageBitmap(RxUi.ikon(getContext(), "dock/" + key + ".png"));
        int pad = Math.round(RxUi.dp(getContext(), 15));
        v.setPadding(pad, pad, pad, pad);
        v.setContentDescription(label);
        v.setFocusable(true);
        v.setOnClickListener(x -> {
            if (kecil > .5f && key.equals("tools")) ciutkan(false);
            else aksi.pilih(key);
        });
        RxUi.efekTekan(v, .9f);
        addView(v, new LayoutParams(0, 0));
        return v;
    }

    void ciutkan(boolean ya) {
        if (ya == target) return;
        target = ya;
        anim.cancel();
        anim.setFloatValues(kecil, ya ? 1 : 0);
        anim.start();
    }

    private float dp(float v) { return RxUi.dp(getContext(), v); }

    private float lebarNav() { return getWidth() - 2 * dp(68); }

    @Override
    protected void onMeasure(int ws, int hs) {
        int w = Math.min(MeasureSpec.getSize(ws), Math.round(dp(560))), h = Math.round(dp(58));
        setMeasuredDimension(w, h);
        int slot = Math.max(0, Math.round((w - 2 * dp(68) - dp(8)) / 4));
        for (int i = 0; i < getChildCount(); i++) {
            int lebar = i < 2 ? h : slot;
            getChildAt(i).measure(MeasureSpec.makeMeasureSpec(lebar, MeasureSpec.EXACTLY),
                    MeasureSpec.makeMeasureSpec(h, MeasureSpec.EXACTLY));
        }
    }

    @Override
    protected void onLayout(boolean changed, int l, int t, int rr, int b) {
        int h = getHeight();
        ai.layout(0, 0, h, h);
        coll.layout(getWidth() - h, 0, getWidth(), h);
        for (ImageView v : nav) v.layout(0, 0, v.getMeasuredWidth(), h);
        posisi();
    }

    private void posisi() {
        float kiri = dp(68) + dp(4), slot = nav[0].getWidth();
        for (int i = 0; i < 4; i++) {
            float penuh = kiri + slot * i;
            if (i == AKTIF) nav[i].setTranslationX(penuh + (dp(68) + dp(29) - slot / 2 - penuh) * kecil);
            else {
                nav[i].setTranslationX(penuh);
                nav[i].setAlpha(Math.max(0, 1 - 2 * kecil));
                nav[i].setVisibility(kecil > .5f ? INVISIBLE : VISIBLE);
            }
            if (i != AKTIF) nav[i].setImageAlpha(190);
        }
        invalidate();
    }

    private void kaca(Canvas c, float l, float rr) {
        r.set(l + dp(.5f), dp(.5f), rr - dp(.5f), getHeight() - dp(.5f));
        p.setStyle(Paint.Style.FILL);
        p.setColor(0xE61B1D23);
        c.drawRoundRect(r, r.height() / 2, r.height() / 2, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(dp(1));
        p.setColor(0x38FFFFFF);
        c.drawRoundRect(r, r.height() / 2, r.height() / 2, p);
    }

    @Override
    protected void onDraw(Canvas c) {
        float h = getHeight(), awal = dp(68);
        float akhir = awal + lebarNav() + (dp(58) - lebarNav()) * kecil;
        kaca(c, 0, h);
        kaca(c, getWidth() - h, getWidth());
        kaca(c, awal, akhir);
        /* pil penanda halaman aktif */
        float x = nav[AKTIF].getTranslationX(), s = nav[AKTIF].getWidth();
        float setengah = s / 2 + (dp(25) - s / 2) * kecil;
        r.set(x + s / 2 - setengah, dp(4), x + s / 2 + setengah, h - dp(4));
        p.setStyle(Paint.Style.FILL);
        p.setColor(0x26FFFFFF);
        c.drawRoundRect(r, r.height() / 2, r.height() / 2, p);
    }
}
