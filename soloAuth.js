/* soloAuth.js — 구글 로그인 공용(2D·3D): 팝업으로 먼저 열고, 팝업을 쓸 수 없는 곳(안드로이드 앱 TWA·팝업 차단·지원 안 함)에서는
 * 페이지 이동 방식(signInWithRedirect)으로 바꿔 연다. 돌아오면 resume() 이 getRedirectResult 로 마무리한다.
 * 로그인 뒤 처리는 각 페이지의 onAuthStateChanged 가 그대로 맡는다(여기서 따로 하지 않음 → 중복 처리 없음).
 * fb = { signInWithPopup, signInWithRedirect, getRedirectResult } (firebase-auth 모듈 함수) */
// v62.1: 운영자(관리자) 계정 목록 — 2D·3D 게시판 관리자 화면·배지가 함께 읽는다. 화면 표시용이고 실제 권한은 Firestore 규칙이 판단한다
window.SOLO_ADMIN_EMAILS = ['solojayoungup@gmail.com', 'craftburgers@gmail.com'];
(function () {
  'use strict';
  var FLAG = 'soloAuthRedirect', TWA = 'soloTwa', busy = {};
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; }
  function tr(s) { try { return window.soloI18n ? window.soloI18n.t(s) : s; } catch (e) { return s; } }
  // TWA(플레이스토어 앱)는 첫 화면 referrer 가 android-app:// — 이 탭이 살아 있는 동안 기억
  try { if (/^android-app:\/\//.test(document.referrer || '')) ss(TWA, '1'); } catch (e) {}
  function isTwa() { return ss(TWA) === '1'; }
  var FALLBACK = ['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/web-storage-unsupported'];
  var SILENT = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];
  // 사용자에게 보여 줄 문장(영어 원문 오류는 보이지 않는다). 한/영/일 사전 키
  function message(e) {
    var c = (e && e.code) || '';
    if (SILENT.indexOf(c) >= 0) return '';
    if (c === 'auth/network-request-failed') return tr('로그인하지 못했어요 — 인터넷 연결을 확인하고 다시 눌러 주세요');
    if (c === 'auth/too-many-requests') return tr('로그인 시도가 너무 많아요 — 잠시 뒤 다시 눌러 주세요');
    return tr('로그인하지 못했어요 — 잠시 뒤 다시 눌러 주세요');
  }
  function key(auth) { return (auth && auth.app && auth.app.name) || '[DEFAULT]'; }
  function redirect(fb, auth, provider) { ss(FLAG, key(auth)); return fb.signInWithRedirect(auth, provider); }
  // 클릭 직후 바로 부른다(팝업 차단 방지). 실패하면 onErr(사용자용 문장, 원래 오류) — 문장이 빈칸이면 조용히(사용자가 닫음)
  function login(fb, auth, provider, onErr) {
    var k = key(auth);
    if (busy[k]) return Promise.resolve(null); // 두 번 눌러도 한 번만
    busy[k] = true;
    var fail = function (e) { var m = message(e); if (m && onErr) onErr(m, e); return null; };
    var p = isTwa() ? redirect(fb, auth, provider) : fb.signInWithPopup(auth, provider).catch(function (e) {
      if (FALLBACK.indexOf((e && e.code) || '') >= 0) return redirect(fb, auth, provider);
      throw e;
    });
    return Promise.resolve(p).catch(function (e) { ss(FLAG, null); return fail(e); }).then(function (r) { busy[k] = false; return r; });
  }
  // 페이지를 열 때(인증 준비 직후) 부른다. 이 앱(auth)이 페이지 이동 로그인을 시작한 경우에만 결과를 받는다
  function resume(fb, auth, onErr) {
    if (ss(FLAG) !== key(auth)) return Promise.resolve(null);
    ss(FLAG, null);
    return fb.getRedirectResult(auth).catch(function (e) { var m = message(e); if (m && onErr) onErr(m, e); return null; });
  }
  function isAdmin(email) { var e = String(email || '').trim().toLowerCase(); return !!e && (window.SOLO_ADMIN_EMAILS || []).indexOf(e) >= 0; }
  window.soloAuth = { login: login, resume: resume, message: message, isTwa: isTwa, isAdmin: isAdmin };
})();
