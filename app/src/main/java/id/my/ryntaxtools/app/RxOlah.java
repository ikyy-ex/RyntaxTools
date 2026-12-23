package id.my.ryntaxtools.app;

import java.io.*;
import java.util.*;

/* Algoritma murni (tanpa Android) untuk GIF, vektor SVG, dan subtitle. Bisa diuji di JVM biasa. */
final class RxOlah {
    private RxOlah() { }

    /* ---------- palet (median cut) ---------- */
    static int[] palet(int[] sampel, int n, int maks) {
        int[] px = Arrays.copyOf(sampel, n);
        List<int[]> kotak = new ArrayList<>(); // {awal, akhir, kanal, rentang}
        kotak.add(kotak(px, 0, n));
        while (kotak.size() < maks) {
            int pilih = -1;
            double nilai = 0;
            for (int i = 0; i < kotak.size(); i++) {
                int[] k = kotak.get(i);
                double s = k[3] * Math.sqrt(k[1] - k[0]);
                if (k[1] - k[0] > 1 && s > nilai) { nilai = s; pilih = i; }
            }
            if (pilih < 0) break;
            int[] k = kotak.get(pilih);
            int geser = 16 - 8 * k[2];
            for (int i = k[0]; i < k[1]; i++) px[i] |= (((px[i] >> geser) & 255) ^ 128) << 24;
            Arrays.sort(px, k[0], k[1]);
            for (int i = k[0]; i < k[1]; i++) px[i] &= 0xFFFFFF;
            int tengah = (k[0] + k[1]) >>> 1;
            kotak.set(pilih, kotak(px, k[0], tengah));
            kotak.add(pilih + 1, kotak(px, tengah, k[1]));
        }
        int[] hasil = new int[kotak.size()];
        for (int i = 0; i < hasil.length; i++) {
            int[] k = kotak.get(i);
            long r = 0, g = 0, b = 0;
            for (int j = k[0]; j < k[1]; j++) { r += (px[j] >> 16) & 255; g += (px[j] >> 8) & 255; b += px[j] & 255; }
            int c = Math.max(1, k[1] - k[0]);
            hasil[i] = (int) ((r + c / 2) / c) << 16 | (int) ((g + c / 2) / c) << 8 | (int) ((b + c / 2) / c);
        }
        return hasil;
    }

    private static int[] kotak(int[] px, int a, int z) {
        int kanal = 0, rentang = -1;
        for (int c = 0; c < 3; c++) {
            int lo = 255, hi = 0;
            for (int i = a; i < z; i++) {
                int v = (px[i] >> (16 - 8 * c)) & 255;
                if (v < lo) lo = v;
                if (v > hi) hi = v;
            }
            if (hi - lo > rentang) { rentang = hi - lo; kanal = c; }
        }
        return new int[]{a, z, kanal, rentang};
    }

    /* warna 15 bit: 2 byte per piksel */
    static char kunci(int argb) {
        return (char) (((argb >> 19) & 31) << 10 | ((argb >> 11) & 31) << 5 | ((argb >> 3) & 31));
    }

    static int dekat(int[] pal, int r, int g, int b) {
        int terbaik = 0, jarak = Integer.MAX_VALUE;
        for (int i = 0; i < pal.length; i++) {
            int dr = r - ((pal[i] >> 16) & 255), dg = g - ((pal[i] >> 8) & 255), db = b - (pal[i] & 255);
            int v = 3 * dr * dr + 4 * dg * dg + 2 * db * db;
            if (v < jarak) { jarak = v; terbaik = i; }
        }
        return terbaik;
    }

    /* ---------- GIF89a, ditulis frame demi frame ---------- */
    static final class Gif {
        private final OutputStream o;
        private final int w, h, jeda;
        private final int[] pal;
        private final short[] cache = new short[32768];
        private final int[] kunciTabel = new int[8192];
        private final int[] kodeTabel = new int[8192];
        private final byte[] blok = new byte[255];
        private int isi, akum, bit;

