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
if (!xml.includes('<queries>')) xml = xml.replace(/<application/, `<queries>
        <package android:name="com.whatsapp" />
        <package android:name="com.whatsapp.w4b" />
    </queries>

    <application`);
/* 3. Izin yang dibutuhkan tool: kamera (QR Reader), mikrofon (voice chat), lokasi (jadwal sholat / cek lokasi) */
const perms = [
  ['uses-permission', 'android.permission.INTERNET'],
  ['uses-permission', 'android.permission.CAMERA'],
  ['uses-permission', 'android.permission.RECORD_AUDIO'],
  ['uses-permission', 'android.permission.MODIFY_AUDIO_SETTINGS'],
  ['uses-permission', 'android.permission.ACCESS_COARSE_LOCATION'],
  ['uses-permission', 'android.permission.ACCESS_FINE_LOCATION'],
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
