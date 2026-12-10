/* soloAuth.js — 구글 로그인 공용(2D·3D). 일반 브라우저는 팝업, 안드로이드 앱(TWA·설치 앱)은 처음부터 페이지 이동(signInWithRedirect).
 * 페이지를 열 때마다 resume() 이 getRedirectResult 를 한 번 불러 페이지 이동 로그인을 마무리한다(앱(auth)마다 1회, 다시 부르면 같은 결과).
 * 로그인 뒤 처리는 각 페이지의 onAuthStateChanged 가 그대로 맡는다(여기서 따로 하지 않음 → 중복 처리 없음).
 * fb = { signInWithPopup, signInWithRedirect, getRedirectResult } (firebase-auth 모듈 함수) */
// v62.1: 운영자(관리자) 계정 목록 — 2D·3D 게시판 관리자 화면·배지가 함께 읽는다. 화면 표시용이고 실제 권한은 Firestore 규칙이 판단한다
window.SOLO_ADMIN_EMAILS = ['solojayoungup@gmail.com', 'craftburgers@gmail.com'];
(function () {
  'use strict';
  var TWA = 'soloTwa', STAMP = 'soloAuthRedirectAt:', busy = {}, resumed = {};
  function st(store, k, v) { try { var s = window[store]; if (v === undefined) return s.getItem(k); if (v === null) s.removeItem(k); else s.setItem(k, v); } catch (e) {} return null; }
  function tr(s) { try { return window.soloI18n ? window.soloI18n.t(s) : s; } catch (e) { return s; } }
  // 안드로이드 앱 판별: 첫 화면 referrer(android-app://) 또는 index.html 이 남긴 탭 표시, 그리고 안드로이드 + 앱 화면(display-mode).
  // display-mode 는 앱이 새 인스턴스로 다시 열려도 그대로라 referrer 가 사라져도 판별이 유지된다. (localStorage 는 크롬과 공유라 판별에 쓰지 않음)
  function appMode() { try { return ['standalone', 'fullscreen', 'minimal-ui'].some(function (m) { return matchMedia('(display-mode: ' + m + ')').matches; }); } catch (e) { return false; } }
  var android = /Android/i.test(navigator.userAgent || '');
  try { if (/^android-app:\/\//.test(document.referrer || '')) st('sessionStorage', TWA, '1'); } catch (e) {}
  function isTwa() { return st('sessionStorage', TWA) === '1' || (android && appMode()); }
  var SILENT = ['auth/cancelled-popup-request']; // 두 번 누른 경우뿐 — 창을 닫은 것도 알려 준다(조용히 로그인 화면으로 돌아가지 않게)
  // 사용자에게 보여 줄 문장(영어 원문 오류는 보이지 않는다). 한/영/일 사전 키
  function message(e) {
    var c = (e && e.code) || '';
    if (SILENT.indexOf(c) >= 0) return '';
    if (c === 'auth/popup-closed-by-user' || c === 'auth/user-cancelled') return tr('로그인 창이 닫혔어요 — 로그인하려면 다시 눌러 주세요');
    if (c === 'auth/network-request-failed') return tr('로그인하지 못했어요 — 인터넷 연결을 확인하고 다시 눌러 주세요');
    if (c === 'auth/too-many-requests') return tr('로그인 시도가 너무 많아요 — 잠시 뒤 다시 눌러 주세요');
    return tr('로그인하지 못했어요 — 잠시 뒤 다시 눌러 주세요');
  }
  function key(auth) { return (auth && auth.app && auth.app.name) || '[DEFAULT]'; }
  // 시작 시각을 같은 프로필 저장소(localStorage)에 남긴다 → 돌아온 인스턴스가 새 탭이어도 "로그인이 끝나지 않았다"를 알 수 있다
  function redirect(fb, auth, provider) { st('localStorage', STAMP + key(auth), String(Date.now())); return fb.signInWithRedirect(auth, provider); }
  var FALLBACK = ['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/web-storage-unsupported'];
  // 클릭 직후 바로 부른다(팝업 차단 방지). 실패하면 onErr(사용자용 문장, 원래 오류)
  function login(fb, auth, provider, onErr) {
    var k = key(auth);
    if (busy[k]) return Promise.resolve(null); // 두 번 눌러도 한 번만
    busy[k] = true;
    var p = isTwa() ? redirect(fb, auth, provider) : fb.signInWithPopup(auth, provider).catch(function (e) {
      if (FALLBACK.indexOf((e && e.code) || '') >= 0) return redirect(fb, auth, provider);
      throw e;
    });
    return Promise.resolve(p).catch(function (e) { st('localStorage', STAMP + k, null); var m = message(e); if (m && onErr) onErr(m, e); return null; })
      .then(function (r) { busy[k] = false; return r; });
  }
  // 페이지를 열 때 setPersistence 다음에 한 번 부른다. 표시와 상관없이 항상 getRedirectResult 로 마무리(앱(auth)마다 1회).
  // 10분 안에 페이지 이동 로그인을 시작했는데 돌아와서도 로그인이 안 됐으면, 조용히 로그인 화면으로 돌리지 않고 알려 준다.
  function resume(fb, auth, onErr) {
    var k = key(auth);
    if (resumed[k]) return resumed[k];
    var at = +st('localStorage', STAMP + k) || 0;
    st('localStorage', STAMP + k, null);
    resumed[k] = Promise.resolve().then(function () { return fb.getRedirectResult(auth); })
      .catch(function (e) { at = 0; var m = message(e); if (m && onErr) onErr(m, e); return null; })
      .then(function (res) {
        if (res || !at || Date.now() - at > 600000) return res;
        return Promise.resolve(auth.authStateReady && auth.authStateReady()).catch(function () {}).then(function () {
          if (!auth.currentUser && onErr) onErr(tr('앱 안에서 로그인이 끝나지 않았어요 — 다시 눌러 주세요. 계속 안 되면 크롬에서 가게콕핏에 한 번 로그인해 주세요(앱에도 바로 이어져요)'));
          return res;
        });
      });
    return resumed[k];
  }
  function isAdmin(email) { var e = String(email || '').trim().toLowerCase(); return !!e && (window.SOLO_ADMIN_EMAILS || []).indexOf(e) >= 0; }
  // v62.8: 소개 화면(index.html)·2d.html 시작부가 Firebase 없이 읽는 가벼운 로그인 표시. 각 페이지 기본 앱의 onAuthStateChanged 가 부른다
  function mark(user) { st('localStorage', 'soloSignedIn', user ? '1' : null); }
  window.soloAuth = { login: login, resume: resume, message: message, isTwa: isTwa, isAdmin: isAdmin, mark: mark };
})();
