package id.my.ryntaxtools.app;

import java.util.*;
import java.util.regex.*;

/* Logika chord dan deteksi nada (port tools-baru.js), tanpa kelas Android. */
final class ChordLogic {
    static final String[] SH = "C,C#,D,D#,E,F,F#,G,G#,A,A#,B".split(",");
    private static final String[] FL = "C,Db,D,Eb,E,F,Gb,G,Ab,A,Bb,B".split(",");
    private static final List<String> OK = Arrays.asList(",m,7,m7,maj7,sus2,sus4,dim,dim7,aug,6,m6,9,m9,add9,maj9,5,m7b5,7sus4,11,13,mmaj7".split(","));
    private static final Pattern CHORD = Pattern.compile("([A-Ga-g])([#b♯♭]?)([^/\\s]*)(?:/([A-Ga-g])([#b♯♭]?))?");
    private static final Pattern NEUT = Pattern.compile("[|/\\\\\\-–—:.,()*]+|\\(?x\\d+\\)?|N\\.?C\\.?|\\d+", Pattern.CASE_INSENSITIVE);
    private static final Pattern KATA = Pattern.compile("\\S+"), SIKU = Pattern.compile("\\[([^\\]\\s]+)\\]");
    private static final String OPEN = "C:x32010,D:xx0232,E:022100,G:320003,A:x02220,Am:x02210,Dm:xx0231,Em:022000,A7:x02020,B7:x21202,D7:xx0212,E7:020100,G7:320001,C7:x32310,Cmaj7:x32000,Fmaj7:xx3210,Gmaj7:320002,Amaj7:x02120,Dmaj7:xx0222,Em7:022030,Am7:x02010,Dm7:xx0211,Dsus4:xx0233,Asus4:x02230,Esus4:022200,Dsus2:xx0230,Asus2:x02200,Cadd9:x32030";
    private static final String ET = ":022100,m:022000,7:020100,m7:020000,maj7:021100,sus4:022200,sus2:024400,6:022120,m6:022020,5:022xxx,7sus4:020200";
    private static final String AT = ":x02220,m:x02210,7:x02020,m7:x02010,maj7:x02120,sus4:x02230,sus2:x02200,dim:x0121x,6:x02222,aug:x03221,add9:x02420,m7b5:x0101x,5:x022xx,7sus4:x02030";

    static final class Hasil {
        final List<String> baris = new ArrayList<>();
        final List<Boolean> chord = new ArrayList<>();
        final Set<String> perbaikan = new LinkedHashSet<>();
        final Map<String, int[]> pakai = new LinkedHashMap<>();
    }
    private static final class C { int root, bass = -1; String suf, nama, namaBass = ""; boolean salah; }

    private static int mod(int x) { return ((x % 12) + 12) % 12; }
    private static int nilai(char huruf, String a) { return mod(new int[]{9, 11, 0, 2, 4, 5, 7}[huruf - 'A'] + (a.equals("#") ? 1 : a.equals("b") ? -1 : 0)); }
    private static String ascii(String a) { return a.replace('♯', '#').replace('♭', 'b'); }

    private static C parse(String t, boolean lunak) {
        Matcher m = CHORD.matcher(t);
        if (!m.matches()) return null;
        char l = m.group(1).charAt(0), up = Character.toUpperCase(l);
        if (l != up && !lunak) return null;
        String suf = m.group(3).replaceFirst("^(min|mi|-)(?=$|[0-9]|maj)", "m")
                .replaceFirst("^(M7|Maj7|MAJ7|maj7|Δ7?|△7?)$", "maj7").replaceFirst("^(maj|M|Maj)$", "")
                .replaceFirst("^sus$", "sus4").replaceFirst("^(\\+|aug)$", "aug").replaceFirst("^dom7$", "7");
        if (!OK.contains(suf)) return null;
        C c = new C();
        String a = ascii(m.group(2));
        c.suf = suf;
        c.nama = up + a;
        c.root = nilai(up, a);
        if (m.group(4) != null) {
            char b = Character.toUpperCase(m.group(4).charAt(0));
            String ba = ascii(m.group(5));
            c.namaBass = b + ba;
            c.bass = nilai(b, ba);
        }
        c.salah = l != up || !suf.equals(m.group(3)) || !m.group(2).equals(a);
        return c;
    }

    private static String format(C c, int geser, boolean mol) {
        String[] n = mol ? FL : SH;
        boolean asli = mod(geser) == 0;
        return (asli ? c.nama : n[mod(c.root + geser)]) + c.suf + (c.bass < 0 ? "" : "/" + (asli ? c.namaBass : n[mod(c.bass + geser)]));
    }

