package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.*;
import android.media.*;
import android.net.Uri;
import android.os.SystemClock;
import android.view.*;
import android.widget.*;
import org.json.JSONArray;
import java.io.*;
import java.util.*;
import java.util.zip.*;

/* Aset Animasi Transparan, Animasi Teks, Bidang Bangunan. */
final class NativeAnimasi {
    static final List<String> IDS = Arrays.asList("aset-transparan", "animasi-teks", "bidang-bangunan");
    private static NativeAnimasi aktif;
    private final Activity act;
    private final LinearLayout root;
    private final boolean teks;
    private Spinner fx, ukuran, durasi, latar;
    private EditText isi, warna, bg;
    private TextView status;
    private boolean sibuk;

    private static final class P { int w, h, dur, fx, warna, bg; boolean solid, teks; String isi; }

    static void pasang(Activity a, LinearLayout r, String id) {
        if (id.equals("bidang-bangunan")) bidang(a, r);
        else aktif = new NativeAnimasi(a, r, id.equals("animasi-teks"));
    }

    private NativeAnimasi(Activity a, LinearLayout r, boolean t) {
        act = a;
        root = r;
        teks = t;
        if (t) isi = isian("Teks (maks. 6 baris)", "Teks kamu");
        fx = t ? pilih("Gaya", "Ketik", "Naik", "Pantul", "Gelombang", "Zoom", "Neon")
                : pilih("Aset", "Konfeti", "Hati", "Kilau", "Salju", "Panah", "Loading");
        ukuran = pilih("Ukuran", "9:16", "1:1", "16:9");
        durasi = pilih("Durasi", "2 detik", "3 detik", "4 detik", "6 detik");
        durasi.setSelection(1);
        warna = isian("Warna (#rrggbb)", "#ffffff");
        if (t) {
            latar = pilih("Latar", "Transparan", "Warna");
            bg = isian("Warna latar (#rrggbb)", "#111827");
        }
        root.addView(new Kanvas());
        tombol("Unduh video", () -> simpan(7411, "video/mp4", ".mp4"));
        tombol("Unduh PNG (ZIP)", () -> simpan(7412, "application/zip", "-png.zip"));
        status = label(act, root, "Video MP4 tidak menyimpan transparansi. Untuk latar transparan pakai PNG (ZIP).", 12);
    }

    private P ambil() {
        P p = new P();
        int u = ukuran.getSelectedItemPosition();
        p.w = u == 2 ? 1280 : 720;
        p.h = u == 0 ? 1280 : 720;
        p.dur = new int[]{2, 3, 4, 6}[durasi.getSelectedItemPosition()];
        p.fx = fx.getSelectedItemPosition();
        p.warna = warnai(warna, Color.WHITE);
        if (teks) {
            p.teks = true;
            p.isi = isi.getText().toString();
            p.solid = latar.getSelectedItemPosition() == 1;
            p.bg = warnai(bg, 0xFF111827);
        }
        return p;
    }

    private static int warnai(EditText e, int bawaan) {
        try { return Color.parseColor(e.getText().toString().trim()); }
        catch (Exception x) { return bawaan; }
    }

    private static void gambar(Canvas c, P o, float p, float t) {
        c.save();
        if (o.teks) tulisan(c, o, p, t);
        else aset(c, o, p);
        c.restore();
    }

    private static double acak(int i) {
        double v = Math.sin(i * 127.1) * 43758.5453;
        return v - Math.floor(v);
    }

