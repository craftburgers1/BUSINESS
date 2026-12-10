// 가게콕핏 가계부 서비스 워커 (v59.5) — 오프라인 앱 셸 캐시.
// · 이 사이트의 화면·코드·아이콘(같은 출처 GET): 캐시에 있으면 바로 보여 주고, 뒤에서 서버에 "바뀌었나요?"를 물어 캐시를 새로 채운다(다음에 열 때 최신).
// · 화면 라이브러리(CDN의 버전 고정 파일)도 같은 방식 — 없으면 오프라인에서 화면이 안 그려진다.
// · Firestore·로그인·구글 API·광고 등 그 밖의 요청은 손대지 않는다(항상 네트워크, 절대 캐시 안 함).
// 배포할 때 VERSION 을 올리면 새 워커가 셸을 다시 받고 옛 캐시는 지운다.
const VERSION = 'v62.4'; // v62.4: AI 지침 v50 — 처음 보는 AI(뮤즈·챗GPT·클로드)도 사장님을 리드해 로그인 유도·기입·진단까지 진행하는 지침으로 전면 교체, 앱 안 「AI 지침 통째로 복사」 버튼(2D·3D) · 이전 v62.3.1: 2D 여는 화면·바닥글 버전 표시를 APP_VERSION 하나로 · v62.3: 게시판 맨 위 관리자용 「사진 저장소 상태」 카드 제거 · 아이폰(iOS Safari) 맞춤 — 옆으로 넘기기 4종 터치·손가락 따라오기, 날짜 창 아래 시트·키보드 위로, 입력칸 16px(자동 확대 없앰), 글씨 13px↑·버튼 44px↑, viewport-fit=cover·safe-area, :has() 제거, dvh · 이전 v62.2: v62.2: 공지 글 '운영자 운영자' 중복 배지 없앰 · 이전 v62.1: 게시판 📢 공지 분류(운영자만 작성·'운영자' 배지·목록 맨 위 고정·공지 N건 요약 줄), 관리자 이메일 목록 soloAuth.js SOLO_ADMIN_EMAILS 로 통일(craftburgers@gmail.com 추가) · 이전 v62.0.1: 3D 영수증 보기 긴 메모 줄바꿈(가로 스크롤 없앰) · v62.0: 달력 날짜 상세 내역 옆 🧾 영수증 썸네일(크게 보기) · 🛒 산 내용 바로가기(ledger link/linkLabel) · 직접 입력 구매 링크 칸 · 2D ⋯ 기존 내역에 영수증·링크 붙이기 · 이전 v61.7: 설치형에서도 「앱 설명」이 열리게(index.html?guide=1), 소개 페이지 #pricing 표 → 폰에서 세로 카드 · 이전 v61.6: 지난달 고정비 복사 시 원래 날짜(일) 유지 · 이전 v61.5: v61.5: AI 지침 v47 — 식자재 단가 모니터링·메뉴 적정가격 솔루션, 홈 「앱 설명」 버튼(소개 페이지), 소개 페이지 #pricing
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
