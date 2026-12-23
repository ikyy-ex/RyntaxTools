package id.my.ryntaxtools.nativeapp;

import android.widget.*;
import org.json.*;

final class Social {
    private static TextView label(MainActivity a, String s) {
        TextView t = new TextView(a);
        t.setText(s);
        t.setTextSize(17);
        a.box.addView(t);
        return t;
    }

    static void streak(MainActivity a) {
        a.screen("Daily Streak");
        TextView info = label(a, "Memuat...");
        Auth.withToken(a, token -> {
            Button claim = Auth.action(a, "Klaim hadiah harian", b ->
                Auth.withToken(a, t -> Auth.call(a, b, "POST", "/rest/v1/rpc/rx_checkin", t, new JSONObject(), r -> streak(a))));
            claim.setEnabled(false);
            Auth.call(a, null, "POST", "/rest/v1/rpc/rx_state", token, new JSONObject(), r -> {
                JSONObject s = new JSONObject(r);
                boolean done = s.optBoolean("claimed_today");
                StringBuilder o = new StringBuilder("Hari streak: " + s.optInt("streak_day") + "\nSaldo: " + s.optLong("balance") + " Coins\n");
                o.append(done ? "Hadiah hari ini sudah diklaim" : "Hadiah hari ini: " + s.optInt("today_reward") + " Coins").append("\n\nMisi:\n");
                JSONArray m = s.optJSONArray("missions");
                for (int i = 0; m != null && i < m.length(); i++) {
                    JSONObject x = m.getJSONObject(i);
                    o.append("• ").append(x.optString("title")).append(" (").append(x.optInt("cur")).append('/').append(x.optInt("max")).append(")\n");
                }
                info.setText(o);
                claim.setEnabled(!done);
            });
        });
    }

    static void chat(MainActivity a) {
        a.screen("Global Chat");
        EditText in = new EditText(a);
        in.setHint("Tulis pesan");
        a.box.addView(in);
        LinearLayout screen = a.box;
        Button send = Auth.action(a, "Kirim", b -> {
            String text = in.getText().toString().trim();
            if (text.isEmpty()) return;
            Auth.withToken(a, t -> {
                JSONObject body = new JSONObject();
                try { body.put("user_id", Auth.uid(a)).put("content", text); }
                catch (JSONException e) { throw new IllegalStateException(e); }
                Auth.call(a, b, "POST", "/rest/v1/community_messages", t, body, r -> { in.setText(""); load(a, list(screen)); });
            });
        });
        TextView list = label(a, "Memuat...");
        list.setTag("list");
        Runnable poll = new Runnable() {
            public void run() {
                if (a.box != screen || a.isDestroyed()) return;
                if (a.hasWindowFocus()) load(a, list);
                screen.postDelayed(this, 5000);
            }
        };
        load(a, list);
        screen.postDelayed(poll, 5000);
    }

    private static TextView list(LinearLayout screen) { return (TextView) (android.view.View) screen.findViewWithTag("list"); }

    private static void load(MainActivity a, TextView list) {
        Auth.withToken(a, t -> Auth.call(a, null, "GET",
            "/rest/v1/community_messages?select=content,media_url,profiles(username)&order=created_at.desc&limit=60", t, null, r -> {
                JSONArray rows = new JSONArray(r);
                StringBuilder o = new StringBuilder();
                for (int i = 0; i < rows.length(); i++) {
                    JSONObject m = rows.getJSONObject(i), p = m.optJSONObject("profiles");
                    String text = m.optString("content");
                    if (text.startsWith("[rx")) text = "[undangan, buka di web]";
                    if (!m.isNull("media_url")) text += " [media]";
                    o.append(p == null ? "pengguna" : p.optString("username")).append(": ").append(text).append("\n\n");
                }
                list.setText(o.length() == 0 ? "Belum ada pesan" : o);
            }));
    }
}
