package id.my.ryntaxtools.app;

import android.Manifest;
import android.content.ClipboardManager;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.media.*;
import android.os.*;
import android.text.*;
import android.text.style.*;
import android.view.*;
import android.widget.*;
import java.util.*;
import java.util.regex.*;

/* Perbaiki Chord Gitar versi native: tuner + perbaikan chord. */
final class NativeChord {
    private static final String[][] INST = {
        {"Gitar", "Standar (E A D G B E)=E2 A2 D3 G3 B3 E4;Drop D=D2 A2 D3 G3 B3 E4;Turun ½ nada (Eb)=D#2 G#2 C#3 F#3 A#3 D#4;Turun 1 nada (D)=D2 G2 C3 F3 A3 D4;DADGAD=D2 A2 D3 G3 A3 D4;Open G=D2 G2 D3 G3 B3 D4;Open D=D2 A2 D3 F#3 A3 D4;Open E=E2 B2 E3 G#3 B3 E4"},
        {"Bass 4 senar", "Standar (E A D G)=E1 A1 D2 G2;Drop D=D1 A1 D2 G2"},
        {"Bass 5 senar", "Standar (B E A D G)=B0 E1 A1 D2 G2"},
        {"Ukulele", "Standar (G C E A)=G4 C4 E4 A4;Baritone (D G B E)=D3 G3 B3 E4"},
        {"Biola", "Standar (G D A E)=G3 D4 A4 E5"},
        {"Mandolin", "Standar (G D A E)=G3 D4 A4 E5"},
        {"Banjo", "Standar (G D G B D)=G4 D3 G3 B3 D4"}};
    private static final int SR = 44100, AKSEN = 0xFFFBBF24;

    private final Activity act;
    private final float d;
    private final LinearLayout tu, ch, senar, diagram;
    private final Spinner sInst, sTun, sA4, sCapo, sMol;
    private final TextView note, sub, st, fix, out, langkah;
    private final Button go, bAuto, tabTu, tabCh;
    private final EditText masuk;
    private final Meter meter;
    private int[] notes;
    private int target = -1, steps;
    private boolean auto = true;
    private long lastHit;
    private String polos = "";
    private volatile Thread rekam;
    private volatile double lo, hi;

    static void pasang(Activity a, LinearLayout root) { new NativeChord(a, root); }

