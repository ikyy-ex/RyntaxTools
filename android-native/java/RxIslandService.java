package id.my.ryntaxtools.app;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.view.accessibility.AccessibilityEvent;

/**
 * Layanan Aksesibilitas HANYA untuk menggambar Dynamic Island di atas status bar, supaya pil bisa diketuk langsung.
 * Tidak meminta peristiwa apa pun dan tidak membaca isi layar.
 */
public class RxIslandService extends AccessibilityService {
    static volatile RxIslandService inst;

    @Override
    protected void onServiceConnected() {
        inst = this;
        IslandOverlay.get(this).hostChanged();
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) { /* tidak dipakai */ }

    @Override
    public void onInterrupt() { /* tidak dipakai */ }

    @Override
    public boolean onUnbind(Intent intent) {
        inst = null;
        IslandOverlay.get(this).hostChanged();
        return super.onUnbind(intent);
    }
}
