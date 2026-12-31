// The only code that runs on the host, and only for /vid/*: it answers requests for a piece of a film. Safari plays no film without that, and Cloudflare's
// file hosting always sends the whole file. It keeps nothing, logs nothing and knows no other address. Hosts that answer "Range" requests don't need it.
export default {
  async fetch(request, env) {
    const whole = await env.ASSETS.fetch(new Request(request.url, { method: request.method })), ask = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? ''), type = whole.headers.get('content-type') ?? '';
    if (whole.status !== 200 || !type.startsWith('video/')) return whole;
    const headers = new Headers({ 'content-type': type, 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff', etag: whole.headers.get('etag') ?? '' });
    if (request.method !== 'GET' || !ask || !(ask[1] || ask[2])) { if (whole.headers.has('content-length')) headers.set('content-length', whole.headers.get('content-length')); return new Response(request.method === 'HEAD' ? null : whole.body, { headers }); }
    const film = await whole.arrayBuffer(), size = film.byteLength, from = ask[1] ? +ask[1] : Math.max(0, size - +ask[2]), to = Math.min(size - 1, ask[1] && ask[2] ? +ask[2] : size - 1);
    if (from > to) { headers.set('content-range', `bytes */${size}`); return new Response(null, { status: 416, headers }); }
    headers.set('content-range', `bytes ${from}-${to}/${size}`); return new Response(film.slice(from, to + 1), { status: 206, headers });
  },
};