        Gif(OutputStream o, int w, int h, int jeda, int[] pal) throws IOException {
            this.o = o; this.w = w; this.h = h; this.jeda = jeda; this.pal = pal;
            Arrays.fill(cache, (short) -1);
            o.write(new byte[]{'G', 'I', 'F', '8', '9', 'a'});
            dua(w); dua(h);
            o.write(new byte[]{(byte) 0xf7, 0, 0});
            for (int i = 0; i < 256; i++) {
                int c = i < pal.length ? pal[i] : 0;
                o.write(c >> 16); o.write(c >> 8); o.write(c);
            }
            o.write(new byte[]{0x21, (byte) 0xff, 11, 'N', 'E', 'T', 'S', 'C', 'A', 'P', 'E', '2', '.', '0', 3, 1, 0, 0, 0});
        }

        private void dua(int v) throws IOException { o.write(v & 255); o.write((v >> 8) & 255); }

        private int indeks(char k) {
            int v = cache[k];
            if (v < 0) cache[k] = (short) (v = dekat(pal, (k >> 10) << 3 | 4, ((k >> 5) & 31) << 3 | 4, (k & 31) << 3 | 4));
            return v;
        }

        void frame(char[] px) throws IOException {
            o.write(new byte[]{0x21, (byte) 0xf9, 4, 4});
            dua(jeda);
            o.write(new byte[]{0, 0, 0x2c, 0, 0, 0, 0});
            dua(w); dua(h);
            o.write(0); o.write(8);
            akum = bit = isi = 0;
            int ukuran = 9, berikut = 258;
            Arrays.fill(kunciTabel, -1);
            keluar(256, ukuran);
            int awalan = indeks(px[0]);
            for (int i = 1; i < w * h; i++) {
                int k = indeks(px[i]), key = awalan << 8 | k;
                int s = (key * 31 >>> 4) & 8191;
                while (kunciTabel[s] != -1 && kunciTabel[s] != key) s = (s + 1) & 8191;
                if (kunciTabel[s] == key) { awalan = kodeTabel[s]; continue; }
                keluar(awalan, ukuran);
                if (berikut < 4096) {
                    kunciTabel[s] = key;
                    kodeTabel[s] = berikut++;
                    if (berikut > (1 << ukuran) && ukuran < 12) ukuran++;
                } else {
                    keluar(256, ukuran);
                    Arrays.fill(kunciTabel, -1);
                    ukuran = 9; berikut = 258;
                }
                awalan = k;
            }
            keluar(awalan, ukuran);
            keluar(257, ukuran);
            if (bit > 0) byteKeluar(akum & 255);
            buang();
            o.write(0);
        }

        private void keluar(int kode, int ukuran) throws IOException {
            akum |= kode << bit;
            bit += ukuran;
            while (bit >= 8) { byteKeluar(akum & 255); akum >>>= 8; bit -= 8; }
        }

        private void byteKeluar(int b) throws IOException {
            blok[isi++] = (byte) b;
            if (isi == 255) buang();
        }

        private void buang() throws IOException {
            if (isi > 0) { o.write(isi); o.write(blok, 0, isi); isi = 0; }
        }

        void tutup() throws IOException { o.write(0x3b); o.flush(); }
    }

    /* ---------- vektor ---------- */
    interface Jalur {
        void m(float x, float y);
        void l(float x, float y);
        void q(float cx, float cy, float x, float y);
        void z();
    }

