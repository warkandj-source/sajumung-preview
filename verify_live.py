#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify_live.py — 배포된 GitHub Pages 라이브 URL 전용 검증
  https://warkandj-source.github.io/sajumung-preview/
  - HTTP 200 / 69장 에셋 응답 200 / 콘솔 에러 0
  - 모바일 393×852 · 데스크톱 1280×900 실렌더 스크린샷 → ../preview_mobile.png, ../preview_desktop.png
  - 4단 PNG 900×1200 로드, 만세력 4기둥, 오행색 자동 매칭, 투샷, 점수 뱃지, PNG/GIF, 이미지 탭 공유 폴백
실행:
  PATH=/workspace/tmp/node/bin:$PATH python3 verify_live.py
"""
import os, sys, struct
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent
LIVE = 'https://warkandj-source.github.io/sajumung-preview/'

_SYSROOT = '/workspace/tmp/sysroot/usr/lib/x86_64-linux-gnu'
if os.path.isdir(_SYSROOT):
    os.environ['LD_LIBRARY_PATH'] = _SYSROOT + (':' + os.environ['LD_LIBRARY_PATH'] if os.environ.get('LD_LIBRARY_PATH') else '')

from playwright.sync_api import sync_playwright

RESULTS = []
def check(name, ok, detail=''):
    RESULTS.append((name, bool(ok), detail))
    print(('  PASS  ' if ok else '  FAIL  ') + name + ((' — ' + str(detail)) if detail else ''))

def png_dims(path):
    with open(path, 'rb') as f: head = f.read(24)
    return struct.unpack('>II', head[16:24])

def pillar_cols(page):
    return page.evaluate('''() => {
        const cells = Array.from(document.querySelectorAll('.pillar-grid .pcell'));
        return [0,1,2,3].map(i => cells[i].querySelector('.ch').textContent.trim() + cells[4+i].querySelector('.ch').textContent.trim());
    }''')

def fill_form(page, year, month, day, hour, gender):
    page.fill('#name', '두두')
    page.click('#gender-seg button[data-value="%s"]' % gender)
    page.select_option('#birth-year', str(year))
    page.select_option('#birth-month', str(month))
    page.select_option('#birth-day', str(day))
    page.select_option('#birth-hour', str(hour))
    page.select_option('#birth-minute', '0')
    page.click('#btn-submit')
    page.wait_for_selector('#screen-result:not([hidden])')
    wait_stage(page)

def wait_stage(page):
    page.wait_for_function('''() => {
        const imgs = Array.from(document.querySelectorAll('#pv-stage img'));
        return imgs.length >= 4 && imgs.every(i => i.complete && i.naturalWidth === 900 && i.naturalHeight === 1200);
    }''', timeout=20000)
    page.wait_for_timeout(200)

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ---------- 모바일 393×852 ----------
        ctx = browser.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2,
                                  locale='ko-KR', timezone_id='Asia/Seoul', reduced_motion='no-preference',
                                  permissions=['clipboard-read', 'clipboard-write'], accept_downloads=True)
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin='https://warkandj-source.github.io')
        page = ctx.new_page()
        errors, bad_resp = [], []
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.on('requestfailed', lambda r: errors.append('requestfailed: ' + r.url))
        page.on('response', lambda r: bad_resp.append('%d %s' % (r.status, r.url)) if r.status >= 400 else None)

        print('\n[LIVE] 배포 URL 접속: ' + LIVE)
        resp = page.goto(LIVE, wait_until='load')
        check('라이브 URL HTTP 200', resp.status == 200, 'status=%s url=%s' % (resp.status, page.url))
        page.wait_for_selector('html[data-preview-ready="1"]', timeout=20000)
        check('페이지 타이틀 사주콘(SAJUCON)', '사주콘' in page.title() and 'SAJUCON' in page.title(), page.title())
        man = page.evaluate('() => window.__preview.manifest()')
        check('manifest 69장 로드', [len(man[k]) for k in ['bg', 'base', 'outfit', 'acc']] == [10, 24, 15, 20])
        # 69장 전부 HTTP 200 확인
        codes = page.evaluate('''async (files) => {
            const out = {};
            await Promise.all(files.map(async f => { const r = await fetch('assets/sajumung/' + f); out[f] = r.status; }));
            return out;
        }''', [it['file'] for k in ['bg', 'base', 'outfit', 'acc'] for it in man[k]])
        bad = {k: v for k, v in codes.items() if v != 200}
        check('69장 PNG 전부 HTTP 200 (라이브)', len(codes) == 69 and not bad, 'checked=%d bad=%d' % (len(codes), len(bad)))

        fill_form(page, 1990, 5, 15, 12, 'F')
        cols = pillar_cols(page)
        check('LIVE 1990-05-15 12:00 여 → 庚午·辛巳·庚辰·壬午', cols == ['庚午', '辛巳', '庚辰', '壬午'], cols)
        imgs = page.evaluate('''() => Array.from(document.querySelectorAll('#pv-stage img')).map(i => ({cls: i.className, ok: i.complete, w: i.naturalWidth, h: i.naturalHeight, src: i.src.slice(0, 80)}))''')
        check('LIVE 4단 레이어(bg+base+outfit+acc) 900×1200 로드', len(imgs) == 4 and all(i['ok'] and i['w'] == 900 and i['h'] == 1200 for i in imgs),
              [(i['cls'], i['w'], i['h']) for i in imgs])
        st = page.evaluate('() => ({tint: window.__preview.state.tint, baseId: window.__preview.state.baseId})')
        check('LIVE 1990 庚午 → 자동 백(金)·백말띠', st['tint'] == '금' and st['baseId'] == 'base_horse_f' and '백말띠' in page.inner_text('#alias-row'), st)
        # 오행색 6버튼
        page.click('.pick[data-kind="base"][data-id="base_horse_m"]'); wait_stage(page)
        ok_colors = {}
        for k, expect in [('원본', '백말띠'), ('목', '청말띠'), ('화', '적말띠'), ('토', '황말띠'), ('금', '백말띠'), ('수', '흑말띠')]:
            page.click('.tint-btn[data-tint="%s"]' % k); wait_stage(page)
            ok_colors[k] = page.inner_text('#alias-row .alias-badge').strip()
        check('LIVE 6색 전환 + 별칭(청·적·황·백·흑말띠)', all(exp in ok_colors[k] for k, exp in [('원본', '백말띠'), ('목', '청말띠'), ('화', '적말띠'), ('토', '황말띠'), ('금', '백말띠'), ('수', '흑말띠')]), ok_colors)
        # 뱃지
        page.click('.score-btn[data-score="95"]'); wait_stage(page)
        g = page.evaluate("() => ({cls: document.querySelector('#pv-stage').className, crown: !!document.querySelector('#pv-stage .pv-crown svg')})")
        check('LIVE 95점 → 황금 왕관·금테두리', 'badge-gold' in g['cls'] and g['crown'], g)
        page.click('.score-btn[data-score="42"]'); wait_stage(page)
        c = page.evaluate("() => ({cls: document.querySelector('#pv-stage').className, cloud: !!document.querySelector('#pv-stage .pv-cloud svg')})")
        check('LIVE 42점 → 비구름·반창고', 'badge-calm' in c['cls'] and c['cloud'], c)
        page.click('.score-btn[data-score="auto"]'); wait_stage(page)
        # 투샷
        page.click('#mode-seg button[data-mode="duo"]'); wait_stage(page)
        page.select_option('#partner-zodiac', 'tiger'); page.select_option('#partner-tint', '화'); wait_stage(page)
        duo = page.evaluate("() => ({cls: document.querySelector('#pv-stage').className, right: document.querySelectorAll('#pv-stage .pos.right img').length, chip: document.querySelector('#pv-stage .pv-chip.tl').textContent})")
        check('LIVE 둘이 투샷 (2마리·별칭×별칭)', 'is-duo' in duo['cls'] and duo['right'] == 3 and '×' in duo['chip'], duo)
        # PNG / GIF
        page.click('#mode-seg button[data-mode="single"]'); wait_stage(page)
        with page.expect_download(timeout=30000) as dl:
            page.click('#btn-save-png')
        d = dl.value; png_path = str(OUT / '_live_card.png'); d.save_as(png_path)
        check('LIVE PNG 카드 1080×1350', png_dims(png_path) == (1080, 1350) and os.path.getsize(png_path) > 30000,
              '%s %dKB %s' % (png_dims(png_path), os.path.getsize(png_path) // 1024, d.suggested_filename))
        with page.expect_download(timeout=120000) as dl2:
            page.click('#btn-save-gif')
        d2 = dl2.value; gif_path = str(OUT / '_live_card.gif'); d2.save_as(gif_path)
        with open(gif_path, 'rb') as f: head = f.read(10)
        gd = struct.unpack('<HH', head[6:10])
        check('LIVE GIF 움짤 540×675 ≤3MB', head[:3] == b'GIF' and gd == (540, 675) and os.path.getsize(gif_path) <= 3 * 1024 * 1024,
              '%s %s %dKB %s' % (head[:6], gd, os.path.getsize(gif_path) // 1024, d2.suggested_filename))
        # 무대 탭 → 공유 폴백
        with page.expect_download(timeout=30000) as dl3:
            page.click('#pv-stage')
        d3 = dl3.value; d3.save_as(str(OUT / '_live_share.png'))
        page.wait_for_timeout(300)
        clip = page.evaluate('navigator.clipboard.readText()')
        check('LIVE 무대 탭 → PNG 다운로드 + 한줄평 복사(— 사주콘)', d3.suggested_filename.endswith('.png') and clip.endswith(' — 사주콘') and '한줄평 복사됨' in page.inner_text('#toast'),
              '%s / %s' % (d3.suggested_filename, clip[-20:]))
        # 모바일 대표 스크린샷
        page.evaluate('''() => { const p = window.__preview; p.setState({mode:'single', tint:'금', baseId:'base_horse_f', bgId:'bg_06', outfitId:'outfit_01', accId:'acc_01', locked:false, scoreAuto:true, score:p.state.autoScore}); document.querySelector('#toast').classList.remove('show'); }''')
        wait_stage(page)
        page.evaluate('window.scrollTo(0, 0)')
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT / 'preview_mobile.png'))
        check('LIVE preview_mobile.png (393×852 @2x)', png_dims(str(OUT / 'preview_mobile.png')) == (786, 1704), png_dims(str(OUT / 'preview_mobile.png')))
        check('LIVE 콘솔/페이지 에러 0건 · 4xx/5xx 없음', len(errors) == 0 and len(bad_resp) == 0, {'errors': errors[:3], 'bad': bad_resp[:3]})
        ctx.close()

        # ---------- 데스크톱 1280×900 ----------
        dctx = browser.new_context(viewport={'width': 1280, 'height': 900}, device_scale_factor=1,
                                   locale='ko-KR', timezone_id='Asia/Seoul', reduced_motion='no-preference')
        dpage = dctx.new_page()
        derr = []
        dpage.on('console', lambda m: derr.append(m.text) if m.type == 'error' else None)
        dpage.on('pageerror', lambda e: derr.append('pageerror: ' + str(e)))
        dpage.goto(LIVE, wait_until='load')
        dpage.wait_for_selector('html[data-preview-ready="1"]', timeout=20000)
        fill_form(dpage, 1985, 10, 16, 0, 'M')
        dcols = pillar_cols(dpage)
        check('LIVE 데스크톱 1985-10-16 00:00 남 → 乙丑·丙戌·戊子·壬子', dcols == ['乙丑', '丙戌', '戊子', '壬子'], dcols)
        check('LIVE 1985 乙丑 → 자동 청(木)·청소띠', dpage.evaluate('() => window.__preview.state.tint') == '목' and '청소띠' in dpage.inner_text('#alias-row'))
        dpage.click('#mode-seg button[data-mode="duo"]'); wait_stage(dpage)
        dpage.select_option('#partner-zodiac', 'horse'); dpage.select_option('#partner-sex', 'f'); dpage.select_option('#partner-tint', '화')
        dpage.click('.score-btn[data-score="95"]'); wait_stage(dpage)
        dpage.evaluate('window.scrollTo(0, 0)'); dpage.wait_for_timeout(400)
        dpage.screenshot(path=str(OUT / 'preview_desktop.png'))
        check('LIVE preview_desktop.png (1280×900)', png_dims(str(OUT / 'preview_desktop.png')) == (1280, 900), png_dims(str(OUT / 'preview_desktop.png')))
        check('LIVE 데스크톱 콘솔 에러 0건', len(derr) == 0, derr[:3])
        dctx.close()
        browser.close()

    ok_n = sum(1 for _, ok, _ in RESULTS if ok)
    print('\n===== LIVE 결과: %d/%d PASS =====' % (ok_n, len(RESULTS)))
    for name, ok, detail in RESULTS:
        if not ok: print('  FAILED:', name, '—', detail)
    sys.exit(0 if ok_n == len(RESULTS) else 1)

if __name__ == '__main__':
    main()
