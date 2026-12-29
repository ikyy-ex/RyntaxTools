/* RIXALYS — teks di aplikasi tidak bisa dipilih/disalin. Pengecualian: kolom ketik (input/textarea yang bisa diedit)
   dan USERNAME: cukup ditekan satu kali, username langsung tersalin otomatis.
   Tandai elemen username dengan atribut data-copy-user="namauser". Teks "@namauser" yang berdiri sendiri juga otomatis berfungsi. */
(function () {
  'use strict';
  if (window.RxNoCopy) return;
  const CSS = 'html,html *{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important}' +
    'input:not([readonly]):not([disabled]),textarea:not([readonly]):not([disabled]),[contenteditable="true"],[contenteditable="true"] *{-webkit-user-select:text!important;user-select:text!important}' +
    '[data-copy-user],.rx-cu{cursor:pointer;-webkit-tap-highlight-color:rgba(255,255,255,.12)}' +
    '#rx-cu-toast{position:fixed;left:50%;bottom:calc(86px + env(safe-area-inset-bottom,0px));transform:translate(-50%,12px);max-width:86vw;padding:10px 16px;border-radius:99px;background:rgba(28,31,35,.96);color:#f1f2f3;border:1px solid rgba(255,255,255,.16);font:600 13px/1.2 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.5);opacity:0;pointer-events:none;z-index:2147483647;transition:opacity .18s,transform .18s;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#rx-cu-toast.on{opacity:1;transform:translate(-50%,0)}';
  const st = document.createElement('style'); st.id = 'rx-nocopy-css'; st.textContent = CSS;
  (document.head || document.documentElement).appendChild(st);

  const editable = el => !!(el && el.nodeType === 1 && ((/^(INPUT|TEXTAREA)$/.test(el.tagName) && !el.readOnly && !el.disabled) || el.isContentEditable));
  const pathOf = e => (e.composedPath ? e.composedPath() : [e.target]).filter(n => n && n.nodeType === 1);
  const inEditable = e => pathOf(e).some(editable);

  /* blokir salin / potong / pilih / menu klik-kanan di luar kolom ketik */
  ['copy', 'cut'].forEach(n => document.addEventListener(n, e => { if (!inEditable(e)) { e.preventDefault(); if (e.clipboardData) { try { e.clipboardData.setData('text/plain', ''); } catch (x) { /* abaikan */ } } } }, true));
  document.addEventListener('selectstart', e => { if (!inEditable(e)) e.preventDefault(); }, true);
  document.addEventListener('contextmenu', e => { if (!inEditable(e)) e.preventDefault(); }, true);
  document.addEventListener('selectionchange', () => {
    const s = window.getSelection && window.getSelection(); if (!s || s.isCollapsed) return;
    const a = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
    if (a && !editable(a) && !(a.closest && a.closest('input,textarea'))) s.removeAllRanges();
  });

  let tt = 0;
  function toast(msg) {
    let t = document.getElementById('rx-cu-toast');
    if (!t) { t = document.createElement('div'); t.id = 'rx-cu-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 1600);
  }
  async function writeClip(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* cadangan */ }
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;-webkit-user-select:text;user-select:text';
      document.body.appendChild(ta); ta.focus(); ta.select(); ta.readOnly = false;
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  async function copyUser(raw) {
    const u = String(raw || '').replace(/^@/, '').trim(); if (!u) return false;
    const ok = await writeClip(u);
    try { navigator.vibrate && navigator.vibrate(12); } catch (e) { /* abaikan */ }
    toast(ok ? 'Username @' + u + ' tersalin' : 'Gagal menyalin username');
    return ok;
  }
  window.RxNoCopy = { copyUser, toast };

  /* tekan username → tersalin otomatis */
  const USER_RE = /^@[A-Za-z0-9_.]{2,32}$/;
  document.addEventListener('click', e => {
    const path = pathOf(e);
    const tag = path.find(n => n.hasAttribute && n.hasAttribute('data-copy-user'));
    if (tag) { e.stopPropagation(); e.preventDefault(); copyUser(tag.getAttribute('data-copy-user')); return; }
    const el = path[0];
    if (el && !el.children.length && USER_RE.test((el.textContent || '').trim()) && !/^(INPUT|TEXTAREA|SCRIPT|STYLE)$/.test(el.tagName)) { el.classList.add('rx-cu'); copyUser(el.textContent); }
  }, true);
})();
