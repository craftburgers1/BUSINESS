// 가게콕핏 가계부 서비스 워커 (v59.5) — 오프라인 앱 셸 캐시.
// · 이 사이트의 화면·코드·아이콘(같은 출처 GET): 캐시에 있으면 바로 보여 주고, 뒤에서 서버에 "바뀌었나요?"를 물어 캐시를 새로 채운다(다음에 열 때 최신).
// · 화면 라이브러리(CDN의 버전 고정 파일)도 같은 방식 — 없으면 오프라인에서 화면이 안 그려진다.
// · Firestore·로그인·구글 API·광고 등 그 밖의 요청은 손대지 않는다(항상 네트워크, 절대 캐시 안 함).
// 배포할 때 VERSION 을 올리면 새 워커가 셸을 다시 받고 옛 캐시는 지운다.
const VERSION = 'v61.4'; // v61.4: 3D 뒤로가기 전면 — 모든 창(시트·하위 화면·가구 패널·AI·꾸미기·스티커·꾸미기 모드·달력 서랍)을 한 스택으로, 맨 위부터 한 단계씩 · v61.3.1: 3D 달력 잔여 click 무장을 endDrag(탭으로 여는 자리)에서 직접 · v61.3: 3D 달력 터치 시 오늘 날짜 창이 같이 열리던 잔여 click 삼키기 · 3D 뒤로가기 날짜 창→달력→3D 가게(history 상태) · v61.2: 지출 항목 선택지에 ＋추가·－빼기(2D 드롭다운·3D 칩) · v61.1: 다이어리 ✎ 를 날짜 숫자 아래·크게 — 스티커 있는 날 '…'로 잘리던 문제 · v61: 날짜 창 피클 자동입력·직접 입력·다이어리(users/{uid}/diaries), 달력 ✎ · v60.1: 🛒 검색어 다듬기(첫 품목만·배송비/쿠폰/할인·중간 수량·구매처 접두 제거) · v60: 3D 화면 2D와 통일(soloTheme.js · soloCal.js 공용 모듈, soloStickers 어댑터) · 🛒 검색어 품목 이름(soloSearch.js) · v59.5: 앱 아이콘을 콕냥(고글 쓴 고양이)으로 교체 · v59.4: 부제 '스마트 가계부' 표기 · v59.3: 꾸미기 창 글꼴 '기본' 표시 줄바꿈·소개 테마 견본 정렬·영수증 문구 · v59.2: 기본 글꼴 둥근 귀여운체·소개에 꾸미기 섹션·식당 영수증 상세 기록 안내 · v59.1: 달력 주 수 맞춤·서랍 크기·서랍 페이퍼 색 · v59: 전체 메뉴 달력 풀화면·서랍, 게시판 페이퍼, 떨림 수정 (v58: soloStickers.js · 프리미엄 스티커 SVG 추가)
const SHELL = 'gagecockpit-shell-' + VERSION, LIB = 'gagecockpit-lib-' + VERSION;
const PRECACHE = ['./', 'index.html', '2d.html', '3d.html', 'privacy.html', 'account-delete.html', 'manifest.json',
  'soloAuth.js', 'soloBoard.js', 'soloBook.js', 'soloHolidays.js', 'soloI18n.js', 'soloI18n.en.js', 'soloI18n.ja.js',
  'soloInstall.js', 'soloLegal.js', 'soloPickle.js', 'soloStretch.js', 'soloStickers.js', 'soloTheme.js', 'soloCal.js', 'soloSearch.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-192.png', 'icons/icon-maskable-512.png',
  'icons/favicon-32.png', 'icons/apple-touch-icon-180.png', 'icons/mark-64.png'].concat(
  // v58: 프리미엄 스티커(직접 그린 SVG, 40개 · 모두 3KB 이하) — 오프라인에서도 붙인 스티커가 보이게
  ['cafe-cake', 'cafe-cherry', 'cafe-cookie', 'cafe-croissant', 'cafe-donut', 'cafe-flower', 'cafe-icecream', 'cafe-latte', 'cafe-macaron', 'cafe-pudding', 'cafe-strawberry', 'cafe-teapot', 'free-checkribbon', 'free-coffee', 'free-heart', 'free-sprout', 'gold-best', 'gold-coin', 'gold-crown', 'gold-gem', 'gold-laurel', 'gold-medal', 'gold-off', 'gold-open', 'gold-ribbon', 'gold-seal', 'gold-soldout', 'gold-wax', 'koknyang-coffee', 'koknyang-compass', 'koknyang-gauge', 'koknyang-love', 'koknyang-pilot', 'koknyang-plane', 'koknyang-sleepy', 'koknyang-smile', 'koknyang-star', 'koknyang-wings', 'koknyang-wink', 'koknyang-wow'].map((n) => 'stickers/premium/' + n + '.svg'));
const LIBS = ['https://cdn.tailwindcss.com', 'https://cdn.jsdelivr.net/', 'https://cdnjs.cloudflare.com/', 'https://unpkg.com/three@',
  'https://unpkg.com/xlsx@', 'https://cdn.sheetjs.com/', 'https://www.gstatic.com/firebasejs/', 'https://fonts.gstatic.com/'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // 하나가 실패해도 설치는 계속(그 파일은 처음 열 때 채워진다)
  event.waitUntil(caches.open(SHELL).then((c) => Promise.all(PRECACHE.map((u) =>
    fetch(u, { cache: 'reload' }).then((r) => (r.ok && !r.redirected ? c.put(u, r) : null)).catch(() => null)))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gagecockpit-') && k !== SHELL && k !== LIB).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  let url; try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin === self.location.origin) {
    if (url.pathname.endsWith('/sw.js')) return;
    // ?by=pickle·?mode=pro·?v=53 같은 꼬리표는 같은 파일이라 꼬리표 없는 주소로 보관
    const key = url.origin + url.pathname;
    const net = () => fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then((res) => (res.redirected ? fetch(req) : res)); // 옮겨진 응답은 페이지 이동에 못 써서 원래 방식으로(보관 안 함)
    event.respondWith(swr(event, SHELL, key, net, (res) => res.ok && !res.redirected && res.type === 'basic'));
    return;
  }
  if (LIBS.some((p) => req.url.startsWith(p))) {
    event.respondWith(swr(event, LIB, req, () => fetch(req), (res) => res.ok || res.type === 'opaque'));
  }
  // 그 밖(Firestore·googleapis·accounts.google.com·광고 등): respondWith 하지 않음 = 네트워크 그대로
});

// 캐시 먼저 + 뒤에서 새로 고침. 캐시에 없으면 네트워크를 기다린다.
function swr(event, name, key, net, keep) {
  return caches.open(name).then((c) => c.match(key).then((hit) => {
    const fresh = net().then((res) => { if (keep(res)) return c.put(key, res.clone()).then(() => res, () => res); return res; });
    if (hit) { event.waitUntil(fresh.catch(() => null)); return hit; }
    return fresh;
  }));
}