    /* Telusuri batas daerah mask. Arah: 0 kanan, 1 bawah, 2 kiri, 3 atas. eps = toleransi penyederhanaan. */
    static void telusuri(boolean[] m, int w, int h, float eps, Jalur out) {
        int lw = w + 1;
        byte[] sisi = new byte[lw * (h + 1)];
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            int i = y * w + x;
            if (!m[i]) continue;
            if (y == 0 || !m[i - w]) sisi[y * lw + x] |= 1;
            if (x == w - 1 || !m[i + 1]) sisi[y * lw + x + 1] |= 2;
            if (y == h - 1 || !m[i + w]) sisi[(y + 1) * lw + x + 1] |= 4;
            if (x == 0 || !m[i - 1]) sisi[(y + 1) * lw + x] |= 8;
        }
        int[] langkah = {1, lw, -1, -lw};
        int[] titik = new int[1024];
        for (int s = 0; s < sisi.length; s++) {
            while (sisi[s] != 0) {
                int d = Integer.numberOfTrailingZeros(sisi[s]), v = s, n = 0, panjang = 0;
                titik[n++] = s;
                while (true) {
                    sisi[v] &= ~(1 << d);
                    v += langkah[d];
                    panjang++;
                    if (v == s) break;
                    int nd = (d + 1) & 3;
                    if ((sisi[v] & (1 << nd)) == 0) nd = d;
                    if ((sisi[v] & (1 << nd)) == 0) nd = (d + 3) & 3;
                    if ((sisi[v] & (1 << nd)) == 0) break;
                    if (nd != d) {
                        if (n == titik.length) titik = Arrays.copyOf(titik, n * 2);
                        titik[n++] = v;
                    }
                    d = nd;
                }
                if (panjang < 8) continue; // buang bintik, seperti pathomit di web
                float[] p = new float[n * 2];
                for (int i = 0; i < n; i++) { p[i * 2] = titik[i] % lw; p[i * 2 + 1] = titik[i] / lw; }
                gambar(sederhana(p, eps), out);
            }
        }
    }

    /* Douglas-Peucker untuk poligon tertutup */
    static float[] sederhana(float[] p, float eps) {
        int n = p.length / 2;
        if (n <= 4) return p;
        int jauh = 0;
        float maks = -1;
        for (int i = 1; i < n; i++) {
            float dx = p[i * 2] - p[0], dy = p[i * 2 + 1] - p[1];
            if (dx * dx + dy * dy > maks) { maks = dx * dx + dy * dy; jauh = i; }
        }
        boolean[] simpan = new boolean[n];
        simpan[0] = simpan[jauh] = true;
        ArrayDeque<int[]> antre = new ArrayDeque<>();
        antre.push(new int[]{0, jauh});
        antre.push(new int[]{jauh, n});
        while (!antre.isEmpty()) {
            int[] r = antre.pop();
            float ax = p[r[0] * 2], ay = p[r[0] * 2 + 1], bx = p[(r[1] % n) * 2], by = p[(r[1] % n) * 2 + 1];
            float dx = bx - ax, dy = by - ay, len = (float) Math.sqrt(dx * dx + dy * dy), terjauh = eps;
            int ambil = -1;
            for (int i = r[0] + 1; i < r[1]; i++) {
                float ex = p[i * 2] - ax, ey = p[i * 2 + 1] - ay;
                float jarak = len == 0 ? (float) Math.sqrt(ex * ex + ey * ey) : Math.abs(ex * dy - ey * dx) / len;
                if (jarak > terjauh) { terjauh = jarak; ambil = i; }
            }
            if (ambil >= 0) {
                simpan[ambil] = true;
                antre.push(new int[]{r[0], ambil});
                antre.push(new int[]{ambil, r[1]});
            }
        }
        float[] q = new float[n * 2];
        int m = 0;
        for (int i = 0; i < n; i++) if (simpan[i]) { q[m++] = p[i * 2]; q[m++] = p[i * 2 + 1]; }
        return Arrays.copyOf(q, m);
    }

    /* sudut di antara dua sisi panjang tetap tajam, sisanya dihaluskan */
    private static void gambar(float[] p, Jalur out) {
        int n = p.length / 2;
        if (n < 3) return;
        boolean[] tajam = new boolean[n];
        for (int i = 0; i < n; i++) tajam[i] = jarak2(p, i, (i + n - 1) % n) > 36 && jarak2(p, i, (i + 1) % n) > 36;
        int z = n - 1;
        out.m(tajam[z] ? p[z * 2] : (p[z * 2] + p[0]) / 2, tajam[z] ? p[z * 2 + 1] : (p[z * 2 + 1] + p[1]) / 2);
        for (int i = 0; i < n; i++) {
            int a = (i + n - 1) % n, b = (i + 1) % n;
            float x = p[i * 2], y = p[i * 2 + 1];
            if (tajam[i]) out.l(x, y);
            else {
                out.l((p[a * 2] + x) / 2, (p[a * 2 + 1] + y) / 2);
                out.q(x, y, (x + p[b * 2]) / 2, (y + p[b * 2 + 1]) / 2);
            }
        }
        out.z();
    }

    private static float jarak2(float[] p, int i, int j) {
        float dx = p[i * 2] - p[j * 2], dy = p[i * 2 + 1] - p[j * 2 + 1];
        return dx * dx + dy * dy;
    }

    /* ---------- audio & subtitle ---------- */
    /* ubah laju sampel secara mengalir (rata-rata saat turun, ulang saat naik) ke PCM 16 bit LE */
    static final class Ubah {
        private final OutputStream o;
        private final int asal, tujuan;
        private long fase, jumlah;
        private int n;
        long total;

        Ubah(OutputStream o, int asal, int tujuan) { this.o = o; this.asal = asal; this.tujuan = tujuan; }

        void masuk(int s) throws IOException {
            jumlah += s; n++; fase += tujuan;
            if (fase < asal) return;
            int v = (int) (jumlah / n);
            while (fase >= asal) { o.write(v & 255); o.write((v >> 8) & 255); fase -= asal; total++; }
            jumlah = 0; n = 0;
        }
    }

    /* potong di titik paling senyap dalam 6 detik terakhir agar kata tidak terbelah */
    static int titikPotong(short[] d, int n, int laju) {
        int jendela = laju / 5, terbaik = n - jendela;
        long rendah = Long.MAX_VALUE;
        for (int i = Math.max(0, n - 6 * laju); i + jendela <= n; i += jendela) {
            long e = 0;
            for (int j = i; j < i + jendela; j += 4) e += (long) d[j] * d[j];
            if (e < rendah) { rendah = e; terbaik = i; }
        }
        return terbaik + jendela / 2;
    }

    static String cap(double t, char pemisah) {
        long ms = Math.round(t * 1000);
        return String.format(Locale.US, "%02d:%02d:%02d%c%03d", ms / 3600000, ms / 60000 % 60, ms / 1000 % 60, pemisah, ms % 1000);
    }

    static String keVtt(String srt) {
        return "WEBVTT\n\n" + srt.replace("\r", "").replaceAll("(\\d\\d:\\d\\d:\\d\\d),(\\d\\d\\d)", "$1.$2");
    }

    static final class Baris {
        final double mulai, akhir;
        final String teks;
        Baris(double a, double b, String t) { mulai = a; akhir = b; teks = t; }
    }

    static List<Baris> uraiSrt(String srt) {
        List<Baris> hasil = new ArrayList<>();
        for (String blok : srt.replace("\r", "").split("\n\\s*\n")) {
            String[] l = blok.trim().split("\n");
            for (int i = 0; i < l.length; i++) {
                String[] w = l[i].split("-->");
                if (w.length != 2) continue;
                try {
                    StringBuilder t = new StringBuilder();
                    for (int j = i + 1; j < l.length; j++) t.append(t.length() > 0 ? "\n" : "").append(l[j]);
                    hasil.add(new Baris(detik(w[0]), detik(w[1]), t.toString()));
                } catch (NumberFormatException ignored) { }
                break;
            }
        }
        return hasil;
    }

    private static double detik(String s) {
        double v = 0;
        for (String bagian : s.trim().replace(',', '.').split(":")) v = v * 60 + Double.parseDouble(bagian);
        return v;
    }
}
