#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify_preview.py — 사주콘 (SAJUCON) v2.1 · PRIVATE SAJU EDITION 로컬 검증
 - 로컬 HTTP 서버로 preview/ 서빙 (HTTP 200 · 4xx/5xx 0)
 - Playwright 모바일 393×852 @2x / 데스크톱 1280×900
 - v2.1 검증: 5탭이 무대 바로 아래·공유 버튼 위(tabsBottom < shareTop) · 감정 카드 글씨 확대
         (본문 ≥16px · 한줄평 ≥22px · 2×2/핵심질의/행운 소품 글씨) · 가로 넘침 0
 - 검증: 만세력 4기둥 · 69장 PNG · 오행색 틴트 · 5탭+2×2 · 고민 4선 ·
         행운 소품(≤3, 착용/해제) · 말풍선(얼굴 가림 0, 프리셋/직접 입력) · 봉인 함(출석 localStorage) ·
         인연 케미 감정(투샷) · 접힘 서랍 · 점수 뱃지 · PNG/GIF · Web Share/폴백
 - 스크린샷: ../preview_v21_mobile_top.png, ../preview_v21_mobile_saju.png, ../preview_v21_desktop.png 등
실행:
  PATH=/workspace/tmp/node/bin:$PATH python3 verify_preview.py
