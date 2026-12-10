package id.my.ryntaxtools.app;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.view.accessibility.AccessibilityEvent;

/**
 * Layanan aksesibilitas OPSIONAL, hanya agar Dynamic Island boleh digambar sejajar kamera (di atas status bar)
 * dan tetap bisa diketuk. Tidak membaca isi layar dan tidak memproses kejadian apa pun.
 */
public class IslandTopService extends AccessibilityService {
    static volatile IslandTopService inst;

    @Override protected void onServiceConnected() { inst = this; IslandOverlay.get(this).reattach(); }
    @Override public void onAccessibilityEvent(AccessibilityEvent e) { /* sengaja kosong */ }
    @Override public void onInterrupt() { /* tidak ada */ }

    @Override public boolean onUnbind(Intent i) {
        inst = null;
        IslandOverlay.get(this).reattach();
        return super.onUnbind(i);
    }
}
