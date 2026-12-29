/* =====================================================================
   RIXALYS SAVE — js/rx-save.js
   Dialog "Simpan ke…" untuk SEMUA fitur berbasis unduhan: setelah file jadi,
   pengguna memilih file itu diletakkan di mana:
     • Folder Download         (APK: folder Download perangkat; web: unduhan browser)
     • Pilih folder lain…      (APK: pemilih folder/berkas Android; web: showSaveFilePicker bila ada)
     • Rixalys Cloud            (pilih folder Cloud, tersimpan di akun)
   Semua klik <a download> (termasuk yang dipicu lewat .click() dari kode) dicegat di sini,
   jadi tool lama tidak perlu diubah satu per satu. API: RxSave.save(blob, nama) -> Promise<boolean>.
   ===================================================================== */
(function () {
  'use strict';
  if (window.RxSave) return;

  var KEY = 'rx-save-dest';
  var origClick = HTMLAnchorElement.prototype.click;
  var open = false;

  /* ---------- deteksi lingkungan ---------- */
  function native() {
    var C = window.Capacitor; if (!C) return false;
    var n = C.isNativePlatform ? C.isNativePlatform() : (C.getPlatform && C.getPlatform() !== 'web');
    return !!n && (!C.isPluginAvailable || C.isPluginAvailable('WaSticker'));
  }
  function plug() { var C = window.Capacitor; return (C.Plugins && C.Plugins.WaSticker) || (plug._p || (plug._p = C.registerPlugin('WaSticker'))); }
  var canPicker = function () { return typeof window.showSaveFilePicker === 'function' && window.isSecureContext; };

  /* ---------- util ---------- */
  var EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'video/mp4': 'mp4', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'application/pdf': 'pdf', 'text/plain': 'txt', 'application/json': 'json', 'application/zip': 'zip' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m) { try { if (window.Util && Util.toast) Util.toast(m); else if (window.RyntaxNotice) RyntaxNotice.show(m); } catch (e) { } }
  function cleanName(n, blob) {
    n = String(n || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').trim().replace(/^\.+/, '') || 'file';
    if (!/\.[A-Za-z0-9]{2,5}$/.test(n)) n += '.' + (EXT[blob && blob.type] || 'bin');
    return n.slice(0, 120);
  }
  function fmt(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function icon(name) {
    return /\.(png|jpe?g|webp|gif|svg)$/i.test(name) ? 'fa-file-image' : /\.(mp3|wav|m4a|ogg)$/i.test(name) ? 'fa-file-audio' : /\.pdf$/i.test(name) ? 'fa-file-pdf'
      : /\.(mp4|webm|mkv)$/i.test(name) ? 'fa-file-video' : /\.(zip|rar|7z)$/i.test(name) ? 'fa-file-zipper' : 'fa-file-lines';
  }
  async function b64(blob) {
    var u8 = new Uint8Array(await blob.arrayBuffer()), s = '';
    for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }

  /* ---------- gaya dialog ---------- */
  function style() {
    if (document.getElementById('rxs-style')) return;
    var st = document.createElement('style'); st.id = 'rxs-style';
    st.textContent =
      '.rxs-back{position:fixed;inset:0;z-index:100200;display:flex;align-items:flex-end;justify-content:center;padding:0;background:rgba(16,20,23,.64);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);animation:rxsFade .18s ease}' +
      '@media(min-width:560px){.rxs-back{align-items:center;padding:20px}}' +
      '.rxs-card{width:100%;max-width:420px;max-height:92vh;overflow-y:auto;border-radius:24px 24px 0 0;padding:20px 18px calc(18px + env(safe-area-inset-bottom));color:#fff;background:linear-gradient(180deg,rgba(37,40,43,.98),rgba(23,27,30,.98));border:1px solid rgba(171,174,179,.28);box-shadow:0 24px 60px rgba(0,0,0,.55);animation:rxsUp .26s cubic-bezier(.2,.9,.3,1.1);font-family:inherit}' +
      '@media(min-width:560px){.rxs-card{border-radius:24px}}' +
      '.rxs-h{display:flex;align-items:center;gap:10px;margin:0 0 14px;font-size:1.05rem;font-weight:700}.rxs-h i{color:#9ea2a7}' +
      '.rxs-file{display:flex;align-items:center;gap:12px;padding:12px;border-radius:16px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1)}' +
      '.rxs-fi{flex:none;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;font-size:1.2rem;background:rgba(158,162,167,.15);color:#9ea2a7}' +
      '.rxs-fn{flex:1;min-width:0}.rxs-fn input{width:100%;box-sizing:border-box;background:transparent;border:0;border-bottom:1px dashed rgba(255,255,255,.25);color:#fff;font:inherit;font-weight:600;font-size:.92rem;padding:2px 0;outline:0!important;box-shadow:none!important;border-radius:0}' +
      '.rxs-fn input:focus{border-bottom-color:#969a9f}.rxs-fn small{display:block;margin-top:3px;color:#a4a8ad;font-size:.74rem}' +
      '.rxs-lab{margin:16px 2px 8px;font-size:.74rem;letter-spacing:.08em;text-transform:uppercase;color:#a4a8ad;font-weight:700}' +
      '.rxs-opt{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px;margin-bottom:8px;border-radius:16px;cursor:pointer;color:#fff;font:inherit;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);transition:border-color .2s,background .2s}' +
      '.rxs-opt .ic{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.08);color:#d4d6d9}' +
      '.rxs-opt b{display:block;font-size:.9rem}.rxs-opt small{display:block;color:#a4a8ad;font-size:.76rem;margin-top:1px}' +
      '.rxs-opt .tk{margin-left:auto;flex:none;width:20px;height:20px;border-radius:50%;border:2px solid rgba(255,255,255,.3);display:grid;place-items:center}' +
      '.rxs-opt .tk{background:transparent!important;box-shadow:none!important;background-image:none!important}.rxs-opt.on .tk{background:#73777d!important}' +
      '.rxs-opt.on{border-color:#969a9f;background:rgba(115,119,125,.14)}.rxs-opt.on .ic{background:rgba(115,119,125,.3);color:#d4d6d9}' +
      '.rxs-opt.on .tk{border-color:#969a9f;background:#73777d}.rxs-opt.on .tk::after{content:"";width:7px;height:7px;border-radius:50%;background:#fff}' +
      '.rxs-sel{display:none;margin:-2px 0 10px 50px}.rxs-opt.on+.rxs-sel{display:block}' +
      '.rxs-sel select{width:100%;padding:11px 12px;border-radius:12px;font:inherit;font-size:.88rem;color:#fff;background:#212528;border:1px solid rgba(171,174,179,.3);outline:0}' +
      '.rxs-sel small{display:block;margin-top:6px;color:#a4a8ad;font-size:.74rem}' +
      '.rxs-row{display:flex;gap:10px;margin-top:14px}.rxs-row button{flex:1;border:0;border-radius:14px;padding:13px;font-weight:700;font-size:.92rem;cursor:pointer;color:#fff;font-family:inherit}' +
      '.rxs-no{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12)!important}' +
      '.rxs-yes{background:linear-gradient(135deg,#7f8388,#73777d);box-shadow:0 8px 20px rgba(115,119,125,.35)}.rxs-yes:disabled{opacity:.6}' +
      '.rxs-row button:active{transform:scale(.98)}@keyframes rxsFade{from{opacity:0}to{opacity:1}}@keyframes rxsUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}';
    document.head.appendChild(st);
  }

  /* ---------- tujuan simpan ---------- */
  function folderOptions(list) {
    var by = {}; list.forEach(function (f) { by[f.id] = f; });
    function path(f) { var p = [f.name], g = f, n = 0; while (g.parentId && g.parentId !== 'root' && by[g.parentId] && n++ < 8) { g = by[g.parentId]; p.unshift(g.name); } return p.join(' / '); }
    return '<option value="root">Beranda (folder utama)</option>' +
      list.map(function (f) { return { id: f.id, p: path(f) }; }).sort(function (a, b) { return a.p.localeCompare(b.p); })
        .map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.p) + '</option>'; }).join('');
  }

  var DEST = {
    dl: function (blob, name) {
      if (native()) {
        return b64(blob).then(function (data) { return plug().saveFile({ name: name, mime: blob.type || 'application/octet-stream', data: data }); })
          .then(function (r) { toast('Tersimpan di ' + ((r && r.where) || 'folder Download') + ': ' + name); return true; });
      }
      var u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = name; a.setAttribute('data-rx-pass', '1'); document.body.appendChild(a); origClick.call(a); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      toast('Mengunduh ' + name + '…'); return Promise.resolve(true);
    },
    pick: function (blob, name) {
      if (native()) {
        return b64(blob).then(function (data) { return plug().saveAs({ name: name, mime: blob.type || 'application/octet-stream', data: data }); })
          .then(function (r) { if (r && r.cancelled) { toast('Penyimpanan dibatalkan.'); return false; } toast('Tersimpan di ' + ((r && r.where) || 'folder pilihan Anda') + ': ' + name); return true; });
      }
      var ext = (name.match(/\.[A-Za-z0-9]{2,5}$/) || [''])[0], types = [];
      if (ext && blob.type) { var acc = {}; acc[blob.type] = [ext]; types = [{ description: 'File', accept: acc }]; }
      return window.showSaveFilePicker({ suggestedName: name, types: types }).then(function (h) {
        return h.createWritable().then(function (w) { return w.write(blob).then(function () { return w.close(); }); }).then(function () { toast('Tersimpan: ' + (h.name || name)); return true; });
      }).catch(function (e) { if (e && e.name === 'AbortError') { toast('Penyimpanan dibatalkan.'); return false; } throw e; });
    },
    cloud: function (blob, name, fid) {
      return window.RT.cloudApi.put(new File([blob], name, { type: blob.type || 'application/octet-stream' }), fid)
        .then(function () { toast('Tersimpan di Rixalys Cloud: ' + name); return true; });
    }
  };

  function ensureCloud() {
    var RT = window.RT; if (!RT) return Promise.reject(new Error('Cloud belum siap'));
    if (!RT.cloudApi && RT.buildPage) { try { RT.buildPage('cloud'); } catch (e) { } }
    if (!RT.cloudApi) return Promise.reject(new Error('Cloud belum siap'));
    return RT.cloudApi.ready().then(function () { return RT.cloudApi; });
  }

  /* ---------- dialog ---------- */
  function ask(blob, name) {
    return new Promise(function (resolve) {
      style();
      var nat = native();
      var opts = [{ k: 'dl', ic: 'fa-download', t: nat ? 'Folder Download' : 'Unduhan browser', d: nat ? 'Simpan cepat di folder Download perangkat' : 'Folder unduhan bawaan browser' }];
      if (nat || canPicker()) opts.push({ k: 'pick', ic: 'fa-folder-open', t: nat ? 'Pilih folder lain…' : 'Pilih lokasi…', d: nat ? 'Pilih sendiri folder di penyimpanan perangkat' : 'Pilih folder & nama file di komputer' });
      if (window.RT && (RT.cloudApi || RT.buildPage)) opts.push({ k: 'cloud', ic: 'fa-cloud', t: 'Rixalys Cloud', d: 'Simpan ke folder di akun Anda' });
      var last = ''; try { last = localStorage.getItem(KEY) || ''; } catch (e) { }
      var cur = opts.some(function (o) { return o.k === last; }) ? last : opts[0].k;

      var back = document.createElement('div'); back.className = 'rxs-back'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true');
      back.innerHTML = '<div class="rxs-card"><h3 class="rxs-h"><i class="fas fa-floppy-disk"></i>Simpan file ke…</h3>' +
        '<div class="rxs-file"><div class="rxs-fi"><i class="fas ' + icon(name) + '"></i></div><div class="rxs-fn"><input type="text" value="' + esc(name) + '" maxlength="120" aria-label="Nama file" autocomplete="off"><small>' + fmt(blob.size) + '</small></div></div>' +
        '<div class="rxs-lab">Letakkan di</div>' +
        opts.map(function (o) {
          return '<button type="button" class="rxs-opt" data-k="' + o.k + '"><span class="ic"><i class="fas ' + o.ic + '"></i></span><span><b>' + o.t + '</b><small>' + o.d + '</small></span><span class="tk"></span></button>' +
            (o.k === 'cloud' ? '<div class="rxs-sel"><select id="rxs-fold" aria-label="Folder Cloud"><option>Memuat folder…</option></select><small id="rxs-cnote"></small></div>' : '');
        }).join('') +
        '<div class="rxs-row"><button type="button" class="rxs-no">Batal</button><button type="button" class="rxs-yes">Simpan</button></div></div>';

      var nameIn = back.querySelector('input'), yes = back.querySelector('.rxs-yes'), sel = back.querySelector('#rxs-fold');
      var cloudReady = false;
      function mark() { back.querySelectorAll('.rxs-opt').forEach(function (b) { b.classList.toggle('on', b.dataset.k === cur); }); if (cur === 'cloud') loadCloud(); }
      function loadCloud() {
        if (cloudReady || !sel) return;
        ensureCloud().then(function (api) {
          cloudReady = true; sel.innerHTML = folderOptions(api.folders());
          var n = back.querySelector('#rxs-cnote'); if (n) n.textContent = api.mode() === 'cloud' ? 'Tersimpan di server, bisa dibuka dari perangkat lain.' : 'Mode lokal: tersimpan di perangkat ini (masuk akun agar tersinkron).';
        }).catch(function (e) { sel.innerHTML = '<option value="root">Beranda</option>'; var n = back.querySelector('#rxs-cnote'); if (n) n.textContent = 'Cloud belum siap: ' + (e && e.message || e); });
      }
      function close(v) { back.remove(); document.removeEventListener('keydown', onKey); open = false; resolve(v); }
      function onKey(e) { if (e.key === 'Escape') close(null); }
      back.addEventListener('click', function (e) { if (e.target === back) close(null); });
      back.querySelectorAll('.rxs-opt').forEach(function (b) { b.onclick = function () { cur = b.dataset.k; mark(); }; });
      back.querySelector('.rxs-no').onclick = function () { close(null); };
      yes.onclick = function () {
        if (cur === 'cloud' && !cloudReady) { toast('Tunggu daftar folder Cloud selesai dimuat.'); return; }
        try { localStorage.setItem(KEY, cur); } catch (e) { }
        close({ dest: cur, name: cleanName(nameIn.value, blob), folder: sel && cur === 'cloud' ? sel.value : 'root' });
      };
      document.addEventListener('keydown', onKey);
      (document.fullscreenElement || document.webkitFullscreenElement || document.body).appendChild(back);
      mark();
    });
  }

  /* ---------- API ---------- */
  function save(blob, name) {
    if (open) return Promise.resolve(false);
    open = true; name = cleanName(name, blob);
    return ask(blob, name).then(function (c) {
      if (!c) return false;
      return DEST[c.dest](blob, c.name, c.folder).catch(function (e) {
        toast('Gagal menyimpan: ' + ((e && (e.message || e.errorMessage)) || e));
        return false;
      });
    });
  }
  window.RxSave = { save: save };

  /* ---------- cegat semua <a download> ---------- */
  function want(a) {
    return !!(a && a.hasAttribute && a.hasAttribute('download') && !a.hasAttribute('data-rx-pass') && /^(blob:|data:|https?:)/i.test(a.href || ''));
  }
  function intercept(a) {
    var href = a.href, name = a.getAttribute('download') || (href.split('?')[0].split('/').pop() || 'file');
    fetch(href).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }).then(function (blob) {
      return save(blob, name);
    }).catch(function () {
      /* tautan luar tanpa CORS: tidak bisa dibaca -> cara bawaan */
      if (native()) { window.open(href, '_blank'); return; }
      a.setAttribute('data-rx-pass', '1'); origClick.call(a);
    });
  }
  HTMLAnchorElement.prototype.click = function () {
    if (want(this)) { intercept(this); return; }
    return origClick.apply(this, arguments);
  };
  addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[download]');
    if (a && want(a)) { e.preventDefault(); e.stopImmediatePropagation(); intercept(a); }
  }, true);
})();
