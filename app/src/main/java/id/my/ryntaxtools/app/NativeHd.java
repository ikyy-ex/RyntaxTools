package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.*;
import android.net.Uri;
import android.opengl.*;
import android.widget.*;
import java.io.*;
import java.nio.*;
import java.util.Scanner;

/* Video/Foto HD (foto): shader, preset, dan slider sama dengan web. */
class NativeHd {
    static final int PILIH = 7801, SIMPAN = 7802;
    private static NativeHd aktif;
    private static final int[] SISI = {0, 1280, 1920, 2560, 3840};
    private static final String[] KUNCI = {"uSh", "uDn", "uCl", "uCt", "uSa", "uBr", "uWm", "uSd"};
    private static final String[] NAMA = {"Ketajaman", "Reduksi noise", "Kejernihan", "Kontras", "Saturasi", "Kecerahan", "Suhu warna", "Angkat bayangan"};
    private static final int[] MIN = {0, 0, 0, -100, -100, -100, -100, 0};
    private static final int[][] PRESET = {{35,25,20,0,8,0,0,10}, {70,20,50,12,12,0,0,10}, {25,55,10,6,5,3,10,22}, {85,15,30,35,-10,5,0,0}, {50,25,40,16,35,0,5,10}};

    private final Activity act;
    private final SeekBar[] geser = new SeekBar[8];
    private final Spinner res, preset, format;
    private final CheckBox auto;
    private final Button proses, unduh;
    private final TextView status;
    private final ImageView lihat;
    private Uri uri;
    private Bitmap hasil;

    static void pasang(Activity a, LinearLayout root) { aktif = new NativeHd(a, root); }

