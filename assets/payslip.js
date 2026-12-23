// 월급명세서 점검. taxtable.js, calc.js 를 먼저 불러야 함. 금액은 원. 근거 docs/수치검증.md 1절, 2절, 명세서 점검기 절
(function (g) {
  // 건강보험 7.19%는 2026, 2027년이 같음. careR: 건강보험료 대비 장기요양 비율. old*: 직전 해 요율(요율을 안 바꾼 회사 찾기)
  var P = {
    '26a': { pension: .0475, pensionMin: 400000, pensionMax: 6370000, care: .009448 / 2, careR: .1314, oldPension: .045, oldCareR: .1295 },
    '26b': { pension: .0475, pensionMin: 410000, pensionMax: 6590000, care: .009448 / 2, careR: .1314, oldPension: .045, oldCareR: .1295 },
    '27': { pension: .05, pensionMin: 410000, pensionMax: 6590000, care: .009994 / 2, careR: .139, oldPension: .0475, oldCareR: .1314 }
  };
  var near = function (a, b) { return Math.abs(a - b) <= 20; };   // 회사마다 끝자리 처리가 달라 20원까지 같다고 봄
  var f10 = function (x) { return Math.floor(Math.round(x * 100) / 1000) * 10; };
  var won = function (n) { return Math.round(n).toLocaleString('ko-KR') + '원'; };

  // o: {period, gross, free, fam, kids, rate, etc, net, paid:{pension,health,care,employ,tax,local}}. 안 적은 칸은 null
  function check(o) {
    var p = P[o.period], S = g.Salary, paid = o.paid, rows = {};
    ['pension', 'pensionMin', 'pensionMax', 'care'].forEach(function (k) { S.R[k] = p[k]; });
    var calc = function (x) { return S.takeHome(o.gross, x.free === undefined ? o.free : x.free, x.fam || o.fam, x.kids === undefined ? o.kids : x.kids, x.rate || o.rate); };
    var c = calc({}), full = calc({ free: 0 });
    var put = function (k, want, state, why) { rows[k] = { want: want, paid: paid[k], state: paid[k] === null ? 'none' : state, why: paid[k] === null ? '' : why }; };
    var noFree = '비과세 ' + won(o.free) + '을 빼지 않고 계산한 금액과 같습니다. 비과세로 처리됐는지 물어보세요.';

    // 보험료 셋. 신고된 기준 월급으로 되짚어 봄
    function insurance(k, rate, zero, usual, oldRate) {
      var x = paid[k], want = c[k];
      if (x === null || near(x, want)) return put(k, want, 'ok', '');
      if (x === 0) return put(k, want, 'check', zero);
      if (k === 'pension' && x > p.pensionMax * rate + 20) return put(k, want, 'check', '한 달 상한 ' + won(f10(p.pensionMax * rate)) + '보다 많습니다. 지난달 몫을 함께 뗐는지 물어보세요.');
      if (oldRate && near(x, want / rate * oldRate)) return put(k, want, 'check', '지난해 요율로 계산한 금액과 같습니다. 올해 요율로 바뀌었는지 물어보세요.');
      if (o.free > 0 && near(x, full[k])) return put(k, want, 'check', noFree);
      var base = x / rate, gap = Math.abs(x / want - 1);
      var s = '이 금액은 월급을 약 ' + won(Math.round(base / 1000) * 1000) + '으로 보고 뗀 것입니다. ';
      put(k, want, gap <= .2 ? 'base' : 'check', s + (gap <= .2 ? usual : '이번 달 월급과 20% 넘게 차이 나니, 지난달 몫이나 정산 금액이 섞였는지 물어보세요.'));
    }
    insurance('pension', p.pension, '만 60세가 지났거나 이번 달 2일 이후에 입사했다면 0원일 수 있습니다. 아니라면 가입됐는지 물어보세요.',
      '국민연금은 지난해 소득으로 정한 기준을 7월부터 다음 해 6월까지 쓰므로, 이 정도 차이는 흔합니다.', p.oldPension);
    insurance('health', .03595, '이번 달 2일 이후에 입사했다면 다음 달부터 떼므로 0원일 수 있습니다. 아니라면 직장가입자로 신고됐는지 물어보세요.',
      '건강보험은 지난해 월급으로 정한 기준으로 먼저 떼고 나중에 정산하므로, 이 정도 차이는 흔합니다.');
    insurance('employ', .009, '만 65세가 지나 새로 입사했다면 0원일 수 있습니다. 65세 전부터 끊김 없이 일했거나 65세 전이라면 가입됐는지 물어보세요.',
      '지난해 월급으로 떼고 나중에 정산하는 회사라면 이 정도 차이가 날 수 있습니다.');

    // 장기요양, 지방소득세는 명세서에 적힌 금액끼리 비율만 봄
    var cw = paid.health === null ? c.care : f10(paid.health * p.careR);
    put('care', cw, near(paid.care, cw) ? 'ok' : 'check', near(paid.care, cw) ? '' : paid.health !== null && near(paid.care, paid.health * p.oldCareR)
      ? '지난해 비율로 계산한 금액과 같습니다. 올해 비율로 바뀌었는지 물어보세요.' : '장기요양보험료는 건강보험료의 ' + (p.careR * 100).toFixed(2) + '%여야 합니다.');
    var lw = paid.tax === null ? c.local : f10(paid.tax * .1);
    put('local', lw, near(paid.local, lw) ? 'ok' : 'check', near(paid.local, lw) ? '' : '지방소득세는 명세서에 적힌 소득세의 10%여야 합니다.');

    // 소득세: 다르면 조건을 하나씩 바꿔 같은 금액이 나오는 경우를 찾음
    var t = paid.tax, why = '';
    if (t !== null && !near(t, c.tax)) {
      if (t === 0) why = '중소기업 취업자 소득세 감면을 받고 있으면 적거나 0원일 수 있습니다. 아니라면 왜 떼지 않았는지 물어보세요.';
      [80, 100, 120].forEach(function (r) { if (!why && r !== o.rate && near(t, calc({ rate: r }).tax)) why = '원천징수 비율 ' + r + '%로 계산한 금액과 같습니다. 회사에 그렇게 신청했는지 떠올려 보세요.'; });
      for (var d = 1; d <= 10 && !why; d++) [o.fam - d, o.fam + d].forEach(function (f) {
        if (!why && f >= 1 && f <= 11 && near(t, calc({ fam: f, kids: Math.min(o.kids, f - 1) }).tax))
          why = '가족 ' + f + '명으로 계산한 금액과 같습니다. 회사에 부양가족이 몇 명으로 올라가 있는지 물어보세요.';
      });
      for (var n = 0; n < o.fam && !why; n++) if (n !== o.kids && near(t, calc({ kids: n }).tax)) why = '8세 이상 20세 이하 자녀를 ' + n + '명으로 계산한 금액과 같습니다. 자녀가 제대로 올라가 있는지 물어보세요.';
      if (!why && o.free > 0 && near(t, full.tax)) why = noFree;
      if (!why) why = '가족 수나 비율을 바꿔 봐도 같은 금액이 나오지 않습니다. 상여금, 연말정산, 소득세 감면이 섞였는지 물어보세요.';
      why += ' 달마다 뗀 소득세는 연말정산에서 다시 계산합니다.';
    }
    put('tax', c.tax, why ? 'check' : 'ok', why);

    // 합계: 모두 적었을 때만
    var all = Object.keys(paid).every(function (k) { return paid[k] !== null; }) && o.net !== null;
    var sum = o.gross - (o.etc || 0) - Object.keys(paid).reduce(function (a, k) { return a + paid[k]; }, 0);
    rows.net = { want: all ? sum : null, paid: o.net, state: !all ? 'none' : sum === o.net ? 'ok' : 'check',
      why: all && sum !== o.net ? '세전 월급에서 뗀 돈을 모두 빼면 ' + won(sum) + '이라 ' + won(Math.abs(sum - o.net)) + ' 차이가 납니다. 빠뜨린 공제 항목이 있는지 보세요.' : '' };
    return rows;
  }
  g.Payslip = { check: check, won: won };
})(typeof window !== 'undefined' ? window : globalThis);

