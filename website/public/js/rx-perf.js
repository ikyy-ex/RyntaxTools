/* RIXALYS — performa & stabilitas (tanpa mengubah tampilan atau fungsi).
   1. window.__rxKeepAlive : dipanggil APK sebelum WebView dijeda di latar belakang (true = jangan jeda: ada suara/video/mikrofon/koneksi langsung).
   2. window.__rxTrim      : dipanggil APK saat RAM sistem menipis -> melepas cache memori yang aman dibuang.
   3. Gambar: decoding async + lazy-load otomatis untuk <img> yang belum memuat (hemat RAM/CPU/data).
   4. fetch: GET ke /api/ yang gagal karena jaringan diulang 1x (sinyal HP sering putus-sambung). */
(function () {
  'use strict';
  if (window.__rxPerf) return; window.__rxPerf = true;
  var W = window, D = document;

  /* ---------- 1. pelacak aktivitas langsung (suara / mikrofon / panggilan) ---------- */
  var streams = [], pcs = [], ctxs = [];
  try {
    var md = navigator.mediaDevices;
    if (md && md.getUserMedia) {
      var gum = md.getUserMedia.bind(md);
      md.getUserMedia = function () {
        return gum.apply(null, arguments).then(function (s) { try { streams.push(s); } catch (e) { /* abaikan */ } return s; });
      };
    }
  } catch (e) { /* abaikan */ }
  try {
    var PC = W.RTCPeerConnection;
    if (PC) {
      var RxPC = class extends PC { constructor() { super(...arguments); pcs.push(this); } };
      W.RTCPeerConnection = RxPC; if (W.webkitRTCPeerConnection) W.webkitRTCPeerConnection = RxPC;
    }
  } catch (e) { /* abaikan */ }
  try {
    var AC = W.AudioContext;
    if (AC) {
      var RxAC = class extends AC { constructor() { super(...arguments); ctxs.push(this); } };
      W.AudioContext = RxAC; if (W.webkitAudioContext) W.webkitAudioContext = RxAC;
    }
  } catch (e) { /* abaikan */ }

  W.__rxKeepAlive = function () {
    var i, m = D.querySelectorAll('audio,video');
    try { if (typeof RM !== 'undefined' && RM._audio && !RM._audio.paused && !RM._audio.ended) return true; } catch (e) { /* belum siap */ }
    for (i = 0; i < m.length; i++) if (!m[i].paused && !m[i].ended && m[i].readyState > 2) return true;
    streams = streams.filter(function (s) { return s.getTracks().some(function (t) { return t.readyState === 'live'; }); });
    if (streams.length) return true;
    pcs = pcs.filter(function (p) { return p.connectionState !== 'closed' && p.signalingState !== 'closed'; });
    if (pcs.some(function (p) { return p.connectionState === 'connected' || p.connectionState === 'connecting'; })) return true;
    ctxs = ctxs.filter(function (c) { return c.state !== 'closed'; });
    if (ctxs.some(function (c) { return c.state === 'running'; })) return true;
    return false;
  };

  /* ---------- 2. RAM menipis ---------- */
  W.__rxTrim = function (level) {
    try { D.dispatchEvent(new CustomEvent('rx:trim', { detail: { level: level | 0 } })); } catch (e) { /* abaikan */ }
    try { /* video yang tidak sedang diputar tidak perlu menahan buffer */
      D.querySelectorAll('video').forEach(function (v) { if (v.paused) v.preload = 'none'; });
    } catch (e) { /* abaikan */ }
    try { if (W.rtSky && W.rtSky.stop) W.rtSky.stop(); } catch (e) { /* abaikan */ }
  };

  /* ---------- 3. gambar: decode async + lazy ---------- */
  var q = [], busy = false;
  var skip = function (im) {
    var s = im.getAttribute('src') || '';
    return !s || /^(data:|blob:)/.test(s) || im.hasAttribute('loading') || im.hasAttribute('data-eager') || /logo|splash|favicon/i.test(s) || (im.closest && im.closest('.gc-lb,#rx-splash,[data-eager]'));
  };
  var tune = function (im) {
    try {
      if (!im.hasAttribute('decoding')) im.decoding = 'async';
      if (!im.complete && !skip(im)) im.loading = 'lazy';
      if (!im.complete && W.__rxSkelImg && !(im.closest && im.closest('.gc-lb,#rx-splash,[data-eager]'))) W.__rxSkelImg(im);
    } catch (e) { /* abaikan */ }
  };
  var flush = function () {
    busy = false; var n = q.splice(0, q.length);
    n.forEach(function (el) {
      if (el.nodeType !== 1) return;
      if (el.tagName === 'IMG') tune(el);
      else if (el.querySelectorAll) el.querySelectorAll('img').forEach(tune);
    });
  };
  var schedule = function () { if (busy) return; busy = true; (W.requestIdleCallback || W.requestAnimationFrame).call(W, flush, { timeout: 400 }); };
  try {
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) { var a = list[i].addedNodes; for (var j = 0; j < a.length; j++) if (a[j].nodeType === 1) q.push(a[j]); }
      if (q.length) schedule();
    }).observe(D.documentElement, { childList: true, subtree: true });
  } catch (e) { /* abaikan */ }
  D.addEventListener('DOMContentLoaded', function () { D.querySelectorAll('img').forEach(tune); });

  /* ---------- 4. fetch: ulang 1x untuk GET /api/ yang gagal karena jaringan ---------- */
  try {
    var of = W.fetch;
    var apiGet = function (input, init) {
      try {
        var url = typeof input === 'string' ? input : (input && input.url) || '';
        var method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
        if (method !== 'GET') return false;
        var u = new URL(url, location.href);
        if (u.origin !== location.origin || u.pathname.indexOf('/api/') !== 0) return false;
        if (/music|audio|stream|upload|download|asset/i.test(u.pathname)) return false;
        var h = (init && init.headers) || (input && input.headers);
        if (h && (h.Range || h.range || (h.get && h.get('range')) || (h.has && h.has('range')))) return false;
        return true;
      } catch (e) { return false; }
    };
    W.fetch = function (input, init) {
      var p = of.apply(this, arguments);
      if (!apiGet(input, init)) return p;
      var self = this, args = arguments;
      return p.catch(function (err) {
        if (err && err.name === 'AbortError') throw err;
        if (init && init.signal && init.signal.aborted) throw err;
        return new Promise(function (r) { setTimeout(r, 700); }).then(function () { return of.apply(self, args); });
      });
    };
  } catch (e) { /* abaikan */ }
})();