    private static String ubah(String tok, int geser, boolean mol, Hasil h) {
        C c = parse(tok, true);
        if (c == null) return tok;
        String o = format(c, geser, mol);
        if (c.salah) h.perbaikan.add(tok + " → " + format(c, 0, mol));
        if (!h.pakai.containsKey(o)) h.pakai.put(o, bentuk(mod(c.root + geser), c.suf));
        return o;
    }

    private static boolean barisChord(String l) {
        String t = l.trim();
        if (t.isEmpty()) return false;
        String[] ts = t.split("\\s+");
        int n = 0;
        for (String k : ts) {
            if (NEUT.matcher(k).matches()) continue;
            if (parse(k, false) == null && !(ts.length > 1 && parse(k, true) != null)) return false;
            n++;
        }
        return n > 0;
    }

    static Hasil proses(String teks, int langkah, boolean mol, int capo) {
        Hasil h = new Hasil();
        int geser = langkah - capo;
        for (String l : teks.replace("\r", "").replace('\u00a0', ' ').split("\n", -1)) {
            boolean akor = barisChord(l);
            StringBuffer o = new StringBuffer();
            Matcher m = (akor ? KATA : SIKU).matcher(l);
            if (akor) {
                while (m.find()) {
                    if (o.length() < m.start()) while (o.length() < m.start()) o.append(' ');
                    else if (o.length() > 0 && !Character.isWhitespace(o.charAt(o.length() - 1))) o.append(' ');
                    o.append(NEUT.matcher(m.group()).matches() ? m.group() : ubah(m.group(), geser, mol, h));
                }
            } else {
                while (m.find()) m.appendReplacement(o, Matcher.quoteReplacement(
                        parse(m.group(1), true) == null ? m.group() : "[" + ubah(m.group(1), geser, mol, h) + "]"));
                m.appendTail(o);
            }
            h.baris.add(o.toString());
            h.chord.add(akor);
        }
        return h;
    }

    private static String cari(String tabel, String kunci) {
        for (String p : tabel.split(",")) {
            int i = p.indexOf(':');
            if (p.substring(0, i).equals(kunci)) return p.substring(i + 1);
        }
        return null;
    }

    private static int[] fret(String s, int geser) {
        int[] f = new int[7];
        for (int i = 0; i < 6; i++) f[i] = s.charAt(i) == 'x' ? -1 : s.charAt(i) - '0' + geser;
        return f;
    }

    /* 6 fret + penanda barre; null = diagram belum ada. */
    private static int[] bentuk(int root, String suf) {
        String buka = cari(OPEN, SH[root] + suf);
        if (buka != null) return fret(buka, 0);
        String e = cari(ET, suf), a = cari(AT, suf);
        if (e == null && a == null) return null;
        boolean pakaiE = e != null && (a == null || mod(root - 4) <= mod(root - 9));
        int b = mod(root - (pakaiE ? 4 : 9));
        int[] f = fret(pakaiE ? e : a, b);
        f[6] = b > 0 ? 1 : 0;
        return f;
    }

    /* Deteksi nada YIN; 0 = tidak ada nada. */
    static double nadaDasar(float[] x, int sr, double minF, double maxF) {
        final int w = 3072;
        int tMin = Math.max(2, (int) (sr / maxF)), tMax = Math.min(x.length - w - 2, (int) Math.ceil(sr / minF));
        double rms = 0;
        for (int i = 0; i < w; i++) rms += x[i] * x[i];
        if (Math.sqrt(rms / w) < 0.008) return 0;
        float[] c = new float[tMax + 1];
        float jumlah = 0;
        for (int t = 1; t <= tMax; t++) {
            float s = 0;
            for (int j = 0; j < w; j++) { float d = x[j] - x[j + t]; s += d * d; }
            jumlah += s;
            c[t] = jumlah != 0 ? s * t / jumlah : 1;
        }
        for (int t = tMin; t < tMax; t++) {
            if (c[t] >= 0.15f) continue;
            while (t + 1 < tMax && c[t + 1] < c[t]) t++;
            float a = c[t - 1], b = c[t], g = c[t + 1], den = a - 2 * b + g;
            double geser = den != 0 ? 0.5 * (a - g) / den : 0;
            return sr / (t + Math.max(-1, Math.min(1, geser)));
        }
        return 0;
    }
}
