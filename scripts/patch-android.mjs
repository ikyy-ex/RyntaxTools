// Dijalankan SETELAH `npx cap add android`: memasang plugin native WaSticker
// (tambah pack stiker ke WhatsApp tanpa aplikasi lain) ke proyek Android hasil generate.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
const appId = cfg.appId;
const javaDir = path.join(root, 'android/app/src/main/java', ...appId.split('.'));
const manifest = path.join(root, 'android/app/src/main/AndroidManifest.xml');
if (!fs.existsSync(manifest)) { console.error('Folder android belum ada. Jalankan `npx cap add android` dulu.'); process.exit(1); }

/* 1. salin file Java (package disesuaikan dengan appId) */
fs.mkdirSync(javaDir, { recursive: true });
const src = path.join(root, 'android-native/java');
for (const f of fs.readdirSync(src).filter(f => f.endsWith('.java'))) {
  const code = fs.readFileSync(path.join(src, f), 'utf8').replace(/^package [\w.]+;/m, `package ${appId};`);
  fs.writeFileSync(path.join(javaDir, f), code);
  console.log('✓', path.relative(root, path.join(javaDir, f)));
}

/* 2. AndroidManifest: provider untuk WhatsApp + izin melihat paket WhatsApp (Android 11+) */
let xml = fs.readFileSync(manifest, 'utf8');
const provider = `
        <provider
            android:name="${appId}.StickerContentProvider"
            android:authorities="\${applicationId}.stickercontentprovider"
            android:enabled="true"
            android:exported="true"
            android:readPermission="com.whatsapp.sticker.READ" />
`;
if (!xml.includes('StickerContentProvider')) xml = xml.replace(/<\/application>/, provider + '    </application>');
/* shareFile memakai FileProvider; template Capacitor biasanya sudah punya, tambahkan hanya bila belum ada */
if (!xml.includes('.fileprovider')) {
  const fp = `
        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/file_paths" />
        </provider>
`;
  xml = xml.replace(/<\/application>/, fp + '    </application>');
  const xmlDir = path.join(root, 'android/app/src/main/res/xml'); fs.mkdirSync(xmlDir, { recursive: true });
  const fpFile = path.join(xmlDir, 'file_paths.xml');
  if (!fs.existsSync(fpFile)) fs.writeFileSync(fpFile, '<?xml version="1.0" encoding="utf-8"?>\n<paths><cache-path name="cache" path="." /><external-path name="ext" path="." /></paths>\n');
}
/* service notifikasi pemutar musik */
if (!xml.includes('.MusicService')) xml = xml.replace(/<\/application>/, `
        <service
            android:name="${appId}.MusicService"
            android:exported="false"
            android:foregroundServiceType="mediaPlayback" />
    </application>`);
/* Dynamic Island lewat layanan Aksesibilitas (RxIslandService): hanya menggambar jendela, tidak membaca layar */
if (!xml.includes('.RxIslandService')) xml = xml.replace(/<\/application>/, `
        <service
            android:name="${appId}.RxIslandService"
            android:exported="true"
            android:label="@string/rx_island_a11y_label"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data android:name="android.accessibilityservice" android:resource="@xml/rx_island_accessibility" />
        </service>
    </application>`);
/* layar kunci lirik: tampil di atas layar kunci saat lagu diputar (LockLyricsActivity) */
if (!xml.includes('.LockLyricsActivity')) xml = xml.replace(/<\/application>/, `
        <activity
            android:name="${appId}.LockLyricsActivity"
            android:exported="false"
            android:showWhenLocked="true"
            android:launchMode="singleTask"
            android:taskAffinity=""
            android:excludeFromRecents="true"
            android:screenOrientation="portrait"
            android:theme="@style/RxLockTheme"
            android:configChanges="orientation|screenSize|keyboardHidden|uiMode|screenLayout|smallestScreenSize|density|fontScale" />
    </application>`);
