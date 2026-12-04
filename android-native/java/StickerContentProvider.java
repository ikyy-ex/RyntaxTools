package id.my.ryntaxtools.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.UriMatcher;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileNotFoundException;
import java.util.Collections;
import java.util.List;

/**
 * ContentProvider sesuai kontrak WhatsApp (lihat github.com/WhatsApp/stickers).
 * WhatsApp membaca daftar pack, daftar stiker, dan file gambar dari sini.
 */
public class StickerContentProvider extends ContentProvider {

    private static final int METADATA_ALL = 1, METADATA_ONE = 2, STICKERS = 3, ASSET = 4;
    private UriMatcher matcher;
    private String authority;

    private static final String[] PACK_COLS = {
            "sticker_pack_identifier", "sticker_pack_name", "sticker_pack_publisher", "sticker_pack_icon",
            "android_play_store_link", "ios_app_download_link", "sticker_pack_publisher_email",
            "sticker_pack_publisher_website", "sticker_pack_privacy_policy", "sticker_pack_license_agreement",
            "image_data_version", "whatsapp_will_not_cache_stickers", "animated_sticker_pack"
    };
    private static final String[] STICKER_COLS = { "sticker_file_name", "sticker_emoji", "sticker_accessibility_text" };

    @Override
    public boolean onCreate() {
        authority = StickerStore.authority(getContext());
        matcher = new UriMatcher(UriMatcher.NO_MATCH);
        matcher.addURI(authority, "metadata", METADATA_ALL);
        matcher.addURI(authority, "metadata/*", METADATA_ONE);
        matcher.addURI(authority, "stickers/*", STICKERS);
        matcher.addURI(authority, "stickers_asset/*/*", ASSET);
        return true;
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
        switch (matcher.match(uri)) {
            case METADATA_ALL:
                return packCursor(uri, StickerStore.allPacks(getContext()));
            case METADATA_ONE: {
                JSONObject p = StickerStore.readPack(getContext(), uri.getLastPathSegment());
                return packCursor(uri, p == null ? Collections.<JSONObject>emptyList() : Collections.singletonList(p));
            }
            case STICKERS:
                return stickerCursor(uri, StickerStore.readPack(getContext(), uri.getLastPathSegment()));
            default:
                throw new IllegalArgumentException("URI tidak dikenal: " + uri);
        }
    }

    private Cursor packCursor(Uri uri, List<JSONObject> packs) {
        MatrixCursor c = new MatrixCursor(PACK_COLS);
        for (JSONObject p : packs) {
            c.addRow(new Object[] {
                    p.optString("identifier"), p.optString("name"), p.optString("publisher"), p.optString("tray", "tray.png"),
                    "", "", "", "", "", "",
                    String.valueOf(p.optInt("version", 1)), 0, p.optBoolean("animated") ? 1 : 0
            });
        }
        c.setNotificationUri(getContext().getContentResolver(), uri);
        return c;
    }

    private Cursor stickerCursor(Uri uri, JSONObject p) {
        MatrixCursor c = new MatrixCursor(STICKER_COLS);
        if (p != null) {
            JSONArray list = p.optJSONArray("stickers");
            for (int i = 0; list != null && i < list.length(); i++) {
                JSONObject s = list.optJSONObject(i);
                if (s == null) continue;
                JSONArray em = s.optJSONArray("emojis");
                StringBuilder b = new StringBuilder();
                for (int k = 0; em != null && k < em.length(); k++) {
                    if (k > 0) b.append(',');
                    b.append(em.optString(k));
                }
                c.addRow(new Object[] { s.optString("file"), b.length() == 0 ? "😀" : b.toString(), "" });
            }
        }
        c.setNotificationUri(getContext().getContentResolver(), uri);
        return c;
    }

    @Override
    public AssetFileDescriptor openAssetFile(Uri uri, String mode) throws FileNotFoundException {
        if (matcher.match(uri) != ASSET) throw new FileNotFoundException("URI tidak dikenal: " + uri);
        List<String> seg = uri.getPathSegments();
        if (seg.size() != 3) throw new FileNotFoundException("Path tidak valid");
        String id = seg.get(1), name = seg.get(2);
        if (!StickerStore.validId(id) || !StickerStore.validFile(name)) throw new FileNotFoundException("Nama file tidak valid");
        File f = new File(StickerStore.packDir(getContext(), id), name);
        if (!f.isFile()) throw new FileNotFoundException("File tidak ada: " + name);
        ParcelFileDescriptor pfd = ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
        return new AssetFileDescriptor(pfd, 0, AssetFileDescriptor.UNKNOWN_LENGTH);
    }

    @Override
    public String getType(Uri uri) {
        switch (matcher.match(uri)) {
            case METADATA_ALL: return "vnd.android.cursor.dir/vnd." + authority + ".metadata";
            case METADATA_ONE: return "vnd.android.cursor.item/vnd." + authority + ".metadata";
            case STICKERS: return "vnd.android.cursor.dir/vnd." + authority + ".stickers";
            case ASSET: return uri.getLastPathSegment().endsWith(".png") ? "image/png" : "image/webp";
            default: throw new IllegalArgumentException("URI tidak dikenal: " + uri);
        }
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException("Tidak didukung"); }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) { throw new UnsupportedOperationException("Tidak didukung"); }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) { throw new UnsupportedOperationException("Tidak didukung"); }
}
