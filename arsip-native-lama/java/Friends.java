package id.my.ryntaxtools.nativeapp;

import android.widget.*;
import java.util.*;
import org.json.*;

class Friends {
    private static final String REQ = "/rest/v1/community_friend_requests";

    static void show(MainActivity a) {
        a.inTool = true;
        a.page("Teman");
        EditText name = new EditText(a);
        name.setHint("Username teman");
        a.box.addView(name);
        a.button("Tambah teman", v -> {
            String u = name.getText().toString().trim().replace("@", "").replaceAll("[%*\\\\]", "");
            if (!u.isEmpty()) add(a, u.replace("_", "\\_"));
        });
        a.button("Muat ulang", v -> show(a));
        Auth.withToken(a, t -> Auth.call(a, null, "GET", REQ + "?select=id,sender_id,receiver_id,status", t, null, r -> {
            JSONArray rows = new JSONArray(r);
            if (rows.length() == 0) { label(a, "Belum ada teman atau permintaan."); return; }
            List<String> ids = new ArrayList<>();
            for (int i = 0; i < rows.length(); i++) ids.add(other(a, rows.getJSONObject(i)));
            String q = "/rest/v1/profiles?select=id,username,display_name&id=in.(" + android.text.TextUtils.join(",", ids) + ")";
            Auth.call(a, null, "GET", q, t, null, p -> {
                Map<String, String> names = new HashMap<>();
                JSONArray list = new JSONArray(p);
                for (int i = 0; i < list.length(); i++) {
                    JSONObject o = list.getJSONObject(i);
                    names.put(o.getString("id"), "@" + o.optString("username"));
                }
                for (int i = 0; i < rows.length(); i++) row(a, t, rows.getJSONObject(i), names);
            });
        }));
    }

    private static String other(MainActivity a, JSONObject o) {
        String sender = o.optString("sender_id");
        return sender.equals(Auth.uid(a)) ? o.optString("receiver_id") : sender;
    }

    private static void label(MainActivity a, String s) {
        TextView v = new TextView(a);
        v.setText(s);
        v.setTextSize(16);
        v.setPadding(0, 24, 0, 0);
        a.box.addView(v);
    }

    private static void row(MainActivity a, String t, JSONObject o, Map<String, String> names) {
        String who = names.getOrDefault(other(a, o), "Pengguna");
        String path = REQ + "?id=eq." + o.optString("id");
        boolean pending = o.optString("status").equals("pending");
        boolean incoming = o.optString("receiver_id").equals(Auth.uid(a));
        label(a, who + (!pending ? " · teman" : incoming ? " · ingin berteman" : " · menunggu"));
        if (pending && incoming) a.button("Terima " + who, v -> {
            JSONObject body = new JSONObject();
            try { body.put("status", "accepted"); } catch (JSONException ignored) {}
            Auth.call(a, null, "PATCH", path, t, body, r -> show(a));
        });
        a.button((!pending ? "Hapus " : incoming ? "Tolak " : "Batalkan ") + who, v ->
            new android.app.AlertDialog.Builder(a).setMessage("Lanjutkan untuk " + who + "?")
                .setNegativeButton("Tidak", null)
                .setPositiveButton("Ya", (d, w) -> Auth.call(a, null, "DELETE", path, t, null, r -> show(a)))
                .show());
    }

    private static void add(MainActivity a, String u) {
        Auth.withToken(a, t -> Auth.call(a, null, "GET",
            "/rest/v1/profiles?select=id&limit=1&username=ilike." + android.net.Uri.encode(u), t, null, r -> {
                JSONArray found = new JSONArray(r);
                if (found.length() == 0) {
                    Toast.makeText(a, "Username tidak ditemukan", Toast.LENGTH_SHORT).show();
                    return;
                }
                JSONObject body = new JSONObject().put("receiver_id", found.getJSONObject(0).getString("id"));
                Auth.call(a, null, "POST", REQ, t, body, x -> show(a));
            }));
    }
}
