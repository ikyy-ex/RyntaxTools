package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.*;
import android.database.Cursor;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.widget.*;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.util.Locale;

/* Video ke URL versi native. */
final class NativeVideoUrl {
    private static final int PILIH = 7391;
    private static final long MAKS = 4 * 1048576L;
    private static NativeVideoUrl aktif;

    private final Activity act;
    private final LinearLayout root;
    private final VideoView video;
    private final TextView info, status, tautan;
    private final ProgressBar bar;
    private Button unggah;
    private Uri uri;
    private String nama = "video.mp4", url = "";
    private long ukuran;

    static void pasang(Activity act, LinearLayout root) { aktif = new NativeVideoUrl(act, root); }

    private NativeVideoUrl(Activity a, LinearLayout r) {
        act = a; root = r;
        tombol("Pilih video", () -> act.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("video/*"), PILIH));
        video = new VideoView(a);
        root.addView(video, new LinearLayout.LayoutParams(-1, (int) (240 * a.getResources().getDisplayMetrics().density)));
        video.setVisibility(android.view.View.GONE);
        MediaController kontrol = new MediaController(a);
        kontrol.setAnchorView(video);
        video.setMediaController(kontrol);
        info = teks();
        unggah = tombol("Upload ke server", this::upload);
        tombol("Salin URL lokal", () -> salin(uri == null ? "" : uri.toString()));
        bar = new ProgressBar(a, null, android.R.attr.progressBarStyleHorizontal);
        root.addView(bar);
        status = teks();
        tautan = teks();
        tautan.setTextIsSelectable(true);
        tombol("Salin", () -> salin(url));
    }

    private TextView teks() {
        TextView t = new TextView(act);
        t.setTextColor(-1);
        root.addView(t);
        return t;
    }

    private Button tombol(String label, Runnable r) {
        Button b = new Button(act);
        b.setText(label);
        b.setAllCaps(false);
        b.setOnClickListener(v -> r.run());
        root.addView(b);
        RxGaya.satu(b);
        return b;
    }

    private void salin(String s) {
        if (s.isEmpty()) { status.setText("Pilih atau upload video dulu."); return; }
        ((ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("url", s));
        status.setText("Tersalin.");
    }

    static void terima(int req, int res, Intent data) {
        if (req == PILIH && res == Activity.RESULT_OK && data != null && aktif != null) aktif.muat(data.getData());
    }

    private void muat(Uri u) {
        uri = u; url = ""; ukuran = -1;
        tautan.setText(""); bar.setProgress(0);
        try (Cursor c = act.getContentResolver().query(u, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                nama = c.getString(c.getColumnIndexOrThrow(OpenableColumns.DISPLAY_NAME));
                ukuran = c.getLong(c.getColumnIndexOrThrow(OpenableColumns.SIZE));
            }
        } catch (Exception ignored) { }
        String rincian = "Nama: " + nama + "\nUkuran: " + String.format(Locale.US, "%.2f MB", ukuran / 1048576.0);
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        try {
            m.setDataSource(act, u);
            rincian += "\nDurasi: " + String.format(Locale.US, "%.1f detik", Long.parseLong(m.extractMetadata(9)) / 1000.0);
            boolean putar = "90".equals(m.extractMetadata(24)) || "270".equals(m.extractMetadata(24));
            rincian += "\nResolusi: " + m.extractMetadata(putar ? 19 : 18) + " × " + m.extractMetadata(putar ? 18 : 19);
        } catch (Exception ignored) {
        } finally {
            try { m.release(); } catch (Exception ignored) { }
        }
        info.setText(rincian);
        video.setVisibility(android.view.View.VISIBLE);
        video.setVideoURI(u);
        video.seekTo(1);
        status.setText("Video siap. URL lokal sudah dibuat.");
    }

    private void upload() {
        if (uri == null) { status.setText("Pilih video dulu."); return; }
        if (ukuran > MAKS) { status.setText("Ukuran maksimal 4 MB untuk Vercel Functions."); return; }
        final Uri sumber = uri;
        final String file = nama.replaceAll("[\"\r\n]", "_");
        unggah.setEnabled(false);
        status.setText("Mengunggah...");
        new Thread(() -> {
            String hasil = null;
            HttpURLConnection h = null;
            try {
                ByteArrayOutputStream isi = new ByteArrayOutputStream();
                byte[] buf = new byte[65536];
                try (InputStream in = act.getContentResolver().openInputStream(sumber)) {
                    for (int n; (n = in.read(buf)) > 0; ) {
                        isi.write(buf, 0, n);
                        if (isi.size() > MAKS) throw new IOException("terlalu besar");
                    }
                }
                String batas = "rx" + System.nanoTime(), tipe = act.getContentResolver().getType(sumber);
                byte[] awal = ("--" + batas + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + file
                        + "\"\r\nContent-Type: " + (tipe == null ? "video/mp4" : tipe) + "\r\n\r\n").getBytes("UTF-8");
                byte[] akhir = ("\r\n--" + batas + "--\r\n").getBytes("UTF-8");
                byte[] data = isi.toByteArray();
                h = (HttpURLConnection) new URL("https://www.ryntaxtools.my.id/api/upload").openConnection();
                h.setConnectTimeout(15000);
                h.setReadTimeout(60000);
                h.setDoOutput(true);
                h.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + batas);
                h.setFixedLengthStreamingMode(awal.length + data.length + akhir.length);
                try (OutputStream o = h.getOutputStream()) {
                    o.write(awal);
                    for (int i = 0; i < data.length; i += 65536) {
                        o.write(data, i, Math.min(65536, data.length - i));
                        final int p = (int) (100L * Math.min(data.length, i + 65536) / data.length);
                        act.runOnUiThread(() -> bar.setProgress(p));
                    }
                    o.write(akhir);
                }
                if (h.getResponseCode() < 300) {
                    ByteArrayOutputStream r = new ByteArrayOutputStream();
                    try (InputStream in = h.getInputStream()) {
                        for (int n; (n = in.read(buf)) > 0; ) r.write(buf, 0, n);
                    }
                    String s = new JSONObject(r.toString("UTF-8")).optString("url");
                    if (s.startsWith("http")) hasil = s;
                }
            } catch (Exception ignored) {
            } finally {
                if (h != null) h.disconnect();
            }
            final String jadi = hasil;
            act.runOnUiThread(() -> {
                unggah.setEnabled(true);
                if (!sumber.equals(uri)) return;
                url = jadi == null ? "" : jadi;
                tautan.setText(url);
                status.setText(jadi == null ? "Upload gagal." : "Upload selesai.");
            });
        }).start();
    }
}