    private NativeChord(Activity a, LinearLayout r) {
        act = a;
        d = a.getResources().getDisplayMetrics().density;
        LinearLayout tabs = lajur(r, false);
        tabTu = tombol(tabs, "🎸 Tuner", () -> tab(true));
        tabCh = tombol(tabs, "Perbaiki Chord", () -> tab(false));
        tu = lajur(r, true);
        ch = lajur(r, true);

        teks(tu, "Instrumen", 12);
        String[] nama = new String[INST.length];
        for (int i = 0; i < nama.length; i++) nama[i] = INST[i][0];
        sInst = pilih(tu, nama, this::muatTuning);
        teks(tu, "Stem (tuning)", 12);
        sTun = pilih(tu, new String[0], this::muatSenar);
        teks(tu, "Kalibrasi A4", 12);
        sA4 = pilih(tu, new String[]{"432 Hz", "438 Hz", "440 Hz", "442 Hz", "444 Hz"}, this::muatSenar);
        sA4.setSelection(2);
        meter = new Meter(a);
        LinearLayout.LayoutParams tengah = new LinearLayout.LayoutParams(-2, -2);
        tengah.gravity = Gravity.CENTER_HORIZONTAL;
        tu.addView(meter, tengah);
        note = teks(tu, "–", 54);
        sub = teks(tu, "Tekan Mulai lalu petik senar", 13);
        st = teks(tu, "", 15);
        note.setGravity(Gravity.CENTER);
        sub.setGravity(Gravity.CENTER);
        st.setGravity(Gravity.CENTER);
        senar = geserSamping(tu);
        teks(tu, "Tap senar untuk memilih senar target & memutar nada acuan (tune by ear). Pilih \"Auto\" untuk mendeteksi senar otomatis.", 12);
        bAuto = tombol(tu, "Auto: ON", () -> { auto = !auto; if (auto) target = -1; labelAuto(); tandai(-1, false); });
        go = tombol(tu, "Mulai Tuner", () -> { if (rekam == null) mulai(); else stop(); });

        teks(ch, "Tempel lirik + chord (chord di atas lirik, atau di dalam [kurung siku])", 12);
        masuk = new EditText(a);
        masuk.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        masuk.setTypeface(Typeface.MONOSPACE);
        masuk.setTextColor(Color.WHITE);
        masuk.setMinLines(8);
        masuk.setHorizontallyScrolling(true);
        masuk.setText("[Verse]\nam       F\nIni lagu contoh\nC        g\nPerbaiki chord-nya\nDm7  G7  Cmaj7\nSelesai [Am] di sini");
        ch.addView(masuk);
        teks(ch, "Transpose (semitone)", 12);
        LinearLayout tr = lajur(ch, false);
        tombol(tr, "−", () -> geser(-1));
        langkah = teks(tr, "0", 18);
        tombol(tr, "+", () -> geser(1));
        teks(ch, "Capo (fret)", 12);
        sCapo = pilih(ch, "Tanpa capo,Capo 1,Capo 2,Capo 3,Capo 4,Capo 5,Capo 6,Capo 7,Capo 8,Capo 9".split(","), this::render);
        teks(ch, "Tulis kres/mol", 12);
        sMol = pilih(ch, new String[]{"Kres (C#, F#)", "Mol (Db, Gb)"}, this::render);
        tombol(ch, "Salin hasil", () -> {
            ((ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("chord", polos));
            Toast.makeText(act, "Tersalin", Toast.LENGTH_SHORT).show();
        });
        fix = teks(ch, "", 12);
        out = teks(geserSamping(ch), "", 14);
        out.setTypeface(Typeface.MONOSPACE);
        teks(ch, "Diagram jari", 16);
        teks(ch, "× = senar tidak dipetik, ○ = senar kosong. Senar kiri = senar 6 (paling tebal).", 12);
        diagram = geserSamping(ch);
        masuk.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int x, int y, int z) { }
            public void onTextChanged(CharSequence s, int x, int y, int z) { }
            public void afterTextChanged(Editable e) { render(); }
        });
        muatTuning();
        render();
        tab(true);
    }

    private LinearLayout lajur(ViewGroup p, boolean tegak) {
        LinearLayout l = new LinearLayout(act);
        l.setOrientation(tegak ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL);
        p.addView(l);
        return l;
    }

    private LinearLayout geserSamping(ViewGroup p) {
        HorizontalScrollView h = new HorizontalScrollView(act);
        p.addView(h);
        return lajur(h, false);
    }

    private TextView teks(ViewGroup p, String s, int sp) {
        TextView t = new TextView(act);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(Color.WHITE);
        p.addView(t);
        return t;
    }

    private Button tombol(ViewGroup p, String s, Runnable r) {
        Button b = new Button(act);
        b.setText(s);
        b.setAllCaps(false);
        b.setOnClickListener(v -> r.run());
        p.addView(b);
        return b;
    }

    private ArrayAdapter<String> isi(String[] a) {
        ArrayAdapter<String> x = new ArrayAdapter<String>(act, android.R.layout.simple_spinner_item, a) {
            @Override public View getView(int p, View v, ViewGroup g) {
                TextView t = (TextView) super.getView(p, v, g);
                t.setTextColor(Color.WHITE);
                return t;
            }
        };
        x.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        return x;
    }

    private Spinner pilih(ViewGroup p, String[] a, Runnable r) {
        Spinner s = new Spinner(act);
        s.setAdapter(isi(a));
        s.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            public void onItemSelected(AdapterView<?> v, View w, int i, long id) { r.run(); }
            public void onNothingSelected(AdapterView<?> v) { }
        });
        p.addView(s);
        return s;
    }

    private void tab(boolean tuner) {
        tu.setVisibility(tuner ? View.VISIBLE : View.GONE);
        ch.setVisibility(tuner ? View.GONE : View.VISIBLE);
        tabTu.setAlpha(tuner ? 1 : .5f);
        tabCh.setAlpha(tuner ? .5f : 1);
        if (!tuner) stop();
    }

    private String[] tunings() { return INST[Math.max(0, sInst.getSelectedItemPosition())][1].split(";"); }

    private void muatTuning() {
        String[] t = tunings(), n = new String[t.length];
        for (int i = 0; i < t.length; i++) n[i] = t[i].split("=")[0];
        sTun.setAdapter(isi(n));
        muatSenar();
    }

    private double freq(int m) {
        return Integer.parseInt(sA4.getSelectedItem().toString().substring(0, 3)) * Math.pow(2, (m - 69) / 12.0);
    }

    private void muatSenar() {
        String[] t = tunings();
        String[] n = t[Math.max(0, Math.min(t.length - 1, sTun.getSelectedItemPosition()))].split("=")[1].split(" ");
        notes = new int[n.length];
        target = -1;
        senar.removeAllViews();
        int min = 999, max = 0;
        for (int i = 0; i < n.length; i++) {
            final int k = i;
            String huruf = n[i].substring(0, n[i].length() - 1);
            int oktaf = n[i].charAt(n[i].length() - 1) - '0';
            int m = Arrays.asList(ChordLogic.SH).indexOf(huruf) + 12 * (oktaf + 1);
            notes[i] = m;
            min = Math.min(min, m);
            max = Math.max(max, m);
            tombol(senar, huruf + "\n" + oktaf + " · " + String.format(Locale.US, "%.1fHz", freq(m)), () -> {
                target = k;
                auto = false;
                labelAuto();
                tandai(-1, false);
                bunyi(notes[k]);
            });
        }
        lo = freq(min) * .7;
        hi = freq(max) * 1.8;
        tandai(-1, false);
    }

    private void labelAuto() { bAuto.setText(auto ? "Auto: ON" : "Auto: OFF"); }

    private void tandai(int hit, boolean pas) {
        for (int i = 0; i < senar.getChildCount(); i++) {
            Button b = (Button) senar.getChildAt(i);
            boolean ok = i == hit && pas, pilih = !auto && i == target;
            GradientDrawable g = new GradientDrawable();
            g.setCornerRadius(14 * d);
            g.setColor(ok ? 0xFF22C55E : pilih ? 0xFFE9EAEC : auto && i == hit ? 0x50FFFFFF : 0x1F7F7F7F);
            b.setBackground(g);
            b.setTextColor(ok ? 0xFF04210F : pilih ? 0xFF111111 : Color.WHITE);
        }
    }

    private void bunyi(int m) {
        double f = freq(m);
        short[] p = new short[SR * 5 / 2];
        for (int i = 0; i < p.length; i++) {
            double t = (double) i / SR;
            double g = t < .03 ? .35 * t / .03 : .35 * Math.pow(.001 / .35, Math.min(1, (t - .03) / 2.37));
            p[i] = (short) ((4 * Math.abs((t * f + .25) % 1 - .5) - 1) * g * 32767);
        }
        try {
            AudioTrack a = new AudioTrack(AudioManager.STREAM_MUSIC, SR, AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT, p.length * 2, AudioTrack.MODE_STATIC);
            a.write(p, 0, p.length);
            a.play();
            new Handler(Looper.getMainLooper()).postDelayed(a::release, 2600);
        } catch (Exception e) {
            sub.setText("Nada acuan tidak bisa diputar.");
        }
    }

    private void mulai() {
        if (act.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            act.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 7392);
            sub.setText("Izinkan mikrofon, lalu tekan Mulai lagi.");
            return;
        }
        go.setText("Stop");
        sub.setText("Mendengarkan… petik senar");
        Thread t = new Thread(this::dengar);
        rekam = t;
        t.start();
    }

    private void dengar() {
        Thread saya = Thread.currentThread();
        AudioRecord a = null;
        boolean gagal = false;
        try {
            int min = AudioRecord.getMinBufferSize(SR, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            a = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, SR, AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT, Math.max(min, 16384));
            a.startRecording();
            float[] buf = new float[8192];
            short[] hop = new short[2646];
            ArrayList<Double> riwayat = new ArrayList<>();
            while (rekam == saya && tu.isAttachedToWindow() && tu.getWindowVisibility() == View.VISIBLE) {
                int n = a.read(hop, 0, hop.length);
                if (n <= 0) throw new IllegalStateException();
                System.arraycopy(buf, n, buf, 0, buf.length - n);
                for (int i = 0; i < n; i++) buf[buf.length - n + i] = hop[i] / 32768f;
                double f = ChordLogic.nadaDasar(buf, SR, lo, hi);
                if (f > 0) {
                    riwayat.add(f);
                    if (riwayat.size() > 5) riwayat.remove(0);
                    Double[] s = riwayat.toArray(new Double[0]);
                    Arrays.sort(s);
                    f = s[s.length / 2];
                } else riwayat.clear();
                final double hasil = f;
                act.runOnUiThread(() -> { if (rekam == saya) tampil(hasil); });
            }
        } catch (Exception e) {
            gagal = true;
        } finally {
            if (a != null) a.release();
        }
        final boolean rusak = gagal;
        act.runOnUiThread(() -> {
            if (rekam != saya) return;
            stop();
            if (rusak) sub.setText("Mikrofon tidak bisa dipakai.");
        });
    }

    private void stop() {
        rekam = null;
        go.setText("Mulai Tuner");
        sub.setText("Tekan Mulai lalu petik senar");
        st.setText("");
        note.setText("–");
        meter.arah(0);
        tandai(-1, false);
    }

    private static double cent(double f, double acuan) { return 1200 * Math.log(f / acuan) / Math.log(2); }

    private void tampil(double f) {
        if (f <= 0) {
            if (SystemClock.elapsedRealtime() - lastHit > 900) {
                meter.arah(0);
                st.setText("");
                sub.setText("Petik senar…");
                note.setText("–");
                tandai(-1, false);
            }
            return;
        }
        lastHit = SystemClock.elapsedRealtime();
        int i = target;
        if (auto || i < 0) {
            double best = 1e9;
            for (int k = 0; k < notes.length; k++) {
                double c = Math.abs(cent(f, freq(notes[k])));
                if (c < best) { best = c; i = k; }
            }
        }
        int m = notes[i];
        double c = cent(f, freq(m));
        boolean ok = Math.abs(c) <= 5;
        meter.arah((float) (Math.max(-50, Math.min(50, c)) * 1.2));
        String huruf = ChordLogic.SH[m % 12];
        SpannableString s = new SpannableString(huruf + (m / 12 - 1));
        s.setSpan(new RelativeSizeSpan(.4f), huruf.length(), s.length(), 0);
        note.setText(s);
        sub.setText(String.format(Locale.US, "%.1f Hz · target %.1f Hz · %+.0f cent", f, freq(m), c));
        st.setText(ok ? "Pas! ✓" : c < 0 ? "↑ Terlalu rendah – kencangkan senar" : "↓ Terlalu tinggi – kendurkan senar");
        st.setTextColor(ok ? 0xFF22C55E : Color.WHITE);
        tandai(i, ok);
    }

    private void geser(int x) {
        steps = Math.max(-11, Math.min(11, steps + x));
        render();
    }

    private void render() {
        int capo = Math.max(0, sCapo.getSelectedItemPosition());
        ChordLogic.Hasil h = ChordLogic.proses(masuk.getText().toString(), steps, sMol.getSelectedItemPosition() == 1, capo);
        polos = TextUtils.join("\n", h.baris);
        SpannableStringBuilder s = new SpannableStringBuilder();
        if (capo > 0) {
            s.append("Capo fret " + capo + " (mainkan bentuk chord di bawah)\n");
            s.setSpan(new ForegroundColorSpan(AKSEN), 0, s.length(), 0);
        }
        Pattern siku = Pattern.compile("\\[[^\\]]+\\]");
        for (int i = 0; i < h.baris.size(); i++) {
            String b = h.baris.get(i);
            int awal = s.length();
            s.append(b).append('\n');
            if (h.chord.get(i)) s.setSpan(new ForegroundColorSpan(AKSEN), awal, awal + b.length(), 0);
            else for (Matcher m = siku.matcher(b); m.find(); )
                s.setSpan(new ForegroundColorSpan(AKSEN), awal + m.start(), awal + m.end(), 0);
        }
        out.setText(s);
        fix.setText(h.perbaikan.isEmpty() ? "Tidak ada kesalahan penulisan chord yang perlu diperbaiki."
                : "Diperbaiki otomatis: " + TextUtils.join(", ", h.perbaikan));
        langkah.setText((steps > 0 ? "+" : "") + steps);
        diagram.removeAllViews();
        for (Map.Entry<String, int[]> e : h.pakai.entrySet()) {
            LinearLayout k = lajur(diagram, true);
            k.setPadding(0, 0, (int) (14 * d), 0);
            teks(k, e.getKey(), 14).setGravity(Gravity.CENTER);
            if (e.getValue() == null) teks(k, "Diagram belum tersedia", 11);
            else k.addView(new Diagram(act, e.getValue()), new LinearLayout.LayoutParams((int) (84 * d), (int) (108 * d)));
        }
        if (h.pakai.isEmpty()) teks(diagram, "Belum ada chord terdeteksi.", 12);
    }

    private static final class Meter extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF busur = new RectF(30, 30, 270, 270);
        private float kini, tujuan;

        Meter(Context c) { super(c); }

        void arah(float derajat) { tujuan = derajat; invalidate(); }

        @Override protected void onMeasure(int w, int h) {
            int lebar = Math.min(MeasureSpec.getSize(w), (int) (340 * getResources().getDisplayMetrics().density));
            setMeasuredDimension(lebar, lebar * 170 / 300);
        }

        @Override protected void onDraw(Canvas c) {
            float k = getWidth() / 300f;
            c.scale(k, k);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setStrokeWidth(10);
            p.setColor(0x597F7F7F);
            c.drawArc(busur, 180, 180, false, p);
            p.setStrokeCap(Paint.Cap.BUTT);
            p.setColor(0xD922C55E);
            c.drawArc(busur, 260.6f, 18.8f, false, p);
            p.setColor(0x99FFFFFF);
            for (int v = -50; v <= 50; v += 10) {
                p.setStrokeWidth(v == 0 ? 3 : 1.5f);
                c.save();
                c.rotate(v * 1.2f, 150, 150);
                c.drawLine(150, 36, 150, v % 50 == 0 ? 50 : 44, p);
                c.restore();
            }
            kini += (tujuan - kini) * .35f;
            c.rotate(kini, 150, 150);
            p.setColor(Color.WHITE);
            p.setStrokeWidth(3);
            p.setStrokeCap(Paint.Cap.ROUND);
            c.drawLine(150, 150, 150, 46, p);
            p.setStyle(Paint.Style.FILL);
            c.drawCircle(150, 150, 8, p);
            if (Math.abs(tujuan - kini) > .2f) postInvalidateOnAnimation();
        }
    }

    private static final class Diagram extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final int[] f;

        Diagram(Context c, int[] frets) { super(c); f = frets; }

        @Override protected void onDraw(Canvas c) {
            float k = getWidth() / 84f;
            c.scale(k, k);
            int max = 0, min = 99;
            for (int i = 0; i < 6; i++) if (f[i] > 0) { max = Math.max(max, f[i]); min = Math.min(min, f[i]); }
            if (min == 99) min = 1;
            int mulai = max <= 5 ? 1 : min;
            p.setColor(Color.WHITE);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(1.2f);
            for (int i = 0; i < 6; i++) c.drawLine(14 + i * 11, 24, 14 + i * 11, 94, p);
            for (int j = 0; j <= 5; j++) {
                p.setStrokeWidth(j == 0 && mulai == 1 ? 3.5f : 1.2f);
                c.drawLine(14, 24 + j * 14, 69, 24 + j * 14, p);
            }
            p.setStrokeWidth(1.2f);
            p.setStyle(Paint.Style.FILL);
            if (mulai > 1) { p.setTextSize(9); c.drawText(mulai + "fr", 73, 35, p); }
            int awal = -1, akhir = -1;
            for (int i = 0; i < 6; i++) if (f[i] == min) { if (awal < 0) awal = i; akhir = i; }
            if (f[6] == 1 && akhir > awal) {
                float y = 31 + (min - mulai) * 14;
                c.drawRoundRect(10 + awal * 11, y - 4.5f, 18 + akhir * 11, y + 4.5f, 4.5f, 4.5f, p);
            }
            p.setTextSize(11);
            p.setTextAlign(Paint.Align.CENTER);
            for (int i = 0; i < 6; i++) {
                float x = 14 + i * 11;
                if (f[i] < 0) c.drawText("×", x, 17, p);
                else if (f[i] == 0) {
                    p.setStyle(Paint.Style.STROKE);
                    c.drawCircle(x, 13, 3.2f, p);
                    p.setStyle(Paint.Style.FILL);
                } else if (f[i] - mulai >= 0 && f[i] - mulai < 5) c.drawCircle(x, 31 + (f[i] - mulai) * 14, 4.5f, p);
            }
            p.setTextAlign(Paint.Align.LEFT);
        }
    }
}
