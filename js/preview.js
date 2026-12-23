/*
 * preview.js — 사주콘 (SAJUCON) v2 · PRIVATE SAJU EDITION
 *  - 실제 saju-mvp 프론트(saju-core.js · korean-lunar*.js · saju-texts.js · daily.js · lunar.js) 그대로 사용
 *  - 69장 실제 PNG + manifest.json 연결, CSS bob/sparkle/sway 라이브 애니메이션
 *  - 이미지 바로 아래 「내 사주 핵심 리딩」: 만세력 요약 칩 · 총운/연애/금전/건강/직장 5탭 · 2×2 요약표
 *  - 핵심 질의 4선 · 해당되는 행운 소품(≤3) · 매일 열리는 봉인 함(localStorage) · 인연 케미 감정(투샷)
 *  - 말풍선 한마디(자동/프리셋/직접 입력) · 60갑자 오행색 · 점수 뱃지 · PNG/GIF · 이미지+한마디 공유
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

  var GIFT_KEY = 'sajucong_giftbox_v1';
  var GIFTS = [
    { day: 1, kind: 'acc', id: 'acc_16', label: '반짝별 핀' },
    { day: 2, kind: 'outfit', id: 'outfit_15', label: '파랑 한복' },
    { day: 3, kind: 'acc', id: 'acc_03', label: '황금 방패' }
  ];

  var STORE = { manifest: null };
  var state = {
    chart: null,
    bgId: 'bg_01', baseId: 'base_ox_m', outfitId: 'outfit_02', accId: 'acc_01',
    tint: '목',
    partnerZodiac: 'rabbit', partnerSex: 'f', partnerTint: '원본',
    mode: 'single', locked: false,
    score: 75, scoreAuto: true, autoScore: 75, headline: '',
    tab: 'total', worry: null, chemiOpen: false,
    bubbleText: '',
    giftDays: 0, giftLastDate: '',
    reading: null,
    premium: null, premiumTab: 0, premiumTeaser: null, premiumData: null,
    ageVerified: false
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
  function todayElem() {
    var parts = todayKST().split('-').map(Number);
    var n = SajuCore.dayIndex(parts[0], parts[1], parts[2]);
    return SajuCore.ELEMS[SajuCore.GAN_ELEM[n % 10]];
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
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
     봉인 함 (출석 도장 · localStorage 데모)
     ========================================================= */
  function loadGift() {
    try {
      var raw = localStorage.getItem(GIFT_KEY);
      if (raw) {
        var g = JSON.parse(raw);
        state.giftDays = Math.max(0, Math.min(3, g.days | 0));
        state.giftLastDate = g.lastDate || '';
      }
    } catch (e) { /* 저장소 사용 불가 시 기본값 */ }
  }
  function saveGift() {
    try {
      localStorage.setItem(GIFT_KEY, JSON.stringify({ days: state.giftDays, lastDate: state.giftLastDate }));
    } catch (e) { /* ignore */ }
  }
  function checkIn() {
    var today = todayKST();
    if (state.giftDays >= 3) {
      toast('봉인 함 3일차 완주 · 모든 선물이 열려 있어요');
      return false;
    }
    if (state.giftLastDate === today) {
      toast('오늘은 이미 출석했어요 · 내일 또 만나요');
      return false;
    }
    state.giftDays += 1;
    state.giftLastDate = today;
    saveGift();
    var gift = GIFTS[state.giftDays - 1];
    if (gift.kind === 'acc') state.accId = gift.id;
    else if (gift.kind === 'outfit') state.outfitId = gift.id;
    toast('봉인 해제 · ' + state.giftDays + '일차 선물 「' + gift.label + '」 열림!');
    rerender();
    return true;
  }
  function nextDayTest() {
    if (state.giftDays >= 3) { toast('이미 3일차 완주예요'); return; }
    state.giftLastDate = '';
    saveGift();
    checkIn();
  }

  /* =========================================================
     폼 제출 → 실제 만세력 계산
     ========================================================= */
  function onSubmit(ev) {
    ev.preventDefault();
    if (!STORE.manifest) { toast('에셋을 불러오는 중이에요. 잠시 후 다시 시도해 주세요.'); return; }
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

    // 보완 오행 = 비어 있는 오행 → 가장 약한 오행
    var primary = chart.ohaeng.missing[0] || chart.ohaeng.weak[0];
    var pHanja = PreviewReading.HANJA[primary];
    var outfit = null, acc = null, bg = null;
    STORE.manifest.outfit.forEach(function (o) { if (!outfit && o.ohaeng === pHanja) outfit = o; });
    STORE.manifest.acc.forEach(function (a) { if (!acc && a.ohaeng === pHanja) acc = a; });
    STORE.manifest.bg.forEach(function (b) { if (!bg && b.ohaeng === pHanja) bg = b; });
    state.outfitId = (outfit || STORE.manifest.outfit[0]).id;
    state.accId = (acc || STORE.manifest.acc[0]).id;
    state.bgId = (bg || STORE.manifest.bg[0]).id;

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
    state.chemiOpen = false;
    state.locked = false;
    state.tab = 'total';
    state.worry = null;
    state.bubbleText = '';
    state.premium = null; state.premiumTab = 0; state.premiumTeaser = null; state.premiumData = null;
    var bi = $('#bubble-input'); if (bi) bi.value = '';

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

    // 상대(케미/투샷) 컨트롤
    $('#partner-zodiac').innerHTML = PreviewUtil.ANIMAL_ORDER.map(function (code) {
      return '<option value="' + code + '">' + PreviewUtil.ANIMAL_KO[code] + '띠</option>';
    }).join('');
    $('#partner-tint').innerHTML = PreviewUtil.TINT_KEYS.map(function (k) {
      var m = PreviewUtil.tintMeta(k);
      return '<option value="' + k + '">' + (k === '원본' ? '원본 (띠 기본)' : m.colorName + '(' + m.hanja + ')') + '</option>';
    }).join('');

    // 말풍선 프리셋
    $('#bubble-presets').innerHTML = PreviewReading.BUBBLE_PRESETS.map(function (p) {
      return '<button type="button" class="bubble-preset" data-bubble="' + esc(p) + '">' + esc(p) + '</button>';
    }).join('');
  }

  function syncControls() {
    $$('.pick').forEach(function (b) {
      var kind = b.getAttribute('data-kind'), id = b.getAttribute('data-id');
      var cur = kind === 'bg' ? state.bgId : kind === 'base' ? state.baseId : kind === 'outfit' ? state.outfitId : state.accId;
      var on = id === cur;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('.tint-btn').forEach(function (b) {
      var on = b.getAttribute('data-tint') === state.tint;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var autoTxt = $('[data-auto-score]');
    if (autoTxt) autoTxt.textContent = state.autoScore + '점';
    $$('.score-btn').forEach(function (b) {
      var v = b.getAttribute('data-score');
      var on = v === 'auto' ? state.scoreAuto : (!state.scoreAuto && state.score === Number(v));
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('#score-range')) {
      $('#score-range').value = state.score;
      $('#score-val').textContent = state.score + '점';
      $('#score-mood').textContent = moodFor(state.score);
    }
    $$('#mode-seg button').forEach(function (b) {
      var on = b.getAttribute('data-mode') === state.mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('#partner-zodiac')) {
      $('#partner-zodiac').value = state.partnerZodiac;
      $('#partner-sex').value = state.partnerSex;
      $('#partner-tint').value = state.partnerTint;
    }
    var lb = $('#btn-lock');
    if (lb) {
      lb.classList.toggle('is-active', state.locked);
      lb.setAttribute('aria-pressed', state.locked ? 'true' : 'false');
      lb.textContent = state.locked ? '잠금 해제' : '잠금 미리보기';
    }
    $$('.bubble-preset').forEach(function (b) {
      b.classList.toggle('is-active', state.bubbleText === b.getAttribute('data-bubble'));
    });
  }

  /* =========================================================
     별칭 · 케미 · 말풍선 계산
     ========================================================= */
  function aliasInfo() {
    var chart = state.chart;
    var chartElem = PreviewUtil.elemForGan(chart.yearGan);
    var aliasElem = state.tint === '원본' ? chartElem : state.tint;
    var zodiac = PreviewUtil.animalForKo(chart.zodiac) || 'rat';
    return {
      chartElem: chartElem,
      aliasElem: aliasElem,
      zodiac: zodiac,
      alias: PreviewUtil.ninetyAlias(aliasElem, zodiac),
      meta: PreviewUtil.OHAENG[aliasElem],
      chartMeta: PreviewUtil.OHAENG[chartElem]
    };
  }

  function currentChemi() {
    if (!state.chart || state.mode !== 'duo') return null;
    var chart = state.chart;
    var info = aliasInfo();
    var pZodiac = state.partnerZodiac;
    var pElem = PreviewReading.partnerElemFor(state.partnerTint, pZodiac);
    var pAlias = state.partnerTint === '원본'
      ? (PreviewUtil.ANIMAL_KO[pZodiac] + '띠')
      : PreviewUtil.ninetyAlias(state.partnerTint, pZodiac);
    return PreviewReading.buildChemi({
      myElem: info.aliasElem, myZodiac: info.zodiac, myAlias: info.alias,
      partnerElem: pElem, partnerZodiac: pZodiac, partnerAlias: pAlias
    });
  }

  function bubbleText() {
    if (state.bubbleText) return state.bubbleText;
    var sc = state.score;
    if (state.reading && state.reading.tabs && state.reading.tabs[state.tab]) sc = state.reading.tabs[state.tab].score;
    return PreviewReading.bubbleAuto(state.tab, sc, state.mode === 'duo');
  }

  /* =========================================================
     사주 감정 리포트 렌더
     ========================================================= */
  function buildReading() {
    if (!state.chart) return null;
    return PreviewReading.build(state.chart, { score: state.score, headline: state.headline, todayElem: todayElem() });
  }

  function renderSummary(R, info) {
    var chart = state.chart;
    var year = chart.pillars.year;
    var weakEl = R.missing.length ? R.missing[0] : R.weakElem;
    var weakLabel = R.missing.length ? '부족 오행' : '약한 오행';
    $('#saju-summary').innerHTML =
      '<span class="sum-chip sum-alias alias-badge"><i class="sum-dot" style="background:' + info.meta.dot + '"></i>' + esc(info.alias) + '</span>' +
      '<span class="sum-sep">·</span>' +
      '<span class="sum-chip">' + year.gan.hanja + year.zhi.hanja + '년</span>' +
      '<span class="sum-sep">·</span>' +
      '<span class="sum-chip sum-weak">' + weakLabel + ': ' + weakEl + '(' + PreviewReading.HANJA[weakEl] + ')</span>';
  }

  function renderTabs() {
    $$('#saju-tabs .saju-tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === state.tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function renderReadingCard(R) {
    var t = R.tabs[state.tab] || R.tabs.total;
    var chips = t.chips.map(function (c) {
      return '<span class="rc-chip">' + esc(c.label) + '<b>' + esc(c.value) + '</b></span>';
    }).join('');
    var card = $('#reading-card');
    card.setAttribute('data-tab', t.key);
    card.innerHTML =
      '<div class="rc-head">' +
        '<span class="rc-seal" aria-hidden="true">' + t.hanja + '</span>' +
        '<div class="rc-titles"><span class="rc-kicker">' + esc(t.sub) + '</span><h3 class="rc-title">' + esc(t.name) + '</h3></div>' +
        '<div class="rc-score"><b>' + t.score + '</b><span>점</span></div>' +
      '</div>' +
      '<div class="rc-meta">' +
        '<span class="rc-stars" aria-label="5점 만점에 ' + t.stars.filled + '점">' + t.stars.text + '</span>' +
        (t.mood ? '<span class="rc-grade is-mood">' + t.mood + '</span>' : '') +
        '<span class="rc-grade">' + esc(t.grade) + '</span>' +
      '</div>' +
      '<h4 class="rc-headline">' + esc(t.headline) + '</h4>' +
      '<p class="rc-line">' + esc(t.lines[0]) + '</p>' +
      '<p class="rc-line">' + esc(t.lines[1]) + '</p>' +
      '<div class="rc-chips">' + chips + '</div>';
    card.classList.remove('swap');
    void card.offsetWidth;
    card.classList.add('swap');
  }

  function renderMini(R) {
    $('#saju-grid').innerHTML = R.mini.map(function (m) {
      return '<button type="button" class="mini-cell' + (state.tab === m.key ? ' is-active' : '') + '" data-mini="' + m.key + '" aria-pressed="' + (state.tab === m.key ? 'true' : 'false') + '">' +
        '<div class="mini-top"><span class="mini-seal" aria-hidden="true">' + m.hanja + '</span><span class="mini-name">' + m.label + '</span><b class="mini-score">' + m.score + '</b></div>' +
        '<div class="mini-bar"><i style="width:' + m.score + '%"></i></div>' +
        '<p class="mini-short">' + esc(m.short) + '</p></button>';
    }).join('');
  }

  function renderWorries(R) {
    $('#worry-grid').innerHTML = R.worryOrder.map(function (k) {
      var w = R.worries[k];
      var on = state.worry === k;
      return '<button type="button" class="worry-btn' + (on ? ' is-active' : '') + '" data-worry="' + k + '" aria-expanded="' + (on ? 'true' : 'false') + '">' +
        '<span class="wb-num">' + w.num + '</span>' +
        '<span class="wb-label">' + esc(w.label) + '</span>' +
        '<span class="wb-sub">' + esc(w.sub) + '</span></button>';
    }).join('');

    var ans = $('#worry-answer');
    if (state.worry && R.worries[state.worry]) {
      var w = R.worries[state.worry];
      ans.hidden = false;
      ans.setAttribute('data-worry', w.key);
      ans.setAttribute('data-verdict', w.verdict.key);
      ans.innerHTML =
        '<div class="wa-head">' +
          '<span class="wa-seal v-' + w.verdict.key + '" aria-hidden="true">' + w.verdict.seal + '</span>' +
          '<div class="wa-titles"><span class="wa-verdict">' + w.verdict.label + ' · ' + esc(w.label) + '</span>' +
          '<h3 class="wa-headline">' + esc(w.headline) + '</h3></div>' +
        '</div>' +
        '<p class="wa-line">' + esc(w.lines[0]) + '</p>' +
        '<p class="wa-line">' + esc(w.lines[1]) + '</p>' +
        '<p class="wa-tip">' + esc(w.tip) + '</p>';
      ans.classList.remove('swap');
      void ans.offsetWidth;
      ans.classList.add('swap');
    } else {
      ans.hidden = true;
      ans.removeAttribute('data-worry');
      ans.removeAttribute('data-verdict');
      ans.innerHTML = '';
    }
  }

  function buildLucky(R) {
    if (!STORE.manifest) return [];
    var man = STORE.manifest;
    var primary = R.missing.length ? R.missing[0] : R.weakElem;
    var tEl = todayElem();
    var H = PreviewReading.HANJA;
    function accsOf(e) { return man.acc.filter(function (a) { return a.ohaeng === H[e]; }); }
    var pList = accsOf(primary);
    var tList = accsOf(tEl);
    var chosen = [];
    if (pList[0]) chosen.push({ item: pList[0], reason: (R.missing.length ? '부족한 ' : '약한 ') + primary + '(' + H[primary] + ') 기운을 채우는 대표 소품', cardReason: (R.missing.length ? '부족한 ' : '약한 ') + primary + '(' + H[primary] + ') 기운 보완' });
    if (pList[1]) chosen.push({ item: pList[1], reason: primary + '(' + H[primary] + ') 기운을 한 번 더 보태는 조합', cardReason: primary + '(' + H[primary] + ') 기운 보강' });
    var third = null;
    for (var i = 0; i < tList.length; i++) {
      var tid = tList[i].id;
      if (!chosen.some(function (c) { return c.item.id === tid; })) { third = tList[i]; break; }
    }
    var thirdReason, thirdCard;
    if (third) {
      thirdReason = tEl === primary
        ? '오늘 일진 ' + tEl + '(' + H[tEl] + ') 기운과 겹쳐 더 반가운 추천'
        : '오늘 일진 ' + tEl + '(' + H[tEl] + ') 기운을 받아 주는 추천';
      thirdCard = '오늘 일진 ' + tEl + '(' + H[tEl] + ') 기운 보완';
    } else {
      third = man.acc.filter(function (a) { return !chosen.some(function (c) { return c.item.id === a.id; }); })[0];
      thirdReason = '오늘의 흐름을 보태는 세 번째 소품';
      thirdCard = '오늘의 흐름을 보태는 소품';
    }
    if (third) chosen.push({ item: third, reason: thirdReason, cardReason: thirdCard });
    return chosen.slice(0, 3);
  }

  function hydrateThumbs(rootSel) {
    $$(rootSel + ' img[data-thumb]').forEach(function (img) {
      var url = img.getAttribute('data-thumb');
      PreviewUtil.cropThumb(url, 120).then(function (dataUrl) {
        if (img.isConnected) img.src = dataUrl;
      });
    });
  }

  function renderLucky(R) {
    var list = buildLucky(R);
    $('#lucky-row').innerHTML = list.map(function (x) {
      var worn = state.accId === x.item.id;
      return '<button type="button" class="lucky-item' + (worn ? ' is-worn' : '') + '" data-lucky="' + x.item.id + '" aria-pressed="' + (worn ? 'true' : 'false') + '">' +
        '<span class="lucky-thumb-wrap"><img class="lucky-thumb" data-thumb="' + asset(x.item.file) + '" src="' + PreviewUtil.transparentPNG() + '" alt="' + esc(x.item.label) + '" width="46" height="46"></span>' +
        '<span class="lucky-name">' + esc(x.item.label) + '</span>' +
        '<span class="lucky-reason">' + esc(x.reason) + '</span>' +
        '<span class="lucky-state">' + (worn ? '착용 중 · 해제' : '누르면 착용') + '</span></button>';
    }).join('');
    hydrateThumbs('#lucky-row');
  }

  function giftFile(g) {
    var item = byId(g.kind, g.id);
    return item ? item.file : '';
  }

  function renderGifts() {
    var today = todayKST();
    var html = GIFTS.map(function (g) {
      var unlocked = state.giftDays >= g.day;
      var worn = unlocked && ((g.kind === 'acc' && state.accId === g.id) || (g.kind === 'outfit' && state.outfitId === g.id));
      return '<button type="button" class="gift-slot' + (unlocked ? ' is-unlocked' : ' is-locked') + (worn ? ' is-worn' : '') + '" data-gift="' + g.day + '" aria-label="' + g.day + '일차 선물 ' + esc(g.label) + (unlocked ? ' · 열림' : ' · 봉인') + '">' +
        '<span class="gs-thumb"><img data-thumb="' + asset(giftFile(g)) + '" src="' + PreviewUtil.transparentPNG() + '" alt="" width="28" height="28"></span>' +
        '<span class="gs-info"><span class="gs-day">' + g.day + '일차 ' + (unlocked ? '해제' : '봉인') + '</span>' +
        '<span class="gs-name">' + esc(unlocked ? g.label : '???') + '</span></span></button>';
    }).join('');
    $('#gift-slots').innerHTML = html;
    hydrateThumbs('#gift-slots');
    $('#gift-progress').textContent = '출석 도장 ' + state.giftDays + '/3일차';
    var btn = $('#btn-checkin');
    if (state.giftDays >= 3) { btn.textContent = '3일차 완주'; btn.disabled = true; }
    else if (state.giftLastDate === today) { btn.textContent = '오늘 출석 완료'; btn.disabled = false; }
    else { btn.textContent = '오늘 출석'; btn.disabled = false; }
  }

  function renderChemi() {
    var panel = $('#chemi-panel');
    if (!panel) return;
    panel.hidden = !state.chemiOpen;
    var res = $('#chemi-result');
    var ch = state.mode === 'duo' ? currentChemi() : null;
    if (ch) {
      res.innerHTML =
        '<div class="chemi-card">' +
          '<div class="chemi-score"><span class="chemi-num">' + ch.score + '</span><span class="chemi-unit">점</span></div>' +
          '<div class="chemi-body">' +
            '<div class="chemi-pair"><span>' + esc(ch.myAlias) + '</span><span class="chemi-x">×</span><span>' + esc(ch.partnerAlias) + '</span></div>' +
            '<h3 class="chemi-headline">' + esc(ch.headline) + '</h3>' +
            '<p class="chemi-line">' + esc(ch.lines[0]) + '</p>' +
            '<p class="chemi-line">' + esc(ch.lines[1]) + '</p>' +
            '<div class="chemi-chips"><span>' + esc(ch.elemRel) + '</span><span>' + esc(ch.zhiRel) + '</span><span>' + esc(ch.grade) + '</span></div>' +
          '</div>' +
        '</div>' +
        '<p class="chemi-summary">' + esc(ch.summary) + '</p>';
    } else {
      res.innerHTML = '';
    }
  }

  /* =========================================================
     고민형 정밀 감정서 (유료 라인업 · 프리뷰 데모)
     상품 그리드 → 상세(첫 줄 공개 + 블러 본문 + 맛보기 말풍선)
     → 19+ 연령 확인 모달 → 데모 결제 모달 → 공유 티저 카드(본문 비노출)
     ========================================================= */
  var modalNext = null;

  function openModal(sel) { var m = $(sel); if (m) m.hidden = false; }
  function closeModal(sel) { var m = $(sel); if (m) m.hidden = true; }

  function premiumBadgesHTML(p) {
    var b = '';
    if (p.adult) b += '<span class="pc-badge is-19">19+</span>';
    if (p.badge === '인기') b += '<span class="pc-badge is-hot">인기</span>';
    else if (p.badge === '신규') b += '<span class="pc-badge is-new">신규</span>';
    return b;
  }

  function renderPremiumGrid() {
    var grid = $('#premium-grid');
    if (!grid || !window.PreviewPremium) return;
    grid.innerHTML = PreviewPremium.PRODUCTS.map(function (p) {
      var on = state.premium === p.id;
      return '<button type="button" class="premium-card' + (p.adult ? ' is-adult' : '') + (on ? ' is-active' : '') + '" role="listitem" data-premium="' + p.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="pc-top"><span class="pc-seal" aria-hidden="true">' + p.hanja + '</span><span class="pc-badges">' + premiumBadgesHTML(p) + '</span></span>' +
        '<span class="pc-name">' + esc(p.name) + '</span>' +
        '<span class="pc-line">' + esc(p.oneLiner) + '</span>' +
        '<span class="pc-foot"><span class="pc-price">' + PreviewPremium.won(p.price) + '</span><span class="pc-more">' + (on ? '보는 중' : '자세히 →') + '</span></span></button>';
    }).join('');
  }

  function premiumMonthsHTML(rows) {
    return '<div class="pr-months" aria-label="2027 정미년 12절월">' + rows.map(function (r) {
      return '<div class="pr-month tone-' + esc(r.tone) + '" data-month="' + esc(r.label) + '">' +
        '<span class="pr-month-label">' + esc(r.label) + '</span>' +
        '<span class="pr-month-range">' + esc(r.range) + ' · ' + esc(r.siShen) + '</span>' +
        '<span class="pr-month-tone">' + esc(r.toneLabel) + '</span></div>';
    }).join('') + '</div>';
  }

  function renderPremium() {
    renderPremiumGrid();
    var detail = $('#premium-detail');
    if (!detail) return;
    if (!state.premium || !state.chart || !window.PreviewPremium) {
      detail.hidden = true; detail.innerHTML = ''; state.premiumData = null; return;
    }
    var product = PreviewPremium.get(state.premium);
    if (!product) { state.premium = null; detail.hidden = true; detail.innerHTML = ''; state.premiumData = null; return; }
    var data = PreviewPremium.build(state.chart, state.premium, {
      partnerZodiac: state.partnerZodiac, partnerSex: state.partnerSex, partnerTint: state.partnerTint
    });
    if (!data) return;
    state.premiumData = data;
    var tabIdx = Math.max(0, Math.min(state.premiumTab || 0, data.tabs.length - 1));
    state.premiumTab = tabIdx;
    var t = data.tabs[tabIdx];

    var html = '';
    html += '<div class="pd-head">' +
      '<span class="pd-seal" aria-hidden="true">' + product.hanja + '</span>' +
      '<div class="pd-titles"><div class="pd-kicker">' + esc(product.worry) + ' · 정밀 감정서 ' + premiumBadgesHTML(product) + '</div>' +
      '<h3 class="pd-title">' + esc(product.name) + '</h3></div>' +
      '<button type="button" class="pd-close" id="btn-premium-close">닫기</button></div>';
    html += '<p class="pd-desc">' + esc(product.desc) + '</p>';
    html += '<div class="pd-meta-row"><span class="pd-price">' + PreviewPremium.won(product.price) + '</span>' +
      '<span class="pd-tier">' + esc(product.tier) + '</span>' +
      '<span class="pd-tier">' + data.tabs.length + '개 장</span></div>';
    html += '<div class="pd-inputs">' + data.inputs.map(function (c) { return '<span class="pd-chip">' + esc(c) + '</span>'; }).join('') + '</div>';

    if (product.partner) {
      var zOpts = PreviewUtil.ANIMAL_ORDER.map(function (code) {
        return '<option value="' + code + '"' + (code === state.partnerZodiac ? ' selected' : '') + '>' + PreviewUtil.ANIMAL_KO[code] + '띠</option>';
      }).join('');
      html += '<div class="pd-partner">' +
        '<label>상대 띠<select data-premium-partner="zodiac" aria-label="상대 띠">' + zOpts + '</select></label>' +
        '<label>상대 성별<select data-premium-partner="sex" aria-label="상대 성별">' +
          '<option value="f"' + (state.partnerSex === 'f' ? ' selected' : '') + '>여</option>' +
          '<option value="m"' + (state.partnerSex === 'm' ? ' selected' : '') + '>남</option></select></label>' +
        '</div>';
    }
    if (product.adult) {
      html += '<div class="pd-adult-note"><span class="pd-adult-19">19+</span><span><b>성인 전용 · 만 19세 이상 확인 완료.</b> 오행·일주·십신에 기반한 성향·표현·리듬·소통·배려 중심의 해설이며, 선정적·노골적 묘사는 담지 않습니다.</span></div>';
    }

    html += '<div class="pd-tabs" role="tablist" aria-label="' + esc(product.name) + ' 감정서 장">' +
      data.tabs.map(function (x, i) {
        return '<button type="button" class="pr-tab' + (i === tabIdx ? ' is-active' : '') + '" role="tab" data-pr-tab="' + i + '" aria-selected="' + (i === tabIdx ? 'true' : 'false') + '">' + esc(x.tab) + '</button>';
      }).join('') + '</div>';

    html += '<div class="pr-card" id="pr-card" data-pr-tab="' + tabIdx + '" data-locked="1" role="tabpanel">' +
      '<div class="pr-head"><span class="pr-seal" aria-hidden="true">' + t.hanja + '</span>' +
        '<div class="pr-titles"><span class="pr-kicker">고민형 정밀 감정서 · ' + (tabIdx + 1) + ' / ' + data.tabs.length + '</span>' +
        '<h4 class="pr-title">' + esc(t.tab) + '</h4></div>' +
        '<div class="pr-score"><b>' + t.score + '</b><span>점</span><span class="pr-grade">' + esc(t.grade) + '</span></div></div>' +
      '<h5 class="pr-headline">' + esc(t.headline) + '</h5>' +
      '<span class="pr-first-label">첫 줄 무료 공개</span>' +
      '<p class="pr-first">' + esc(t.firstLine) + '</p>' +
      '<div class="pr-lock-head"><span aria-hidden="true">🔒</span>본문 ' + t.body.length + '문단은 정밀 감정서 본문에서</div>' +
      '<div class="pr-blur-zone" role="button" tabindex="0" data-pr-lock="' + tabIdx + '" aria-label="잠긴 본문 맛보기 보기 — 누르면 궁금증 유발 문장이 열립니다">' +
        '<div class="pr-blur-text" aria-hidden="true">' + t.body.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' +
        '<span class="pr-blur-veil"><span>잠긴 본문 · 누르면 맛보기</span></span>' +
      '</div>';
    if (state.premiumTeaser === tabIdx) {
      html += '<div class="pr-teaser" role="status"><b>맛보기 말풍선</b>' + esc(t.teaser) + '</div>';
    }
    if (t.months && t.months.length) html += premiumMonthsHTML(t.months);
    html += '</div>';

    html += '<div class="pd-actions">' +
      '<button type="button" class="btn btn-primary" id="btn-premium-buy" data-pr-buy="' + product.id + '">결제하고 전체 보기 · ' + PreviewPremium.won(product.price) + '</button>' +
      '<button type="button" class="btn btn-outline" id="btn-premium-share">티저 카드</button></div>';
    html += '<p class="pd-footnote">* 프리뷰 데모: 실제 결제는 연결되지 않았습니다. 실서비스에서는 결제 후 카카오 채널·알림톡으로 본문이 발송되며, 외부 공유에는 티저 카드만 담깁니다.</p>';

    detail.className = 'premium-detail' + (product.adult ? ' is-adult' : '');
    detail.innerHTML = html;
    detail.hidden = false;
  }

  function scrollToPremiumDetail() {
    var d = $('#premium-detail');
    if (d && d.scrollIntoView) { try { d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* ignore */ } }
  }

  function openPremium(id) {
    var p = PreviewPremium.get(id);
    if (!p) return;
    if (p.adult && !state.ageVerified) {
      modalNext = function () {
        state.premium = id; state.premiumTab = 0; state.premiumTeaser = null;
        renderPremium(); scrollToPremiumDetail();
        toast('만 19세 이상 확인 완료 · 「' + p.name + '」을 열었어요');
      };
      openModal('#age-modal');
      return;
    }
    if (state.premium === id) { state.premium = null; state.premiumTeaser = null; renderPremium(); return; }
    state.premium = id; state.premiumTab = 0; state.premiumTeaser = null;
    renderPremium(); scrollToPremiumDetail();
  }

  function confirmAge() {
    state.ageVerified = true;
    closeModal('#age-modal');
    var next = modalNext; modalNext = null;
    if (typeof next === 'function') next();
  }
  function cancelAge() {
    modalNext = null;
    closeModal('#age-modal');
    toast('만 19세 이상 확인 후 열람할 수 있어요');
  }

  function requestBuy() {
    var p = PreviewPremium.get(state.premium);
    if (!p || !state.premiumData) return;
    if (p.adult && !state.ageVerified) {
      modalNext = requestBuy;
      openModal('#age-modal');
      return;
    }
    var data = state.premiumData;
    $('#pay-modal-name').textContent = p.name + (p.adult ? ' · 19+' : '');
    $('#pay-modal-price').textContent = PreviewPremium.won(p.price) + ' · 1회 결제(데모)';
    var items = (data.includes || []).slice();
    if (p.adult) items.push('성인 전용(19+) — 만 19세 이상 확인 완료');
    $('#pay-modal-list').innerHTML = items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    $('#pay-modal-text').innerHTML = '현재는 <b>프리뷰 에디션</b>이라 결제가 연결되지 않았습니다. 실서비스에서는 카카오페이·토스페이로 결제한 뒤 카카오 채널·알림톡으로 감정서를 보내 드립니다.';
    openModal('#pay-modal');
  }

  function teaserCardHTML(data) {
    var p = PreviewPremium.get(data.id);
    var c = PreviewPremium.teaserCard(p, state.chart);
    return '<span class="tc-badge' + (p.adult ? ' is-19' : '') + '">' + esc(p.adult ? '19+' : (p.badge || 'PREMIUM')) + '</span>' +
      '<div class="tc-brand">' + esc(c.brand) + '</div>' +
      '<div class="tc-edition">' + esc(c.edition) + '</div>' +
      '<div class="tc-seal" aria-hidden="true">' + c.seal + '</div>' +
      '<div class="tc-worry">' + esc(c.worry) + '</div>' +
      '<h3 class="tc-title" id="teaser-title">' + esc(c.title) + '</h3>' +
      '<p class="tc-line">' + esc(c.line) + '</p>' +
      '<div class="tc-price">' + esc(c.price) + '</div>' +
      '<div class="tc-divider"></div>' +
      '<div class="tc-foot">' + esc(c.footer) + '</div>' +
      '<div class="tc-note">' + esc(c.note) + '</div>';
  }

  function openTeaserModal() {
    var p = PreviewPremium.get(state.premium);
    if (!p || !state.premiumData) return;
    var card = $('#teaser-card');
    card.className = 'teaser-card' + (p.adult ? ' is-adult' : '');
    card.innerHTML = teaserCardHTML(state.premiumData);
    openModal('#teaser-modal');
  }

  async function shareTeaser() {
    var p = PreviewPremium.get(state.premium);
    if (!p) return;
    var text = PreviewPremium.shareText(p);
    try {
      if (navigator.share) {
        await navigator.share({ title: '사주콘 · ' + p.name, text: text });
        toast('티저 문구를 공유했어요');
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast('티저 문구를 복사했어요');
    } catch (e2) {
      toast(text);
    }
  }

  function bindPremiumEvents() {
    var sec = $('#premium-section');
    if (!sec) return;
    sec.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var card = t.closest('[data-premium]');
      if (card) { openPremium(card.getAttribute('data-premium')); return; }
      var tab = t.closest('.pr-tab[data-pr-tab]');
      if (tab) {
        state.premiumTab = Number(tab.getAttribute('data-pr-tab'));
        state.premiumTeaser = null;
        renderPremium();
        return;
      }
      var lock = t.closest('[data-pr-lock]');
      if (lock) {
        var idx = Number(lock.getAttribute('data-pr-lock'));
        state.premiumTeaser = (state.premiumTeaser === idx) ? null : idx;
        renderPremium();
        return;
      }
      if (t.closest('#btn-premium-close')) { state.premium = null; state.premiumTeaser = null; renderPremium(); return; }
      if (t.closest('#btn-premium-buy')) { requestBuy(); return; }
      if (t.closest('#btn-premium-share')) { openTeaserModal(); return; }
    });
    sec.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var t = ev.target;
      var lock = t && t.closest ? t.closest('[data-pr-lock]') : null;
      if (lock) { ev.preventDefault(); lock.click(); }
    });
    sec.addEventListener('change', function (ev) {
      var sel = ev.target && ev.target.closest ? ev.target.closest('[data-premium-partner]') : null;
      if (!sel) return;
      var kind = sel.getAttribute('data-premium-partner');
      if (kind === 'zodiac') state.partnerZodiac = sel.value;
      else if (kind === 'sex') state.partnerSex = sel.value;
      state.premiumTeaser = null;
      renderPremium();
    });
  }

  function bindModalEvents() {
    document.addEventListener('click', function (ev) {
      var c = ev.target && ev.target.closest ? ev.target.closest('[data-modal-close]') : null;
      if (!c) return;
      var w = c.getAttribute('data-modal-close');
      if (w === 'age') cancelAge();
      else if (w === 'pay') closeModal('#pay-modal');
      else if (w === 'teaser') closeModal('#teaser-modal');
    });
    $('#btn-age-confirm').addEventListener('click', confirmAge);
    $('#btn-age-cancel').addEventListener('click', cancelAge);
    $('#btn-pay-close').addEventListener('click', function () { closeModal('#pay-modal'); });
    $('#btn-pay-share').addEventListener('click', function () { closeModal('#pay-modal'); openTeaserModal(); });
    $('#btn-teaser-close').addEventListener('click', function () { closeModal('#teaser-modal'); });
    $('#btn-teaser-share').addEventListener('click', shareTeaser);
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      if ($('#age-modal') && !$('#age-modal').hidden) cancelAge();
      else if ($('#pay-modal') && !$('#pay-modal').hidden) closeModal('#pay-modal');
      else if ($('#teaser-modal') && !$('#teaser-modal').hidden) closeModal('#teaser-modal');
    });
  }

  function renderReading() {
    if (!state.chart) return;
    var R = buildReading();
    state.reading = R;
    var info = aliasInfo();
    renderSummary(R, info);
    renderTabs();
    renderReadingCard(R);
    renderMini(R);
    renderWorries(R);
    renderLucky(R);
    renderGifts();
    renderChemi();
    if (window.PreviewPremium) renderPremium();
  }

  /* =========================================================
     무대 렌더링
     ========================================================= */
  var stageSeq = 0;
  async function renderStage() {
    if (!state.chart) return;
    var seq = ++stageSeq;
    var baseItem = byId('base', state.baseId);
    var bg = byId('bg', state.bgId), outfit = byId('outfit', state.outfitId);
    var acc = state.accId ? byId('acc', state.accId) : null;
    var info = aliasInfo();
    var chartElem = info.chartElem;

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
        (a ? '<img class="layer-acc sway" src="' + asset(a.file) + '" alt="' + esc(a.label) + '">' : '') +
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
    // 말풍선 한마디 (얼굴·눈을 가리지 않는 상단 우측)
    html += '<div class="speech-bubble" id="speech-bubble" aria-live="polite"><span>' + esc(bubbleText()) + '</span></div>';
    // 점수 칩 (좌상단)
    html += '<span class="pv-chip tl' + (cls === 'gold' ? ' is-gold' : cls === 'calm' ? ' is-calm' : '') + '">오늘 ' + state.score + '점 · ' + mood + '</span>';
    if (state.mode === 'duo') {
      var ch = currentChemi();
      if (ch) html += '<span class="pv-chip bc">케미 ' + ch.score + '점</span>';
    }
    if (state.locked) {
      html += '<div class="lock-veil"><span class="lock-ico">🔒</span><b>오늘 새 옷·행운템 입고 왔어요 🔒</b><small>잠금 미리보기 — 실루엣만 보여요</small></div>';
    }
    stage.innerHTML = html;
    stage.setAttribute('aria-label',
      '사주콘 캐릭터 무대 — ' + info.alias + ', 오늘 ' + state.score + '점 ' + mood + '. 누르면 이미지와 한마디를 공유합니다.');
  }

  /* =========================================================
     만세력 상세 감정서 (영수증형 상세)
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
        '<p class="receipt-kicker">SAJUCON · PRIVATE SAJU EDITION</p>' +
        '<h1 class="receipt-title">사주 감정서</h1>' +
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
        '<div class="foot-brand">SAJUCON · PRIVATE SAJU EDITION</div>' +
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
    renderReading();
    renderStage();
    window.scrollTo(0, 0);
  }

  function rerender() {
    syncControls();
    renderReading();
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
    var bg = byId('bg', state.bgId), outfit = byId('outfit', state.outfitId);
    var acc = state.accId ? byId('acc', state.accId) : null;
    var info = aliasInfo();
    var chemi = currentChemi();
    var bubble = bubbleText();
    var baseUrl = await baseTintURL(baseItem.id, state.tint);
    var y27 = SajuTexts.year2027(chart);
    // 추천 행운 소품 (대표 소품 우선 2개) — 공유 카드 각주 · 공유 텍스트에 포함
    var luckySrc = buildLucky(state.reading || buildReading()).slice(0, 2);
    var lucky = [];
    for (var li = 0; li < luckySrc.length; li++) {
      var lx = luckySrc[li];
      lucky.push({
        id: lx.item.id, label: lx.item.label, reason: lx.cardReason || lx.reason,
        thumb: await PreviewUtil.cropThumb(asset(lx.item.file), 120)
      });
    }
    var M = {
      isDuo: state.mode === 'duo',
      bg: asset(bg.file),
      base: baseUrl,
      outfit: asset(outfit.file),
      acc: acc ? asset(acc.file) : PreviewUtil.transparentPNG(),
      alias: info.alias,
      score: state.score,
      mood: moodFor(state.score),
      scoreClass: scoreClassFor(state.score),
      headline: state.headline || '',
      bubble: bubble,
      chemi: chemi,
      keyword: y27.keyword,
      lucky: lucky,
      date: todayKST()
    };
    M.shareText = (chemi ? chemi.headline : (M.headline || '')) +
      (lucky.length ? ' · 추천 행운 소품: ' + lucky[0].label : '') + ' — 사주콘';
    if (M.isDuo) {
      var pBaseId = 'base_' + state.partnerZodiac + '_' + state.partnerSex;
      M.pBase = await baseTintURL(pBaseId, state.partnerTint);
      M.pOutfit = asset(outfit.file);
      M.pAcc = acc ? asset(acc.file) : PreviewUtil.transparentPNG();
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
      PreviewCard.downloadBlob(blob, 'sajucong_' + M.date + '.png');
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
      PreviewCard.downloadBlob(blob, 'sajucong_' + M.date + '.gif');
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
  function setTab(key) {
    if (!key) return;
    state.tab = key;
    rerender();
  }
  function setWorry(key) {
    state.worry = (state.worry === key) ? null : key;
    rerender();
    if (state.worry) {
      var ans = $('#worry-answer');
      if (ans && ans.scrollIntoView) {
        try { ans.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* ignore */ }
      }
    }
  }
  function openChemi() {
    state.chemiOpen = true;
    state.mode = 'duo';
    rerender();
    var p = $('#chemi-panel');
    if (p && p.scrollIntoView) {
      try { p.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { /* ignore */ }
    }
  }
  function closeChemi() {
    state.chemiOpen = false;
    state.mode = 'single';
    rerender();
  }

  function bindEvents() {
    // 탭
    $('#saju-tabs').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.saju-tab') : null;
      if (b) setTab(b.getAttribute('data-tab'));
    });
    // 2×2 요약표
    $('#saju-grid').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.mini-cell') : null;
      if (b) setTab(b.getAttribute('data-mini'));
    });
    // 핵심 질의 4선
    $('#worry-grid').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.worry-btn') : null;
      if (b) setWorry(b.getAttribute('data-worry'));
    });
    // 행운 소품 착용/해제
    $('#lucky-row').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.lucky-item') : null;
      if (!b) return;
      var id = b.getAttribute('data-lucky');
      var item = byId('acc', id);
      if (state.accId === id) { state.accId = ''; toast('「' + (item ? item.label : '소품') + '」 해제했어요'); }
      else { state.accId = id; toast('「' + (item ? item.label : '소품') + '」 착용!'); }
      rerender();
    });
    // 봉인 함 출석 + 슬롯 착용
    $('#btn-checkin').addEventListener('click', checkIn);
    $('#gift-slots').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.gift-slot') : null;
      if (!b) return;
      var day = Number(b.getAttribute('data-gift'));
      var g = GIFTS[day - 1];
      if (!g) return;
      if (state.giftDays < g.day) { toast('아직 봉인된 선물이에요 · 출석 체크로 열어 보세요'); return; }
      if (g.kind === 'acc') state.accId = g.id; else state.outfitId = g.id;
      toast('「' + g.label + '」 착용 완료');
      rerender();
    });
    $('#btn-next-day').addEventListener('click', nextDayTest);

    // 인연 케미 감정
    $('#btn-chemi-open').addEventListener('click', openChemi);
    $('#btn-chemi-close').addEventListener('click', closeChemi);
    $('#partner-zodiac').addEventListener('change', function () { state.partnerZodiac = this.value; rerender(); });
    $('#partner-sex').addEventListener('change', function () { state.partnerSex = this.value; rerender(); });
    $('#partner-tint').addEventListener('change', function () { state.partnerTint = this.value; rerender(); });

    // 말풍선 한마디
    $('#bubble-presets').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.bubble-preset') : null;
      if (!b) return;
      var txt = b.getAttribute('data-bubble');
      state.bubbleText = (state.bubbleText === txt) ? '' : txt;
      $('#bubble-input').value = state.bubbleText;
      rerender();
    });
    $('#btn-bubble-apply').addEventListener('click', function () {
      var v = ($('#bubble-input').value || '').trim().slice(0, 15);
      state.bubbleText = v;
      rerender();
      toast(v ? '말풍선 한마디를 바꿨어요' : '말풍선을 자동 문구로 되돌렸어요');
    });
    $('#bubble-input').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); $('#btn-bubble-apply').click(); }
    });
    $('#btn-bubble-auto').addEventListener('click', function () {
      state.bubbleText = '';
      $('#bubble-input').value = '';
      rerender();
      toast('말풍선을 자동 문구로 되돌렸어요');
    });

    // 서랍: 픽 칩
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
        state.chemiOpen = state.mode === 'duo';
        rerender();
      });
    });

    $('#btn-random').addEventListener('click', function () {
      function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
      var man = STORE.manifest;
      state.bgId = pick(man.bg).id;
      state.baseId = pick(man.base).id;
      state.outfitId = pick(man.outfit).id;
      state.accId = pick(man.acc).id;
      rerender();
      toast('랜덤 착장을 입혔어요');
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

    bindPremiumEvents();
    bindModalEvents();
  }

  /* =========================================================
     5탭 위치: 모바일 = 무대 바로 아래(공유 버튼 위) · 데스크톱 = 감정 카드 위
     탭 DOM은 #saju-tabs 하나만 쓰고, 뷰포트에 따라 자리만 옮긴다.
     ========================================================= */
  var TABS_DESKTOP = window.matchMedia ? window.matchMedia('(min-width: 860px)') : null;
  function placeTabs() {
    var tabs = $('#saju-tabs');
    var slot = $('#pv-tabs-slot');
    var host = $('#report-reading');
    if (!tabs || !slot || !host) return;
    if (TABS_DESKTOP && TABS_DESKTOP.matches) {
      if (tabs.parentNode !== host) host.insertBefore(tabs, host.firstChild);
      tabs.classList.remove('in-slot');
    } else {
      if (tabs.parentNode !== slot) slot.appendChild(tabs);
      tabs.classList.add('in-slot');
    }
  }
  if (TABS_DESKTOP) {
    if (TABS_DESKTOP.addEventListener) TABS_DESKTOP.addEventListener('change', placeTabs);
    else if (TABS_DESKTOP.addListener) TABS_DESKTOP.addListener(placeTabs);
  }

  /* =========================================================
     초기화
     ========================================================= */
  function init() {
    loadGift();
    initForm();
    placeTabs();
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
    reading: function () { return state.reading; },
    buildModel: buildModel,
    renderStage: renderStage,
    rerender: rerender,
    doSavePNG: doSavePNG,
    doSaveGIF: doSaveGIF,
    doShare: doShare,
    chemi: currentChemi,
    bubbleText: bubbleText,
    setTab: setTab,
    premium: function () { return state.premiumData; },
    openPremium: openPremium,
    requestBuy: requestBuy,
    openTeaser: openTeaserModal,
    checkIn: checkIn,
    nextDay: nextDayTest,
    setState: function (patch) {
      Object.keys(patch).forEach(function (k) { state[k] = patch[k]; });
      rerender();
    },
    submit: function () {
      $('#saju-form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
  };
})();
