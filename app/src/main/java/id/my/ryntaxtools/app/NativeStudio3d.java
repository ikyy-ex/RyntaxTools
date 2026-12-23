package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.opengl.Matrix;
import android.view.MotionEvent;
import android.widget.*;
import java.io.*;
import java.nio.*;
import java.util.*;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/* Studio 3D native: bentuk, ukuran, rentang slider, ekspor PNG/GLB mengikuti web. */
class NativeStudio3d implements GLSurfaceView.Renderer {
    static final int PNG = 8001, GLB = 8002;
    private static NativeStudio3d aktif;
    private static final String[] BENTUK = {"Kubus", "Bola", "Tabung", "Kerucut", "Donat"};
    private static final String[] NAMA = {"Ukuran", "Kiri / kanan", "Bawah / atas", "Belakang / depan", "Putar X", "Putar Y"};
    private static final int[] MIN = {2, -30, -30, -30, -180, -180}, MAX = {30, 30, 30, 30, 180, 180};

    private static final class Objek {
        String nama; int bentuk, warna; final int[] n = {10, 0, 0, 0, 0, 0};
        float[] model() {
            float[] m = new float[16];
            Matrix.setIdentityM(m, 0);
            Matrix.translateM(m, 0, n[1] / 10f, n[2] / 10f, n[3] / 10f);
            Matrix.rotateM(m, 0, n[4], 1, 0, 0);
            Matrix.rotateM(m, 0, n[5], 0, 1, 0);
            Matrix.scaleM(m, 0, n[0] / 10f, n[0] / 10f, n[0] / 10f);
            return m;
        }
    }

    private final Activity act;
    private final GLSurfaceView gl;
    private final Spinner bentuk, daftar;
    private final ArrayAdapter<String> nama;
    private final EditText warna;
    private final SeekBar[] geser = new SeekBar[6];
    private TextView status;
    private final List<Objek> objek = Collections.synchronizedList(new ArrayList<>());
    private final float[][] jala = new float[5][];
    private int nomor, prog, w, h;
    private volatile float putarY;
    private float x0;

    static void pasang(Activity a, LinearLayout root) { aktif = new NativeStudio3d(a, root); }

