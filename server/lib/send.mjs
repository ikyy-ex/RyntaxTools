// Kirim Response (Fetch API) ke respons Node. Audio dialirkan potongan demi potongan (streaming) supaya byte pertama
// langsung sampai ke pemutar, tanpa menunggu seluruh potongan selesai ditampung di memori fungsi.
// Respons lain tetap ditampung penuh seperti sebelumnya.
const gone = res => new Promise(ok => res.once('close', ok));

export async function sendResponse(req, res, response, baseHeaders = {}) {
  const headers = { ...baseHeaders };
  response.headers.forEach((v, k) => { headers[k] = v; });
  res.statusCode = response.status;
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  const ct = response.headers.get('content-type') || '';
  if (response.body && req.method !== 'HEAD' && /^audio\//i.test(ct)) {
    const rd = response.body.getReader();
    let closed = false; res.once('close', () => { closed = true; rd.cancel().catch(() => { }); });
    if (res.flushHeaders) res.flushHeaders();
    try {
      for (;;) {
        const { done, value } = await rd.read();
        if (done || closed) break;
        if (!res.write(value)) await Promise.race([new Promise(ok => res.once('drain', ok)), gone(res)]);
      }
    } catch (e) { res.destroy(e); return; } // sumber putus di tengah: putuskan sambungan agar pemutar otomatis mencoba lagi
    if (!closed) res.end();
    return;
  }
  res.end(Buffer.from(await response.arrayBuffer()));
}
