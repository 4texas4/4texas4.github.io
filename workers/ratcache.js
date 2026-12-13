/*
 * ratcache — free edge cache in front of the gdstudio music API.
 *
 * Point music.html's  API  constant at this worker's URL and nothing else changes:
 * the worker transparently proxies  ?types=search|url|pic|lyric  to gdstudio and
 * caches the responses on Cloudflare's edge (Cache API — free, auto-evicting).
 *
 * For audio: when a  types=url  response is resolved, the stream link is rewritten
 * to  <worker>/a?u=<encoded-stream-url>  so playback streams through the worker and
 * the audio bytes get cached at the edge too. First play warms the cache; later
 * plays (yours or any visitor's) are served from cache until it evicts.
 *
 * Nothing is stored permanently and there is no R2/KV bill — the Cache API is free
 * and entries fall out on their own, which is the behaviour you asked for.
 */

const UPSTREAM = 'https://music-api.gdstudio.xyz/api.php';
const UA  = 'Mozilla/5.0';
const REF = 'https://music.gdstudio.xyz/';

// how long each kind of thing may live in the edge cache (seconds)
const TTL = {
  search: 86400,      // 1 day
  pic:    2592000,    // 30 days
  lyric:  2592000,    // 30 days
  url:    1800,       // 30 min (resolved link is short-lived; audio bytes live under /a)
  audio:  2592000     // 30 days
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,HEAD,OPTIONS',
  'Access-Control-Allow-Headers': '*'
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });

    // ---- audio proxy + cache: /a?u=<encoded stream url> ----
    if (url.pathname === '/a') {
      const target = url.searchParams.get('u');
      if (!target) return new Response('missing u', { status: 400, headers: CORS });

      const cache = caches.default;
      const key = new Request(url.toString(), { method: 'GET' });
      const hit = await cache.match(key);
      if (hit) return hit;

      let up;
      try {
        up = await fetch(decodeURIComponent(target), { headers: { 'User-Agent': UA, 'Referer': REF } });
      } catch (e) {
        return new Response('upstream error', { status: 502, headers: CORS });
      }
      if (!up.ok) return new Response('upstream ' + up.status, { status: up.status, headers: CORS });

      const h = new Headers(up.headers);
      for (const k in CORS) h.set(k, CORS[k]);
      h.set('Cache-Control', 'public, max-age=' + TTL.audio);
      h.delete('set-cookie');
      const resp = new Response(up.body, { status: 200, headers: h });
      ctx.waitUntil(cache.put(key, resp.clone()));
      return resp;
    }

    // ---- API proxy + cache: everything else passes through to gdstudio ----
    const types = url.searchParams.get('types') || '';
    const upstreamUrl = UPSTREAM + url.search;
    const cache = caches.default;
    const key = new Request(upstreamUrl, { method: 'GET' });

    const cached = await cache.match(key);
    if (cached) return cached;

    let up;
    try {
      up = await fetch(upstreamUrl, { headers: { 'User-Agent': UA, 'Referer': REF } });
    } catch (e) {
      return new Response(JSON.stringify({ error: 'upstream' }), { status: 502, headers: { 'Content-Type': 'application/json', ...CORS } });
    }

    const ttl = TTL[types] || 3600;
    let resp;

    if (types === 'url') {
      let text = await up.text();
      try {
        const j = JSON.parse(text);
        if (j && j.url) { j.url = url.origin + '/a?u=' + encodeURIComponent(j.url); text = JSON.stringify(j); }
      } catch (e) {}
      resp = new Response(text, {
        status: up.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + ttl, ...CORS }
      });
    } else {
      const h = new Headers(up.headers);
      for (const k in CORS) h.set(k, CORS[k]);
      h.set('Cache-Control', 'public, max-age=' + ttl);
      h.delete('set-cookie');
      resp = new Response(up.body, { status: up.status, headers: h });
    }

    if (up.ok) ctx.waitUntil(cache.put(key, resp.clone()));
    return resp;
  }
};
