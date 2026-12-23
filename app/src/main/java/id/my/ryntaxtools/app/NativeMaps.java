package id.my.ryntaxtools.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;
import android.net.Uri;
import android.widget.*;

/* Google Maps native: cari, lokasi saya, rute. Peta dibuka di aplikasi Google Maps. */
class NativeMaps {
    private final Activity act;
    private final TextView status;

    static void pasang(Activity a, LinearLayout root) { new NativeMaps(a, root); }

    private NativeMaps(Activity a, LinearLayout root) {
        act = a;
        status = new TextView(a);
        final EditText cari = isian(root, "Cari tempat atau alamat");
        tombol(root, "Cari", () -> {
            String q = cari.getText().toString().trim();
            if (q.isEmpty()) pesan("Ketik nama tempat dulu");
            else buka("https://www.google.com/maps/search/?api=1&query=" + Uri.encode(q));
        });
        tombol(root, "📍 Lokasi saya", () -> {
            String p = posisi();
            if (p != null) buka("https://www.google.com/maps/search/?api=1&query=" + Uri.encode(p));
        });
        final EditText asal = isian(root, "Asal (kosong = lokasi saya)");
        final EditText tujuan = isian(root, "Tujuan");
        final Spinner moda = new Spinner(a);
        moda.setAdapter(new ArrayAdapter<>(a, android.R.layout.simple_spinner_dropdown_item,
            new String[]{"Mobil", "Jalan kaki", "Sepeda", "Transportasi umum"}));
        root.addView(moda);
        tombol(root, "Lihat rute", () -> {
            String t = tujuan.getText().toString().trim(), s = asal.getText().toString().trim();
            if (t.isEmpty()) { pesan("Isi tujuan dulu"); return; }
            String[] kode = {"driving", "walking", "bicycling", "transit"};
            buka("https://www.google.com/maps/dir/?api=1&destination=" + Uri.encode(t)
                + (s.isEmpty() ? "" : "&origin=" + Uri.encode(s)) + "&travelmode=" + kode[moda.getSelectedItemPosition()]);
        });
        tombol(root, "Pratinjau peta di aplikasi (versi web)", () ->
            act.startActivity(new Intent(act, MainActivity.class).putExtra("rx_tool", "google-maps")));
        root.addView(status);
        RxGaya.pasang(root);
    }

    private EditText isian(LinearLayout r, String petunjuk) {
        EditText e = new EditText(act);
        e.setHint(petunjuk);
        e.setSingleLine();
        r.addView(e);
        return e;
    }

    private void tombol(LinearLayout r, String teks, Runnable aksi) {
        Button b = new Button(act);
        b.setText(teks);
        b.setAllCaps(false);
        b.setOnClickListener(v -> aksi.run());
        r.addView(b);
    }

    private void pesan(String t) { status.setText(t); }

    private void buka(String url) {
        try { act.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
        catch (ActivityNotFoundException e) { pesan("Tidak ada aplikasi untuk membuka peta."); }
    }

    private String posisi() {
        if (act.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            act.requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 8101);
            pesan("Izinkan lokasi, lalu tekan lagi.");
            return null;
        }
        LocationManager m = (LocationManager) act.getSystemService(Activity.LOCATION_SERVICE);
        Location baru = null;
        for (String p : m.getProviders(true)) {
            try {
                Location l = m.getLastKnownLocation(p);
                if (l != null && (baru == null || l.getTime() > baru.getTime())) baru = l;
            } catch (SecurityException ignored) { }
        }
        if (baru == null) { pesan("Lokasi belum tersedia. Nyalakan GPS lalu coba lagi."); return null; }
        return baru.getLatitude() + "," + baru.getLongitude();
    }
}