    private NativeStudio3d(Activity a, LinearLayout root) {
        act = a;
        for (int i = 0; i < 5; i++) jala[i] = buat(i);
        bentuk = new Spinner(a);
        bentuk.setAdapter(new ArrayAdapter<>(a, android.R.layout.simple_spinner_dropdown_item, BENTUK));
        root.addView(bentuk);
        tombol(root, "Tambah objek").setOnClickListener(v -> tambah());
        nama = new ArrayAdapter<>(a, android.R.layout.simple_spinner_dropdown_item);
        daftar = new Spinner(a);
        daftar.setAdapter(nama);
        root.addView(daftar);
        tombol(root, "Hapus objek").setOnClickListener(v -> {
            int i = daftar.getSelectedItemPosition();
            if (i < 0 || i >= objek.size()) return;
            objek.remove(i);
            nama.remove(nama.getItem(i));
            sinkron();
        });
        gl = new GLSurfaceView(a);
        gl.setEGLContextClientVersion(2);
        gl.setRenderer(this);
        gl.setRenderMode(GLSurfaceView.RENDERMODE_WHEN_DIRTY);
        root.addView(gl, new LinearLayout.LayoutParams(-1, (int) (360 * a.getResources().getDisplayMetrics().density)));
        gl.setOnTouchListener((v, e) -> {
            v.getParent().requestDisallowInterceptTouchEvent(true);
            if (e.getAction() == MotionEvent.ACTION_MOVE) { putarY += (e.getX() - x0) * 0.4f; gl.requestRender(); }
            x0 = e.getX();
            return true;
        });
        teks(root, "Warna (#rrggbb)");
        warna = new EditText(a);
        warna.setSingleLine();
        warna.setText("#4f8cff");
        root.addView(warna);
        tombol(root, "Terapkan warna").setOnClickListener(v -> {
            Objek o = terpilih();
            if (o != null && warna.getText().toString().matches("#[0-9a-fA-F]{6}")) { o.warna = Color.parseColor(warna.getText().toString()); gl.requestRender(); }
        });
        for (int i = 0; i < 6; i++) {
            final int k = i;
            teks(root, NAMA[i]);
            geser[i] = new SeekBar(a);
            geser[i].setMax(MAX[i] - MIN[i]);
            geser[i].setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
                public void onProgressChanged(SeekBar s, int p, boolean dariUser) {
                    Objek o = terpilih();
                    if (dariUser && o != null) { o.n[k] = p + MIN[k]; gl.requestRender(); }
                }
                public void onStartTrackingTouch(SeekBar s) { }
                public void onStopTrackingTouch(SeekBar s) { }
            });
            root.addView(geser[i]);
        }
        daftar.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            public void onItemSelected(AdapterView<?> p, android.view.View v, int n, long id) { sinkron(); }
            public void onNothingSelected(AdapterView<?> p) { }
        });
        tombol(root, "Unduh PNG").setOnClickListener(v -> simpanKe("image/png", "studio-3d.png", PNG));
        tombol(root, "Unduh GLB").setOnClickListener(v -> {
            if (objek.isEmpty()) status.setText("Tambahkan objek dulu.");
            else simpanKe("model/gltf-binary", "studio-3d.glb", GLB);
        });
        status = teks(root, "");
        tambah();
        RxGaya.pasang(root);
    }

    private Button tombol(LinearLayout r, String t) { Button b = new Button(act); b.setText(t); b.setAllCaps(false); r.addView(b); return b; }
    private TextView teks(LinearLayout r, String t) { TextView v = new TextView(act); v.setText(t); r.addView(v); return v; }
    private void simpanKe(String mime, String file, int req) {
        act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType(mime).putExtra(Intent.EXTRA_TITLE, file), req);
    }
    private Objek terpilih() {
        int i = daftar.getSelectedItemPosition();
        return i >= 0 && i < objek.size() ? objek.get(i) : null;
    }
    private void sinkron() {
        Objek o = terpilih();
        if (o != null) {
            for (int i = 0; i < 6; i++) geser[i].setProgress(o.n[i] - MIN[i]);
            warna.setText(String.format("#%06x", o.warna & 0xffffff));
        }
        gl.requestRender();
    }
    private void tambah() {
        if (objek.size() >= 30) { status.setText("Maksimal 30 objek."); return; }
        Objek o = new Objek();
        o.bentuk = bentuk.getSelectedItemPosition() < 0 ? 0 : bentuk.getSelectedItemPosition();
        String c = warna == null ? "" : warna.getText().toString();
        o.warna = c.matches("#[0-9a-fA-F]{6}") ? Color.parseColor(c) : 0xff4f8cff;
        o.n[1] = (nomor % 5) * 4;
        o.nama = "Objek " + (++nomor) + " (" + BENTUK[o.bentuk] + ")";
        objek.add(o);
        nama.add(o.nama);
        daftar.setSelection(objek.size() - 1);
        sinkron();
    }

    /* ---- geometri: tiap titik = posisi(3) + normal(3) ---- */
    private interface Permukaan { float[] di(double u, double v); }

    private static void rakit(List<float[]> k, int su, int sv, Permukaan f) {
        int[][] s = {{0, 0}, {1, 0}, {0, 1}, {0, 1}, {1, 0}, {1, 1}};
        for (int i = 0; i < su; i++) for (int j = 0; j < sv; j++) for (int[] t : s) k.add(f.di((double) (i + t[0]) / su, (double) (j + t[1]) / sv));
    }

    private static float[] titik(double... d) {
        float[] f = new float[d.length];
        for (int i = 0; i < d.length; i++) f[i] = (float) d[i];
        return f;
    }

    private static float[] buat(int b) {
        List<float[]> k = new ArrayList<>();
        final double T = 2 * Math.PI;
        if (b == 0) {
            for (int a = 0; a < 3; a++) for (int s = -1; s <= 1; s += 2) {
                final int sb = a, arah = s;
                rakit(k, 1, 1, (u, v) -> {
                    double[] d = new double[6];
                    d[sb] = .5 * arah; d[(sb + 1) % 3] = u - .5; d[(sb + 2) % 3] = v - .5; d[3 + sb] = arah;
                    return titik(d);
                });
            }
        } else if (b == 1) {
            rakit(k, 32, 20, (u, v) -> {
                double x = Math.sin(v * Math.PI) * Math.cos(u * T), y = Math.cos(v * Math.PI), z = Math.sin(v * Math.PI) * Math.sin(u * T);
                return titik(.6 * x, .6 * y, .6 * z, x, y, z);
            });
        } else if (b == 2 || b == 3) {
            double r = b == 2 ? .5 : .6, t = b == 2 ? 1 : 1.2, atas = b == 2 ? .5 : 0, miring = b == 2 ? 0 : r / t;
            rakit(k, 32, 1, (u, v) -> {
                double s = Math.sin(u * T), c = Math.cos(u * T), rr = v == 0 ? r : atas, p = Math.sqrt(1 + miring * miring);
                return titik(rr * s, (v - .5) * t, rr * c, s / p, miring / p, c / p);
            });
            rakit(k, 32, 1, (u, v) -> titik(v * r * Math.sin(u * T), -t / 2, v * r * Math.cos(u * T), 0, -1, 0));
            if (atas > 0) rakit(k, 32, 1, (u, v) -> titik(v * atas * Math.sin(u * T), t / 2, v * atas * Math.cos(u * T), 0, 1, 0));
        } else {
            rakit(k, 48, 16, (u, v) -> {
                double cu = Math.cos(u * T), su = Math.sin(u * T), cv = Math.cos(v * T), sv = Math.sin(v * T);
                return titik((.5 + .2 * cv) * cu, (.5 + .2 * cv) * su, .2 * sv, cv * cu, cv * su, sv);
            });
        }
        float[] hasil = new float[k.size() * 6];
        for (int i = 0; i < k.size(); i++) System.arraycopy(k.get(i), 0, hasil, i * 6, 6);
        return hasil;
    }

    /* ---- render ---- */
    @Override public void onSurfaceCreated(GL10 g, EGLConfig c) {
        prog = GLES20.glCreateProgram();
        String[] kode = {"attribute vec3 p,n;uniform mat4 M,R;varying vec3 vn;void main(){vn=(R*vec4(n,0.)).xyz;gl_Position=M*vec4(p,1.);}",
            "precision mediump float;uniform vec3 C;varying vec3 vn;void main(){vec3 n=normalize(vn);float l=mix(.33,1.,n.y*.5+.5)*.8+max(dot(n,normalize(vec3(3.,5.,4.))),0.)*.45;gl_FragColor=vec4(C*l,1.);}"};
        for (int i = 0; i < 2; i++) {
            int s = GLES20.glCreateShader(i == 0 ? GLES20.GL_VERTEX_SHADER : GLES20.GL_FRAGMENT_SHADER);
            GLES20.glShaderSource(s, kode[i]); GLES20.glCompileShader(s); GLES20.glAttachShader(prog, s);
        }
        GLES20.glBindAttribLocation(prog, 0, "p");
        GLES20.glBindAttribLocation(prog, 1, "n");
        GLES20.glLinkProgram(prog);
    }

    @Override public void onSurfaceChanged(GL10 g, int lebar, int tinggi) { w = lebar; h = tinggi; GLES20.glViewport(0, 0, w, h); }

    @Override public void onDrawFrame(GL10 g) {
        GLES20.glClearColor(0xdf / 255f, 0xe3 / 255f, 0xe8 / 255f, 1);
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT | GLES20.GL_DEPTH_BUFFER_BIT);
        GLES20.glEnable(GLES20.GL_DEPTH_TEST);
        GLES20.glUseProgram(prog);
        float[] p = new float[16], v = new float[16], vp = new float[16];
        Matrix.perspectiveM(p, 0, 40, (float) w / h, .1f, 100);
        Matrix.setLookAtM(v, 0, 2.5f, 1.5f, 5, 0, 0, 0, 0, 1, 0);
        Matrix.multiplyMM(vp, 0, p, 0, v, 0);
        Matrix.rotateM(vp, 0, putarY, 0, 1, 0);
        synchronized (objek) {
            for (Objek o : objek) {
                float[] m = o.model(), mvp = new float[16];
                Matrix.multiplyMM(mvp, 0, vp, 0, m, 0);
                GLES20.glUniformMatrix4fv(GLES20.glGetUniformLocation(prog, "M"), 1, false, mvp, 0);
                GLES20.glUniformMatrix4fv(GLES20.glGetUniformLocation(prog, "R"), 1, false, m, 0);
                GLES20.glUniform3f(GLES20.glGetUniformLocation(prog, "C"), Color.red(o.warna) / 255f, Color.green(o.warna) / 255f, Color.blue(o.warna) / 255f);
                FloatBuffer b = ByteBuffer.allocateDirect(jala[o.bentuk].length * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
                b.put(jala[o.bentuk]);
                for (int a = 0; a < 2; a++) {
                    b.position(a * 3);
                    GLES20.glVertexAttribPointer(a, 3, GLES20.GL_FLOAT, false, 24, b);
                    GLES20.glEnableVertexAttribArray(a);
                }
                GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, jala[o.bentuk].length / 6);
            }
        }
    }

    /* ---- ekspor ---- */
    private static double linear(int c) { return Math.pow(c / 255.0, 2.2); }

    private void tulisGlb(OutputStream out) throws IOException {
        StringBuilder nodes = new StringBuilder(), meshes = new StringBuilder(), mats = new StringBuilder(), acc = new StringBuilder(), views = new StringBuilder(), akar = new StringBuilder();
        ByteArrayOutputStream bin = new ByteArrayOutputStream();
        synchronized (objek) {
            for (int i = 0; i < objek.size(); i++) {
                Objek o = objek.get(i);
                float[] d = jala[o.bentuk], lo = {9, 9, 9}, hi = {-9, -9, -9};
                ByteBuffer b = ByteBuffer.allocate(d.length * 4).order(ByteOrder.LITTLE_ENDIAN);
                for (int j = 0; j < d.length; j++) {
                    b.putFloat(d[j]);
                    if (j % 6 < 3) { lo[j % 6] = Math.min(lo[j % 6], d[j]); hi[j % 6] = Math.max(hi[j % 6], d[j]); }
                }
                String koma = i > 0 ? "," : "";
                views.append(koma).append("{\"buffer\":0,\"byteOffset\":").append(bin.size()).append(",\"byteLength\":").append(d.length * 4).append(",\"byteStride\":24}");
                acc.append(koma).append("{\"bufferView\":").append(i).append(",\"componentType\":5126,\"type\":\"VEC3\",\"count\":").append(d.length / 6)
                    .append(",\"min\":").append(Arrays.toString(lo)).append(",\"max\":").append(Arrays.toString(hi)).append("},{\"bufferView\":").append(i)
                    .append(",\"byteOffset\":12,\"componentType\":5126,\"type\":\"VEC3\",\"count\":").append(d.length / 6).append('}');
                mats.append(koma).append("{\"pbrMetallicRoughness\":{\"baseColorFactor\":[").append(linear(Color.red(o.warna))).append(',').append(linear(Color.green(o.warna)))
                    .append(',').append(linear(Color.blue(o.warna))).append(",1],\"metallicFactor\":0,\"roughnessFactor\":0.6}}");
                meshes.append(koma).append("{\"primitives\":[{\"attributes\":{\"POSITION\":").append(i * 2).append(",\"NORMAL\":").append(i * 2 + 1).append("},\"material\":").append(i).append("}]}");
                nodes.append(koma).append("{\"name\":\"").append(o.nama).append("\",\"mesh\":").append(i).append(",\"matrix\":").append(Arrays.toString(o.model())).append('}');
                akar.append(koma).append(i);
                bin.write(b.array());
            }
        }
        String json = "{\"asset\":{\"version\":\"2.0\"},\"scene\":0,\"scenes\":[{\"nodes\":[" + akar + "]}],\"nodes\":[" + nodes + "],\"meshes\":[" + meshes
            + "],\"materials\":[" + mats + "],\"accessors\":[" + acc + "],\"bufferViews\":[" + views + "],\"buffers\":[{\"byteLength\":" + bin.size() + "}]}";
        while (json.getBytes("UTF-8").length % 4 != 0) json += " ";
        byte[] j = json.getBytes("UTF-8");
        ByteBuffer kepala = ByteBuffer.allocate(20).order(ByteOrder.LITTLE_ENDIAN);
        kepala.putInt(0x46546C67).putInt(2).putInt(28 + j.length + bin.size()).putInt(j.length).putInt(0x4E4F534A);
        out.write(kepala.array());
        out.write(j);
        out.write(ByteBuffer.allocate(8).order(ByteOrder.LITTLE_ENDIAN).putInt(bin.size()).putInt(0x004E4942).array());
        bin.writeTo(out);
    }

    static void terima(int req, int code, Intent d) {
        NativeStudio3d k = aktif;
        if ((req != PNG && req != GLB) || k == null || code != Activity.RESULT_OK || d == null || d.getData() == null) return;
        Uri u = d.getData();
        k.gl.queueEvent(() -> {
            String pesan = "Tersimpan.";
            try (OutputStream o = k.act.getContentResolver().openOutputStream(u)) {
                if (req == GLB) k.tulisGlb(o);
                else {
                    k.onDrawFrame(null);
                    ByteBuffer px = ByteBuffer.allocateDirect(k.w * k.h * 4);
                    GLES20.glReadPixels(0, 0, k.w, k.h, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, px);
                    Bitmap b = Bitmap.createBitmap(k.w, k.h, Bitmap.Config.ARGB_8888);
                    b.copyPixelsFromBuffer(px);
                    android.graphics.Matrix balik = new android.graphics.Matrix();
                    balik.preScale(1, -1);
                    Bitmap.createBitmap(b, 0, 0, k.w, k.h, balik, false).compress(Bitmap.CompressFormat.PNG, 100, o);
                }
            } catch (Exception e) { pesan = "Gagal menyimpan file."; }
            String t = pesan;
            k.act.runOnUiThread(() -> k.status.setText(t));
        });
    }
}
