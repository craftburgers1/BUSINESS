// v62.35 — 🏷️ 머리글 이용권 배지(planBadge) · 💳 Play 결제가 실제로 열리는 앱(v3 내부 테스트)에서는 잠금이 꺼져 있어도 9,900원 버튼 · 셸 파일 목록 변화 없음
// v62.34 — 📤 원탭 친구 초대(공유 시트·링크만으로 둘 다 7일 · 환영 카드) · 💳 Google Play 결제(cockpit_lifetime_9900, TWA 안에서만) · 셸 파일 목록 변화 없음
// 가게콕핏 가계부 서비스 워커 (v59.5) — 오프라인 앱 셸 캐시.
// · 이 사이트의 화면·코드·아이콘(같은 출처 GET): 캐시에 있으면 바로 보여 주고, 뒤에서 서버에 "바뀌었나요?"를 물어 캐시를 새로 채운다(다음에 열 때 최신).
// · 화면 라이브러리(CDN의 버전 고정 파일)도 같은 방식 — 없으면 오프라인에서 화면이 안 그려진다.
// · Firestore·로그인·구글 API·광고 등 그 밖의 요청은 손대지 않는다(항상 네트워크, 절대 캐시 안 함).
// 배포할 때 VERSION 을 올리면 새 워커가 셸을 다시 받고 옛 캐시는 지운다.
const VERSION = 'v62.37'; // v62.37 — 📒 용돈기입장 모드는 계속 무료(soloInvite 잠금·14일 제외, 배지 「무료」) · v62.36 — 📊 지출 분석 스와이프 페이지(달력 다음 · 탭 · 가로 막대 · 품목 드릴다운, 2d.html)
// v62.34 — 원탭 초대·Play 결제(soloInvite.js)
// v62.33 — 🎟️ 초대코드·🎖️ 계급·사장님 코드·가게콕핏 9,900원 평생이용 버튼(안내만) · 잠금 스위치 기본 꺼짐(soloInvite.js 셸 추가)
// v62.32 — 📡 채널 연결 상태: 쿠팡·네이버 = 📧 이메일 연동(정상 🔵 이메일로 가져옴) · 수집 방식 배지 · AI 확인 프롬프트는 이메일 영수증(soloChannel.js·2d.html · 셸 파일 목록 변화 없음)
// v62.31 — AI 지침 v58: 쿠팡·네이버 쇼핑몰 로그인 없이 이메일 영수증으로 기록 · 계정 연결은 포스·배달앱만(ai-agent.txt·2d.html 내장 지침 · 셸 동작 변화 없음)
// v62.29 — AI 지침 v57: 메일 종류 오지선다 선택(① Gmail ② 네이버 ③ 다음·한메일 ④ 네이트 ⑤ 다른 메일) → 선택별 연결 분기(①·② 원탭 연결 카드, ③·④·⑤ 자동 전달 한 번 또는 결제 화면 사진) · 5단계 '앱 [내 정보]' 서비스명 명확화
// v62.28 — AI 지침 v56: 이메일 중심 쇼핑 수집 5단계(연결 카드 → 주 거래처 먼저 짚기 → 추가 거래처 인터뷰 → 들어갈 수 있는 곳은 구매내역 메일 받기 설정 → 막힌 곳은 한 줄 안내) · AI에 익숙하지 않은 사장님 기준 생활어
// v62.27: 📡 채널 연결 상태 3색 신호등(soloChannel.js 셸 추가 · 장부 자동 반영) · AI 지침 v55
// v62.26: 첫 화면(index.html) 제목 3줄(완전자동 딸깍 / 가계부, 근태앱 / 가게콕핏) · 히어로에 「근태앱 바로가기」 버튼
// v62.25: 서랍에 「알바관리」 카드(스티커 샵 다음 칸 · 근태관리 앱으로) · 첫 화면·사용설명서에 알바 관리 한 줄 · 약관 2026-12-15(제7조 노무·근태앱 면책, 제3조·처리방침 9번 보강)
// v62.24: 배달앱 연결의 장점을 사용설명서·채널 연결 상태에 한 줄씩 · AI 지침 v54
// v62.21: AI 지침 v52 · 이메일 우선 쇼핑몰 추적(이메일 연결 → 구매내역 확인 → 선택 질문) · ＋ 입력하기 2버튼(🤖 AI 시키기 → 피클 스토어 · ✍️ 직접 입력)
// v62.20: 첫 화면 히어로 버튼 묶음을 4대 포인트 카드 위로 · 카드에 「지나간 기간 내역 불러오기」 안내 1줄
// v62.17: 첫 화면(index.html) 히어로 중복 제거(로크업·노란 알약 삭제)·본문 3줄로 축약·보조 버튼 한 단계 가볍게
// v62.16: 첫 화면(index.html) 히어로 문구 교체 — 「실시간으로 변하는 물가. 가계부 작성을 미루면 안 됩니다」 / 「완전자동 딸깍 가계부, 가게콕핏」
// v62.15: 피클 설치 확인 화면 제목의 금색 포커스 테두리 제거(페이퍼 테마 :focus-visible 보다 센 규칙)
// v62.14: 진입 — 웹·홈 화면 앱·TWA 모두 소개(index.html)부터(예외: ?by=pickle · # 로그인 복귀 · 로그인 진행 중 · 이 탭에서 이미 입장(soloStart) · 앱 안 이동 · ?guide=1) · 「무료로 가게콕핏 시작하기」 → 여는 화면 뒤 「피클 AI 설치하셨나요?」(한 글자씩 등장) → 바로 입장 / Google Play·App Store 선택
const SHELL = 'gagecockpit-shell-' + VERSION, LIB = 'gagecockpit-lib-' + VERSION;
const PRECACHE = ['./', 'index.html', '2d.html', '3d.html', 'privacy.html', 'account-delete.html', 'manifest.json',
  'soloAuth.js', 'soloBoard.js', 'soloBook.js', 'soloHolidays.js', 'soloI18n.js', 'soloI18n.en.js', 'soloI18n.ja.js',
  'soloInstall.js', 'soloLegal.js', 'soloTour.js', 'soloPickle.js', 'soloStretch.js', 'soloStickers.js', 'soloTheme.js', 'soloCal.js', 'soloSearch.js', 'soloChannel.js', 'soloInvite.js', 'ai-agent.txt',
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
