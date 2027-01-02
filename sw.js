/* 恐竜レジ専用 PWA - 2027-01-02 */
const ROOT = new URL('./', self.registration.scope);
const INDEX = new URL('index.html', ROOT).href;
const PREFIX = 'dinosaur-pos:' + ROOT.href + ':';
const CACHE = PREFIX + '20270102-1';
const ASSETS = ['manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.add(new Request(INDEX, {cache:'reload'}));
    await Promise.allSettled(ASSETS.map(p => cache.add(new Request(new URL(p, ROOT), {cache:'reload'}))));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
// 表示したHTMLのハッシュを埋め込む。キャッシュは元のHTMLのみ保存する。
async function withSourceHash(response, main) {
  if (!main || !response || !response.ok || !/text\/html/i.test(response.headers.get('content-type') || '')) return response;
  try {
    const bytes = await response.clone().arrayBuffer();
    const html = new TextDecoder().decode(bytes);
    if (!/<\/head\s*>/i.test(html)) return response;
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
    const body = html.replace(/<\/head\s*>/i, '<meta name="dinosaur-pos-source-hash" content="' + hash + '"></head>');
    const headers = new Headers(response.headers);
    for (const name of ['content-length','content-encoding','etag','content-md5','digest']) headers.delete(name);
    return new Response(body, {status:response.status,statusText:response.statusText,headers});
  } catch (_) { return response; }
}
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== ROOT.origin) return;
  const main = url.pathname === ROOT.pathname || url.pathname === new URL(INDEX).pathname;
  const asset = ASSETS.some(p => url.pathname === new URL(p, ROOT).pathname);
  if (!main && !asset) return;
  // 更新確認リクエストはSWを介さず、キャッシュにも保存しない。
  if (main && url.searchParams.has("__dino_pos_update_check")) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = main ? INDEX : url.origin + url.pathname;
    try {
      const response = await fetch(request, {cache:'no-cache'});
      if (response.ok) await cache.put(key, response.clone());
      return withSourceHash(response, main);
    } catch (error) {
      const saved = await cache.match(key);
      if (saved) return withSourceHash(saved, main);
      throw error;
    }
  })());
});