"""
import os, sys, json, re, struct, threading, functools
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
        return [0,1,2,3].map(i => (cells[i].querySelector('.ch')?.textContent.trim() || '') + (cells[4+i].querySelector('.ch')?.textContent.trim() || ''));
    }''')

def wait_stage(page):
    page.wait_for_function('''() => {
        const imgs = Array.from(document.querySelectorAll('#pv-stage img'));
        return imgs.length >= 3 && imgs.every(i => i.complete && i.naturalWidth === 900 && i.naturalHeight === 1200);
    }''', timeout=15000)
    page.wait_for_timeout(200)

def fill_form(page, year=1990, month=5, day=15, hour=12, gender='F'):
    page.fill('#name', '두두')
    page.click('#gender-seg button[data-value="%s"]' % gender)
    page.select_option('#birth-year', str(year))
    page.select_option('#birth-month', str(month))
    page.select_option('#birth-day', str(day))
    if hour is None:
        page.check('#time-unknown')
    else:
        page.select_option('#birth-hour', str(hour))
        page.select_option('#birth-minute', '0')
    page.click('#btn-submit')
    page.wait_for_selector('#screen-result:not([hidden])')
    wait_stage(page)
    page.wait_for_function('''() => {
        const el = document.querySelector('#lucky-row img');
        return !el || (el.complete && el.naturalWidth > 0);
    }''', timeout=10000)

def clear_toast(page):
    page.evaluate("() => { const t = document.querySelector('#toast'); if (t) { t.classList.remove('show'); t.textContent = ''; } }")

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
        console_errors, bad_resp = [], []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: console_errors.append('pageerror: ' + str(e)))
        page.on('requestfailed', lambda r: console_errors.append('requestfailed: ' + r.url))
        page.on('response', lambda r: bad_resp.append('%d %s' % (r.status, r.url)) if r.status >= 400 else None)

        print('\n[1] 페이지 로드 · 첫인상 (모바일 393×852 @2x)')
        resp = page.goto(base, wait_until='load')
        check('HTTP 200', resp.status == 200, 'status=%d' % resp.status)
        page.wait_for_selector('html[data-preview-ready="1"]', timeout=15000)
        page.evaluate('() => { try { localStorage.clear(); } catch(e) {} }')
        page.reload(wait_until='load')
        page.wait_for_selector('html[data-preview-ready="1"]', timeout=15000)
        title = page.title()
        check('타이틀 사주콘(SAJUCON)', '사주콘' in title and 'SAJUCON' in title, title)
        banner = page.inner_text('#preview-banner')
        bh = page.evaluate("() => document.querySelector('#preview-banner').getBoundingClientRect().height")
        check('상단 배너 슬림 1줄 (프리뷰 에디션)', '프리뷰 에디션' in banner and '결제 및 심층 AI 감정은 추후 연결' in banner and bh <= 40, '%s / h=%.1f' % (banner, bh))
        dev = page.evaluate('''() => ({
            livePill: !!document.querySelector('.live-pill'),
            resultBadge: !!document.querySelector('.result-badge'),
            textHasLive: document.body.innerText.includes('LIVE PREVIEW'),
            textHasCalcBadge: document.body.innerText.includes('브라우저에서 계산한 실제 만세력')
        })''')
        check('개발자 배지 제거 (LIVE PREVIEW · 실제 만세력 배지 없음)', not any(dev.values()), dev)
        check('브랜드 헤더 사주콘 · SAJUCON', page.inner_text('.brand-text').strip() == '사주콘 · SAJUCON', page.inner_text('.brand-text'))
        sw = page.evaluate('document.documentElement.scrollWidth')
        check('모바일 가로 넘침 없음 (입력 화면)', sw <= 393, 'scrollWidth=%d' % sw)
        man = page.evaluate('() => window.__preview.manifest()')
        check('manifest 69장 로드', [len(man[k]) for k in ['bg', 'base', 'outfit', 'acc']] == [10, 24, 15, 20])
        page.screenshot(path=str(OUT / 'preview_v21_mobile_input.png'))

        print('\n[2] 만세력 입력 → 1990-05-15 12:00 여')
        fill_form(page, 1990, 5, 15, 12, 'F')
        cols = pillar_cols(page)
        check('4기둥 庚午·辛巳·庚辰·壬午', cols == ['庚午', '辛巳', '庚辰', '壬午'], cols)
        sw = page.evaluate('document.documentElement.scrollWidth')
        check('모바일 가로 넘침 없음 (결과 화면)', sw <= 393, 'scrollWidth=%d' % sw)

        print('\n[3] 무대: 4단 레이어 · 오행색 자동 틴트 · 자동 착장(사주 맞춤)')
        si = page.evaluate('''() => {
            const imgs = Array.from(document.querySelectorAll('#pv-stage img'));
            return { count: imgs.length, all900: imgs.every(i => i.complete && i.naturalWidth === 900 && i.naturalHeight === 1200),
                     srcs: imgs.map(i => i.className + ':' + (i.src.startsWith('data:') ? 'data' : i.src.split('/').slice(-2).join('/'))) };
        }''')
        check('무대 이미지 4장(bg+base+outfit+acc) 900×1200', si['count'] == 4 and si['all900'], si['srcs'])
        anim = page.evaluate('''() => {
            const fig = document.querySelector('#pv-stage .figure');
            const acc = document.querySelector('#pv-stage .layer-acc');
            const spr = document.querySelector('#pv-stage .pv-sprk');
            return { bob: getComputedStyle(fig).animationName, sway: getComputedStyle(acc).animationName,
                     sparkle: spr ? getComputedStyle(spr).animationName : '' };
        }''')
        check('CSS 라이브 애니메이션 bob/sway/sparkle', 'bob' in anim['bob'] and 'sway' in anim['sway'] and 'sparkle' in anim['sparkle'], anim)
        st = page.evaluate('() => ({tint: window.__preview.state.tint, baseId: window.__preview.state.baseId, accId: window.__preview.state.accId, outfitId: window.__preview.state.outfitId, bgId: window.__preview.state.bgId})')
        check('자동 착장: 금 틴트 · 말(여) · 부족 오행(목) 소품/의상/배경', st['tint'] == '금' and st['baseId'] == 'base_horse_f' and st['accId'] == 'acc_06' and st['outfitId'] == 'outfit_01' and st['bgId'] == 'bg_01', st)
        src_auto = page.get_attribute('#pv-stage .layer-base', 'src')
        check('Canvas 오행색 틴트 적용(base data:image/png)', src_auto.startswith('data:image/png'), src_auto[:30])

        print('\n[4] v2.1 배치: 무대 → 5탭 → 공유 버튼 → 요약 칩 + 감정 카드 + 2×2 요약')
        summ = page.inner_text('#saju-summary')
        check('요약 칩 1줄 (백말띠 · 庚午년 · 부족 오행: 목)', '백말띠' in summ and '庚午년' in summ and '부족 오행: 목' in summ, summ.replace('\n', ' '))
        tabs = page.evaluate('''() => Array.from(document.querySelectorAll('#saju-tabs .saju-tab')).map(b => ({key: b.dataset.tab, text: b.innerText.trim(), active: b.classList.contains('is-active')}))''')
        check('5탭 (총운·연애운·금전운·건강운·직장운)', [t['key'] for t in tabs] == ['total', 'love', 'money', 'health', 'work'] and
              all(k in ''.join(t['text'] for t in tabs) for k in ['총운', '연애', '금전', '건강', '직장']) and tabs[0]['active'], tabs)
        geo = page.evaluate('''() => {
            const r = s => document.querySelector(s).getBoundingClientRect();
            const st = r('#pv-stage'), tb = r('#saju-tabs'), ac = r('.pv-actions'), sm = r('#saju-summary'), rc = r('#report-reading'), gr = r('#saju-grid');
            return { stageBottom: st.bottom, tabsTop: tb.top, tabsBottom: tb.bottom, shareTop: ac.top, shareBottom: ac.bottom,
                     summaryTop: sm.top, readingTop: rc.top, gridTop: gr.top, vh: innerHeight,
                     tabsParent: document.querySelector('#saju-tabs').parentElement.id || document.querySelector('#saju-tabs').parentElement.className };
        }''')
        check('v2.1 5탭이 무대 바로 아래·공유 버튼 위 (tabsBottom < shareTop)', geo['tabsParent'] == 'pv-tabs-slot' and geo['stageBottom'] <= geo['tabsTop'] and geo['tabsBottom'] < geo['shareTop'] and
              geo['shareBottom'] <= geo['summaryTop'] and geo['summaryTop'] < geo['readingTop'] < geo['gridTop'], geo)
        check('5탭 바 첫 화면(393×852)에 노출', 0 < geo['tabsTop'] < geo['vh'] and geo['tabsBottom'] <= geo['vh'], {'tabsTop': round(geo['tabsTop'], 1), 'tabsBottom': round(geo['tabsBottom'], 1), 'vh': geo['vh']})
        typo = page.evaluate('''() => {
            const q = s => document.querySelector(s);
            const fs = s => { const e = q(s); return e ? parseFloat(getComputedStyle(e).fontSize) : 0; };
            const tabEls = Array.from(document.querySelectorAll('#saju-tabs .saju-tab'));
            const lc = q('.rc-line'); const lcs = getComputedStyle(lc);
            const nameEls = Array.from(document.querySelectorAll('.mini-name'));
            return {
              tabFs: Math.min(...tabEls.map(b => parseFloat(getComputedStyle(b).fontSize))),
              tabH: Math.min(...tabEls.map(b => b.getBoundingClientRect().height)),
              tabW: tabEls.map(b => Math.round(b.getBoundingClientRect().width)),
              tabOverflow: tabEls.map(b => b.scrollWidth - b.clientWidth),
              tabWrap: Math.max(...tabEls.map(b => b.getClientRects().length)),
              rcHeadline: fs('.rc-headline'), rcLine: fs('.rc-line'),
              rcLineLh: Math.round(parseFloat(lcs.lineHeight) / parseFloat(lcs.fontSize) * 100) / 100,
              rcLineColor: lcs.color, rcTitle: fs('.rc-title'), rcChip: fs('.rc-chip'), rcGrade: fs('.rc-grade'), readingNote: fs('.reading-note'),
              gridTitle: fs('.grid-title'), miniName: fs('.mini-name'), miniShort: fs('.mini-short'), miniScore: fs('.mini-score'),
              miniNameOverflow: nameEls.map(e => e.scrollWidth - e.clientWidth),
              wbLabel: fs('.wb-label'), docScrollW: document.documentElement.scrollWidth
            };
        }''')
        check('v2.1 탭 라벨 14.5~15px · 터치 높이 ≥44px · 한 줄(줄바꿈 0) · 넘침 0', 14.5 <= typo['tabFs'] <= 15.5 and typo['tabH'] >= 44 and typo['tabWrap'] == 1 and max(typo['tabOverflow']) <= 0 and typo['docScrollW'] <= 393,
              {'fs': typo['tabFs'], 'h': round(typo['tabH'], 1), 'overflow': typo['tabOverflow'], 'docW': typo['docScrollW']})
        check('v2.1 감정 카드: 한줄평 22~24px · 본문 16~16.5px · 줄간격 1.75 · 글자색 #2A231E',
              22 <= typo['rcHeadline'] <= 24 and 16 <= typo['rcLine'] <= 16.5 and typo['rcLineLh'] >= 1.7 and typo['rcLineColor'] == 'rgb(42, 35, 30)',
              {'headline': typo['rcHeadline'], 'line': typo['rcLine'], 'lh': typo['rcLineLh'], 'color': typo['rcLineColor']})
        check('v2.1 보조 안내·근거·태그 ≥13.5px (등급·칩·하단 주석)', typo['rcGrade'] >= 13.5 and typo['rcChip'] >= 13.5 and typo['readingNote'] >= 13.5,
              {'grade': typo['rcGrade'], 'chip': typo['rcChip'], 'note': typo['readingNote']})
        check('v2.1 2×2 요약표: 타이틀 14.5px · 한줄평 13.5~14px · 점수 22~24px · 이름 넘침 0',
              typo['gridTitle'] >= 14.5 and 14.5 <= typo['miniName'] <= 15.5 and 13.5 <= typo['miniShort'] <= 14.5 and 22 <= typo['miniScore'] <= 24 and max(typo['miniNameOverflow']) <= 0,
              {'gridTitle': typo['gridTitle'], 'name': typo['miniName'], 'short': typo['miniShort'], 'score': typo['miniScore'], 'nameOverflow': typo['miniNameOverflow']})
        check('v2.1 핵심 질의 질문 타이틀 ≥15px', typo['wbLabel'] >= 15, typo['wbLabel'])
        card0 = page.evaluate('''() => ({
            tab: document.querySelector('#reading-card').dataset.tab,
            title: document.querySelector('#reading-card .rc-title').innerText,
            head: document.querySelector('#reading-card .rc-headline').innerText,
            lines: Array.from(document.querySelectorAll('#reading-card .rc-line')).map(e => e.innerText),
            score: document.querySelector('#reading-card .rc-score b').innerText,
            stars: document.querySelector('#reading-card .rc-stars').innerText
        })''')
        all_read = page.evaluate('() => window.__preview.reading()')
        check('총운 카드: 오늘 점수 + 한줄평 + 2027 키워드', int(card0['score']) == page.evaluate('window.__preview.state.score') and len(card0['head']) > 4 and
              any('2027 정미년' in l and all_read['tabs']['total']['lines'][0].split('— ')[1][:4] in l for l in card0['lines']) and '★' in card0['stars'], card0)
        grid = page.evaluate('''() => Array.from(document.querySelectorAll('#saju-grid .mini-cell')).map(c => ({
            key: c.dataset.mini, name: c.querySelector('.mini-name').innerText, score: c.querySelector('.mini-score').innerText,
            bar: c.querySelector('.mini-bar i').style.width, short: c.querySelector('.mini-short').innerText }))''')
        check('2×2 요약표: 인연·애정 / 재물·금전 / 심신·건강 / 직업·성취 (점수 바 + 1줄) + “4대 운세 한눈에 보기”', len(grid) == 4 and [g['name'] for g in grid] == ['인연·애정', '재물·금전', '심신·건강', '직업·성취'] and
              '4대 운세 한눈에 보기' in page.inner_text('.grid-title') and all(40 <= int(g['score']) <= 100 and g['bar'].endswith('%') and len(g['short']) > 2 for g in grid), grid)
        note = page.inner_text('.reading-note')
        check('하단 주석 1줄 (만세력·오행 기반 기본 풀이)', '* 만세력·오행 기반 기본 풀이 (심층 AI 풀이는 추후 연결)' in note, note)

        print('\n[5] 탭 전환 (연애·금전·건강·직장) + 사람별 분기')
        tab_titles = {}
        for key in ['love', 'money', 'health', 'work', 'total']:
            page.click('#saju-tabs .saju-tab[data-tab="%s"]' % key)
            page.wait_for_timeout(120)
            c = page.evaluate('''() => ({
                tab: document.querySelector('#reading-card').dataset.tab,
                title: document.querySelector('#reading-card .rc-title').innerText,
                head: document.querySelector('#reading-card .rc-headline').innerText,
                nlines: document.querySelectorAll('#reading-card .rc-line').length,
                text: document.querySelector('#reading-card').innerText,
                active: document.querySelector('#saju-tabs .saju-tab.is-active').dataset.tab,
                scrollW: document.documentElement.scrollWidth,
                lineOverflow: Math.max(...Array.from(document.querySelectorAll('#reading-card .rc-line')).map(e => e.scrollWidth - e.clientWidth))
            })''')
            tab_titles[key] = (c['tab'], c['title'], len(c['head']), c['nlines'], c['active'], c['scrollW'], c['lineOverflow'])
        ok = (tab_titles['love'][0] == 'love' and '연애운' in tab_titles['love'][1] and tab_titles['love'][2] >= 6 and tab_titles['love'][3] == 2 and
              tab_titles['money'][0] == 'money' and '금전운' in tab_titles['money'][1] and tab_titles['money'][3] == 2 and
              tab_titles['health'][0] == 'health' and '건강운' in tab_titles['health'][1] and tab_titles['health'][3] == 2 and
              tab_titles['work'][0] == 'work' and '직장' in tab_titles['work'][1] and tab_titles['work'][3] == 2 and
              all(tab_titles[k][4] == k for k in tab_titles))
        check('탭 전환 5종: 카드 제목·2줄 풀이·활성 탭 정상', ok, tab_titles)
        check('탭 5종 각각 가로 넘침 0 (문서 ≤393 · 본문 줄 넘침 0)', all(tab_titles[k][5] <= 393 and tab_titles[k][6] <= 0 for k in tab_titles), {k: (tab_titles[k][5], tab_titles[k][6]) for k in tab_titles})
        # 2×2 클릭 → 탭 전환
        page.click('#saju-grid .mini-cell[data-mini="health"]')
        page.wait_for_timeout(120)
        check('2×2 요약표 클릭 → 해당 탭으로 전환', page.get_attribute('#reading-card', 'data-tab') == 'health' and page.get_attribute('#saju-tabs .saju-tab.is-active', 'data-tab') == 'health')
        page.click('#saju-tabs .saju-tab[data-tab="total"]')
        page.wait_for_timeout(100)

        print('\n[6] 핵심 질의 · 4선')
        wb = page.evaluate('''() => Array.from(document.querySelectorAll('#worry-grid .worry-btn')).map(b => ({key: b.dataset.worry, label: b.querySelector('.wb-label').innerText}))''')
        check('고민 4선 버튼 (연락·이직·재물·시험)', [w['key'] for w in wb] == ['contact', 'job', 'money', 'exam'] and
              all(k in ''.join(w['label'] for w in wb) for k in ['연락', '이직', '재물', '시험']), wb)
        worry_seen = {}
        for key in ['contact', 'job', 'money', 'exam']:
            page.click('#worry-grid .worry-btn[data-worry="%s"]' % key)
            page.wait_for_selector('#worry-answer:not([hidden])')
            a = page.evaluate('''() => ({
                worry: document.querySelector('#worry-answer').dataset.worry,
                verdict: document.querySelector('.wa-verdict').innerText,
                seal: document.querySelector('.wa-seal').innerText,
                headline: document.querySelector('.wa-headline').innerText,
                nlines: document.querySelectorAll('.wa-line').length,
                tip: document.querySelector('.wa-tip').innerText,
                active: document.querySelector('#worry-grid .worry-btn.is-active').dataset.worry
            })''')
            worry_seen[key] = a
        okw = all(worry_seen[k]['worry'] == k and worry_seen[k]['active'] == k and any(v in worry_seen[k]['verdict'] for v in ['긍정', '신중', '기다림']) and
                  worry_seen[k]['seal'] in ['吉', '愼', '待'] and len(worry_seen[k]['headline']) > 4 and worry_seen[k]['nlines'] == 2 and '행운' in worry_seen[k]['tip'] for k in worry_seen)
        check('4선 각각: 길(吉)/중(平)/신중(愼) 배지 + 2줄 조언 + 행운 팁', okw, {k: (v['verdict'], v['seal'], v['headline']) for k, v in worry_seen.items()})
        wtypo = page.evaluate('''() => ({
            waLine: parseFloat(getComputedStyle(document.querySelector('.wa-line')).fontSize),
            waLineLh: Math.round(parseFloat(getComputedStyle(document.querySelector('.wa-line')).lineHeight) / parseFloat(getComputedStyle(document.querySelector('.wa-line')).fontSize) * 100) / 100,
            waHeadline: parseFloat(getComputedStyle(document.querySelector('.wa-headline')).fontSize),
            waTip: parseFloat(getComputedStyle(document.querySelector('.wa-tip')).fontSize),
            wbLabel: parseFloat(getComputedStyle(document.querySelector('.wb-label')).fontSize),
            wbSub: parseFloat(getComputedStyle(document.querySelector('.wb-sub')).fontSize),
            docW: document.documentElement.scrollWidth
        })''')
        check('v2.1 핵심 질의 4선 답변 본문 15.5~16px · 질문 타이틀 15px · 가로 넘침 0',
              15.5 <= wtypo['waLine'] <= 16.5 and wtypo['waLineLh'] >= 1.7 and wtypo['wbLabel'] >= 15 and wtypo['waTip'] >= 13.5 and wtypo['docW'] <= 393, wtypo)
        page.click('#worry-grid .worry-btn[data-worry="exam"]')
        page.wait_for_timeout(120)
        check('활성 고민 버튼 다시 클릭 → 접힘', page.evaluate("() => document.querySelector('#worry-answer').hidden"))
        page.click('#worry-grid .worry-btn[data-worry="contact"]')
        page.wait_for_selector('#worry-answer:not([hidden])')
        page.wait_for_timeout(300)
        page.evaluate('''() => { const r = document.querySelector('#worry-section').getBoundingClientRect(); window.scrollTo(0, r.top + window.scrollY - 60); }''')
        page.wait_for_timeout(250)
        page.screenshot(path=str(OUT / 'preview_v21_mobile_worry.png'))

        print('\n[7] 행운의 소품 — 해당되는 것만 ≤3개 + 착용/해제')
        lucky = page.evaluate('''() => Array.from(document.querySelectorAll('#lucky-row .lucky-item')).map(b => ({
            id: b.dataset.lucky, name: b.querySelector('.lucky-name').innerText, reason: b.querySelector('.lucky-reason').innerText,
            state: b.querySelector('.lucky-state').innerText, worn: b.classList.contains('is-worn'),
            thumbOk: (() => { const i = b.querySelector('img'); return i.complete && i.naturalWidth > 0; })() }))''')
        check('메인 행운 소품 3개 이하 (해당 사주만)', 1 <= len(lucky) <= 3 and all(l['thumbOk'] and len(l['reason']) > 6 for l in lucky), lucky)
        check('첫 소품 자동 착용 상태 (acc_06 · 목 기운)', lucky[0]['id'] == 'acc_06' and lucky[0]['worn'] and '부족한 목' in lucky[0]['reason'], lucky[0])
        ltypo = page.evaluate('''() => ({
            name: parseFloat(getComputedStyle(document.querySelector('.lucky-name')).fontSize),
            reason: parseFloat(getComputedStyle(document.querySelector('.lucky-reason')).fontSize),
            reasonOverflow: Math.max(...Array.from(document.querySelectorAll('.lucky-reason')).map(e => e.scrollWidth - e.clientWidth)),
            stateOverflow: Math.max(...Array.from(document.querySelectorAll('.lucky-state')).map(e => e.scrollWidth - e.clientWidth)),
            stateH: Math.max(...Array.from(document.querySelectorAll('.lucky-state')).map(e => e.getBoundingClientRect().height)),
            docW: document.documentElement.scrollWidth
        })''')
        check('v2.1 행운 소품: 이름 15px · 선정 이유 13px · 상태 1줄 · 가로 넘침 0',
              ltypo['name'] == 15 and ltypo['reason'] == 13 and ltypo['reasonOverflow'] <= 0 and ltypo['stateOverflow'] <= 0 and ltypo['stateH'] <= 28 and ltypo['docW'] <= 393, ltypo)
        before_src = page.get_attribute('#pv-stage .layer-acc', 'src')
        page.click('#lucky-row .lucky-item:nth-child(2)')
        wait_stage(page)
        st2 = page.evaluate('() => window.__preview.state.accId')
        after_src = page.get_attribute('#pv-stage .layer-acc', 'src')
        check('두 번째 소품 클릭 → 캐릭터 즉시 착용', st2 == lucky[1]['id'] and lucky[1]['id'] in after_src and after_src != before_src, '%s → %s' % (st2, after_src.split('/')[-1]))
        page.click('#lucky-row .lucky-item:nth-child(2)')
        page.wait_for_timeout(200)
        st3 = page.evaluate("() => ({accId: window.__preview.state.accId, accImgs: document.querySelectorAll('#pv-stage .layer-acc').length})")
        check('같은 소품 다시 클릭 → 해제 (acc 없음)', st3['accId'] == '' and st3['accImgs'] == 0, st3)
        page.click('#lucky-row .lucky-item:nth-child(1)')
        wait_stage(page)
        check('다시 착용 → acc_06 복귀', page.evaluate('window.__preview.state.accId') == 'acc_06' and page.locator('#pv-stage .layer-acc').count() == 1)

        print('\n[8] 말풍선 한마디 — 얼굴 가림 0 · 자동/프리셋/직접 입력')
        bub = page.evaluate('''() => {
            const b = document.querySelector('#speech-bubble'); const st = document.querySelector('#pv-stage').getBoundingClientRect();
            const r = b.getBoundingClientRect(); const sp = b.querySelector('span');
            return { text: b.innerText.trim(), top: r.top - st.top, bottom: r.bottom - st.top, left: r.left - st.left, right: r.right - st.left,
                     stageH: st.height, stageW: st.width, overflow: sp.scrollWidth - b.clientWidth };
        }''')
        check('말풍선 표시 + 문구 자동 생성', len(bub['text']) >= 4, bub['text'])
        check('말풍선이 머리 위(얼굴·귀 가림 0): 하단 ≤ 무대 높이 19%', bub['bottom'] <= bub['stageH'] * 0.19 and bub['left'] >= 0 and bub['right'] <= bub['stageW'] and bub['overflow'] <= 2,
              'bottom=%.1f / %.1f (%.1f%%) overflow=%d' % (bub['bottom'], bub['stageH'], bub['bottom'] / bub['stageH'] * 100, bub['overflow']))
        page.click('#saju-tabs .saju-tab[data-tab="money"]')
        page.wait_for_timeout(150)
        bub_money = page.inner_text('#speech-bubble')
        auto_money = page.evaluate("() => window.__preview.reading().tabs.money.score")
        expect_money = '들어오는 돈 잡아!' if auto_money >= 70 else '오늘은 지갑 닫기!'
        check('탭(금전운)에 맞춰 말풍선 자동 변경', bub_money.strip() == expect_money, bub_money)
        page.click('#saju-tabs .saju-tab[data-tab="total"]')
        page.wait_for_timeout(100)
        page.click('#bubble-edit > summary')
        page.wait_for_timeout(100)
        page.click('.bubble-preset[data-bubble="먼저 톡 보내 봐"]')
        page.wait_for_timeout(150)
        check('프리셋 칩 클릭 → 말풍선 문구 변경', page.inner_text('#speech-bubble').strip() == '먼저 톡 보내 봐' and page.evaluate('window.__preview.state.bubbleText') == '먼저 톡 보내 봐')
        page.fill('#bubble-input', '행운 가득한 하루')
        page.click('#btn-bubble-apply')
        page.wait_for_timeout(150)
        check('직접 입력(15자 이내) → 말풍선 반영', page.inner_text('#speech-bubble').strip() == '행운 가득한 하루' and page.get_attribute('#bubble-input', 'maxlength') == '15')
        page.click('#btn-bubble-auto')
        page.wait_for_timeout(150)
        check('자동 버튼 → 자동 문구 복귀', page.evaluate('window.__preview.state.bubbleText') == '' and page.inner_text('#speech-bubble').strip() != '행운 가득한 하루')
        page.click('#bubble-edit > summary')
        page.wait_for_timeout(80)

        print('\n[9] 매일 열리는 봉인 함 — 출석 도장 (localStorage)')
        g0 = page.evaluate('''() => ({ progress: document.querySelector('#gift-progress').innerText, slots: document.querySelectorAll('#gift-slots .gift-slot').length,
            locked: document.querySelectorAll('#gift-slots .gift-slot.is-locked').length, ls: localStorage.getItem('sajucong_giftbox_v1') })''')
        check('초기: 출석 도장 0/3일차 · 3슬롯 봉인', '0/3일차' in g0['progress'] and g0['slots'] == 3 and g0['locked'] == 3, g0)
        page.click('#btn-checkin')
        page.wait_for_timeout(300)
        g1 = page.evaluate('''() => ({ progress: document.querySelector('#gift-progress').innerText, toast: document.querySelector('#toast').innerText,
            ls: JSON.parse(localStorage.getItem('sajucong_giftbox_v1') || '{}'), accId: window.__preview.state.accId,
            unlocked: document.querySelectorAll('#gift-slots .gift-slot.is-unlocked').length, worn: document.querySelectorAll('#gift-slots .gift-slot.is-worn').length })''')
        check('1일차 출석 → 1/3일차 · 「열림」 토스트 · 소품 해제/착용 · localStorage 저장', '1/3일차' in g1['progress'] and '열림' in g1['toast'] and g1['ls'].get('days') == 1 and g1['accId'] == 'acc_16' and g1['unlocked'] == 1 and g1['worn'] == 1, g1)
        clear_toast(page)
        page.click('#btn-checkin')
        page.wait_for_timeout(250)
        g1b = page.evaluate("() => ({toast: document.querySelector('#toast').innerText, days: JSON.parse(localStorage.getItem('sajucong_giftbox_v1')).days})")
        check('같은 날 재출석 → 중복 불가 안내', '이미 출석' in g1b['toast'] and g1b['days'] == 1, g1b)
        # 서랍에서 다음 날 체험 +1
        page.click('#deco-drawer > summary')
        page.wait_for_timeout(150)
        page.click('#btn-next-day')
        page.wait_for_timeout(350)
        g2 = page.evaluate('''() => ({ progress: document.querySelector('#gift-progress').innerText, toast: document.querySelector('#toast').innerText,
            days: JSON.parse(localStorage.getItem('sajucong_giftbox_v1')).days, outfitId: window.__preview.state.outfitId })''')
        check('다음 날 체험 +1 → 2일차 의상(outfit_15) 해제·착용', '2/3일차' in g2['progress'] and '열림' in g2['toast'] and g2['days'] == 2 and g2['outfitId'] == 'outfit_15', g2)
        page.click('#btn-next-day')
        page.wait_for_timeout(350)
        g3 = page.evaluate('''() => ({ progress: document.querySelector('#gift-progress').innerText, toast: document.querySelector('#toast').innerText,
            days: JSON.parse(localStorage.getItem('sajucong_giftbox_v1')).days, accId: window.__preview.state.accId, disabled: document.querySelector('#btn-checkin').disabled })''')
        check('3일차 → 3/3일차 · 황금 방패(acc_03) 해제 · 완주', '3/3일차' in g3['progress'] and '열림' in g3['toast'] and g3['days'] == 3 and g3['accId'] == 'acc_03' and g3['disabled'], g3)
        clear_toast(page)
        page.click('#deco-drawer > summary')  # 서랍 닫기
        page.wait_for_timeout(120)
        # 새로고침 후에도 유지
        page.reload(wait_until='load')
        page.wait_for_selector('html[data-preview-ready="1"]', timeout=15000)
        fill_form(page, 1990, 5, 15, 12, 'F')
        g4 = page.evaluate("() => ({progress: document.querySelector('#gift-progress').innerText, days: window.__preview.state.giftDays, unlocked: document.querySelectorAll('#gift-slots .gift-slot.is-unlocked').length})")
        check('새로고침 후 출석 3/3일차 유지 (localStorage)', '3/3일차' in g4['progress'] and g4['days'] == 3 and g4['unlocked'] == 3, g4)

        print('\n[10] 인연 케미 감정 (둘이 투샷)')
        page.click('#btn-chemi-open')
        page.wait_for_timeout(350)
        wait_stage(page)
        ch1 = page.evaluate('''() => ({
            panelHidden: document.querySelector('#chemi-panel').hidden,
            mode: window.__preview.state.mode,
            duo: document.querySelector('#pv-stage').classList.contains('is-duo'),
            rightImgs: document.querySelectorAll('#pv-stage .pos.right img').length,
            summary: document.querySelector('.chemi-summary').innerText,
            num: document.querySelector('.chemi-num').innerText,
            headline: document.querySelector('.chemi-headline').innerText,
            lines: Array.from(document.querySelectorAll('.chemi-line')).map(e => e.innerText),
            chip: document.querySelector('#pv-stage .pv-chip.bc') ? document.querySelector('#pv-stage .pv-chip.bc').innerText : '',
            model: null
        })''')
        m = re.search(r'(.+) × (.+) = (\d+)점 · (.+)', ch1['summary'])
        check('케미 열기 → 투샷 전환 + 궁합 점수(0~100) + 한줄평', not ch1['panelHidden'] and ch1['mode'] == 'duo' and ch1['duo'] and ch1['rightImgs'] == 3 and
              bool(m) and 40 <= int(ch1['num']) <= 98 and int(ch1['num']) == int(m.group(3)) and ch1['headline'] == m.group(4) and '케미' in ch1['chip'] and len(ch1['lines']) == 2,
              ch1['summary'])
        old_score = ch1['num']
        page.select_option('#partner-zodiac', 'tiger')
        page.select_option('#partner-sex', 'm')
        page.select_option('#partner-tint', '화')
        page.wait_for_timeout(300)
        wait_stage(page)
        ch2 = page.evaluate('''() => ({ summary: document.querySelector('.chemi-summary').innerText, num: document.querySelector('.chemi-num').innerText,
            state: {pz: window.__preview.state.partnerZodiac, ps: window.__preview.state.partnerSex, pt: window.__preview.state.partnerTint} })''')
        check('상대 띠·성별·천간색 변경 → 별칭(적호랑이띠) · 점수/한줄평 갱신',
              '적호랑이띠' in ch2['summary'].split('×')[1] and ch2['state'] == {'pz': 'tiger', 'ps': 'm', 'pt': '화'} and len(ch2['summary']) > 10, ch2['summary'])
        model = page.evaluate('''async () => { const m = await window.__preview.buildModel(); return {keys: Object.keys(m), isDuo: m.isDuo, chemi: m.chemi, bubble: m.bubble, shareText: m.shareText, lucky: m.lucky}; }''')
        check('카드 모델: 케미·말풍선·추천 소품 포함 · 개인정보 필드 없음', model['isDuo'] and model['chemi'] and model['bubble'] and
              len(model['lucky']) == 2 and all(l.get('label') and l.get('reason') and l.get('thumb', '').startswith('data:image/png') for l in model['lucky']) and
              '추천 행운 소품: ' in model['shareText'] and model['shareText'].endswith(' — 사주콘') and
              not any(k in model['keys'] for k in ['name', 'birth', 'hour', 'minute', 'solar']), model['shareText'])
        page.screenshot(path=str(OUT / 'preview_v21_mobile_chemi.png'))
        page.click('#btn-chemi-close')
        page.wait_for_timeout(250)
        ch3 = page.evaluate("() => ({hidden: document.querySelector('#chemi-panel').hidden, mode: window.__preview.state.mode, right: document.querySelectorAll('#pv-stage .pos.right').length})")
        check('케미 닫기 → 혼자 보기 복귀', ch3['hidden'] and ch3['mode'] == 'single' and ch3['right'] == 0, ch3)

        print('\n[11] 접이식 서랍 (기본 닫힘) — 전체 꾸미기·오행색·점수·투샷·잠금')
        dr = page.evaluate('''() => ({ open: document.querySelector('#deco-drawer').hasAttribute('open'),
            picks: document.querySelectorAll('.pick').length,
            pickVisible: document.querySelector('.pick').checkVisibility(),
            tintVisible: document.querySelector('.tint-btn').checkVisibility(),
            summary: document.querySelector('#deco-drawer > summary').innerText })''')
        check('서랍 기본 닫힘: 69픽·오행색·점수칩 숨김', (not dr['open']) and dr['picks'] == 69 and not dr['pickVisible'] and not dr['tintVisible'], dr)
        page.click('#deco-drawer > summary')
        page.wait_for_timeout(150)
        check('서랍 열기 → 69종 착장·6색 틴트·점수 버튼 노출', page.evaluate('''() => document.querySelector('.pick').checkVisibility() && document.querySelector('.tint-btn').checkVisibility() '''))
        # 틴트 6색 (말 남)
        page.click('.pick[data-kind="base"][data-id="base_horse_m"]')
        wait_stage(page)
        expect_alias = {'원본': '백말띠', '목': '청말띠', '화': '적말띠', '토': '황말띠', '금': '백말띠', '수': '흑말띠'}
        tint_ok = True; prev_src = None
        for k in ['원본', '목', '화', '토', '금', '수']:
            page.click('.tint-btn[data-tint="%s"]' % k)
            wait_stage(page)
            sr = page.get_attribute('#pv-stage .layer-base', 'src')
            al = page.inner_text('#saju-summary .alias-badge').strip()
            if expect_alias[k] not in al: tint_ok = False
            if k != '원본' and sr == prev_src: tint_ok = False
            if k == '원본' and sr.startswith('data:'): tint_ok = False
            prev_src = sr
        check('오행색 6종 전환 + 60갑자 별칭(청·적·황·백·흑말띠)', tint_ok, expect_alias)
        page.click('.tint-btn[data-tint="금"]'); wait_stage(page)
        page.click('.pick[data-kind="base"][data-id="base_horse_f"]'); wait_stage(page)
        # 점수 뱃지
        page.click('.score-btn[data-score="95"]'); wait_stage(page)
        g = page.evaluate("() => ({cls: document.querySelector('#pv-stage').className, crown: !!document.querySelector('#pv-stage .pv-crown svg'), chip: document.querySelector('#pv-stage .pv-chip.tl').innerText})")
        check('95점 → 샴페인 왕관·금테두리·대박', 'badge-gold' in g['cls'] and g['crown'] and '95점' in g['chip'] and '대박' in g['chip'], g)
        page.click('.score-btn[data-score="42"]'); wait_stage(page)
        c = page.evaluate("() => ({cls: document.querySelector('#pv-stage').className, cloud: !!document.querySelector('#pv-stage .pv-cloud svg'), chip: document.querySelector('#pv-stage .pv-chip.tl').innerText})")
        check('42점 → 비구름·차분한 톤·조심', 'badge-calm' in c['cls'] and c['cloud'] and '42점' in c['chip'] and '조심' in c['chip'], c)
        page.evaluate("() => { const r = document.querySelector('#score-range'); r.value = 91; r.dispatchEvent(new Event('input', {bubbles:true})); }")
        wait_stage(page)
        check('점수 슬라이더 91 → gold', 'badge-gold' in page.get_attribute('#pv-stage', 'class'))
        page.click('.score-btn[data-score="auto"]'); wait_stage(page)
        # 랜덤
        b4 = page.evaluate("() => { const s = window.__preview.state; return [s.bgId, s.baseId, s.outfitId, s.accId]; }")
        page.click('#btn-random'); wait_stage(page)
        af = page.evaluate("() => { const s = window.__preview.state; return [s.bgId, s.baseId, s.outfitId, s.accId]; }")
        check('랜덤 착장 변경', b4 != af, '%s → %s' % (b4, af))
        # 잠금
        page.click('#btn-lock'); wait_stage(page)
        lk = page.evaluate("() => ({cls: document.querySelector('#pv-stage').className, veil: !!document.querySelector('#pv-stage .lock-veil'), bubble: getComputedStyle(document.querySelector('#speech-bubble')).visibility})")
        check('잠금 미리보기 → 실루엣/블러 + 말풍선 숨김', 'is-locked' in lk['cls'] and lk['veil'] and lk['bubble'] == 'hidden', lk)
        page.click('#btn-save-png'); page.wait_for_timeout(250)
        check('잠금 상태 저장 차단 토스트', '잠금' in page.inner_text('#toast'), page.inner_text('#toast'))
        page.click('#btn-lock'); wait_stage(page)
        # 서랍 모드 seg (둘이 투샷 → 케미 열림 / 혼자)
        page.click('#mode-seg button[data-mode="duo"]'); wait_stage(page)
        md = page.evaluate("() => ({mode: window.__preview.state.mode, open: window.__preview.state.chemiOpen, panel: !document.querySelector('#chemi-panel').hidden, right: document.querySelectorAll('#pv-stage .pos.right img').length})")
        check('서랍 보기 모드: 둘이 투샷 → 케미 패널/투샷', md['mode'] == 'duo' and md['open'] and md['panel'] and md['right'] == 3, md)
        page.click('#mode-seg button[data-mode="single"]'); wait_stage(page)
        check('서랍 보기 모드: 혼자 보기 복귀', page.evaluate("() => window.__preview.state.mode === 'single' && !window.__preview.state.chemiOpen"))
        page.click('#deco-drawer > summary')  # 닫기
        page.wait_for_timeout(120)
        check('서랍 다시 닫힘', page.evaluate("() => !document.querySelector('#deco-drawer').hasAttribute('open')"))

        print('\n[12] 카드 저장 — PNG 1080×1350 / GIF 540×675 · 추천 행운 소품 각주')
        # 대표 상태 복원
        page.evaluate('''() => { const p = window.__preview; p.setState({mode:'single', tint:'금', baseId:'base_horse_f', bgId:'bg_01', outfitId:'outfit_01', accId:'acc_06', locked:false, scoreAuto:true, score:p.state.autoScore, tab:'total', worry:null, chemiOpen:false, bubbleText:''}); }''')
        wait_stage(page)
        cm = page.evaluate('''async () => { const m = await window.__preview.buildModel(); return { lucky: m.lucky, shareText: m.shareText, keys: Object.keys(m) }; }''')
        check('공유 모델: 추천 행운 소품 2개(대표=클로버) + 각주 이유 + 공유 텍스트 형식',
              len(cm['lucky']) == 2 and cm['lucky'][0]['label'] == '클로버' and '부족한 목' in cm['lucky'][0]['reason'] and cm['lucky'][1]['label'] == '새싹 화분' and
              cm['shareText'].endswith(' · 추천 행운 소품: 클로버 — 사주콘') and not any(k in cm['keys'] for k in ['name', 'birth', 'hour', 'minute', 'solar']),
              cm['shareText'])
        with page.expect_download(timeout=30000) as dl:
            page.click('#btn-save-png')
        d = dl.value
        card_png = str(OUT / 'preview_v21_card.png')
        d.save_as(card_png)
        dims = png_dims(card_png)
        check('PNG 카드 1080×1350 저장', dims == (1080, 1350) and os.path.getsize(card_png) > 30000, '%s · %dKB · %s' % (dims, os.path.getsize(card_png) // 1024, d.suggested_filename))
        # 카드 하단 여백(행운 소품 각주 영역)에 잉크가 있는지 픽셀 확인
        try:
            from PIL import Image
            im = Image.open(card_png).convert('RGB')
            crop = im.crop((80, 1150, 1000, 1215))
            px = crop.load(); nonbg = 0
            for yy in range(0, crop.height, 2):
                for xx in range(0, crop.width, 2):
                    r, g, b = px[xx, yy]
                    if r < 200 or g < 190: nonbg += 1
            check('PNG 하단 행운 소품 각주 렌더(잉크 픽셀 존재)', nonbg > 300, 'ink_px=%d' % nonbg)
        except Exception as e:
            check('PNG 하단 행운 소품 각주 렌더', False, str(e))
        with page.expect_download(timeout=120000) as dl2:
            page.click('#btn-save-gif')
        d2 = dl2.value
        card_gif = str(OUT / '_v2_card.gif')
        d2.save_as(card_gif)
        magic, gd = gif_dims(card_gif)
        check('GIF 움짤 540×675 · ≤3MB', gd == (540, 675) and os.path.getsize(card_gif) <= 3 * 1024 * 1024 and magic.startswith(b'GIF'), '%s %s %dKB' % (magic, gd, os.path.getsize(card_gif) // 1024))

        print('\n[13] 이미지 탭 공유 (폴백 → Web Share API)')
        clear_toast(page)
        with page.expect_download(timeout=30000) as dl3:
            page.click('#pv-stage')
        d3 = dl3.value
        d3.save_as(str(OUT / '_v2_share.png'))
        page.wait_for_timeout(350)
        clip = page.evaluate('navigator.clipboard.readText()')
        toast_txt = page.inner_text('#toast')
        check('무대 탭 → PNG 다운로드 + 한마디·추천 소품 클립보드 복사 + 토스트', d3.suggested_filename.endswith('.png') and clip.endswith(' — 사주콘') and '추천 행운 소품: 클로버' in clip and '한마디 복사됨' in toast_txt,
              '%s / clipboard="%s…" / toast="%s"' % (d3.suggested_filename, clip[:40], toast_txt))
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
        check('Web Share API: files:[PNG] + 한마디·추천 소품 텍스트(— 사주콘)', len(shared['files']) == 1 and shared['files'][0]['name'].endswith('.png') and shared['files'][0]['type'] == 'image/png' and shared['files'][0]['size'] > 30000 and
              '추천 행운 소품: 클로버' in shared['text'] and shared['text'].endswith(' — 사주콘'), shared['text'])
        check('Web Share 공유 텍스트 형식 "{한줄평} · 추천 행운 소품: {소품명} — 사주콘"', bool(re.match(r'^.+ · 추천 행운 소품: .+ — 사주콘$', shared['text'])), shared['text'])

        print('\n[14] 사람별 분기 확인 (1985-10-16 00:00 남 · 다른 사람)')
        page.click('#btn-back')
        fill_form(page, 1985, 10, 16, 0, 'M')
        cols2 = pillar_cols(page)
        check('1985-10-16 00:00 남 → 乙丑·丙戌·戊子·壬子', cols2 == ['乙丑', '丙戌', '戊子', '壬子'], cols2)
        s85 = page.inner_text('#saju-summary')
        check('1985 乙丑 → 청소띠 · 부족 오행: 금', '청소띠' in s85 and '乙丑년' in s85 and '부족 오행: 금' in s85, s85.replace('\n', ' '))
        r85 = page.evaluate('() => window.__preview.reading()')
        r90_prev = all_read
        check('사람마다 다른 풀이 (연애·금전·건강·직장 점수/문구 분기)',
              any(r85['tabs'][k]['score'] != r90_prev['tabs'][k]['score'] or r85['tabs'][k]['headline'] != r90_prev['tabs'][k]['headline'] for k in ['love', 'money', 'health', 'work']),
              {k: (r85['tabs'][k]['score'], r90_prev['tabs'][k]['score']) for k in ['love', 'money', 'health', 'work']})
        s85_luck = page.evaluate("() => Array.from(document.querySelectorAll('#lucky-row .lucky-item')).map(b => b.dataset.lucky)")
        check('1985 부족 오행(금)에 맞는 행운 소품으로 교체', len(s85_luck) == 3 and s85_luck[0] in ['acc_01', 'acc_02', 'acc_03', 'acc_04', 'acc_05'], s85_luck)

        print('\n[15] 스크린샷 (모바일 대표 장면)')
        page.click('#btn-back')
        page.evaluate('() => { try { localStorage.removeItem("sajucong_giftbox_v1"); } catch(e) {} }')
        page.reload(wait_until='load')
        page.wait_for_selector('html[data-preview-ready="1"]', timeout=15000)
        fill_form(page, 1990, 5, 15, 12, 'F')
        page.evaluate('''() => { const p = window.__preview; p.setState({mode:'single', tint:'금', baseId:'base_horse_f', bgId:'bg_01', outfitId:'outfit_01', accId:'acc_06', locked:false, scoreAuto:true, score:p.state.autoScore, tab:'total', worry:null, chemiOpen:false, bubbleText:''}); document.querySelector('#toast').classList.remove('show'); }''')
        wait_stage(page)
        page.evaluate('window.scrollTo(0, 0)')
        page.wait_for_timeout(350)
        page.screenshot(path=str(OUT / 'preview_v21_mobile_top.png'))
        check('preview_v21_mobile_top.png (786×1704)', png_dims(str(OUT / 'preview_v21_mobile_top.png')) == (786, 1704), png_dims(str(OUT / 'preview_v21_mobile_top.png')))

        # 스크롤 내린 사주 리포트: 5탭(공유 버튼 위) + 요약 칩 + 감정 카드 + 2×2가 한 장에 들어오도록 클립 캡처
        page.click('#saju-tabs .saju-tab[data-tab="love"]')
        page.wait_for_timeout(250)
        clip_info = page.evaluate('''() => {
            const tabs = document.querySelector('#saju-tabs').getBoundingClientRect();
            const rc = document.querySelector('#report-reading').getBoundingClientRect();
            return { y0: Math.max(0, tabs.top + window.scrollY - 16), y1: rc.bottom + window.scrollY + 20, w: document.documentElement.clientWidth };
        }''')
        page.screenshot(path=str(OUT / 'preview_v21_mobile_saju.png'), full_page=True,
                        clip={'x': 0, 'y': clip_info['y0'], 'width': clip_info['w'], 'height': clip_info['y1'] - clip_info['y0']})
        sdims = png_dims(str(OUT / 'preview_v21_mobile_saju.png'))
        check('preview_v21_mobile_saju.png (탭+감정 카드+2×2 포함 클립 · 786px @2x)', sdims[0] == 786 and sdims[1] > 1200, '%s / clip=%.0f~%.0f' % (sdims, clip_info['y0'], clip_info['y1']))
        # 같은 내용을 뷰포트(393×852)로 스크롤한 모습도 추가 QA 샷으로 저장
        page.evaluate('''() => {
            const tabs = document.querySelector('#saju-tabs');
            window.scrollTo(0, tabs.getBoundingClientRect().top + window.scrollY - 14);
        }''')
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / 'preview_v21_mobile_saju_view.png'))
        vis = page.evaluate('''() => {
            const inView = sel => { const r = document.querySelector(sel).getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; };
            return { tabs: inView('#saju-tabs'), grid: inView('#saju-grid') };
        }''')
        check('뷰포트(393×852)에서 탭·2×2 노출', vis['tabs'] and vis['grid'], vis)
        # 행운 소품 + 봉인 함 뷰포트 샷(추가 QA)
        page.evaluate('''() => { const r = document.querySelector('#lucky-section').getBoundingClientRect(); window.scrollTo(0, r.top + window.scrollY - 46); }''')
        page.wait_for_timeout(250)
        page.screenshot(path=str(OUT / 'preview_v21_mobile_lucky.png'))

        # 콘솔 에러 최종
        check('콘솔/페이지 에러 0 · 4xx/5xx 0 (모바일)', len(console_errors) == 0 and len(bad_resp) == 0, {'errors': console_errors[:3], 'bad': bad_resp[:3]})
        ctx.close()

        # ---------- 데스크톱 1280×900 ----------
        print('\n[16] 데스크톱 1280×900 — 2단 레이아웃')
        dctx = browser.new_context(viewport={'width': 1280, 'height': 900}, device_scale_factor=1,
                                   locale='ko-KR', timezone_id='Asia/Seoul', reduced_motion='no-preference')
        dpage = dctx.new_page()
        derr, dbad = [], []
        dpage.on('console', lambda m: derr.append(m.text) if m.type == 'error' else None)
        dpage.on('pageerror', lambda e: derr.append('pageerror: ' + str(e)))
        dpage.on('response', lambda r: dbad.append('%d %s' % (r.status, r.url)) if r.status >= 400 else None)
        dpage.goto(base, wait_until='load')
        dpage.wait_for_selector('html[data-preview-ready="1"]', timeout=15000)
        fill_form(dpage, 1990, 5, 15, 12, 'F')
        dcols = pillar_cols(dpage)
        check('데스크톱 4기둥 庚午·辛巳·庚辰·壬午', dcols == ['庚午', '辛巳', '庚辰', '壬午'], dcols)
        two = dpage.evaluate('''() => {
            const l = document.querySelector('.pv-left').getBoundingClientRect();
            const r = document.querySelector('.pv-right').getBoundingClientRect();
            return { sideBySide: l.right <= r.left + 1 && Math.abs(l.top - r.top) < 40, left: [Math.round(l.left), Math.round(l.right)], right: [Math.round(r.left), Math.round(r.right)] };
        }''')
        check('데스크톱 2단 (좌: 무대 / 우: 감정 리포트)', two['sideBySide'], two)
        dtabs = dpage.locator('#saju-tabs .saju-tab').count()
        dgrid = dpage.locator('#saju-grid .mini-cell').count()
        dluck = dpage.locator('#lucky-row .lucky-item').count()
        check('데스크톱: 5탭 · 2×2 · 행운 소품 3', dtabs == 5 and dgrid == 4 and dluck == 3, '%d/%d/%d' % (dtabs, dgrid, dluck))
        dgeo = dpage.evaluate('''() => {
            const tabs = document.querySelector('#saju-tabs');
            const tb = tabs.getBoundingClientRect(), rc = document.querySelector('#report-reading').getBoundingClientRect(), card = document.querySelector('#reading-card').getBoundingClientRect(), right = document.querySelector('.pv-right').getBoundingClientRect();
            const cs = getComputedStyle(document.querySelector('.rc-line'));
            return { parent: tabs.parentElement.id, tabsTop: tb.top, tabsBottom: tb.bottom, readingTop: rc.top, cardTop: card.top, rightLeft: right.left, tabsLeft: tb.left,
                     slotHidden: getComputedStyle(document.querySelector('#pv-tabs-slot')).display === 'none', tabsCount: document.querySelectorAll('#saju-tabs').length,
                     rcLine: parseFloat(cs.fontSize), rcHeadline: parseFloat(getComputedStyle(document.querySelector('.rc-headline')).fontSize),
                     tabFs: parseFloat(getComputedStyle(document.querySelector('.saju-tab')).fontSize), docW: document.documentElement.scrollWidth };
        }''')
        check('데스크톱: 탭은 우측 감정 카드 위 1개만(중복 없음) · 감정 카드 글씨 확대 유지',
              dgeo['parent'] == 'report-reading' and dgeo['tabsCount'] == 1 and dgeo['slotHidden'] and dgeo['tabsLeft'] >= dgeo['rightLeft'] - 1 and dgeo['tabsBottom'] <= dgeo['cardTop'] + 1 and
              dgeo['rcLine'] >= 16 and dgeo['rcHeadline'] >= 22 and dgeo['tabFs'] >= 14.5 and dgeo['docW'] <= 1280, dgeo)
        dpage.evaluate('window.scrollTo(0, 0)')
        dpage.wait_for_timeout(400)
        dpage.screenshot(path=str(OUT / 'preview_v21_desktop.png'))
        check('preview_v21_desktop.png (1280×900)', png_dims(str(OUT / 'preview_v21_desktop.png')) == (1280, 900), png_dims(str(OUT / 'preview_v21_desktop.png')))
        # 뷰포트를 좁혔다 넓혔다 해도 5탭이 한 번에 하나만 올바른 자리에 있는지 (matchMedia 이동)
        dpage.set_viewport_size({'width': 393, 'height': 852})
        dpage.wait_for_timeout(300)
        mv = dpage.evaluate('''() => {
            const tabs = document.querySelector('#saju-tabs'), tb = tabs.getBoundingClientRect(), ac = document.querySelector('.pv-actions').getBoundingClientRect(), st = document.querySelector('#pv-stage').getBoundingClientRect();
            return { parent: tabs.parentElement.id, count: document.querySelectorAll('#saju-tabs').length, stageBottom: st.bottom, tabsTop: tb.top, tabsBottom: tb.bottom, shareTop: ac.top, docW: document.documentElement.scrollWidth };
        }''')
        check('리사이즈(모바일 축소) 시 5탭이 무대 아래·공유 위로 자동 이동 (1개만 · 넘침 0)',
              mv['parent'] == 'pv-tabs-slot' and mv['count'] == 1 and mv['stageBottom'] <= mv['tabsTop'] and mv['tabsBottom'] < mv['shareTop'] and mv['docW'] <= 393, mv)
        dpage.set_viewport_size({'width': 1280, 'height': 900})
        dpage.wait_for_timeout(300)
        mv2 = dpage.evaluate("() => ({parent: document.querySelector('#saju-tabs').parentElement.id, count: document.querySelectorAll('#saju-tabs').length})")
        check('다시 데스크톱으로 넓히면 5탭이 감정 카드 위로 복귀 (중복 없음)', mv2['parent'] == 'report-reading' and mv2['count'] == 1, mv2)
        check('콘솔/페이지 에러 0 · 4xx/5xx 0 (데스크톱)', len(derr) == 0 and len(dbad) == 0, {'errors': derr[:3], 'bad': dbad[:3]})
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
