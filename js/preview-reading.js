/*
 * preview-reading.js — 사주콘 (SAJUCON) v2 감정 리포트 규칙 엔진
 * ------------------------------------------------------------------
 * 만세력(saju-core)의 4기둥·오행·십신·2027 관계 데이터를 바탕으로
 *  - 오늘의 총운 / 연애운 / 금전운 / 건강운 / 직장·학업운
 *  - 핵심 질의 4선 (연락·이직·재물 누수·시험)
 *  - 인연 케미 감정 (오행 상생·상극 + 지지 육합·삼합·충·형·해)
 *  - 말풍선 한마디 (자동 문구·프리셋)
 * 를 사람마다 다르게 생성한다. 외부 의존성/CDN 없음.
 */
(function (global) {
  'use strict';

  var ELEMS = ['목', '화', '토', '금', '수'];
  var HANJA = { 목: '木', 화: '火', 토: '土', 금: '金', 수: '水' };
  var ELEM_IDX = { 목: 0, 화: 1, 토: 2, 금: 3, 수: 4 };
  var ZHI_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var ZHI_ELEM = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
  var ZHI_TIME = ['23~01시', '01~03시', '03~05시', '05~07시', '07~09시', '09~11시', '11~13시', '13~15시', '15~17시', '17~19시', '19~21시', '21~23시'];
  var ANIMAL_ORDER = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'sheep', 'monkey', 'rooster', 'dog', 'pig'];

  var VERDICT = {
    good: { key: 'good', label: '긍정', seal: '吉' },
    caution: { key: 'caution', label: '신중', seal: '愼' },
    wait: { key: 'wait', label: '기다림', seal: '待' }
  };

  var GRADE = function (score) {
    return score >= 85 ? '매우 좋음' : score >= 70 ? '좋음' : score >= 55 ? '무난' : '주의';
  };
  var MOOD = function (score) { return score >= 90 ? '대박' : score <= 50 ? '조심' : '무난'; };

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, Math.round(n))); }
  function stars(score) {
    var s = Math.max(1, Math.min(5, Math.round(score / 20)));
    var t = '';
    for (var i = 0; i < s; i++) t += '★';
    for (var j = s; j < 5; j++) t += '☆';
    return { filled: s, text: t };
  }
  function relInfo(chart) {
    var good = [], caution = [];
    (chart.year2027.relations || []).forEach(function (r) {
      if (r.tone === 'good') good.push(r);
      else if (r.tone === 'caution') caution.push(r);
    });
    return {
      good: good, caution: caution, goodN: good.length, cautionN: caution.length,
      goodType: good.length ? good[0].type : '', cautionType: caution.length ? caution[0].type : ''
    };
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* =========================================================
     연애운 · 금전운 · 건강운 · 직장운 템플릿
     ========================================================= */
  var LOVE_HEAD = {
    목: '함께 자라나는 인연이 가까이',
    화: '확 피어오르는 설렘이 가까이',
    토: '오래 곁을 지키는 든든한 인연',
    금: '선이 분명해 오히려 편한 인연',
    수: '대화가 통하는 지적인 인연'
  };
  var LOVE_DESC = {
    목: '나란히 성장하려는 상대에게 마음이 열려요.',
    화: '표현이 분명한 상대에게 금방 끌려요.',
    토: '한결같은 사람에게 마음이 머물러요.',
    금: '예의와 약속을 지키는 상대에게 호감을 느껴요.',
    수: '밤샘 수다가 통하는 상대와 잘 맞아요.'
  };
  var HEALTH = {
    목: { organ: '간·눈·근육', tip: '눈이 뻑뻑하면 20분마다 먼 곳을 보고, 가벼운 스트레칭으로 목·어깨를 풀어 주세요.', excess: '스트레스성 두통과 눈 피로' },
    화: { organ: '심장·혈액순환', tip: '손발이 차다면 햇빛 아래 20분 걷기로 몸을 데워 주세요.', excess: '불면·각성·가슴 두근거림' },
    토: { organ: '위장·소화기', tip: '식사 시간을 일정하게 맞추고 차가운 음료는 줄여 보세요.', excess: '체중 증가와 나른한 소화 부담' },
    금: { organ: '폐·호흡기·피부', tip: '깊게 들이쉬고 내쉬는 심호흡과 물 한 잔으로 호흡기를 적셔 주세요.', excess: '기침·건조한 피부 트러블' },
    수: { organ: '신장·방광·수면', tip: '늦은 카페인을 줄이고 잠들기 전 미지근한 물로 수분을 보충하세요.', excess: '냉증·부종·잦은 졸음' }
  };

  /* =========================================================
     메인: chart → readings / worries / mini
     ========================================================= */
  function build(chart, opts) {
    opts = opts || {};
    var score = clamp(opts.score == null ? 75 : opts.score, 0, 100);
    var headline = opts.headline || '';
    var g = chart.groups;
    var o = chart.ohaeng;
    var strongEl = o.strong[0];
    var weakEl = o.missing[0] || o.weak[0];
    var weakLabel = o.missing.length ? '부족 오행' : '약한 오행';
    var y27 = global.SajuTexts.year2027(chart);
    var rel = relInfo(chart);
    var gender = chart.input.gender === 'F' ? 'F' : 'M';
    var dayEl = chart.dayMaster.elem;
    var zhi = chart.pillars.day.zhi;
    var dayGan = chart.dayGan;
    var dayZhi = chart.dayZhi;
    var luckyTime = ZHI_KO[dayZhi] + '시(' + ZHI_TIME[dayZhi] + ')';
    var pStar = gender === 'F' ? g.관성 : g.재성;
    var pStarName = gender === 'F' ? '관성' : '재성';
    var jae = g.재성, sik = g.식상, big = g.비겁, gwan = g.관성, in_ = g.인성;
    var g27 = chart.year2027.ganSiShen;
    var g27Group = global.SajuCore.tenGodGroup(g27);

    /* ---------- 1. 총운 ---------- */
    var total = {
      key: 'total', tab: '총운', hanja: '運', name: '오늘의 총운 감정', sub: 'TODAY’S FORTUNE',
      score: score, mood: MOOD(score), grade: GRADE(score), stars: stars(score),
      headline: headline || '오늘의 흐름을 천천히 읽어 보세요',
      lines: ['2027 정미년 — ' + y27.keyword, y27.line],
      chips: [
        { label: '일간', value: chart.dayMaster.hanja + ' ' + chart.dayMaster.ko + chart.dayMaster.elem },
        { label: '강한 기운', value: strongEl + '(' + HANJA[strongEl] + ') ' + o.counts[strongEl] + '개' },
        { label: weakLabel, value: weakEl + '(' + HANJA[weakEl] + ')' }
      ],
      short: score >= 80 ? '기운이 활짝 열려요' : score >= 60 ? '무난하게 흐르는 날' : '쉬어가며 정돈해요'
    };

    /* ---------- 2. 연애운 ---------- */
    var loveScore = clamp(66 + Math.min(pStar, 3) * 5 + (pStar === 0 ? -6 : 0) +
      (zhi.elem === dayEl ? 5 : 0) + (sik >= 2 ? 4 : 0) + rel.goodN * 4 - rel.cautionN * 4, 48, 96);
    var loveStarLine = pStar === 0
      ? '관계의 별(' + pStarName + ')이 옅게 들어 있어요. 취향이 맞는 모임에서 천천히 인연을 넓혀 보세요.'
      : pStar <= 2
      ? '관계의 별(' + pStarName + ')이 알맞게 있어 끌리는 인연을 알아보는 눈이 좋아요. 먼저 한 걸음 다가가면 답이 와요.'
      : '관계의 별(' + pStarName + ')이 넉넉해 선택지가 많은 편이에요. 기준을 하나만 정하면 오래가는 인연이 됩니다.';
    var loveRelLine = rel.goodN && !rel.cautionN
      ? '2027 정미년 ' + rel.goodType + ' — 사람과의 인연이 힘이 되는 해예요.'
      : rel.cautionN && !rel.goodN
      ? '2027 정미년 ' + rel.cautionType + ' — 가까운 사이일수록 말 한마디를 부드럽게.'
      : '2027 정미년 — 관계의 흐름이 잔잔해요. 편안한 만남이 오래갑니다.';
    var love = {
      key: 'love', tab: '연애운', hanja: '緣', name: '연애운 · 인연과 애정', sub: 'LOVE & RELATIONSHIP',
      score: loveScore, grade: GRADE(loveScore), stars: stars(loveScore),
      headline: LOVE_HEAD[zhi.elem],
      lines: ['일지 ' + zhi.hanja + zhi.ko + '(' + zhi.elem + ') — ' + LOVE_DESC[zhi.elem] + ' ' + loveStarLine, loveRelLine],
      chips: [
        { label: '배우자궁', value: zhi.hanja + zhi.ko + '(' + zhi.elem + ')' },
        { label: '관계의 별', value: pStarName + ' ' + pStar + '개' }
      ],
      short: pStar === 0 ? '천천히 넓히는 인연' : (rel.cautionN && !rel.goodN ? '말 한마디를 부드럽게' : '다가가면 답이 와요')
    };

    /* ---------- 3. 금전운 ---------- */
    var moneyScore = clamp(64 + Math.min(jae, 4) * 4 + Math.min(sik, 3) * 2 - Math.max(0, big - 1) * 3 +
      (g27Group === '재성' ? 6 : 0) + rel.goodN * 3 - rel.cautionN * 3, 46, 96);
    var moneyHead = jae === 0 ? '새는 돈부터 막아야 하는 달'
      : jae === 1 ? '꾸준히 모으는 재물 흐름'
      : jae === 2 ? '버는 힘과 모으는 힘이 함께'
      : '재물 그릇이 큰 사주 — 관리가 관건';
    var moneyL1 = jae === 0
      ? '재성(財星)이 옅은 편이지만 식상 ' + sik + '개가 아이디어를 돈으로 바꿔 줄 수 있어요. 고정 지출부터 점검해 보세요.'
      : '재물의 별 재성 ' + jae + '개 — 수입이 들어오는 문이 ' + (jae >= 3 ? '여러 개' : '한두 개') + ' 보여요. 저축 비율을 먼저 정하면 새는 돈이 줄어요.';
    var moneyL2 = g27Group === '재성'
      ? '2027 정미년 천간이 ' + g27 + ' — 들어오는 돈이 늘기 좋은 해예요. 지출은 카드보다 현금으로.'
      : rel.goodN && !rel.cautionN
      ? '2027 정미년 ' + rel.goodType + ' — 협업과 귀인을 통해 돈이 움직여요.'
      : rel.cautionN && !rel.goodN
      ? '2027 정미년 ' + rel.cautionType + ' — 큰 지출과 투자는 한 박자 늦춰 확인하세요.'
      : '지출 메모를 3일만 해 보면 새는 돈이 또렷하게 보여요.';
    var money = {
      key: 'money', tab: '금전운', hanja: '財', name: '금전운 · 재물과 결실', sub: 'WEALTH & MONEY',
      score: moneyScore, grade: GRADE(moneyScore), stars: stars(moneyScore),
      headline: moneyHead, lines: [moneyL1, moneyL2],
      chips: [
        { label: '재성', value: jae + '개' },
        { label: '비겁', value: big + '개' + (big >= 3 ? ' · 지출 주의' : '') }
      ],
      short: jae === 0 ? '지출 점검이 먼저' : jae >= 3 ? '관리가 곧 재물' : '꾸준히 모으면 쌓여요'
    };

    /* ---------- 4. 건강운 ---------- */
    var gap = Math.round(o.pct[strongEl] - o.pct[weakEl]);
    var healthScore = clamp(93 - gap * 0.55 - o.missing.length * 4, 48, 96);
    var h = HEALTH[weakEl];
    var health = {
      key: 'health', tab: '건강운', hanja: '健', name: '건강운 · 심신과 컨디션', sub: 'BODY & MIND',
      score: healthScore, grade: GRADE(healthScore), stars: stars(healthScore),
      headline: weakEl + '(' + HANJA[weakEl] + ') ' + (o.missing.length ? '비어 있음' : '가장 약함') + ' — ' + h.organ + ' 돌봄',
      lines: [
        (o.missing.length ? '기운이 비어 있어요. ' : '기운이 가장 약해요. ') + h.tip,
        gap >= 16
          ? strongEl + ' 기운이 ' + Math.round(o.pct[strongEl]) + '%로 강한 편 — ' + HEALTH[strongEl].excess + '을 조심하세요.'
          : '오행이 비교적 고르게 흐르는 편이에요 — 무리만 하지 않으면 컨디션이 잘 받쳐 줍니다.'
      ],
      chips: [
        { label: weakLabel.split(' ')[0], value: weakEl + '(' + HANJA[weakEl] + ')' },
        { label: '강한 기운', value: strongEl + ' ' + Math.round(o.pct[strongEl]) + '%' }
      ],
      short: gap >= 16 ? '과한 기운을 덜어내요' : h.organ.split('·')[0] + ' 돌봄이 먼저'
    };

    /* ---------- 5. 직장·학업운 ---------- */
    var workScore = clamp(64 + Math.min(gwan, 4) * 4 + Math.min(in_, 3) * 3 + Math.min(sik, 3) * 2 +
      rel.goodN * 4 - rel.cautionN * 3, 46, 96);
    var workHead = in_ >= 2 ? '배움과 자격이 힘을 받는 해'
      : gwan >= 2 ? '조직에서 이름이 오르는 흐름'
      : sik >= 2 ? '실력이 결과물로 보이는 흐름'
      : '한 가지를 끝까지 밀면 결실이 와요';
    var workL1 = gwan === 0
      ? '관성(직장운의 별)이 옅어 자유롭게 일하는 쪽이 잘 맞아요. 스스로 루틴을 정하면 성과가 남습니다.'
      : gwan <= 2
      ? '관성 ' + gwan + '개 — 조직·시험에서 신뢰를 얻기 좋은 배치예요. 문서와 절차를 꼼꼼히 챙기면 점수가 올라요.'
      : '관성 ' + gwan + '개 — 책임이 따르는 자리로 가기 쉬워요. 일의 경계를 분명히 해야 지치지 않습니다.';
    var work = {
      key: 'work', tab: '직장운', hanja: '成', name: '직장·학업운 · 일과 성취', sub: 'WORK & STUDY',
      score: workScore, grade: GRADE(workScore), stars: stars(workScore),
      headline: workHead,
      lines: [workL1, '2027 정미년 — ' + y27.keyword + '. 오늘 할 일: ' + (headline || '작은 일 하나를 마무리해 보세요') + '.'],
      chips: [
        { label: '관성', value: gwan + '개' },
        { label: '인성', value: in_ + '개' },
        { label: '식상', value: sik + '개' }
      ],
      short: in_ >= 2 ? '배움에 투자하세요' : gwan >= 2 ? '신뢰가 쌓여요' : '하나에 집중!'
    };

    var mini = [
      { key: 'love', label: '인연·애정', hanja: '緣', score: loveScore, short: love.short },
      { key: 'money', label: '재물·금전', hanja: '財', score: moneyScore, short: money.short },
      { key: 'health', label: '심신·건강', hanja: '健', score: healthScore, short: health.short },
      { key: 'work', label: '직업·성취', hanja: '成', score: workScore, short: work.short }
    ];

    /* ---------- 핵심 질의 4선 ---------- */
    var worries = {};

    // 01 연락이 올까요
    var wContactV = 'caution';
    if ((rel.goodN && !rel.cautionN && score >= 58) || (score >= 82 && !rel.cautionN)) wContactV = 'good';
    else if (score < 58 || (rel.cautionN && !rel.goodN && score < 76)) wContactV = 'wait';
    worries.contact = {
      key: 'contact', num: '01', label: '연락이 올까요', sub: '연락 · 관계',
      verdict: VERDICT[wContactV],
      headline: wContactV === 'good' ? '먼저 건네는 한마디가 문을 열어요'
        : wContactV === 'wait' ? '오늘은 기다리는 쪽이 이겨요' : '재촉보다 한 박자 여유가 약이에요',
      lines: wContactV === 'good'
        ? ['상대도 답을 고르는 중일 수 있어요. 짧고 가벼운 안부 한 줄이면 충분합니다.', '저녁 무렵에 한 번만 보내고, 답이 늦어도 재촉은 금물.']
        : wContactV === 'wait'
        ? ['오늘은 내 쪽에서 먼저 움직이면 피로해져요. 할 일을 끝내고 마음을 비워 두세요.', '내일 아침, 한 줄 안부면 다시 물꼬가 트입니다.']
        : ['연락의 별이 잠시 흐려요. 같은 말을 반복하기보다 맥락을 정리해 한 번에 보내세요.', '하루를 건너뛰면 오히려 답이 편하게 돌아오는 흐름.'],
      tip: '행운의 시간 ' + luckyTime + ' · 메시지는 한 문장으로'
    };

    // 02 이직의 적기
    var wJobV = ((gwan >= 2 && score >= 62) || (rel.goodN && !rel.cautionN && gwan >= 1)) ? 'good'
      : (gwan === 0 || score < 55) ? 'wait' : 'caution';
    worries.job = {
      key: 'job', num: '02', label: '이직의 적기', sub: '이직 · 변화',
      verdict: VERDICT[wJobV],
      headline: wJobV === 'good' ? '판을 옮기기 좋은 기운이 서 있어요'
        : wJobV === 'wait' ? '지금은 실력을 다듬는 쪽이 남아요' : '조건은 갖췄지만 타이밍 한 번 더',
      lines: wJobV === 'good'
        ? ['관성 ' + gwan + '개와 인성 ' + in_ + '개가 받쳐 주는 해예요. 공고를 보며 눈을 키워 두세요.', '2027 정미년 — ' + y27.keyword + '. 면접에서는 숫자와 결과로 말하면 힘이 실립니다.']
        : wJobV === 'wait'
        ? ['관성의 별이 옅어 지금은 이직보다 내 페이스를 다지는 편이 남는 선택이에요.', '새 자격이나 작품 하나를 마무리하면 다음 문이 열립니다.']
        : ['관성이 ' + gwan + '개로 결정에는 신중이 필요해요. 지금 자리에서의 성과를 기록해 두세요.', '다음 달 공고와 조건을 비교한 뒤 움직여도 늦지 않습니다.'],
      tip: '행운의 요일 ' + ['월', '화', '수', '목', '금', '토', '일'][dayGan % 7] + '요일 · 이력서는 한 장으로'
    };

    // 03 재물 누수 점검
    var leakArea = big >= 2 ? '모임·충동지출'
      : sik >= 2 ? '취미·외식·선물'
      : in_ >= 2 ? '학습·구독·건강'
      : gwan >= 2 ? '업무·교통·계약'
      : { 화: '모임·외식·충동구매', 수: '교통·통신·구독료', 목: '자기계발·책·선물', 금: '카드·장비·옷', 토: '식비·집안 살림' }[weakEl];
    var wMoneyV = (big >= 3 || rel.cautionN) ? 'caution' : (jae >= 3 && score >= 65 ? 'good' : 'caution');
    worries.money = {
      key: 'money', num: '03', label: '재물 누수 점검', sub: '이번 달 돈',
      verdict: VERDICT[wMoneyV],
      headline: wMoneyV === 'good' ? '들어오는 돈이 있어도 관리가 이겨요' : '새는 곳은 ' + leakArea + ' — 한도부터 정하세요',
      lines: wMoneyV === 'good'
        ? ['재성 ' + jae + '개로 들어오는 문이 여럿이에요. 다만 ' + leakArea + ' 쪽에서 새기 쉬우니 먼저 한도를 정하세요.', '2027 정미년 — ' + y27.keyword + '. 저축 비율을 정하면 남는 돈이 커집니다.']
        : ['이번 달은 ' + leakArea + ' 쪽에서 지출이 새기 쉬워요. 카드보다 현금 한도로 먼저 잠그세요.', '고정지출을 점검하고, 결제 전 3초 멈추는 습관만으로도 달라집니다.'],
      tip: '행운 팁: 이번 주 지갑에는 현금 ' + (3 + (dayGan % 4)) + '만 원만 · 결제 전 3초 멈춤'
    };

    // 04 시험·면접 기운
    var wExamV = (in_ + gwan >= 2 && score >= 60) ? 'good'
      : (score < 55 || (in_ === 0 && gwan === 0)) ? 'wait' : 'caution';
    worries.exam = {
      key: 'exam', num: '04', label: '시험·면접 기운', sub: '시험 · 면접',
      verdict: VERDICT[wExamV],
      headline: wExamV === 'good' ? '머리에 차오르는 기운이 좋은 날이에요'
        : wExamV === 'wait' ? '컨디션부터 정비하는 게 먼저' : '기본기가 합격을 나눠요',
      lines: wExamV === 'good'
        ? ['인성 ' + in_ + '개가 문서운을 받쳐 줘요. 핵심 요약 세 장만 반복해 보세요.', '면접은 첫 30초에 결론부터 — 오늘 할 일: ' + (headline || '기출 한 세트') + '.']
        : wExamV === 'wait'
        ? ['오늘은 집중력이 흔들리기 쉬워요. 25분 공부 · 5분 휴식으로 리듬부터 잡으세요.', '잠을 충분히 자는 것이 오늘의 최고 학습법입니다.']
        : ['인성 ' + in_ + '개 · 관성 ' + gwan + '개 — 아는 것을 정확히 쓰는 쪽이 유리해요. 오답 노트부터 보세요.', '시험·면접 전날은 새로운 교재보다 요약본으로 마무리하세요.'],
      tip: '행운 팁: 답안 첫 줄에 결론 먼저 · 시험 전 물 한 잔'
    };

    return {
      tabs: { total: total, love: love, money: money, health: health, work: work },
      order: ['total', 'love', 'money', 'health', 'work'],
      mini: mini,
      worries: worries,
      worryOrder: ['contact', 'job', 'money', 'exam'],
      weakElem: weakEl,
      strongElem: strongEl,
      missing: o.missing.slice(),
      todayElem: opts.todayElem || null
    };
  }

  /* =========================================================
     인연 케미 감정 — 오행 상생/상극 + 지지 관계
     ========================================================= */
  var ELEM_REL_DESC = {
    '같은 기운': '닮은 결이라 편하게 통합니다.',
    '내가 생하는 기운': '내 기운이 상대에게 흘러가 서로 편해요.',
    '나를 생하는 기운': '상대가 내 기운을 채워 줘 고마운 관계.',
    '내가 극하는 기운': '내가 챙기고 이끄는 쪽이 되어 피로할 수 있어요.',
    '나를 극하는 기운': '서로 자극이 크지만 그만큼 성장이 붙습니다.'
  };
  var ZHI_REL_DESC = {
    '육합': '가장 가까운 합 — 말이 통하고 손발이 맞아요.',
    '삼합': '셋이 모여 완성되는 합 — 함께하면 시너지가 커요.',
    '충': '정반대라 부딪히기 쉬우나, 맞춰 가면 판이 바뀝니다.',
    '형': '예의와 선을 지키면 편안해집니다.',
    '해': '가까울수록 말 한마디를 부드럽게.',
    '자형': '닮은 결끼리 부딪히지 않게 한 박자 여유를.',
    '동일 지지': '같은 띠라 고민이 통하는 단짝.',
    '무난': '크게 흔들리지 않는 편안한 흐름.'
  };

  function zodiacIndex(code) {
    var i = ANIMAL_ORDER.indexOf(code);
    return i < 0 ? 0 : i;
  }

  function zhiRelation(a, b) {
    var pair = function (x, y) { return (a === x && b === y) || (a === y && b === x); };
    var hePairs = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
    for (var i = 0; i < hePairs.length; i++) if (pair(hePairs[i][0], hePairs[i][1])) return { type: '육합', delta: 14 };
    var triads = [[8, 0, 4], [11, 3, 7], [2, 6, 10], [5, 9, 1]];
    for (var t = 0; t < triads.length; t++) {
      if (a !== b && triads[t].indexOf(a) >= 0 && triads[t].indexOf(b) >= 0) return { type: '삼합', delta: 10 };
    }
    if (Math.abs(a - b) === 6) return { type: '충', delta: -14 };
    if (a === b) {
      return [4, 6, 9, 11].indexOf(a) >= 0 ? { type: '자형', delta: -4 } : { type: '동일 지지', delta: 6 };
    }
    var hyungSets = [[2, 5, 8], [1, 10, 7]];
    for (var h = 0; h < hyungSets.length; h++) {
      if (hyungSets[h].indexOf(a) >= 0 && hyungSets[h].indexOf(b) >= 0) return { type: '형', delta: -6 };
    }
    if (pair(0, 3)) return { type: '형', delta: -6 };
    var haePairs = [[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]];
    for (var k = 0; k < haePairs.length; k++) if (pair(haePairs[k][0], haePairs[k][1])) return { type: '해', delta: -4 };
    return { type: '무난', delta: 0 };
  }

  function buildChemi(input) {
    // input: { myElem, myZodiac, myAlias, partnerElem, partnerZodiac, partnerAlias }
    var mi = ELEM_IDX[input.myElem], pi = ELEM_IDX[input.partnerElem];
    var elemRel, elemDelta;
    if (mi === pi) { elemRel = '같은 기운'; elemDelta = 8; }
    else if ((mi + 1) % 5 === pi) { elemRel = '내가 생하는 기운'; elemDelta = 10; }
    else if ((pi + 1) % 5 === mi) { elemRel = '나를 생하는 기운'; elemDelta = 14; }
    else if ((mi + 2) % 5 === pi) { elemRel = '내가 극하는 기운'; elemDelta = -6; }
    else { elemRel = '나를 극하는 기운'; elemDelta = -10; }

    var za = zodiacIndex(input.myZodiac), zb = zodiacIndex(input.partnerZodiac);
    var zr = zhiRelation(za, zb);
    var score = clamp(70 + elemDelta + zr.delta, 40, 98);

    var headline;
    if (zr.type === '육합') headline = '말 안 해도 통하는 단짝 케미';
    else if (zr.type === '삼합') headline = '같이 있으면 시너지 폭발';
    else if (zr.type === '충') headline = '부딪히며 크는 티키타카 케미';
    else if (elemRel === '나를 생하는 기운') headline = '나를 채워 주는 복덩이 케미';
    else if (elemRel === '내가 생하는 기운') headline = '내가 챙겨 주고 싶은 케미';
    else if (elemRel === '나를 극하는 기운') headline = '겉은 차가운데 알수록 진국';
    else if (elemRel === '내가 극하는 기운') headline = '내가 주도권을 쥐기 쉬운 케미';
    else if (elemRel === '같은 기운') headline = '같은 결이라 편안한 케미';
    else headline = '알아 갈수록 정이 드는 케미';
    if (score >= 88 && zr.type !== '육합' && zr.type !== '삼합') headline = '천생연분급 찰떡 케미';

    var lines = [
      '오행은 ' + input.myElem + '(' + HANJA[input.myElem] + ') × ' + input.partnerElem + '(' + HANJA[input.partnerElem] + ') — ' + elemRel + '. ' + ELEM_REL_DESC[elemRel],
      '띠는 ' + ZHI_KO[za] + ' × ' + ZHI_KO[zb] + ' — ' + zr.type + '. ' + ZHI_REL_DESC[zr.type]
    ];
    var summary = input.myAlias + ' × ' + input.partnerAlias + ' = ' + score + '점 · ' + headline;
    return {
      score: score, grade: GRADE(score), headline: headline,
      elemRel: elemRel, zhiRel: zr.type,
      myAlias: input.myAlias, partnerAlias: input.partnerAlias,
      myElem: input.myElem, partnerElem: input.partnerElem,
      lines: lines, summary: summary
    };
  }

  function partnerElemFor(partnerTint, partnerZodiac) {
    if (partnerTint && partnerTint !== '원본') return partnerTint;
    return ZHI_ELEM[zodiacIndex(partnerZodiac)];
  }

  /* =========================================================
     말풍선 한마디
     ========================================================= */
  var BUBBLE_PRESETS = [
    '오늘은 지갑 닫기!',
    '먼저 톡 보내 봐',
    '대박 기운 충전 완료!',
    '잠깐 쉬어가도 돼',
    '물 한 잔 먼저 마셔!',
    '하나만 끝내자!',
    '오늘도 잘될 거야',
    '행운 충전 완료'
  ];

  function bubbleAuto(tabKey, score, isDuo) {
    if (isDuo) return '우리 케미 폭발 중!';
    if (tabKey === 'love') return score >= 68 ? '먼저 톡 보내 봐' : '마음만 접어 두자';
    if (tabKey === 'money') return score >= 70 ? '들어오는 돈 잡아!' : '오늘은 지갑 닫기!';
    if (tabKey === 'health') return '물 한 잔 먼저 마셔!';
    if (tabKey === 'work') return score >= 66 ? '하나만 끝내자!' : '잠깐 숨 고르기';
    return score >= 90 ? '대박 기운 충전 완료!' : score >= 68 ? '오늘은 흐름이 좋아!' : score >= 50 ? '무난하게 가도 좋아' : '잠깐 쉬어가도 돼';
  }

  global.PreviewReading = {
    HANJA: HANJA, ELEMS: ELEMS, ZHI_KO: ZHI_KO, ZHI_ELEM: ZHI_ELEM, VERDICT: VERDICT,
    BUBBLE_PRESETS: BUBBLE_PRESETS,
    build: build, buildChemi: buildChemi, partnerElemFor: partnerElemFor,
    bubbleAuto: bubbleAuto, zodiacIndex: zodiacIndex, zhiRelation: zhiRelation,
    GRADE: GRADE, MOOD: MOOD
  };
})(typeof window !== 'undefined' ? window : globalThis);
