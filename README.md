# 생활계산기 — 0원 생활 계산기·변환기 웹도구 8종

서버비 0원, API 요금 0원, 회원가입·개인정보 수집 없이 동작하는 **정적 웹사이트**입니다.
모든 계산과 파일 변환은 브라우저(클라이언트) 안에서만 처리되며, 파일은 서버로 전송되지 않습니다.

- 제작일: 2026-12-11
- 상태: **GitHub Pages 공개 배포 완료** — https://ojsubtitle.com/

## 1. 구성

| 도구 | 페이지 | 처리 방식 |
|---|---|---|
| 연봉 실수령액 계산기 (2026년 4대보험·소득세) | `tools/salary.html` | 순수 JS (2026년 요율·간이세액표 방식, 서버 없음) |
| 일반 계산기 (사칙연산·퍼센트·기록) | `tools/calc.html` | 순수 JS (직접 구현한 수식 파서, eval 미사용) |
| 평수 ↔ ㎡ ↔ ft² 변환기 | `tools/area.html` | 순수 JS |
| 날짜 · D-day · 일수 계산기 | `tools/date.html` | 순수 JS (윤년 자동) |
| 글자수 · 바이트 · 원고지 | `tools/text.html` | 순수 JS (UTF-8 정확, EUC-KR 추정) |
| 이미지 변환 · 압축 | `tools/image.html` | Canvas API (JPG/PNG/WebP, 품질·리사이즈) |
| PDF 합치기 · 페이지 추출 | `tools/pdf.html` | pdf-lib 1.17.1 로컬 내장 |
| 팀 나누기 · 랜덤 추첨 | `tools/team.html` | crypto.getRandomValues + 피셔–예이츠 |

부가 페이지: `index.html`(허브), `guides/`(활용 가이드 3편), `about.html`(소개), `privacy.html`(개인정보처리방침),
`404.html`, `robots.txt`, `sitemap.xml`.

### 활용 가이드 3편

| 가이드 | 페이지 | 연결 도구 |
|---|---|---|
| 아파트 평수·전용 84㎡·공급면적 계산법 | `guides/area-pyeong-guide.html` | 평수 변환기 |
| 자기소개서·블로그 글자수·바이트·원고지 기준 | `guides/text-count-guide.html` | 글자수 세기 |
| 이미지 압축과 JPG·PNG·WebP 차이 | `guides/image-compress-guide.html` | 이미지 변환·압축 |

```
utility_tools_hub/
├── index.html                 # 허브(홈) + 가이드 섹션
├── about.html                 # 소개
├── privacy.html               # 개인정보처리방침 (AdSense 쿠키 안내 포함)
├── 404.html
├── robots.txt                 # Sitemap 주소 포함
├── sitemap.xml                # 공개 12페이지
├── guides/                    # 활용 가이드 3편 (평수·글자수·이미지)
├── tools/                     # 도구 8종 페이지 (salary.html 포함)
├── assets/
│   ├── styles.css             # 공통 디자인(다크 모드 대응, 반응형)
│   ├── core.js                # 순수 계산 로직 (브라우저 + 테스트 공용)
│   ├── ui.js                  # 토스트·복사·다운로드·탭
│   ├── favicon.svg
│   └── tools/                 # 도구별 UI 스크립트 (calc.js·salary.js 포함)
├── vendor/
│   ├── pdf-lib.min.js         # MIT, 로컬 내장 (CDN 의존 없음)
│   └── pdf-lib.LICENSE.md
├── tests/
│   ├── test.html              # 계산 로직 단위 테스트 67개
│   ├── pdf-test.html          # PDF 합치기·추출 실제 동작 테스트 5개
│   ├── check_site.py          # HTTP 200·SEO·링크 점검
│   ├── run_core_tests.py      # core.js 단위 테스트 (QuickJS, node 없이 실행)
│   └── ui_check.py            # Playwright 실제 브라우저 기능·모바일 검증(102개)
└── screenshots/               # 데스크톱·모바일 화면 캡처
```

