/*
 * preview-card.js — 사주콘 (SAJUCON) LIVE PREVIEW 카드 저장(PNG 1080×1350 / GIF 540×675) + 이미지+한줄평 공유
 *  - vendor/gifenc.js (MIT) 로 GIF 인코딩 (외부 CDN 없음)
 *  - 카드에는 개인정보(생년월일·이름·시간)를 절대 넣지 않음:
 *    캐릭터 + 띠/60갑자 별칭 + 오늘 점수 + 한줄평 + 사주콘 워터마크만 포함
 */
(function (global) {
  'use strict';

  var FONT = '"Noto Sans CJK KR","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  var imgCache = {};
  var svgCache = {};

  function loadImage(src) {
    if (imgCache[src]) return imgCache[src];
    imgCache[src] = new Promise(function (resolve, reject) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('image load failed: ' + src.slice(0, 80))); };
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
    '<stop offset="0" stop-color="#ffe89a"/><stop offset="1" stop-color="#dfa52a"/></linearGradient></defs>' +
    '<path d="M26 112 L12 40 L58 73 L100 16 L142 73 L188 40 L174 112 Z" fill="url(#cg)" stroke="#8a6114" stroke-width="8" stroke-linejoin="round"/>' +
    '<rect x="24" y="104" width="152" height="22" rx="11" fill="#f4c64e" stroke="#8a6114" stroke-width="7"/>' +
    '<circle cx="100" cy="16" r="10" fill="#fff4bf" stroke="#8a6114" stroke-width="6"/>' +
    '<circle cx="12" cy="40" r="9" fill="#fff4bf" stroke="#8a6114" stroke-width="6"/>' +
    '<circle cx="188" cy="40" r="9" fill="#fff4bf" stroke="#8a6114" stroke-width="6"/>' +
    '<circle cx="100" cy="82" r="10" fill="#e8563f" stroke="#8a6114" stroke-width="5"/>' +
    '</svg>';

  var CLOUD_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160">' +
    '<path d="M52 108 a26 26 0 0 1 2-52 a34 34 0 0 1 64-12 a28 28 0 0 1 34 30 a22 22 0 0 1-4 34 Z" fill="#cbd9ec" stroke="#5b6c8c" stroke-width="7" stroke-linejoin="round"/>' +
    '<g stroke="#8aa1c4" stroke-width="7" stroke-linecap="round">' +
    '<line x1="68" y1="122" x2="59" y2="144"/><line x1="102" y1="124" x2="92" y2="148"/></g>' +
    '<g transform="translate(140 96) rotate(-24)">' +
    '<rect x="-28" y="-11" width="56" height="22" rx="8" fill="#ffe9c9" stroke="#b98a55" stroke-width="5"/>' +
    '<rect x="-9" y="-8" width="18" height="16" rx="3" fill="#f7c9a6" stroke="#b98a55" stroke-width="4"/></g>' +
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

  function drawPill(ctx, text, x, y, o) {
    ctx.save();
    ctx.font = o.font || ('bold 33px ' + FONT);
    var tw = ctx.measureText(text).width;
    var w = tw + o.padX * 2, h = o.h;
    var px = o.align === 'right' ? x - w : x;
    roundRectPath(ctx, px, y, w, h, h / 2);
    ctx.fillStyle = o.bg; ctx.fill();
    if (o.border) { ctx.strokeStyle = o.border; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.fillStyle = o.color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(text, px + o.padX, y + h / 2 + 2);
    ctx.restore();
  }

  function drawCard(ctx, M, A, t) {
    var W = 1080, H = 1350;
    ctx.save();
    ctx.fillStyle = '#fff9ec';
    ctx.fillRect(0, 0, W, H);

    // 1) 배경 (150, 0, 780×1040)
    ctx.drawImage(A.bg, 150, 0, 780, 1040);
    if (M.scoreClass === 'calm') {
      ctx.fillStyle = 'rgba(104,124,158,0.16)';
      ctx.fillRect(150, 0, 780, 1040);
    }

    // 2) 캐릭터 레이어 (bg → base → outfit → acc), bob 애니메이션
    var bob = 10 * Math.cos(t);
    if (!M.isDuo) {
      ctx.drawImage(A.base, 150, bob, 780, 1040);
      ctx.drawImage(A.outfit, 150, bob, 780, 1040);
      ctx.drawImage(A.acc, 150, bob, 780, 1040);
    } else {
      var w = 520, h = 693, top = 292;
      var sets = [
        [A.base, A.outfit, A.acc, 66],
        [A.pBase, A.pOutfit, A.pAcc, 494]
      ];
      for (var s = 0; s < sets.length; s++) {
        var set = sets[s];
        ctx.drawImage(set[0], set[3], top + bob, w, h);
        ctx.drawImage(set[1], set[3], top + bob, w, h);
        ctx.drawImage(set[2], set[3], top + bob, w, h);
      }
    }

    // 3) 반짝임 별
    var starColor = M.scoreClass === 'calm' ? '#9fb0cc' : '#ed9953';
    var stars = [[225, 395, 0], [855, 640, 1.4]];
    for (var i = 0; i < stars.length; i++) {
      ctx.save();
      ctx.globalAlpha = 0.62 + 0.3 * Math.cos(2 * t + stars[i][2]);
      ctx.fillStyle = starColor;
      ctx.font = 'bold 68px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('✦', stars[i][0], stars[i][1]);
      ctx.restore();
    }

    // 4) 점수별 뱃지: 90+ 황금 왕관·금테두리 / 50- 비구름·반창고 / 기본 없음
    if (M.scoreClass === 'gold') {
      var g = ctx.createLinearGradient(140, 16, 940, 1062);
      g.addColorStop(0, '#ffe89a'); g.addColorStop(0.5, '#e3ad34'); g.addColorStop(1, '#ffe89a');
      ctx.save();
      ctx.strokeStyle = g; ctx.lineWidth = 14; ctx.lineJoin = 'round';
      roundRectPath(ctx, 140, 16, 800, 1046, 38); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,246,205,0.9)'; ctx.lineWidth = 4;
      roundRectPath(ctx, 140, 16, 800, 1046, 38); ctx.stroke();
      ctx.restore();
      var cw = 230, ch = 161;
      ctx.drawImage(A.crown, 540 - cw / 2, (M.isDuo ? 168 : 96), cw, ch);
    } else if (M.scoreClass === 'calm') {
      var kw = 196, kh = 157;
      ctx.drawImage(A.cloud, M.isDuo ? 792 : 706, M.isDuo ? 300 : 248, kw, kh);
    }

    // 5) 상단 칩: 띠/60갑자 별칭 + 오늘 점수
    var chipFont = 'bold 33px ' + FONT;
    var aliasText = M.isDuo ? (M.alias + '  ×  ' + M.pAlias) : M.alias;
    drawPill(ctx, aliasText, 152, 38, {
      align: 'left', font: chipFont, color: '#503c35',
      bg: 'rgba(255,253,246,0.93)', border: '#e3cf9f', padX: 26, h: 62
    });
    var scoreText = '오늘 ' + M.score + '점 · ' + M.mood;
    var isGold = M.scoreClass === 'gold', isCalm = M.scoreClass === 'calm';
    drawPill(ctx, scoreText, 928, 38, {
      align: 'right', font: chipFont,
      color: isGold ? '#7a5712' : isCalm ? '#3b4b64' : '#503c35',
      bg: isGold ? '#fff3c4' : isCalm ? '#e7edf6' : 'rgba(255,253,246,0.93)',
      border: isGold ? '#e2b64a' : isCalm ? '#b3c2d9' : '#e3cf9f',
      padX: 26, h: 62
    });

    // 6) 하단 텍스트: 날짜·점수 / 한줄평 / 워터마크
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#493634';
    ctx.font = 'bold 45px ' + FONT;
    ctx.fillText(M.date + '   ·   ' + M.score + '점', 540, 1114, 980);
    ctx.fillStyle = '#493634';
    ctx.font = 'bold 54px ' + FONT;
    ctx.fillText(M.headline || '', 540, 1204, 980);
    ctx.fillStyle = '#966052';
    ctx.font = 'bold 36px ' + FONT;
    ctx.fillText('사주콘  ·  sajucon', 540, 1302, 900);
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
    if (M.isDuo) {
      p.push(loadImage(M.pBase), loadImage(M.pOutfit), loadImage(M.pAcc));
    }
    var a = await Promise.all(p);
    return {
      bg: a[0], base: a[1], outfit: a[2], acc: a[3],
      crown: a[4], cloud: a[5],
      pBase: a[6], pOutfit: a[7], pAcc: a[8]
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
   * 이미지+한줄평 공유 (Web Share API)
   *  - navigator.canShare({files}) 지원 기기(모바일): navigator.share({files:[file], text:`${한줄평} — 사주콘`})
   *  - 미지원 브라우저(PC 등): PNG 자동 다운로드 + 한줄평 클립보드 복사 + 토스트
   */
  async function shareImageWithText(M, hooks) {
    hooks = hooks || {};
    var blob = await renderPNGBlob(M);
    var name = 'sajumung_' + M.date + '.png';
    var text = (M.headline || '') + ' — 사주콘';
    var file = new File([blob], name, { type: 'image/png' });

    var canShareFiles = false;
    try {
      canShareFiles = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    } catch (e) { canShareFiles = false; }

    if (canShareFiles && navigator.share) {
      try {
        await navigator.share({ files: [file], text: text });
        if (hooks.toast) hooks.toast('이미지+한줄평 공유 창을 열었어요');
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
    if (hooks.toast) hooks.toast(copied ? '한줄평 복사됨 · PNG로 저장했어요' : 'PNG로 저장했어요');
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
