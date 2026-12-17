// Kirim Response (Fetch API) ke respons Node. Audio dialirkan potongan demi potongan (streaming) supaya byte pertama
// langsung sampai ke pemutar, tanpa menunggu seluruh potongan selesai ditampung di memori fungsi.
// Respons lain tetap ditampung penuh seperti sebelumnya.
const drained = res => new Promise(ok => {
  const done = () => { res.off('drain', done); res.off('close', done); ok(); };
  res.on('drain', done); res.on('close', done);
});

export async function sendResponse(req, res, response, baseHeaders = {}) {
  const headers = { ...baseHeaders };
  response.headers.forEach((v, k) => { headers[k] = v; });
  res.statusCode = response.status;
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  const ct = response.headers.get('content-type') || '';
  /* berkas audio/video/biner dan semua potongan 206 dialirkan (tidak ditampung: batas respons fungsi Vercel 4,5 MB) */
  if (response.body && req.method !== 'HEAD' && (/^(audio|video)\/|^application\/octet-stream/i.test(ct) || response.status === 206)) {
    const rd = response.body.getReader();
    let closed = false; res.once('close', () => { closed = true; rd.cancel().catch(() => { }); });
    if (res.flushHeaders) res.flushHeaders();
    try {
      for (;;) {
        const { done, value } = await rd.read();
        if (done || closed) break;
        if (!res.write(value)) await drained(res);
      }
    } catch (e) { res.destroy(e); return; } // sumber putus di tengah: putuskan sambungan agar pemutar otomatis mencoba lagi
    if (!closed) res.end();
    return;
  }
  res.end(Buffer.from(await response.arrayBuffer()));
}