## 2. 로컬에서 보기

```bash
cd work/utility_tools_hub
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080/
```

`index.html`을 파일로 직접 열어도 대부분 동작하지만, PDF·클립보드 등 일부 기능은
`http://`로 열 때 가장 안정적입니다.

## 3. 검증 결과 (2026-12-11)

```bash
python3 tests/check_site.py     # 17페이지 · 14자산 200 OK, 깨진 링크 0, SEO 태그 통과
python3 tests/run_core_tests.py # core.js·salary.js 단위 테스트 27/27 통과 (QuickJS)
python3 tests/ui_check.py       # 102/102 통과 (Chromium)
```

- 단위 테스트: **67/67 통과** — 평수 환산, 윤년·평일 수, D-day, 글자수·바이트, 팀 분배, PDF 범위 파싱,
  일반 계산기 수식 파서(사칙연산 우선순위·괄호·퍼센트·오류 검출)·퍼센트 계산(할인·비율·증감률),
  연봉 실수령액(2026년 4대보험 상·하한, 근로소득공제·세율·근로소득세액공제, 식대·부양가족·자녀·원천징수 비율, 29행 구간표)
- PDF 테스트: **5/5 통과** — 2쪽+3쪽 합치기=5쪽, `1-3,5` 추출=4쪽, 역순 추출, PDF 헤더
- UI 테스트: **102/102 통과** — 8종 입력→결과(계산기 키패드·키보드·기록·복사·오류 처리 포함), 연봉 5,000만/3,000만원 실수령액·월급↔연봉 동기화·식대/부양가족/자녀/원천징수 변경·표 행 클릭, 이미지 JPG/WebP 변환·480px 리사이즈·다운로드,
  PDF 합치기·추출 다운로드 후 페이지 수 재검증, 가이드 3편 h1·본문 분량·도구 이동,
  모바일(390px) 가로 스크롤 0, 콘솔 오류 0, 외부 네트워크 요청 0(애드센스 스크립트 제외)
- 반응형 추가 점검: 320px·360px·768px에서 9개 페이지 모두 가로 스크롤 0
- 스크린샷: 로컬 `screenshots/`에 보관 (데스크톱 11장·가이드 2장·모바일 6장+가이드 1장, 공개 저장소에서는 제외)

`ui_check.py`는 Playwright + Chromium이 필요합니다. 일반 PC에서는
`pip install playwright && playwright install chromium` 후 바로 실행됩니다.

이 작업 환경(라이브러리가 최소 설치된 컨테이너)에서는 Chromium을 `.cache/ms-playwright`에
설치하고, 필요한 libnss/libatk 등을 `.cache/pw-libs`에 추출해 아래처럼 실행했습니다.

```bash
LD_LIBRARY_PATH=/workspace/.cache/pw-libs TMPDIR=/tmp python3 tests/ui_check.py
```

## 4. 배포 (완료)

GitHub Pages(무료, HTTPS)로 공개되어 있습니다.

- 저장소: https://github.com/e02jd123-source/life-calc-tools (Public)
- 공개 URL: **https://ojsubtitle.com/**
- 커스텀 도메인: `ojsubtitle.com` (가비아 등록, 2027-09-27 만료). 루트 `CNAME` 파일 + Settings→Pages Custom domain, Enforce HTTPS 켜짐
- DNS(가비아): A `@` 4개(185.199.108~111.153) + CNAME `www` → `e02jd123-source.github.io.`
- 배포 방식: `main` 브랜치 / 루트(`/`) — Settings → Pages
- 404 페이지: GitHub Pages가 `404.html`을 자동 사용
- `tests/`·`screenshots/`는 `.gitignore`로 공개 저장소에서 제외 (내부 검증용)
- 주소를 바꿀 때는 `robots.txt`·`sitemap.xml`·각 페이지 canonical/og:url과 `tests/check_site.py`의 canonical 기대값을 함께 수정할 것

