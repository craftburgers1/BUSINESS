// 가게콕핏 옛 주소(/BUSINESS/) 정리용 서비스 워커 — 새 주소 https://craftburgers1.github.io/gagecockpit/ 로 넘긴다.
// 옛 워커(v62.37 까지)는 'gagecockpit-' 캐시에서 옛 화면을 먼저 보여 줬다. 이 워커는 브라우저의 업데이트 확인으로 들어와
// 곧바로 자리를 넘겨받고(skipWaiting) → 옛 캐시 삭제 → 열린 창을 새 주소로 이동 → 자기 등록을 해제한다.
// 창 이동이 안 돼도 캐시가 지워졌으니 다음 새로고침에는 네트워크의 리다이렉트 HTML(index·2d·3d)이 뜬다.
const VERSION = 'v64.11-moved';
const NEW = 'https://craftburgers1.github.io/gagecockpit/';

// /BUSINESS/ · index.html · 2d.html · 3d.html 만 새 주소로(privacy.html 등 나머지는 옛 주소 그대로 둔다). 쿼리·해시 유지
function moved(href) {
  let u; try { u = new URL(href); } catch (e) { return null; }
  const m = u.pathname.match(/^\/BUSINESS\/(index\.html|2d\.html|3d\.html)?$/i);
  if (!m) return null;
  const page = m[1] && !/^index\.html$/i.test(m[1]) ? m[1].toLowerCase() : '';
  return NEW + page + u.search + u.hash;
}

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try { const keys = await caches.keys(); await Promise.all(keys.filter((k) => k.startsWith('gagecockpit-')).map((k) => caches.delete(k))); } catch (e) {}
    try { await self.clients.claim(); } catch (e) {}
    try {
      const list = await self.clients.matchAll({ type: 'window' });
      await Promise.all(list.map((c) => { const to = moved(c.url); return to && c.navigate ? c.navigate(to).catch(() => null) : null; }));
    } catch (e) {}
    try { await self.registration.unregister(); } catch (e) {}
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return; // 그 밖의 요청은 손대지 않음 = 네트워크 그대로(캐시 응답 없음)
  const to = moved(event.request.url);
  if (to) event.respondWith(Response.redirect(to, 302));
});
