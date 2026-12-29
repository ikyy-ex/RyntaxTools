package id.my.ryntaxtools.app;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/* Sama dengan website/public/js/rx-censor.js */
final class SensorKata {
    private static final String[] SUB = {"kontol", "kntl", "memek", "pepek", "ngentot", "ngentod", "ngewe", "bangsat", "bajingan", "jancuk", "jancok", "jancik", "jembut", "pukimak", "kimak", "pantek", "lonte", "jablay", "titit", "colmek", "bokep", "goblok", "tolol", "brengsek", "keparat", "sialan", "kampret", "anjing", "idiot", "fuck", "bitch", "asshole", "bastard", "nigger", "nigga", "faggot", "pussy", "dickhead", "porno"};
    private static final String[] WORD = {"asu", "babi", "tai", "taik", "cuk", "peler", "coli", "perek", "entot", "anjg", "bgst", "ajg", "shit", "cunt", "whore", "slut", "dick", "cock", "porn", "sex", "bacot"};
    private static final Pattern P_SUB = Pattern.compile("(" + gabung(SUB) + ")");
    private static final Pattern P_WORD = Pattern.compile("(?<![a-z0-9])(" + gabung(WORD) + ")(?![a-z0-9])");

    private static String gabung(String[] kata) {
        StringBuilder b = new StringBuilder();
        for (String k : kata) {
            if (b.length() > 0) b.append('|');
            for (int i = 0; i < k.length(); i++) b.append(i > 0 ? "[.\\-_]?" : "").append(k.charAt(i)).append('+');
        }
        return b.toString();
    }

    static String bersih(String s) {
        char[] n = s.toCharArray();
        for (int i = 0; i < n.length; i++) {
            int x = "013457@$".indexOf(n[i]);
            n[i] = x >= 0 ? "oieastas".charAt(x) : Character.toLowerCase(n[i]);
        }
        char[] hasil = s.toCharArray();
        for (Pattern p : new Pattern[]{P_SUB, P_WORD}) {
            Matcher m = p.matcher(new String(n));
            while (m.find()) for (int i = m.start(); i < m.end(); i++) hasil[i] = '*';
        }
        return new String(hasil);
    }
}
