package id.my.ryntaxtools.app;

/**
 * Jadwal isian karaoke satu baris lirik (Java murni, tanpa Android).
 * LRC hanya memberi waktu awal tiap BARIS, jadi waktu per kata dan jeda tanda baca adalah perkiraan:
 * tiap kata mendapat porsi sesuai suku katanya, dan setelah koma / titik isian berhenti sejenak.
 */
final class LyricTiming {
    private LyricTiming() { }

    /** Panjang jeda setelah sebuah kata, dalam satuan suku kata (0 = lanjut terus). */
    static float pause(CharSequence w) {
        int i = w.length() - 1;
        while (i >= 0 && "\"')]}\u201D\u2019\u00BB".indexOf(w.charAt(i)) >= 0) i--; /* lewati kutip / kurung penutup */
        if (i < 0) return 0f;
        char c = w.charAt(i);
        if (",;:\uFF0C\u3001\u060C\u2013\u2014-".indexOf(c) >= 0) return 1.2f;
        if (".!?\u2026\u3002\uFF01\uFF1F\u061F".indexOf(c) >= 0) return 1.8f;
        return 0f;
    }

    /**
     * Susun jadwal: kata k terisi dari t[2k] sampai t[2k+1] (0..1); sisa waktu sampai kata berikutnya = jeda.
     * Jeda setelah kata terakhir diabaikan (akhir baris sudah jadi jeda dengan sendirinya).
     */
    static float[] plan(float[] weight, float[] pause) {
        int n = weight.length;
        float total = 0f;
        for (int k = 0; k < n; k++) total += weight[k] + (k < n - 1 ? pause[k] : 0f);
        float[] t = new float[n * 2];
        float acc = 0f;
        for (int k = 0; k < n; k++) {
            t[2 * k] = acc / total;
            acc += weight[k];
            t[2 * k + 1] = acc / total;
            if (k < n - 1) acc += pause[k];
        }
        if (n > 0) t[n * 2 - 1] = 1f;
        return t;
    }

    /** Posisi isian (piksel) pada kemajuan f (0..1). px[k] = awal kata k, px[n] = ujung baris. */
    static float fill(float f, float[] px, float[] t) {
        int n = px.length - 1;
        if (f <= 0f) return 0f;
        if (f >= 1f) return px[n];
        for (int k = 0; k < n; k++) {
            float a = t[2 * k], b = t[2 * k + 1];
            if (f < a) return px[k]; /* jeda: tahan di ujung kata sebelumnya */
            if (f <= b) {
                float u = (f - a) / Math.max(1e-4f, b - a), sm = u * u * (3f - 2f * u);
                return px[k] + (.7f * u + .3f * sm) * (px[k + 1] - px[k]);
            }
        }
        return px[n];
    }
}
