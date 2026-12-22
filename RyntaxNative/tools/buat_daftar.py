"""Buat daftar tool untuk Beranda native dari website/public/js."""
import json, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
js = {f: f.read_text('utf-8') for f in sorted((root / 'website/public/js').glob('*.js'))}
dead = re.search(r'REMOVED_TOOL_IDS = new Set\(\[(.*?)\]', js[root / 'website/public/js/app.js'], re.S)
dead = set(re.findall(r'"([^"]+)"', dead.group(1))) if dead else set()
out = {}
for s in js.values():
    for m in re.finditer(r"registerTool\(\{\s*(?=id:\s*')", s):
        blok = s[m.end():m.end() + 600]
        d = {}
        for k in ('id', 'name', 'category', 'description'):
            v = re.search(r"\b%s:\s*'((?:\\.|[^'\\])*)'" % k, blok)
            d[k] = v.group(1).replace("\\'", "'") if v else ''
        if d['name'] and d['id'] not in dead:
            out[d['id']] = d
(root / 'app/src/main/assets/tools.json').write_text(json.dumps(list(out.values()), ensure_ascii=False), 'utf-8')
print(len(out), 'tool')