티스토리/블로그에 붙이는 방법은 iframe 임베드보다 **별도 정적 사이트 + 링크**가
애드센스 승인·색인에 유리합니다(티스토리 스킨에 넣으면 중복 콘텐츠 위험).

## 5. 애드센스 신청 전 체크리스트

- [x] **운영자 이메일 주소** — about/privacy/개인정보처리방침에 `e02jd123@gmail.com` 공개 + mailto 링크 (2026-12-11)
- [x] **도메인 확정** — GitHub Pages 주소로 canonical/og:url/sitemap 생성 완료
- [x] **sitemap.xml·robots.txt** — 공개 14페이지 등록(salary.html 추가), tests/ 색인 제외
- [x] **ads.txt** — 루트 `ads.txt`에 `google.com, pub-9444557992116255, DIRECT, f08c47fec0942fa0` 게시 (2026-12-11)
- [x] **AdSense 코드 삽입** — 전 페이지 head에 `ca-pub-9444557992116255` 스크립트 + `google-adsense-account` 메타 (2026-12-11)
- [x] **사이트 소유 확인** — AdSense에서 `ojsubtitle.com` 소유권 확인 완료, 검토 요청 제출(2026-12-11 23:31 KST)
- [ ] **Search Console** — `google82a4cc9f965d60d8.html` 토큰으로 소유 확인 후 새 도메인 사이트맵 제출
- [x] **콘텐츠 보강** — 도구 8종 설명+FAQ, 활용 가이드 3편(각 3,000자 이상) 추가
- [ ] **정책 페이지** — 개인정보처리방침(있음), 소개(있음), 문의처(이메일 확정 후)
- [ ] **만 14세 미만·YMYL 점검** — 급여·세금 계산기 1종 추가됨. 계산 기준(2026년 요율·간이세액표 방식)과 출처, 추정치 한계를 본문·FAQ에 명시하고 의료·투자 조언은 없음

## 6. 설계 원칙

- **개인정보 최소화**: 회원가입·DB·분석 스크립트 없음. 파일은 `FileReader`/Canvas/pdf-lib로
  메모리에서만 처리. 페이지 종료 시 소멸.
- **외부 의존 0**: 폰트·CDN·분석 도구 요청 없음. pdf-lib만 로컬 파일로 포함.
- **계산 기준 명시**: 연봉 계산기는 2026년 4대보험 요율(국민연금 4.75%·건강보험 3.595%·장기요양 13.14%·고용보험 0.9%)과 근로소득 간이세액표 방식을 쓰며, 실제 원천징수와 월 1~5만원 차이가 날 수 있음을 화면과 FAQ에 고지. 일반 계산기의 %는 "앞 숫자를 100으로 나누는" 연산자(100+10%=100.1), 1평=400/121㎡, 평일은 토·일만 제외(공휴일 미반영), EUC-KR 바이트는 추정치.
  각 페이지 FAQ에 한계를 적어 신뢰를 확보.
- **접근성**: 시맨틱 태그, skip link, aria-live 결과, 라벨 연결, 키보드 탭 조작.

## 7. 라이선스

- 사이트 코드: 이 프로젝트에서 새로 작성 (자유 사용)
- pdf-lib: MIT License, Copyright © 2019 Andrew Dillon — `vendor/pdf-lib.LICENSE.md`
- 이모지 아이콘: OS 기본 이모지 폰트 사용(별도 이미지 자산 없음)

## 8. 남은 일

1. AdSense 사이트 심사 결과 대기(제출 완료, 보통 수일~2주). 승인되면 광고 단위 배치
2. Search Console에 `https://ojsubtitle.com/` 등록 + `sitemap.xml` 제출, 도구별 사용 사례 글 추가
