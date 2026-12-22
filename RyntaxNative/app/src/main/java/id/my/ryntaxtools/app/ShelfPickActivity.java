package id.my.ryntaxtools.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

import java.util.ArrayList;

/**
 * Activity transparan tanpa tampilan: membuka pemilih file sistem untuk halaman "Rak File" pada Dynamic Island,
 * lalu menyerahkan hasilnya ke IslandOverlay. Izin baca dibuat permanen supaya file di rak tetap bisa dibuka nanti.
 */
public class ShelfPickActivity extends Activity {
    private static final int REQ = 4401;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        try {
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("*/*");
            i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
            startActivityForResult(i, REQ);
        } catch (Exception e) {
            finish();
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent d) {
        super.onActivityResult(req, res, d);
        if (req == REQ && res == RESULT_OK && d != null) {
            ArrayList<Uri> list = new ArrayList<Uri>();
            ClipData cd = d.getClipData();
            if (cd != null) {
                for (int i = 0; i < cd.getItemCount(); i++) { Uri u = cd.getItemAt(i).getUri(); if (u != null) list.add(u); }
            } else if (d.getData() != null) {
                list.add(d.getData());
            }
            for (Uri u : list) {
                try { getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception e) { /* izin sementara saja */ }
            }
            if (!list.isEmpty()) IslandOverlay.get(this).shelfAdd(list);
        }
        finish();
    }
}