    private static void aset(Canvas c, P o, float p) {
        Paint q = new Paint(Paint.ANTI_ALIAS_FLAG);
        q.setColor(o.warna);
        q.setStrokeCap(Paint.Cap.ROUND);
        q.setStrokeJoin(Paint.Join.ROUND);
        float w = o.w, h = o.h, m = Math.min(w, h);
        Path g = new Path();
        if (o.fx >= 4) {
            q.setStyle(Paint.Style.STROKE);
            q.setStrokeWidth(m * (o.fx == 4 ? .09f : .05f));
            if (o.fx == 4) {
                c.translate(w / 2, h / 2 + (float) Math.sin(p * Math.PI * 6) * m * .06f);
                g.moveTo(0, -m * .25f);
                g.lineTo(0, m * .22f);
                g.moveTo(-m * .16f, m * .06f);
                g.lineTo(0, m * .23f);
                g.lineTo(m * .16f, m * .06f);
                c.drawPath(g, q);
            } else {
                float r = m * .2f;
                c.drawArc(w / 2 - r, h / 2 - r, w / 2 + r, h / 2 + r, p * 1080, (float) Math.toDegrees(4.2), false, q);
            }
            return;
        }
        for (int i = 0; i < 60; i++) {
            float jatuh = (float) ((acak(i + 1) + p) % 1), s = m * (float) (.012 + acak(i + 2) * .022);
            c.save();
            c.translate((float) (acak(i + 3) * w + Math.sin((p + acak(i)) * Math.PI * 2) * m * .03),
                    o.fx == 2 ? (float) acak(i + 4) * h : (o.fx == 1 ? 1 - jatuh : jatuh) * (h + s * 6) - s * 3);
            g.reset();
            q.setColor(o.warna);
            if (o.fx == 0) {
                if (i % 4 > 0) q.setColor(new int[]{0, 0xFFFFD166, 0xFF06D6A0, 0xFF4CC9F0}[i % 4]);
                c.rotate((float) Math.toDegrees(p * Math.PI * 4 + i));
                c.drawRect(-s, -s / 2, s, s / 2, q);
            } else if (o.fx == 3) c.drawCircle(0, 0, s / 2, q);
            else if (o.fx == 1) {
                g.moveTo(0, s);
                g.cubicTo(-s * 2, -s * .4f, -s * .8f, -s * 1.8f, 0, -s * .6f);
                g.cubicTo(s * .8f, -s * 1.8f, s * 2, -s * .4f, 0, s);
                c.drawPath(g, q);
            } else {
                float k = s * 1.6f * (float) Math.abs(Math.sin((p * 2 + acak(i)) * Math.PI));
                g.moveTo(0, -k);
                g.quadTo(0, 0, k, 0);
                g.quadTo(0, 0, 0, k);
                g.quadTo(0, 0, -k, 0);
                g.quadTo(0, 0, 0, -k);
                c.drawPath(g, q);
            }
            c.restore();
        }
    }

