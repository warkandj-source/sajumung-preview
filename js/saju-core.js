/*
 * saju-core.js — 사주팔자(四柱八字) 계산 코어
 * ------------------------------------------------------------------
 * - 음/양력 변환: KoreanLunar (KARI 기반 한국 음력 데이터, 1000~2050)
 * - 24절기 절입 시각: lunar-javascript v1.7.7 (MIT, 6tail)의 절기표를 사용.
 *   lunar-javascript 는 중국 표준시(UTC+8) 기준이므로 +60분 하여 한국 표준시(KST)로 보정한다.
 * - 년주: 입춘 절입 시각 기준
 * - 월주: 12절(입춘·경칩·청명·입하·망종·소서·입추·백로·한로·입동·대설·소한) 절입 시각 기준
 * - 일주: 율리우스일(JDN) 기반 60갑자 계산, 자시(23:00~00:59)는 23시부터 다음 날 일주(조자시설)
 * - 시주: 2시간 간격 지지 + 오서둔(五鼠遁) 시간 천간
 * - 시간 모름: 연·월·일 3기둥(6글자)만 계산, 시간이 걸린 절입일은 12:00 KST 기준으로 년/월주 판정
 * ------------------------------------------------------------------
 */
(function (global) {
  'use strict';

  var GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var GAN_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var ZHI_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var ZHI_ANIMAL = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];

  // 오행: 0 목, 1 화, 2 토, 3 금, 4 수
  var ELEMS = ['목', '화', '토', '금', '수'];
  var ELEMS_HANJA = ['木', '火', '土', '金', '水'];
  var GAN_ELEM = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  var ZHI_ELEM = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4]; // 子丑寅卯辰巳午未申酉戌亥
  var ZHI_MAIN_GAN = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8]; // 지지 본기 천간

  // 12절 (월주 경계). order 0 = 寅月(입춘)
  var JIE_NAMES = ['立春', '惊蛰', '清明', '立夏', '芒种', '小暑', '立秋', '白露', '寒露', '立冬', '大雪', '小寒'];
  var JIE_KO = ['입춘', '경칩', '청명', '입하', '망종', '소서', '입추', '백로', '한로', '입동', '대설', '소한'];
  var JIE_BRANCH = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1]; // 寅卯辰巳午未申酉戌亥子丑

  // 2027 정미년
  var Y2027_GAN = 3; // 丁
  var Y2027_ZHI = 7; // 未

  var TEN_GODS = {
    비견: { key: 'bigyeop', group: '비겁' },
    겁재: { key: 'geomjae', group: '비겁' },
    식신: { key: 'siksin', group: '식상' },
    상관: { key: 'sanggwan', group: '식상' },
    편재: { key: 'pyeonjae', group: '재성' },
    정재: { key: 'jeongjae', group: '재성' },
    편관: { key: 'pyeongwan', group: '관성' },
    정관: { key: 'jeonggwan', group: '관성' },
    편인: { key: 'pyeonin', group: '인성' },
    정인: { key: 'jeongin', group: '인성' }
  };

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function tenGod(dayGan, targetGan) {
    var de = GAN_ELEM[dayGan], te = GAN_ELEM[targetGan];
    var same = (dayGan % 2) === (targetGan % 2);
    if (de === te) return same ? '비견' : '겁재';
    if ((de + 1) % 5 === te) return same ? '식신' : '상관'; // 내가 생함
    if ((de + 2) % 5 === te) return same ? '편재' : '정재'; // 내가 극함
    if ((te + 2) % 5 === de) return same ? '편관' : '정관'; // 나를 극함
    return same ? '편인' : '정인'; // 나를 생함
  }

  function tenGodGroup(sishen) { return TEN_GODS[sishen].group; }

  // ---- Julian Day Number (Gregorian, noon-based integer) ----
  function jdn(y, m, d) {
    var a = Math.floor((14 - m) / 12);
    var y2 = y + 4800 - a;
    var m2 = m + 12 * a - 3;
    return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
  }

  // 2000-01-01 = 戊午(54) 기준. lunar_python 1900~2050 전 일자 대조 검증 완료.
  function dayIndex(y, m, d) {
    return ((jdn(y, m, d) + 49) % 60 + 60) % 60;
  }

  function nextDate(y, m, d) {
    var t = new Date(Date.UTC(y, m - 1, d));
    t.setUTCDate(t.getUTCDate() + 1);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }

  // ---- 절기 (KST 보정) ----
  function termFromSolar(s) {
    return {
      y: s.getYear(), m: s.getMonth(), d: s.getDay(),
      h: s.getHour(), mi: s.getMinute(), s: s.getSecond()
    };
  }

  // lunar-javascript 절기표는 중국 표준시(UTC+8) → +60분 하여 KST 로 보정
  function termToKstMs(t) {
    return Date.UTC(t.y, t.m - 1, t.d, t.h, t.mi, t.s) + 60 * 60 * 1000;
  }

  function termLabel(t) {
    return t.y + '-' + pad(t.m) + '-' + pad(t.d) + ' ' + pad(t.h) + ':' + pad(t.mi);
  }

  var jieCache = {};

  // 해당 태양년(sy)의 12절 목록 (sy-1 ~ sy+1 절기표 합집합, KST 보정, 시간순)
  function getJieList(sy) {
    if (jieCache[sy]) return jieCache[sy];
    var seen = {}, list = [];
    for (var y = sy - 1; y <= sy + 1; y++) {
      var table = Solar.fromYmd(y, 7, 1).getLunar().getJieQiTable();
      for (var i = 0; i < JIE_NAMES.length; i++) {
        var name = JIE_NAMES[i];
        var s = table[name];
        if (!s) continue;
        var t = termFromSolar(s);
        var key = name + '|' + t.y + '-' + t.m + '-' + t.d + ' ' + t.h + ':' + t.mi + ':' + t.s;
        if (seen[key]) continue;
        seen[key] = true;
        var kstDate = new Date(termToKstMs(t));
        var ky = kstDate.getUTCFullYear(), km = kstDate.getUTCMonth() + 1, kd = kstDate.getUTCDate();
        var kh = kstDate.getUTCHours(), kmi = kstDate.getUTCMinutes();
        list.push({
          name: name, ko: JIE_KO[i], order: i,
          y: t.y, m: t.m, d: t.d, h: t.h, mi: t.mi, s: t.s, // 절기표 원본(UTC+8)
          ky: ky, km: km, kd: kd, kh: kh, kmi: kmi,         // KST 보정값
          ms: termToKstMs(t),
          label: ky + '-' + pad(km) + '-' + pad(kd) + ' ' + pad(kh) + ':' + pad(kmi)
        });
      }
    }
    list.sort(function (a, b) { return a.ms - b.ms; });
    jieCache[sy] = list;
    return list;
  }

  function formatSolar(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }

  // ---- 메인: 사주 계산 ----
  function calcSaju(input) {
    // input: { name, gender:'M'|'F', calendar:'solar'|'lunar', year, month, day, isLeapMonth, hour (number|null), minute }
    var cal = input.calendar === 'lunar' ? 'lunar' : 'solar';
    var y = +input.year, m = +input.month, d = +input.day;
    var timeKnown = input.hour !== null && input.hour !== undefined;
    var hour = timeKnown ? +input.hour : 12;
    var minute = timeKnown ? (+input.minute || 0) : 0;

    var solar, lunar;
    if (cal === 'lunar') {
      var conv = KoreanLunar.lunarToSolar(y, m, d, !!input.isLeapMonth);
      if (!conv) return { error: '음력 날짜를 확인해 주세요. (지원 범위 1000~2050년, 해당 연도에 윤달이 없으면 윤달 선택 불가)' };
      solar = { y: conv.year, m: conv.month, d: conv.day };
      lunar = { y: y, m: m, d: d, isIntercalation: !!input.isLeapMonth };
    } else {
      var l = KoreanLunar.solarToLunar(y, m, d);
      if (!l) return { error: '양력 날짜를 확인해 주세요. (지원 범위 1000-02-13 ~ 2050-12-31)' };
      solar = { y: y, m: m, d: d };
      lunar = { y: l.year, m: l.month, d: l.day, isIntercalation: l.isIntercalation };
    }

    var sy = solar.y, sm = solar.m, sd = solar.d;
    var birthMs = Date.UTC(sy, sm - 1, sd, hour, minute, 0);
    var birthMsExact = Date.UTC(sy, sm - 1, sd, hour, minute, 0);

    var jie = getJieList(sy);

    // 입춘(태양년 sy) 찾기
    var lichun = null;
    for (var i = 0; i < jie.length; i++) {
      if (jie[i].name === '立春' && jie[i].ky === sy) { lichun = jie[i]; break; }
    }
    if (!lichun) return { error: '절기 데이터를 불러오지 못했습니다.' };

    // 년주
    var sajuYear = birthMsExact >= lichun.ms ? sy : sy - 1;
    var yIdx = ((sajuYear - 4) % 60 + 60) % 60;
    var yearGan = yIdx % 10, yearZhi = yIdx % 12;

    // 월주: birth 이전 마지막 절
    var prevJie = null, nextJie = null;
    for (var j = 0; j < jie.length; j++) {
      if (jie[j].ms <= birthMsExact) prevJie = jie[j];
      else if (!nextJie) nextJie = jie[j];
    }
    if (!prevJie) return { error: '절기 데이터 범위를 벗어났습니다.' };
    var monthOrder = prevJie.order;
    var monthBranch = JIE_BRANCH[monthOrder];
    var monthGan = ((yearGan % 5) * 2 + 2 + monthOrder) % 10;

    // 일주 (23:00 이후는 다음 날 일주 — 조자시설)
    var dayDate = (timeKnown && hour >= 23) ? nextDate(sy, sm, sd) : { y: sy, m: sm, d: sd };
    var dIdx = dayIndex(dayDate.y, dayDate.m, dayDate.d);
    var dayGan = dIdx % 10, dayZhi = dIdx % 12;

    // 시주
    var timeGan = null, timeZhi = null;
    if (timeKnown) {
      timeZhi = Math.floor(((hour + 1) % 24) / 2);
      timeGan = ((dayGan % 5) * 2 + timeZhi) % 10;
    }

    var summary = summarize(yearGan, yearZhi, monthGan, monthBranch, dayGan, dayZhi, timeGan, timeZhi);

    // 절입일 경계 + 시간 모름 안내
    var boundaryUnknown = !timeKnown && (
      (prevJie.ky === sy && prevJie.km === sm && prevJie.kd === sd) ||
      (lichun.ky === sy && lichun.km === sm && lichun.kd === sd)
    );

    var lunarLeapText = lunar.isIntercalation ? '윤' : '';
    var lunarStr = formatSolar(lunar.y, lunar.m, lunar.d) + ' ' + (lunar.isIntercalation ? '(윤달)' : '(평달)');

    var chart = {
      input: {
        name: (input.name || '').trim(), gender: input.gender === 'F' ? 'F' : 'M',
        calendar: cal, year: y, month: m, day: d, isLeapMonth: !!input.isLeapMonth,
        timeKnown: timeKnown, hour: timeKnown ? hour : null, minute: timeKnown ? minute : null
      },
      solar: solar, lunar: lunar,
      solarStr: formatSolar(sy, sm, sd),
      lunarStr: lunarStr,
      lunarShort: '음력 ' + lunar.y + '.' + lunar.m + '.' + lunar.d + (lunar.isIntercalation ? '(윤)' : ''),
      timeKnown: timeKnown,
      hour: timeKnown ? hour : null, minute: timeKnown ? minute : null,
      birthMs: birthMs,
      daylightSavingNote: (sy === 1987 || sy === 1988) && sm >= 5 && sm <= 10,
      sajuYear: sajuYear,
      ...summary,
      jie: {
        prev: { name: prevJie.name, ko: prevJie.ko, label: prevJie.label, y: prevJie.ky, m: prevJie.km, d: prevJie.kd, h: prevJie.kh, mi: prevJie.kmi },
        next: nextJie ? { name: nextJie.name, ko: nextJie.ko, label: nextJie.label } : null,
        lichun: { name: '입춘', label: lichun.label }
      },
      boundaryUnknown: boundaryUnknown
    };
    return chart;
  }

  // Shared by the local calendar and the date-free server validator.
  function summarize(yearGan, yearZhi, monthGan, monthBranch, dayGan, dayZhi, timeGan, timeZhi) {
    var timeKnown = timeGan !== null;
    function mkPillar(gan, zhi, label) {
      var g = {
        hanja: GAN[gan], ko: GAN_KO[gan], elem: ELEMS[GAN_ELEM[gan]], elemHanja: ELEMS_HANJA[GAN_ELEM[gan]],
        siShen: label === '일주' ? '일간' : tenGod(dayGan, gan)
      };
      var z = {
        hanja: ZHI[zhi], ko: ZHI_KO[zhi], elem: ELEMS[ZHI_ELEM[zhi]], elemHanja: ELEMS_HANJA[ZHI_ELEM[zhi]],
        siShen: tenGod(dayGan, ZHI_MAIN_GAN[zhi])
      };
      return {
        label: label,
        gan: g, zhi: z,
        ganZhi: g.hanja + z.hanja,
        ganZhiKo: g.ko + z.ko,
        ganZhiSiShen: g.siShen + '/' + z.siShen
      };
    }

    var pillars = {
      year: mkPillar(yearGan, yearZhi, '연주'),
      month: mkPillar(monthGan, monthBranch, '월주'),
      day: mkPillar(dayGan, dayZhi, '일주'),
      time: timeKnown ? mkPillar(timeGan, timeZhi, '시주') : null
    };

    // 오행 분포 (천간·지지 8글자, 시간 모름이면 6글자)
    var counts = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
    function addElem(e) { counts[e] += 1; }
    addElem(pillars.year.gan.elem); addElem(pillars.year.zhi.elem);
    addElem(pillars.month.gan.elem); addElem(pillars.month.zhi.elem);
    addElem(pillars.day.gan.elem); addElem(pillars.day.zhi.elem);
    if (pillars.time) { addElem(pillars.time.gan.elem); addElem(pillars.time.zhi.elem); }
    var total = timeKnown ? 8 : 6;
    var pct = {}, maxC = 0, minC = 99;
    ELEMS.forEach(function (e) { maxC = Math.max(maxC, counts[e]); minC = Math.min(minC, counts[e]); });
    ELEMS.forEach(function (e) { pct[e] = Math.round((counts[e] / total) * 1000) / 10; });
    var strong = ELEMS.filter(function (e) { return counts[e] === maxC; });
    var weak = ELEMS.filter(function (e) { return counts[e] === minC; });
    var missing = ELEMS.filter(function (e) { return counts[e] === 0; });

    // 십신 분포 (시간 모름이면 시간 제외)
    var siShenCount = {};
    Object.keys(TEN_GODS).forEach(function (k) { siShenCount[k] = 0; });
    [
      [yearGan, 'gan'], [ZHI_MAIN_GAN[yearZhi], 'zhi'],
      [monthGan, 'gan'], [ZHI_MAIN_GAN[monthBranch], 'zhi'],
      [dayGan, 'self'], [ZHI_MAIN_GAN[dayZhi], 'zhi']
    ].forEach(function (p) {
      if (p[1] === 'self') return;
      siShenCount[tenGod(dayGan, p[0])] += 1;
    });
    if (timeKnown) {
      siShenCount[tenGod(dayGan, timeGan)] += 1;
      siShenCount[tenGod(dayGan, ZHI_MAIN_GAN[timeZhi])] += 1;
    }
    function groupCount(g) {
      var n = 0;
      Object.keys(TEN_GODS).forEach(function (k) { if (TEN_GODS[k].group === g) n += siShenCount[k]; });
      return n;
    }
    var groups = { 비겁: groupCount('비겁'), 식상: groupCount('식상'), 재성: groupCount('재성'), 관성: groupCount('관성'), 인성: groupCount('인성') };

    // 2027 정미년 관계
    var y27GanSiShen = tenGod(dayGan, Y2027_GAN);
    var y27ZhiSiShen = tenGod(dayGan, ZHI_MAIN_GAN[Y2027_ZHI]);
    var allZhi = [
      { pos: '년지', idx: yearZhi }, { pos: '월지', idx: monthBranch }, { pos: '일지', idx: dayZhi }
    ];
    if (timeKnown) allZhi.push({ pos: '시지', idx: timeZhi });
    var allGan = [{ pos: '연간', idx: yearGan }, { pos: '월간', idx: monthGan }, { pos: '일간', idx: dayGan }];
    if (timeKnown) allGan.push({ pos: '시간', idx: timeGan });

    var relations = [];
    // 지지 관계 with 未(7)
    var zhiRel = {
      6: { type: '육합', tone: 'good', text: '午未 육합 — 사람과 인연이 힘이 되는 해' },
      1: { type: '충', tone: 'caution', text: '丑未 충 — 이동·변동이 큰 대신 판이 바뀌는 해' },
      11: { type: '삼합', tone: 'good', text: '亥卯未 삼합 — 협업·성장의 기운이 모이는 해' },
      3: { type: '삼합', tone: 'good', text: '亥卯未 삼합 — 협업·성장의 기운이 모이는 해' },
      0: { type: '해', tone: 'caution', text: '子未 해 — 가까운 사이의 미묘한 마찰을 조심' },
      10: { type: '형·파', tone: 'caution', text: '未戌 형·파 — 감정 소화와 계약 관계를 살펴야 하는 해' }
    };
    var relKeys = {};
    allZhi.forEach(function (z) {
      var r = zhiRel[z.idx];
      if (!r) return;
      var k = r.type + ':' + ZHI[z.idx];
      if (relKeys[k]) return;
      relKeys[k] = true;
      relations.push({ kind: 'zhi', type: r.type, tone: r.tone, with: z.pos + ' ' + ZHI[z.idx] + '(' + ZHI_KO[z.idx] + ')', text: r.text, branch: z.idx });
    });
    // 천간 관계 with 丁(3)
    var ganRelSeen = {};
    allGan.forEach(function (g) {
      if (g.idx === 8 && !ganRelSeen['壬']) { ganRelSeen['壬'] = true; relations.push({ kind: 'gan', type: '천간합', tone: 'good', with: g.pos + ' 壬', text: '丁壬 합 — 귀인·협업운이 붙는 해', stem: 8 }); }
      if (g.idx === 9 && !ganRelSeen['癸']) { ganRelSeen['癸'] = true; relations.push({ kind: 'gan', type: '천간충', tone: 'caution', with: g.pos + ' 癸', text: '丁癸 충 — 말실수·계약 착오를 조심', stem: 9 }); }
      if (g.idx === 3 && !ganRelSeen['丁']) { ganRelSeen['丁'] = true; relations.push({ kind: 'gan', type: '동일 천간', tone: 'neutral', with: g.pos + ' 丁', text: '丁이 원국에 이미 있어 비견 기운이 겹침 — 경쟁심 관리', stem: 3 }); }
    });
    // 대표 관계 (충 > 합 > 삼합 > 형파 > 해 > 천간충 > 천간합 ...)
    var toneOrder = { 충: 0, 육합: 1, 삼합: 2, '형·파': 3, 해: 4, 천간충: 5, 천간합: 6, '동일 천간': 7 };
    var primary = null;
    relations.forEach(function (r) {
      if (!primary || (toneOrder[r.type] !== undefined && toneOrder[r.type] < toneOrder[primary.type])) primary = r;
    });

    var year2027 = {
      gan: '丁', zhi: '未', ganKo: '정', zhiKo: '미', ganZhi: '丁未', ganZhiKo: '정미',
      ganElem: '화', zhiElem: '토',
      ganSiShen: y27GanSiShen, zhiSiShen: y27ZhiSiShen,
      relations: relations,
      primaryRelation: primary
    };

    return {
      yearGan: yearGan, yearZhi: yearZhi, monthGan: monthGan, monthBranch: monthBranch,
      dayGan: dayGan, dayZhi: dayZhi, timeGan: timeGan, timeZhi: timeZhi,
      pillars: pillars,
      dayMaster: { hanja: GAN[dayGan], ko: GAN_KO[dayGan], elem: ELEMS[GAN_ELEM[dayGan]], elemHanja: ELEMS_HANJA[GAN_ELEM[dayGan]] },
      dayMasterLabel: GAN[dayGan] + '(' + GAN_KO[dayGan] + ')' + ELEMS[GAN_ELEM[dayGan]],
      iljuLabel: GAN[dayGan] + ZHI[dayZhi] + '일주(' + GAN_KO[dayGan] + ZHI_KO[dayZhi] + '일주)',
      zodiac: ZHI_ANIMAL[yearZhi],
      ohaeng: { counts: counts, pct: pct, total: total, strong: strong, weak: weak, missing: missing },
      siShenCount: siShenCount, groups: groups,
      year2027: year2027
    };
  }

  // ---- 2027 정미년 12절월 (입춘 ~ 다음 해 입춘) ----
  var monthsCache = null;
  function months2027() {
    if (monthsCache) return monthsCache;
    // 2027 정미년: 입춘(2027-02)부터 소한(2028-01)까지, 다음 입춘(2028-02) 전까지
    var list = getJieList(2027);
    var list2028 = getJieList(2028);
    var byOrder = {};
    // 2027년 입춘~대설, 2028년 소한/입춘
    var startIdx = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].name === '立春' && list[i].ky === 2027) { startIdx = i; break; }
    }
    var seq = list.slice(startIdx);
    for (var k = 0; k < list2028.length && seq.length < 13; k++) {
      if (list2028[k].ms > seq[seq.length - 1].ms) seq.push(list2028[k]);
    }
    // seq[0] = 입춘 2027(寅月), seq[12] = 입춘 2028 (종료 경계)
    var out = [];
    for (var o = 0; o < 12; o++) {
      var st = seq[o], en = seq[o + 1];
      var mg = ((Y2027_GAN % 5) * 2 + 2 + o) % 10;
      var zb = JIE_BRANCH[o];
      // 양력 기준 대표 월 (절입 시작이 15일 이후면 그 달, 아니면다음 달 중간값 대신 시작일 기준 월)
      var midMs = st.ms + (en.ms - st.ms) / 2;
      var mid = new Date(midMs);
      out.push({
        order: o, termKo: JIE_KO[o],
        monthGan: mg, monthBranch: zb,
        ganZhi: GAN[mg] + ZHI[zb], ganZhiKo: GAN_KO[mg] + ZHI_KO[zb],
        start: { y: st.ky, m: st.km, d: st.kd, h: st.kh, mi: st.kmi, label: st.label, term: JIE_KO[o] },
        end: { y: en.ky, m: en.km, d: en.kd, h: en.kh, mi: en.kmi, label: en.label, term: en.name },
        midMonth: mid.getUTCMonth() + 1,
        rangeLabel: (st.km + '.' + pad(st.kd)) + '~' + (en.km + '.' + pad(en.kd))
      });
    }
    monthsCache = out;
    return out;
  }

  // 차트 기준 2027 월별 십신
  function year2027Months(chart) {
    var dayGan = chart.dayGan;
    return months2027().map(function (m) {
      var ganSS = tenGod(dayGan, m.monthGan);
      var zhiSS = tenGod(dayGan, ZHI_MAIN_GAN[m.monthBranch]);
      return {
        order: m.order, termKo: m.termKo,
        ganZhi: m.ganZhi, ganZhiKo: m.ganZhiKo,
        start: m.start, end: m.end, midMonth: m.midMonth, rangeLabel: m.rangeLabel,
        ganSiShen: ganSS, zhiSiShen: zhiSS,
        ganGroup: tenGodGroup(ganSS), zhiGroup: tenGodGroup(zhiSS),
        strong: tenGodGroup(ganSS) === tenGodGroup(zhiSS)
      };
    });
  }

  global.SajuCore = {
    GAN: GAN, GAN_KO: GAN_KO, ZHI: ZHI, ZHI_KO: ZHI_KO, ZHI_ANIMAL: ZHI_ANIMAL,
    ELEMS: ELEMS, ELEMS_HANJA: ELEMS_HANJA, GAN_ELEM: GAN_ELEM, ZHI_ELEM: ZHI_ELEM,
    JIE_NAMES: JIE_NAMES, JIE_KO: JIE_KO,
    tenGod: tenGod, tenGodGroup: tenGodGroup, TEN_GODS: TEN_GODS,
    jdn: jdn, dayIndex: dayIndex,
    getJieList: getJieList,
    calcSaju: calcSaju, summarize: summarize,
    months2027: months2027,
    year2027Months: year2027Months
  };
})(typeof window !== 'undefined' ? window : globalThis);
