"""Unduh pustaka CDN & font ke dalam APK supaya tampilan lengkap saat offline."""
import hashlib, html, pathlib, re, urllib.parse, urllib.request
root = pathlib.Path(__file__).resolve().parent.parent
out = root / 'app/src/main/assets/cdn'
out.mkdir(parents=True, exist_ok=True)
pat = re.compile(r'https://(?:cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|cdn\.tailwindcss\.com|esm\.sh|fonts\.googleapis\.com|fonts\.gstatic\.com)/[^\s"\'`<>()\\]+')
queue = []
for f in (root / 'website/public').rglob('*'):
    if f.suffix in ('.html', '.js', '.css'):
        queue += [html.unescape(u) for u in pat.findall(f.read_text('utf-8', 'ignore')) if '${' not in u]
seen, ok = set(), 0
while queue and len(seen) < 600:
    url = queue.pop()
    if url in seen:
        continue
    seen.add(url)
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile Safari/537.36'})
        data = urllib.request.urlopen(req, timeout=30).read()
    except Exception as e:
        print('lewati', url, e)
        continue
    (out / hashlib.md5(url.encode()).hexdigest()).write_bytes(data)
    ok += 1
    text = data.decode('utf-8', 'ignore')
    if 'fonts.googleapis.com' in url:
        queue += pat.findall(text)
    if url.startswith('https://esm.sh/'):
        queue += [urllib.parse.urljoin(url, p) for p in re.findall(r'(?:from|import)\s*["\'](/[^"\']+)["\']', text)]
print(f'{ok}/{len(seen)} berkas tersimpan')
