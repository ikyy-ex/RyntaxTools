package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.*;

import org.json.JSONArray;

import java.util.*;

/* Beranda native (halaman Tools): tampilan mengikuti web, tanpa WebView, bisa dipakai offline. */
public class HomeActivity extends Activity {
    public static boolean visible;

    private static final int PER_BAGIAN = 6;
    private static final int JUDUL = 0, KARTU = 1, KOSONG = 2;

    /* Satu baris daftar: judul bagian, sepasang kartu, atau pesan kosong. */
    private static final class Baris {
        final int jenis;
        String judul, kategori;
        int jumlah;
        ToolItem a, b;
        Baris(int jenis) { this.jenis = jenis; }
    }

    private final List<ToolItem> semua = new ArrayList<>();
    private final List<Baris> baris = new ArrayList<>();
    private final Map<String, TextView> tab = new LinkedHashMap<>();
    private String kategori = "semua", cari = "";
    private TextView jumlah;
    private ListView list;
    private DockNav dock;
    private BaseAdapter adapter;

    @Override
    protected void onCreate(Bundle b) {
        setTheme(R.style.RxNative); /* tema peluncuran (splash) diganti tema Beranda */
        super.onCreate(b);
        try (Scanner s = new Scanner(getAssets().open("tools.json"), "UTF-8")) {
            JSONArray a = new JSONArray(s.useDelimiter("\\A").next());
            for (int i = 0; i < a.length(); i++) semua.add(new ToolItem(a.getJSONObject(i)));
        } catch (Exception e) { android.util.Log.e("RyntaxTools", "tools.json gagal dibaca", e); }
        if (b != null) kategori = b.getString("kategori", "semua");

        FrameLayout layar = new FrameLayout(this);
        layar.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{0xFF152C55, 0xFF101113, 0xFF101113}));
        layar.setFitsSystemWindows(true);

        LinearLayout isi = new LinearLayout(this);
        isi.setOrientation(LinearLayout.VERTICAL);

        EditText input = new EditText(this);
        input.setHint("Cari fitur, mis. kompres pdf, unduh tiktok…");
        input.setSingleLine();
        input.setTextSize(15);
        input.setTextColor(0xFFF6F6F7);
        input.setHintTextColor(0xFF8A8E94);
        input.setBackground(kotak(0x0EFFFFFF, 0x38FFFFFF, 16));
        input.setPadding(dp(18), dp(14), dp(18), dp(14));
        input.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence c, int x, int y, int z) { }
            public void afterTextChanged(Editable e) { }
            public void onTextChanged(CharSequence c, int x, int y, int z) {
                cari = c.toString().trim().toLowerCase();
                susun(false);
            }
        });
        LinearLayout.LayoutParams lpCari = new LinearLayout.LayoutParams(-1, -2);
        lpCari.setMargins(dp(14), dp(12), dp(14), dp(10));
        isi.addView(input, lpCari);

        jumlah = teks(13, 0xFFA8ACB1, true);
        jumlah.setPadding(dp(18), 0, dp(18), dp(8));
        isi.addView(jumlah);

        LinearLayout chips = new LinearLayout(this);
        chips.setPadding(dp(14), 0, dp(6), dp(8));
        tambahTab(chips, "semua", "SEMUA", semua.size());
        for (String[] k : ToolItem.KATEGORI) {
            int n = hitung(k[0]);
            if (n > 0) tambahTab(chips, k[0], k[0].equals("dokumen") ? "PDF & DOKUMEN"
                    : k[0].equals("info") ? "CEK & INFO" : k[1].toUpperCase().replace("MEDIA & HIBURAN", "MEDIA")
                    .replace("GAMBAR & DESAIN", "GAMBAR").replace("KREATIF & MEME", "KREATIF"), n);
        }
        HorizontalScrollView geser = new HorizontalScrollView(this);
        geser.setHorizontalScrollBarEnabled(false);
        geser.addView(chips);
        isi.addView(geser);

        adapter = buatAdapter();
        list = new ListView(this);
        list.setAdapter(adapter);
        list.setDivider(null);
        list.setSelector(new ColorDrawable(0));
        list.setVerticalScrollBarEnabled(false);
        list.setClipToPadding(false);
        list.setPadding(dp(7), dp(4), dp(7), dp(92));
        list.setItemsCanFocus(true);
        list.setOnScrollListener(new AbsListView.OnScrollListener() {
            private int lama;
            public void onScrollStateChanged(AbsListView v, int state) { }
            public void onScroll(AbsListView v, int pertama, int tampak, int total) {
                View anak = v.getChildAt(0);
                if (anak == null) return;
                /* posisi perkiraan: indeks baris x tinggi + offset */
                int y = pertama * Math.max(1, anak.getHeight()) - anak.getTop();
                if (Math.abs(y - lama) < dp(8)) return;
                dock.ciutkan(y > lama && y > dp(60));
                lama = y;
            }
        });
        isi.addView(list, new LinearLayout.LayoutParams(-1, 0, 1));
        layar.addView(isi);

        dock = new DockNav(this, this::navigasi);
        FrameLayout.LayoutParams lpDock = new FrameLayout.LayoutParams(-1, dp(58), Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        lpDock.setMargins(dp(12), 0, dp(12), dp(10));
        layar.addView(dock, lpDock);

        setContentView(layar);
        if (b == null) { /* animasi pembuka, lalu layar masuk bila belum punya sesi */
            if (!GerbangActivity.lewati && RxSupabase.sesi(this) == null)
                startActivity(new Intent(this, GerbangActivity.class).putExtra("splash", true));
            else RxSplash.show(this);
        }
        tandaiTab();
        susun(true);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putString("kategori", kategori);
    }

    private int hitung(String k) {
        int n = 0;
        for (ToolItem t : semua) if (t.category.equals(k)) n++;
        return n;
    }

    private void tambahTab(LinearLayout wadah, final String id, String label, int n) {
        TextView t = teks(13, 0xFFA8ACB1, true);
        t.setText(label + "  " + n);
        t.setPadding(dp(18), dp(10), dp(18), dp(10));
        t.setClickable(true);
        t.setFocusable(true);
        t.setOnClickListener(v -> pilihKategori(id));
        RxUi.efekTekan(t, .96f);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, -2);
        lp.rightMargin = dp(8);
        wadah.addView(t, lp);
        tab.put(id, t);
    }

    private void tandaiTab() {
        for (Map.Entry<String, TextView> e : tab.entrySet()) {
            boolean aktif = e.getKey().equals(kategori);
            e.getValue().setTextColor(aktif ? 0xFF0B0B0C : 0xFFA8ACB1);
            e.getValue().setBackground(kotak(aktif ? 0xFFF4F4F5 : 0x0EFFFFFF, aktif ? 0xFFF4F4F5 : 0x21FFFFFF, 99));
            e.getValue().setSelected(aktif);
        }
    }

    private void pilihKategori(String id) {
        if (id.equals(kategori)) return;
        kategori = id;
        tandaiTab();
        susun(true);
    }

    /* Menyusun ulang baris. Aturan sama dengan transformList() di js/rx-avesa.js. */
    private void susun(boolean animasi) {
        List<ToolItem> cocok = new ArrayList<>();
        for (ToolItem t : semua)
            if ((kategori.equals("semua") || kategori.equals(t.category)) && t.cari.contains(cari)) cocok.add(t);
        jumlah.setText(cocok.size() + " fitur tersedia");
        baris.clear();
        if (cocok.isEmpty()) baris.add(new Baris(KOSONG));
        else if (!cari.isEmpty()) kisi(cocok);
        else if (!kategori.equals("semua")) {
            judul(kategori, cocok.size(), false);
            kisi(cocok);
        } else {
            for (String k : ToolItem.URUT_BAGIAN) {
                List<ToolItem> l = new ArrayList<>();
                for (ToolItem t : cocok) if (t.category.equals(k)) l.add(t);
                if (l.isEmpty()) continue;
                judul(k, l.size(), l.size() > PER_BAGIAN);
                kisi(l.subList(0, Math.min(PER_BAGIAN, l.size())));
            }
        }
        adapter.notifyDataSetChanged();
        list.setSelection(0);
        if (animasi) {
            list.animate().cancel();
            list.setAlpha(0);
            list.setTranslationY(dp(14));
            list.animate().alpha(1).translationY(0).setDuration(260).setInterpolator(RxUi.HALUS);
        }
    }

    private void judul(String k, int n, boolean adaSemua) {
        Baris x = new Baris(JUDUL);
        x.judul = ToolItem.info(k)[1];
        x.kategori = adaSemua ? k : null;
        x.jumlah = n;
        baris.add(x);
    }

    private void kisi(List<ToolItem> l) {
        for (int i = 0; i < l.size(); i += 2) {
            Baris x = new Baris(KARTU);
            x.a = l.get(i);
            x.b = i + 1 < l.size() ? l.get(i + 1) : null;
            baris.add(x);
        }
    }

    private BaseAdapter buatAdapter() {
        return new BaseAdapter() {
            public int getCount() { return baris.size(); }
            public Object getItem(int i) { return baris.get(i); }
            public long getItemId(int i) { return i; }
            @Override public int getViewTypeCount() { return 3; }
            @Override public int getItemViewType(int i) { return baris.get(i).jenis; }
            @Override public boolean areAllItemsEnabled() { return false; }
            @Override public boolean isEnabled(int i) { return false; }

            public View getView(int i, View lama, ViewGroup induk) {
                Baris x = baris.get(i);
                if (x.jenis == KOSONG) {
                    TextView t = lama != null ? (TextView) lama : teks(15, 0xFF8A8E94, true);
                    t.setGravity(Gravity.CENTER);
                    t.setPadding(dp(30), dp(30), dp(30), dp(30));
                    t.setText("Tidak ada tools yang cocok dengan pencarian.");
                    return t;
                }
                if (x.jenis == JUDUL) return barisJudul(x, (LinearLayout) lama);
                LinearLayout row = (LinearLayout) lama;
                if (row == null) {
                    row = new LinearLayout(HomeActivity.this);
                    row.setClipChildren(false);
                    for (int k = 0; k < 2; k++) {
                        KartuTool kartu = new KartuTool(HomeActivity.this);
                        RxUi.efekTekan(kartu, .97f);
                        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -2, 1);
                        lp.setMargins(dp(7), dp(7), dp(7), dp(7));
                        row.addView(kartu, lp);
                    }
                }
                pasang((KartuTool) row.getChildAt(0), x.a);
                pasang((KartuTool) row.getChildAt(1), x.b);
                return row;
            }
        };
    }

    private void pasang(KartuTool k, final ToolItem t) {
        k.setVisibility(t == null ? View.INVISIBLE : View.VISIBLE);
        if (t == null) return;
        k.isi(t);
        k.setOnClickListener(v -> buka(t));
    }

    private View barisJudul(final Baris x, LinearLayout row) {
        if (row == null) {
            row = new LinearLayout(this);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(dp(9), dp(14), dp(9), dp(7));
            TextView h = teks(21, 0xFFF6F6F7, true);
            h.setSingleLine();
            row.addView(h);
            TextView n = teks(13, 0xFFA8ACB1, true);
            n.setBackground(kotak(0x17FFFFFF, 0x21FFFFFF, 10));
            n.setPadding(dp(10), dp(5), dp(10), dp(5));
            LinearLayout.LayoutParams lpN = new LinearLayout.LayoutParams(-2, -2);
            lpN.leftMargin = dp(10);
            row.addView(n, lpN);
            row.addView(new Space(this), new LinearLayout.LayoutParams(0, 1, 1));
            TextView s = teks(15, 0xFFA8ACB1, true);
            s.setText("Semua  →");
            s.setPadding(dp(12), dp(10), 0, dp(10));
            row.addView(s);
        }
        ((TextView) row.getChildAt(0)).setText(x.judul);
        ((TextView) row.getChildAt(1)).setText(String.valueOf(x.jumlah));
        View s = row.getChildAt(3);
        s.setVisibility(x.kategori == null ? View.GONE : View.VISIBLE);
        s.setOnClickListener(x.kategori == null ? null : v -> pilihKategori(x.kategori));
        return row;
    }

    private void buka(ToolItem t) {
        if (NativeTool.punya(t.id)) {
            NativeTool.buka(this, t.id, t.name);
            return;
        }
        bukaWeb("rx_tool", t.id);
    }

    private void navigasi(String halaman) {
        if (halaman.equals("tools")) {
            list.smoothScrollToPosition(0);
            return;
        }
        if (halaman.equals("me") || halaman.equals("lead")) {
            bukaNative(halaman.equals("me") ? AkunActivity.class : PeringkatActivity.class);
            return;
        }
        if (halaman.equals("coll")) {
            bukaNative(CollectionActivity.class);
            return;
        }
        if (halaman.equals("ai")) {
            bukaNative(AiActivity.class);
            return;
        }
        if (halaman.equals("home")) {
            bukaNative(MusikActivity.class);
            return;
        }
        bukaWeb("rx_page", halaman);
    }

    /* NO_USER_ACTION: pindah layar di dalam aplikasi bukan "keluar", jadi Dynamic Island tidak muncul */
    private void bukaNative(Class<?> tujuan) {
        startActivity(new Intent(this, tujuan).addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION));
    }

    private void bukaWeb(String kunci, String nilai) {
        startActivity(MainActivity.intent(this)
                .addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION).putExtra(kunci, nilai));
        overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        NativeTool.terima(req, res, data);
    }

    private TextView teks(int sp, int warna, boolean tebal) {
        TextView t = new TextView(this);
        t.setTextSize(sp);
        t.setTextColor(warna);
        if (tebal) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private GradientDrawable kotak(int isi, int garis, int radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(isi);
        g.setStroke(dp(1), garis);
        g.setCornerRadius(dp(radius));
        return g;
    }

    private int dp(int n) { return Math.round(RxUi.dp(this, n)); }

    @Override protected void onStart() { super.onStart(); visible = true; MusicService.appVisible = true; IslandOverlay.get(this).hide(); }
    @Override protected void onStop() { super.onStop(); visible = false; }

    @Override
    protected void onUserLeaveHint() { /* keluar aplikasi saat ada lagu: Dynamic Island muncul */
        MusicService.appVisible = false;
        if (MusicService.active || MusicService.hasTrack) IslandOverlay.get(this).show(false);
    }

    @Override public void onBackPressed() {
        if (!kategori.equals("semua")) pilihKategori("semua");
        else moveTaskToBack(true);
    }
}
