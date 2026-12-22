#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify_live.py — 배포된 GitHub Pages 라이브 URL 전용 검증 (사주콘 v2.1 · PRIVATE SAJU EDITION)
  https://warkandj-source.github.io/sajumung-preview/
  - HTTP 200 / 69장 에셋 응답 200 / 콘솔 에러 0 · 4xx/5xx 0
  - 모바일 393×852 @2x · 데스크톱 1280×900 실렌더 스크린샷 (preview_v21_live_*.png)
  - v2.1 DOM 확인: 5탭이 무대 바로 아래·공유 버튼 위(tabsBottom < shareTop) · 감정 카드 글씨 확대
    (본문 ≥16px · 한줄평 ≥22px) · 탭 라벨 ≥14.5px · 가로 넘침 0
  - v2 새 DOM 확인: 만세력 요약 칩·5탭·2×2·핵심 질의 4선·행운 소품(≤3)·봉인 함(출석)·
    인연 케미 감정·말풍선·추천 소품 공유 텍스트·접힘 서랍·점수 뱃지·PNG/GIF
실행:
  PATH=/workspace/tmp/node/bin:$PATH python3 verify_live.py
"""
import os, sys, re, struct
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
        return [0,1,2,3].map(i => (cells[i].querySelector('.ch')?.textContent.trim() || '') + (cells[4+i].querySelector('.ch')?.textContent.trim() || ''));
    }''')

def wait_stage(page):
    page.wait_for_function('''() => {
        const imgs = Array.from(document.querySelectorAll('#pv-stage img'));
        return imgs.length >= 3 && imgs.every(i => i.complete && i.naturalWidth === 900 && i.naturalHeight === 1200);
    }''', timeout=25000)
    page.wait_for_timeout(250)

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
    page.wait_for_function('''() => { const el = document.querySelector('#lucky-row img'); return !el || (el.complete && el.naturalWidth > 0); }''', timeout=15000)

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ---------- 모바일 393×852 @2x ----------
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
        check('라이브 URL HTTP 200', resp.status == 200, 'status=%s' % resp.status)
        page.wait_for_selector('html[data-preview-ready="1"]', timeout=25000)
        page.evaluate('() => { try { localStorage.removeItem("sajucong_giftbox_v1"); } catch(e) {} }')
        page.reload(wait_until='load')
        page.wait_for_selector('html[data-preview-ready="1"]', timeout=25000)
        check('라이브 타이틀 사주콘(SAJUCON)', '사주콘' in page.title() and 'SAJUCON' in page.title(), page.title())
        banner = page.inner_text('#preview-banner')
        check('라이브 상단 배너 프리뷰 에디션 1줄', '프리뷰 에디션' in banner and page.evaluate("document.querySelector('#preview-banner').getBoundingClientRect().height") <= 40, banner)
        check('라이브 v2 마크업 (LIVE PREVIEW 배지 없음 · 5탭)',
              page.locator('.live-pill').count() == 0 and page.locator('#saju-tabs .saju-tab').count() == 5,
              'pills=%d tabs=%d' % (page.locator('.live-pill').count(), page.locator('#saju-tabs .saju-tab').count()))
        man = page.evaluate('() => window.__preview.manifest()')
        check('라이브 manifest 69장 로드', [len(man[k]) for k in ['bg', 'base', 'outfit', 'acc']] == [10, 24, 15, 20])
        codes = page.evaluate('''async (files) => {
            const out = {};
            await Promise.all(files.map(async f => { const r = await fetch('assets/sajumung/' + f); out[f] = r.status; }));
            return out;
        }''', [it['file'] for k in ['bg', 'base', 'outfit', 'acc'] for it in man[k]])
        bad = {k: v for k, v in codes.items() if v != 200}
        check('라이브 69장 PNG 전부 HTTP 200', len(codes) == 69 and not bad, 'checked=%d bad=%d' % (len(codes), len(bad)))

        fill_form(page, 1990, 5, 15, 12, 'F')
        check('LIVE v2 핵심 질의 4선·행운 소품 3·2×2 요약 렌더', page.locator('#worry-grid .worry-btn').count() == 4 and page.locator('#lucky-row .lucky-item').count() == 3 and page.locator('#saju-grid .mini-cell').count() == 4,
              '%d/%d/%d' % (page.locator('#worry-grid .worry-btn').count(), page.locator('#lucky-row .lucky-item').count(), page.locator('#saju-grid .mini-cell').count()))
        cols = pillar_cols(page)
        check('LIVE 1990-05-15 12:00 여 → 庚午·辛巳·庚辰·壬午', cols == ['庚午', '辛巳', '庚辰', '壬午'], cols)
        imgs = page.evaluate('''() => Array.from(document.querySelectorAll('#pv-stage img')).map(i => ({cls: i.className, ok: i.complete, w: i.naturalWidth, h: i.naturalHeight}))''')
        check('LIVE 무대 4단 레이어 900×1200 로드', len(imgs) == 4 and all(i['ok'] and i['w'] == 900 and i['h'] == 1200 for i in imgs), [(i['cls'], i['w'], i['h']) for i in imgs])
        summ = page.inner_text('#saju-summary')
        check('LIVE 요약 칩: 백말띠 · 庚午년 · 부족 오행: 목', '백말띠' in summ and '庚午년' in summ and '부족 오행: 목' in summ, summ.replace('\n', ' '))
        tabs = page.evaluate('''() => Array.from(document.querySelectorAll('#saju-tabs .saju-tab')).map(b => b.dataset.tab)''')
        grid = page.evaluate('''() => Array.from(document.querySelectorAll('#saju-grid .mini-cell')).map(c => c.querySelector('.mini-name').innerText)''')
        note = page.inner_text('.reading-note')
        check('LIVE 5탭 + 2×2 요약 + 주석', tabs == ['total', 'love', 'money', 'health', 'work'] and grid == ['인연·애정', '재물·금전', '심신·건강', '직업·성취'] and
              '4대 운세 한눈에 보기' in page.inner_text('.grid-title') and '* 만세력·오행 기반 기본 풀이' in note, (tabs, grid))
        lgeo = page.evaluate('''() => {
            const r = s => document.querySelector(s).getBoundingClientRect();
            const st = r('#pv-stage'), tb = r('#saju-tabs'), ac = r('.pv-actions'), rc = r('#report-reading');
            const lcs = getComputedStyle(document.querySelector('.rc-line'));
            const tabEls = Array.from(document.querySelectorAll('#saju-tabs .saju-tab'));
            return { parent: document.querySelector('#saju-tabs').parentElement.id, stageBottom: st.bottom, tabsTop: tb.top, tabsBottom: tb.bottom, shareTop: ac.top, readingTop: rc.top,
                     tabFs: Math.min(...tabEls.map(b => parseFloat(getComputedStyle(b).fontSize))), tabH: Math.min(...tabEls.map(b => b.getBoundingClientRect().height)),
                     tabOverflow: Math.max(...tabEls.map(b => b.scrollWidth - b.clientWidth)), tabWrap: Math.max(...tabEls.map(b => b.getClientRects().length)),
                     rcHeadline: parseFloat(getComputedStyle(document.querySelector('.rc-headline')).fontSize), rcLine: parseFloat(lcs.fontSize),
                     rcLineLh: Math.round(parseFloat(lcs.lineHeight) / parseFloat(lcs.fontSize) * 100) / 100, rcLineColor: lcs.color,
                     rcChip: parseFloat(getComputedStyle(document.querySelector('.rc-chip')).fontSize), note: parseFloat(getComputedStyle(document.querySelector('.reading-note')).fontSize),
                     docW: document.documentElement.scrollWidth };
        }''')
        check('LIVE v2.1 5탭이 무대 바로 아래·공유 버튼 위 (tabsBottom < shareTop)',
              lgeo['parent'] == 'pv-tabs-slot' and lgeo['stageBottom'] <= lgeo['tabsTop'] and lgeo['tabsBottom'] < lgeo['shareTop'] and lgeo['tabsBottom'] < lgeo['readingTop'], lgeo)
        check('LIVE v2.1 탭 15px·높이≥44·줄바꿈 0 / 본문 ≥16px·한줄평 ≥22px·#2A231E / 넘침 0',
              14.5 <= lgeo['tabFs'] <= 15.5 and lgeo['tabH'] >= 44 and lgeo['tabWrap'] == 1 and lgeo['tabOverflow'] <= 0 and
              22 <= lgeo['rcHeadline'] <= 24 and 16 <= lgeo['rcLine'] <= 16.5 and lgeo['rcLineLh'] >= 1.7 and lgeo['rcLineColor'] == 'rgb(42, 35, 30)' and
              lgeo['rcChip'] >= 13.5 and lgeo['note'] >= 13.5 and lgeo['docW'] <= 393, lgeo)
        page.click('#saju-tabs .saju-tab[data-tab="love"]'); page.wait_for_timeout(180)
        c = page.evaluate("() => ({tab: document.querySelector('#reading-card').dataset.tab, title: document.querySelector('#reading-card .rc-title').innerText, n: document.querySelectorAll('#reading-card .rc-line').length})")
        check('LIVE 연애운 탭 전환', c['tab'] == 'love' and '연애운' in c['title'] and c['n'] == 2, c)
        page.click('#saju-tabs .saju-tab[data-tab="total"]'); page.wait_for_timeout(150)

        # 말풍선
        bub = page.evaluate('''() => { const b = document.querySelector('#speech-bubble'); const st = document.querySelector('#pv-stage').getBoundingClientRect(); const r = b.getBoundingClientRect();
            return { text: b.innerText.trim(), bottom: r.bottom - st.top, h: st.height }; }''')
        check('LIVE 말풍선 한마디 (얼굴 가림 0)', len(bub['text']) >= 4 and bub['bottom'] <= bub['h'] * 0.19, bub)
        page.click('#bubble-edit > summary'); page.wait_for_timeout(120)
        page.click('.bubble-preset[data-bubble="먼저 톡 보내 봐"]'); page.wait_for_timeout(180)
        check('LIVE 말풍선 프리셋 변경', page.inner_text('#speech-bubble').strip() == '먼저 톡 보내 봐')
        page.click('#btn-bubble-auto'); page.wait_for_timeout(150)
        page.click('#bubble-edit > summary'); page.wait_for_timeout(100)

        # 고민 4선
        page.click('#worry-grid .worry-btn[data-worry="exam"]')
        page.wait_for_selector('#worry-answer:not([hidden])')
        w = page.evaluate("() => ({verdict: document.querySelector('.wa-verdict').innerText, seal: document.querySelector('.wa-seal').innerText, lines: document.querySelectorAll('.wa-line').length, tip: document.querySelector('.wa-tip').innerText})")
        check('LIVE 핵심 질의 4선 → 결론 배지 + 2줄 + 행운 팁', any(v in w['verdict'] for v in ['긍정', '신중', '기다림']) and w['seal'] in ['吉', '愼', '待'] and w['lines'] == 2 and '행운' in w['tip'], w)
        page.click('#worry-grid .worry-btn[data-worry="exam"]'); page.wait_for_timeout(150)

        # 행운 소품
        lucky = page.evaluate('''() => Array.from(document.querySelectorAll('#lucky-row .lucky-item')).map(b => ({id: b.dataset.lucky, name: b.querySelector('.lucky-name').innerText, reason: b.querySelector('.lucky-reason').innerText, worn: b.classList.contains('is-worn'), thumbOk: (() => { const i = b.querySelector('img'); return i.complete && i.naturalWidth > 0; })()}))''')
        check('LIVE 행운 소품 3개(해당 사주만) + 자동 착용', len(lucky) == 3 and lucky[0]['id'] == 'acc_06' and lucky[0]['worn'] and all(l['thumbOk'] for l in lucky), [l['name'] for l in lucky])
        page.click('#lucky-row .lucky-item:nth-child(3)'); wait_stage(page)
        check('LIVE 소품 클릭 → 착용', page.evaluate('window.__preview.state.accId') == lucky[2]['id'] and lucky[2]['id'] in page.get_attribute('#pv-stage .layer-acc', 'src'))
        page.click('#lucky-row .lucky-item:nth-child(1)'); wait_stage(page)

        # 봉인 함
        page.click('#btn-checkin'); page.wait_for_timeout(300)
        g = page.evaluate("() => ({progress: document.querySelector('#gift-progress').innerText, toast: document.querySelector('#toast').innerText, days: JSON.parse(localStorage.getItem('sajucong_giftbox_v1') || '{}').days, accId: window.__preview.state.accId})")
        check('LIVE 봉인 함 출석 → 1/3일차 · 열림 · localStorage', '1/3일차' in g['progress'] and '열림' in g['toast'] and g['days'] == 1 and g['accId'] == 'acc_16', g)
        page.evaluate("() => { const t = document.querySelector('#toast'); t.classList.remove('show'); t.textContent=''; }")

        # 케미
        page.click('#btn-chemi-open'); page.wait_for_timeout(400); wait_stage(page)
        ch = page.evaluate("() => ({summary: document.querySelector('.chemi-summary').innerText, mode: window.__preview.state.mode, right: document.querySelectorAll('#pv-stage .pos.right img').length})")
        check('LIVE 인연 케미 감정 → 투샷 + 점수·한줄평', ch['mode'] == 'duo' and ch['right'] == 3 and bool(re.search(r'(.+) × (.+) = (\d+)점 · (.+)', ch['summary'])), ch['summary'])
        page.select_option('#partner-zodiac', 'tiger'); page.select_option('#partner-sex', 'm'); page.select_option('#partner-tint', '화'); page.wait_for_timeout(350); wait_stage(page)
        ch2 = page.inner_text('.chemi-summary')
        check('LIVE 상대 변경 → 케미 갱신(적호랑이띠)', '적호랑이띠' in ch2, ch2)
        model = page.evaluate('''async () => { const m = await window.__preview.buildModel(); return {isDuo: m.isDuo, shareText: m.shareText, lucky: m.lucky, bubble: m.bubble, chemi: !!m.chemi, keys: Object.keys(m)}; }''')
        check('LIVE 카드 모델: 케미·말풍선·추천 소품 + 공유 텍스트 형식', model['isDuo'] and model['chemi'] and model['bubble'] and len(model['lucky']) == 2 and
              '추천 행운 소품: ' in model['shareText'] and model['shareText'].endswith(' — 사주콘') and not any(k in model['keys'] for k in ['name', 'birth', 'hour', 'minute', 'solar']), model['shareText'])
        page.click('#btn-chemi-close'); page.wait_for_timeout(250)

        # 접힘 서랍 + 점수 뱃지
        dr = page.evaluate("() => ({open: document.querySelector('#deco-drawer').hasAttribute('open'), pickVis: document.querySelector('.pick').checkVisibility(), picks: document.querySelectorAll('.pick').length})")
        check('LIVE 서랍 기본 닫힘 (69픽 숨김)', (not dr['open']) and dr['picks'] == 69 and not dr['pickVis'], dr)
        page.click('#deco-drawer > summary'); page.wait_for_timeout(150)
        page.click('.score-btn[data-score="95"]'); wait_stage(page)
        g95 = page.evaluate("() => ({cls: document.querySelector('#pv-stage').className, crown: !!document.querySelector('#pv-stage .pv-crown svg')})")
        check('LIVE 95점 → 황금 왕관·금테두리', 'badge-gold' in g95['cls'] and g95['crown'], g95)
        page.click('.score-btn[data-score="auto"]'); wait_stage(page)
        page.click('#deco-drawer > summary'); page.wait_for_timeout(150)

        # PNG / GIF
        with page.expect_download(timeout=30000) as dl:
            page.click('#btn-save-png')
        d = dl.value; png_path = str(OUT / 'preview_v21_live_card.png'); d.save_as(png_path)
        check('LIVE PNG 카드 1080×1350', png_dims(png_path) == (1080, 1350) and os.path.getsize(png_path) > 30000, '%s %dKB' % (png_dims(png_path), os.path.getsize(png_path) // 1024))
        with page.expect_download(timeout=120000) as dl2:
            page.click('#btn-save-gif')
        d2 = dl2.value; gif_path = str(OUT / '_v2_live_card.gif'); d2.save_as(gif_path)
        with open(gif_path, 'rb') as f: head = f.read(10)
        gd = struct.unpack('<HH', head[6:10])
        check('LIVE GIF 움짤 540×675 ≤3MB', head[:3] == b'GIF' and gd == (540, 675) and os.path.getsize(gif_path) <= 3 * 1024 * 1024, '%s %s %dKB' % (head[:6], gd, os.path.getsize(gif_path) // 1024))

        # 무대 탭 공유 폴백
        with page.expect_download(timeout=30000) as dl3:
            page.click('#pv-stage')
        d3 = dl3.value; d3.save_as(str(OUT / '_v2_live_share.png'))
        page.wait_for_timeout(350)
        clip = page.evaluate('navigator.clipboard.readText()')
        check('LIVE 무대 탭 → PNG + 한마디·추천 소품 클립보드 복사', d3.suggested_filename.endswith('.png') and clip.endswith(' — 사주콘') and '추천 행운 소품: ' in clip and '한마디 복사됨' in page.inner_text('#toast'), clip[:60])

        # 라이브 대표 스크린샷
        page.evaluate('''() => { const p = window.__preview; p.setState({mode:'single', tint:'금', baseId:'base_horse_f', bgId:'bg_01', outfitId:'outfit_01', accId:'acc_06', locked:false, scoreAuto:true, score:p.state.autoScore, tab:'total', worry:null, chemiOpen:false, bubbleText:''}); document.querySelector('#toast').classList.remove('show'); }''')
        wait_stage(page)
        page.evaluate('window.scrollTo(0, 0)'); page.wait_for_timeout(400)
        page.screenshot(path=str(OUT / 'preview_v21_live_mobile_top.png'))
        check('LIVE preview_v21_live_mobile_top.png (786×1704)', png_dims(str(OUT / 'preview_v21_live_mobile_top.png')) == (786, 1704), png_dims(str(OUT / 'preview_v21_live_mobile_top.png')))
        page.evaluate('''() => { const t = document.querySelector('#saju-tabs'); window.scrollTo(0, t.getBoundingClientRect().top + window.scrollY - 14); }''')
        page.wait_for_timeout(350)
        page.screenshot(path=str(OUT / 'preview_v21_live_mobile_saju.png'))
        check('LIVE preview_v21_live_mobile_saju.png 저장', (OUT / 'preview_v21_live_mobile_saju.png').exists())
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
        dpage.wait_for_selector('html[data-preview-ready="1"]', timeout=25000)
        fill_form(dpage, 1985, 10, 16, 0, 'M')
        dcols = pillar_cols(dpage)
        check('LIVE 데스크톱 1985-10-16 00:00 남 → 乙丑·丙戌·戊子·壬子', dcols == ['乙丑', '丙戌', '戊子', '壬子'], dcols)
        check('LIVE 1985 乙丑 → 청소띠 · 부족 오행 금', '청소띠' in dpage.inner_text('#saju-summary') and '부족 오행: 금' in dpage.inner_text('#saju-summary'))
        two = dpage.evaluate('''() => { const l = document.querySelector('.pv-left').getBoundingClientRect(); const r = document.querySelector('.pv-right').getBoundingClientRect(); return l.right <= r.left + 1 && Math.abs(l.top - r.top) < 40; }''')
        check('LIVE 데스크톱 2단 레이아웃', two)
        dgeo = dpage.evaluate('''() => {
            const tabs = document.querySelector('#saju-tabs'), tb = tabs.getBoundingClientRect(), card = document.querySelector('#reading-card').getBoundingClientRect();
            return { parent: tabs.parentElement.id, count: document.querySelectorAll('#saju-tabs').length, tabsBottom: tb.bottom, cardTop: card.top,
                     rcLine: parseFloat(getComputedStyle(document.querySelector('.rc-line')).fontSize) };
        }''')
        check('LIVE 데스크톱 5탭은 감정 카드 위 1개만(중복 없음) · 글씨 확대 유지',
              dgeo['parent'] == 'report-reading' and dgeo['count'] == 1 and dgeo['tabsBottom'] <= dgeo['cardTop'] + 1 and dgeo['rcLine'] >= 16, dgeo)
        dpage.evaluate('window.scrollTo(0, 0)'); dpage.wait_for_timeout(400)
        dpage.screenshot(path=str(OUT / 'preview_v21_live_desktop.png'))
        check('LIVE preview_v21_live_desktop.png (1280×900)', png_dims(str(OUT / 'preview_v21_live_desktop.png')) == (1280, 900), png_dims(str(OUT / 'preview_v21_live_desktop.png')))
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
