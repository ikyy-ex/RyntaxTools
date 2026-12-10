// Ganti popup alert() bawaan dengan popup bergaya RyntaxTools.
// Catatan: tidak seperti alert() asli, kode setelah alert() langsung berjalan.
(function () {
  var queue = [], open = false;

  function el(tag, css, text) {
    var n = document.createElement(tag);
    n.style.cssText = css;
    if (text) n.textContent = text;
    return n;
  }

  function show() {
    if (open || !queue.length) return;
    open = true;

    var back = el('div', "position:fixed;inset:0;z-index:2147483647;display:flex;padding:16px;overflow:auto;background:rgba(16,20,23,.72);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font-family:Outfit,system-ui,sans-serif");
    var box = el('div', 'box-sizing:border-box;width:100%;max-width:360px;margin:auto;text-align:center;color:#fff;background:linear-gradient(180deg,#24272b,#191d20);border:1px solid rgba(163,167,172,.45);border-radius:22px;box-shadow:0 20px 50px rgba(0,0,0,.5);padding:20px');
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Info');

    var ring = el('div', 'width:50px;height:50px;margin:0 auto 12px;display:flex;align-items:center;justify-content:center;border-radius:50%;background:#303235;box-shadow:0 0 0 5px rgba(158,162,167,.1)');
    var icon = el('div', 'width:22px;height:22px;border-radius:50%;background:#9ea2a7;color:#212528;font:800 15px/22px Georgia,serif', 'i');
    ring.appendChild(icon);

    var title = el('div', 'font-size:17px;font-weight:700;margin-bottom:8px', 'Info');
    var msg = el('div', 'font-size:14px;line-height:1.5;color:#d4d6d9;margin-bottom:18px;white-space:pre-wrap;overflow-wrap:anywhere', queue.shift());
    var ok = el('button', 'display:block;width:100%;border:0;border-radius:14px;padding:13px;background:linear-gradient(90deg,#7f8388,#73777d);color:#fff;font:inherit;font-size:15px;font-weight:700;box-shadow:0 8px 20px rgba(108,112,118,.35);cursor:pointer', 'Mengerti');
    ok.type = 'button';
    ok.onclick = function () {
      back.remove();
      open = false;
      show();
    };

    box.append(ring, title, msg, ok);
    back.appendChild(box);
    document.body.appendChild(back);
    ok.focus();
  }

  window.alert = function (text) {
    queue.push(String(text));
    if (document.body) show();
    else document.addEventListener('DOMContentLoaded', show, { once: true });
  };
})();
