/* soloStretch.js (v48) — 📜 끝까지 간 화면을 더 밀면 살짝 늘어났다가 돌아온다(끝에 닿았다는 표시). 2D·3D 공용.
   안드로이드 등 터치 기기용. 아이폰은 원래 튕기는 효과가 있어서 그대로 둔다. 스크롤 자체는 건드리지 않고(passive) 모양만 바꾼다.
   맨 위에서 당길 때 브라우저의 '당겨서 새로고침'과 겹치지 않게, 이 효과를 쓰는 기기에서는 그 동작을 끈다.
   게시판·안내 창처럼 따로 움직이는 칸은 그 칸만 늘어난다. 내용이 짧아 움직일 데가 없는 칸도 늘어난다(v48). */
(function () {
  var ua = navigator.userAgent || '';
  if (!('ontouchstart' in window) || /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return;
  var css = document.createElement('style'); css.textContent = 'html,body{overscroll-behavior-y:none}'; document.head.appendChild(css);
  var MAX = 0.06; // 가장 많이 당겨도 6% 까지만
  var sc = null, el = null, x0 = 0, y0 = 0, anchor = null, on = false;
  // 손가락 아래에서 위아래로 움직이는 칸을 찾는다. 움직일 데가 남은 칸이 먼저, 없으면 떠 있는 창(position:fixed) 안의 가장 바깥 스크롤 칸.
  // 떠 있는 창 안에 스크롤 칸이 아예 없으면 아무것도 안 한다. 창 밖이면 화면 전체(main).
  function find(t) {
    var cand = null;
    for (var n = t; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
      var c = getComputedStyle(n);
      if (/(auto|scroll)/.test(c.overflowY) && !/^(TEXTAREA|INPUT|SELECT)$/.test(n.tagName)) { if (n.scrollHeight > n.clientHeight + 1) return [n, n]; cand = n; }
      if (c.position === 'fixed') return [cand, cand];
    }
    return [document.scrollingElement || document.documentElement, document.querySelector('main')];
  }
  function reset(smooth) {
    if (el && on) { el.style.transition = smooth ? 'transform .35s cubic-bezier(.2,.8,.2,1)' : ''; el.style.transform = ''; var e = el; setTimeout(function () { if (!on || e !== el) { e.style.transition = ''; e.style.transformOrigin = ''; } }, 380); }
    on = false; anchor = null;
  }
  var opt = { passive: true, capture: true }; // capture: 게시판처럼 터치를 밖으로 내보내지 않는 화면에서도 받는다
  document.addEventListener('touchstart', function (e) { reset(false); if (e.touches.length !== 1) { sc = el = null; return; } var f = find(e.target); sc = f[0]; el = f[1]; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, opt);
  document.addEventListener('touchmove', function (e) {
    if (!sc || !el || e.touches.length !== 1) return;
    var y = e.touches[0].clientY, dy = y - y0, dx = e.touches[0].clientX - x0;
    if (!on && (Math.abs(dy) < 8 || Math.abs(dx) > Math.abs(dy))) return; // 옆으로 미는 동작은 제외
    if (!on) { // 끝에 닿은 순간부터 잰다. 늘어나는 동안에는 다시 확인하지 않는다(늘어난 만큼 화면 길이가 달라져 깜빡이므로)
      var top = sc.scrollTop <= 0, bottom = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1;
      var dir0 = top && dy > 0 ? 1 : bottom && dy < 0 ? -1 : 0;
      if (!dir0) { anchor = null; return; }
      if (anchor === null || anchor.dir !== dir0) anchor = { y: y, dir: dir0 };
    }
    var dir = anchor.dir, d = (y - anchor.y) * dir; if (d <= 0) { if (on) reset(false); return; }
    on = true; el.style.transition = ''; el.style.transformOrigin = dir > 0 ? 'center top' : 'center bottom';
    el.style.transform = 'scaleY(' + (1 + MAX * (1 - Math.exp(-d / 220))).toFixed(4) + ')';
  }, opt);
  ['touchend', 'touchcancel'].forEach(function (t) { document.addEventListener(t, function () { reset(true); }, opt); });
})();
