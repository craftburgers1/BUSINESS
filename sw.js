// 가게콕핏 가계부 서비스 워커 (v59.5) — 오프라인 앱 셸 캐시.
// · 이 사이트의 화면·코드·아이콘(같은 출처 GET): 캐시에 있으면 바로 보여 주고, 뒤에서 서버에 "바뀌었나요?"를 물어 캐시를 새로 채운다(다음에 열 때 최신).
// · 화면 라이브러리(CDN의 버전 고정 파일)도 같은 방식 — 없으면 오프라인에서 화면이 안 그려진다.
// · Firestore·로그인·구글 API·광고 등 그 밖의 요청은 손대지 않는다(항상 네트워크, 절대 캐시 안 함).
// 배포할 때 VERSION 을 올리면 새 워커가 셸을 다시 받고 옛 캐시는 지운다.
const VERSION = 'v62.13'; // v62.13: 끌어내리기 서랍 — 화면 위쪽 45% 제한 삭제(어디서 시작해도 됨) · 페이지와 손가락 아래 스크롤 칸이 모두 맨 위일 때만 · 아래로 움직이기 시작한 첫 touchmove 부터 막아 브라우저가 스크롤로 가져가지 않게(달력 외 화면이 덜 부드럽던 원인) · 이전 v62.12: ＋입력하기 「피클 AI 에이전트에 일 시키기」(navigator.share) · 📡 채널 연결 상태 페이지(첫 화면→달력→채널→전체 메뉴) · 오른쪽 페이지 넘김 막대 · 모든 화면 끌어내리기 서랍(#v59Layer) · AI 우선 사용설명서 · AI 지침 v51(ai-agent.txt 프리캐시) · 이전 v62.11: 2D 첫 화면 ↔ 전체 메뉴 옆으로 넘기기를 손가락 1:1 · 놓으면 이어서 미끄러짐(soloCal.swipe 다시 씀 · 3D 달력 밀어 닫기도 같은 곡선) · 이전 v62.10: 앱(TWA) 구글 로그인을 id_token 직접 리다이렉트 → signInWithCredential 로(Firebase signInWithRedirect 대신 · 다른 브라우저로 가라는 안내 삭제 · 웹은 팝업 유지, 막히면 같은 방식) · 이전 v62.9: 첫 방문 코치마크 튜토리얼(soloTour.js · 설정 「튜토리얼 다시 보기」 · 3D 안내 카드) · 이전 v62.8: 안드로이드 앱 로그인 무한 반복 수정(앱은 페이지 이동 로그인만·시작 시 항상 결과 마무리·인증 확정 전 '로그인 확인 중…')·로그인 안 된 앱은 소개 화면부터 · 이전 v62.7: 홈 「어제 매출 확인」·게시판 네이버 카페형(고정 분류 탭·📌 공지 고정·한 줄 목록·검색/정렬·조회수·사진 격자·답글) · 이전 v62.6: 2D·3D 같은 기준·월말 예상 변동비·지난달 같은 기간 대비·지출 대분류 합계 · 이전 v62.5: 오늘까지 실적/예정 분리·월말 예상·내역 수정·지출 분석 카테고리 합계·오늘 매출 확인·(지난달 복사) 표시 정리 · 이전 v62.4: AI 지침 v50
const SHELL = 'gagecockpit-shell-' + VERSION, LIB = 'gagecockpit-lib-' + VERSION;
const PRECACHE = ['./', 'index.html', '2d.html', '3d.html', 'privacy.html', 'account-delete.html', 'manifest.json',
  'soloAuth.js', 'soloBoard.js', 'soloBook.js', 'soloHolidays.js', 'soloI18n.js', 'soloI18n.en.js', 'soloI18n.ja.js',
  'soloInstall.js', 'soloLegal.js', 'soloTour.js', 'soloPickle.js', 'soloStretch.js', 'soloStickers.js', 'soloTheme.js', 'soloCal.js', 'soloSearch.js', 'ai-agent.txt',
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
