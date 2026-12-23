package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.*;
import android.net.Uri;
import android.opengl.*;
import android.text.*;
import android.view.MotionEvent;
import android.widget.*;
import java.io.*;
import java.nio.*;
import java.util.*;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/* Mockup 3D native (OpenGL ES 2): ukuran produk dan kamera mengikuti web. */
class NativeMockup implements GLSurfaceView.Renderer {
    static final int PILIH = 7901, SIMPAN = 7902;
    private static NativeMockup aktif;

    private final Activity act;
    private final GLSurfaceView gl;
    private final Spinner jenis;
    private final EditText warna, latar;
    private final TextView status;
    private volatile int produk, cBadan = 0xff222222, cLatar = 0xffdfe3e8;
    private volatile float putarY, putarX;
    private volatile Bitmap gambar;
    private Bitmap terpasang, hasil;
    private int prog, tex, w, h;
    private float x0, y0;

    static void pasang(Activity a, LinearLayout root) { aktif = new NativeMockup(a, root); }

    private NativeMockup(Activity a, LinearLayout root) {
        act = a;
        tombol(root, "Pilih gambar desain").setOnClickListener(v -> act.startActivityForResult(
            new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PILIH));
        jenis = new Spinner(a);
        jenis.setAdapter(new ArrayAdapter<>(a, android.R.layout.simple_spinner_dropdown_item, new String[]{"Ponsel", "Kemasan", "Mug", "Bingkai poster"}));
        root.addView(jenis);
        warna = isian(root, "Warna produk", "#222222");
        latar = isian(root, "Latar", "#dfe3e8");
        gl = new GLSurfaceView(a);
        gl.setEGLContextClientVersion(2);
        gl.setRenderer(this);
        gl.setRenderMode(GLSurfaceView.RENDERMODE_WHEN_DIRTY);
        root.addView(gl, new LinearLayout.LayoutParams(-1, (int) (360 * a.getResources().getDisplayMetrics().density)));
        gl.setOnTouchListener((v, e) -> {
            v.getParent().requestDisallowInterceptTouchEvent(true);
            if (e.getAction() == MotionEvent.ACTION_MOVE) {
                putarY += (e.getX() - x0) * 0.4f;
                putarX = Math.max(-60, Math.min(60, putarX + (e.getY() - y0) * 0.3f));
                gl.requestRender();
            }
            x0 = e.getX(); y0 = e.getY();
            return true;
        });
        jenis.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            public void onItemSelected(AdapterView<?> p, android.view.View v, int n, long id) { produk = n; gl.requestRender(); }
            public void onNothingSelected(AdapterView<?> p) { }
        });
        tombol(root, "Unduh PNG").setOnClickListener(v -> act.startActivityForResult(
            new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("image/png").putExtra(Intent.EXTRA_TITLE, "mockup-3d.png"), SIMPAN));
        status = new TextView(a);
        root.addView(status);
        RxGaya.pasang(root);
    }

    private Button tombol(LinearLayout r, String t) { Button b = new Button(act); b.setText(t); b.setAllCaps(false); r.addView(b); return b; }

    private EditText isian(LinearLayout r, String judul, String awal) {
        TextView t = new TextView(act); t.setText(judul + " (#rrggbb)"); r.addView(t);
        EditText e = new EditText(act); e.setSingleLine(); e.setText(awal); r.addView(e);
        e.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
            public void onTextChanged(CharSequence s, int a, int b, int c) { }
            public void afterTextChanged(Editable s) {
                if (!s.toString().matches("#[0-9a-fA-F]{6}")) return;
                if (e == warna) cBadan = Color.parseColor(s.toString()); else cLatar = Color.parseColor(s.toString());
                gl.requestRender();
            }
        });
        return e;
    }

    /* ---- render ---- */
    @Override public void onSurfaceCreated(GL10 g, EGLConfig c) {
        prog = GLES20.glCreateProgram();
        shader(GLES20.GL_VERTEX_SHADER, "attribute vec3 p,n;attribute vec2 t;uniform mat4 M,R;varying vec3 vn;varying vec2 vt;void main(){vn=(R*vec4(n,0.)).xyz;vt=t;gl_Position=M*vec4(p,1.);}");
        shader(GLES20.GL_FRAGMENT_SHADER, "precision mediump float;uniform vec3 C;uniform float T;uniform sampler2D S;varying vec3 vn;varying vec2 vt;void main(){vec3 n=normalize(vn);"
            + "float l=mix(.33,1.,n.y*.5+.5)*.8+max(dot(n,normalize(vec3(3.,5.,4.))),0.)*.45;vec3 c=mix(C,texture2D(S,vt).rgb,T);gl_FragColor=vec4(c*l,1.);}");
        GLES20.glLinkProgram(prog);
        int[] id = new int[1];
        GLES20.glGenTextures(1, id, 0);
        tex = id[0];
        terpasang = null;
    }

    private void shader(int jns, String kode) {
        int s = GLES20.glCreateShader(jns);
        GLES20.glShaderSource(s, kode); GLES20.glCompileShader(s); GLES20.glAttachShader(prog, s);
    }

    @Override public void onSurfaceChanged(GL10 g, int lebar, int tinggi) { w = lebar; h = tinggi; GLES20.glViewport(0, 0, w, h); }

    private interface Titik { float[] di(float u, float v); } // hasil: x,y,z,nx,ny,nz

    private void jala(Titik f, int su, int sv, float rasio) {
        float[] d = new float[su * sv * 48];
        int k = 0;
        int[][] sudut = {{0, 0}, {1, 0}, {0, 1}, {0, 1}, {1, 0}, {1, 1}};
        for (int i = 0; i < su; i++) for (int j = 0; j < sv; j++) for (int[] s : sudut) {
            float u = (float) (i + s[0]) / su, v = (float) (j + s[1]) / sv;
            System.arraycopy(f.di(u, v), 0, d, k, 6);
            d[k + 6] = u; d[k + 7] = 1 - v; k += 8;
        }
        FloatBuffer b = ByteBuffer.allocateDirect(d.length * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        b.put(d);
        String[] nama = {"p", "n", "t"};
        int[] besar = {3, 3, 2}, mulai = {0, 3, 6};
        for (int i = 0; i < 3; i++) {
            int a = GLES20.glGetAttribLocation(prog, nama[i]);
            b.position(mulai[i]);
            GLES20.glVertexAttribPointer(a, besar[i], GLES20.GL_FLOAT, false, 32, b);
            GLES20.glEnableVertexAttribArray(a);
        }
        float t = 0;
        if (rasio > 0 && gambar != null) { pasangTekstur(rasio); t = 1; }
        int c = rasio > 0 && gambar == null ? Color.WHITE : cBadan;
        GLES20.glUniform3f(GLES20.glGetUniformLocation(prog, "C"), Color.red(c) / 255f, Color.green(c) / 255f, Color.blue(c) / 255f);
        GLES20.glUniform1f(GLES20.glGetUniformLocation(prog, "T"), t);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, su * sv * 6);
    }

    private void pasangTekstur(float r) {
        Bitmap src = gambar;
        int cw = Math.round(1024 * Math.min(1, r)), ch = Math.round(1024 / Math.max(1, r));
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, tex);
        if (terpasang == src && lastW == cw && lastH == ch) return;
        Bitmap c = Bitmap.createBitmap(cw, ch, Bitmap.Config.ARGB_8888);
        float k = Math.max((float) cw / src.getWidth(), (float) ch / src.getHeight());
        float dw = src.getWidth() * k, dh = src.getHeight() * k;
        new Canvas(c).drawBitmap(src, null, new RectF((cw - dw) / 2, (ch - dh) / 2, (cw + dw) / 2, (ch + dh) / 2), new Paint(Paint.FILTER_BITMAP_FLAG));
        for (int p : new int[]{GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_TEXTURE_MAG_FILTER}) GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, p, GLES20.GL_LINEAR);
        for (int p : new int[]{GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_TEXTURE_WRAP_T}) GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, p, GLES20.GL_CLAMP_TO_EDGE);
        GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, c, 0);
        c.recycle();
        terpasang = src; lastW = cw; lastH = ch;
    }
    private int lastW, lastH;

    /* bidang datar: pusat (cx,cy,cz), sumbu lebar a, sumbu tinggi b, normal n */
    private void sisi(float[] o, float[] a, float[] b, float[] n, float rasio) {
        jala((u, v) -> new float[]{o[0] + a[0] * (u - .5f) + b[0] * (v - .5f), o[1] + a[1] * (u - .5f) + b[1] * (v - .5f),
            o[2] + a[2] * (u - .5f) + b[2] * (v - .5f), n[0], n[1], n[2]}, 1, 1, rasio);
    }

    private void balok(float x, float y, float z, float pinggir) {
        float X = x / 2, Y = y / 2, Z = z / 2;
        sisi(new float[]{0, 0, Z}, new float[]{x, 0, 0}, new float[]{0, y, 0}, new float[]{0, 0, 1}, 0);
        sisi(new float[]{0, 0, -Z}, new float[]{-x, 0, 0}, new float[]{0, y, 0}, new float[]{0, 0, -1}, 0);
        sisi(new float[]{X, 0, 0}, new float[]{0, 0, -z}, new float[]{0, y, 0}, new float[]{1, 0, 0}, 0);
        sisi(new float[]{-X, 0, 0}, new float[]{0, 0, z}, new float[]{0, y, 0}, new float[]{-1, 0, 0}, 0);
        sisi(new float[]{0, Y, 0}, new float[]{x, 0, 0}, new float[]{0, 0, -z}, new float[]{0, 1, 0}, 0);
        sisi(new float[]{0, -Y, 0}, new float[]{x, 0, 0}, new float[]{0, 0, z}, new float[]{0, -1, 0}, 0);
        sisi(new float[]{0, 0, Z + .002f}, new float[]{x - pinggir, 0, 0}, new float[]{0, y - pinggir, 0}, new float[]{0, 0, 1}, (x - pinggir) / (y - pinggir));
    }

    private void tabung(float r, float t, float awal, float panjang, float rasio) {
        jala((u, v) -> {
            double a = awal + u * panjang;
            float s = (float) Math.sin(a), c = (float) Math.cos(a);
            return new float[]{r * s, (v - .5f) * t, r * c, s, 0, c};
        }, 64, 1, rasio);
    }

    @Override public void onDrawFrame(GL10 g) {
        int bg = cLatar;
        GLES20.glClearColor(Color.red(bg) / 255f, Color.green(bg) / 255f, Color.blue(bg) / 255f, 1);
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT | GLES20.GL_DEPTH_BUFFER_BIT);
        GLES20.glEnable(GLES20.GL_DEPTH_TEST);
        GLES20.glUseProgram(prog);
        float[] p = new float[16], v = new float[16], vp = new float[16], r = new float[16], m = new float[16];
        android.opengl.Matrix.perspectiveM(p, 0, 40, (float) w / h, .1f, 100);
        android.opengl.Matrix.setLookAtM(v, 0, 2.5f, 1.5f, 5, 0, 0, 0, 0, 1, 0);
        android.opengl.Matrix.multiplyMM(vp, 0, p, 0, v, 0);
        android.opengl.Matrix.setIdentityM(r, 0);
        android.opengl.Matrix.rotateM(r, 0, putarX, 1, 0, 0);
        android.opengl.Matrix.rotateM(r, 0, putarY, 0, 1, 0);
        android.opengl.Matrix.multiplyMM(m, 0, vp, 0, r, 0);
        GLES20.glUniformMatrix4fv(GLES20.glGetUniformLocation(prog, "M"), 1, false, m, 0);
        GLES20.glUniformMatrix4fv(GLES20.glGetUniformLocation(prog, "R"), 1, false, r, 0);
        int n = produk;
        if (n == 0) balok(1.5f, 3.1f, .16f, .1f);
        else if (n == 1) balok(1.9f, 2.6f, .9f, 0);
        else if (n == 3) balok(2.2f, 3, .12f, .25f);
        else {
            tabung(1, 2.2f, 0, 6.2832f, 0);
            tabung(1.004f, 1.8f, -2.2f, 4.4f, 4.4f / 1.8f);
            for (int s = -1; s <= 1; s += 2) { // tutup atas dan bawah
                final int arah = s;
                jala((u, t) -> { double a = u * 6.2832 * arah; return new float[]{(float) Math.sin(a) * t, 1.1f * arah, (float) Math.cos(a) * t, 0, arah, 0}; }, 64, 1, 0);
            }
            jala((u, t) -> { // gagang
                double a = u * Math.PI, b = t * 2 * Math.PI;
                float ca = (float) Math.cos(a), sa = (float) Math.sin(a), cb = (float) Math.cos(b), sb = (float) Math.sin(b);
                float x = (.6f + .13f * cb) * ca, y = (.6f + .13f * cb) * sa, z = .13f * sb;
                return new float[]{z, -x, -y - 1, sb, -cb * ca, -cb * sa};
            }, 32, 12, 0);
        }
    }

    /* ---- hasil picker ---- */
    static void terima(int req, int code, Intent d) {
        NativeMockup k = aktif;
        if ((req != PILIH && req != SIMPAN) || k == null || code != Activity.RESULT_OK || d == null || d.getData() == null) return;
        if (req == PILIH) k.muat(d.getData()); else k.simpan(d.getData());
    }

    private void muat(Uri u) {
        new Thread(() -> {
            try {
                BitmapFactory.Options o = new BitmapFactory.Options();
                o.inJustDecodeBounds = true;
                try (InputStream in = act.getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(in, null, o); }
                o.inSampleSize = 1;
                while (Math.max(o.outWidth, o.outHeight) / o.inSampleSize > 1600) o.inSampleSize *= 2;
                o.inJustDecodeBounds = false;
                try (InputStream in = act.getContentResolver().openInputStream(u)) { gambar = BitmapFactory.decodeStream(in, null, o); }
                gl.requestRender();
            } catch (Exception e) { act.runOnUiThread(() -> status.setText("Gambar tidak bisa dibuka.")); }
        }).start();
    }

    private void simpan(Uri u) {
        gl.queueEvent(() -> {
            onDrawFrame(null);
            ByteBuffer px = ByteBuffer.allocateDirect(w * h * 4);
            GLES20.glReadPixels(0, 0, w, h, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, px);
            Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            b.copyPixelsFromBuffer(px);
            android.graphics.Matrix balik = new android.graphics.Matrix();
            balik.preScale(1, -1);
            hasil = Bitmap.createBitmap(b, 0, 0, w, h, balik, false);
            String pesan = "Tersimpan.";
            try (OutputStream o = act.getContentResolver().openOutputStream(u)) { hasil.compress(Bitmap.CompressFormat.PNG, 100, o); }
            catch (Exception e) { pesan = "Gagal menyimpan file."; }
            String t = pesan;
            act.runOnUiThread(() -> status.setText(t));
        });
    }
}
