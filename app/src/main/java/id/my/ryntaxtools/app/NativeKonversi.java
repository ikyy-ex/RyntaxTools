package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.Intent;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.view.View;
import android.widget.*;
import androidx.media3.common.*;
import androidx.media3.effect.Presentation;
import androidx.media3.transformer.*;
import java.io.*;
import java.util.Collections;

/* Video Converter native: MP4 (H.264/AAC) lewat encoder perangkat. */
class NativeKonversi {
    static final int PILIH = 7701, SIMPAN = 7702;
    private static NativeKonversi aktif;
    private final Activity act;
    private final TextView status;
    private final Spinner res;
    private final Button mulai, unduh;
    private Uri uri;
    private File hasil;
    private Transformer kerja;

    static void pasang(Activity a, LinearLayout root) { aktif = new NativeKonversi(a, root); }

    private NativeKonversi(Activity a, LinearLayout root) {
        act = a;
        tombol(root, "Pilih video").setOnClickListener(v -> act.startActivityForResult(
            new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/*"), PILIH));
        res = new Spinner(a);
        res.setAdapter(new ArrayAdapter<>(a, android.R.layout.simple_spinner_dropdown_item,
            new String[]{"Asli", "1080p", "720p", "480p"}));
        root.addView(res);
        mulai = tombol(root, "Konversi ke MP4");
        mulai.setOnClickListener(v -> konversi());
        unduh = tombol(root, "Unduh MP4");
        unduh.setEnabled(false);
        unduh.setOnClickListener(v -> act.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .setType("video/mp4").putExtra(Intent.EXTRA_TITLE, "video-konversi.mp4"), SIMPAN));
        tombol(root, "WebM / MOV / MKV (versi web)").setOnClickListener(v -> act.startActivity(
            new Intent(act, MainActivity.class).putExtra("rx_tool", "video-converter")));
        status = new TextView(a);
        root.addView(status);
        RxGaya.pasang(root);
        root.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
            public void onViewAttachedToWindow(View v) { }
            public void onViewDetachedFromWindow(View v) { if (kerja != null) kerja.cancel(); kerja = null; }
        });
    }

    private Button tombol(LinearLayout root, String teks) {
        Button b = new Button(act);
        b.setText(teks);
        b.setAllCaps(false);
        root.addView(b);
        return b;
    }

    private void konversi() {
        if (uri == null) { status.setText("Pilih video dulu."); return; }
        int target = new int[]{0, 1080, 720, 480}[res.getSelectedItemPosition()];
        EditedMediaItem.Builder item = new EditedMediaItem.Builder(MediaItem.fromUri(uri));
        if (target > 0) {
            MediaMetadataRetriever r = new MediaMetadataRetriever();
            try {
                r.setDataSource(act, uri);
                int w = Integer.parseInt(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH));
                int h = Integer.parseInt(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT));
                String rot = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION);
                if ("90".equals(rot) || "270".equals(rot)) { int t = w; w = h; h = t; }
                float s = (float) target / Math.min(w, h);
                if (s < 1) item.setEffects(new Effects(Collections.emptyList(), Collections.singletonList(
                    Presentation.createForWidthAndHeight(Math.round(w * s / 2) * 2, Math.round(h * s / 2) * 2,
                        Presentation.LAYOUT_SCALE_TO_FIT))));
            } catch (Exception e) {
                status.setText("Ukuran video tidak terbaca. Pilih Resolusi: Asli."); return;
            } finally { NativeMedia.lepas(r); }
        }
        File keluar = new File(act.getCacheDir(), "konversi.mp4");
        mulai.setEnabled(false); unduh.setEnabled(false);
        status.setText("Memproses…");
        kerja = new Transformer.Builder(act)
            .setVideoMimeType(MimeTypes.VIDEO_H264).setAudioMimeType(MimeTypes.AUDIO_AAC)
            .addListener(new Transformer.Listener() {
                @Override public void onCompleted(Composition c, ExportResult x) {
                    hasil = keluar; mulai.setEnabled(true); unduh.setEnabled(true);
                    status.setText("Selesai: " + NativeMedia.besar(keluar.length()));
                }
                @Override public void onError(Composition c, ExportResult x, ExportException e) {
                    mulai.setEnabled(true); status.setText("Gagal: codec video ini tidak didukung.");
                }
            }).build();
        kerja.start(item.build(), keluar.getPath());
    }

    static void terima(int req, int code, Intent d) {
        NativeKonversi k = aktif;
        if (k == null || code != Activity.RESULT_OK || d == null || d.getData() == null) return;
        if (req == PILIH) {
            k.uri = d.getData(); k.hasil = null; k.unduh.setEnabled(false); k.status.setText("Video dipilih.");
        } else if (req == SIMPAN && k.hasil != null) {
            Uri tujuan = d.getData();
            new Thread(() -> {
                String pesan = "Tersimpan.";
                try (InputStream in = new FileInputStream(k.hasil); OutputStream o = k.act.getContentResolver().openOutputStream(tujuan)) {
                    byte[] b = new byte[65536];
                    for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
                } catch (Exception e) { pesan = "Gagal menyimpan file."; }
                String t = pesan;
                k.act.runOnUiThread(() -> k.status.setText(t));
            }).start();
        }
    }
}
