#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify_preview.py — 사주콘 (SAJUCON) LIVE PREVIEW 검증 스크립트
 - 로컬 HTTP 서버로 preview/ 서빙 (HTTP 200 확인)
 - Playwright 모바일 393×852 / 데스크톱 1280×900
 - 실제 만세력 4기둥·69장 PNG 4단 로드·CSS 애니메이션·오행색 Canvas 틴트·60갑자 별칭·
   점수 뱃지·투샷·잠금 프리뷰·PNG 1080×1350·GIF 540×675·이미지+한줄평 공유(폴백/Web Share) 검증
 - 스크린샷 저장: ../preview_mobile.png, ../preview_desktop.png, ../preview_color_horse.png 등
실행:
  PATH=/workspace/tmp/node/bin:$PATH python3 verify_preview.py
"""
import os, sys, json, struct, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent  # work/sajumung-assets

_SYSROOT = '/workspace/tmp/sysroot/usr/lib/x86_64-linux-gnu'
if os.path.isdir(_SYSROOT):
    os.environ['LD_LIBRARY_PATH'] = _SYSROOT + (':' + os.environ['LD_LIBRARY_PATH'] if os.environ.get('LD_LIBRARY_PATH') else '')

from playwright.sync_api import sync_playwright

RESULTS = []
def check(name, ok, detail=''):
    RESULTS.append((name, bool(ok), detail))
    print(('  PASS  ' if ok else '  FAIL  ') + name + ((' — ' + str(detail)) if detail else ''))

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def png_dims(path):
    with open(path, 'rb') as f:
        head = f.read(24)
    return struct.unpack('>II', head[16:24])

def gif_dims(path):
    with open(path, 'rb') as f:
        head = f.read(10)
    return head[:6], struct.unpack('<HH', head[6:10])

def pillar_cols(page):
    return page.evaluate('''() => {
        const cells = Array.from(document.querySelectorAll('.pillar-grid .pcell'));
        const out = [];
        for (let i = 0; i < 4; i++) {
            out.push(cells[i].querySelector('.ch').textContent.trim() + cells[4 + i].querySelector('.ch').textContent.trim());
        }
        return out;
    }''')

def stage_imgs_ready(page):
    return page.evaluate('''() => {
        const imgs = Array.from(document.querySelectorAll('#pv-stage img'));
        return {
            count: imgs.length,
            all900: imgs.every(i => i.complete && i.naturalWidth === 900 && i.naturalHeight === 1200),
            srcs: imgs.map(i => i.className + ':' + (i.src.startsWith('data:') ? 'data' : i.src.split('/').slice(-2).join('/')))
        };
    }''')

def fill_form(page, year=1990, month=5, day=15, hour=12, gender='F'):
    page.fill('#name', '두두')
    page.click('#gender-seg button[data-value="%s"]' % gender)
    page.select_option('#birth-year', str(year))
    page.select_option('#birth-month', str(month))
    page.select_option('#birth-day', str(day))
    page.select_option('#birth-hour', str(hour))
    page.select_option('#birth-minute', '0')
    page.click('#btn-submit')
    page.wait_for_selector('#screen-result:not([hidden])')
    page.wait_for_function('''() => {
        const imgs = Array.from(document.querySelectorAll('#pv-stage img'));
        return imgs.length >= 4 && imgs.every(i => i.complete && i.naturalWidth === 900);
    }''', timeout=15000)
    page.wait_for_timeout(150)

def wait_stage(page):
    page.wait_for_function('''() => {
        const imgs = Array.from(document.querySelectorAll('#pv-stage img'));
        return imgs.length >= 4 && imgs.every(i => i.complete && i.naturalWidth === 900);
    }''', timeout=15000)
    page.wait_for_timeout(180)

def banner_visible(page, show):
    page.evaluate("(v) => { const b = document.querySelector('#preview-banner'); if (b) b.style.display = v ? '' : 'none'; }", show)

def clear_toast(page):
    page.evaluate("() => { const t = document.querySelector('#toast'); if (t) { t.classList.remove('show'); t.textContent = ''; } }")

def shot_stage(page, path):
    banner_visible(page, False)
    page.wait_for_timeout(80)
    page.locator('#pv-stage').screenshot(path=path)
    banner_visible(page, True)

def compose_sheet(frames, labels, out_path, title):
    from PIL import Image, ImageDraw, ImageFont
    font = ImageFont.truetype('/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf', 26)
    font_t = ImageFont.truetype('/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf', 34)
    ims = [Image.open(p).convert('RGB') for p in frames]
    tw = 360
    ims = [im.resize((tw, round(im.height * tw / im.width))) for im in ims]
    th = ims[0].height
    cols, rows = 3, 2
    pad = 18
    top = 64
    W = cols * tw + (cols + 1) * pad
    H = top + rows * (th + 44) + pad
    sheet = Image.new('RGB', (W, H), '#f4ecd9')
    d = ImageDraw.Draw(sheet)
    d.text((pad, 14), title, font=font_t, fill='#241c13')
    for i, (im, lab) in enumerate(zip(ims, labels)):
        r, c = divmod(i, cols)
        x = pad + c * (tw + pad)
        y = top + r * (th + 44)
        sheet.paste(im, (x, y))
        d.text((x + 6, y + th + 5), lab, font=font, fill='#503c35')
    sheet.save(out_path)
    return sheet.size

def main():
    handler = functools.partial(QuietHandler, directory=str(HERE))
    srv = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = 'http://127.0.0.1:%d/' % port

    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(
            viewport={'width': 393, 'height': 852}, device_scale_factor=2,
            locale='ko-KR', timezone_id='Asia/Seoul', reduced_motion='no-preference',
            permissions=['clipboard-read', 'clipboard-write'], accept_downloads=True,
        )
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=base[:-1])
        page = ctx.new_page()
        console_errors = []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: console_errors.append('pageerror: ' + str(e)))
        page.on('requestfailed', lambda r: console_errors.append('requestfailed: ' + r.url))

        print('\n[1] 페이지 로드 (모바일 393×852)')
        resp = page.goto(base, wait_until='load')
        check('HTTP 200', resp.status == 200, 'status=%d url=%s' % (resp.status, base))
        page.wait_for_selector('html[data-preview-ready="1"]', timeout=15000)
        title = page.title()
        check('페이지 타이틀 사주콘(SAJUCON)', '사주콘' in title and 'SAJUCON' in title, title)
        banner = page.inner_text('#preview-banner')
        check('상단 프리뷰 안내 배너', '실제 서비스 프리뷰' in banner and '로그인·결제·LLM 심층 풀이는 키/계약 후 연결' in banner, banner.strip())
        man = page.evaluate('() => window.__preview.manifest()')
        check('manifest 69장 로드', len(man['bg']) == 10 and len(man['base']) == 24 and len(man['outfit']) == 15 and len(man['acc']) == 20,
              'bg%d base%d outfit%d acc%d' % (len(man['bg']), len(man['base']), len(man['outfit']), len(man['acc'])))
        check('에셋 69장 HTTP 200 (샘플 4종)', all(page.request.get(base + 'assets/sajumung/' + f).status == 200 for f in
              ['bg/bg_01.png', 'base/base_ox_m.png', 'outfit/outfit_02.png', 'acc/acc_01.png']))

        print('\n[2] 만세력 입력 → 실제 4기둥·오행 계산 (1990-05-15 12:00 여)')
        fill_form(page, 1990, 5, 15, 12, 'F')
        cols = pillar_cols(page)
        check('4기둥 庚午·辛巳·庚辰·壬午', cols == ['庚午', '辛巳', '庚辰', '壬午'], cols)
        check('오행 밸런스·1줄 사주·2027 키워드 렌더', page.locator('.ohaeng-row').count() == 5 and len(page.inner_text('.free-quote').strip()) > 20 and len(page.inner_text('.year-keyword').strip()) > 4,
              page.inner_text('.year-keyword')[:20])
        sw = page.evaluate('document.documentElement.scrollWidth')
        check('모바일 가로 넘침 없음 (393px)', sw <= 393, 'scrollWidth=%d' % sw)

        print('\n[3] 4단 레이어 실제 PNG + 라이브 애니메이션')
        si = stage_imgs_ready(page)
        check('무대 이미지 4장(bg+base+outfit+acc) 900×1200 로드', si['count'] == 4 and si['all900'], si['srcs'])
        anim = page.evaluate('''() => {
            const fig = document.querySelector('#pv-stage .figure');
            const acc = document.querySelector('#pv-stage .layer-acc');
            const spr = document.querySelector('#pv-stage .pv-sprk');
            return { bob: getComputedStyle(fig).animationName, sway: getComputedStyle(acc).animationName,
                     sparkle: spr ? getComputedStyle(spr).animationName : '' };
        }''')
        check('CSS 라이브 애니메이션 bob/sway/sparkle', 'bob' in anim['bob'] and 'sway' in anim['sway'] and 'sparkle' in anim['sparkle'], anim)

        print('\n[4] 연주 천간 오행색 자동 매칭 + 60갑자 별칭')
        st = page.evaluate('() => ({tint: window.__preview.state.tint, baseId: window.__preview.state.baseId})')
        alias = page.inner_text('#alias-row')
        check('1990 庚午 → 자동 백(金) 틴트 · 백말띠', st['tint'] == '금' and st['baseId'] == 'base_horse_f' and '백말띠' in alias, st['tint'] + ' / ' + alias.replace('\n', ' '))
        active_tint = page.get_attribute('.tint-btn.is-active', 'data-tint')
        check('오행색 버튼 6종(원본·청·적·황·백·흑) + 자동 활성', page.locator('.tint-btn').count() == 6 and active_tint == '금', active_tint)
        src_auto = page.get_attribute('#pv-stage .layer-base', 'src')
        check('Canvas 틴트 적용(base가 data:image/png)', src_auto.startswith('data:image/png'), src_auto[:30])

        # 6색 순회: 별칭·src 변화
        page.click('.pick[data-kind="base"][data-id="base_horse_m"]')
        wait_stage(page)
        expect_alias = {'원본': '백말띠', '목': '청말띠', '화': '적말띠', '토': '황말띠', '금': '백말띠', '수': '흑말띠'}
        tint_ok = True; tint_detail = {}
        prev_src = None
        for k in ['원본', '목', '화', '토', '금', '수']:
            page.click('.tint-btn[data-tint="%s"]' % k)
            wait_stage(page)
            sr = page.get_attribute('#pv-stage .layer-base', 'src')
            al = page.inner_text('#alias-row .alias-badge').strip()
            tint_detail[k] = (al, 'data' if sr.startswith('data:') else 'url')
            if k not in al and al != expect_alias[k]:
                tint_ok = False
            if expect_alias[k] not in al:
                tint_ok = False
            if k != '원본' and sr == prev_src:
                tint_ok = False
            if k == '원본' and sr.startswith('data:'):
                tint_ok = False
            prev_src = sr
        check('6색 선택 시 말 별칭(청·적·황·백·흑말띠)·틴트 src 전환', tint_ok, tint_detail)

        # 오행색 비교 시트 (horse_m 6색) — 기준 상태로 촬영
        frames, labels = [], []
        label_map = {'원본': '원본 (기본)', '목': '청(木) · 청말띠', '화': '적(火) · 적말띠', '토': '황(土) · 황말띠', '금': '백(金) · 백말띠', '수': '흑(水) · 흑말띠'}
        for k in ['원본', '목', '화', '토', '금', '수']:
            page.click('.tint-btn[data-tint="%s"]' % k)
            wait_stage(page)
            fp = OUT / ('_color_%s.png' % k)
            shot_stage(page, str(fp))
            frames.append(str(fp)); labels.append(label_map[k])
        size = compose_sheet(frames, labels, OUT / 'preview_color_horse.png', '연주 천간 오행색 5색 — base_horse_m (60갑자: 청·적·황·백·흑말띠)')
        check('preview_color_horse.png 비교 시트 저장', (OUT / 'preview_color_horse.png').exists(), size)

        print('\n[5] 오늘 운세 점수 뱃지·스티커')
        page.click('.score-btn[data-score="95"]')
        wait_stage(page)
        g = page.evaluate('''() => ({cls: document.querySelector('#pv-stage').className,
            crown: !!document.querySelector('#pv-stage .pv-crown svg'),
            chip: document.querySelector('#pv-stage .pv-chip.tr').textContent})''')
        check('90점 이상 → 황금 왕관·금테두리·대박', 'badge-gold' in g['cls'] and g['crown'] and '95점' in g['chip'] and '대박' in g['chip'], g)
        shot_stage(page, str(OUT / '_badge_gold.png'))
        page.click('.score-btn[data-score="42"]')
        wait_stage(page)
        c = page.evaluate('''() => ({cls: document.querySelector('#pv-stage').className,
            cloud: !!document.querySelector('#pv-stage .pv-cloud svg'),
            chip: document.querySelector('#pv-stage .pv-chip.tr').textContent})''')
        check('50점 이하 → 비구름·반창고·차분한 톤·조심', 'badge-calm' in c['cls'] and c['cloud'] and '42점' in c['chip'] and '조심' in c['chip'], c)
        shot_stage(page, str(OUT / '_badge_calm.png'))
        page.click('.score-btn[data-score="75"]')
        wait_stage(page)
        n = page.evaluate('''() => ({cls: document.querySelector('#pv-stage').className,
            crown: !!document.querySelector('#pv-stage .pv-crown'), cloud: !!document.querySelector('#pv-stage .pv-cloud')})''')
        check('51~89점 → 기본(오버레이 없음)', 'badge-gold' not in n['cls'] and 'badge-calm' not in n['cls'] and not n['crown'] and not n['cloud'], n)
        shot_stage(page, str(OUT / '_badge_normal.png'))
        # 슬라이더
        page.evaluate('''() => { const r = document.querySelector('#score-range'); r.value = 91; r.dispatchEvent(new Event('input', {bubbles:true})); }''')
        wait_stage(page)
        check('점수 슬라이더 91 → gold', 'badge-gold' in page.get_attribute('#pv-stage', 'class'), page.get_attribute('#pv-stage', 'class'))
        page.click('.score-btn[data-score="auto"]')
        wait_stage(page)

        print('\n[6] 직접 갈아입히기 패널 (bg 10·base 24·outfit 15·acc 20) + 랜덤 + 잠금')
        check('선택 칩 수 69개', page.locator('.pick').count() == 69, page.locator('.pick').count())
        page.click('.pick[data-kind="bg"][data-id="bg_01"]')
        page.click('.pick[data-kind="base"][data-id="base_ox_m"]')
        page.click('.pick[data-kind="outfit"][data-id="outfit_02"]')
        page.click('.pick[data-kind="acc"][data-id="acc_01"]')
        wait_stage(page)
        sel = page.evaluate('() => ({...window.__preview.state})')
        check('개별 선택 반영(bg_01·base_ox_m·outfit_02·acc_01)', sel['bgId'] == 'bg_01' and sel['baseId'] == 'base_ox_m' and sel['outfitId'] == 'outfit_02' and sel['accId'] == 'acc_01',
              '%s %s %s %s' % (sel['bgId'], sel['baseId'], sel['outfitId'], sel['accId']))
        before = [sel['bgId'], sel['baseId'], sel['outfitId'], sel['accId']]
        page.click('#btn-random')
        wait_stage(page)
        after = page.evaluate('() => { const s = window.__preview.state; return [s.bgId, s.baseId, s.outfitId, s.accId]; }')
        check('랜덤 착장 변경', before != after, '%s → %s' % (before, after))
        page.click('#btn-lock')
        wait_stage(page)
        lk = page.evaluate('''() => ({cls: document.querySelector('#pv-stage').className,
            veil: !!document.querySelector('#pv-stage .lock-veil'),
            filter: getComputedStyle(document.querySelector('#pv-stage .layer-base')).filter})''')
        check('잠금 프리뷰 → 실루엣/블러 + 🔒 안내', 'is-locked' in lk['cls'] and lk['veil'] and 'blur' in lk['filter'], lk)
        shot_stage(page, str(OUT / '_locked.png'))
        # 잠금 상태에서 저장 차단
        page.click('#btn-save-png')
        page.wait_for_timeout(200)
        check('잠금 상태 저장 차단 토스트', '잠금' in page.inner_text('#toast'), page.inner_text('#toast'))
        page.click('#btn-lock')
        wait_stage(page)

        print('\n[7] 둘이 투샷 모드')
        page.click('#mode-seg button[data-mode="duo"]')
        wait_stage(page)
        page.select_option('#partner-zodiac', 'tiger')
        page.select_option('#partner-sex', 'm')
        page.select_option('#partner-tint', '화')
        wait_stage(page)
        duo = page.evaluate('''() => ({
            cls: document.querySelector('#pv-stage').className,
            posRight: document.querySelectorAll('#pv-stage .pos.right .figure img').length,
            chip: document.querySelector('#pv-stage .pv-chip.tl').textContent,
            st: {pz: window.__preview.state.partnerZodiac, ps: window.__preview.state.partnerSex, pt: window.__preview.state.partnerTint},
            panelHidden: document.querySelector('#duo-panel').hidden
        })''')
        check('투샷: 두 마리 나란히 + 상대 띠/성별/천간색', 'is-duo' in duo['cls'] and duo['posRight'] == 3 and '×' in duo['chip'] and '적호랑이띠' in duo['chip'] and not duo['panelHidden'],
              duo['chip'] + ' ' + str(duo['st']))
        shot_stage(page, str(OUT / '_duo.png'))

        print('\n[8] 카드 저장 — PNG 1080×1350 / GIF 540×675 (gifenc)')
        # 개인정보 미포함 모델 확인
        model = page.evaluate('''async () => { const m = await window.__preview.buildModel(); return {keys: Object.keys(m), alias: m.alias, score: m.score, headline: m.headline, date: m.date}; }''')
        check('카드 모델에 개인정보 필드 없음(이름·생년월일·시간 없음)', not any(k in model['keys'] for k in ['name', 'birth', 'hour', 'minute', 'solar']),
              'keys=' + ','.join(model['keys']))

        with page.expect_download(timeout=30000) as dl:
            page.click('#btn-save-png')
        d = dl.value
        card_png = str(OUT / 'card_sample.png')
        d.save_as(card_png)
        dims = png_dims(card_png)
        check('PNG 카드 1080×1350 저장', dims == (1080, 1350) and os.path.getsize(card_png) > 30000,
              '%s · %dKB · %s' % (dims, os.path.getsize(card_png) // 1024, d.suggested_filename))

        with page.expect_download(timeout=120000) as dl2:
            page.click('#btn-save-gif')
        d2 = dl2.value
        card_gif = str(OUT / 'card_sample.gif')
        d2.save_as(card_gif)
        magic, gdims = gif_dims(card_gif)
        check('GIF 움짤 540×675 · ≤3MB 저장 (gifenc)', gdims == (540, 675) and os.path.getsize(card_gif) <= 3 * 1024 * 1024 and magic.startswith(b'GIF'),
              '%s · %s · %dKB · %s' % (magic, gdims, os.path.getsize(card_gif) // 1024, d2.suggested_filename))

        print('\n[9] 이미지 탭 → 이미지+한줄평 공유 (폴백 → Web Share API)')
        hint = page.inner_text('#stage-hint')
        check('무대 하단 공유 힌트 1줄', '이미지를 누르면 공유(이미지+한줄평)' in hint, hint)
        # 폴백: Chromium 헤드리스는 canShare 파일 공유 미지원
        can = page.evaluate('() => !!(navigator.canShare && window.__preview && (() => { try { const b = new Blob([new Uint8Array([1])], {type:"image/png"}); return true; } catch(e){ return false; } })())')
        with page.expect_download(timeout=30000) as dl3:
            page.click('#pv-stage')
        d3 = dl3.value
        share_png = str(OUT / '_share_fallback.png')
        d3.save_as(share_png)
        page.wait_for_timeout(300)
        clip = page.evaluate('navigator.clipboard.readText()')
        toast_txt = page.inner_text('#toast')
        check('무대 탭 → PNG 다운로드 + 한줄평 클립보드 복사 + 토스트', d3.suggested_filename.endswith('.png') and clip.endswith(' — 사주콘') and '한줄평 복사됨' in toast_txt,
              '%s / clipboard="%s…" / toast="%s"' % (d3.suggested_filename, clip[:24], toast_txt))

        # Web Share API 경로 (모바일 시트 모킹)
        page.evaluate('''() => {
            window.__shared = null;
            Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
            Object.defineProperty(navigator, 'share', { configurable: true, value: async (o) => {
                window.__shared = { text: o.text, files: (o.files || []).map(f => ({ name: f.name, type: f.type, size: f.size })) };
            }});
        }''')
        page.click('#btn-share-img')
        page.wait_for_function('() => window.__shared !== null', timeout=20000)
        shared = page.evaluate('() => window.__shared')
        check('Web Share API: files:[PNG 1080×1350] + 한줄평 텍스트(— 사주콘)',
              len(shared['files']) == 1 and shared['files'][0]['name'].endswith('.png') and shared['files'][0]['type'] == 'image/png' and shared['files'][0]['size'] > 30000 and shared['text'].endswith(' — 사주콘'),
              shared)

        print('\n[10] 스크린샷 (모바일 대표 장면)')
        # 모바일 대표: 1990-05-15 12:00 여 · 백말띠 · 자동 점수 · 혼자 보기
        page.evaluate('''() => { const p = window.__preview; p.setState({mode:'single', tint:'금', baseId:'base_horse_f', bgId:'bg_06', outfitId:'outfit_01', accId:'acc_01', locked:false, scoreAuto:true, score:p.state.autoScore}); }''')
        wait_stage(page)
        clear_toast(page)
        page.evaluate('window.scrollTo(0, 0)')
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / 'preview_mobile.png'))
        check('preview_mobile.png (393×852) 저장', (OUT / 'preview_mobile.png').exists(), png_dims(str(OUT / 'preview_mobile.png')))

        # 뱃지 비교 시트 (기본·대박·조심)
        compose_sheet([str(OUT / '_badge_normal.png'), str(OUT / '_badge_gold.png'), str(OUT / '_badge_calm.png')],
                      ['51~89점 · 기본', '90점 이상 · 황금 왕관+금테두리', '50점 이하 · 비구름+반창고'],
                      str(OUT / 'preview_badges.png'), '오늘 운세 점수별 뱃지·스티커 (SVG 오버레이)')
        check('preview_badges.png 저장', (OUT / 'preview_badges.png').exists())

        check('콘솔/페이지 에러 없음 (모바일)', len(console_errors) == 0, console_errors[:3])

        # ---------- 데스크톱 1280×900 ----------
        print('\n[11] 데스크톱 1280×900 — 2단 레이아웃 + 투샷 + 95점')
        dctx = browser.new_context(viewport={'width': 1280, 'height': 900}, device_scale_factor=1,
                                   locale='ko-KR', timezone_id='Asia/Seoul', reduced_motion='no-preference')
        dpage = dctx.new_page()
        derr = []
        dpage.on('console', lambda m: derr.append(m.text) if m.type == 'error' else None)
        dpage.on('pageerror', lambda e: derr.append('pageerror: ' + str(e)))
        dpage.goto(base, wait_until='load')
        dpage.wait_for_selector('html[data-preview-ready="1"]', timeout=15000)
        fill_form(dpage, 1985, 10, 16, 0, 'M')
        dcols = pillar_cols(dpage)
        check('데스크톱 1985-10-16 00:00 남 → 乙丑·丙戌·戊子·壬子', dcols == ['乙丑', '丙戌', '戊子', '壬子'], dcols)
        dalias = dpage.inner_text('#alias-row')
        check('1985 乙丑 → 자동 청(木) · 청소띠', '청소띠' in dalias and dpage.evaluate('() => window.__preview.state.tint') == '목', dalias.replace('\n', ' '))
        dpage.click('#mode-seg button[data-mode="duo"]')
        wait_stage(dpage)
        dpage.select_option('#partner-zodiac', 'horse')
        dpage.select_option('#partner-sex', 'f')
        dpage.select_option('#partner-tint', '화')
        dpage.click('.score-btn[data-score="95"]')
        wait_stage(dpage)
        dpage.evaluate('window.scrollTo(0, 0)')
        dpage.wait_for_timeout(400)
        dpage.screenshot(path=str(OUT / 'preview_desktop.png'))
        check('preview_desktop.png (1280×900) 저장', (OUT / 'preview_desktop.png').exists(), png_dims(str(OUT / 'preview_desktop.png')))
        check('콘솔/페이지 에러 없음 (데스크톱)', len(derr) == 0, derr[:3])
        dctx.close()

        browser.close()

    srv.shutdown()
    ok_n = sum(1 for _, ok, _ in RESULTS if ok)
    print('\n===== 결과: %d/%d PASS =====' % (ok_n, len(RESULTS)))
    for name, ok, detail in RESULTS:
        if not ok:
            print('  FAILED:', name, '—', detail)
    sys.exit(0 if ok_n == len(RESULTS) else 1)

if __name__ == '__main__':
    main()