    private static float mulus(double p) { return (float) (1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3)); }

    private static void tulisan(Canvas c, P o, float p, float t) {
        if (o.solid) c.drawColor(o.bg);
        Paint q = new Paint(Paint.ANTI_ALIAS_FLAG);
        q.setTypeface(Typeface.create("sans-serif-black", Typeface.BOLD));
        q.setColor(o.warna);
        String[] baris = o.isi.split("\n");
        int n = Math.min(6, baris.length), total = 0;
        float w = o.w, h = o.h, besar = Math.min(w, h) * .14f, lebar = 1;
        q.setTextSize(besar);
        for (int j = 0; j < n; j++) {
            lebar = Math.max(lebar, q.measureText(baris[j]));
            total += baris[j].codePointCount(0, baris[j].length());
        }
        if (lebar > w * .88f) {
            besar *= w * .88f / lebar;
            q.setTextSize(besar);
        }
        float tengah = -(q.ascent() + q.descent()) / 2;
        int tampil = o.fx == 0 ? (int) (total * p / .7f) : total, urut = 0;
        c.translate(w / 2, h / 2);
        if (o.fx == 4) {
            float k = .2f + .8f * mulus(p / .4);
            c.scale(k, k);
            q.setAlpha((int) (255 * mulus(p / .3)));
        }
        if (o.fx == 5) q.setShadowLayer(besar * (.3f + .25f * (float) Math.sin(t * 6)), 0, 0, o.warna);
        for (int j = 0; j < n; j++) {
            String s = baris[j];
            float y = (j - (n - 1) / 2f) * besar * 1.3f + tengah, x = -q.measureText(s) / 2;
            if (o.fx == 2 || o.fx == 3) {
                for (int a = 0, b; a < s.length(); a = b) {
                    b = a + Character.charCount(s.codePointAt(a));
                    String huruf = s.substring(a, b);
                    float k = Math.min(1, Math.max(0, p * 2.5f - (float) urut++ / Math.max(1, total)));
                    float dy = o.fx == 3 ? (float) Math.sin(t * 6 - urut * .6) * besar * .18f
                            : -(float) Math.abs(Math.cos(k * Math.PI * 2.5)) * (1 - k) * h * .3f;
                    q.setAlpha(o.fx == 2 ? (int) (255 * Math.min(1, k * 4)) : 255);
                    c.drawText(huruf, x, y + dy, q);
                    x += q.measureText(huruf);
                }
            } else {
                float k = mulus((p - j * .08f) / .4f);
                int panjang = s.codePointCount(0, s.length()), potong = Math.max(0, Math.min(panjang, tampil));
                tampil -= panjang;
                if (o.fx == 1) q.setAlpha((int) (255 * k));
                c.drawText(s.substring(0, s.offsetByCodePoints(0, potong)), x, y + (o.fx == 1 ? (1 - k) * besar * 1.5f : 0), q);
            }
        }
    }

    private final class Kanvas extends View {
        private final long t0 = SystemClock.uptimeMillis();
        private final Paint alas = new Paint();

        Kanvas() { super(act); alas.setColor(0xFF374151); }

        @Override protected void onMeasure(int w, int h) {
            int l = MeasureSpec.getSize(w);
            setMeasuredDimension(l, l);
        }

        @Override protected void onDraw(Canvas c) {
            P o = ambil();
            float t = ((SystemClock.uptimeMillis() - t0) % (o.dur * 1000)) / 1000f;
            float k = Math.min((float) getWidth() / o.w, (float) getHeight() / o.h);
            c.translate((getWidth() - o.w * k) / 2, (getHeight() - o.h * k) / 2);
            c.scale(k, k);
            c.clipRect(0, 0, o.w, o.h);
            c.drawRect(0, 0, o.w, o.h, alas);
            gambar(c, o, t / o.dur, t);
            postInvalidateOnAnimation();
        }
    }

    private void simpan(int req, String tipe, String akhiran) {
        if (sibuk) return;
        act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(tipe).putExtra(Intent.EXTRA_TITLE, (teks ? "animasi-teks" : "aset") + akhiran), req);
    }

    static void terima(int req, int res, Intent d) {
        if (res != Activity.RESULT_OK || d == null || aktif == null || (req != 7411 && req != 7412)) return;
        aktif.ekspor(d.getData(), req == 7412);
    }

    private void ekspor(Uri tujuan, boolean zip) {
        P o = ambil();
        sibuk = true;
        status.setText("Membuat berkas… biarkan layar tetap terbuka.");
        new Thread(() -> {
            String pesan = "Selesai.";
            File f = new File(act.getCacheDir(), "rx_anim.tmp");
            try {
                if (zip) png(f, o);
                else mp4(f, o);
                try (InputStream in = new FileInputStream(f); OutputStream out = act.getContentResolver().openOutputStream(tujuan)) {
                    byte[] buf = new byte[65536];
                    for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
                }
            } catch (Exception e) {
                pesan = "Gagal membuat berkas: " + e.getMessage();
            }
            f.delete();
            final String s = pesan;
            act.runOnUiThread(() -> { sibuk = false; status.setText(s); });
        }).start();
    }

    private static void png(File f, P o) throws IOException {
        Bitmap b = Bitmap.createBitmap(o.w, o.h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        try (ZipOutputStream z = new ZipOutputStream(new FileOutputStream(f))) {
            for (int i = 0; i < o.dur * 20; i++) {
                b.eraseColor(0);
                gambar(c, o, i / 20f / o.dur, i / 20f);
                z.putNextEntry(new ZipEntry(String.format(Locale.US, "frame_%04d.png", i + 1)));
                b.compress(Bitmap.CompressFormat.PNG, 100, z);
                z.closeEntry();
            }
        } finally {
            b.recycle();
        }
    }

    private static void mp4(File f, P o) throws Exception {
        MediaFormat m = MediaFormat.createVideoFormat("video/avc", o.w, o.h);
        m.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
        m.setInteger(MediaFormat.KEY_BIT_RATE, 6000000);
        m.setInteger(MediaFormat.KEY_FRAME_RATE, 30);
        m.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1);
        MediaCodec enc = MediaCodec.createEncoderByType("video/avc");
        MediaMuxer mux = null;
        Surface s = null;
        try {
            enc.configure(m, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
            s = enc.createInputSurface();
            enc.start();
            mux = new MediaMuxer(f.getPath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            int n = o.dur * 30, track = -1, keluar = 0, tunggu = 0;
            for (int i = 0; i <= n; i++) {
                if (i < n) {
                    Canvas c = s.lockHardwareCanvas();
                    c.drawColor(Color.BLACK);
                    gambar(c, o, i / 30f / o.dur, i / 30f);
                    s.unlockCanvasAndPost(c);
                } else enc.signalEndOfInputStream();
                while (true) {
                    int x = enc.dequeueOutputBuffer(info, 10000);
                    if (x == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                        track = mux.addTrack(enc.getOutputFormat());
                        mux.start();
                    } else if (x >= 0) {
                        if (info.size > 0 && (info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) {
                            info.presentationTimeUs = keluar++ * 1000000L / 30;
                            mux.writeSampleData(track, enc.getOutputBuffer(x), info);
                        }
                        enc.releaseOutputBuffer(x, false);
                        if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break;
                    } else if (i < n) break;
                    else if (++tunggu > 500) throw new IOException("encoder tidak merespons");
                }
            }
            mux.stop();
        } finally {
            enc.release();
            if (mux != null) mux.release();
            if (s != null) s.release();
        }
    }

    private static void bidang(Activity a, LinearLayout r) {
        try (InputStream in = a.getAssets().open("bidang.json")) {
            JSONArray d = new JSONArray(new Scanner(in, "UTF-8").useDelimiter("\\A").next());
            for (int i = 0; i < d.length(); i++) {
                JSONArray f = d.getJSONArray(i);
                TextView judul = label(a, r, "▸ " + f.getString(0), 16);
                TextView rinci = label(a, r, "Lingkup: " + f.getString(1) + "\n\nProspek pekerjaan: " + f.getString(2), 13);
                rinci.setVisibility(View.GONE);
                judul.setPadding(0, 28, 0, 28);
                judul.setOnClickListener(v -> rinci.setVisibility(rinci.getVisibility() == View.VISIBLE ? View.GONE : View.VISIBLE));
            }
        } catch (Exception e) {
            label(a, r, "Data tidak bisa dibaca.", 13);
        }
        label(a, r, "Ringkasan umum jurusan dan karir. Untuk kuliah, cek kurikulum resmi kampus serta sertifikasi profesi (ARS, ITB, dan konstruksi) sesuai lembaga terkini.", 12);
    }

    private static TextView label(Activity a, ViewGroup p, String s, int sp) {
        TextView t = new TextView(a);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(Color.WHITE);
        p.addView(t);
        return t;
    }

    private EditText isian(String judul, String awal) {
        label(act, root, judul, 13);
        EditText e = new EditText(act);
        e.setText(awal);
        e.setTextColor(Color.WHITE);
        root.addView(e);
        return e;
    }

    private Spinner pilih(String judul, String... a) {
        label(act, root, judul, 13);
        Spinner s = new Spinner(act);
        ArrayAdapter<String> x = new ArrayAdapter<String>(act, android.R.layout.simple_spinner_item, a) {
            @Override public View getView(int p, View v, ViewGroup g) {
                TextView t = (TextView) super.getView(p, v, g);
                t.setTextColor(Color.WHITE);
                return t;
            }
        };
        x.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        s.setAdapter(x);
        root.addView(s);
        return s;
    }

    private void tombol(String judul, Runnable r) {
        Button b = new Button(act);
        b.setText(judul);
        b.setAllCaps(false);
        b.setOnClickListener(v -> r.run());
        root.addView(b);
    }
}