/* Rak File di Dynamic Island: pemilih file transparan (ShelfPickActivity) */
if (!xml.includes('.ShelfPickActivity')) xml = xml.replace(/<\/application>/, `
        <activity
            android:name="${appId}.ShelfPickActivity"
            android:exported="false"
            android:launchMode="singleTask"
            android:taskAffinity=""
            android:excludeFromRecents="true"
            android:theme="@android:style/Theme.Translucent.NoTitleBar" />
    </application>`);
/* deep link login Google: <appId>://auth-callback (browser sistem -> kembali ke aplikasi, ditangani MainActivity.onNewIntent) */
if (!xml.includes(`android:scheme="${appId}"`)) {
  const before = xml;
  xml = xml.replace(/(<activity\b[^>]*android:name="[^"]*MainActivity"[\s\S]*?)(<\/activity>)/, (m, a, b) => `${a}    <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="${appId}" android:host="auth-callback" />
            </intent-filter>
        ${b}`);
  if (xml === before) console.warn('! intent-filter deep link tidak terpasang (MainActivity tidak ditemukan di manifest)');
}
if (!xml.includes('<queries>')) xml = xml.replace(/<application/, `<queries>
        <package android:name="com.whatsapp" />
        <package android:name="com.whatsapp.w4b" />
    </queries>

    <application`);

/* 2b. Performa & keamanan di AndroidManifest: GPU aktif, tanpa backup otomatis data aplikasi, tanpa telemetri WebView */
xml = xml.replace(/<application\b([^>]*)>/, (m, attrs) => {
  if (!/android:hardwareAccelerated=/.test(attrs)) attrs += '\n        android:hardwareAccelerated="true"';
  if (/android:allowBackup="true"/.test(attrs)) attrs = attrs.replace('android:allowBackup="true"', 'android:allowBackup="false"');
  else if (!/android:allowBackup=/.test(attrs)) attrs += '\n        android:allowBackup="false"';
  if (!/android:usesCleartextTraffic=/.test(attrs)) attrs += '\n        android:usesCleartextTraffic="false"';
  return `<application${attrs}>`;
});
if (!xml.includes('WebView.MetricsOptOut')) xml = xml.replace(/<\/application>/, `
        <meta-data android:name="android.webkit.WebView.MetricsOptOut" android:value="true" />
    </application>`);

/* 3. Izin yang dibutuhkan tool: kamera (QR Reader), mikrofon (voice chat), lokasi (jadwal sholat / cek lokasi) */
const perms = [
  ['uses-permission', 'android.permission.INTERNET'],
  ['uses-permission', 'android.permission.CAMERA'],
  ['uses-permission', 'android.permission.RECORD_AUDIO'],
  ['uses-permission', 'android.permission.MODIFY_AUDIO_SETTINGS'],
  ['uses-permission', 'android.permission.ACCESS_COARSE_LOCATION'],
  ['uses-permission', 'android.permission.ACCESS_FINE_LOCATION'],
  /* notifikasi pengingat (Pengingat Waktu Tidur, Batas Waktu Layar HP) */
  ['uses-permission', 'android.permission.POST_NOTIFICATIONS'],
  ['uses-permission', 'android.permission.SCHEDULE_EXACT_ALARM'],
  ['uses-permission', 'android.permission.RECEIVE_BOOT_COMPLETED'],
  ['uses-permission', 'android.permission.VIBRATE'],
  ['uses-permission', 'android.permission.WAKE_LOCK'],
  /* notifikasi pemutar musik (foreground service mediaPlayback) */
  ['uses-permission', 'android.permission.ACCESS_WIFI_STATE'],
  ['uses-permission', 'android.permission.FOREGROUND_SERVICE'],
  ['uses-permission', 'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK'],
  /* Dynamic Island pemutar di luar aplikasi (kartu melayang di atas aplikasi lain) */
  ['uses-permission', 'android.permission.SYSTEM_ALERT_WINDOW'],
  /* popup headset / earphone Bluetooth di Dynamic Island (nama perangkat + baterai) */
  ['uses-permission', 'android.permission.BLUETOOTH'],
  ['uses-permission', 'android.permission.BLUETOOTH_CONNECT'],
  /* layar kunci lirik: cadangan bila sistem menahan pembukaan Activity dari latar belakang */
  ['uses-permission', 'android.permission.USE_FULL_SCREEN_INTENT'],
  ['uses-feature', 'android.hardware.camera'],
  ['uses-feature', 'android.hardware.microphone'],
  ['uses-feature', 'android.hardware.location']
];
let add = '';
for (const [tag, name] of perms) {
  if (xml.includes(`android:name="${name}"`)) continue;
  add += tag === 'uses-feature'
    ? `    <uses-feature android:name="${name}" android:required="false" />\n`
    : `    <uses-permission android:name="${name}" />\n`;
}
if (add) xml = xml.replace(/<application/, add + '\n    <application');
fs.writeFileSync(manifest, xml);
console.log('✓ AndroidManifest.xml diperbarui');

/* 4. Notifikasi pengingat: ikon kecil + 4 nada (res/raw) untuk channel notifikasi Android 8+ */
const res = path.join(root, 'android/app/src/main/res');
fs.mkdirSync(path.join(res, 'drawable'), { recursive: true });
/* ikon kecil notifikasi = logo APK (android-native/res/drawable-xxx/ic_stat_rx.png, disalin di langkah 6); vektor lonceng lama dihapus agar tidak bentrok */
fs.rmSync(path.join(res, 'drawable/ic_stat_rx.xml'), { force: true });
console.log('✓ ikon notifikasi ic_stat_rx');

const SR = 22050;
function wav(kind) {
  const len = Math.round(SR * 6), buf = new Float32Array(len);
  const tone = (f, st, d, type, g, f2) => {
    const s0 = Math.round(st * SR), n = Math.round(d * SR); let ph = 0;
    for (let i = 0; i < n && s0 + i < len; i++) {
      const t = i / SR, fr = f2 ? f + (f2 - f) * (i / n) : f; ph += fr / SR;
      const x = ph % 1, w = type === 'square' ? (x < .5 ? 1 : -1) : type === 'sawtooth' ? 2 * x - 1 : type === 'triangle' ? 4 * Math.abs(x - .5) - 1 : Math.sin(2 * Math.PI * ph);
      const env = Math.min(1, t / .02) * Math.exp(-4 * t / d);
      buf[s0 + i] += w * env * (g || 1) * .35;
    }
  };
  for (let r = 0; r < 3; r++) {
    if (kind === 'bel') { const o = r * 1.9; tone(1046.5, o, 1.2, 'sine'); tone(1568, o, .9, 'sine', .4); tone(2093, o, .5, 'sine', .2); }
    else if (kind === 'melodi') { const o = r * 1.9; [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25].forEach((f, i) => tone(f, o + i * .22, .24, 'triangle', .9)); }
    else if (kind === 'sirine') { const o = r * 1.9; tone(600, o, .9, 'sawtooth', .5, 1200); tone(1200, o + .9, .9, 'sawtooth', .5, 600); }
    else { const o = r * 1.7; for (let k = 0; k < 4; k++) tone(k % 2 ? 660 : 880, o + k * .3, .22, 'square', .45); }
  }
  const out = Buffer.alloc(44 + len * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + len * 2, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22);
  out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(len * 2, 40);
  for (let i = 0; i < len; i++) out.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(Math.tanh(buf[i]) * 32767))), 44 + i * 2);
  return out;
}
fs.mkdirSync(path.join(res, 'raw'), { recursive: true });
for (const k of ['alarm', 'bel', 'melodi', 'sirine']) { fs.writeFileSync(path.join(res, 'raw', `rx_${k}.wav`), wav(k)); console.log('✓ nada notifikasi rx_' + k + '.wav'); }

/* 5. Layar awal APK: tanpa logo besar bawaan. Latar jendela = warna polos gelap yang sama dengan
   animasi masuk RxSplash, supaya peralihan dari ikon -> animasi -> aplikasi mulus. */
fs.mkdirSync(path.join(res, 'drawable'), { recursive: true });
fs.writeFileSync(path.join(res, 'drawable/rx_window_bg.xml'), `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#FF0F1316" />
</shape>
`);
const stylesFile = path.join(res, 'values/styles.xml');
if (fs.existsSync(stylesFile)) {
  let st = fs.readFileSync(stylesFile, 'utf8');
  if (!st.includes('rx_window_bg')) {
    /* tema utama: latar jendela polos */
    st = st.replace(/(<style name="AppTheme\.NoActionBar"[^>]*>)/g, '$1\n        <item name="android:windowBackground">@drawable/rx_window_bg</item>');
    /* tema peluncur: ganti gambar splash bawaan Capacitor; di Android 12+ kosongkan ikon splash sistem */
    st = st.replace(/<style name="AppTheme\.NoActionBarLaunch"([^>]*)>([\s\S]*?)<\/style>/, (m, attrs, body) => {
      body = body.replace(/<item name="android:background">[^<]*<\/item>/g, '').replace(/<item name="android:windowBackground">[^<]*<\/item>/g, '');
      let extra = '\n        <item name="android:windowBackground">@drawable/rx_window_bg</item>\n        <item name="android:background">@drawable/rx_window_bg</item>';
      if (/SplashScreen/.test(attrs) && !body.includes('windowSplashScreenBackground'))
        extra += '\n        <item name="windowSplashScreenBackground">@color/rx_splash_bg</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/rx_splash_empty</item>';
      return `<style name="AppTheme.NoActionBarLaunch"${attrs}>${body.replace(/\s+$/, '')}${extra}\n    </style>`;
    });
    fs.writeFileSync(stylesFile, st);
  }
}
console.log('✓ layar awal APK polos (tanpa logo besar)');

/* 6. Ikon aplikasi (launcher): ganti ikon bawaan Capacitor dengan logo R.
   File siap pakai ada di android-native/res (dibuat dari public/img/logo.png). */
const iconSrc = path.join(root, 'android-native/res');
if (fs.existsSync(iconSrc)) {
  const copyDir = (from, to) => {
    fs.mkdirSync(to, { recursive: true });
    for (const e of fs.readdirSync(from, { withFileTypes: true })) {
      const s = path.join(from, e.name), d = path.join(to, e.name);
      e.isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d);
    }
  };
  /* hapus ikon vektor bawaan agar tidak bentrok dengan ikon logo R */
  for (const f of ['drawable-v24/ic_launcher_foreground.xml', 'drawable/ic_launcher_background.xml', 'values/ic_launcher_background.xml'])
    fs.rmSync(path.join(res, f), { force: true });
  copyDir(iconSrc, res);
  console.log('✓ ikon aplikasi (logo R)');
}

/* 7. Resource layanan Aksesibilitas Dynamic Island (RxIslandService). Ditulis langsung di sini supaya build tidak gagal
   "resource string/rx_island_a11y_label & xml/rx_island_accessibility not found" walau folder android-native/res belum diunggah. */
fs.mkdirSync(path.join(res, 'xml'), { recursive: true });
fs.mkdirSync(path.join(res, 'values'), { recursive: true });
fs.writeFileSync(path.join(res, 'xml/rx_island_accessibility.xml'), `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:canRetrieveWindowContent="false"
    android:description="@string/rx_island_a11y_desc" />
`);
fs.writeFileSync(path.join(res, 'values/rx_island_strings.xml'), `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="rx_island_a11y_label">Dynamic Island RyntaxTools</string>
    <string name="rx_island_a11y_desc">Menampilkan pemutar musik Dynamic Island di sekitar kamera agar bisa diketuk. Tidak membaca isi layar dan tidak mengumpulkan data.</string>
</resources>
`);
console.log('✓ resource Aksesibilitas Dynamic Island');
