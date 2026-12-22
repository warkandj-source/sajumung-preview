/*
 * preview-card.js — 사주콘 (SAJUCON) v2 공유 카드 (PNG 1080×1350 / GIF 540×675)
 *  - 전시회 엽서 · 명품 보증서 컨셉: 아이보리 한지 + 1px 샴페인 골드 이중 프레임 + 뮤트 버건디 낙관(四)
 *  - 캐릭터 + 말풍선 한마디 + 60갑자 별칭 + 오늘 점수 + 한줄평 (+ 둘이 케미 감정)
 *  - 카드에는 개인정보(생년월일·이름·시각)를 절대 넣지 않음
 *  - vendor/gifenc.js (MIT) 로 GIF 인코딩 · 외부 CDN 없음
 */
(function (global) {
  'use strict';

  var SERIF = '"Noto Serif CJK KR","Noto Serif KR","Nanum Myeongjo","AppleMyungjo",Georgia,serif';
  var SANS = '"Noto Sans CJK KR","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

  var C_IVORY = '#F6F1E8';
  var C_CARD = '#FCFAF4';
  var C_INK = '#1F1A17';
  var C_INK2 = '#6E635B';
  var C_GOLD = '#B8955A';
  var C_GOLD_D = '#8A6E3F';
  var C_SEAL = '#8B3A3A';

  var imgCache = {};
  var svgCache = {};

  function loadImage(src) {
    if (imgCache[src]) return imgCache[src];
    imgCache[src] = new Promise(function (resolve, reject) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('image load failed: ' + String(src).slice(0, 80))); };
      im.src = src;
    });
    return imgCache[src];
  }

  function svgImage(key, svg) {
    if (svgCache[key]) return svgCache[key];
    svgCache[key] = loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    return svgCache[key];
  }

  // ---- 코드/SVG 오버레이 (추가 PNG 0 · 외부 CDN 0) ----
  var CROWN_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 140">' +
    '<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#E7CF9B"/><stop offset="1" stop-color="#B8955A"/></linearGradient></defs>' +
    '<path d="M26 112 L12 40 L58 73 L100 16 L142 73 L188 40 L174 112 Z" fill="url(#cg)" stroke="#6F5730" stroke-width="8" stroke-linejoin="round"/>' +
    '<rect x="24" y="104" width="152" height="22" rx="11" fill="#C9A96B" stroke="#6F5730" stroke-width="7"/>' +
    '<circle cx="100" cy="16" r="10" fill="#F6E9C8" stroke="#6F5730" stroke-width="6"/>' +
    '<circle cx="12" cy="40" r="9" fill="#F6E9C8" stroke="#6F5730" stroke-width="6"/>' +
    '<circle cx="188" cy="40" r="9" fill="#F6E9C8" stroke="#6F5730" stroke-width="6"/>' +
    '<circle cx="100" cy="82" r="10" fill="#8B3A3A" stroke="#6F5730" stroke-width="5"/>' +
    '</svg>';

  var CLOUD_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160">' +
    '<path d="M52 108 a26 26 0 0 1 2-52 a34 34 0 0 1 64-12 a28 28 0 0 1 34 30 a22 22 0 0 1-4 34 Z" fill="#D6D9DE" stroke="#5E5A66" stroke-width="7" stroke-linejoin="round"/>' +
    '<g stroke="#8C8D9C" stroke-width="7" stroke-linecap="round">' +
    '<line x1="68" y1="122" x2="59" y2="144"/><line x1="102" y1="124" x2="92" y2="148"/></g>' +
    '<g transform="translate(140 96) rotate(-24)">' +
    '<rect x="-28" y="-11" width="56" height="22" rx="8" fill="#EFE3D2" stroke="#9A8366" stroke-width="5"/>' +
    '<rect x="-9" y="-8" width="18" height="16" rx="3" fill="#D9BBA8" stroke="#9A8366" stroke-width="4"/></g>' +
    '</svg>';

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function spacedText(ctx, text, x, y, spacing) {
    // letterSpacing 수동 렌더 (캔버스 호환용). align은 left 기준.
    var cx = x;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width + spacing;
    }
    return cx;
  }
  function spacedWidth(ctx, text, spacing) {
    var w = 0;
    for (var i = 0; i < text.length; i++) w += ctx.measureText(text.charAt(i)).width + spacing;
    return w - spacing;
  }

  function wrapText(ctx, text, maxWidth) {
    var lines = [], cur = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (ch === '\n') { lines.push(cur); cur = ''; continue; }
      if (cur && ctx.measureText(cur + ch).width > maxWidth) { lines.push(cur); cur = ch; }
      else cur += ch;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawSeal(ctx, x, y, size, hanja, filled) {
    ctx.save();
    if (filled) {
      ctx.fillStyle = C_SEAL;
      roundRectPath(ctx, x, y, size, size, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(252,250,244,0.55)'; ctx.lineWidth = 2;
      roundRectPath(ctx, x + 5, y + 5, size - 10, size - 10, 2); ctx.stroke();
      ctx.fillStyle = '#F8F1E3';
    } else {
      ctx.fillStyle = C_CARD;
      roundRectPath(ctx, x, y, size, size, 3); ctx.fill();
      ctx.strokeStyle = C_SEAL; ctx.lineWidth = 2;
      roundRectPath(ctx, x, y, size, size, 3); ctx.stroke();
      ctx.fillStyle = C_SEAL;
    }
    ctx.font = 'bold ' + Math.round(size * 0.56) + 'px ' + SERIF;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(hanja, x + size / 2, y + size / 2 + size * 0.03);
    ctx.restore();
  }

  function drawBubble(ctx, text, right, top, maxW) {
    if (!text) return 0;
    ctx.save();
    ctx.font = 'bold 28px ' + SERIF;
    var lines = wrapText(ctx, text, maxW - 44).slice(0, 3);
    var lh = 36, padX = 22, padY = 14;
    var tw = 0;
    for (var i = 0; i < lines.length; i++) tw = Math.max(tw, ctx.measureText(lines[i]).width);
    var w = Math.max(120, Math.min(maxW, tw + padX * 2));
    var h = padY * 2 + lines.length * lh - 4;
    var x = right - w, y = top;

    roundRectPath(ctx, x, y, w, h, 9);
    ctx.fillStyle = 'rgba(252,250,244,0.97)'; ctx.fill();
    ctx.strokeStyle = 'rgba(31,26,23,0.72)'; ctx.lineWidth = 2.4; ctx.stroke();

    // 꼬리 (왼쪽 아래로 캐릭터 머리 쪽을 향함)
    var tx = x + 46, ty = y + h;
    ctx.beginPath();
    ctx.moveTo(tx - 13, ty - 2); ctx.lineTo(tx + 13, ty - 2); ctx.lineTo(tx - 6, ty + 17);
    ctx.closePath();
    ctx.fillStyle = 'rgba(252,250,244,0.97)'; ctx.fill();
    ctx.strokeStyle = 'rgba(31,26,23,0.72)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx - 11, ty - 1.6); ctx.lineTo(tx + 11, ty - 1.6);
    ctx.strokeStyle = 'rgba(252,250,244,0.97)'; ctx.lineWidth = 3; ctx.stroke();

    ctx.fillStyle = C_INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 28px ' + SERIF;
    for (var j = 0; j < lines.length; j++) {
      ctx.fillText(lines[j], x + w / 2, y + padY + lh * j + lh / 2 - 2);
    }
    ctx.restore();
    return h;
  }

  function drawLuckyFootnote(ctx, M, A) {
    // 명품 보증서 각주: 1px 샴페인 골드 구분선 아래 썸네일 + 소품명 + 선정 이유 (1~2개)
    ctx.save();
    ctx.strokeStyle = 'rgba(184,149,90,0.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(72, 1138); ctx.lineTo(1008, 1138); ctx.stroke();

    var items = (M.lucky || []).slice(0, 2);
    var cols = [84, 552];
    for (var i = 0; i < items.length; i++) {
      var it = items[i], x = cols[i];
      // 썸네일 원형 프레임
      var cx = x + 27, cy = 1178;
      ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2);
      ctx.fillStyle = '#F1EADC'; ctx.fill();
      ctx.strokeStyle = 'rgba(184,149,90,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
      var im = A['lucky' + i];
      if (im) {
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, 25, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(im, cx - 21, cy - 21, 42, 42);
        ctx.restore();
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = C_INK; ctx.font = 'bold 25px ' + SERIF;
      ctx.fillText('행운의 소품: ' + it.label, x + 68, 1176, 372);
      ctx.fillStyle = C_INK2; ctx.font = '600 17px ' + SANS;
      ctx.fillText(it.reason || '', x + 68, 1203, 380);
    }
    if (!items.length) {
      ctx.textAlign = 'left'; ctx.fillStyle = C_INK2; ctx.font = '600 17px ' + SANS;
      ctx.fillText('', 84, 1180);
    }
    ctx.restore();
  }

  function drawCard(ctx, M, A, t) {
    var W = 1080, H = 1350;
    ctx.save();
    ctx.fillStyle = C_IVORY;
    ctx.fillRect(0, 0, W, H);

    // ---- 이중 헤어라인 프레임 (샴페인 골드) ----
    ctx.strokeStyle = 'rgba(184,149,90,0.62)'; ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, W - 68, H - 68);
    ctx.strokeStyle = 'rgba(184,149,90,0.32)'; ctx.lineWidth = 1;
    ctx.strokeRect(46, 46, W - 92, H - 92);

    // ---- 상단 헤더: 낙관 四 + 사주콘 · SAJUCON + PRIVATE SAJU EDITION ----
    drawSeal(ctx, 72, 68, 54, '四', true);
    ctx.fillStyle = C_INK; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 34px ' + SERIF;
    ctx.fillText('사주콘 · SAJUCON', 144, 108);

    ctx.font = 'bold 17px ' + SANS; ctx.fillStyle = C_GOLD_D; ctx.textBaseline = 'alphabetic';
    var edTxt = 'PRIVATE SAJU EDITION';
    var edW = spacedWidth(ctx, edTxt, 3.4);
    spacedText(ctx, edTxt, 1010 - edW, 104, 3.4);

    ctx.strokeStyle = 'rgba(184,149,90,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(72, 142); ctx.lineTo(1008, 142); ctx.stroke();

    // ---- 작품 창 (미술관 액자처럼 이중 프레임) ----
    var AX = 170, AY = 166, AW = 740, AH = 806;
    ctx.save();
    roundRectPath(ctx, AX, AY, AW, AH, 2); ctx.clip();

    // 900×1200 → 740×866 커버 크롭 (세로 중앙 기준)
    var sc = Math.max(AW / 900, AH / 1200);
    var srcW = AW / sc, srcH = AH / sc;
    var sx0 = (900 - srcW) / 2, sy0 = (1200 - srcH) / 2;
    var bob = 6 * Math.cos(t);
    function drawLayer(img, dx) {
      ctx.drawImage(img, sx0, sy0, srcW, srcH, AX + (dx || 0), AY + bob, AW, AH);
    }
    if (M.scoreClass === 'calm') {
      drawLayer(A.bg);
      ctx.fillStyle = 'rgba(86,96,120,0.14)';
      ctx.fillRect(AX, AY, AW, AH);
    } else if (A.bg) {
      drawLayer(A.bg);
    }

    if (!M.isDuo) {
      if (A.base) drawLayer(A.base);
      if (A.outfit) drawLayer(A.outfit);
      if (A.acc) drawLayer(A.acc);
    } else {
      // 두 마리 나란히 (왼쪽 내 캐릭터 · 오른쪽 상대)
      var dw = 470, dh = 627, dtop = 300;
      var sets = [
        { base: A.base, outfit: A.outfit, acc: A.acc, dx: 40 },
        { base: A.pBase, outfit: A.pOutfit, acc: A.pAcc, dx: 456 }
      ];
      for (var s = 0; s < sets.length; s++) {
        var set = sets[s];
        var ss = Math.max(dw / 900, dh / 1200);
        var ssw = dw / ss, ssh = dh / ss;
        var sx = (900 - ssw) / 2, sy = (1200 - ssh) / 2;
        var fn = function (img) {
          if (!img) return;
          ctx.drawImage(img, sx, sy, ssw, ssh, set.dx, dtop + bob, dw, dh);
        };
        fn(set.base); fn(set.outfit); fn(set.acc);
      }
    }

    // 반짝임 (절제된 샴페인 골드 점)
    var starColor = M.scoreClass === 'calm' ? '#9aa2b4' : '#C9A96B';
    var stars = [[226, 430, 0], [854, 660, 1.4]];
    for (var i = 0; i < stars.length; i++) {
      ctx.save();
      ctx.globalAlpha = 0.38 + 0.26 * Math.cos(2 * t + stars[i][2]);
      ctx.fillStyle = starColor;
      ctx.font = 'bold 54px sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('✦', stars[i][0], stars[i][1]);
      ctx.restore();
    }

    // 점수별 뱃지: 90+ 샴페인 왕관·금테두리 / 50- 잔잔한 비구름 / 기본 없음
    if (M.scoreClass === 'gold') {
      var g = ctx.createLinearGradient(160, 160, 920, 1060);
      g.addColorStop(0, '#E9D4A4'); g.addColorStop(0.5, '#B8955A'); g.addColorStop(1, '#E9D4A4');
      ctx.save();
      ctx.strokeStyle = g; ctx.lineWidth = 12; ctx.lineJoin = 'round';
      roundRectPath(ctx, AX - 6, AY - 6, AW + 12, AH + 12, 4); ctx.stroke();
      ctx.strokeStyle = 'rgba(252,250,244,0.85)'; ctx.lineWidth = 3;
      roundRectPath(ctx, AX - 6, AY - 6, AW + 12, AH + 12, 4); ctx.stroke();
      ctx.restore();
      var cw = 190, ch = 133;
      ctx.drawImage(A.crown, 540 - cw / 2, M.isDuo ? 186 : 146, cw, ch);
    } else if (M.scoreClass === 'calm') {
      var kw = 168, kh = 134;
      ctx.drawImage(A.cloud, M.isDuo ? 730 : 710, M.isDuo ? 286 : 226, kw, kh);
    }
    ctx.restore(); // art clip 해제

    // 작품 창 이중 프레임
    ctx.strokeStyle = 'rgba(184,149,90,0.75)'; ctx.lineWidth = 2;
    ctx.strokeRect(AX, AY, AW, AH);
    ctx.strokeStyle = 'rgba(184,149,90,0.32)'; ctx.lineWidth = 1;
    ctx.strokeRect(AX - 9, AY - 9, AW + 18, AH + 18);

    // ---- 말풍선 한마디 (머리·얼굴을 가리지 않는 상단 우측) ----
    if (M.bubble) drawBubble(ctx, M.bubble, 984, 172, 300);

    // ---- 하단 정보부 ----
    var bottomY = 1016;
    ctx.textBaseline = 'alphabetic';

    if (M.isDuo && M.chemi) {
      // 별칭 × 별칭 + 케미 점수
      ctx.textAlign = 'left'; ctx.fillStyle = C_INK;
      ctx.font = 'bold 36px ' + SERIF;
      ctx.fillText(M.chemi.myAlias + '  ×  ' + M.chemi.partnerAlias, 84, bottomY, 650);
      ctx.textAlign = 'right'; ctx.fillStyle = C_SEAL;
      ctx.font = 'bold 34px ' + SERIF;
      ctx.fillText('케미 ' + M.chemi.score + '점', 996, bottomY);

      // 케미 한줄평
      ctx.textAlign = 'center'; ctx.fillStyle = C_INK;
      ctx.font = 'bold 38px ' + SERIF;
      ctx.fillText(M.chemi.headline, 540, bottomY + 54, 920);

      // 오늘 한줄평
      ctx.fillStyle = C_INK2;
      ctx.font = 'bold 25px ' + SERIF;
      ctx.fillText((M.headline || '') + '  ·  오늘 ' + M.score + '점 ' + M.mood, 540, bottomY + 96, 920);
    } else {
      // 별칭 + 오늘 점수
      ctx.textAlign = 'left'; ctx.fillStyle = C_INK;
      ctx.font = 'bold 36px ' + SERIF;
      ctx.fillText(M.alias, 84, bottomY);
      ctx.textAlign = 'right';
      ctx.fillStyle = M.scoreClass === 'gold' ? C_GOLD_D : M.scoreClass === 'calm' ? '#5A6478' : C_INK2;
      ctx.font = 'bold 32px ' + SERIF;
      ctx.fillText('오늘 ' + M.score + '점 · ' + M.mood, 996, bottomY);

      // 한줄평
      ctx.textAlign = 'center'; ctx.fillStyle = C_INK;
      ctx.font = 'bold 40px ' + SERIF;
      var hl = M.headline || '';
      ctx.fillText(hl, 540, bottomY + 56, 920);

      // 2027 키워드
      if (M.keyword) {
        ctx.fillStyle = C_GOLD_D;
        ctx.font = 'bold 25px ' + SERIF;
        ctx.fillText('2027 정미년 — ' + M.keyword, 540, bottomY + 98, 920);
      }
    }

    // ---- 추천 행운 소품 각주 (샴페인 골드 헤어라인 아래) ----
    drawLuckyFootnote(ctx, M, A);

    // ---- 하단 푸터: 브랜드 + 날짜 + 낙관 ----
    ctx.strokeStyle = 'rgba(184,149,90,0.4)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(72, 1230); ctx.lineTo(1008, 1230); ctx.stroke();

    ctx.textAlign = 'left'; ctx.fillStyle = C_GOLD_D; ctx.textBaseline = 'middle';
    ctx.font = 'bold 15px ' + SANS;
    spacedText(ctx, 'SAJUCON  ·  PRIVATE SAJU EDITION', 84, 1266, 2.4);
    ctx.textAlign = 'right'; ctx.fillStyle = C_INK2;
    ctx.font = 'bold 17px ' + SANS;
    ctx.fillText(M.date, 934, 1266);

    drawSeal(ctx, 954, 1244, 42, '四', true);

    ctx.restore();
  }

  async function prepareAssets(M) {
    var p = [
      loadImage(M.bg),
      loadImage(M.base),
      loadImage(M.outfit),
      loadImage(M.acc),
      svgImage('crown', CROWN_SVG),
      svgImage('cloud', CLOUD_SVG)
    ];
    var lucky = (M.lucky || []).slice(0, 2);
    for (var li = 0; li < 2; li++) {
      p.push(lucky[li] && lucky[li].thumb ? loadImage(lucky[li].thumb).catch(function () { return null; }) : Promise.resolve(null));
    }
    if (M.isDuo) {
      p.push(loadImage(M.pBase), loadImage(M.pOutfit), loadImage(M.pAcc));
    }
    var a = await Promise.all(p);
    return {
      bg: a[0], base: a[1], outfit: a[2], acc: a[3],
      crown: a[4], cloud: a[5],
      lucky0: a[6], lucky1: a[7],
      pBase: M.isDuo ? a[8] : null, pOutfit: M.isDuo ? a[9] : null, pAcc: M.isDuo ? a[10] : null
    };
  }

  async function renderPNGBlob(M) {
    var A = await prepareAssets(M);
    var canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1350;
    var ctx = canvas.getContext('2d');
    drawCard(ctx, M, A, 0);
    return await new Promise(function (resolve) { canvas.toBlob(resolve, 'image/png'); });
  }

  async function renderGIFBlob(M) {
    var A = await prepareAssets(M);
    var W = 540, H = 675;
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.scale(W / 1080, W / 1080);
    var encoder = global.gifenc.GIFEncoder();
    var palette = null;
    for (var i = 0; i < 36; i++) {
      drawCard(ctx, M, A, (i * Math.PI) / 18);
      var data = ctx.getImageData(0, 0, W, H).data;
      if (!palette) palette = global.gifenc.quantize(data, 128, { format: 'rgb565' });
      encoder.writeFrame(global.gifenc.applyPalette(data, palette, 'rgb565'), W, H, {
        palette: palette, repeat: 0, delay: i % 3 === 2 ? 90 : 80
      });
      if (i % 4 === 0) await new Promise(global.requestAnimationFrame);
    }
    encoder.finish();
    var blob = new Blob([encoder.bytes()], { type: 'image/gif' });
    if (blob.size > 3 * 1024 * 1024) throw new Error('GIF size');
    return blob;
  }

  function downloadBlob(blob, name) {
    var link = document.createElement('a');
    var url = URL.createObjectURL(blob);
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }

  /*
   * 이미지+한마디 공유 (Web Share API)
   *  - navigator.canShare({files}) 지원 기기(모바일): navigator.share({files:[file], text})
   *  - 미지원 브라우저(PC 등): PNG 자동 다운로드 + 한마디 클립보드 복사 + 토스트
   */
  async function shareImageWithText(M, hooks) {
    hooks = hooks || {};
    var blob = await renderPNGBlob(M);
    var name = 'sajucong_' + M.date + '.png';
    var text = (M.shareText || ((M.headline || '') + ' — 사주콘'));
    var file = new File([blob], name, { type: 'image/png' });

    var canShareFiles = false;
    try {
      canShareFiles = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    } catch (e) { canShareFiles = false; }

    if (canShareFiles && navigator.share) {
      try {
        await navigator.share({ files: [file], text: text });
        if (hooks.toast) hooks.toast('이미지와 한마디 공유 창을 열었어요');
        return { method: 'share' };
      } catch (err) {
        if (err && err.name === 'AbortError') return { method: 'aborted' };
        // 공유 실패 시 다운로드 폴백
      }
    }

    downloadBlob(blob, name);
    var copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch (e) { copied = false; }
    if (!copied) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'readonly');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch (e) { copied = false; }
    }
    if (hooks.toast) hooks.toast(copied ? '한마디 복사됨 · PNG로 저장했어요' : 'PNG로 저장했어요');
    return { method: 'download', copied: copied };
  }

  global.PreviewCard = {
    renderPNGBlob: renderPNGBlob,
    renderGIFBlob: renderGIFBlob,
    shareImageWithText: shareImageWithText,
    downloadBlob: downloadBlob,
    CROWN_SVG: CROWN_SVG,
    CLOUD_SVG: CLOUD_SVG
  };
})(typeof window !== 'undefined' ? window : globalThis);
