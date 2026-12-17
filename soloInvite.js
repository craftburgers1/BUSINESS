/* soloInvite.js — v62.33 🎟️ 초대코드 · 🎖️ 계급 · 잠금(게이트) 화면 (2D·3D 공용, 페이지 어댑터 방식)
 * 저장: users/{uid}/membership/main = { inviteCode, freeUntil(ms), lifetimeFree, lifetime, isMaster, paidRank, staffLifetime,
 *        usedCodes[], inviteCount, creditedRefs[], refSent, refCode, presidentGranted }
 *       inviteCodes/{KOK-XXXX} = { uid, at }        — 코드 주인 확인(겹치면 5~6자리)
 *       referrals/{새 사용자 uid} = { refCode, refUid, newUid, at } — 새 사용자가 자기 이름으로 1번만 만든다(남의 문서에 쓰지 않음)
 * 근태앱 이용권(staffLifetime)과 가게콕핏 9,900원 평생이용(lifetime)은 서로 다른 상품 — 절대 섞지 않는다.
 * 순수 계산(rankOf·applyCode·creditPatch …)은 화면 없이 node tools/invite-check.js 로 확인한다. */
(function (root) {
  'use strict';
  const PAYWALL_ENABLED = false; // 🔒 잠금 스위치 — Google Play 비공개 테스트 중에는 반드시 false (?testgate=1 은 스위치와 무관하게 미리보기)
  const DAY = 864e5, REF_DAYS = 7;
  // 인스타 월간 공용 무료 코드 — 다음 달 코드는 한 줄 추가. 한 계정에 코드마다 1번, 그 달(한국 시간)에만
  const FREE_CODES = [
    { code: 'COCKPIT2612', month: '2026-12', days: 14 }
  ];
  // 사장님 전용 코드 — 원문은 저장소에 두지 않는다. SHA-256(대문자·띄어쓰기 없앤 코드)
  const MASTER_HASH = 'e65d0ee86c22942da7b35d682ab5ca5c67cb2e88a24d3216fcca2048000a263d';
  const RANKS = [['훈련병', 0], ['이병', 1], ['일병', 2], ['상병', 3], ['병장', 5], ['하사', 7], ['중사', 10], ['상사', 13], ['소위', 16], ['중위', 20],
    ['대위', 25], ['소령', 30], ['중령', 36], ['대령', 42], ['준장', 50, '⭐'], ['소장', 65, '⭐⭐'], ['중장', 80, '⭐⭐⭐'], ['대장', 100, '⭐⭐⭐⭐'], ['대통령', 150, '🏆']];
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 0·O·1·I 없음
  const LINK = 'https://craftburgers1.github.io/BUSINESS/2d.html?ref=';
  const REF_RE = /^KOK-[A-Z2-9]{4,6}$/, PEND = 'soloPendingRef';
  const LIFETIME_PATCH = { lifetimeFree: true, lifetime: true, paidRank: '대통령' }; // 가게콕핏 9,900원 — 근태앱(staffLifetime)은 건드리지 않는다

  // ---------- 순수 계산 ----------
  const norm = s => String(s == null ? '' : s).toUpperCase().replace(/\s+/g, '');
  const kstMonth = now => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit' }).format(new Date(now)).slice(0, 7);
  function fmtDate(ms) { const p = {}; new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; }); return p.year + '년 ' + p.month + '월 ' + p.day + '일'; }
  const isFree = (m, now) => !!m && ((m.freeUntil || 0) > now || !!m.lifetimeFree || !!m.isMaster || !!m.lifetime);
  const gateNeeded = (m, now) => PAYWALL_ENABLED && !isFree(m, now);
  function rankOf(count, paidRank) {
    const n = Math.max(0, count | 0);
    let i = 0; RANKS.forEach((r, k) => { if (n >= r[1]) i = k; });
    if (paidRank) { const k = RANKS.findIndex(r => r[0] === paidRank); if (k > i) i = k; } // 9,900원 = 화면 계급만 바로 대통령(실제 inviteCount 는 그대로)
    const cur = RANKS[i], nx = RANKS[i + 1] || null;
    return { name: cur[0], stars: cur[2] || '', min: cur[1], next: nx && nx[0], left: nx ? nx[1] - n : 0, pct: nx ? Math.max(0, Math.min(100, Math.round((n - cur[1]) / (nx[1] - cur[1]) * 100))) : 100 };
  }
  function codeFromHex(hex, len) { let s = ''; for (let i = 0; i < len; i++) s += ALPHA[parseInt(hex.substr(i * 2, 2), 16) & 31]; return 'KOK-' + s; }
  const ext = (m, now, days) => Math.max((m && m.freeUntil) || 0, now) + days * DAY;
  // 코드 넣기 → { ok, msg, patch?, ref? }. masterOk = 해시가 맞았는지(비동기 계산은 부르는 쪽에서)
  function applyCode(m, raw, now, masterOk, myCode) {
    m = m || {}; const code = norm(raw);
    if (!code) return { ok: false, msg: '코드를 먼저 적어 주세요 🐾' };
    if (masterOk) {
      if (m.isMaster) return { ok: true, msg: '이미 사장님 전용 코드가 적용돼 있어요 👑' };
      return { ok: true, msg: '사장님 전용 코드가 확인됐어요 — 평생 무료예요 👑', patch: { isMaster: true, lifetimeFree: true, staffLifetime: true } };
    }
    if (REF_RE.test(code)) {
      if (code === myCode) return { ok: false, msg: '내 초대 코드는 친구에게 보내 주세요 — 친구가 넣으면 둘 다 7일씩 더 받아요 🎁' };
      if (m.refSent) return { ok: false, msg: '친구 초대 혜택은 이미 받으셨어요 — 이번엔 내 코드를 친구에게 보내 보세요' };
      return { ok: true, ref: code, msg: (m.usedCodes || []).length || m.isMaster ? '친구 코드를 받았어요 — 친구와 함께 7일씩 더 드릴게요 🎁' : '친구 코드를 받아 뒀어요 — 인스타 무료 코드를 넣으면 친구와 함께 7일씩 더 받아요' };
    }
    const f = FREE_CODES.find(c => c.code === code);
    if (!f) return { ok: false, msg: '앗, 맞는 코드를 찾지 못했어요 — 글자를 한 번만 더 확인해 주세요 🐾' };
    if (f.month !== kstMonth(now)) return { ok: false, msg: '이 코드는 지난달(또는 다음 달) 코드예요 — 인스타에 올라온 이번 달 코드를 넣어 주세요' };
    const used = m.usedCodes || [];
    if (used.indexOf(code) >= 0) return { ok: false, msg: '이 코드는 이미 받으셨어요 — 다음 달 새 코드를 기다려 주세요 🐾' };
    const until = ext(m, now, f.days);
    return { ok: true, msg: fmtDate(until) + '까지 무료로 쓰실 수 있어요 🎉', patch: { freeUntil: until, staffLifetime: true, usedCodes: used.concat(code) } };
  }
  // 초대받은 사람: 친구 코드 + 무료/사장님 코드를 마치면 1번, 7일
  const canSendRef = (m, pending, myCode) => !!m && !m.refSent && REF_RE.test(pending || '') && pending !== myCode && ((m.usedCodes || []).length > 0 || !!m.isMaster);
  const joinPatch = (m, code, now) => ({ refSent: true, refCode: code, freeUntil: ext(m, now, REF_DAYS) });
  // 초대한 사람: 내 코드로 들어온 referrals 중 아직 안 센 사람마다 +1명 · +7일. 나 자신·중복 제외. 대통령이 되면 평생 무료 1번
  function creditPatch(m, refs, uid, now) {
    m = m || {}; const done = (m.creditedRefs || []).slice(); let n = m.inviteCount || 0, fu = m.freeUntil || 0, add = 0;
    (refs || []).forEach(r => { if (!r || r.refCode !== m.inviteCode || !r.newUid || r.newUid === uid || done.indexOf(r.newUid) >= 0) return; done.push(r.newUid); n++; fu = Math.max(fu, now) + REF_DAYS * DAY; add++; });
    if (!add) return null;
    const p = { inviteCount: n, freeUntil: fu, creditedRefs: done };
    if (rankOf(n).name === '대통령' && !m.presidentGranted) { p.lifetimeFree = true; p.presidentGranted = true; }
    return p;
  }
  async function sha256(s) { const d = await root.crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.prototype.map.call(new Uint8Array(d), b => ('0' + b.toString(16)).slice(-2)).join(''); }

  const api = { PAYWALL_ENABLED, FREE_CODES, RANKS, LIFETIME_PATCH, norm, kstMonth, fmtDate, isFree, gateNeeded, rankOf, codeFromHex, applyCode, canSendRef, joinPatch, creditPatch, sha256, MASTER_HASH };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return; // node 확인용은 여기까지

  // ---------- 화면·저장 ----------
  const TEST = /[?&]testgate=1(&|$)/.test(location.search);
  let A = { user: () => null, demo: () => true, fb: () => null }, M = null, UID = '', MYCODE = '', loading = null;
  const st = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; };
  // ?ref=KOK-XXXX 로 들어오면 기억해 둔다(로그인·코드 입력을 마치면 친구 초대로 1번)
  try { const r = norm(new URLSearchParams(location.search).get('ref')); if (REF_RE.test(r)) st(PEND, r); } catch (e) {}
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const live = () => { try { const u = A.user(), F = A.fb(); return u && u.uid && !A.demo() && F ? { u, F } : null; } catch (e) { return null; } };
  const mref = (F, uid) => F.doc(F.db, 'users', uid, 'membership', 'main');
  async function save(F, uid, patch) { if (UID !== uid) return; Object.assign(M, patch); await F.setDoc(mref(F, uid), patch, { merge: true }); }

  // 내 코드 = UID 해시 4자리(겹치면 5·6자리). inviteCodes 에 내 이름으로 잡아야 저장 — 규칙이 아직 없으면 화면에만 보이고 다음에 다시 시도
  async function claim(F, uid) {
    const hex = await sha256(uid);
    for (let len = 4; len <= 6; len++) {
      const code = codeFromHex(hex, len), ref = F.doc(F.db, 'inviteCodes', code);
      if (len === 4) MYCODE = MYCODE || code;
      try { const s = await F.getDoc(ref); if (s.exists()) { if ((s.data() || {}).uid === uid) return code; continue; } await F.setDoc(ref, { uid, at: Date.now() }); return code; }
      catch (e) { console.warn('[초대] 코드 자리 잡기 실패(규칙 게시 전이면 정상)', e && e.code); return ''; }
    }
    return '';
  }
  async function sendRef(F, uid) {
    const pending = st(PEND); if (!canSendRef(M, pending, MYCODE)) return false;
    try {
      const mine = F.doc(F.db, 'referrals', uid), had = await F.getDoc(mine);
      if (!had.exists()) {
        const o = await F.getDoc(F.doc(F.db, 'inviteCodes', pending)), owner = o.exists() ? (o.data() || {}).uid : '';
        if (!owner || owner === uid) { st(PEND, null); return false; } // 없는 코드·내 코드
        await F.setDoc(mine, { refCode: pending, refUid: owner, newUid: uid, at: Date.now() });
      }
      await save(F, uid, joinPatch(M, (had.exists() && (had.data() || {}).refCode) || pending, Date.now())); st(PEND, null); return true;
    } catch (e) { console.warn('[초대] 친구 초대 기록 실패(규칙 게시 전이면 정상)', e && e.code); return false; }
  }
  async function credit(F, uid) {
    if (!M.inviteCode) return;
    try {
      const sn = await F.getDocs(F.query(F.collection(F.db, 'referrals'), F.where('refUid', '==', uid))), refs = [];
      sn.forEach(d => refs.push(d.data() || {}));
      const p = creditPatch(M, refs, uid, Date.now()); if (p) await save(F, uid, p);
    } catch (e) { console.warn('[초대] 초대 인원 확인 실패(규칙 게시 전이면 정상)', e && e.code); }
  }
  // 로그인 뒤(페이지가 부른다)·카드를 열 때: 멤버십 읽기 → 코드 만들기 → 초대 기록 → 게이트 판단
  function refresh() {
    const L = live();
    if (!L) { M = null; UID = ''; MYCODE = ''; paint(); return Promise.resolve(); }
    if (loading && UID === L.u.uid) return loading;
    const { u, F } = L; UID = u.uid; MYCODE = '';
    loading = (async () => {
      try { const s = await F.getDoc(mref(F, u.uid)); M = s.exists() ? (s.data() || {}) : {}; }
      catch (e) { console.warn('[초대] 멤버십 읽기 실패', e && e.code); M = null; return; }
      if (UID !== u.uid) return;
      if (M.inviteCode) MYCODE = M.inviteCode; else { const c = await claim(F, u.uid); if (c) { MYCODE = c; try { await save(F, u.uid, { inviteCode: c }); } catch (e) { console.warn('[초대] 코드 저장 실패', e && e.code); } } }
      await sendRef(F, u.uid); await credit(F, u.uid);
    })().finally(() => { if (!M) loading = null; paint(); if (M && gateNeeded(M, Date.now())) openGate(); }); // 읽기 실패면 다음에 다시
    return loading;
  }
  async function register(raw, out) {
    const L = live(), say = (t, ok) => { if (out) { out.textContent = t; out.dataset.ok = ok ? '1' : '0'; } };
    if (!L) return say('로그인한 뒤에 넣어 주세요 — 받은 혜택이 사장님 계정에 저장돼요 🐾', false);
    await refresh(); if (!M) return say('잠시 연결이 느려요 — 조금 뒤 다시 눌러 주세요', false);
    const r = applyCode(M, raw, Date.now(), (await sha256(norm(raw))) === MASTER_HASH, MYCODE);
    if (!r.ok) return say(r.msg, false);
    try {
      if (r.patch) await save(L.F, L.u.uid, r.patch);
      if (r.ref) st(PEND, r.ref);
      if (await sendRef(L.F, L.u.uid)) r.msg += ' · 친구 초대 7일도 더했어요 🎁';
    } catch (e) { console.warn('[초대] 저장 실패', e && e.code); return say('저장하지 못했어요 — 인터넷 연결을 확인하고 다시 눌러 주세요', false); }
    say(r.msg, true); paint(); if (r.patch || r.ref) { const g = document.getElementById('kivGate'); if (g && !TEST && isFree(M, Date.now())) g.remove(); }
  }
  // 가게콕핏 9,900원 평생이용 — 지금은 안내만. Play Billing 붙이는 곳: 결제 성공 콜백에서 save(F, uid, LIFETIME_PATCH)
  // (근태앱 이용권 staffLifetime 은 별도 상품 — 여기서 절대 세팅하지 않는다)
  function onLifetimePurchase() { toast('가게콕핏 평생이용은 곧 열려요 — 조금만 기다려 주세요 🐾'); }

  // ---------- 그리기 ----------
  function css() {
    if (document.getElementById('kivCss')) return;
    const s = document.createElement('style'); s.id = 'kivCss';
    s.textContent = '.kiv-bg{position:fixed;inset:0;z-index:9990;background:rgba(30,28,24,.45);display:flex;align-items:flex-end;justify-content:center;padding:12px;font-family:inherit}' +
      '@media(min-width:640px){.kiv-bg{align-items:center}}' +
      '.kiv-card{position:relative;width:100%;max-width:420px;max-height:92dvh;overflow:auto;background:var(--card,#fffdf9);color:var(--ink,#1e1c18);border:1px solid var(--rule,#ddd9d1);border-radius:24px;padding:20px 18px 18px;box-shadow:0 20px 48px -20px rgba(30,28,24,.55);box-sizing:border-box}' +
      '.kiv-card h2{margin:0 0 12px;font-size:18px;font-weight:800;letter-spacing:-.02em}.kiv-x{position:absolute;top:10px;right:10px;width:44px;height:44px;border:0;border-radius:999px;background:transparent;color:var(--muted-ink,#6b665d);font-size:18px;cursor:pointer}' +
      '.kiv-rank{display:flex;align-items:center;justify-content:space-between;gap:8px;background:radial-gradient(120% 90% at 100% 0,#2f2c27 0,var(--espresso,#1e1c18) 60%);color:var(--on-dark,#f4f1ec);border-radius:18px;padding:14px 16px}' +
      '.kiv-badge{display:inline-flex;align-items:center;gap:6px;font-size:20px;font-weight:800}.kiv-badge small{font-size:13px;color:var(--brass,#b89a6a)}.kiv-cnt{font-size:13px;font-weight:700;color:var(--closing,#c9c6bf);white-space:nowrap}' +
      '.kiv-next{margin:10px 2px 6px;font-size:13px;font-weight:700;color:var(--muted-ink,#6b665d)}.kiv-bar{height:10px;border-radius:999px;background:var(--cream,#eae6df);overflow:hidden}.kiv-bar i{display:block;height:100%;background:var(--apricot,#e7a17a);border-radius:999px}' +
      '.kiv-free{margin:12px 0 0;padding:10px 12px;border-radius:14px;background:var(--butter,#f7e9d2);color:var(--brass-ink,#7d6136);font-size:14px;font-weight:800}' +
      '.kiv-sec{margin-top:14px;padding-top:14px;border-top:1px dashed var(--rule,#ddd9d1)}.kiv-sec>p{margin:0 0 8px;font-size:13px;font-weight:800;color:var(--muted-ink,#6b665d)}' +
      '.kiv-code{font-size:22px;font-weight:800;letter-spacing:.06em;margin:0 0 8px}.kiv-row{display:flex;gap:8px}.kiv-row>*{flex:1;min-width:0}' +
      '.kiv-btn{min-height:44px;border-radius:999px;border:1px solid var(--rule,#ddd9d1);background:#fff;color:var(--ink,#1e1c18);font:inherit;font-size:14px;font-weight:800;padding:0 14px;cursor:pointer}' +
      '.kiv-btn.dark{background:var(--espresso,#1e1c18);color:var(--on-dark,#f4f1ec);border-color:var(--espresso,#1e1c18)}.kiv-btn.warm{background:var(--apricot,#e7a17a);color:var(--espresso,#1e1c18);border-color:var(--apricot,#e7a17a);width:100%}' +
      '.kiv-in{min-height:44px;border-radius:14px;border:1px solid var(--rule,#ddd9d1);background:#fff;padding:0 12px;font:inherit;font-size:16px;text-transform:uppercase;box-sizing:border-box}' +
      '.kiv-msg{margin:8px 2px 0;font-size:13px;font-weight:700;min-height:1em;color:var(--muted-ink,#6b665d)}.kiv-msg[data-ok="1"]{color:#3f6b3a}.kiv-msg[data-ok="0"]{color:#9a4f2c}' +
      '.kiv-note{margin:6px 0 0;font-size:12px;color:var(--muted,#8a857c);text-align:center}.kiv-test{margin-top:12px;width:100%;border-style:dashed}' +
      '.kiv-gate{position:fixed;inset:0;z-index:9995;background:var(--paper,#f4f1ec);display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto;box-sizing:border-box}' +
      '.kiv-gate .kiv-card{box-shadow:none;text-align:left}.kiv-gate .v57kok{width:84px;height:80px;margin:0 auto 6px;color:var(--ink,#1e1c18)}.kiv-gate h2{text-align:center}.kiv-gate .kiv-lead{margin:0 0 4px;text-align:center;font-size:14px;line-height:1.6;color:var(--muted-ink,#6b665d)}' +
      '.kiv-pre{display:block;margin:0 auto 8px;width:max-content;font-size:12px;font-weight:800;padding:4px 10px;border-radius:999px;background:var(--butter,#f7e9d2);color:var(--brass-ink,#7d6136)}' +
      '.kiv-toast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9999;background:var(--espresso,#1e1c18);color:var(--on-dark,#f4f1ec);font-size:14px;font-weight:800;padding:12px 18px;border-radius:999px;box-shadow:0 10px 24px -12px rgba(0,0,0,.5);max-width:90vw;text-align:center}';
    document.head.appendChild(s);
  }
  function toast(t) { css(); const o = document.querySelector('.kiv-toast'); if (o) o.remove(); const d = document.createElement('div'); d.className = 'kiv-toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1800); }
  async function copy(t) {
    let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) {}
    if (!ok) { const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); }
    toast(ok ? '복사했어요!' : '복사가 안 됐어요 — 길게 눌러 직접 복사해 주세요');
  }
  const freeText = m => !m ? '로그인하면 무료 기간이 여기 보여요' : (m.lifetimeFree || m.isMaster || m.lifetime) ? '🎁 평생 무료' : (m.freeUntil || 0) > Date.now() ? '🎁 ' + fmtDate(m.freeUntil) + '까지 무료' : '🎁 아직 받은 무료 기간이 없어요 — 아래에 코드를 넣어 보세요';
  const buyHtml = () => (PAYWALL_ENABLED || TEST) ? '<div class="kiv-sec"><button type="button" class="kiv-btn warm" data-kiv="buy">가게콕핏 9,900원 평생이용 · 대통령 진급</button><p class="kiv-note">근태앱 이용권은 별도 상품이에요</p></div>' : '';
  const formHtml = () => '<div class="kiv-sec"><p>받은 코드 넣기</p><div class="kiv-row"><input class="kiv-in" data-kiv="in" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="예: COCKPIT2612" aria-label="코드 입력"><button type="button" class="kiv-btn dark" data-kiv="reg" style="flex:0 0 auto">등록</button></div><p class="kiv-msg" data-kiv="msg" aria-live="polite"></p></div>';
  function cardHtml() {
    const m = M, r = rankOf(m ? m.inviteCount : 0, m && m.paidRank), code = m ? (m.inviteCode || MYCODE) : '';
    return '<h2 id="kivT">🎖️ 내 계급 &amp; 초대</h2>' +
      '<div class="kiv-rank"><span class="kiv-badge">' + esc(r.name) + (r.stars ? ' <small>' + r.stars + '</small>' : '') + '</span><span class="kiv-cnt">초대 ' + ((m && m.inviteCount) || 0) + '명</span></div>' +
      (r.next ? '<p class="kiv-next">다음 계급 「' + esc(r.next) + '」까지 ' + r.left + '명 남았어요</p><div class="kiv-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + r.pct + '"><i style="width:' + r.pct + '%"></i></div>' : '<p class="kiv-next">가장 높은 계급이에요 — 고맙습니다, 대통령님 🏆</p>') +
      '<p class="kiv-free">' + esc(freeText(m)) + '</p>' +
      '<div class="kiv-sec"><p>내 초대 코드 — 친구가 넣으면 둘 다 7일씩 더</p>' + (code ? '<p class="kiv-code">' + esc(code) + '</p><div class="kiv-row"><button type="button" class="kiv-btn" data-kiv="cc">코드 복사</button><button type="button" class="kiv-btn" data-kiv="cl">링크 복사</button></div>'
        : '<p class="kiv-note" style="text-align:left">' + (m ? '내 코드를 만드는 중이에요 — 잠시 뒤 다시 열어 주세요' : '로그인하면 내 초대 코드가 생기고 계급이 올라가요') + '</p>') + '</div>' +
      formHtml() + buyHtml() + (TEST ? '<button type="button" class="kiv-btn kiv-test" data-kiv="gate">차단 화면 미리보기</button>' : '');
  }
  function wire(box) {
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-kiv]'); if (!b) return; const k = b.dataset.kiv, code = (M && (M.inviteCode || MYCODE)) || '';
      if (k === 'x') close(); else if (k === 'cc' && code) copy(code); else if (k === 'cl' && code) copy(LINK + code);
      else if (k === 'reg') { const i = box.querySelector('[data-kiv="in"]'); b.disabled = true; register(i && i.value, box.querySelector('[data-kiv="msg"]')).finally(() => { b.disabled = false; }); }
      else if (k === 'buy') onLifetimePurchase(); else if (k === 'gate') { close(); openGate(true); } else if (k === 'peek') { const g = document.getElementById('kivGate'); if (g) g.remove(); }
    });
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.kiv === 'in') { const r = box.querySelector('[data-kiv="reg"]'); if (r) r.click(); } if (e.key === 'Escape' && box.id === 'kivCard') close(); });
  }
  function paint() {
    const c = document.querySelector('#kivCard .kiv-card'); if (c) { const msg = c.querySelector('[data-kiv="msg"]'), keep = msg ? [msg.textContent, msg.dataset.ok] : null; c.innerHTML = '<button type="button" class="kiv-x" data-kiv="x" aria-label="닫기">✕</button>' + cardHtml(); if (keep && keep[0]) { const n = c.querySelector('[data-kiv="msg"]'); n.textContent = keep[0]; n.dataset.ok = keep[1]; } }
    const sub = M ? (() => { const r = rankOf(M.inviteCount, M.paidRank); return '🎖️ ' + r.name + ' · 초대 ' + (M.inviteCount || 0) + '명'; })() : '무료 코드 · 친구 초대';
    document.querySelectorAll('[data-kiv-sub]').forEach(s => { if (s.textContent !== sub) s.textContent = sub; });
  }
  function open() {
    css(); close(); const bg = document.createElement('div'); bg.id = 'kivCard'; bg.setAttribute('data-i18n-skip', ''); // 반만 번역되지 않게 한국어 그대로
    bg.className = 'kiv-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-labelledby', 'kivT');
    bg.innerHTML = '<div class="kiv-card"></div>'; bg.addEventListener('click', e => { if (e.target === bg) close(); }); wire(bg); document.body.appendChild(bg); paint();
    const x = bg.querySelector('.kiv-x'); if (x) x.focus(); refresh();
  }
  function close() { const o = document.getElementById('kivCard'); if (o) o.remove(); }
  function openGate(preview) {
    if (document.getElementById('kivGate')) return; css(); try { if (root.soloTheme && root.soloTheme.sprite) root.soloTheme.sprite(); } catch (e) {}
    const g = document.createElement('div'); g.id = 'kivGate'; g.setAttribute('data-i18n-skip', ''); g.className = 'kiv-gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); g.setAttribute('aria-labelledby', 'kivGT');
    g.innerHTML = '<div class="kiv-card">' + (preview || TEST ? '<span class="kiv-pre">미리보기 화면이에요</span>' : '') +
      (document.getElementById('kok') ? '<svg class="v57kok" aria-hidden="true"><use href="#kok"/></svg>' : '') +
      '<h2 id="kivGT">콕냥이가 문 앞에서 기다렸어요</h2><p class="kiv-lead">가게콕핏을 계속 쓰시려면 무료 코드나 이용권이 필요해요.<br>인스타에 올라온 이번 달 코드나 친구 코드를 넣어 주세요.</p>' +
      formHtml() + buyHtml() + '<div class="kiv-sec"><button type="button" class="kiv-btn" data-kiv="peek" style="width:100%">구경만 하기</button></div></div>';
    wire(g); document.body.appendChild(g); const i = g.querySelector('[data-kiv="in"]'); if (i) i.focus({ preventScroll: true });
  }
  // 서랍 카드(2D #v30Grid · 3D 서랍 공용). 누르면 카드
  const menuCard = id => '<button type="button"' + (id ? ' id="' + id + '"' : '') + ' data-v30-go="invite" class="' + ((root.soloCal && root.soloCal.MENU && root.soloCal.MENU.BIG) || '') + '"><span class="sk-ic" aria-hidden="true">🎟️</span><span class="text-sm font-bold text-slate-900 break-keep">초대코드 / 내 계급</span><span data-kiv-sub class="text-[11px] text-slate-500 truncate w-full">무료 코드 · 친구 초대</span></button>';
  function attach(o) { A = Object.assign(A, o || {}); if (TEST) setTimeout(() => openGate(true), 600); }

  Object.assign(api, { attach, refresh, open, close, openGate, menuCard, onLifetimePurchase, get membership() { return M; } });
  root.soloInvite = api;
})(typeof window !== 'undefined' ? window : globalThis);