    private NativeHd(Activity a, LinearLayout root) {
        act = a;
        tombol(root, "Pilih foto").setOnClickListener(v -> act.startActivityForResult(
            new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PILIH));
        label(root, "Resolusi output");
        res = pilihan(root, "Asli", "HD 720p", "Full HD 1080p", "2K QHD", "4K UHD");
        res.setSelection(4);
        label(root, "Preset peningkatan");
        preset = pilihan(root, "Natural", "Detail Tajam", "Potret Halus", "Dokumen / Teks", "Vivid");
        for (int i = 0; i < 8; i++) {
            label(root, NAMA[i]);
            geser[i] = new SeekBar(a);
            geser[i].setMax(100 - MIN[i]);
            root.addView(geser[i]);
        }
        preset.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            public void onItemSelected(AdapterView<?> p, android.view.View v, int n, long id) {
                for (int i = 0; i < 8; i++) geser[i].setProgress(PRESET[n][i] - MIN[i]);
            }
            public void onNothingSelected(AdapterView<?> p) { }
        });
        auto = new CheckBox(a);
        auto.setText("Perbaiki cahaya otomatis");
        auto.setChecked(true);
        root.addView(auto);
        format = pilihan(root, "JPG", "PNG (tanpa kompresi)");
        proses = tombol(root, "Tingkatkan");
        proses.setOnClickListener(v -> mulai());
        status = label(root, "");
        lihat = new ImageView(a);
        lihat.setAdjustViewBounds(true);
        root.addView(lihat);
        unduh = tombol(root, "Unduh");
        unduh.setEnabled(false);
        unduh.setOnClickListener(v -> {
            boolean png = format.getSelectedItemPosition() == 1;
            act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType(png ? "image/png" : "image/jpeg")
                .putExtra(Intent.EXTRA_TITLE, png ? "foto-hd.png" : "foto-hd.jpg"), SIMPAN);
        });
        tombol(root, "Mode Video (versi web)").setOnClickListener(v -> act.startActivity(
            new Intent(act, MainActivity.class).putExtra("rx_tool", "hd-upscaler")));
        RxGaya.pasang(root);
    }

    private Button tombol(LinearLayout r, String t) { Button b = new Button(act); b.setText(t); b.setAllCaps(false); r.addView(b); return b; }
    private TextView label(LinearLayout r, String t) { TextView v = new TextView(act); v.setText(t); r.addView(v); return v; }
    private Spinner pilihan(LinearLayout r, String... isi) {
        Spinner s = new Spinner(act);
        s.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, isi));
        r.addView(s);
        return s;
    }

    private void mulai() {
        if (uri == null) { status.setText("Pilih foto dulu."); return; }
        final Uri sumber = uri;
        final int sisi = SISI[res.getSelectedItemPosition()];
        final boolean otomatis = auto.isChecked();
        final float[] n = new float[8];
        for (int i = 0; i < 8; i++) n[i] = geser[i].getProgress() + MIN[i];
        proses.setEnabled(false); unduh.setEnabled(false);
        status.setText("Memproses…");
        new Thread(() -> {
            Bitmap b = null;
            try { b = olah(baca(sumber), sisi, n, otomatis); }
            catch (Exception | OutOfMemoryError e) { android.util.Log.e("NativeHd", "gagal", e); }
            final Bitmap k = b;
            act.runOnUiThread(() -> {
                proses.setEnabled(true);
                if (k == null) { status.setText("Gagal. Coba resolusi lebih kecil."); return; }
                hasil = k; unduh.setEnabled(true);
                lihat.setImageBitmap(Bitmap.createScaledBitmap(k, 1080, Math.max(1, 1080 * k.getHeight() / k.getWidth()), true));
                status.setText("Selesai: " + k.getWidth() + " × " + k.getHeight());
            });
        }).start();
    }

    private Bitmap baca(Uri u) throws IOException {
        if (android.os.Build.VERSION.SDK_INT >= 28)
            return ImageDecoder.decodeBitmap(ImageDecoder.createSource(act.getContentResolver(), u), (d, info, s) -> {
                d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                int m = Math.max(info.getSize().getWidth(), info.getSize().getHeight());
                if (m > 4096) d.setTargetSampleSize((m + 4095) / 4096);
            });
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        try (InputStream in = act.getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(in, null, o); }
        o.inSampleSize = 1;
        while (Math.max(o.outWidth, o.outHeight) / o.inSampleSize > 4096) o.inSampleSize *= 2;
        o.inJustDecodeBounds = false;
        try (InputStream in = act.getContentResolver().openInputStream(u)) { return BitmapFactory.decodeStream(in, null, o); }
    }

    private float[] level(Bitmap src) {
        Bitmap c = Bitmap.createScaledBitmap(src, 96, Math.max(1, Math.round(96f * src.getHeight() / src.getWidth())), true);
        int[] p = new int[c.getWidth() * c.getHeight()], h = new int[256];
        c.getPixels(p, 0, c.getWidth(), 0, 0, c.getWidth(), c.getHeight());
        for (int x : p) h[(int) (0.299 * Color.red(x) + 0.587 * Color.green(x) + 0.114 * Color.blue(x))]++;
        int lo = 0, hi = 255;
        for (int v = 0, a = 0; v < 256; v++) { a += h[v]; if (a >= p.length * 0.004) { lo = v; break; } }
        for (int v = 255, a = 0; v >= 0; v--) { a += h[v]; if (a >= p.length * 0.004) { hi = v; break; } }
        if (hi - lo < 64) { lo = 0; hi = 255; }
        return new float[]{lo / 255f, hi / 255f};
    }

    private String aset(String nama) throws IOException {
        try (Scanner s = new Scanner(act.getAssets().open(nama), "UTF-8")) { return s.useDelimiter("\\A").next(); }
    }

    private int program(String fs) throws IOException {
        int p = GLES20.glCreateProgram();
        int[] jenis = {GLES20.GL_VERTEX_SHADER, GLES20.GL_FRAGMENT_SHADER};
        String[] kode = {aset("hd_vs.glsl"), aset(fs)};
        for (int i = 0; i < 2; i++) {
            int s = GLES20.glCreateShader(jenis[i]);
            GLES20.glShaderSource(s, kode[i]); GLES20.glCompileShader(s); GLES20.glAttachShader(p, s);
        }
        GLES20.glBindAttribLocation(p, 0, "p");
        GLES20.glLinkProgram(p);
        int[] ok = new int[1];
        GLES20.glGetProgramiv(p, GLES20.GL_LINK_STATUS, ok, 0);
        if (ok[0] == 0) throw new IOException("shader");
        return p;
    }

    private static int tekstur() {
        int[] t = new int[1];
        GLES20.glGenTextures(1, t, 0);
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, t[0]);
        for (int k : new int[]{GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_TEXTURE_MAG_FILTER}) GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, k, GLES20.GL_LINEAR);
        for (int k : new int[]{GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_TEXTURE_WRAP_T}) GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, k, GLES20.GL_CLAMP_TO_EDGE);
        return t[0];
    }

    private static void u(int p, String n, float v) { GLES20.glUniform1f(GLES20.glGetUniformLocation(p, n), v); }

    private Bitmap olah(Bitmap src, int sisi, float[] n, boolean otomatis) throws IOException {
        int sw = src.getWidth(), sh = src.getHeight();
        float skala = sisi == 0 ? 1 : (float) sisi / Math.max(sw, sh);
        int w = Math.round(sw * skala), h = Math.round(sh * skala);
        float[] lv = otomatis ? level(src) : new float[]{0, 1};
        EGLDisplay d = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY);
        int[] ver = new int[2];
        EGL14.eglInitialize(d, ver, 0, ver, 1);
        EGLConfig[] c = new EGLConfig[1];
        EGL14.eglChooseConfig(d, new int[]{EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, EGL14.EGL_SURFACE_TYPE, EGL14.EGL_PBUFFER_BIT, EGL14.EGL_NONE}, 0, c, 0, 1, new int[1], 0);
        EGLContext ctx = EGL14.eglCreateContext(d, c[0], EGL14.EGL_NO_CONTEXT, new int[]{EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE}, 0);
        EGLSurface s = EGL14.eglCreatePbufferSurface(d, c[0], new int[]{EGL14.EGL_WIDTH, 1, EGL14.EGL_HEIGHT, 1, EGL14.EGL_NONE}, 0);
        try {
            EGL14.eglMakeCurrent(d, s, s, ctx);
            int p1 = program("hd_fs1.glsl"), p2 = program("hd_fs2.glsl");
            FloatBuffer q = ByteBuffer.allocateDirect(32).order(ByteOrder.nativeOrder()).asFloatBuffer();
            q.put(new float[]{-1, -1, 1, -1, -1, 1, 1, 1}).position(0);
            GLES20.glVertexAttribPointer(0, 2, GLES20.GL_FLOAT, false, 0, q);
            GLES20.glEnableVertexAttribArray(0);
            int masuk = tekstur();
            GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, src, 0);
            int[] tex = {tekstur(), tekstur()}, fbo = new int[2];
            GLES20.glGenFramebuffers(2, fbo, 0);
            for (int i = 0; i < 2; i++) {
                GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, tex[i]);
                GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, w, h, 0, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, null);
                GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, fbo[i]);
                GLES20.glFramebufferTexture2D(GLES20.GL_FRAMEBUFFER, GLES20.GL_COLOR_ATTACHMENT0, GLES20.GL_TEXTURE_2D, tex[i], 0);
                if (GLES20.glCheckFramebufferStatus(GLES20.GL_FRAMEBUFFER) != GLES20.GL_FRAMEBUFFER_COMPLETE) throw new IOException("ukuran");
            }
            GLES20.glViewport(0, 0, w, h);
            GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, fbo[0]);
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, masuk);
            GLES20.glUseProgram(p1);
            GLES20.glUniform2f(GLES20.glGetUniformLocation(p1, "uSize"), sw, sh);
            u(p1, "uF", 1);
            GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
            GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, fbo[1]);
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, tex[0]);
            GLES20.glUseProgram(p2);
            u(p2, "uF", 1); // glReadPixels mulai dari baris bawah
            GLES20.glUniform2f(GLES20.glGetUniformLocation(p2, "uPx"), 1f / w, 1f / h);
            float[] skl = {1/50f, 1/100f, 1/100f, 1/200f, 1/100f, 1/100f, 1/100f, 1/100f};
            for (int i = 0; i < 8; i++) u(p2, KUNCI[i], (i == 3 || i == 4 ? 1 : 0) + n[i] * skl[i]);
            u(p2, "uStep", (float) Math.max(1, Math.sqrt((double) w / sw)));
            u(p2, "uLo", lv[0]);
            u(p2, "uGain", 1 / Math.max(.2f, lv[1] - lv[0]));
            GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
            ByteBuffer px = ByteBuffer.allocateDirect(w * h * 4);
            GLES20.glReadPixels(0, 0, w, h, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, px);
            if (GLES20.glGetError() != GLES20.GL_NO_ERROR) throw new IOException("gpu");
            Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            out.copyPixelsFromBuffer(px);
            return out;
        } finally {
            EGL14.eglMakeCurrent(d, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT);
            EGL14.eglDestroySurface(d, s);
            EGL14.eglDestroyContext(d, ctx);
        }
    }

    static void terima(int req, int code, Intent data) {
        NativeHd k = aktif;
        if ((req != PILIH && req != SIMPAN) || k == null || code != Activity.RESULT_OK || data == null || data.getData() == null) return;
        Uri u = data.getData();
        if (req == PILIH) { k.uri = u; k.unduh.setEnabled(false); k.status.setText("Foto dipilih."); return; }
        Bitmap b = k.hasil;
        if (b == null) return;
        boolean png = k.format.getSelectedItemPosition() == 1;
        new Thread(() -> {
            String pesan = "Tersimpan.";
            try (OutputStream o = k.act.getContentResolver().openOutputStream(u)) {
                if (!b.compress(png ? Bitmap.CompressFormat.PNG : Bitmap.CompressFormat.JPEG, 95, o)) pesan = "Gagal menyimpan file.";
            } catch (Exception e) { pesan = "Gagal menyimpan file."; }
            String t = pesan;
            k.act.runOnUiThread(() -> k.status.setText(t));
        }).start();
    }
}
