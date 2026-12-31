// 모션. 글자와 값은 바꾸지 않고 움직임만 얹음. 모양은 site.css 의 "모션" 구역
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var el = function (tag, cls) { var e = document.createElement(tag); e.className = cls; e.setAttribute('aria-hidden', 'true'); return e; };
  var io = 'IntersectionObserver' in window;

  // 1) 대문 제목: 글자 단위 등장. 낭독기는 원문을 읽고, 끝나면 원래 모습으로 되돌림
  var h1 = document.querySelector('.hero h1');
  if (h1 && !reduce) {
    var html = h1.innerHTML, n = 0, box = el('span', 'fx-h1'), sr = document.createElement('span');
    sr.className = 'fx-sr'; sr.textContent = html.replace(/<br>/g, ' ');
    html.split('<br>').forEach(function (line, i) {
      if (i) box.appendChild(document.createElement('br'));
      line.split(' ').forEach(function (word, j) {
        if (j) box.appendChild(document.createTextNode(' '));
        var w = el('span', 'fx-w');
        Array.from(word).forEach(function (c) { var s = el('span', 'fx-ch'); s.textContent = c; s.style.animationDelay = n++ * 28 + 'ms'; w.appendChild(s); });
        box.appendChild(w);
      });
    });
    h1.textContent = ''; h1.appendChild(sr); h1.appendChild(box);
    setTimeout(function () { h1.innerHTML = html; }, n * 28 + 700);
  }

  // 2) 대문 그림: 감싸서 금화와 계산기 화면 숫자를 그림에 붙임
  var img = document.querySelector('.hero img'), screen = null;
  if (img) {
    var art = document.createElement('div'); art.className = 'fx-art';
    img.parentNode.insertBefore(art, img); art.appendChild(img);
    screen = art.appendChild(el('span', 'fx-screen'));
    // [가로 %, 사라지는 높이 %, 떨어지는 거리, 시간 s, 지연 s]
    [[11, 61, 40, 5.4, .8], [23, 46, 34, 4.8, 2.6], [17, 55, 46, 6.2, 4.1], [91, 50, 38, 5.8, 1.7], [86, 46, 30, 5, 3.6]].forEach(function (c) {
      var i = art.appendChild(el('i', 'fx-coin'));
      i.style.cssText = 'left:' + c[0] + '%;top:' + c[1] + '%;--d:' + c[2] + 'cqw;animation-duration:' + c[3] + 's;animation-delay:' + c[4] + 's';
    });
    if (io) new IntersectionObserver(function (es) { art.classList.toggle('fx-off', !es[es.length - 1].isIntersecting); }).observe(art);
  }

  // 3) 결과 숫자 세어 올라가기. #net 의 글자는 건드리지 않고, 움직이는 값은 data-count 로 위에 덮어 그림
  var net = document.getElementById('net');
  if (net) {
    var shown = 0, raf, timer;
    var mirror = function (s) { if (screen) { screen.textContent = s; screen.style.setProperty('--n', Math.max(s.length, 1)); } };
    var count = function () {
      var text = net.textContent, ok = /^\d[\d,]*원$/.test(text), to = ok ? +text.replace(/\D/g, '') : 0, from = shown, t0 = performance.now();
      var done = function () { cancelAnimationFrame(raf); clearTimeout(timer); shown = to; net.classList.remove('fx-count'); mirror(ok ? text : ''); };
      cancelAnimationFrame(raf); clearTimeout(timer);
      if (!ok || reduce || to === from || document.hidden) return done();
      var draw = function () { var s = shown.toLocaleString('ko-KR') + '원'; net.dataset.count = s; mirror(s); };
      net.classList.add('fx-count'); draw();
      timer = setTimeout(done, 1000);   // rAF 가 멈춰도 최종값이 남게
      raf = requestAnimationFrame(function step(t) {
        var p = Math.min(1, Math.max(0, (t - t0) / 750));
        if (p === 1) return done();
        shown = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))); draw();
        raf = requestAnimationFrame(step);
      });
    };
    new MutationObserver(count).observe(net, { childList: true, characterData: true, subtree: true });
    count();
  }

  if (reduce) return;

  // 4) 스크롤 등장 (첫 화면에 보이는 것은 그대로) + 6) 결과 표 행은 처음 한 번만
  if (io) {
    var alive = false;
    var waits = $$('.home h2, .card, .home .wrap > p, .guides > div, .how .wrap > *, .list li, .sources')
      .filter(function (e) {
        // 광고는 절대 숨기지 않음 (애드센스 정책)
        return e.getBoundingClientRect().top >= innerHeight && !e.closest('.adsbygoogle, .google-auto-placed') && !e.querySelector('.adsbygoogle, .google-auto-placed');
      }).concat($$('#lines > *'));
    var seen = new IntersectionObserver(function (es) {
      var i = 0; alive = true;
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var t = e.target; seen.unobserve(t);
        t.style.setProperty('--fx-d', Math.min(i++, 8) * 60 + 'ms');
        t.classList.add('fx-in'); t.classList.remove('fx-wait');
        t.addEventListener('animationend', function end(ev) { if (ev.target === t) { t.classList.remove('fx-in'); t.removeEventListener('animationend', end); } });
      });
    }, { rootMargin: '100000px 0px -4% 0px' });   // 위로 지나친 것도 보인 것으로 침
    waits.forEach(function (e) { e.classList.add('fx-wait'); seen.observe(e); });
    setTimeout(function () { if (!alive) waits.forEach(function (e) { e.classList.remove('fx-wait'); }); }, 4000);   // 관찰이 안 도는 환경
  }

  // 5) 누르면 물결
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest('.btn, .card, button');
    if (!b) return;
    var r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2, w = el('i', 'fx-ripple');
    w.style.cssText = 'width:' + size + 'px;height:' + size + 'px;left:' + (e.clientX - r.left - size / 2) + 'px;top:' + (e.clientY - r.top - size / 2) + 'px';
    b.appendChild(w); setTimeout(function () { w.remove(); }, 600);
  }, { passive: true });
})();
