/*
 * preview.js — 사주콘 (SAJUCON) LIVE PREVIEW
 *  - 실제 saju-mvp 프론트(saju-core.js · korean-lunar*.js · saju-texts.js · daily.js · lunar.js) 그대로 사용
 *  - 69장 실제 PNG + manifest.json 연결, CSS bob/sparkle/sway 라이브 애니메이션
 *  - 연주 천간 오행색(Canvas 픽셀 틴트) · 60갑자 별칭 · 둘이 투샷 · 점수 뱃지 · 이미지+한줄평 공유
 * 브라우저에서만 동작하며 서버 통신 없음. 카드에는 개인정보 미포함.
 */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var ELEM_CLASS = { 목: 'mok', 화: 'hwa', 토: 'to', 금: 'geum', 수: 'su' };
  var ELEM_HANJA = { 목: '木', 화: '火', 토: '土', 금: '金', 수: '水' };
  var HANJA_ELEM = { '木': '목', '火': '화', '土': '토', '金': '금', '水': '수' };
  var ZHI_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];

  var STORE = { manifest: null };
  var state = {
    chart: null,
    bgId: 'bg_01', baseId: 'base_ox_m', outfitId: 'outfit_02', accId: 'acc_01',
    tint: '목',
    partnerZodiac: 'rabbit', partnerSex: 'f', partnerTint: '원본',
    mode: 'single', locked: false,
    score: 75, scoreAuto: true, autoScore: 75, headline: ''
  };

  /* =========================================================
     유틸
     ========================================================= */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function eclass(e) { return ELEM_CLASS[e] || 'to'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function todayKST() {
    return new Date(Date.now() + 32400000).toISOString().slice(0, 10);
  }
  function asset(file) { return 'assets/sajumung/' + file; }
  function byId(kind, id) {
    var list = STORE.manifest[kind];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function moodFor(score) { return score >= 90 ? '대박' : score <= 50 ? '조심' : '무난'; }
  function scoreClassFor(score) { return score >= 90 ? 'gold' : score <= 50 ? 'calm' : 'normal'; }

  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  /* =========================================================
     base PNG Canvas 틴트 (오행색)
     ========================================================= */
  var imgLoadCache = {};
  function loadImageEl(src) {
    if (imgLoadCache[src]) return imgLoadCache[src];
    imgLoadCache[src] = new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('img load fail')); };
      im.src = src;
    });
    return imgLoadCache[src];
  }
  var tintedURLCache = {};
  function baseTintURL(baseId, elem) {
    var item = byId('base', baseId);
    if (!item) return Promise.resolve('');
    if (elem === '원본' || !elem) return Promise.resolve(asset(item.file));
    var key = baseId + '|' + elem;
    if (tintedURLCache[key]) return tintedURLCache[key];
    tintedURLCache[key] = loadImageEl(asset(item.file)).then(function (img) {
      return PreviewUtil.tintToDataURL(img, elem);
    });
    return tintedURLCache[key];
  }

  /* =========================================================
     입력 폼 (실제 saju-mvp app.js 로직 그대로)
     ========================================================= */
  function fillSelect(sel, items) {
    sel.innerHTML = items.map(function (it) {
      return '<option value="' + it.value + '">' + esc(it.label) + '</option>';
    }).join('');
  }
  function bindSegmented(segSel, inputSel, onChange) {
    var seg = $(segSel), input = $(inputSel);
    $$('button', seg).forEach(function (btn) {
      btn.addEventListener('click', function () {
        $$('button', seg).forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        input.value = btn.getAttribute('data-value');
        if (onChange) onChange();
      });
    });
  }
  function currentCalendar() { return $('#calendar').value; }
  function currentYear() { return +$('#birth-year').value; }
  function currentMonth() { return +$('#birth-month').value; }

  function refreshDayOptions() {
    var cal = currentCalendar();
    var y = currentYear(), m = currentMonth();
    var leapBox = $('#lunar-leap');
    var maxDay, leapAvailable = false;
    if (cal === 'lunar') {
      var im = KoreanLunar.intercalationMonth(y);
      leapAvailable = im === m;
      if (!leapAvailable) leapBox.checked = false;
      maxDay = KoreanLunar.lunarMonthDays(y, m, leapAvailable && leapBox.checked);
    } else {
      maxDay = KoreanLunar.solarMonthDays(y, m);
    }
    var daySel = $('#birth-day');
    var prev = daySel.value ? +daySel.value : 15;
    var days = [];
    for (var d = 1; d <= maxDay; d++) days.push({ value: d, label: d + '일' });
    fillSelect(daySel, days);
    daySel.value = String(Math.min(prev, maxDay));

    leapBox.disabled = !leapAvailable;
    var wrap = $('#leap-wrap');
    wrap.classList.toggle('is-disabled', !leapAvailable);
    $('#leap-text').textContent = cal === 'lunar'
      ? (leapAvailable ? '음력 윤' + m + '월 (이 달에 윤달 있음)' : '음력 윤달 (이 달은 윤달 없음)')
      : '음력 윤달 (음력 선택 시)';
  }

  function updateDateUI() {
    var cal = currentCalendar();
    var y = currentYear(), m = currentMonth(), d = +$('#birth-day').value;
    var hint = $('#date-convert-hint');
    var leap = $('#lunar-leap').checked;
    if (cal === 'solar') {
      var l = KoreanLunar.solarToLunar(y, m, d);
      hint.innerHTML = l
        ? '양력 <b>' + y + '-' + pad(m) + '-' + pad(d) + '</b> = 음력 <b>' + l.year + '-' + pad(l.month) + '-' + pad(l.day) + '</b> (' + (l.isIntercalation ? '윤달' : '평달') + ')'
        : '날짜를 확인해 주세요.';
    } else {
      var s = KoreanLunar.lunarToSolar(y, m, d, leap);
      hint.innerHTML = s
        ? '음력 <b>' + y + '-' + pad(m) + '-' + pad(d) + (leap ? ' (윤달)' : '') + '</b> → 양력 <b>' + s.year + '-' + pad(s.month) + '-' + pad(s.day) + '</b>'
        : '해당 음력 날짜가 없습니다. 날짜를 다시 확인해 주세요.';
    }
    var unknown = $('#time-unknown').checked;
    var row = $('#time-row');
    row.classList.toggle('is-disabled', unknown);
    $('#birth-hour').disabled = unknown;
    $('#birth-minute').disabled = unknown;
  }

  function readForm() {
    var unknown = $('#time-unknown').checked;
    return {
      name: $('#name').value.trim(),
      gender: $('#gender').value,
      calendar: currentCalendar(),
      year: currentYear(),
      month: currentMonth(),
      day: +$('#birth-day').value,
      isLeapMonth: $('#lunar-leap').checked,
      hour: unknown ? null : +$('#birth-hour').value,
      minute: unknown ? null : +$('#birth-minute').value
    };
  }

  function initForm() {
    var years = [];
    for (var y = 1940; y <= 2026; y++) years.push({ value: y, label: y + '년' });
    fillSelect($('#birth-year'), years);
    $('#birth-year').value = '1990';

    var months = [];
    for (var m = 1; m <= 12; m++) months.push({ value: m, label: m + '월' });
    fillSelect($('#birth-month'), months);
    $('#birth-month').value = '5';

    var hours = [];
    for (var h = 0; h < 24; h++) {
      var zb = Math.floor(((h + 1) % 24) / 2);
      hours.push({ value: h, label: pad(h) + '시 (' + ZHI_KO[zb] + '시)' });
    }
    fillSelect($('#birth-hour'), hours);
    $('#birth-hour').value = '12';

    var mins = [0, 10, 20, 30, 40, 50].map(function (v) { return { value: v, label: pad(v) + '분' }; });
    fillSelect($('#birth-minute'), mins);
    $('#birth-minute').value = '0';

    refreshDayOptions();
    updateDateUI();

    bindSegmented('#gender-seg', '#gender');
    bindSegmented('#calendar-seg', '#calendar', function () {
      refreshDayOptions();
      updateDateUI();
    });

    $('#birth-year').addEventListener('change', function () { refreshDayOptions(); updateDateUI(); });
    $('#birth-month').addEventListener('change', function () { refreshDayOptions(); updateDateUI(); });
    $('#birth-day').addEventListener('change', updateDateUI);
    $('#lunar-leap').addEventListener('change', function () { refreshDayOptions(); updateDateUI(); });
    $('#time-unknown').addEventListener('change', updateDateUI);
    $('#birth-hour').addEventListener('change', updateDateUI);
    $('#birth-minute').addEventListener('change', updateDateUI);

    $('#saju-form').addEventListener('submit', onSubmit);
  }

  /* =========================================================
     폼 제출 → 실제 만세력 계산
     ========================================================= */
  function onSubmit(ev) {
    ev.preventDefault();
    var errEl = $('#form-error');
    var chart = SajuCore.calcSaju(readForm());
    if (chart.error) {
      errEl.textContent = chart.error;
      errEl.hidden = false;
      return;
    }
    errEl.hidden = true;
    state.chart = chart;
    applyChartDefaults(chart);
    showResult();
  }

  function applyChartDefaults(chart) {
    var zodiacCode = PreviewUtil.animalForKo(chart.zodiac) || 'rat';
    var sex = chart.input.gender === 'F' ? 'f' : 'm';
    var baseId = 'base_' + zodiacCode + '_' + sex;
    state.baseId = byId('base', baseId) ? baseId : 'base_ox_m';
    state.tint = PreviewUtil.elemForGan(chart.yearGan);

    var weakHanja = ELEM_HANJA[chart.ohaeng.weak[0]] || '木';
    var outfit = null, acc = null;
    STORE.manifest.outfit.forEach(function (o) { if (!outfit && o.ohaeng === weakHanja) outfit = o; });
    STORE.manifest.acc.forEach(function (a) { if (!acc && a.ohaeng === weakHanja) acc = a; });
    state.outfitId = (outfit || STORE.manifest.outfit[0]).id;
    state.accId = (acc || STORE.manifest.acc[0]).id;

    var sm = chart.solar.m;
    state.bgId = (sm >= 3 && sm <= 5) ? 'bg_06' : (sm >= 6 && sm <= 8) ? 'bg_02' : (sm >= 9 && sm <= 11) ? 'bg_04' : 'bg_05';

    var summary = SajuDaily.summary(chart, chart.input.gender);
    var d = SajuDaily.daily(summary, todayKST());
    state.autoScore = d.score;
    state.score = d.score;
    state.scoreAuto = true;
    state.headline = d.headline;

    state.partnerZodiac = zodiacCode === 'rabbit' ? 'horse' : 'rabbit';
    state.partnerSex = sex === 'm' ? 'f' : 'm';
    state.partnerTint = '원본';
    state.mode = 'single';
    state.locked = false;

    syncControls();
  }

  /* =========================================================
     컨트롤(칩·틴트·점수·모드) 구성
     ========================================================= */
  function buildPickers() {
    var man = STORE.manifest;
    var dots = { 목: PreviewUtil.OHAENG['목'].dot, 화: PreviewUtil.OHAENG['화'].dot, 토: PreviewUtil.OHAENG['토'].dot, 금: PreviewUtil.OHAENG['금'].dot, 수: PreviewUtil.OHAENG['수'].dot };
    function chip(kind, item, showDot) {
      var dot = showDot ? (item.ohaeng ? dots[HANJA_ELEM[item.ohaeng]] : '#d9cdb5') : null;
      return '<button type="button" class="pick" data-kind="' + kind + '" data-id="' + item.id + '" aria-pressed="false">' +
        (dot ? '<i style="background:' + dot + '"></i>' : '') + esc(item.label) + '</button>';
    }
    $('#pick-bg').innerHTML = man.bg.map(function (x) { return chip('bg', x, true); }).join('');
    $('#pick-base').innerHTML = man.base.map(function (x) { return chip('base', x, false); }).join('');
    $('#pick-outfit').innerHTML = man.outfit.map(function (x) { return chip('outfit', x, true); }).join('');
    $('#pick-acc').innerHTML = man.acc.map(function (x) { return chip('acc', x, true); }).join('');

    // 오행색 6버튼
    $('#tint-row').innerHTML = PreviewUtil.TINT_KEYS.map(function (k) {
      var m = PreviewUtil.tintMeta(k);
      var dotStyle = k === '원본'
        ? 'background:conic-gradient(#8ec3ef 0 25%,#f29b88 0 50%,#e7c164 0 75%,#6f7f9e 0 100%)'
        : 'background:' + m.dot;
      return '<button type="button" class="tint-btn" data-tint="' + k + '" aria-pressed="false">' +
        '<i style="' + dotStyle + '"></i>' + (k === '원본' ? '원본' : m.colorName) + '<em>' + (k === '원본' ? '기본' : m.hanja) + '</em></button>';
    }).join('');

    // 점수 프리셋
    function scoreBtn(value, label) {
      return '<button type="button" class="score-btn" data-score="' + value + '">' + label + '</button>';
    }
    $('#score-row').innerHTML =
      scoreBtn('auto', '자동 <span data-auto-score>—</span>') +
      scoreBtn('95', '95점<br>대박') +
      scoreBtn('75', '75점<br>무난') +
      scoreBtn('42', '42점<br>조심');

    // 상대(투샷) 컨트롤
    $('#partner-zodiac').innerHTML = PreviewUtil.ANIMAL_ORDER.map(function (code) {
      return '<option value="' + code + '">' + PreviewUtil.ANIMAL_KO[code] + '띠</option>';
    }).join('');
    $('#partner-tint').innerHTML = PreviewUtil.TINT_KEYS.map(function (k) {
      var m = PreviewUtil.tintMeta(k);
      return '<option value="' + k + '">' + (k === '원본' ? '원본' : m.colorName + '(' + m.hanja + ')') + '</option>';
    }).join('');
  }

  function syncControls() {
    // 픽 칩 active
    $$('.pick').forEach(function (b) {
      var kind = b.getAttribute('data-kind'), id = b.getAttribute('data-id');
      var cur = kind === 'bg' ? state.bgId : kind === 'base' ? state.baseId : kind === 'outfit' ? state.outfitId : state.accId;
      var on = id === cur;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    // 틴트
    $$('.tint-btn').forEach(function (b) {
      var on = b.getAttribute('data-tint') === state.tint;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    // 점수
    var autoTxt = $('[data-auto-score]');
    if (autoTxt) autoTxt.textContent = state.autoScore + '점';
    $$('.score-btn').forEach(function (b) {
      var v = b.getAttribute('data-score');
      var on = v === 'auto' ? state.scoreAuto : (!state.scoreAuto && state.score === Number(v));
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $('#score-range').value = state.score;
    $('#score-val').textContent = state.score + '점';
    $('#score-mood').textContent = moodFor(state.score);
    // 모드
    $$('#mode-seg button').forEach(function (b) {
      var on = b.getAttribute('data-mode') === state.mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $('#duo-panel').hidden = state.mode !== 'duo';
    $('#partner-zodiac').value = state.partnerZodiac;
    $('#partner-sex').value = state.partnerSex;
    $('#partner-tint').value = state.partnerTint;
    // 잠금
    var lb = $('#btn-lock');
    lb.classList.toggle('is-active', state.locked);
    lb.setAttribute('aria-pressed', state.locked ? 'true' : 'false');
    lb.textContent = state.locked ? '🔓 잠금 해제' : '🔒 잠금 프리뷰';
  }

  /* =========================================================
     무대 렌더링
     ========================================================= */
  var stageSeq = 0;
  async function renderStage() {
    if (!state.chart) return;
    var seq = ++stageSeq;
    var baseItem = byId('base', state.baseId);
    var bg = byId('bg', state.bgId), outfit = byId('outfit', state.outfitId), acc = byId('acc', state.accId);
    var chartElem = PreviewUtil.elemForGan(state.chart.yearGan);
    var aliasElem = state.tint === '원본' ? chartElem : state.tint;
    var alias = PreviewUtil.ninetyAlias(aliasElem, baseItem.zodiac);

    var baseUrl = await baseTintURL(baseItem.id, state.tint);
    var pBaseUrl = null, pAlias = '';
    if (state.mode === 'duo') {
      var pBaseId = 'base_' + state.partnerZodiac + '_' + state.partnerSex;
      pBaseUrl = await baseTintURL(pBaseId, state.partnerTint);
      pAlias = state.partnerTint === '원본'
        ? (PreviewUtil.ANIMAL_KO[state.partnerZodiac] + '띠')
        : PreviewUtil.ninetyAlias(state.partnerTint, state.partnerZodiac);
    }
    if (seq !== stageSeq) return;

    var cls = scoreClassFor(state.score), mood = moodFor(state.score);
    var stage = $('#pv-stage');
    stage.className = 'stage pv-stage' +
      (state.mode === 'duo' ? ' is-duo' : '') +
      (state.locked ? ' is-locked' : '') +
      (!state.locked && cls === 'gold' ? ' badge-gold' : '') +
      (!state.locked && cls === 'calm' ? ' badge-calm' : '');

    function figureHTML(bUrl, bLabel, o, a) {
      return '<div class="figure bob">' +
        '<img class="layer-base" src="' + bUrl + '" alt="' + esc(bLabel) + '">' +
        '<img class="layer-outfit" src="' + asset(o.file) + '" alt="' + esc(o.label) + '">' +
        '<img class="layer-acc sway" src="' + asset(a.file) + '" alt="' + esc(a.label) + '">' +
        '</div>';
    }
    var html = '';
    html += '<img class="stage-bg" src="' + asset(bg.file) + '" alt="' + esc(bg.label) + '">';
    html += '<div class="pos left">' + figureHTML(baseUrl, baseItem.label, outfit, acc) + '</div>';
    if (state.mode === 'duo') {
      var pBase = byId('base', 'base_' + state.partnerZodiac + '_' + state.partnerSex);
      html += '<div class="pos right">' + figureHTML(pBaseUrl, pBase.label, outfit, acc) + '</div>';
    }
    // 점수 오버레이 (코드/SVG)
    if (!state.locked && cls === 'gold') {
      html += '<div class="pv-crown" aria-hidden="true">' + PreviewCard.CROWN_SVG + '</div>';
      html += '<span class="pv-sprk s1 gold" aria-hidden="true">✦</span><span class="pv-sprk s2 gold" aria-hidden="true">✦</span>';
    } else if (!state.locked && cls === 'calm') {
      html += '<div class="pv-cloud" aria-hidden="true">' + PreviewCard.CLOUD_SVG + '</div>';
    } else if (!state.locked) {
      html += '<span class="pv-sprk s1" aria-hidden="true">✦</span><span class="pv-sprk s2" aria-hidden="true">✦</span>';
    }
    // 상단 칩
    var aliasChip = state.mode === 'duo' ? (alias + ' × ' + pAlias) : alias;
    html += '<span class="pv-chip tl">' + esc(aliasChip) + '</span>';
    html += '<span class="pv-chip tr' + (cls === 'gold' ? ' is-gold' : cls === 'calm' ? ' is-calm' : '') + '">오늘 ' + state.score + '점 · ' + mood + '</span>';
    if (state.locked) {
      html += '<div class="lock-veil"><span class="lock-ico">🔒</span><b>오늘 새 옷·행운템 입고 왔어요 🔒</b><small>잠금 프리뷰 — 실루엣만 보여요</small></div>';
    }
    stage.innerHTML = html;
    stage.setAttribute('aria-label',
      '사주콘 캐릭터 무대 — ' + alias + ', 오늘 ' + state.score + '점 ' + mood + '. 누르면 이미지와 한줄평을 공유합니다.');

    renderAliasRow(alias, pAlias);
  }

  function renderAliasRow(alias, pAlias) {
    var chart = state.chart;
    if (!chart) return;
    var chartElem = PreviewUtil.elemForGan(chart.yearGan);
    var cm = PreviewUtil.OHAENG[chartElem];
    var meta = state.tint === '원본' ? cm : PreviewUtil.OHAENG[state.tint];
    var gan = chart.pillars.year.gan, zhi = chart.pillars.year.zhi;
    var sub = '연주 ' + gan.hanja + zhi.hanja + '(' + gan.ko + zhi.ko + ') · ' + gan.elem + ELEM_HANJA[gan.elem] + ' — ' + PreviewUtil.ninetyAlias(chartElem, byId('base', state.baseId).zodiac);
    if (state.tint !== '원본' && state.tint !== chartElem) {
      sub = '연주 ' + gan.hanja + zhi.hanja + ' · 원래 ' + cm.colorName + ' · 선택 ' + meta.colorName + '(' + meta.hanja + ')';
    }
    var html = '<span class="alias-badge"><i style="background:' + meta.dot + '"></i>' + esc(alias) + '</span>' +
      '<span class="alias-sub">' + esc(sub) + '</span>';
    if (state.mode === 'duo' && pAlias) html += '<span class="alias-sub">+ ' + esc(pAlias) + '</span>';
    $('#alias-row').innerHTML = html;
  }

  /* =========================================================
     실제 계산 결과 영수증 (실서비스 app.js 마크업·클래스 재사용)
     ========================================================= */
  function timeKo(chart) {
    if (!chart.timeKnown) return '시간 모름';
    var h = chart.hour;
    var zb = Math.floor(((h + 1) % 24) / 2);
    return pad(h) + ':' + pad(chart.minute) + ' (' + ZHI_KO[zb] + '시)';
  }

  function pillarsHTML(c) {
    var cols = [c.pillars.year, c.pillars.month, c.pillars.day, c.pillars.time];
    var heads = ['연주', '월주', '일주', '시주'];
    var h = '<div class="pillar-grid" role="table" aria-label="사주팔자 4기둥">';
    h += '<div class="pillar-rowlabel" aria-hidden="true"></div>';
    heads.forEach(function (t, i) {
      h += '<div class="pillar-colhead' + (i === 2 ? ' is-day' : '') + '" role="columnheader">' + t + '</div>';
    });
    h += '<div class="pillar-rowlabel">천간</div>';
    cols.forEach(function (p, i) {
      if (!p) {
        h += '<div class="pcell is-unknown" role="cell"><span class="ss">천간</span><span class="ch">?</span><span class="ko">시간 모름</span></div>';
        return;
      }
      var g = p.gan; var isDay = i === 2;
      h += '<div class="pcell' + (isDay ? ' is-day' : ' bg-' + eclass(g.elem)) + '" role="cell">' +
        '<span class="ss' + (isDay ? ' is-self' : '') + '">' + (isDay ? '일간 · 나' : g.siShen) + '</span>' +
        '<span class="ch c-' + eclass(g.elem) + '">' + g.hanja + '</span>' +
        '<span class="ko">' + g.ko + g.elem + '</span></div>';
    });
    h += '<div class="pillar-rowlabel">지지</div>';
    cols.forEach(function (p, i) {
      if (!p) {
        h += '<div class="pcell is-unknown" role="cell"><span class="ss">지지</span><span class="ch">?</span><span class="ko">시간 모름</span></div>';
        return;
      }
      var z = p.zhi; var isDay = i === 2;
      h += '<div class="pcell' + (isDay ? ' is-day' : ' bg-' + eclass(z.elem)) + '" role="cell">' +
        '<span class="ss">' + z.siShen + '</span>' +
        '<span class="ch c-' + eclass(z.elem) + '">' + z.hanja + '</span>' +
        '<span class="ko">' + z.ko + z.elem + '</span></div>';
    });
    h += '</div>';
    return h;
  }

  function ohaengHTML(c) {
    var E = SajuCore.ELEMS;
    var o = c.ohaeng;
    var segs = E.filter(function (e) { return o.counts[e] > 0; }).map(function (e) {
      return '<div class="ohaeng-seg seg-' + eclass(e) + '" style="width:' + o.pct[e] + '%"></div>';
    }).join('');
    var rows = E.map(function (e) {
      var n = o.counts[e];
      var isStrong = o.strong.indexOf(e) >= 0;
      var isWeak = o.weak.indexOf(e) >= 0 && !isStrong;
      var tag = '';
      if (n === 0) tag = '<span class="tag tag-zero">비어 있음</span>';
      else if (isStrong && n >= 2) tag = '<span class="tag tag-strong">강</span>';
      else if (isWeak) tag = '<span class="tag tag-weak">약</span>';
      return '<li class="ohaeng-row">' +
        '<span class="ohaeng-name"><b class="c-' + eclass(e) + '">' + ELEM_HANJA[e] + '</b><span>' + e + '</span></span>' +
        '<span class="ohaeng-track"><span class="ohaeng-fill seg-' + eclass(e) + '" style="width:' + Math.max(o.pct[e], 4) + '%"></span></span>' +
        '<span class="ohaeng-val"><b>' + n + '개</b> ' + Math.round(o.pct[e]) + '%' + tag + '</span></li>';
    }).join('');
    var strongLabel = o.strong.join('·');
    var weakLabel = o.missing.length ? o.missing.join('·') : o.weak.join('·');
    var weakPhrase = o.missing.length ? '비어 있는 기운' : '가장 약한 기운';
    return '<div class="ohaeng-bar" role="img" aria-label="오행 밸런스 막대 차트">' + segs + '</div>' +
      '<ul class="ohaeng-list">' + rows + '</ul>' +
      '<p class="ohaeng-summary">가장 강한 기운 <b>' + strongLabel + '</b> · ' + weakPhrase + ' <b>' + weakLabel + '</b>' +
      (c.timeKnown ? '' : ' <span style="color:var(--ink-3)">(연·월·일 6글자 기준)</span>') + '</p>';
  }

  function yearHTML(c) {
    var y = SajuTexts.year2027(c);
    var relChips = c.year2027.relations.length
      ? c.year2027.relations.map(function (r) {
          return '<span class="rel-chip' + (r.tone === 'caution' ? ' is-caution' : '') + '">' + esc(r.text) + '</span>';
        }).join('')
      : '<span class="rel-chip">원국과 뚜렷한 합·충 없음 — 무난한 흐름</span>';
    return '<div class="year-block">' +
      '<div class="year-kicker"><span>2027 丁未年 · 정미년</span><span class="ss-pair">천간 ' + y.ganSiShen + ' · 지지 ' + y.zhiSiShen + '</span></div>' +
      '<div class="year-keyword">' + esc(y.keyword) + '</div>' +
      '<p class="year-line">' + esc(y.line) + '</p>' +
      '<p class="year-caution">주의: ' + esc(y.caution) + '</p>' +
      '<div class="year-rel">' + relChips + '</div></div>';
  }

  function renderReceipt(c) {
    var name = c.input.name ? esc(c.input.name) + ' 님' : '익명의 주인공';
    var genderTxt = c.input.gender === 'F' ? '여성' : '남성';
    var inputTypeTxt = c.input.calendar === 'lunar' ? '음력 입력' : '양력 입력';
    var no = SajuTexts.receiptNo(c);
    var free = SajuTexts.freeLine(c);
    var html = '' +
      '<header class="receipt-head">' +
        '<p class="receipt-kicker">2027 JEONGMI YEAR · SAJUCON</p>' +
        '<h1 class="receipt-title">사주콘 · 2027 정미년</h1>' +
        '<div class="receipt-no">No. 2027-' + no + ' · ISSUED ' + c.solarStr + '</div>' +
        '<div class="receipt-meta">' +
          '<b>' + name + '</b> · ' + genderTxt + ' · ' + inputTypeTxt + '<br>' +
          '양력 ' + c.solarStr + ' ' + timeKo(c) + ' · ' + c.lunarShort +
          '<span class="meta-sub">' + c.dayMaster.hanja + '(' + c.dayMaster.ko + ')' + c.dayMaster.elem + ' 일간 · ' + c.iljuLabel + ' · ' + c.zodiac + '띠</span>' +
          (c.daylightSavingNote ? '<span class="meta-sub" style="color:#8f2c1f">※ 1987~1988년 서머타임 기간 출생 — 서머타임 시각으로 기재된 경우 1시간을 빼고 다시 확인해 주세요.</span>' : '') +
        '</div>' +
      '</header>' +
      '<section class="sec">' +
        '<div class="sec-label">사주팔자 4기둥 <span>연·월·일·시' + (c.timeKnown ? '' : ' · 시간 모름') + '</span></div>' +
        pillarsHTML(c) +
        '<p class="pillar-note">일간 <b>' + c.dayMaster.hanja + '(' + c.dayMaster.ko + ')' + c.dayMaster.elem + '</b> = 나 · 월주는 절입 <b>' + c.jie.prev.ko + '</b>(' + c.jie.prev.label + ' KST) 이후 기준 · 자시 23:00부터 다음 날 일주' +
        (c.boundaryUnknown ? ' · <b>절입일 출생·시간 모름으로 12:00 기준</b>' : '') + '</p>' +
      '</section>' +
      '<section class="sec">' +
        '<div class="sec-label">오행 밸런스 <span>木 · 火 · 土 · 金 · 水</span></div>' +
        ohaengHTML(c) +
      '</section>' +
      '<section class="sec">' +
        '<div class="sec-label">무료 1줄 핵심 사주 <span>오늘의 사주콘</span></div>' +
        '<div class="free-block">' +
          '<blockquote class="free-quote">' + esc(free) + '</blockquote>' +
          '<div class="chips">' +
            '<span class="chip">일간 <b>' + c.dayMaster.hanja + ' ' + c.dayMaster.ko + c.dayMaster.elem + '</b></span>' +
            '<span class="chip">일주 <b>' + c.pillars.day.ganZhi + '</b></span>' +
            '<span class="chip">강한 기운 <b>' + c.ohaeng.strong[0] + ' ' + c.ohaeng.counts[c.ohaeng.strong[0]] + '개</b></span>' +
            (c.ohaeng.missing.length ? '<span class="chip">비어 있음 <b>' + c.ohaeng.missing.join('·') + '</b></span>' : '<span class="chip">약한 기운 <b>' + c.ohaeng.weak[0] + '</b></span>') +
          '</div>' +
        '</div>' +
      '</section>' +
      '<section class="sec">' +
        '<div class="sec-label">2027 정미년(丁未年) 한 줄 키워드 <span>천간 ' + c.year2027.ganSiShen + ' · 지지 ' + c.year2027.zhiSiShen + '</span></div>' +
        yearHTML(c) +
      '</section>' +
      '<footer class="receipt-foot">' +
        '<p class="legal-notice">입력하신 생년월일시는 서버로 전송·저장되지 않으며, 전통 명리학 기반 참고·재미용 서비스입니다.</p>' +
        '<div class="barcode" aria-hidden="true"></div>' +
        '<div class="foot-brand">SAJUCON</div>' +
      '</footer>';
    $('#receipt').innerHTML = html;
  }

  /* =========================================================
     결과 화면 전환 · 전체 렌더
     ========================================================= */
  function showResult() {
    $('#screen-input').hidden = true;
    $('#screen-result').hidden = false;
    syncControls();
    renderReceipt(state.chart);
    renderStage();
    window.scrollTo(0, 0);
  }

  function rerender() {
    syncControls();
    renderStage();
  }

  function backToForm() {
    $('#screen-result').hidden = true;
    $('#screen-input').hidden = false;
    window.scrollTo(0, 0);
  }

  /* =========================================================
     카드 모델 · 저장 · 공유
     ========================================================= */
  async function buildModel() {
    var chart = state.chart;
    var baseItem = byId('base', state.baseId);
    var bg = byId('bg', state.bgId), outfit = byId('outfit', state.outfitId), acc = byId('acc', state.accId);
    var chartElem = PreviewUtil.elemForGan(chart.yearGan);
    var aliasElem = state.tint === '원본' ? chartElem : state.tint;
    var alias = PreviewUtil.ninetyAlias(aliasElem, baseItem.zodiac);
    var baseUrl = await baseTintURL(baseItem.id, state.tint);
    var M = {
      isDuo: state.mode === 'duo',
      bg: asset(bg.file),
      base: baseUrl,
      outfit: asset(outfit.file),
      acc: asset(acc.file),
      alias: alias,
      score: state.score,
      mood: moodFor(state.score),
      scoreClass: scoreClassFor(state.score),
      headline: state.headline || '',
      date: todayKST()
    };
    if (M.isDuo) {
      var pBaseId = 'base_' + state.partnerZodiac + '_' + state.partnerSex;
      M.pBase = await baseTintURL(pBaseId, state.partnerTint);
      M.pOutfit = asset(outfit.file);
      M.pAcc = asset(acc.file);
      M.pAlias = state.partnerTint === '원본'
        ? (PreviewUtil.ANIMAL_KO[state.partnerZodiac] + '띠')
        : PreviewUtil.ninetyAlias(state.partnerTint, state.partnerZodiac);
    }
    return M;
  }

  function ensureUnlocked(what) {
    if (state.locked) {
      toast('잠금 프리뷰 상태예요 — 잠금을 풀면 ' + what + ' 수 있어요');
      return false;
    }
    return true;
  }

  var busy = false;
  async function doSavePNG() {
    if (!ensureUnlocked('저장할') || busy) return;
    busy = true;
    try {
      var M = await buildModel();
      var blob = await PreviewCard.renderPNGBlob(M);
      PreviewCard.downloadBlob(blob, 'sajumung_' + M.date + '.png');
      toast('PNG 카드를 저장했어요 (1080×1350)');
    } catch (e) {
      toast('PNG 저장에 실패했어요. 다시 시도해 주세요.');
    } finally { busy = false; }
  }

  async function doSaveGIF() {
    if (!ensureUnlocked('저장할') || busy) return;
    busy = true;
    var btn = $('#btn-save-gif');
    var old = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'GIF 만드는 중…';
    try {
      var M = await buildModel();
      var blob = await PreviewCard.renderGIFBlob(M);
      PreviewCard.downloadBlob(blob, 'sajumung_' + M.date + '.gif');
      toast('GIF 움짤을 저장했어요 (' + Math.round(blob.size / 1024) + 'KB)');
    } catch (e) {
      toast('GIF 저장에 실패했어요. 다시 시도해 주세요.');
    } finally {
      btn.disabled = false;
      btn.textContent = old;
      busy = false;
    }
  }

  async function doShare() {
    if (!ensureUnlocked('공유할') || busy) return;
    busy = true;
    try {
      var M = await buildModel();
      var res = await PreviewCard.shareImageWithText(M, { toast: toast });
      return res;
    } catch (e) {
      toast('공유 준비에 실패했어요. 다시 시도해 주세요.');
    } finally { busy = false; }
  }

  /* =========================================================
     이벤트 바인딩
     ========================================================= */
  function bindEvents() {
    // 픽 칩
    document.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('.pick') : null;
      if (btn) {
        var kind = btn.getAttribute('data-kind'), id = btn.getAttribute('data-id');
        if (kind === 'bg') state.bgId = id;
        else if (kind === 'base') state.baseId = id;
        else if (kind === 'outfit') state.outfitId = id;
        else if (kind === 'acc') state.accId = id;
        rerender();
        return;
      }
      var tb = ev.target.closest ? ev.target.closest('.tint-btn') : null;
      if (tb) {
        state.tint = tb.getAttribute('data-tint');
        rerender();
        return;
      }
      var sb = ev.target.closest ? ev.target.closest('.score-btn') : null;
      if (sb) {
        var v = sb.getAttribute('data-score');
        if (v === 'auto') { state.score = state.autoScore; state.scoreAuto = true; }
        else { state.score = Number(v); state.scoreAuto = false; }
        rerender();
        return;
      }
    });

    $('#score-range').addEventListener('input', function () {
      state.score = Number(this.value);
      state.scoreAuto = false;
      rerender();
    });

    $$('#mode-seg button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.mode = b.getAttribute('data-mode');
        rerender();
      });
    });
    $('#partner-zodiac').addEventListener('change', function () { state.partnerZodiac = this.value; rerender(); });
    $('#partner-sex').addEventListener('change', function () { state.partnerSex = this.value; rerender(); });
    $('#partner-tint').addEventListener('change', function () { state.partnerTint = this.value; rerender(); });

    $('#btn-random').addEventListener('click', function () {
      function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
      var man = STORE.manifest;
      state.bgId = pick(man.bg).id;
      state.baseId = pick(man.base).id;
      state.outfitId = pick(man.outfit).id;
      state.accId = pick(man.acc).id;
      rerender();
      toast('랜덤 착장을 입혔어요 🎲');
    });

    $('#btn-lock').addEventListener('click', function () {
      state.locked = !state.locked;
      rerender();
    });

    $('#btn-save-png').addEventListener('click', doSavePNG);
    $('#btn-save-gif').addEventListener('click', doSaveGIF);
    $('#btn-share-img').addEventListener('click', doShare);

    var stageEl = $('#pv-stage');
    stageEl.addEventListener('click', doShare);
    stageEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); doShare(); }
    });

    $('#btn-back').addEventListener('click', backToForm);
    $('#btn-again-bottom').addEventListener('click', backToForm);
  }

  /* =========================================================
     초기화
     ========================================================= */
  function init() {
    initForm();
    bindEvents();
    fetch('assets/sajumung/manifest.json')
      .then(function (r) { return r.json(); })
      .then(function (man) {
        STORE.manifest = man;
        buildPickers();
        syncControls();
        document.documentElement.setAttribute('data-preview-ready', '1');
      })
      .catch(function () {
        toast('에셋 매니페스트를 불러오지 못했어요.');
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // 검증/디버그용 핸들
  window.__preview = {
    state: state,
    manifest: function () { return STORE.manifest; },
    buildModel: buildModel,
    renderStage: renderStage,
    rerender: rerender,
    doSavePNG: doSavePNG,
    doSaveGIF: doSaveGIF,
    doShare: doShare,
    setState: function (patch) {
      Object.keys(patch).forEach(function (k) { state[k] = patch[k]; });
      rerender();
    },
    submit: function () {
      $('#saju-form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
  };
})();
