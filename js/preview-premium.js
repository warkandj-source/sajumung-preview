/*
 * preview-premium.js — 사주콘 (SAJUCON) 고민형 정밀 감정서 라인업 엔진
 * ------------------------------------------------------------------
 *  - 고민형 정밀 감정서 8종(속궁합 지도 19+ 포함)의 상품 메타데이터와
 *    만세력(saju-core) 4기둥·오행·십신·2027 12절월 데이터로 문장을 조립하는 규칙 엔진.
 *  - 모든 문장은 "성향·표현·리듬·소통·배려" 중심의 참고용 해설이며,
 *    특히 속궁합(19+)은 선정적·노골적 묘사를 담지 않는다.
 *  - 외부 의존성/CDN 없음. 브라우저에서만 계산.
 */
(function (global) {
  'use strict';

  var HANJA = { 목: '木', 화: '火', 토: '土', 금: '金', 수: '水' };
  var ELEM_IDX = { 목: 0, 화: 1, 토: 2, 금: 3, 수: 4 };
  var ZHI_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var ZHI_ELEM = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
  var ZHI_TIME = ['23~01시', '01~03시', '03~05시', '05~07시', '07~09시', '09~11시', '11~13시', '13~15시', '15~17시', '17~19시', '19~21시', '21~23시'];
  var ANIMAL_ORDER = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'sheep', 'monkey', 'rooster', 'dog', 'pig'];
  var ANIMAL_KO = { rat: '쥐', ox: '소', tiger: '호랑이', rabbit: '토끼', dragon: '용', snake: '뱀', horse: '말', sheep: '양', monkey: '원숭이', rooster: '닭', dog: '개', pig: '돼지' };

  /* =========================================================
     상품 라인업 (8종 · 4,900 / 6,900 / 9,900원 3단)
     ========================================================= */
  var PRODUCTS = [
    {
      id: 'ssum', name: '썸의 온도', hanja: '溫', price: 4900, tier: '입문',
      badge: '인기', adult: false, partner: true,
      worry: '썸 · 짝사랑', oneLiner: '상대의 마음 온도, 연락의 간격, 고백의 타이밍',
      desc: '그 사람은 나를 몇 도쯤 생각할까. 상대의 띠와 기운으로 마음의 온도와 다가갈 때를 읽어 드립니다.',
      inputs: '내 생년월일시·성별 + 상대 띠·성별',
      tabs: ['상대의 마음 온도', '연락·밀당 간격', '고백의 타이밍'],
      teaser: '그가 답장을 미루는 진짜 이유가 있어요. 마음의 온도부터 확인해 보세요.',
      includes: ['3개 장 · 마음 온도·연락 간격·고백 타이밍', '첫 줄 무료 공개 · 본문은 결제 후 카카오 알림톡(실서비스)', '2027 정미년 12절월 중 고백 타이밍 1달']
    },
    {
      id: 'jaehoe', name: '재회의 문장', hanja: '緣', price: 9900, tier: '프리미엄',
      badge: '인기', adult: false, partner: true,
      worry: '이별 · 재회', oneLiner: '그 사람의 지금 마음, 재회 가능성, 연락이 닿는 달',
      desc: '헤어진 뒤 그가 하지 못한 말. 지금 마음과 가능성, 다시 닿는 시점과 조건을 네 개의 장으로 읽습니다.',
      inputs: '내 생년월일시·성별 + 상대 띠·성별',
      tabs: ['지금 그 사람의 마음', '재회 가능성', '연락이 닿는 시점', '다시 만나면 갈리는 길'],
      teaser: '헤어진 뒤 그가 한 번도 말하지 못한 문장이 있어요.',
      includes: ['4개 장 · 현재 마음·가능성·연락 시점·재이별 방지', '2027 12절월 중 연락이 닿는 달 2곳', '첫 줄 무료 공개 · 본문은 결제 후 카카오 알림톡(실서비스)']
    },
    {
      id: 'sokgung', name: '속궁합 지도', hanja: '密', price: 9900, tier: '프리미엄 · 19+',
      badge: '인기', adult: true, partner: true,
      worry: '연인 · 부부의 속궁합',
      oneLiner: '성향·표현·리듬·소통·배려, 둘만의 결 다섯 장',
      desc: '오행·일주·십신으로 읽는 둘만의 결. 성향과 표현, 리듬, 서운해지는 지점과 배려의 순서를 다섯 개의 장으로 풀어 드립니다.',
      inputs: '내 생년월일시·성별 + 상대 띠·성별',
      tabs: ['속 성향', '표현 방식', '리듬', '소통·서운함', '배려 팁'],
      teaser: '겉으로 보이는 온도와 둘만 있을 때의 온도는 다릅니다. 그 차이를 읽어 드려요.',
      includes: ['5개 장 · 성향·표현·리듬·소통·배려 팁', '성인 전용(19+) · 오행·일주·십신 기반 비노골적 해설', '첫 줄 무료 공개 · 본문은 결제 후 카카오 알림톡(실서비스)']
    },
    {
      id: 'ijik', name: '이직 타이밍', hanja: '職', price: 6900, tier: '스탠다드',
      badge: '', adult: false, partner: false,
      worry: '이직 · 커리어', oneLiner: '지금 옮겨야 할까, 2027 12절월 이직 달력',
      desc: '지금 자리를 지킬지 옮길지, 2027년 어느 달에 서류를 넣어야 할지 — 십신과 12절월로 읽습니다.',
      inputs: '내 생년월일시·성별',
      tabs: ['지금 자리, 옮겨야 할까', '2027 이직 달력', '면접·연봉의 기운'],
      teaser: '2027년에 서류를 넣기 가장 좋은 달이 정해져 있어요.',
      includes: ['3개 장 · 판단·12절월 이직 달력·면접·연봉', '2027 12절월별 십신과 추천/신중 판정', '첫 줄 무료 공개 · 본문은 결제 후 카카오 알림톡(실서비스)']
    },
    {
      id: 'don', name: '돈의 문', hanja: '財', price: 6900, tier: '스탠다드',
      badge: '', adult: false, partner: false,
      worry: '재물 · 누수 점검', oneLiner: '돈의 그릇, 새는 곳, 2027 돈이 모이는 달',
      desc: '같은 월급인데 왜 누군가는 모으고 누군가는 새는지. 재성과 식상, 비겁으로 새는 곳과 모이는 달을 짚습니다.',
      inputs: '내 생년월일시·성별',
      tabs: ['돈의 그릇', '이번 달 새는 곳', '돈이 모이는 달'],
      teaser: '이번 달 지갑이 새는 정확한 항목, 하나만 잡아도 남습니다.',
      includes: ['3개 장 · 그릇·누수 점검·저축 달력', '2027 12절월 중 들어오는 달 3곳', '첫 줄 무료 공개 · 본문은 결제 후 카카오 알림톡(실서비스)']
    },
    {
      id: 'gyeolhon', name: '결혼의 시선', hanja: '約', price: 6900, tier: '스탠다드',
      badge: '', adult: false, partner: true,
      worry: '결혼 · 동거 · 프로포즈', oneLiner: '결혼 인연운, 둘이 살면 어떤 모습일지, 2027 날짜의 문',
      desc: '둘이 "우리"라는 말을 같은 무게로 말할 수 있을까. 인연운과 생활 궁합, 프로포즈·좋은 달을 읽습니다.',
      inputs: '내 생년월일시·성별 + 상대 띠·성별',
      tabs: ['결혼의 인연운', '둘이 살면 어떤 모습일까', '프로포즈·날짜의 문'],
      teaser: '살아 보면 달라지는 것들 — 둘이 미리 정해 두면 좋은 세 가지가 있어요.',
      includes: ['3개 장 · 인연운·생활 궁합·날짜의 문', '2027 12절월 중 둘에게 좋은 달', '첫 줄 무료 공개 · 본문은 결제 후 카카오 알림톡(실서비스)']
    },
    {
      id: 'burnout', name: '번아웃의 쉼표', hanja: '休', price: 4900, tier: '입문',
      badge: '', adult: false, partner: false,
      worry: '번아웃 · 마음 회복', oneLiner: '지친 이유, 회복의 기운, 이번 주 3일 루틴',
      desc: '번아웃은 마음이 약해서가 아니라 기운이 한쪽으로만 쏠려서 옵니다. 지금 내 사주가 어디로 쏠려 있는지 읽습니다.',
      inputs: '내 생년월일시·성별',
      tabs: ['지친 이유', '회복의 기운', '이번 주 3일 루틴'],
      teaser: '지금 내 사주는 한쪽으로 너무 쏠려 있어요. 비어 있는 기운이 답입니다.',
      includes: ['3개 장 · 지친 이유·회복 기운·3일 루틴', '내 부족/과한 오행 기준 맞춤 루틴', '첫 줄 무료 공개 · 본문은 결제 후 카카오 알림톡(실서비스)']
    },
    {
      id: 'y2027', name: '2027 정미년 정밀 감정서', hanja: '年', price: 9900, tier: '프리미엄',
      badge: '신규', adult: false, partner: false,
      worry: '한 해 전체 · 신년운세', oneLiner: '2027 한 해 키워드, 상·하반기, 기회와 조심할 달',
      desc: '2027 정미년. 내 사주에 가장 큰 기회가 오는 달과 조심할 달을 12절월 십신으로 미리 정리해 드립니다.',
      inputs: '내 생년월일시·성별',
      tabs: ['한 해의 키워드', '상반기', '하반기', '재물·일·관계 기회', '조심할 달'],
      teaser: '2027년, 내 사주에 기회가 오는 달과 조심할 달이 정해져 있습니다.',
      includes: ['5개 장 · 키워드·상하반기·기회·주의 달', '2027 12절월 십신 판정 전체', '첫 줄 무료 공개 · 본문은 결제 후 카카오 알림톡(실서비스)']
    }
  ];
  var PRODUCT_MAP = {};
  PRODUCTS.forEach(function (p) { PRODUCT_MAP[p.id] = p; });

  /* =========================================================
     공통 유틸
     ========================================================= */
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, Math.round(n))); }
  function won(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원'; }
  function hanjaOf(e) { return HANJA[e] || e; }
  function grade(score) { return global.PreviewReading.GRADE(score); }

  function elemRel(me, other) {
    var a = ELEM_IDX[me], b = ELEM_IDX[other];
    if (a === b) return { type: '같은 기운', delta: 8 };
    if ((a + 1) % 5 === b) return { type: '내가 생하는 기운', delta: 10 };
    if ((b + 1) % 5 === a) return { type: '나를 생하는 기운', delta: 14 };
    if ((a + 2) % 5 === b) return { type: '내가 극하는 기운', delta: -6 };
    return { type: '나를 극하는 기운', delta: -10 };
  }

  function relSummary(chart) {
    var good = [], caution = [];
    (chart.year2027.relations || []).forEach(function (r) {
      if (r.tone === 'good') good.push(r);
      else if (r.tone === 'caution') caution.push(r);
    });
    return { good: good, caution: caution, goodN: good.length, cautionN: caution.length };
  }

  function ctxOf(chart, opts) {
    opts = opts || {};
    var g = chart.groups;
    var myZi = chart.dayZhi;
    var myZodiacCode = (global.PreviewUtil && PreviewUtil.animalForKo(chart.zodiac)) || 'rat';
    var pZodiac = opts.partnerZodiac && ANIMAL_ORDER.indexOf(opts.partnerZodiac) >= 0 ? opts.partnerZodiac : (myZodiacCode === 'rabbit' ? 'horse' : 'rabbit');
    var pIdx = ANIMAL_ORDER.indexOf(pZodiac);
    var pTint = opts.partnerTint || '원본';
    var pElem = (pTint && pTint !== '원본' && HANJA[pTint]) ? pTint : ZHI_ELEM[pIdx];
    var gender = chart.input.gender === 'F' ? 'F' : 'M';
    var rel = relSummary(chart);
    var y27 = global.SajuTexts.year2027(chart);
    var months = global.SajuCore.year2027Months(chart);
    var dm = chart.dayMaster;
    var o = chart.ohaeng;
    var strongEl = o.strong[0];
    var weakEl = o.missing[0] || o.weak[0];
    var relRaw = rel.goodN && !rel.cautionN ? rel.good[0].type + ' — 사람과의 인연이 힘이 되는 해예요.'
      : rel.cautionN && !rel.goodN ? rel.caution[0].type + ' — 가까운 사이일수록 말 한마디를 부드럽게.'
      : '관계의 흐름이 잔잔해요. 편안한 만남이 오래갑니다.';
    return {
      chart: chart, g: g, o: o, dm: dm, y27: y27, months: months,
      myZi: myZi, myZhiKo: ZHI_KO[myZi], myZhiElem: chart.pillars.day.zhi.elem,
      myElem: dm.elem, strongEl: strongEl, weakEl: weakEl, missing: o.missing, weakLabel: o.missing.length ? '부족 오행' : '약한 오행',
      gender: gender, loveStar: gender === 'F' ? g.관성 : g.재성, loveStarName: gender === 'F' ? '관성' : '재성',
      big: g.비겁, sik: g.식상, jae: g.재성, gwan: g.관성, in_: g.인성,
      pZodiac: pZodiac, pIdx: pIdx, pKo: ANIMAL_KO[pZodiac], pSex: opts.partnerSex || 'f', pElem: pElem,
      pAlias: opts.partnerTint && opts.partnerTint !== '원본' ? (PreviewUtil.OHAENG[pElem].colorName + ANIMAL_KO[pZodiac] + '띠') : (ANIMAL_KO[pZodiac] + '띠'),
      er: elemRel(dm.elem, pElem), zr: global.PreviewReading.zhiRelation(myZi, pIdx),
      relGood: rel.good, relCaution: rel.caution, relGoodN: rel.goodN, relCautionN: rel.cautionN,
      relLine: '2027 정미년 ' + relRaw, relLineShort: relRaw
    };
  }

  /* ---------- 월별 점수 (십신 가중치) ---------- */
  function mScore(m, weights, bonus) {
    var s = 50;
    s += (weights[m.ganGroup] || 0) + (weights[m.zhiGroup] || 0);
    if (m.ganGroup === '비겁' && m.zhiGroup === '비겁') s -= 4;
    if (bonus) s += bonus;
    return clamp(s, 25, 96);
  }
  function monthLabel(m) { return m.start.m + '월 ' + m.termKo + '월(' + m.ganZhiKo + ')'; }
  function monthRange(m) { return m.start.m + '.' + m.start.d + '~' + m.end.m + '.' + m.end.d; }
  function rankMonths(months, fn) {
    return months.map(function (m, i) { return { m: m, i: i, s: fn(m, i) }; })
      .sort(function (a, b) { return b.s - a.s; });
  }
  function monthRow(m, tone, toneLabel, score) {
    return { label: monthLabel(m), range: monthRange(m), ganZhi: m.ganZhiKo, tone: tone, toneLabel: toneLabel, score: score, midMonth: m.midMonth, siShen: m.ganSiShen + '·' + m.zhiSiShen };
  }

  /* =========================================================
     문장 재료 (오행 · 띠 · 십신)
     ========================================================= */
  var ELEM_TASTE = {
    목: '호기심과 새로운 자극에 마음이 열려요. 대화의 온도가 식으면 흥이 빠르게 가라앉습니다.',
    화: '순간의 온도가 높아요. 눈빛과 말 한마디에 확 달아오르고, 식으면 급히 식는 편이에요.',
    토: '익숙함과 안정에서 깊은 편안을 느껴요. 서두르지 않는 분위기에서 마음이 열립니다.',
    금: '분명한 표현과 예의를 좋아해요. 선이 지켜질 때 오히려 깊게 몰입합니다.',
    수: '감정의 결을 읽는 쪽이에요. 조명·음악·목소리 같은 분위기에 민감합니다.'
  };
  var ELEM_COMPOSE = {
    '같은 기운': '같은 박자가 맞아 서로의 속도를 설명하지 않아도 됩니다. 다만 둘 다 먼저 다가오지 않으면 잠잠해질 수 있어요.',
    '내가 생하는 기운': '내 에너지가 상대에게 흘러가는 결. 내가 분위기를 만들면 상대가 편하게 따라옵니다. 내가 지치면 온도가 함께 내려가요.',
    '나를 생하는 기운': '상대가 내 기운을 채워 주는 결. 상대가 먼저 손을 내밀 때 마음이 크게 열립니다.',
    '내가 극하는 기운': '내가 이끄는 쪽이라 편하지만, 상대가 맞춰 주느라 지칠 수 있어요. 중간중간 "괜찮아?"를 물어 주세요.',
    '나를 극하는 기운': '긴장감이 오래 남는 결. 부딪히는 만큼 끌리지만, 말의 톤이 날카로워지면 상처가 오래 남습니다.'
  };
  var ZHI_VIEW = {
    '육합': '띠가 육합 — 가까워지는 속도가 자연스러워요. 먼저 한 걸음만 내밀면 상대도 금방 따라옵니다.',
    '삼합': '띠가 삼합 — 함께 있을수록 말이 통하고 호흡이 맞아요.',
    '충': '띠가 충 — 정반대라 부딪히기 쉽지만, 서로 다른 점에 끌리기도 합니다.',
    '형': '띠가 형 — 가까울수록 예의와 선을 지켜야 편안해집니다.',
    '해': '띠가 해 — 가까울수록 말 한마디를 부드럽게 해야 오래갑니다.',
    '자형': '띠가 같은 결 — 고집이 겹치지 않게 한 박자 여유를 두세요.',
    '동일 지지': '같은 띠 — 고민이 통하는 단짝이지만, 너무 가까워지면 새로운 자극이 필요해요.',
    '무난': '크게 흔들리지 않는 편안한 흐름이에요.'
  };
  var PARTNER_EXPR = {
    목: '상대는 분위기와 대화로 마음을 엽니다. 새로운 시도를 재미있게 받아 주면 표현이 풍부해져요.',
    화: '상대는 솔직하고 즉흥적인 표현을 좋아해요. 반응을 바로 보여 주는 것이 가장 좋은 신호예요.',
    토: '상대는 말보다 꾸준한 행동으로 마음을 보여요. 조급하게 재촉하면 닫힙니다.',
    금: '상대는 분위기와 예의를 중요하게 봐요. 깔끔한 환경과 분명한 말이 몰입을 깊게 합니다.',
    수: '상대는 분위기와 감정의 결을 따라요. 조명·향·음악 같은 작은 연출에 민감합니다.'
  };
  var RHYTHM = {
    목: '시작은 빠르게 데워지지만 반복되는 익숙함에 흥이 빠질 수 있어요. 새로운 장소·분위기 전환이 리듬을 살립니다.',
    화: '한 번에 몰아치는 화염형. 길게 늘어놓기보다 짧고 선명하게, 중간의 휴식을 소중히 여기세요.',
    토: '천천히, 그리고 오래. 익숙한 시간대와 편안한 환경에서 리듬이 가장 안정됩니다.',
    금: '규칙과 분위기가 리듬을 좌우해요. 깔끔하고 분명한 테두리 안에서 몰입이 깊어집니다.',
    수: '물결처럼 흐르는 리듬. 감정의 높낮이가 리듬과 함께 움직여서 마음의 결을 먼저 맞추는 게 중요합니다.'
  };
  var PARTNER_HURT = {
    목: '상대는 "재미없다"는 느낌에 민감해요. 반응이 없으면 마음이 먼저 식습니다.',
    화: '상대는 표현이 늦으면 "관심이 식었나" 하고 바로 생각해요.',
    토: '상대는 약속이 어긋나면 아주 오래 기억합니다.',
    금: '상대는 분위기가 어수선해지면 말을 닫아 버려요.',
    수: '상대는 말투의 온도에 민감해서 사소한 한마디를 오래 마음에 담아 둡니다.'
  };
  var HEALTH = {
    목: { organ: '간·눈·근육', tip: '눈이 뻑뻑하면 20분마다 먼 곳을 보고 가벼운 스트레칭으로 목·어깨를 풀어 주세요.', excess: '스트레스성 두통과 눈 피로' },
    화: { organ: '심장·혈액순환', tip: '손발이 차다면 햇빛 아래 20분 걷기로 몸을 데워 주세요.', excess: '불면·각성·가슴 두근거림' },
    토: { organ: '위장·소화기', tip: '식사 시간을 일정하게 맞추고 차가운 음료는 줄여 보세요.', excess: '체중 증가와 나른한 소화 부담' },
    금: { organ: '폐·호흡기·피부', tip: '깊게 들이쉬고 내쉬는 심호흡과 물 한 잔으로 호흡기를 적셔 주세요.', excess: '기침·건조한 피부 트러블' },
    수: { organ: '신장·방광·수면', tip: '늦은 카페인을 줄이고 잠들기 전 미지근한 물로 수분을 보충하세요.', excess: '냉증·부종·잦은 졸음' }
  };
  var ELEM_RECOVER = {
    목: '초록빛이 있는 야외 산책과 아침 햇살 15분. 막힌 것을 뻗어 나가게 하는 기운이라 몸을 펴는 스트레칭이 잘 맞아요.',
    화: '햇빛 아래 20분 걷기와 사람과의 짧은 수다. 손발을 따뜻하게 유지하고 카페인은 오후 두 시 전에 끊어 보세요.',
    토: '정해진 시간에 따뜻한 밥을 먹고, 화면을 끄고 10분 멍 때리기. 익숙한 공간을 정돈하는 것만으로 기운이 돌아옵니다.',
    금: '깊은 심호흡 4-4-4와 창문 환기, 물 한 잔. 정리되지 않은 것을 하나씩 치우면 머리가 맑아집니다.',
    수: '잠들기 전 미지근한 물 한 잔과 30분 일찍 누워 자기. 늦은 카페인을 줄이고 조용한 음악으로 마음을 가라앉히세요.'
  };

  /* =========================================================
     상품별 빌드
     ========================================================= */

  /* 01 썸의 온도 */
  function buildSsum(ctx) {
    var er = ctx.er, zr = ctx.zr, pKo = ctx.pKo + '띠';
    var s1 = clamp(56 + er.delta + zr.delta * 0.6 + (ctx.loveStar >= 1 ? 6 : 0) + ctx.relGoodN * 3 - ctx.relCautionN * 3, 35, 96);
    var h1 = s1 >= 80 ? '그의 마음은 이미 70도를 넘었어요' : s1 >= 66 ? '관심은 있어요 — 한 번 더 데우면 열려요' : s1 >= 50 ? '아직 미지근해요. 서두르면 식어요' : '지금은 온도를 재는 시간이에요';

    var s2 = clamp(58 + ctx.sik * 4 + er.delta * 0.4 + zr.delta * 0.5, 35, 96);
    var h2 = ctx.sik >= 3 ? '먼저 건네는 쪽이 유리해요' : ctx.sik >= 1 ? '한 번 보내고 한 박자 쉬어요' : '표현을 아끼면 상대가 헷갈려해요';
    var tempo = zr.type === '충' ? '서로 기대하는 답장 간격이 정반대예요. 먼저 보내되, 답이 늦어도 재촉 대신 다음 이야기를 꺼내세요.'
      : zr.type === '육합' || zr.type === '삼합' ? '답장이 오가는 리듬이 자연스러워요. 가벼운 안부를 한 번 던지면 상대도 금방 답합니다.'
      : zr.type === '형' || zr.type === '해' ? '가까워질수록 말 한마디의 톤이 중요해요. 짧고 다정하게, 질문 하나만 담아 보내세요.'
      : '답장 간격이 고르게 오가는 편이에요. 하루 한 번, 부담 없는 길이로 이어 가세요.';

    var wLove = { 관성: ctx.gender === 'F' ? 8 : 3, 재성: ctx.gender === 'M' ? 8 : 3, 식상: 4, 인성: 3, 비겁: 2 };
    var ranked = rankMonths(ctx.months, function (m) {
      return mScore(m, wLove, global.PreviewReading.zhiRelation(m.monthBranch, ctx.pIdx).delta * 1.2 + global.PreviewReading.zhiRelation(m.monthBranch, ctx.myZi).delta * 0.5);
    });
    var bm = ranked[0].m, bmZ = global.PreviewReading.zhiRelation(bm.monthBranch, ctx.pIdx);
    var s3 = clamp(54 + ranked[0].s * 0.35 + (ctx.loveStar >= 2 ? 8 : 0) + ctx.relGoodN * 3 - ctx.relCautionN * 3, 35, 96);
    var h3 = monthLabel(bm) + ' — 문을 두드리기 좋은 달';

    return {
      intro: '지금 마음의 온도는 ' + s1 + '℃. 상대는 ' + pKo + ' ' + ctx.pElem + '(' + hanjaOf(ctx.pElem) + '), 나는 ' + ctx.dm.hanja + '(' + ctx.dm.ko + ')' + ctx.myElem + ' 일간이에요.',
      tabs: [
        {
          key: 'temp', hanja: '溫', tab: '상대의 마음 온도', score: s1, headline: h1,
          firstLine: '상대 ' + pKo + ' ' + ctx.pElem + '(' + hanjaOf(ctx.pElem) + ') × 내 일간 ' + ctx.dm.hanja + '(' + ctx.dm.ko + ')' + ctx.myElem + ' — ' + er.type + '. ' + ZHI_VIEW[zr.type],
          body: [
            '지금 ' + pKo + '의 관심 온도는 ' + s1 + '℃. ' + ELEM_COMPOSE[er.type],
            '내 관계의 별(' + ctx.loveStarName + ') ' + ctx.loveStar + '개 — ' + (ctx.loveStar >= 2 ? '관심을 알아보는 눈이 좋은 편이라 상대의 작은 신호도 놓치지 않아요.' : ctx.loveStar === 1 ? '한 사람에게 마음이 오래 머무는 타입이에요. 조급해하지 않아도 됩니다.' : '아직 인연의 문이 옅게 열려 있어요. 먼저 호기심을 보여 주는 쪽이 유리합니다.'),
            '2027 정미년 — ' + ctx.y27.keyword + '. ' + ctx.relLineShort
          ],
          teaser: '그가 답장을 미루는 건 관심이 없어서가 아닐 수 있어요. 마음의 문이 열리는 순간은 따로 있습니다.'
        },
        {
          key: 'contact', hanja: '訊', tab: '연락·밀당 간격', score: s2, headline: h2,
          firstLine: '내 표현의 별(식상) ' + ctx.sik + '개 · ' + (ctx.sik >= 2 ? '말과 글에 재능이 있어 한마디로 분위기를 바꿉니다.' : '표현이 아껴지는 편이라 짧게라도 먼저 보여 주는 게 좋아요.'),
          body: [
            tempo,
            '연락이 잘 통하는 시간은 ' + ZHI_TIME[ctx.myZi] + ' 무렵이에요. 이 시간대에는 답장이 빨라지는 결이 있습니다.',
            '2027 정미년 — ' + ctx.y27.keyword + '. ' + (ctx.relGoodN && !ctx.relCautionN ? '관계의 흐름이 좋아 먼저 건네는 연락이 잘 받아집니다.' : ctx.relCautionN && !ctx.relGoodN ? '관계에 마찰이 생기기 쉬워 한 번에 질문은 하나만 담아 보내세요.' : '잔잔한 흐름이라 무리하지 않는 선이 편해요.')
          ],
          teaser: '답장이 반나절 걸릴 때, 재촉 대신 던질 한 마디가 있어요.'
        },
        {
          key: 'confess', hanja: '時', tab: '고백의 타이밍', score: s3, headline: h3,
          firstLine: '2027 ' + bm.ganZhiKo + '월(' + monthRange(bm) + ') · 상대 띠와 ' + bmZ.type + ' — ' + ZHI_VIEW[bmZ.type],
          body: [
            '고백은 ' + bm.termKo + '월이 시작된 직후, ' + (bmZ.type === '무난' ? '상대와 특별한 충·합 없이 잔잔히 흐르는 구간' : '상대 띠와 ' + bmZ.type + '의 기운이 오는 구간') + '이 가장 자연스러워요. ' + (bmZ.delta > 0 ? '먼저 가벼운 약속을 잡고 그 자리에서 마음을 전하면 부담이 적습니다.' : '장소를 조용한 곳으로 고르고, 마음을 전하는 한 문장만 준비해 가세요.'),
            '12절월 중 다음으로 좋은 달은 ' + monthLabel(ranked[1].m) + '이에요. 첫 달에 흐름을 놓쳤다면 이때 한 번 더 기회가 옵니다.',
            '고백할 때의 한마디: "나 너를 좋아해. 답은 천천히 생각해도 돼." — 재촉하지 않는 쪽이 상대의 ' + pKo + ' ' + ctx.pElem + ' 기운을 편하게 열어 줍니다.'
          ],
          teaser: '그가 "우리"라는 말을 떠올리는 달은 따로 있어요. 2027년엔 딱 한 번 더 옵니다.'
        }
      ]
    };
  }

  /* 02 재회의 문장 */
  function buildJaehoe(ctx) {
    var er = ctx.er, zr = ctx.zr, pKo = ctx.pKo + '띠';
    var s1 = clamp(50 + er.delta + zr.delta * 0.8 + ctx.relGoodN * 4 - ctx.relCautionN * 4 + (ctx.loveStar >= 1 ? 5 : 0), 30, 96);
    var h1 = s1 >= 80 ? '그도 아직 이 문장을 못 지웠어요' : s1 >= 66 ? '마음의 자리에는 남아 있어요 — 망설이는 중' : s1 >= 50 ? '미련보다 익숙함이 남은 상태예요' : '그의 마음은 한 발 물러나 있어요';
    var s2 = clamp(44 + er.delta + zr.delta + ctx.loveStar * 4 + ctx.relGoodN * 5 - ctx.relCautionN * 5, 25, 95);
    var h2 = s2 >= 80 ? '다시 이어질 문이 열려 있어요' : s2 >= 65 ? '가능성은 있어요 — 조건이 하나 있어요' : s2 >= 50 ? '한 번의 계기가 필요해요' : '지금은 마음을 정리하는 쪽이 나아요';

    var ranked = rankMonths(ctx.months, function (m) {
      return mScore(m, { 인성: 5, 관성: 3, 식상: 3, 재성: 2, 비겁: 1 },
        global.PreviewReading.zhiRelation(m.monthBranch, ctx.pIdx).delta * 1.6 + global.PreviewReading.zhiRelation(m.monthBranch, ctx.myZi).delta);
    });
    var b1 = ranked[0].m, b2 = ranked[1].m;
    var b1z = global.PreviewReading.zhiRelation(b1.monthBranch, ctx.pIdx);
    var s3 = clamp(50 + ranked[0].s * 0.3 + b1z.delta, 30, 95);

    var s4 = clamp(60 + ctx.in_ * 4 + ctx.gwan * 3 - ctx.big * 3 + (zr.delta > 0 ? 6 : -4), 30, 95);
    var h4 = zr.delta > 0 ? '다시 만나면 같은 곳에서 합이 맞아요' : '다시 만나면 같은 이유로 또 부딪힐 수 있어요';

    return {
      intro: '상대 ' + pKo + ' ' + ctx.pElem + ' × 내 일지 ' + ctx.myZhiKo + '(' + ctx.myZhiElem + ') — ' + zr.type + '. 내 관계의 별(' + ctx.loveStarName + ') ' + ctx.loveStar + '개.',
      tabs: [
        {
          key: 'mind', hanja: '心', tab: '지금 그 사람의 마음', score: s1, headline: h1,
          firstLine: '헤어진 뒤 상대 ' + pKo + '의 기운은 ' + ctx.pElem + '(' + hanjaOf(ctx.pElem) + '), 그대 일간은 ' + ctx.myElem + ' — ' + er.type + '. ' + ZHI_VIEW[zr.type],
          body: [
            '지금 상대의 마음은 ' + s1 + '점. ' + ELEM_COMPOSE[er.type],
            (ctx.loveStar >= 2 ? '받은 마음을 오래 기억하는 편이라 상대도 첫 장면을 자주 떠올립니다. 다만 먼저 연락하지 못하는 이유는 자존심일 수 있어요.' : ctx.loveStar === 1 ? '한 사람에게 오래 머무는 편이지만 표현이 늦어요. 상대는 "괜찮은 척"을 하는 중일 수 있습니다.' : '관계의 별이 옅어 감정을 밖으로 꺼내는 데 시간이 걸려요. 서두르면 상대가 더 닫힙니다.'),
            '2027 정미년 — ' + ctx.y27.keyword + '. ' + ctx.relLineShort
          ],
          teaser: '헤어진 뒤 그가 한 번도 말하지 못한 문장이 있어요.'
        },
        {
          key: 'chance', hanja: '緣', tab: '재회 가능성', score: s2, headline: h2,
          firstLine: '재회의 문은 마음이 아니라 ' + (zr.delta >= 0 ? '"달라진 모습"' : '"서로의 속도"') + '에서 열립니다. 띠 ' + zr.type + ' · 오행 ' + er.type + '.',
          body: [
            s2 >= 65 ? '가능성은 ' + s2 + '점. ' + (zr.type === '충' ? '정반대의 띠라 다시 만나도 부딪힘이 있을 수 있어요. 하지만 서로 다른 점을 인정하면 오히려 오래가는 관계가 됩니다.' : '띠의 ' + zr.type + ' 기운이 다시 이어지는 쪽으로 작용해요. 연락보다 먼저 "완전히 달라진 한 가지"를 준비해 보세요.') : '가능성은 ' + s2 + '점. 지금은 연락보다 내 일상을 정리하는 기간이에요. ' + (zr.type === '충' ? '충의 띠라 감정이 정리되지 않으면 다시 부딪힙니다.' : '띠의 ' + zr.type + ' 기운이 잦아든 뒤에야 대화가 통합니다.'),
            '다시 이어지는 사람들의 공통점은 "미안함"보다 "이전과 다른 대화"를 보여 준다는 점이에요. ' + (er.delta >= 0 ? '내 ' + ctx.myElem + ' 기운이 상대의 ' + ctx.pElem + ' 기운을 채워 주는 결이라, 먼저 웃으며 가벼운 주제로 시작하면 잘 통합니다.' : '내 ' + ctx.myElem + ' 기운이 상대의 ' + ctx.pElem + ' 기운과 부딪히기 쉬워서, 첫 대화는 감정 없이 사실만 짧게 건네세요.'),
            '2027 정미년 — ' + ctx.y27.keyword + '. ' + (ctx.relCautionN ? '주의: ' + (ctx.y27.caution || '감정적 말다툼을 조심하세요.') : '관계의 흐름이 무난해, 조급해하지 않으면 문이 열립니다.')
          ],
          teaser: '재회가 이뤄지는 사람들에게는 공통된 신호가 하나 있어요.'
        },
        {
          key: 'when', hanja: '時', tab: '연락이 닿는 시점', score: s3, headline: monthLabel(b1) + ' — 먼저 안부 한 줄',
          firstLine: '2027 ' + b1.ganZhiKo + '월(' + monthRange(b1) + ') · 상대 띠와 ' + b1z.type + '. ' + ZHI_VIEW[b1z.type],
          body: [
            '연락이 닿기 가장 좋은 때는 ' + b1.start.m + '월 ' + b1.start.d + '일 이후 ' + b1.end.m + '월 ' + b1.end.d + '일 전, ' + b1.termKo + '월이에요. ' + (b1z.delta > 0 ? '이때 먼저 긴 안부 대신 짧은 질문 한 줄을 보내면 답장이 올 확률이 올라갑니다.' : '이때는 감정적인 말을 빼고, 용건 하나만 담아 보내세요.'),
            '다음 창은 ' + monthLabel(b2) + '(' + monthRange(b2) + ')이에요. 첫 창에 연락을 못 했다면 이때가 두 번째 기회입니다.',
            '첫 메시지는 "뭐 하고 지내?"보다 "지난번에 말한 ○○, 잘 끝났어?"처럼 상대가 답하기 쉬운 한 문장이 좋아요. — 행운의 시간 ' + ZHI_TIME[ctx.myZi] + '.'
          ],
          teaser: '그가 답장을 누르는 달은 따로 정해져 있어요.'
        },
        {
          key: 'after', hanja: '路', tab: '다시 만나면 갈리는 길', score: s4, headline: h4,
          firstLine: '다시 만난 뒤의 갈림길은 ' + (ctx.big >= 2 ? '주도권' : ctx.in_ >= 2 ? '말하지 않는 기대' : ctx.gwan >= 2 ? '기준과 잔소리' : '대화의 빈도') + '에서 갈립니다.',
          body: [
            (ctx.big >= 2 ? '내 주도권이 강한 편(비겁 ' + ctx.big + '개)이라 상대가 맞춰 주기를 기대하기 쉬워요. 다시 만나면 "오늘은 네가 정해" 같은 선택을 한 번씩 건네 보세요.' : ctx.in_ >= 2 ? '생각이 깊은 편(인성 ' + ctx.in_ + '개)이라 서운함을 말하지 않고 넘기기 쉬워요. 다시 만났을 때는 작은 서운함도 그날 바로 꺼내는 약속을 정하세요.' : ctx.gwan >= 2 ? '기준이 분명한 편(관성 ' + ctx.gwan + '개)이라 상대의 행동을 잣대로 재기 쉬워요. 잔소리 대신 부탁으로 바꿔 말해 보세요.' : '표현이 아껴지는 편이라 상대가 "관심이 식었다"고 오해할 수 있어요. 만난 날의 작은 반응을 아끼지 마세요.'),
            (zr.delta >= 0 ? '띠의 ' + zr.type + ' 기운이 좋아, 같은 목표(여행·저축·운동) 하나를 함께 정하면 관계가 다시 단단해집니다.' : '띠의 ' + zr.type + ' 기운 때문에 같은 실수를 반복하기 쉬워요. 다시 만나기 전 "그때 우리가 헤어진 이유"를 한 문장으로 적어 두세요.'),
            '2027 정미년 — ' + ctx.y27.keyword + '. ' + (ctx.y27.caution ? '주의: ' + ctx.y27.caution : '서두르지 않으면 흐름이 받쳐 줍니다.')
          ],
          teaser: '두 번째 이별을 막아 주는 조건은 딱 하나예요.'
        }
      ]
    };
  }

  /* 03 이직 타이밍 */
  var JOB_W = { 관성: 8, 인성: 7, 식상: 5, 재성: 2, 비겁: -3 };
  function jobTone(s) { return s >= 60 ? 'good' : s >= 54 ? 'mid' : s >= 50 ? 'calm' : 'warn'; }
  function jobToneLabel(s) { return s >= 60 ? '이직 추천' : s >= 54 ? '기회 엿보기' : s >= 50 ? '관망' : '신중'; }

  function buildIjik(ctx) {
    var s1 = clamp(64 + ctx.gwan * 5 + ctx.in_ * 4 + ctx.sik * 2 - ctx.big * 2 + ctx.relGoodN * 4 - ctx.relCautionN * 3, 40, 96);
    var h1 = s1 >= 80 ? '옮겨도 되는 자리 — 지금이 문이 열린 때예요' : s1 >= 66 ? '조건은 갖췄어요. 공고를 눈여겨보세요' : s1 >= 52 ? '지금은 실력을 다듬는 편이 남아요' : '한 박자 쉬어 가며 기록을 쌓으세요';
    var ranked = rankMonths(ctx.months, function (m) {
      return mScore(m, JOB_W, global.PreviewReading.zhiRelation(m.monthBranch, ctx.myZi).delta * 0.6);
    });
    var best = ranked.filter(function (r) { return r.s >= 60; }).slice(0, 3);
    if (!best.length) best = ranked.slice(0, 2);
    var worst = ranked[ranked.length - 1];
    var b1 = ranked[0].m;
    var rows = ctx.months.map(function (m) {
      var sc = mScore(m, JOB_W, global.PreviewReading.zhiRelation(m.monthBranch, ctx.myZi).delta * 0.6);
      return monthRow(m, jobTone(sc), jobToneLabel(sc), sc);
    });
    var s2 = clamp(50 + ranked[0].s * 0.4, 40, 95);
    var s3 = clamp(58 + ctx.in_ * 5 + ctx.gwan * 4 + ctx.sik * 3, 40, 96);
    var moneyMonths = rankMonths(ctx.months, function (m) { return mScore(m, { 재성: 7, 식상: 5, 인성: 3, 관성: 3, 비겁: -3 }); });
    var mm = moneyMonths[0].m;

    return {
      intro: '관성(직장의 별) ' + ctx.gwan + '개 · 인성 ' + ctx.in_ + '개 · 식상 ' + ctx.sik + '개 · 비겁 ' + ctx.big + '개.',
      tabs: [
        {
          key: 'now', hanja: '職', tab: '지금 자리, 옮겨야 할까', score: s1, headline: h1,
          firstLine: '이직 기운 ' + s1 + '점 · ' + (ctx.gwan >= 2 ? '조직에서 신뢰를 얻기 좋은 관성 ' + ctx.gwan + '개' : ctx.gwan === 1 ? '관성 1개 — 한 곳에 집중하면 성과가 보입니다' : '관성 0개 — 자유롭게 일하는 쪽이 잘 맞아요') + '.',
          body: [
            (ctx.gwan >= 2 ? '관성이 넉넉해 책임이 따르는 자리로 가기 쉬워요. 지금 자리에서도 성과를 숫자로 남겨 두면 그대로 이력서가 됩니다.' : ctx.gwan === 1 ? '관성 1개 — 조직·시험에서 신뢰를 얻기 좋은 배치예요. 문서와 절차를 꼼꼼히 챙기면 평가가 올라갑니다.' : '관성이 옅어 정해진 틀보다 자율성이 큰 자리가 맞아요. 스스로 루틴을 정하면 성과가 남습니다.') + ' ' + (ctx.in_ >= 2 ? '인성 ' + ctx.in_ + '개가 받쳐 줘 배움·자격이 실제 기회로 이어집니다.' : '인성이 옅어 지금은 경력기술서와 포트폴리오를 정리하는 데 시간을 쓰세요.'),
            '2027 정미년 — ' + ctx.y27.keyword + '. ' + ctx.y27.line,
            '주의: ' + (ctx.y27.caution || '큰 결정은 한 박자 늦춰 확인하세요.') + (ctx.relCautionN ? ' · 2027 ' + ctx.relCaution[0].type + ' — 계약 조건을 두 번 확인하세요.' : '')
          ],
          teaser: '지금 당장 서류를 넣을 자리인지, 석 달 더 버틸 자리인지 — 기준은 하나예요.'
        },
        {
          key: 'cal', hanja: '曆', tab: '2027 이직 달력', score: s2, headline: monthLabel(b1) + ' — 서류를 넣기 좋은 달',
          firstLine: '2027 12절월 중 이직에 좋은 달 ' + ctx.months.filter(function (m) { return mScore(m, JOB_W, global.PreviewReading.zhiRelation(m.monthBranch, ctx.myZi).delta * 0.6) >= 60; }).length + '곳 · 가장 신중할 달은 ' + monthLabel(worst.m) + '.',
          body: [
            '가장 좋은 달: ' + best.map(function (r) { return monthLabel(r.m) + '(' + monthRange(r.m) + ')'; }).join(', ') + '. ' + best[0].m.ganSiShen + '·' + best[0].m.zhiSiShen + ' 기운이 들어와 관성·인성이 함께 받쳐 줍니다.',
            '가장 신중할 달: ' + monthLabel(worst.m) + '(' + monthRange(worst.m) + ') — ' + worst.m.ganSiShen + '·' + worst.m.zhiSiShen + ' 기운. 이 달에는 이직보다 현재 자리에서 마무리를 짓는 편이 안전합니다.',
            '서류는 좋은 달이 시작되기 2~3주 전에 미리 준비해 두세요. 면접은 ' + best[0].m.start.m + '월 중순 이후가 무난합니다.'
          ],
          months: rows,
          teaser: '면접 날짜를 잡기 전에, 2027년에서 딱 한 달만 피하면 돼요.'
        },
        {
          key: 'interview', hanja: '面', tab: '면접·연봉의 기운', score: s3, headline: s3 >= 78 ? '머리에 차오르는 기운이 좋아요' : s3 >= 62 ? '기본기가 합격을 나눠요' : '컨디션부터 정비하는 게 먼저',
          firstLine: '인성 ' + ctx.in_ + '개 · 관성 ' + ctx.gwan + '개 · 식상 ' + ctx.sik + '개 — ' + (ctx.in_ >= 2 ? '문서운이 받쳐 주는 배치예요.' : ctx.gwan >= 2 ? '조직이 신뢰하는 배치예요.' : '실력이 결과물로 보이는 배치예요.'),
          body: [
            '면접 첫 30초에 결론부터 말하세요. ' + (ctx.sik >= 2 ? '표현의 별(식상)이 좋아 말로 풀어내는 힘이 있습니다. 숫자와 결과로 말하면 힘이 실립니다.' : '말보다 기록이 힘을 내는 편이라, 핵심 성과 3개를 한 장에 적어 가세요.'),
            '연봉 협상은 ' + monthLabel(mm) + '(' + monthRange(mm) + ')이 좋아요. 이 달에는 재성·식상이 들어와 조건을 조율하기 유리합니다.',
            '지원할 회사는 ' + (ctx.o.missing.length ? ctx.o.missing[0] + '(' + hanjaOf(ctx.o.missing[0]) + ') 기운이 있는 쪽(업종·지역·사람)' : ctx.weakEl + '(' + hanjaOf(ctx.weakEl) + ') 기운이 있는 쪽') + '이 부족한 기운을 채워 줍니다.'
          ],
          teaser: '같은 실력도 연봉이 달라지는 말 한 마디가 있어요.'
        }
      ]
    };
  }

  /* 04 돈의 문 */
  function leakAreaOf(ctx) {
    return ctx.big >= 2 ? '모임·충동지출' : ctx.sik >= 2 ? '취미·외식·선물' : ctx.in_ >= 2 ? '학습·구독·건강' : ctx.gwan >= 2 ? '업무·교통·계약' : ({ 화: '모임·외식·충동구매', 수: '교통·통신·구독료', 목: '자기계발·책·선물', 금: '카드·장비·옷', 토: '식비·집안 살림' })[ctx.weakEl];
  }
  var MONEY_W = { 재성: 8, 식상: 6, 인성: 3, 관성: 2, 비겁: -4 };

  function buildDon(ctx) {
    var s1 = clamp(62 + ctx.jae * 5 + ctx.sik * 3 - ctx.big * 3 + ctx.relGoodN * 3 - ctx.relCautionN * 2, 40, 96);
    var h1 = ctx.jae === 0 ? '새는 곳부터 막아야 하는 사주' : ctx.jae === 1 ? '꾸준히 모으는 재물 흐름' : ctx.jae === 2 ? '버는 힘과 모으는 힘이 함께' : '재물 그릇이 큰 사주 — 관리가 관건';
    var area = leakAreaOf(ctx);
    var s2 = clamp(72 - ctx.big * 6 - ctx.sik * 2 + ctx.jae * 3 + ctx.relGoodN * 2 - ctx.relCautionN * 3, 35, 92);
    var ranked = rankMonths(ctx.months, function (m) { return mScore(m, MONEY_W, global.PreviewReading.zhiRelation(m.monthBranch, ctx.myZi).delta * 0.4); });
    var top = ranked.slice(0, 3);
    var rows = ctx.months.map(function (m) {
      var sc = mScore(m, MONEY_W, global.PreviewReading.zhiRelation(m.monthBranch, ctx.myZi).delta * 0.4);
      return monthRow(m, sc >= 60 ? 'good' : sc >= 54 ? 'mid' : sc >= 50 ? 'calm' : 'warn', sc >= 60 ? '들어오는 달' : sc >= 54 ? '모으기 좋은 달' : sc >= 50 ? '평이한 달' : '지출 주의 달', sc);
    });
    var s3 = clamp(50 + ranked[0].s * 0.4, 40, 95);

    return {
      intro: '재성(재물의 별) ' + ctx.jae + '개 · 식상 ' + ctx.sik + '개 · 비겁 ' + ctx.big + '개.',
      tabs: [
        {
          key: 'vessel', hanja: '財', tab: '돈의 그릇', score: s1, headline: h1,
          firstLine: '재성 ' + ctx.jae + '개 · 식상 ' + ctx.sik + '개 · 비겁 ' + ctx.big + '개 — ' + (ctx.jae >= 3 ? '수입이 들어오는 문이 여러 개예요.' : ctx.jae === 0 ? '들어오는 문이 옅지만 식상이 아이디어를 돈으로 바꿔 줍니다.' : '수입의 문이 한두 개로 또렷해요.'),
          body: [
            (ctx.jae >= 2 ? '재성이 넉넉해 버는 힘이 있습니다. 다만 ' + (ctx.big >= 2 ? '비겁 ' + ctx.big + '개가 함께 있어 지출도 함께 커지는 구조예요. 저축 비율을 먼저 정하면 새는 돈이 줄어요.' : '버는 만큼 묶어 두는 규칙(자동이체·적금)이 관건입니다.') : ctx.jae === 1 ? '재성 1개 — 수입은 꾸준하지만 큰 한 번을 노리기보다 조금씩 모으는 쪽이 남습니다.' : '재성이 옅은 편이지만 식상 ' + ctx.sik + '개가 아이디어를 돈으로 바꿔 줄 수 있어요. 고정 지출부터 점검해 보세요.'),
            '2027 정미년 — ' + ctx.y27.keyword + '. ' + (ctx.relGoodN && !ctx.relCautionN ? '2027 ' + ctx.relGood[0].type + ' — 협업과 귀인을 통해 돈이 움직여요.' : ctx.relCautionN && !ctx.relGoodN ? '2027 ' + ctx.relCaution[0].type + ' — 큰 지출과 투자는 한 박자 늦춰 확인하세요.' : '지출 메모를 3일만 해 보면 새는 돈이 또렷하게 보여요.')
          ],
          teaser: '같은 월급인데 왜 누군가는 모으고 누군가는 새는지, 내 사주에 답이 있어요.'
        },
        {
          key: 'leak', hanja: '漏', tab: '이번 달 새는 곳', score: s2, headline: '이번 달 새는 곳은 ' + area,
          firstLine: '지금 내 지갑이 가장 약한 자리는 ' + area + '. 절제 지수 ' + s2 + '점.',
          body: [
            area + ' 쪽에서 지출이 새기 쉬워요. 카드보다 현금 한도 ' + (3 + (ctx.chart.dayGan % 4)) + '만 원으로 먼저 잠그고, 결제 전 3초 멈추는 습관만으로도 달라집니다.',
            (ctx.big >= 2 ? '비겁 ' + ctx.big + '개 — 사람과의 약속·자리에서 지출이 커져요. 모임 전에 "오늘은 여기까지"를 정해 두세요.' : ctx.sik >= 2 ? '식상 ' + ctx.sik + '개 — 기분 전환용 지출이 잦아요. 즐거움을 무료로 대체할 목록(산책·음악)을 준비해 두세요.' : ctx.in_ >= 2 ? '인성 ' + ctx.in_ + '개 — 배움과 구독이 겹치기 쉬워요. 지금 쓰지 않는 구독을 먼저 정리하세요.' : '고정지출(교통·통신·구독)을 먼저 점검해 보세요.'),
            '행운 팁: 이번 주 지갑에는 현금 ' + (3 + (ctx.chart.dayGan % 4)) + '만 원만 · 결제 전 3초 멈춤.'
          ],
          teaser: '이번 달 지갑이 새는 정확한 항목, 하나만 잡아도 남습니다.'
        },
        {
          key: 'months', hanja: '時', tab: '돈이 모이는 달', score: s3, headline: monthLabel(top[0].m) + ' — 들어오는 문이 열려요',
          firstLine: '2027 12절월 중 들어오는 달 3곳 — ' + top.map(function (r) { return monthLabel(r.m); }).join(', ') + '.',
          body: [
            '가장 좋은 달은 ' + monthLabel(top[0].m) + '(' + monthRange(top[0].m) + ') — ' + top[0].m.ganSiShen + '·' + top[0].m.zhiSiShen + ' 기운이 들어와 재성·식상이 함께 받쳐 줍니다. 이 달에 보너스·정산·부업 수익을 몰아 보세요.',
            '두 번째 창은 ' + monthLabel(top[1].m) + '(' + monthRange(top[1].m) + '), 세 번째는 ' + monthLabel(top[2].m) + '이에요. 이 세 달에는 저축 비율을 평소보다 10% 더 올려 두면 남는 돈이 커집니다.',
            '부업·N잡의 문: ' + (ctx.sik >= 2 ? '식상이 좋아 글·영상·판매처럼 표현이 돈이 되는 쪽이 맞아요.' : '재성이 ' + ctx.jae + '개 — 지금 하는 일의 연장선에서 작은 수입원을 하나 더 두는 쪽이 안전합니다.')
          ],
          months: rows,
          teaser: '2027년에 들어오는 돈이 가장 크게 묶이는 달이 있어요.'
        }
      ]
    };
  }

  /* 05 속궁합 지도 (19+) */
  function buildSokgung(ctx) {
    var er = ctx.er, zr = ctx.zr, pKo = ctx.pKo + '띠';
    var s1 = clamp(58 + er.delta + zr.delta * 0.7, 35, 96);
    var h1 = er.type === '같은 기운' ? '닮은 결이라 편하게 통하는 사이' : er.type === '나를 생하는 기운' ? '상대가 분위기를 데워 주는 결' : er.type === '내가 생하는 기운' ? '내가 분위기를 이끄는 결' : er.type === '내가 극하는 기운' ? '주도권을 쥐기 쉬운 결 — 배려가 열쇠' : '긴장감이 오래 남는 결 — 톤이 관건';
    var s2 = clamp(58 + ctx.sik * 4 + ctx.big * 2 + er.delta * 0.4, 35, 96);
    var h2 = ctx.sik >= 3 ? '표현이 풍부하고 솔직한 쪽이에요' : ctx.sik >= 1 ? '말보다 분위기로 전하는 쪽이에요' : '표현이 서툴러 오해받기 쉬운 쪽이에요';
    var s3 = clamp(55 + zr.delta + er.delta * 0.6 + (ctx.myZhiElem === ctx.pElem ? 4 : 0), 30, 96);
    var h3 = zr.type === '육합' ? '처음부터 박자가 맞는 리듬' : zr.type === '삼합' ? '함께할수록 리듬이 깊어져요' : zr.type === '충' ? '빠름과 느림이 정반대 — 맞추면 시너지' : zr.type === '동일 지지' ? '같은 박자 — 변화가 필요해요' : zr.type === '형' || zr.type === '해' ? '한 박자 쉬어 가는 리듬이 어울려요' : '잔잔하게 맞아 가는 리듬';
    var s4 = clamp(62 + ctx.in_ * 3 + ctx.gwan * 2 - ctx.big * 3 + zr.delta * 0.5, 30, 96);
    var h4 = (zr.delta < 0) ? '겉은 괜찮은데 속에 쌓이는 게 있어요' : '말이 통하는 편이라 서운함이 오래 남지 않아요';
    var s5 = clamp(70 + ctx.in_ * 2 + er.delta * 0.4, 45, 96);

    var hurt1 = ctx.in_ === 0 ? '상대의 무심한 한마디가 오래 남을 수 있어요. 표현해 주지 않으면 알아주지 않는 사람이라는 서운함이 쌓입니다.'
      : ctx.gwan >= 2 ? '기준이 분명해 상대가 맞춰 주길 기대하는 마음이 있어요. 잔소리로 들리지 않게 부탁으로 바꿔 보세요.'
      : ctx.big >= 2 ? '내 주도권을 빼앗긴 기분이 들면 마음이 식어요. 하지만 상대는 그걸 눈치채지 못합니다.'
      : '바쁠 때 대화를 짧게 끝내는 습관이 서운함으로 남아요.';

    return {
      adult: true,
      intro: '성인 전용 · 만 19세 이상 확인됨. 오행·일주·십신에 기반한 성향·소통 중심의 해설이며, 선정적·노골적 묘사는 담지 않습니다.',
      tabs: [
        {
          key: 'taste', hanja: '性', tab: '속 성향', score: s1, headline: h1,
          firstLine: '내 일간 ' + ctx.dm.hanja + '(' + ctx.dm.ko + ')' + ctx.myElem + ' × 상대 ' + pKo + ' ' + ctx.pElem + '(' + hanjaOf(ctx.pElem) + ') — ' + er.type + '. ' + ZHI_VIEW[zr.type],
          body: [
            '나의 결: ' + ELEM_TASTE[ctx.myElem],
            '상대의 결: ' + ELEM_TASTE[ctx.pElem],
            '둘의 합: ' + ELEM_COMPOSE[er.type]
          ],
          teaser: '겉으로 보이는 온도와 둘만 있을 때의 온도는 다릅니다. 그 차이를 읽어 드려요.'
        },
        {
          key: 'express', hanja: '表', tab: '표현 방식', score: s2, headline: h2,
          firstLine: '내 표현의 별(식상) ' + ctx.sik + '개 · 주도성(비겁) ' + ctx.big + '개 — ' + (ctx.sik >= 2 ? '표현이 자연스러운 편이에요.' : '표현을 아끼는 편이에요.'),
          body: [
            (ctx.sik >= 3 ? '나의 표현: 말과 반응이 솔직하고 풍부해요. 상대가 무반응이면 "관심이 식었다"고 느끼기 쉬우니, 짧게라도 반응을 보여 주세요.' : ctx.sik >= 1 ? '나의 표현: 말보다 분위기와 행동으로 전하는 편이에요. 상대가 눈치를 못 채면 한 문장으로 귀띔해 주세요.' : '나의 표현: 표현이 서툴러 "괜찮다"고 말하면서 속으로는 서운해하기 쉬워요. 오늘의 기분을 한 단어로 말해 보는 연습이 좋습니다.') + ' ' + (ctx.big >= 2 ? '비겁 ' + ctx.big + '개 — 먼저 다가가는 쪽이지만, 상대가 맞춰 주길 기다리기도 해요.' : ''),
            PARTNER_EXPR[ctx.pElem],
            '둘의 표현 싱크: ' + (er.type === '같은 기운' ? '표현의 온도가 비슷해서 서로를 이해하기 쉬워요. 다만 둘 다 먼저 말하지 않으면 대화가 잠깐 멈출 수 있어요.' : er.type === '나를 생하는 기운' ? '상대가 먼저 분위기를 열어 주는 쪽이에요. 상대가 다가올 때 반응을 바로 보여 주면 좋아요.' : er.type === '내가 생하는 기운' ? '내가 표현을 이끄는 쪽이에요. 내가 조용해지면 상대는 "마음이 식었나" 하고 생각합니다.' : er.type === '내가 극하는 기운' ? '내 표현이 상대를 압도할 수 있어요. 말끝을 조금만 부드럽게 줄여 보세요.' : '표현 방식이 부딪히기 쉬워요. 서운함은 "나는 이런 게 좋았어"처럼 내 기준으로만 말하세요.') + ' ' + (ctx.in_ >= 2 ? '인성 ' + ctx.in_ + '개 — 상대의 말을 오래 마음에 담아 두는 편이라, 한 번 받은 상처는 꼭 한 번은 말로 풀어 주세요.' : '')
          ],
          teaser: '표현이 서툰 사람이 오해를 가장 많이 받아요. 그 오해의 정체를 풀어 드려요.'
        },
        {
          key: 'rhythm', hanja: '節', tab: '리듬', score: s3, headline: h3,
          firstLine: '일지 ' + ctx.myZhiKo + '(' + ctx.myZhiElem + ') × 상대 띠 ' + pKo + '(' + ctx.pElem + ') — ' + zr.type + '.',
          body: [
            '나의 리듬: ' + RHYTHM[ctx.myZhiElem],
            '상대의 리듬: ' + RHYTHM[ctx.pElem],
            '둘의 템포: ' + (zr.delta >= 8 ? '처음부터 서로의 속도를 맞추기 쉬워요. 다만 익숙해지면 변화를 잊지 않도록 한 달에 한 번 새로운 분위기를 만들어 보세요.' : zr.delta < 0 ? '빠름과 느림이 어긋나기 쉬워요. 맞춰야 할 건 속도가 아니라 순서예요 — 오늘 누가 먼저 분위기를 만들지 말로 정해 두면 편해집니다.' : '크게 부딪히지 않는 리듬이에요. 한쪽이 지칠 때 다른 쪽이 "오늘은 쉬자"고 말해 주면 오래갑니다.')
          ],
          teaser: '둘의 리듬이 어긋나는 시간대가 있어요. 맞춰야 할 건 속도가 아니라 순서입니다.'
        },
        {
          key: 'hurt', hanja: '心', tab: '소통·서운함', score: s4, headline: h4,
          firstLine: '나를 채우는 별(인성) ' + ctx.in_ + ' · 조이는 별(관성) ' + ctx.gwan + ' · 경쟁심(비겁) ' + ctx.big + '개.',
          body: [
            '내가 서운해지는 지점: ' + hurt1,
            '상대가 서운해지는 지점: ' + PARTNER_HURT[ctx.pElem] + (zr.delta < 0 ? ' 게다가 띠가 ' + zr.type + '이라 작은 말 한마디가 오래 남기 쉬워요.' : ''),
            '소통 팁: ' + (zr.type === '충' ? '"너는 이런 게 좋았고, 나는 이랬어"처럼 서로를 탓하지 않고 사실만 말해 보세요. 둘 다 지적을 받는 느낌에 예민합니다.' : zr.type === '형' || zr.type === '해' ? '가까울수록 예의가 필요해요. 서운함은 쌓지 말고 그날 한 번, 짧게 말하세요.' : '말이 잘 통해도 서운함을 "괜찮아"로 넘기면 쌓여요. 하루 한 번은 기분 단어 하나를 서로 말해 보세요.')
          ],
          teaser: '둘이 같은 순간에 서운해하는 지점이 하나 있어요. 그건 성격이 아니라 말의 순서 때문입니다.'
        },
        {
          key: 'care', hanja: '護', tab: '배려 팁', score: s5, headline: '오늘부터 쓸 수 있는 세 가지 배려',
          firstLine: '둘의 결(' + er.type + ' · ' + zr.type + ')에 맞춘 현실적인 배려 팁.',
          body: [
            '첫 한마디: "오늘 어땠어?"보다 "요즘 너는 어떤 게 편해?" — 상대의 ' + ctx.pElem + ' 결에 맞춰 선택지를 주면 마음이 열립니다.',
            (zr.delta >= 8 ? '잘 맞을 때일수록 서로의 휴식을 지켜 주세요. "오늘은 혼자만의 시간"을 말해도 서운하지 않게 약속 단어를 정해 두면 좋아요.' : zr.delta < 0 ? '속도가 반대라면 먼저 시작하는 사람은 내가 되고, 마무리는 상대가 하도록 번갈아 맡기세요.' : '익숙한 일상에서 작은 변화를 함께 만들어 보세요. 같은 분위기가 반복되면 리듬이 무뎌집니다.'),
            '만 19세 이상 성인 대상 콘텐츠이며, 성향·소통 중심의 참고용 해설입니다. 의학·상담 등 전문 조언을 대신하지 않습니다.'
          ],
          teaser: '둘 사이가 멀어지는 건 크게 싸워서가 아니라, 배려의 순서가 어긋나서입니다.'
        }
      ]
    };
  }

  /* 06 결혼의 시선 */
  var MAR_W = { 인성: 5, 관성: 5, 재성: 4, 식상: 4, 비겁: -2 };

  function buildGyeolhon(ctx) {
    var er = ctx.er, zr = ctx.zr, pKo = ctx.pKo + '띠';
    var s1 = clamp(55 + ctx.loveStar * 4 + zr.delta + er.delta * 0.6 + ctx.relGoodN * 4 - ctx.relCautionN * 3, 35, 96);
    var h1 = s1 >= 80 ? '둘이 "우리"를 같은 무게로 말할 수 있어요' : s1 >= 65 ? '방향은 맞아요 — 한 가지를 더 맞추면 됩니다' : s1 >= 50 ? '천천히 익어 가는 인연이에요' : '지금은 서로의 속도를 확인할 때예요';
    var s2 = clamp(58 + (ctx.myZhiElem === ctx.pElem ? 8 : 0) + er.delta * 0.5 + zr.delta * 0.6 + (ctx.gwan >= 2 ? 4 : 0), 35, 96);
    var h2 = s2 >= 78 ? '생활 리듬이 잘 맞는 한 집' : s2 >= 62 ? '역할만 정하면 편안한 한 집' : '서로 다른 습관을 미리 맞춰야 하는 한 집';
    var ranked = rankMonths(ctx.months, function (m) {
      return mScore(m, MAR_W, global.PreviewReading.zhiRelation(m.monthBranch, ctx.pIdx).delta * 1.0 + global.PreviewReading.zhiRelation(m.monthBranch, ctx.myZi).delta * 1.0);
    });
    var bm = ranked[0].m, bmZ = global.PreviewReading.zhiRelation(bm.monthBranch, ctx.pIdx);
    var s3 = clamp(52 + ranked[0].s * 0.35 + bmZ.delta, 35, 96);

    return {
      intro: '상대 ' + pKo + ' ' + ctx.pElem + ' × 내 일간 ' + ctx.dm.hanja + '(' + ctx.dm.ko + ')' + ctx.myElem + ' — ' + er.type + '. 관계의 별(' + ctx.loveStarName + ') ' + ctx.loveStar + '개.',
      tabs: [
        {
          key: 'inryeon', hanja: '緣', tab: '결혼의 인연운', score: s1, headline: h1,
          firstLine: '결혼 인연운 ' + s1 + '점 · ' + ZHI_VIEW[zr.type] + ' ' + ELEM_COMPOSE[er.type],
          body: [
            (ctx.loveStar >= 2 ? '관계의 별(' + ctx.loveStarName + ')이 ' + ctx.loveStar + '개로 넉넉해 인연이 여러 갈래로 들어오는 편이에요. 기준을 하나만 세우면 오래가는 인연으로 정리됩니다.' : ctx.loveStar === 1 ? '관계의 별이 하나 — 한 사람에게 마음이 오래 머무는 타입이에요. 결혼은 속도보다 확신이 중요합니다.' : '관계의 별이 옅어 인연이 늦게 무르익는 편이에요. 조급함을 내려놓으면 상대의 진심이 보입니다.'),
            (zr.type === '충' ? '띠가 충 — 결혼 후에도 서로 다른 점이 부딪힐 수 있어요. 하지만 그 다름이 집안의 균형을 잡아 줍니다.' : zr.type === '육합' || zr.type === '삼합' ? '띠가 ' + zr.type + ' — 가까운 사이가 결혼으로 이어질 때 호흡이 좋습니다. 주변의 축복도 따릅니다.' : zr.type === '형' || zr.type === '해' ? '띠가 ' + zr.type + ' — 가까울수록 말 한마디를 부드럽게. 결혼 후에도 서로의 선을 존중하면 오래갑니다.' : '띠의 ' + zr.type + ' 기운이 무난해, 서로의 생활을 조금씩 조율하면 오래갑니다.'),
            '2027 정미년 — ' + ctx.y27.keyword + '. ' + ctx.relLineShort
          ],
          teaser: '둘이 "우리"라는 단어를 같은 무게로 말할 수 있는지가 관건입니다.'
        },
        {
          key: 'life', hanja: '家', tab: '둘이 살면 어떤 모습일까', score: s2, headline: h2,
          firstLine: '일지 ' + ctx.myZhiKo + '(' + ctx.myZhiElem + ') × 상대 띠 ' + pKo + '(' + ctx.pElem + ') — ' + zr.type + ' · 생활 궁합 ' + s2 + '점.',
          body: [
            '돈 관리: ' + (ctx.jae >= 2 ? '내가 수입과 지출을 관리하는 쪽이 잘 맞아요. 상대는 큰 지출만 함께 결정하면 됩니다.' : ctx.in_ >= 2 ? '내가 보수적인 편이라 상대가 답답할 수 있어요. "이번 달 여유분"을 함께 정하고 자유롭게 쓰게 해 주세요.' : '생활비 통장을 하나 두고 둘 다 같은 금액을 넣는 방식이 안전합니다.'),
            '집안일: ' + (ctx.myZhiElem === ctx.pElem ? '둘의 생활 리듬이 비슷해 역할 분담이 자연스러워요. 다만 한쪽이 다 떠맡지 않게 목록을 정해 두세요.' : '리듬이 달라 "나는 이렇게 했는데"라는 서운함이 생기기 쉬워요. 담당을 취미·체력 기준으로 나누면 다툼이 줄어듭니다.'),
            '대화 습관: ' + (zr.delta >= 0 ? '말이 비교적 잘 통하는 편이라 하루 15분 대화 시간을 정하면 관계가 안정됩니다.' : '바쁜 날일수록 말이 짧아져 오해가 생겨요. 하루 한 마디라도 "오늘 어땠어?"를 꼭 주고받으세요.')
          ],
          teaser: '살아 보면 달라지는 것들 — 둘이 미리 정해 두면 좋은 세 가지가 있어요.'
        },
        {
          key: 'date', hanja: '約', tab: '프로포즈·날짜의 문', score: s3, headline: monthLabel(bm) + ' — 둘에게 문이 열린 달',
          firstLine: '2027 ' + bm.ganZhiKo + '월(' + monthRange(bm) + ') · 상대 띠와 ' + bmZ.type + ' — ' + ZHI_VIEW[bmZ.type],
          body: [
            '프로포즈·상견례·날짜 잡기: ' + bm.start.m + '월 ' + bm.start.d + '일 이후 ' + bm.termKo + '월이 둘에게 가장 좋은 창이에요. ' + (bmZ.delta > 0 ? '특히 ' + bm.termKo + '월 중순 주말이 무난합니다.' : '조용한 장소에서 소수 인원으로 진행하면 흐름이 편안합니다.'),
            '두 번째 창은 ' + monthLabel(ranked[1].m) + '(' + monthRange(ranked[1].m) + ')이에요. 첫 달을 놓쳤다면 이때 한 번 더 기회가 옵니다.',
            '행운의 요일: ' + ['월', '화', '수', '목', '금', '토', '일'][ctx.chart.dayGan % 7] + '요일 · 서로의 부모님께 인사드릴 때는 ' + ctx.myElem + ' 기운을 보태는 색(청·적·황·백·흑 중 ' + (ctx.weakEl === '목' ? '청' : ctx.weakEl === '화' ? '적' : ctx.weakEl === '토' ? '황' : ctx.weakEl === '금' ? '백' : '흑') + ')을 작게 더해 보세요.'
          ],
          teaser: '2027년, 둘에게 문이 열린 달이 한 번 있습니다.'
        }
      ]
    };
  }

  /* 07 번아웃의 쉼표 */
  function buildBurnout(ctx) {
    var h = HEALTH[ctx.strongEl], w = HEALTH[ctx.weakEl];
    var gap = Math.round(ctx.o.pct[ctx.strongEl] - ctx.o.pct[ctx.weakEl]);
    var s1 = clamp(72 - ctx.big * 4 - ctx.gwan * 2 + ctx.in_ * 3, 35, 95);
    var s2 = clamp(66 + ctx.in_ * 3 + (ctx.missing.length ? -4 : 4), 40, 96);
    var s3 = clamp(64 + ctx.in_ * 2 + ctx.sik * 2, 45, 96);
    var strongShare = Math.round(ctx.o.pct[ctx.strongEl]);
    var weakShare = Math.round(ctx.o.pct[ctx.weakEl]);
    var luckyName = ({ 목: '초록 식물·나무 소품', 화: '햇빛·촛불 색 소품', 토: '도자기·황톤 소품', 금: '금속·흰색 소품', 수: '물·파란 소품' })[ctx.weakEl];

    return {
      intro: '가장 강한 기운 ' + ctx.strongEl + '(' + hanjaOf(ctx.strongEl) + ') ' + strongShare + '% · ' + ctx.weakLabel + ' ' + ctx.weakEl + '(' + hanjaOf(ctx.weakEl) + ') ' + weakShare + '%.',
      tabs: [
        {
          key: 'tired', hanja: '疲', tab: '지친 이유', score: s1, headline: ctx.strongEl + ' 기운이 ' + strongShare + '% — 한쪽으로 쏠려 지쳤어요',
          firstLine: '강한 기운 ' + ctx.strongEl + '(' + hanjaOf(ctx.strongEl) + ') ' + strongShare + '% · ' + ctx.weakLabel + ' ' + ctx.weakEl + '(' + hanjaOf(ctx.weakEl) + ')' + (ctx.missing.length ? ' — 비어 있음' : '') + '.',
          body: [
            '강한 ' + ctx.strongEl + ' 기운이 계속 밀고 나가게 만들어요. 그런데 쉬는 신호를 보내는 ' + ctx.weakEl + ' 기운이 ' + (ctx.missing.length ? '비어 있어서' : weakShare + '%로 약해서') + ' 몸과 마음이 먼저 신호를 보냅니다. ' + h.excess + '이(가) 찾아오기 쉬운 상태예요.',
            (ctx.big >= 2 ? '비겁 ' + ctx.big + '개 — 남과 비교하며 혼자 버티는 힘이 강해요. "도움을 청하는 것"을 약함으로 느끼지 않게 조심하세요.' : ctx.gwan >= 2 ? '관성 ' + ctx.gwan + '개 — 책임감이 강해 거절을 못 하는 편이에요. "이번 주는 여기까지"라고 선을 그어 보세요.' : ctx.sik >= 2 ? '식상 ' + ctx.sik + '개 — 에너지를 밖으로 쏟아내느라 정작 나를 돌볼 시간이 없어요.' : '무난한 기운인데도 쌓이는 피로는 휴식의 순서가 어긋났기 때문일 수 있어요.'),
            '2027 정미년 — ' + ctx.y27.keyword + '. ' + ctx.relLineShort
          ],
          teaser: '지금 내 사주는 한쪽으로 너무 쏠려 있어요. 비어 있는 기운이 답입니다.'
        },
        {
          key: 'recover', hanja: '養', tab: '회복의 기운', score: s2, headline: ctx.weakEl + '(' + hanjaOf(ctx.weakEl) + ') 기운을 채우는 게 먼저',
          firstLine: ctx.weakLabel + ' ' + ctx.weakEl + '(' + hanjaOf(ctx.weakEl) + ') — ' + w.organ + ' 돌봄이 회복의 시작이에요.',
          body: [
            ELEM_RECOVER[ctx.weakEl],
            '회복의 소품: ' + luckyName + ' · ' + (ctx.o.missing.length ? '지금 내 사주에 비어 있는 기운' : '가장 약한 기운') + '을 보태는 것이라 지갑·책상·침대 옆에 두면 좋아요.',
            (gap >= 16 ? ctx.strongEl + ' 기운이 ' + strongShare + '%로 강한 편 — ' + h.excess + ' 같은 신호를 줄이는 것이 회복의 절반입니다.' : '오행이 비교적 고르게 흐르는 편이에요. 무리만 하지 않으면 컨디션이 잘 받쳐 줍니다.')
          ],
          teaser: '잠보다 먼저 채워야 하는 기운이 있어요. 그걸 모르면 휴식도 피로가 됩니다.'
        },
        {
          key: 'routine', hanja: '休', tab: '이번 주 3일 루틴', score: s3, headline: '3일이면 기운의 방향이 바뀝니다',
          firstLine: '이번 주 3일 — 채우기·비우기·지키기 순서로 가볍게.',
          body: [
            '1일차 · 채우기: ' + ELEM_RECOVER[ctx.weakEl].split('.')[0] + '. 잠들기 전 물 한 잔과 30분 일찍 눕기.',
            '2일차 · 비우기: 아침에 10분, 아무것도 하지 않고 앉아 있기. ' + (ctx.gwan >= 2 ? '해야 할 일 목록에서 "안 해도 되는 것" 하나를 지워 보세요.' : '스마트폰 알림을 1시간 끄고 ' + ctx.weakEl + ' 기운이 있는 곳(산책·욕실·창가)에서 쉬어 보세요.'),
            '3일차 · 지키기: ' + luckyName + '을 눈에 보이는 곳에 두고, 2027 정미년 ' + ctx.y27.keyword + ' 흐름에 맞춰 이번 주 목표는 딱 하나만 정하세요.'
          ],
          teaser: '사흘만 순서를 바꾸면 같은 일주일이 다르게 흘러갑니다.'
        }
      ]
    };
  }

  /* 08 2027 정미년 정밀 감정서 */
  function monthNamesOf(months, groups) {
    return months.filter(function (m) { return groups.indexOf(m.ganGroup) >= 0 || groups.indexOf(m.zhiGroup) >= 0; })
      .map(function (m) { return m.termKo + '월'; }).join('·');
  }
  function buildY2027(ctx) {
    var y = ctx.y27;
    var all = ctx.months.map(function (m) {
      var sc = mScore(m, { 관성: 10, 인성: 10, 재성: 10, 식상: 7, 비겁: -6 }, global.PreviewReading.zhiRelation(m.monthBranch, ctx.myZi).delta * 1.0);
      return { m: m, sc: sc };
    });
    var ranked = all.slice().sort(function (a, b) { return b.sc - a.sc; });
    var top = ranked.slice(0, 3), low = ranked.slice(-3).reverse();
    var half = function (arr) {
      var r = arr.slice().sort(function (a, b) { return b.sc - a.sc; });
      var hb = r[0], hw = r[r.length - 1];
      var avg = Math.round(arr.reduce(function (s, x) { return s + x.sc; }, 0) / arr.length);
      return { best: hb, worst: hw, avg: avg };
    };
    var h1 = half(all.slice(0, 6)), h2 = half(all.slice(6, 12));
    var rows = all.map(function (x) {
      return monthRow(x.m, x.sc >= 66 ? 'good' : x.sc >= 60 ? 'mid' : x.sc >= 56 ? 'calm' : 'warn', x.sc >= 66 ? '기회의 달' : x.sc >= 60 ? '무난한 달' : x.sc >= 56 ? '잔잔한 달' : '조심할 달', x.sc);
    });
    var cnt = function (grp) { return ctx.months.filter(function (m) { return m.ganGroup === grp || m.zhiGroup === grp; }).length; };
    var s1 = clamp(64 + ctx.relGoodN * 5 + ctx.in_ * 2 + ctx.gwan * 2 - ctx.relCautionN * 4, 45, 96);
    var s2 = clamp(h1.avg, 30, 95), s3 = clamp(h2.avg, 30, 95);
    var s4 = clamp(58 + cnt('재성') * 2 + cnt('관성') * 2 + ctx.relGoodN * 4, 40, 96);
    var warnN = all.filter(function (x) { return x.sc < 56; }).length;
    var s5 = clamp(58 - warnN * 4, 28, 72);

    return {
      intro: '2027 정미년(丁未年) — 천간 ' + y.ganSiShen + ' · 지지 ' + y.zhiSiShen + '. ' + y.keyword + '.',
      tabs: [
        {
          key: 'keyword', hanja: '年', tab: '한 해의 키워드', score: s1, headline: y.keyword,
          firstLine: '2027 정미년 — 천간 ' + y.ganSiShen + ' · 지지 ' + y.zhiSiShen + '. ' + y.line,
          body: [
            '한 해의 흐름: ' + (ctx.relGoodN && !ctx.relCautionN ? '2027 ' + ctx.relGood[0].type + ' — ' + ctx.relGood[0].text : ctx.relCautionN && !ctx.relGoodN ? '2027 ' + ctx.relCaution[0].type + ' — ' + ctx.relCaution[0].text : '원국과 뚜렷한 합·충 없이 잔잔하게 흐르는 해예요.'),
            '주의: ' + y.caution,
            '내 일간 ' + ctx.dm.hanja + '(' + ctx.dm.ko + ')' + ctx.myElem + ' 기준 — 강한 기운 ' + ctx.strongEl + ', ' + ctx.weakLabel + ' ' + ctx.weakEl + '. 한 해 동안 ' + ctx.weakEl + '(' + hanjaOf(ctx.weakEl) + ')을 보태는 선택이 힘이 됩니다.'
          ],
          teaser: '2027년, 내 사주에 가장 큰 기회가 오는 달과 조심할 달이 정해져 있습니다.'
        },
        {
          key: 'h1', hanja: '上', tab: '상반기', score: s2, headline: '상반기 최고의 달 — ' + monthLabel(h1.best.m),
          firstLine: '입춘~소서(2~7월) 평균 ' + h1.avg + '점 · 좋은 달 ' + monthLabel(h1.best.m) + ', 조심할 달 ' + monthLabel(h1.worst.m) + '.',
          body: [
            '상반기 흐름: ' + h1.best.m.ganSiShen + '·' + h1.best.m.zhiSiShen + ' 기운이 들어오는 ' + monthLabel(h1.best.m) + '(' + monthRange(h1.best.m) + ')에 새 일·인연·계약의 문이 열립니다. 이 달에 미뤄 둔 결정을 하나 옮겨 보세요.',
            monthLabel(h1.worst.m) + '(' + monthRange(h1.worst.m) + ')은 ' + h1.worst.m.ganSiShen + '·' + h1.worst.m.zhiSiShen + ' 기운 — 큰 지출과 감정적 결정을 한 박자 늦추세요.',
            '상반기 키워드: ' + h1.best.m.termKo + '월의 기회를 ' + h1.worst.m.termKo + '월의 신중함으로 지키기.'
          ],
          months: rows.slice(0, 6),
          teaser: '상반기에 문이 열리는 달과, 그 문을 닫아 버리기 쉬운 달이 따로 있어요.'
        },
        {
          key: 'h2', hanja: '下', tab: '하반기', score: s3, headline: '하반기 최고의 달 — ' + monthLabel(h2.best.m),
          firstLine: '입추~소한(8월~2028년 1월) 평균 ' + h2.avg + '점 · 좋은 달 ' + monthLabel(h2.best.m) + ', 조심할 달 ' + monthLabel(h2.worst.m) + '.',
          body: [
            '하반기 흐름: ' + monthLabel(h2.best.m) + '(' + monthRange(h2.best.m) + ')에 ' + h2.best.m.ganSiShen + '·' + h2.best.m.zhiSiShen + ' 기운이 들어와 결실·정산·관계의 진전이 있기 좋습니다.',
            monthLabel(h2.worst.m) + ' — ' + h2.worst.m.ganSiShen + '·' + h2.worst.m.zhiSiShen + ' 기운. 이 달에는 계약·투자·큰 말다툼을 피하고 재정비에 쓰세요.',
            '하반기 키워드: ' + h2.best.m.termKo + '월에 거두고, ' + h2.worst.m.termKo + '월에 정리.'
          ],
          months: rows.slice(6, 12),
          teaser: '하반기, 결실이 오는 달은 정해져 있어요. 그 전에 정리해야 할 게 하나 있습니다.'
        },
        {
          key: 'chance', hanja: '機', tab: '재물·일·관계 기회', score: s4, headline: '재물 ' + cnt('재성') + '달 · 일 ' + cnt('관성') + '달 · 배움 ' + cnt('인성') + '달',
          firstLine: '2027 12절월 중 재성 ' + cnt('재성') + '·관성 ' + cnt('관성') + '·인성 ' + cnt('인성') + '·식상 ' + cnt('식상') + '달.',
          body: [
            '재물: ' + (ctx.jae >= 2 ? '재성 ' + ctx.jae + '개로 버는 힘이 있어요. ' : '재성이 옅어도 ') + (monthNamesOf(ctx.months, ['재성']) ? '2027년 재성의 달(' + monthNamesOf(ctx.months, ['재성']) + ')에 수입의 문이 열립니다.' : '2027년에는 재성이 드는 달이 없어, 식상의 달에 아이디어로 버는 쪽이 낫습니다.'),
            '일: ' + (ctx.gwan >= 2 ? '관성 ' + ctx.gwan + '개 — 조직에서 신뢰가 쌓이는 해예요. ' : '') + (monthNamesOf(ctx.months, ['관성', '인성']) ? '관성·인성의 달(' + monthNamesOf(ctx.months, ['관성', '인성']) + ')에 이직·시험·자격에 좋습니다.' : '2027년에는 관성·인성이 드는 달이 없어, 실력을 다지는 해로 쓰는 편이 낫습니다.'),
            '관계: ' + ctx.relLine + ' 인성의 달에는 오래된 인연이 다시 닿고, 식상의 달에는 새 사람과 대화가 트입니다.'
          ],
          teaser: '2027년, 돈과 일과 사람이 각각 움직이는 달이 따로 있습니다.'
        },
        {
          key: 'caution', hanja: '戒', tab: '조심할 달', score: s5, headline: '조심할 달 — ' + low.map(function (x) { return monthLabel(x.m); }).join(', '),
          firstLine: '2027년 기운이 가장 약한 달 3곳: ' + low.map(function (x) { return monthLabel(x.m) + '(' + monthRange(x.m) + ')'; }).join(' · ') + '.',
          body: [
            monthLabel(low[0].m) + ' — ' + low[0].m.ganSiShen + '·' + low[0].m.zhiSiShen + ' 기운. 큰 결제·계약·감정적 통화를 피하고, 중요한 결정은 다음 달로 미루세요.',
            monthLabel(low[1].m) + ', ' + monthLabel(low[2].m) + ' — 컨디션과 말다툼을 조심하세요. 이 달에는 새로운 것을 시작하기보다 정리와 휴식에 쓰면 오히려 남습니다.',
            '공통 주의: ' + y.caution + ' — 조심할 달에는 ' + ctx.weakEl + '(' + hanjaOf(ctx.weakEl) + ') 기운을 보태는 소품과 일찍 자기가 최고의 대비입니다.'
          ],
          months: rows,
          teaser: '2027년에 큰 지출과 말다툼을 피해야 할 달이 세 곳 있어요.'
        }
      ]
    };
  }

  var BUILDERS = {
    ssum: buildSsum, jaehoe: buildJaehoe, sokgung: buildSokgung, ijik: buildIjik,
    don: buildDon, gyeolhon: buildGyeolhon, burnout: buildBurnout, y2027: buildY2027
  };

  /* =========================================================
     공개 API
     ========================================================= */
  function get(id) { return PRODUCT_MAP[id] || null; }

  function inputChips(chart, product, ctx) {
    var chips = [
      '일간 ' + chart.dayMaster.hanja + '(' + chart.dayMaster.ko + ')' + chart.dayMaster.elem,
      '일지 ' + ZHI_KO[chart.dayZhi] + '(' + chart.pillars.day.zhi.elem + ')'
    ];
    if (product.partner) {
      chips.push('상대 ' + ctx.pKo + '띠(' + ctx.pElem + ') · ' + (ctx.pSex === 'f' ? '여' : '남'));
    }
    return chips;
  }

  function build(chart, productId, opts) {
    var product = get(productId);
    if (!product || !chart) return null;
    var ctx = ctxOf(chart, opts);
    var out = BUILDERS[productId](ctx);
    var tabs = out.tabs.map(function (t, i) {
      return {
        key: t.key, index: i, hanja: t.hanja, tab: t.tab || product.tabs[i] || t.tab,
        score: t.score, grade: grade(t.score), headline: t.headline,
        firstLine: t.firstLine, body: t.body || [], teaser: t.teaser, months: t.months || null
      };
    });
    return {
      id: product.id, name: product.name, hanja: product.hanja, price: product.price,
      tier: product.tier, badge: product.badge, adult: !!product.adult, partner: !!product.partner,
      worry: product.worry, oneLiner: product.oneLiner, desc: product.desc,
      intro: out.intro || '', adultNote: out.adultNote || (product.adult ? '성인 전용 · 만 19세 이상 확인됨' : ''),
      inputs: inputChips(chart, product, ctx),
      tabs: tabs, includes: product.includes, teaser: product.teaser,
      shares: shareText(product)
    };
  }

  function shareText(product) {
    if (typeof product === 'string') product = get(product);
    if (!product) return '';
    return '「' + product.name + '」' + (product.adult ? ' 19+' : '') + ' — ' + product.teaser + ' · 사주콘(SAJUCON)';
  }

  function teaserCard(product, chart) {
    // 공유 티저 카드용 — 본문·개인정보(이름·생년월일) 미포함
    return {
      brand: '사주콘 · SAJUCON',
      edition: 'PREMIUM SAJU APPRAISAL',
      seal: product.hanja,
      badge: product.adult ? '19+' : (product.badge || ''),
      title: product.name,
      worry: product.worry,
      line: product.teaser,
      price: won(product.price),
      note: product.adult ? '성인 전용(만 19세 이상) · 본문 미포함' : '티저 카드 · 본문 미포함',
      footer: '내 사주로 확인하기 · 사주콘(SAJUCON)',
      alias: '',
      hasChart: !!chart
    };
  }

  global.PreviewPremium = {
    PRODUCTS: PRODUCTS, get: get, build: build, shareText: shareText, teaserCard: teaserCard,
    won: won, elemRel: elemRel
  };
})(typeof window !== 'undefined' ? window : globalThis);
