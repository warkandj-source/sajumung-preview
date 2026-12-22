/*
 * preview-util.js — 사주뭉 LIVE PREVIEW 전용 유틸
 *  - 60갑자 연주 천간 오행색(5색) 매칭
 *  - base PNG Canvas 픽셀 틴트: #5B4A3F 외곽선·연분홍 볼터치·흰 눈 하이라이트 보존, 털 영역만 파스텔 오행색
 *  - 외부 라이브러리/CDN 없음
 */
(function (global) {
  'use strict';

  var ANIMAL_KO = {
    rat: '쥐', ox: '소', tiger: '호랑이', rabbit: '토끼', dragon: '용', snake: '뱀',
    horse: '말', sheep: '양', monkey: '원숭이', rooster: '닭', dog: '개', pig: '돼지'
  };
  var KO_TO_ANIMAL = {};
  Object.keys(ANIMAL_KO).forEach(function (k) { KO_TO_ANIMAL[ANIMAL_KO[k]] = k; });
  var ANIMAL_ORDER = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'sheep', 'monkey', 'rooster', 'dog', 'pig'];

  // 오행 5색 — 파스텔 톤 (청·적·황·백·흑)
  var OHAENG = {
    '목': { key: 'mok', hanja: '木', colorName: '청', tint: [170, 212, 246], ink: '#2f648f', soft: '#e2f0fc', dot: '#8ec3ef', border: '#9cc9ef' },
    '화': { key: 'hwa', hanja: '火', colorName: '적', tint: [248, 177, 163], ink: '#a8432f', soft: '#fce7e1', dot: '#f29b88', border: '#f0a898' },
    '토': { key: 'to',  hanja: '土', colorName: '황', tint: [243, 210, 133], ink: '#8a6516', soft: '#fbf0d2', dot: '#e7c164', border: '#e6c477' },
    '금': { key: 'geum', hanja: '金', colorName: '백', tint: [236, 236, 232], ink: '#5e6470', soft: '#f0f1f4', dot: '#d9dce2', border: '#cdd1d9' },
    '수': { key: 'su',  hanja: '水', colorName: '흑', tint: [126, 139, 166], ink: '#39465f', soft: '#e4e8f0', dot: '#6f7f9e', border: '#9aa7bf' }
  };
  // GAN_ELEM = [목,목,화,화,토,토,금,금,수,수]
  var GAN_ELEM_KO = ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'];
  // 탭 순서: 원본 + 청(木)·적(火)·황(土)·백(金)·흑(水)
  var TINT_KEYS = ['원본', '목', '화', '토', '금', '수'];

  function tintMeta(key) {
    if (key === '원본' || !key) return { key: '원본', colorName: '원본', hanja: '', tint: null, ink: '#5c4e3c', soft: '#f4efe2', dot: 'conic-gradient(#d98b8b, #e6c477, #9cc9ef, #cdd1d9, #6f7f9e)', border: '#c8b794' };
    return OHAENG[key];
  }

  function elemForGan(ganIndex) { return GAN_ELEM_KO[ganIndex]; }

  function ninetyAlias(elemKo, animalCode) {
    return OHAENG[elemKo].colorName + (ANIMAL_KO[animalCode] || '') + '띠';
  }

  function animalForKo(ko) { return KO_TO_ANIMAL[ko] || null; }

  // ---------- Canvas 픽셀 틴트 ----------
  var tintCache = {}; // `${baseId}|${elem}` -> dataURL
  function tintCacheKey(baseId, elem) { return baseId + '|' + elem; }

  function tintToDataURL(img, elem) {
    if (elem === '원본' || !elem || !OHAENG[elem]) return img.src;
    var W = img.naturalWidth || 900, H = img.naturalHeight || 1200;
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, W, H);
    var imageData = ctx.getImageData(0, 0, W, H);
    var d = imageData.data;
    var T = OHAENG[elem].tint;
    var sx = W / 900;
    var sy = H / 1200;

    for (var y = 0; y < H; y++) {
      var ySrc = y / sy;
      for (var x = 0; x < W; x++) {
        var i = (y * W + x) * 4;
        var a = d[i + 3];
        if (a === 0) continue;
        var r = d[i], g = d[i + 1], b = d[i + 2];
        var lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

        // 1) 외곽선·눈동자 등 어두운 선(#5B4A3F 계열) 보존
        if (lum < 0.52) continue;
        // 2) 흰 눈 하이라이트 보존
        var mn = Math.min(r, g, b), mx = Math.max(r, g, b);
        if (mn >= 240 && mx - mn <= 16) continue;
        // 3) 연분홍 볼터치(양쪽 볼 타원 영역) 보존 — 얼굴 구조가 모든 base에서 동일
        if (ySrc >= 572 && ySrc <= 644) {
          var xSrc = x / sx;
          var inCheek = false;
          var dxl = (xSrc - 277) / 38, dyl = (ySrc - 607) / 28;
          var dxr = (xSrc - 622) / 38, dyr = (ySrc - 607) / 28;
          if (dxl * dxl + dyl * dyl <= 1 || dxr * dxr + dyr * dyr <= 1) inCheek = true;
          if (inCheek && g < 238) continue;
        }
        // 4) 털 영역: 밝기 구배를 유지하며 파스텔 오행색으로 틴트
        var f = 0.62 + 0.46 * lum;
        var nr = T[0] * f, ng = T[1] * f, nb = T[2] * f;
        d[i]     = Math.max(0, Math.min(255, nr * 0.90 + r * 0.10));
        d[i + 1] = Math.max(0, Math.min(255, ng * 0.90 + g * 0.10));
        d[i + 2] = Math.max(0, Math.min(255, nb * 0.90 + b * 0.10));
      }
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL('image/png');
  }

  global.PreviewUtil = {
    ANIMAL_KO: ANIMAL_KO,
    KO_TO_ANIMAL: KO_TO_ANIMAL,
    ANIMAL_ORDER: ANIMAL_ORDER,
    OHAENG: OHAENG,
    TINT_KEYS: TINT_KEYS,
    tintMeta: tintMeta,
    elemForGan: elemForGan,
    ninetyAlias: ninetyAlias,
    animalForKo: animalForKo,
    tintToDataURL: tintToDataURL,
    tintCache: tintCache,
    tintCacheKey: tintCacheKey
  };
})(typeof window !== 'undefined' ? window : globalThis);
