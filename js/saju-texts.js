/*
 * saju-texts.js — 무료 일간·오행·2027 정미년 문구 라이브러리 (한국어)
 * 사주 계산식(saju-core.js)이 산출한 일간/오행/십신/관계 값을 받아 문장을 조합한다.
 */
(function (global) {
  'use strict';

  var ILGAN = [
    { // 甲
      hanja: '甲', ko: '갑', elem: '목', image: '큰 나무',
      oneLiner: '곧게 뻗는 큰 나무처럼 — 한번 정한 방향은 끝까지 밀고 가는 사람.',
    },
    { // 乙
      hanja: '乙', ko: '을', elem: '목', image: '덩굴·화초',
      oneLiner: '바람에 휘어도 꺾이지 않는 덩굴처럼 — 처세와 관계의 달인.',
    },
    { // 丙
      hanja: '丙', ko: '병', elem: '화', image: '한낮의 태양',
      oneLiner: '아무도 못 본 곳까지 비추는 태양처럼 — 존재 자체가 분위기를 데우는 사람.',
    },
    { // 丁
      hanja: '丁', ko: '정', elem: '화', image: '촛불·별빛',
      oneLiner: '어두운 곳을 읽는 촛불처럼 — 작지만 깊게 파고드는 통찰의 사람.',
    },
    { // 戊
      hanja: '戊', ko: '무', elem: '토', image: '큰 산·대지',
      oneLiner: '쉽게 흔들리지 않는 큰 산처럼 — 사람을 품고 판을 깔아 주는 사람.',
    },
    { // 己
      hanja: '己', ko: '기', elem: '토', image: '기름진 밭흙',
      oneLiner: '씨앗을 키워 내는 밭흙처럼 — 현실 감각과 배려로 판을 수확하는 사람.',
    },
    { // 庚
      hanja: '庚', ko: '경', elem: '금', image: '강철·도끼',
      oneLiner: '단번에 베어 내는 강철처럼 — 결단과 의리로 밀어붙이는 사람.',
    },
    { // 辛
      hanja: '辛', ko: '신', elem: '금', image: '보석·바늘',
      oneLiner: '빛을 다듬는 보석처럼 — 디테일과 품격으로 차이를 만드는 사람.',
    },
    { // 壬
      hanja: '壬', ko: '임', elem: '수', image: '바다·큰 강',
      oneLiner: '모든 물을 품는 바다처럼 — 스케일과 지혜로 판을 넓히는 사람.',
    },
    { // 癸
      hanja: '癸', ko: '계', elem: '수', image: '이슬비·샘물',
      oneLiner: '보이지 않는 곳까지 스며드는 이슬비처럼 — 감성과 직관으로 흐름을 읽는 사람.',
    }
  ];

  // 2027 정미년(丁未) 일간별 키워드 — 丁·未의 십신 조합 반영
  var Y2027 = [
    { // 甲: 丁 상관 / 未 정재
      keyword: '재능이 돈으로 바뀌는 해',
      line: '말·글·기획 같은 표현이 곧 수익으로 이어지기 좋습니다. ‘해볼까’ 했던 콘텐츠나 부업을 실제 상품으로 옮겨 보세요.',
      caution: '말이 앞서 갈등이 생길 수 있으니 톤 조절은 필수.'
    },
    { // 乙: 丁 식신 / 未 편재
      keyword: '아이디어가 현금이 되는 해',
      line: '준비해 둔 재능이 자연스럽게 팔리는 흐름입니다. 작게 시작한 판매·부업이 첫 매출을 만들기 좋은 자리.',
      caution: '욕심내어 여러 개를 벌리면 체력이 먼저 지칩니다.'
    },
    { // 丙: 丁 겁재 / 未 상관
      keyword: '경쟁이 나를 키우는 해',
      line: '동료·동업자와의 경쟁 속에서 실력이 드러나고 새 판이 열립니다. 같이할 사람과의 역할 분담이 관건.',
      caution: '감정 소모전은 피하고 지출·보증은 한 번 더 확인하세요.'
    },
    { // 丁: 丁 비견 / 未 식신
      keyword: '내 이름으로 판을 여는 해',
      line: '독립·창업·브랜딩처럼 내 이름을 걸 일이 힘을 받습니다. 표현과 결과물을 밖으로 드러낼수록 운이 붙어요.',
      caution: '비견 경쟁 — 수익 배분은 말이 아니라 문서로 남기세요.'
    },
    { // 戊: 丁 정인 / 未 겁재
      keyword: '배움과 지원이 들어오는 해',
      line: '공부·자격증·문서·윗사람의 도움이 잘 붙습니다. 지식에 투자한 만큼 다음 해에 회수됩니다.',
      caution: '겁재 — 동업 제안과 돈 거래는 신중하게.'
    },
    { // 己: 丁 편인 / 未 비견
      keyword: '전문성으로 갈아타는 해',
      line: '새 기술·자격·전문 분야로 몸을 옮기기 좋은 흐름. 남들이 안 가 본 길에서 차이가 납니다.',
      caution: '생각이 많아져 결정이 늦어질 수 있으니 기한을 정하세요.'
    },
    { // 庚: 丁 정관 / 未 정인
      keyword: '직책과 신뢰가 커지는 해',
      line: '승진·이직·계약처럼 공식적인 자리에서 이름이 오릅니다. 문서와 인증을 갖출수록 유리합니다.',
      caution: '책임이 늘어나는 만큼 몸을 아끼세요.'
    },
    { // 辛: 丁 편관 / 未 편인
      keyword: '압박을 실력으로 바꾸는 해',
      line: '시험이나 경쟁처럼 밀어붙여야 하는 자리에서 오히려 성과가 납니다. 스트레스 관리가 성패를 가릅니다.',
      caution: '무리한 일정과 견디기식 버티기는 금물.'
    },
    { // 壬: 丁 정재 / 未 정관
      keyword: '돈과 안정, 계획이 결실 맺는 해',
      line: '꾸준히 만든 수입원과 커리어가 안정 궤도에 오릅니다. 계약·급여처럼 안정적인 재물을 챙기기 좋은 해.',
      caution: '안정에 안주하면 확장의 타이밍을 놓칠 수 있습니다.'
    },
    { // 癸: 丁 편재 / 未 편관
      keyword: '기회가 늘고 선택이 중요한 해',
      line: '투자·사업·이직 등 새로운 돈의 문이 여러 개 열립니다. 크게 벌리기보다 하나를 골라 집중해야 결실이 남습니다.',
      caution: '편관의 압박 — 무리한 확장과 보증은 피하세요.'
    }
  ];

  function ohaengRank(chart) {
    // 개수 내림차순, 동률이면 목화토금수 순
    var order = ['목', '화', '토', '금', '수'];
    return order.slice().sort(function (a, b) {
      return chart.ohaeng.counts[b] - chart.ohaeng.counts[a] || order.indexOf(a) - order.indexOf(b);
    });
  }

  function freeLine(chart) {
    var il = ILGAN[chart.dayGan];
    var strong = chart.ohaeng.strong[0];
    var weakElem = chart.ohaeng.weak[0];
    var strongText = chart.ohaeng.missing.length
      ? strong + ' 기운이 가장 강하고 ' + chart.ohaeng.missing.join('·') + ' 기운이 비어 있는 사주'
      : strong + ' 기운이 가장 강하고 ' + weakElem + ' 기운이 가장 약한 사주';
    return il.oneLiner + ' ' + strongText + '입니다.';
  }

  function year2027(chart) {
    var y = Y2027[chart.dayGan];
    var rel = chart.year2027.primaryRelation;
    return {
      keyword: y.keyword,
      line: y.line,
      caution: y.caution,
      relation: rel,
      ganSiShen: chart.year2027.ganSiShen,
      zhiSiShen: chart.year2027.zhiSiShen
    };
  }

  function receiptNo(chart) {
    var key = chart.solarStr + '|' + (chart.timeKnown ? chart.hour + ':' + chart.minute : 'X') + '|' + chart.input.gender + '|' + chart.dayGan + chart.dayZhi;
    var h = 0;
    for (var i = 0; i < key.length; i++) h = ((h * 31) + key.charCodeAt(i)) >>> 0;
    return String(1000 + (h % 9000));
  }

  function shareText(chart) {
    var y = year2027(chart);
    return ['사주뭉 (SAJUMUNG)',
      '한 줄 사주: ' + freeLine(chart),
      '2027 키워드: ' + y.keyword,
      y.line,
      '',
    ].join('\n');
  }

  global.SajuTexts = {
    ILGAN: ILGAN, Y2027: Y2027,
    freeLine: freeLine, year2027: year2027,
    receiptNo: receiptNo, shareText: shareText, ohaengRank: ohaengRank
  };
})(typeof window !== 'undefined' ? window : globalThis);