// 화면
(function () {
  var $ = function (i) { return document.getElementById(i); }, won = Payslip.won;
  var NAMES = { pension: '국민연금', health: '건강보험', care: '장기요양보험', employ: '고용보험', tax: '소득세', local: '지방소득세', etc: '그 밖의 공제', net: '실수령액' };
  var LABEL = { ok: '맞음', base: '기준 차이', check: '물어보기', none: '' };
  var DEMO = { gross: 3200000, free: 200000, pension: 133000, health: 107850, care: 14170, employ: 28800, tax: 74350, local: 7430, etc: 0, net: 2834400 };
  var keys = Object.keys(DEMO);
  $('lines').innerHTML = Object.keys(NAMES).map(function (k) {
    return '<div class="line" id="r-' + k + '"><label for="' + k + '">' + NAMES[k] + '</label><div class="in1"><input id="' + k + '" type="text" inputmode="numeric"' +
      (k === 'etc' ? ' placeholder="조합비, 회비 등"' : '') + '></div><span class="want"></span><span class="state"></span><p class="why"></p></div>';
  }).join('');
  for (var i = 1; i <= 11; i++) $('fam').add(new Option(i + '명', i));
  var num = function (id) { var s = $(id).value.replace(/[^0-9]/g, ''); return s === '' ? null : +s; };
  var show = function (id, n) { $(id).value = n === null ? '' : n.toLocaleString('ko-KR'); };
  function kids() { var v = +$('kids').value || 0, m = +$('fam').value - 1; $('kids').length = 0; for (var i = 0; i <= m; i++) $('kids').add(new Option(i + '명', i)); $('kids').value = Math.min(v, m); }

  function run() {
    var gross = num('gross'), paid = {};
    ['pension', 'health', 'care', 'employ', 'tax', 'local'].forEach(function (k) { paid[k] = num(k); });
    var r = gross ? Payslip.check({ period: $('period').value, gross: gross, free: Math.min(num('free') || 0, gross), fam: +$('fam').value, kids: +$('kids').value, rate: +$('rate').value, etc: num('etc'), net: num('net'), paid: paid }) : {};
    var n = { ok: 0, base: 0, check: 0, none: 0 }, ask = [];
    Object.keys(NAMES).forEach(function (k) {
      var x = r[k] || { state: 'none', want: null, why: '' }, el = $('r-' + k);
      n[x.state]++;
      el.className = 'line ' + x.state;
      el.querySelector('.want').textContent = x.want === null ? '' : won(x.want);
      if (x.want !== null) el.querySelector('.want').insertAdjacentHTML('afterbegin', '<span class="m">계산한 금액 </span>');
      el.querySelector('.state').textContent = LABEL[x.state];
      el.querySelector('.why').textContent = x.why;
      if (x.state === 'check') ask.push('- ' + NAMES[k] + ': 명세서에는 ' + won(x.paid) + '인데, 제가 계산해 보니 ' + won(x.want) + '입니다.');
    });
    var done = n.ok + n.base + n.check;
    $('title').textContent = !gross ? '세전 월급부터 적어 주세요' : !done ? '이제 명세서의 공제 금액을 적어 주세요' : n.check ? '물어볼 항목이 ' + n.check + '개 있습니다' : '지금까지 적은 항목은 이상이 없습니다';
    $('sub').textContent = done ? '맞음 ' + n.ok + '개, 기준 차이 ' + n.base + '개, 물어보기 ' + n.check + '개' : '적는 대로 바로 비교합니다.';
    $('askbox').hidden = !ask.length;
    $('ask').textContent = '안녕하세요. 이번 달 급여명세서를 보다가 여쭤볼 것이 있어 연락드립니다.\n\n' + ask.join('\n') + '\n\n어떤 기준으로 계산된 금액인지 확인 부탁드립니다. 감사합니다.';
  }
  function fill(d, fam) { keys.forEach(function (k) { show(k, d ? d[k] : null); }); $('fam').value = fam; kids(); $('kids').value = 0; $('rate').value = 100; $('isdemo').hidden = !d; run(); }
  ['input', 'change'].forEach(function (t) { $('slip').addEventListener(t, function (e) { if (e.target.id === 'fam') kids(); run(); }); });
  $('slip').addEventListener('focusout', function (e) { if (e.target.type === 'text') show(e.target.id, num(e.target.id)); });
  $('clear').onclick = function () { fill(null, 1); $('gross').focus(); };
  $('demo').onclick = function () { $('period').value = '26b'; fill(DEMO, 2); };
  $('copy').onclick = function () { var b = this; navigator.clipboard.writeText($('ask').textContent).then(function () { b.textContent = '복사했습니다'; setTimeout(function () { b.textContent = '문장 복사'; }, 1500); }, function () { getSelection().selectAllChildren($('ask')); }); };
  $('demo').onclick();
})();
