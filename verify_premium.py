#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify_premium.py — 사주콘 고민형 정밀 감정서 라인업 (v3 PREMIUM) 검증
  - 로컬: 저장소 폴더를 내장 HTTP 서버로 띄워 모바일 390×844 @2x 로 검증 · 스크린샷
  - 라이브: --live 옵션 → https://warkandj-source.github.io/sajumung-preview/
  - 검증 항목: 상품 그리드 8종(가격·인기/19+ 뱃지) · 속궁합 19+ 모달 · 연령 확인 로직 ·
    첫 줄 공개 + 블러 본문 + 맛보기 말풍선 · 데모 결제 모달 · 공유 티저 카드(본문/개인정보 비노출) ·
    8종 빌드 · 2027 12절월 표 · 기존 5탭/투샷/공유 무손상 · 콘솔 에러 0 · 가로 넘침 0
  스크린샷: /workspace/work/sajucon-premium-*.png
실행:
  PATH=/workspace/tmp/node/bin:$PATH python3 verify_premium.py          # 로컬
  PATH=/workspace/tmp/node/bin:$PATH python3 verify_premium.py --live   # 라이브
"""
import os, sys, json, threading, functools, http.server
from pathlib import Path

HERE = Path(__file__).resolve().parent
SHOT_DIR = Path(os.environ.get('SAJUCON_SHOT_DIR', str(HERE.parent.parent)))
LIVE = 'https://warkandj-source.github.io/sajumung-preview/'

_SYSROOT = '/workspace/tmp/sysroot/usr/lib/x86_64-linux-gnu'
if os.path.isdir(_SYSROOT):
    os.environ['LD_LIBRARY_PATH'] = _SYSROOT + (':' + os.environ['LD_LIBRARY_PATH'] if os.environ.get('LD_LIBRARY_PATH') else '')

from playwright.sync_api import sync_playwright

RESULTS = []
def check(name, ok, detail=''):
    RESULTS.append((name, bool(ok), detail))
    print(('  PASS  ' if ok else '  FAIL  ') + name + ((' — ' + str(detail)) if detail else ''))

def start_local():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(HERE))
    class Quiet(http.server.ThreadingHTTPServer):
        daemon_threads = True
    srv = Quiet(('127.0.0.1', 8131), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

def wait_stage(page):
    page.wait_for_function('''() => {
        const imgs = Array.from(document.querySelectorAll('#pv-stage img'));
        return imgs.length >= 3 && imgs.every(i => i.complete && i.naturalWidth === 900 && i.naturalHeight === 1200);
    }''', timeout=25000)
    page.wait_for_timeout(200)

def submit(page, name='두두', year=1990, month=5, day=15, hour=12, gender='M'):
    page.fill('#name', name)
    page.click('#gender-seg button[data-value="%s"]' % gender)
    page.select_option('#birth-year', str(year))
    page.select_option('#birth-month', str(month))
    page.select_option('#birth-day', str(day))
    page.select_option('#birth-hour', str(hour))
    page.select_option('#birth-minute', '0')
    page.click('#btn-submit')
    page.wait_for_selector('#screen-result:not([hidden])')
    wait_stage(page)
    page.wait_for_function("document.querySelectorAll('#premium-grid .premium-card').length === 8", timeout=10000)

def detail_data(page):
    return page.evaluate('() => window.__preview.premium()')

def main():
    live = '--live' in sys.argv
    base = LIVE if live else 'http://127.0.0.1:8131/'
    srv = None if live else start_local()
    SHOT_DIR.mkdir(parents=True, exist_ok=True)
    print('\n[PREMIUM] 대상: ' + base)

    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  locale='ko-KR', timezone_id='Asia/Seoul', reduced_motion='no-preference',
                                  permissions=['clipboard-read', 'clipboard-write'], accept_downloads=True)
        page = ctx.new_page()
        errors, bad = [], []
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.on('requestfailed', lambda r: errors.append('requestfailed: ' + r.url))
        page.on('response', lambda r: bad.append('%d %s' % (r.status, r.url)) if r.status >= 400 else None)

        resp = page.goto(base, wait_until='load')
        check('HTTP 200', resp is not None and resp.status == 200, resp.status if resp else 'no response')
        page.wait_for_function("document.documentElement.getAttribute('data-preview-ready') === '1'", timeout=15000)
        # 검수 스크린샷 전용: 요소 캡처 시 상단 고정 배너가 겹치지 않게 숨긴다(레이아웃 영향 없음)
        page.add_style_tag(content='#preview-banner{visibility:hidden !important}')
        submit(page)

        # ---------- 1. 상품 그리드 ----------
        cards = page.eval_on_selector_all('#premium-grid .premium-card', '''els => els.map(e => ({
            id: e.getAttribute('data-premium'), name: e.querySelector('.pc-name').textContent,
            price: e.querySelector('.pc-price').textContent, badges: Array.from(e.querySelectorAll('.pc-badge')).map(b => b.textContent),
            adult: e.classList.contains('is-adult')
        }))''')
        check('상품 카드 8종', len(cards) == 8, len(cards))
        names = [c['name'] for c in cards]
        expect_names = ['썸의 온도', '재회의 문장', '속궁합 지도', '이직 타이밍', '돈의 문', '결혼의 시선', '번아웃의 쉼표', '2027 정미년 정밀 감정서']
        check('상품 이름 8종 일치', names == expect_names, ' / '.join(names))
        prices = {p: sum(1 for c in cards if c['price'] == p) for p in ['4,900원', '6,900원', '9,900원']}
        check('가격 3단(4,900·6,900·9,900)', prices == {'4,900원': 2, '6,900원': 3, '9,900원': 3}, str(prices))
        adult_cards = [c for c in cards if c['adult']]
        check('19+ 카드 1종 · 19+ 뱃지 표시', len(adult_cards) == 1 and adult_cards[0]['id'] == 'sokgung' and '19+' in adult_cards[0]['badges'], str(adult_cards))
        check('인기 뱃지 3종', sum(1 for c in cards if '인기' in c['badges']) == 3)
        check('신규 뱃지 1종(2027)', sum(1 for c in cards if '신규' in c['badges']) == 1)
        check('그리드 가로 넘침 0', page.evaluate('() => document.documentElement.scrollWidth <= window.innerWidth'), page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]'))
        grid_shot = SHOT_DIR / 'sajucon-premium-grid-390.png'
        page.eval_on_selector('#premium-section', "e => e.scrollIntoView({block:'start'})")
        page.wait_for_timeout(250)
        page.locator('#premium-section').screenshot(path=str(grid_shot))
        check('스크린샷 · 상품 그리드', grid_shot.exists() and grid_shot.stat().st_size > 30000, str(grid_shot))

        # ---------- 2. 속궁합 19+ 모달 ----------
        page.click('[data-premium="sokgung"]')
        page.wait_for_selector('#age-modal:not([hidden])')
        age_txt = page.inner_text('#age-modal .pv-modal-sheet')
        check('19+ 모달 열림 · 성인 전용 안내', '성인 전용' in age_txt and '만 19세 이상' in age_txt and '19+' in age_txt)
        check('19+ 모달 · 성향·표현·리듬·소통·배려 중심 해설 명시', all(k in age_txt for k in ['성향', '표현', '리듬', '소통', '배려']))
        check('19+ 모달 · 확인/닫기 버튼', page.is_visible('#btn-age-confirm') and page.is_visible('#btn-age-cancel'))
        check('연령 확인 전에는 상세 비노출', page.evaluate("() => document.querySelector('#premium-detail').hidden === true"))
        check('모달 열림 중 가로 넘침 0', page.evaluate('() => document.documentElement.scrollWidth <= window.innerWidth'))
        age_shot = SHOT_DIR / 'sajucon-premium-age-modal-390.png'
        page.screenshot(path=str(age_shot))
        check('스크린샷 · 19+ 모달', age_shot.exists() and age_shot.stat().st_size > 20000, str(age_shot))

        page.click('#btn-age-cancel')
        page.wait_for_function("() => document.querySelector('#age-modal').hidden === true")
        check('만 19세 미만 닫기 → 상세 안 열림', page.evaluate("() => document.querySelector('#premium-detail').hidden === true && window.__preview.state.ageVerified === false && window.__preview.state.premium === null"))

        # ---------- 3. 연령 확인 → 속궁합 상세(잠금·블러·첫 줄) ----------
        page.click('[data-premium="sokgung"]')
        page.wait_for_selector('#age-modal:not([hidden])')
        page.click('#btn-age-confirm')
        page.wait_for_selector('#premium-detail:not([hidden])')
        check('연령 확인 후 상세 열림 · 성인 전용 클래스', page.evaluate("() => document.querySelector('#premium-detail').classList.contains('is-adult') && window.__preview.state.ageVerified === true"))
        check('상세 성인 안내 배너', page.is_visible('.pd-adult-note') and '만 19세 이상 확인 완료' in page.inner_text('.pd-adult-note'))
        tabs = page.eval_on_selector_all('.pr-tab', 'els => els.map(e => e.textContent)')
        check('속궁합 5탭', tabs == ['속 성향', '표현 방식', '리듬', '소통·서운함', '배려 팁'], str(tabs))
        d = detail_data(page)
        check('속궁합 데이터 · 5탭 · 문단 구성', d and len(d['tabs']) == 5 and all(len(t['body']) >= 2 for t in d['tabs']))
        check('첫 줄 공개 (블러 아님)', page.evaluate("() => getComputedStyle(document.querySelector('.pr-first')).filter === 'none'") and len(page.inner_text('.pr-first')) > 20)
        check('본문 블러(blur) · aria-hidden · 잠금 상태', page.evaluate("""() => {
            const b = document.querySelector('.pr-blur-text');
            const f = getComputedStyle(b).filter || getComputedStyle(b).webkitFilter || '';
            return f.indexOf('blur') >= 0 && b.getAttribute('aria-hidden') === 'true' && document.querySelector('#pr-card').getAttribute('data-locked') === '1';
        }"""))
        check('잠긴 본문 문단 수 표시', '본문 3문단' in page.inner_text('.pr-lock-head'))
        check('결제 버튼에 가격 표시', '9,900원' in page.inner_text('#btn-premium-buy'), page.inner_text('#btn-premium-buy'))
        check('상세 가로 넘침 0', page.evaluate('() => document.documentElement.scrollWidth <= window.innerWidth'))
        check('상품 탭 5개 모두 한 화면에 노출', page.evaluate("() => Array.from(document.querySelectorAll('.pr-tab')).every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1; })"))
        locked_shot = SHOT_DIR / 'sajucon-premium-locked-sokgung-390.png'
        page.wait_for_timeout(2800)  # 연령 확인 토스트가 사라진 뒤 캡처
        page.locator('#premium-detail').screenshot(path=str(locked_shot))
        check('스크린샷 · 잠금 상태(속궁합)', locked_shot.exists() and locked_shot.stat().st_size > 30000, str(locked_shot))

        # 맛보기 말풍선
        page.click('.pr-blur-zone')
        page.wait_for_selector('.pr-teaser')
        teaser_txt = page.inner_text('.pr-teaser')
        check('잠긴 본문 클릭 → 맛보기 말풍선', d['tabs'][0]['teaser'] in teaser_txt, teaser_txt[:40])
        bubble_shot = SHOT_DIR / 'sajucon-premium-teaser-bubble-390.png'
        page.locator('#premium-detail').screenshot(path=str(bubble_shot))
        check('스크린샷 · 맛보기 말풍선', bubble_shot.exists() and bubble_shot.stat().st_size > 30000, str(bubble_shot))

        # 탭 전환
        page.click('.pr-tab[data-pr-tab="2"]')
        page.wait_for_function("() => document.querySelector('#pr-card').getAttribute('data-pr-tab') === '2'")
        d2 = detail_data(page)
        check('탭 전환 → 리듬 장 표시', page.inner_text('.pr-title') == '리듬' and page.is_hidden('.pr-teaser'))

        # ---------- 4. 공유 티저 카드 ----------
        page.click('#btn-premium-share')
        page.wait_for_selector('#teaser-modal:not([hidden])')
        tc = page.inner_text('#teaser-card')
        check('티저 카드 · 19+ 표시', '19+' in tc)
        check('티저 카드 · 상품명·티저 문구', '속궁합 지도' in tc and d['teaser'] in tc)
        body_probe = d['tabs'][0]['body'][0][:24]
        check('티저 카드 · 본문 비노출', body_probe not in tc and d['tabs'][1]['firstLine'][:20] not in tc)
        check('티저 카드 · 개인정보(이름·생년월일) 비노출', '두두' not in tc and '1990' not in tc and '05-15' not in tc)
        check('티저 카드 · 19+ 배지 클래스', page.evaluate("() => document.querySelector('#teaser-card .tc-badge').classList.contains('is-19')"))
        check('티저 모달 가로 넘침 0', page.evaluate('() => document.documentElement.scrollWidth <= window.innerWidth'))
        teaser_shot = SHOT_DIR / 'sajucon-premium-share-teaser-390.png'
        page.locator('#teaser-modal .pv-modal-sheet').screenshot(path=str(teaser_shot))
        check('스크린샷 · 공유 티저', teaser_shot.exists() and teaser_shot.stat().st_size > 30000, str(teaser_shot))

        page.click('#btn-teaser-share')
        page.wait_for_timeout(350)
        try:
            clip = page.evaluate('() => navigator.clipboard.readText()')
        except Exception:
            clip = ''
        toast_txt = page.inner_text('#toast')
        share_txt = clip or toast_txt
        check('티저 문구 공유(공유 시트/복사) · 19+ 포함', ('속궁합 지도' in share_txt and '19+' in share_txt and '사주콘' in share_txt), share_txt[:80])
        page.click('#btn-teaser-close')
        page.wait_for_function("() => document.querySelector('#teaser-modal').hidden === true")

        # ---------- 5. 데모 결제 모달 ----------
        page.click('#btn-premium-buy')
        page.wait_for_selector('#pay-modal:not([hidden])')
        pay_txt = page.inner_text('#pay-modal-sheet')
        check('데모 결제 모달 · 준비 중 안내', '결제 준비 중' in pay_txt and '결제가 연결되지 않았습니다' in pay_txt)
        check('데모 결제 모달 · 상품·가격·19+ 확인', '속궁합 지도' in pay_txt and '9,900원' in pay_txt and '만 19세 이상 확인 완료' in pay_txt)
        pay_shot = SHOT_DIR / 'sajucon-premium-pay-demo-390.png'
        page.locator('#pay-modal .pv-modal-sheet').screenshot(path=str(pay_shot))
        check('스크린샷 · 데모 결제 모달', pay_shot.exists() and pay_shot.stat().st_size > 20000, str(pay_shot))
        page.click('#btn-pay-close')
        page.wait_for_function("() => document.querySelector('#pay-modal').hidden === true")

        # ---------- 6. 비성인 상품(재회의 문장) ----------
        page.click('[data-premium="jaehoe"]')
        page.wait_for_function("() => window.__preview.state.premium === 'jaehoe'")
        check('비성인 상품은 19+ 모달 없이 열림', page.evaluate("() => document.querySelector('#age-modal').hidden === true && !document.querySelector('#premium-detail').classList.contains('is-adult')"))
        dj = detail_data(page)
        check('재회의 문장 4탭', [t['tab'] for t in dj['tabs']] == ['지금 그 사람의 마음', '재회 가능성', '연락이 닿는 시점', '다시 만나면 갈리는 길'])
        page.click('#btn-premium-share')
        page.wait_for_selector('#teaser-modal:not([hidden])')
        check('비성인 티저 카드 · 19+ 없음', '19+' not in page.inner_text('#teaser-card') and '재회의 문장' in page.inner_text('#teaser-card'))
        page.click('#btn-teaser-close')

        # 상대 띠 변경 → 문장 갱신
        before = page.inner_text('.pd-inputs')
        page.select_option('[data-premium-partner="zodiac"]', 'rat')
        page.wait_for_function("() => window.__preview.premium().inputs.join('|').indexOf('쥐띠') >= 0")
        after = page.inner_text('.pd-inputs')
        check('상대 띠 변경 → 입력 칩·문장 갱신', before != after and '쥐띠' in after, after.replace('\n', ' '))

        # ---------- 7. 8종 빌드 + 12절월 표 ----------
        all_ok = True
        detail_ok = {}
        for pid in ['ssum', 'jaehoe', 'sokgung', 'ijik', 'don', 'gyeolhon', 'burnout', 'y2027']:
            page.click('[data-premium="%s"]' % pid)
            if pid == 'sokgung':
                page.wait_for_function("() => window.__preview.state.premium === 'sokgung'")
            page.wait_for_function("(id) => window.__preview.premium() && window.__preview.premium().id === id", arg=pid)
            dd = detail_data(page)
            ok = bool(dd) and all(
                t['headline'] and t['firstLine'] and t['teaser'] and len(t['body']) >= 2 and 20 <= t['score'] <= 97
                for t in dd['tabs'])
            detail_ok[pid] = '%d탭' % len(dd['tabs'])
            if not ok: all_ok = False
        check('8종 모두 빌드 · 탭마다 점수·한줄평·첫 줄·본문·티저', all_ok, json.dumps(detail_ok, ensure_ascii=False))

        page.click('[data-premium="ijik"]')
        page.wait_for_function("() => window.__preview.premium() && window.__preview.premium().id === 'ijik'")
        page.click('.pr-tab[data-pr-tab="1"]')
        page.wait_for_selector('.pr-months .pr-month')
        check('이직 타이밍 · 2027 12절월 달력 12행', page.eval_on_selector_all('.pr-months .pr-month', 'els => els.length') == 12)
        page.click('[data-premium="y2027"]')
        page.wait_for_function("() => window.__preview.premium() && window.__preview.premium().id === 'y2027'")
        check('2027 정밀 5탭', len(detail_data(page)['tabs']) == 5)
        page.click('[data-premium="don"]')
        page.wait_for_function("() => window.__preview.premium() && window.__preview.premium().id === 'don'")
        page.click('.pr-tab[data-pr-tab="2"]')
        page.wait_for_selector('.pr-months .pr-month')
        check('돈의 문 · 2027 12절월 달력 12행', page.eval_on_selector_all('.pr-months .pr-month', 'els => els.length') == 12)

        # ---------- 8. 19+ 문구 기준(비선정적) ----------
        page.click('[data-premium="sokgung"]')
        page.wait_for_function("() => window.__preview.premium() && window.__preview.premium().id === 'sokgung'")
        sk = detail_data(page)
        sk_text = json.dumps(sk, ensure_ascii=False)
        banned = ['섹스', '야한', '음란', '성기', '체위', '오르가즘', '신음', '노출', '가슴', '야동']
        found_banned = [w for w in banned if w in sk_text]
        need = ['성향', '표현', '리듬', '소통', '서운', '배려']
        found_need = [w for w in need if w in sk_text]
        check('속궁합 문구 · 금지 표현 0', not found_banned, str(found_banned))
        check('속궁합 문구 · 필수 키워드 포함', len(found_need) == len(need), str(found_need))
        check('속궁합 성인 고지 문구', '만 19세 이상' in sk_text and '선정적' in sk_text)

        # ---------- 9. 기존 5탭·케미·공유 무손상 ----------
        page.click('#btn-premium-close')
        page.wait_for_function("() => document.querySelector('#premium-detail').hidden === true")
        page.click('#saju-tabs .saju-tab[data-tab="love"]')
        check('기존 5탭 감정서 전환 정상', page.eval_on_selector('#reading-card', 'e => e.getAttribute("data-tab")') == 'love')
        page.click('.mini-cell[data-mini="money"]')
        check('기존 2×2 요약 정상', page.eval_on_selector('#reading-card', 'e => e.getAttribute("data-tab")') == 'money')
        page.click('.worry-btn[data-worry="contact"]')
        check('기존 핵심 질의 4선 정상', page.is_visible('#worry-answer'))
        check('기존 행운 소품 ≤3 정상', 1 <= page.eval_on_selector_all('#lucky-row .lucky-item', 'els => els.length') <= 3)
        check('기존 공유 버튼 존재', page.is_visible('#btn-share-img') and page.is_visible('#btn-save-png') and page.is_visible('#btn-save-gif'))
        page.click('#btn-chemi-open')
        page.wait_for_selector('#chemi-panel:not([hidden])')
        check('기존 인연 케미(투샷) 정상', page.eval_on_selector_all('#chemi-result .chemi-line', 'els => els.length') >= 2)
        page.click('#btn-chemi-close')
        check('전체 가로 넘침 0', page.evaluate('() => document.documentElement.scrollWidth <= window.innerWidth'), page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]'))

        # 새 생년월일 제출 → 상세 초기화
        page.click('#btn-back')
        page.wait_for_selector('#screen-input:not([hidden])')
        submit(page, year=1985, month=10, day=16, hour=8, gender='F')
        check('새 사주 제출 → 상세 초기화·그리드 유지', page.evaluate("() => document.querySelector('#premium-detail').hidden === true && document.querySelectorAll('#premium-grid .premium-card').length === 8"))
        check('다른 사주에서도 열림(여 · 1985)', (lambda: (page.click('[data-premium="ssum"]'), page.wait_for_selector('#premium-detail:not([hidden])'), True)[2])())

        check('콘솔·페이지 에러 0', len(errors) == 0, str(errors[:3]))
        check('4xx/5xx 응답 0', len(bad) == 0, str(bad[:3]))

        browser.close()

    if srv:
        srv.shutdown()

    passed = sum(1 for _, ok, _ in RESULTS if ok)
    print('\n결과: %d/%d PASS' % (passed, len(RESULTS)))
    if passed != len(RESULTS):
        sys.exit(1)

if __name__ == '__main__':
    main()
