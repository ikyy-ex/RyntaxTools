package id.my.ryntaxtools.app;

import android.app.*;
import android.content.*;
import android.os.Build;
import java.util.*;
import org.json.JSONObject;

/** Pengingat tidur & batas layar, tetap bunyi saat aplikasi ditutup dan setelah HP dinyalakan ulang. */
public class RxIngat extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        int id = i.getIntExtra("id", 0);
        if (id != 0) tampil(c, id, i.getStringExtra("judul"), i.getStringExtra("isi"));
        if (id == 0 || id == 4101) tidur(c);
        if (id == 0) layar(c); /* setelah boot */
    }

    private static JSONObject data(Context c, String k) {
        try { return new JSONObject(c.getSharedPreferences("alltools", 0).getString(k, "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static void tidur(Context c) {
        JSONObject s = data(c, "alltools-tidur");
        batal(c, 4101);
        if (!s.optBoolean("on")) return;
        try {
            String[] j = s.optString("time", "22:00").split(":");
            Calendar k = Calendar.getInstance();
            k.set(Calendar.HOUR_OF_DAY, Integer.parseInt(j[0]));
            k.set(Calendar.MINUTE, Integer.parseInt(j[1]) - s.optInt("lead", 30));
            k.set(Calendar.SECOND, 0);
            if (k.getTimeInMillis() <= System.currentTimeMillis() + 1000) k.add(Calendar.DATE, 1);
            pasang(c, 4101, k.getTimeInMillis(), "Waktunya bersiap tidur", "Matikan layar dan istirahat.");
        } catch (Exception e) { /* jam tidak valid */ }
    }

    static void layar(Context c) {
        JSONObject s = data(c, "alltools-layar");
        for (int id = 4201; id <= 4221; id++) batal(c, id);
        long mulai = s.optLong("run"), kini = System.currentTimeMillis();
        if (mulai == 0) return;
        Calendar k = Calendar.getInstance();
        k.set(Calendar.HOUR_OF_DAY, 0); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0);
        double pakai = 0;
        JSONObject hari = s.optJSONObject("days");
        if (hari != null) pakai = hari.optDouble(new java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()), 0);
        long batasAt = Math.max(mulai, k.getTimeInMillis()) + (long) ((s.optDouble("lim", 180) * 60 - pakai) * 1000);
        if (batasAt > kini) pasang(c, 4201, batasAt, "Batas layar tercapai", "Letakkan HP dan istirahat.");
        for (int n = 1; n <= 12; n++) {
            long t = mulai + (long) (n * s.optDouble("brk", 20) * 60000);
            if (t > kini + 5000) pasang(c, 4209 + n, t, "Istirahat mata", "Lihat objek jauh 20 detik, lalu kedipkan mata.");
        }
    }

    private static PendingIntent pi(Context c, int id, Intent i) {
        return PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void pasang(Context c, int id, long at, String judul, String isi) {
        AlarmManager a = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent p = pi(c, id, new Intent(c, RxIngat.class).putExtra("id", id).putExtra("judul", judul).putExtra("isi", isi));
        if (Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()) a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
        else a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
    }

    private static void batal(Context c, int id) {
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(pi(c, id, new Intent(c, RxIngat.class)));
    }

    static void tampil(Context c, int id, String judul, String isi) {
        NotificationManager m = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            m.createNotificationChannel(new NotificationChannel("rx_ingat", "Pengingat", NotificationManager.IMPORTANCE_HIGH));
            b = new Notification.Builder(c, "rx_ingat");
        } else b = new Notification.Builder(c).setDefaults(Notification.DEFAULT_ALL).setPriority(Notification.PRIORITY_HIGH);
        m.notify(id, b.setSmallIcon(R.drawable.ic_stat_rx).setContentTitle(judul).setContentText(isi).setAutoCancel(true).build());
    }
}
