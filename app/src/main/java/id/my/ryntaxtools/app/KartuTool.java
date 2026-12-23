package id.my.ryntaxtools.app;

import android.content.Context;
import android.graphics.*;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;

/*
 * Satu kartu katalog (.av-card di css/rx-avesa.css), digambar dalam SATU View:
 * tanpa hierarki bertingkat, sehingga gulir tetap ringan.
 */
final class KartuTool extends View {
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG), gradasi = new Paint(Paint.ANTI_ALIAS_FLAG),
            gambar = new Paint(Paint.FILTER_BITMAP_FLAG);
    private final TextPaint judulP = new TextPaint(Paint.ANTI_ALIAS_FLAG), descP = new TextPaint(Paint.ANTI_ALIAS_FLAG),
            chipP = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private final Rect dst = new Rect();
    private final Path klip = new Path();
    private ToolItem tool;
    private StaticLayout judul, desc;

    KartuTool(Context c) {
        super(c);
        judulP.setColor(0xFFF6F6F7);
        judulP.setTextSize(RxUi.sp(c, 16));
        judulP.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        descP.setColor(0xFFA8ACB1);
        descP.setTextSize(RxUi.sp(c, 13.5f));
        chipP.setTextSize(RxUi.sp(c, 10.5f));
        chipP.setTypeface(Typeface.DEFAULT_BOLD);
        setClickable(true);
        setFocusable(true);
        /* tanda fokus untuk keyboard/D-pad */
        setOnFocusChangeListener((v, f) -> invalidate());
    }

    void isi(ToolItem t) {
        if (t == tool) return;
        tool = t;
        judul = desc = null;
        setContentDescription(t.name + ". " + t.description);
        animate().cancel();
        setScaleX(1);
        setScaleY(1);
        requestLayout();
        invalidate();
    }

    private float dp(float v) { return RxUi.dp(getContext(), v); }

    private static int tinggiBaris(Paint paint) {
        Paint.FontMetricsInt m = paint.getFontMetricsInt();
        return m.descent - m.ascent;
    }

    @Override
    protected void onMeasure(int ws, int hs) {
        int w = MeasureSpec.getSize(ws);
        float th = (w - dp(20)) / 1.5f;
        float h = dp(10) + th + dp(12) + 2 * tinggiBaris(judulP) + dp(5) + 2 * tinggiBaris(descP) + dp(16);
        setMeasuredDimension(w, Math.round(h));
    }

    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) { judul = desc = null; }

    private StaticLayout duaBaris(String s, TextPaint tp, int lebar) {
        return StaticLayout.Builder.obtain(s, 0, s.length(), tp, lebar)
                .setAlignment(Layout.Alignment.ALIGN_NORMAL).setIncludePad(false)
                .setEllipsize(TextUtils.TruncateAt.END).setMaxLines(2).build();
    }

    @Override
    protected void onDraw(Canvas c) {
        if (tool == null) return;
        float w = getWidth(), h = getHeight(), pad = dp(10);

        r.set(dp(.5f), dp(.5f), w - dp(.5f), h - dp(.5f));
        p.setStyle(Paint.Style.FILL);
        p.setColor(0x0EFFFFFF);
        c.drawRoundRect(r, dp(18), dp(18), p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(dp(isFocused() || isPressed() ? 1.5f : 1));
        p.setColor(isFocused() ? 0xFFFFFFFF : isPressed() ? 0x38FFFFFF : 0x21FFFFFF);
        c.drawRoundRect(r, dp(18), dp(18), p);
        p.setStyle(Paint.Style.FILL);

        /* sampul */
        float tw = w - 2 * pad, th = tw / 1.5f;
        r.set(pad, pad, pad + tw, pad + th);
        klip.rewind();
        klip.addRoundRect(r, dp(12), dp(12), Path.Direction.CW);
        c.save();
        c.clipPath(klip);
        int[] g = tool.gradasi();
        gradasi.setShader(new LinearGradient(pad + tw * .3f, pad, pad + tw * .7f, pad + th,
                g, new float[]{0f, .6f, 1f}, Shader.TileMode.CLAMP));
        c.drawRect(r, gradasi);
        p.setColor(0x1AFFFFFF);
        c.drawCircle(pad + tw / 2, pad + th * .52f, tw * .39f, p);
        p.setColor(0x33000000);
        c.drawRect(pad, pad + th * .76f, pad + tw, pad + th, p);

        /* "kertas" ikon yang miring */
        float sisi = Math.max(dp(54), Math.min(tw * .34f, dp(84)));
        float cx = pad + tw / 2, cy = pad + th * .54f;
        c.save();
        c.rotate(tool.miring, cx, cy);
        r.set(cx - sisi / 2, cy - sisi / 2, cx + sisi / 2, cy + sisi / 2);
        p.setColor(0x40000000);
        r.offset(0, dp(8));
        c.drawRoundRect(r, sisi * .2f, sisi * .2f, p);
        r.offset(0, -dp(8));
        p.setColor(0xFFF1F1F2);
        c.drawRoundRect(r, sisi * .2f, sisi * .2f, p);
        Bitmap ic = RxUi.ikon(getContext(), "icons/" + tool.id + ".png");
        if (ic != null) {
            int s = Math.round(sisi * .82f);
            dst.set(Math.round(cx - s / 2f), Math.round(cy - s / 2f), Math.round(cx + s / 2f), Math.round(cy + s / 2f));
            c.drawBitmap(ic, null, dst, gambar);
        }
        p.setColor(0x33202327);
        c.drawCircle(r.right - sisi * .17f, r.bottom - sisi * .17f, sisi * .08f, p);
        c.restore();

        p.setColor(0x8CFFFFFF);
        float gy = pad + th * .89f;
        r.set(cx - tw * .18f, gy - dp(5), cx + tw * .18f, gy);
        c.drawRoundRect(r, dp(3), dp(3), p);

        chip(c, tool.labelPendek(), pad + dp(7), pad + dp(7), tw * .54f, false, false);
        if (tool.chipKanan != null) chip(c, tool.chipKanan, pad + tw - dp(7), pad + dp(7), tw * .46f, true, tool.chipPanas);
        c.restore();

        int lebar = Math.max(1, Math.round(w - 2 * pad - dp(8)));
        if (judul == null) {
            judul = duaBaris(tool.name, judulP, lebar);
            desc = duaBaris(tool.description, descP, lebar);
        }
        c.save();
        c.translate(pad + dp(4), pad + th + dp(12));
        judul.draw(c);
        c.translate(0, judul.getHeight() + dp(5));
        desc.draw(c);
        c.restore();
    }

    private void chip(Canvas c, String s, float x, float y, float maks, boolean kanan, boolean panas) {
        CharSequence t = TextUtils.ellipsize(s, chipP, maks - dp(16), TextUtils.TruncateAt.END);
        float lw = chipP.measureText(t, 0, t.length()) + dp(16), th = tinggiBaris(chipP) + dp(6);
        float kiri = kanan ? x - lw : x;
        r.set(kiri, y, kiri + lw, y + th);
        p.setColor(panas ? 0xFFF4F4F5 : 0xC70A0A0B);
        c.drawRoundRect(r, dp(8), dp(8), p);
        chipP.setColor(panas ? 0xFF0B0B0C : 0xFFFFFFFF);
        c.drawText(t, 0, t.length(), kiri + dp(8), y + dp(3) - chipP.ascent(), chipP);
    }

    @Override
    protected void drawableStateChanged() {
        super.drawableStateChanged();
        invalidate();
    }
}
