# 사주콘 (SAJUCON) · 내 사주 이모티콘 — LIVE PREVIEW

「사주콘 (SAJUCON)」 실제 운영 화면 기반 라이브 웹 프리뷰입니다.
(구 서비스명 「사주뭉 (SAJUMUNG)」 → 프리뷰 브랜드명 「사주콘 (SAJUCON)」 반영)

- **라이브 URL**: https://warkandj-source.github.io/sajumung-preview/
- 로그인·결제·LLM 심층 풀이는 키/계약 후 연결되며, 이 프리뷰는 **브라우저에서만** 계산합니다.
- 입력한 생년월일시는 서버로 전송·저장하지 않으며, 공유 카드에는 생년월일·이름·시간이 들어가지 않습니다.

## 이 프리뷰에 들어 있는 것

1. **실제 만세력 계산** — `saju-mvp` 프론트(`js/saju-core.js`, `js/korean-lunar*.js`, `js/saju-texts.js`, `js/daily.js`, `vendor/lunar.js`) 그대로 사용해 4기둥·오행·2027 정미년 키워드 계산
2. **69장 실제 PNG 4단 레이어** — `assets/sajumung/` (`bg` 10 · `base` 24 · `outfit` 15 · `acc` 20) + `manifest.json`, CSS `bob` / `sparkle` / `sway` 라이브 애니메이션
3. **직접 갈아입히기 패널** — bg 10 · base 24 · outfit 15 · acc 20 자유 선택, 랜덤 착장, 잠금 프리뷰(실루엣/블러) 토글
4. **연주 천간 오행색 5색** — 60갑자 연주 천간(청 木 · 적 火 · 황 土 · 백 金 · 흑 水) 자동 매칭 + `원본` 포함 6버튼 토글.
   Canvas 픽셀 틴트로 `#5B4A3F` 외곽선·연분홍 볼터치·흰 눈 하이라이트는 보존하고 털 영역만 파스텔 오행색으로 틴트.
   카드·상단 배지에 `청소띠` / `적말띠` / `백말띠` 등 60갑자 별칭 표시.
5. **둘이 투샷 모드** — 같은 배경 위에 내 동물(왼쪽) + 상대 동물(오른쪽, 띠/성별/천간색 선택) 나란히 배치, PNG/GIF 저장
6. **오늘 운세 점수 뱃지·스티커** — 점수 버튼(자동/95 대박/75 무난/42 조심) + 슬라이더.
   90점 이상: 황금 왕관 SVG + 반짝 금테두리 / 50점 이하: 비구름·반창고 SVG + 차분한 톤 (코드/SVG 오버레이, 추가 PNG 0)
7. **카드 저장** — PNG 1080×1350 · GIF 540×675 (`vendor/gifenc.js`, MIT, 외부 CDN 0)
8. **이미지 탭 → 이미지+한줄평 공유** — 무대·카드 탭 또는 `이미지+한줄평 공유` 버튼 → 1080×1350 PNG Blob →
   `navigator.canShare({files})` 지원 기기(모바일)는 `navigator.share({files:[file], text:'한줄평 — 사주콘'})`,
   미지원 브라우저는 PNG 자동 다운로드 + 한줄평 클립보드 복사 + 토스트

## 검증

`python3 verify_preview.py` (Playwright Chromium, 모바일 393×852 / 데스크톱 1280×900) — 38/38 PASS, 콘솔 에러 0건.
