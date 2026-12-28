# Session Summary
최종 갱신: 2026-12-28 (사무실 PC)

## 1. 프로젝트 목적
**산재맵** — 근로복지공단 산재보험 지정의료기관(공공데이터포털 CSV, 6,742곳, 2025-12-31 기준)·소음성 난청 청력 특진 의뢰기관 221곳·공단 소속기관 78곳을
브이월드 지도에서 찾는 무료 정적 웹페이지. GitHub Pages 공개 https://himnuszkorea.github.io/sanjaemap/ (public `himnuszkorea/sanjaemap`).

## 2. 현재 상태
현재 판 **20261228a**(12-28 사무실 PC에서 게시, 앞 판 20261227a 는 29118ee) — 휴대폰 상세창 닫힘 결함과 외부 검토 보완 10가지. 로컬에서 정적·휴대폰(41항목)·PC 점검 통과.
첫 화면: 검색칸이 맨 위(휴대폰 지도 탭 포함) · 목록 자리는 「어디에서 찾으세요?」(내 위치·시도 17) · 특진은 병원 묶음 모서리 「특 N」.
남은 것은 실제 휴대폰 확인, 쿠키 없는 방문 통계(사용자가 서비스 선택·가입), 검색 노출 관찰.

## 3. 완료된 작업
- [10-18~22] 구축(`build_data.py` 지오코딩·검색·필터·거리순·길찾기) · 검색 등록 · 하단 `#about`(FAQ·시도 페이지 17 `r/<slug>/`) · 루트 안내 화면 A안 · 같은 좌표 묶음 `groupMarker()` · 위치 미확인 12→2(`OVERRIDE`) · `norm()` 검색 · `?q/sido/sgg/id` 공유 · 오류 제보 = GitHub 이슈
- [10-27] 검색어 확장(산재지도·산재병원·산재의료기관 — 제목·부제·설명·FAQ에 1~3회, JSON-LD `alternateName`) · 구글 색인 3주소 「등록됨」 · 네이버 수집 요청 3건
- [11-18] **휴대폰 첫 화면 개편**(b221e2c): `#quick` 목적 버튼 hosp·hear·ofc(`presetFilters()`·`locate()` GPS) · 세부 필터 `details#more`(휴대폰 접힘) · 지도/목록 탭 `#tabs`(`:root[data-tab]`, 지도 탭 한 손가락, 숨은 지도 fitBounds 는 `fitTo()` 가 미룸) · `dialog#first` 3단계 — 산재보험법(시행 2026.7.1.) 제36·38·40·41·52·112조 원문 조회
- [11-18] **재활인증**(21bcfbb): API 15058644 `getSjBoheomJhCftHptPstateList` 203곳 중 202곳 기호 일치(라이프재활의학과병원은 지정 목록에 없음) → 팝업 행·목록 태그·`#rehabOnly`
- [11-18] **지정약국**(6e2ee33): `getSjJijeongyakgukChakgiList` 25,203곳 · 좌표 24,498(실패 705곳 2.8%는 「위치 미확인」, 두 번 재시도해도 못 읽는 주소) · 토글 `#pharmOn` 켤 때만 `data/pharm.json`(3.3MB) 지연 로드 · 별도 묶음 `phLayer`(◆) · 목록 50곳까지
- [11-18] 전화번호 하이픈(d4cc3c3, `build_extra.py` `fmt_tel`) — 걸 수 없는 값(0 채움·자리 모자람) 437건은 빈칸(「자료 없음」) · 내선 표시(`-2`) 2건은 원문
- [11-18] 토글 위치(c045c1b): 휴대폰 지도 탭은 `aside` 전체를 숨겨 약국 토글이 안 보였다 → `.ext-row` 를 `#quick`(두 탭 공통)으로 옮김
- [11-19] **게시 전 점검**(4838cf6): `check.py`(판 번호 4곳·자료 행/좌표·「N곳」 대 자료 건수·slug/sitemap·확인 태그·비공식 문구·루트 넘김 금지·키 섞임·`node --check`) + `browser-check.js`(휴대폰 탭별 배치·창 높이·약국 팝업 폭·`?id=` 팝업·넘침) — 11-18 토글 버그처럼 게시 뒤에야 알던 것을 막으려고. 일부러 깨 4건·토글 숨김 재현을 잡는 것 확인 · `.gitignore` 에 `.playwright-mcp/`
- [11월 말] 청력검사 전문 전주삼성이비인후과 특진 레이어 추가(bb0e6fc, 221곳·98)
- [12-02] **소속기관 주소 현행화**(a92dcfe, 본 저장소 d9d50eb): 공단 홈페이지 재수집 → 부산지역본부 동래구 충렬대로 212 보인빌딩 이전 · 서울지역본부 22·23층(9층 철수) · 경남질판위 건물명 디엠타워. 부산특고센터는 **사용자 확인**으로 부산진구 중앙대로 639, 8층(엠디엠빌딩)(홈페이지 게시판은 아직 옛 주소). 의료기관 행 불변 확인, 미리보기·공개본(Pages·Vercel) 모두 새 주소 확인
- [12-16~18] 시도 페이지 17개 지역별 고유 설명·BreadcrumbList 등 검색 보강(e941411·303b82c, `build_pages.py` 반영) · 2027 제도 계산기 상호 링크는 넣었다가 뺌(bc1f802→3428023)
- [12-22 a~d] 확대 단추 오른쪽 아래·글자 대비·누르는 크기(1d51b96) · PC 세부 필터 접기·표식 글자(cfee146) · 브이월드 무응답 때 OpenStreetMap 대체 `useOsm()`·시도 페이지 단추 대비(b50845e) · 산재병원 종류별 색과 묶음 비율 테두리 `ring()`(55f5304)
- [12-22 e] ChatGPT 디자인 제안을 게시본과 대조 — 대부분 이미 있어 전면 개편 대신 6가지만 고침(fa4f2d1): ①검색칸을 `#quick` 맨 위로(휴대폰 지도 탭엔 병원 이름 검색칸이 없었다), 엔터 = 이름이 같은 한 곳이면 바로 열기 ②PC 카드 단추 한 줄(200곳 중 142곳이 두 줄이던 것 → 전체 6,835곳 중 내선번호 2곳만) ③지도 표식 → 목록 카드 강조 `pick()` ④상세창 기준일·방문 전 확인, 전화 중복 제거, 휴대폰은 지도 높이에 맞춰 스크롤 `popOpt()` ⑤특진 표식을 병원 묶음에 합침(전국 화면 겹침 22개 중 20개 → 20개 중 3개) ⑥첫 목록 지역 고르기 `guide()`
- [12-27] 외부 검토 「꼭 고칠 것」 6가지(보완 15가지는 범위 밖): ①전남광주통합특별시 주소를 광주·전남으로 다시 가름(약국 전남 9 → 758) ②지오코더가 돌려준 주소를 원본과 대조해 다르면 「위치 대략」·「위치 미확인」 ③휴대폰에서 `?id=` 공유 링크가 안 열리던 것(`init()` 끝의 전국 맞춤) ④거는 번호 `dial()` ⑤특진 출처 문구, 휴대전화 4건 뺌 ⑥약국 중복 25,203줄 → 21,547곳(`merge_pharm()`)
- [12-28] **휴대폰 상세창 닫힘**: 같은 건물 2곳 이상인 기관(344묶음 723곳)을 목록·`?id=` 로 열면 상세창이 바로 닫혔다. markercluster 가 휴대폰 UA 에서만 화면 밖 표식을 여유 없이 지우는 탓 → `keepNear()`. 폭만 줄인 점검으로는 안 보인다(UA 에 Mobile 필요)
- [12-28] 외부 검토 보완 15가지 중 10가지: 결과 없음 안내 `emptyRow()` · 담당 구역으로 지사 찾기 `coverOf()` · 같은 건물 약국 묶음 `phGroup()` · 처음이세요? 문구(산재보험법 제40조②단서·⑥, 시행규칙 제7조 원문 조회) · 시도 이름·새 구 이름 검색 `sidoWord()` · 약국만 맞는 검색 때 지도 이동 · 시도 페이지 휴대폰 카드형 · 「길게 눌러」 문구 `pressMap()` · 대체 지도 출처 `mapSrc` · 시도 빈 약국 5곳(3곳은 위치도 찾음)

## 4. 미완료 작업
- **쿠키 없는 방문 통계(11-18 제안 5)** — 진행: 없음 / 남은 것: 사용자가 서비스 고르고 가입(예: GoatCounter·Cloudflare Web Analytics) → `index.html` 에 스크립트 한 줄 + `#about` 에 「쿠키 없는 방문 집계」 한 줄
- 실제 휴대폰 확인 — 진행: 브라우저 375px 점검만 통과 / 남은 것(사용자): 「내 위치」 → GPS 권한 창 → 거리순 · 검색칸에 한글 이름 넣고 자판의 검색 키(글자 조합 중 엔터) · 「링크 공유」
- 검색 노출 관찰 — 진행: 구글·네이버 요청 완료(10-27) / 남은 것: `sitemap.xml?v=1` 상태 재확인 · 색인·순위 관찰
- (선택) 약국 위치 미확인 701곳·「위치 대략」 299곳, 병원 「위치 대략」 13곳 — 12-27 에 괄호·층을 떼고 다시 찾아도 남은 곳이라 원본 주소를 손으로 확인해야 한다
- 외부 검토 보완 중 보류 5가지: 병원 자료 API 갱신(15058644, 실시간 표기이나 기관기호가 없어 이름·주소로 맞춰야 함) · 중복으로 보이는 병원 24쌍(어느 쪽이 해지됐는지 몰라 API 갱신 때 함께) · 소속병원 구분(10-27 「산재병원」 검색어 결정과 함께 볼 일) · 화면 읽기 프로그램 · 외부 파일 SRI
- (선택) 위치 미확인 지정기관 2곳(파주 교하하나의원·교하제일의원) · 이름만 맞춘 2곳(광명 윤정형외과·대전 드림치과) 전화 확인

## 5. 주요 파일
- `index.html` — 메타·`#quick`(검색칸 `#qForm`·목적 버튼·출발지·`.ext-row` 재활인증/약국 토글)·`#tabs`·`aside#side` 필터·`dialog#first`·`#about`, `?v=` 판 번호 3곳
- `app.js` — `VER` · `init(d, rh)`(재활인증 표시) · `apply()`(필터·묶음·약국 `phit`·목록·`syncUrl`) · `phMarker/phPopup/phRow` · `pharmOn` change(지연 로드) · `setPurpose/presetFilters/locate` · `setTab/fitTo/placeQuick` · 12-22: `ring()`(묶음, 특진 수)·`merged`·`guideOn/guide`·`listAll`·`pick/picked`·`popNote/popOpt`·`qForm` submit
- `style.css` — 색 토큰(`--ph`·`--rh` 포함, 다크 대응), 휴대폰 `@media (max-width:760px)` 의 `:root[data-tab]` 규칙
- `tools/check.py` — 게시 전 정적 검사 · `tools/browser-check.js` — playwright 로 돌리는 화면 점검(11-19)
- `tools/build_data.py` — CSV → `data/hospitals.json` · 주소 대조 `same_address()`·`near_enough()`·`is_approx()`, 조회 속도 `pace()` · `tools/build_pages.py` — 시도 페이지 17 + `sitemap.xml`, `dial()`
- `tools/build_extra.py` — API → `data/rehab.json`·`data/pharm.json`(+ `raw/api_*_<날짜>.json`), `fmt_tel`, `merge_pharm()`, `--no-geocode` 는 캐시만, `--raw YYYYMMDD` 는 저장된 원자료로 다시 만든다 · 키 `.env.local` `DATA_GO_KR_KEY`
- `tools/geocode_cache.json` — 지오코딩 캐시(약국 포함, 커밋함)
- 소속기관 원천: 옆 폴더 `gj-hearing-clinic-map/fetch_offices.py`(홈페이지 게시판 → `comwel_offices.json`, 손보정 `ADDR`) → 같은 폴더 `build_data.py`(엑셀 없이 = 소속기관만) → `data/clinics.json`. 이 PC 산재맵은 사본 `gj-hearing-clinic-map/data/clinics.json` 을 읽는다(`tools/build_data.py` 의 `HEARING`)
- 옆 저장소 `himnuszkorea.github.io/index.html` — 루트 안내 화면·네이버/구글 확인 태그

## 6. 핵심 판단 및 결정사항
- 특진 현황은 기관명·주소·대표전화번호만 싣는다(12-27 동성) / 휴대전화와 대표전화가 아닌 특진 연락처(20곳, `htel` 칸 삭제)는 싣지 않는다
- 약국은 이름·건물·전화가 모두 같을 때만 합친다(12-27) / 이유: 전화가 다르면 어느 쪽이 맞는지 알 수 없다 / 탈락: 이름+건물만으로 합치기
- 호스팅 GitHub Pages / 탈락: Vercel 하위경로 · 네이버는 루트 저장소 경유(하위 경로 코드 101 거부)
- 루트는 넘기지 않는 안내 화면(A안, 10-21) / 이유: 넘김이면 구글 사이트 이름이 「GitHub Pages documentation」 / 탈락: 넘김 유지·루트 삭제(네이버 소유확인 풀림)
- 약국·재활인증은 **빌드 때 받아 정적 JSON**(11-18 제안 4) / 이유: 화면에 API 키가 나가지 않게 · 약국은 커서 토글 켤 때만 로드
- 포털 계정 일반 키(앞 90dd)를 쓴다 / 이유: MCP `SANJAE_SERVICE_KEY`(앞 bed9)로는 `SERVICE_KEY_IS_NOT_REGISTERED_ERROR`
- 재활인증·약국 토글은 `#quick` 에 둔다(11-18) / 이유: 휴대폰 지도 탭이 `aside` 를 숨김 / 탈락: 지도 탭에서 aside 일부만 보이기(지도 높이가 더 줄고 CSS 복잡)
- 걸 수 없는 전화번호는 빈칸 / 이유: 틀린 번호를 보여 주지 않는다
- 휴대폰 지도는 탭 도입으로 한 손가락 / 탈락: 두 손가락 방식(탭 이전)
- 겹침은 같은 좌표 표식 합치기 / 탈락: `disableClusteringAtZoom` 제거 · `?id=` 진입 땐 전국 fitBounds 생략
- 게시 전 점검은 설치 없는 두 겹(파이썬 정적 + playwright MCP 로 Claude 가 돌리는 화면 점검, 11-19) / 탈락: npm Playwright·GitHub Actions(브라우저 150MB·화면 파일 셋뿐인 정적 사이트에 과함)
- 소속기관 주소 기준은 공단 홈페이지 게시판, 단 사용자가 확인한 이전은 `fetch_offices.py` `ADDR` 에 손으로 적고 주석에 날짜·근거(12-02 부산특고센터) / 이유: 게시판 갱신이 늦다
- 특진 표식은 병원 묶음에 합침(시안 A, 12-22 사용자 선택) / 대가: 시내 배율에서는 묶음 안에 있어 따로 보려면 「난청 특진」 / 탈락: 시안 B 작게 비켜 놓기(13개 중 7개가 여전히 겹침)·따로 묶기 유지. 「특진 기관만 보기」일 때만 `hcluster` 를 쓴다
- 디자인 제안 중 탈락(12-22): 상단 통계 숫자(10-20 사용자가 뺌)·공공기관 포털 같은 분위기(비공식 서비스라 오인 우려)·휴대폰 하단 슬라이딩 패널(품에 비해 이득 작음)
- 색의 뜻: 병원 색 = 종류, 금색 = 지도에서 고른 곳(표식·목록 카드 테두리)에만 쓴다
- 기관별 제보 링크 없음(10-22 사용자) · 검색어는 보이는 글에 1~3회(숨긴 키워드·전용 페이지·도메인 변경 탈락)

## 7. 해결되지 않은 문제
- 브이월드는 몰아서 물으면 몇 분씩 전부 502·끊김으로 돌려준다(12-27 실측) → `pace()` 가 초당 5건으로 묶는다. 여러 생성기를 동시에 돌리지 말 것
- 증상: 구글 서치콘솔 `…/sanjaemap/` 속성 사이트맵 「가져올 수 없음」 / 재현: 10-18·10-21·10-27(`?v=1`) 제출 모두 / 확인: 게시본 200·`application/xml`·파싱 정상 / 페이지는 URL 검사 요청으로 색인돼 실해는 작다
- `build_pages.py` 를 돌리면 내용이 같아도 `sitemap.xml` lastmod 가 바뀔 수 있다(12-02). 같은 때 캐시가 655줄 줄던 문제는 12-27 에 고침 — 못 찾은 주소(null)를 버리지 않고, 새로 찾을 것이 없으면 캐시를 쓰지 않는다
- Vercel CLI 로그인 만료(12-02 `Missing authentication token`) → 사용자 셸에서 `npx.cmd vercel@latest login` 으로 다시 로그인해 해결. 다음에도 같으면 같은 방법

## 8. 다음 작업 순서
1. 사용자가 방문 통계 서비스를 정하면 `index.html` `</body>` 앞에 스크립트 한 줄 넣고 `#about` 안내 한 줄 추가 → 판 올려(`?v=` 3곳 + `app.js` `VER`) 게시
2. 사용자가 실제 휴대폰에서 본 결과(「내 위치」·한글 검색 키·「링크 공유」)를 말하면 `app.js` 의 `locate()`·`qForm` submit 을 고친다
3. 구글 서치콘솔 「Sitemaps」·「페이지」·「실적」에서 「산재맵」·「산재지도」·「산재병원」 노출 관찰 — 하루 결과로 되돌리지 말 것
4. (선택) `data/hospitals.json` 에서 `approx`=1 인 병원 13곳의 주소를 확인해 `tools/build_data.py` `OVERRIDE` 에 넣는다
5. 공단 홈페이지 게시판에 부산특고센터 새 주소가 올라오면 `fetch_offices.py` `ADDR` 의 해당 손보정 줄 삭제(그 전엔 유지)
6. 2027-06-30 이후 새 CSV 갱신 + `build_extra.py` 재실행(약국·재활인증) — 숫자(6,742·221·78·21,547·203)는 `#about`·설명·루트에서 손으로 고친다

## 9. 주의사항
- **주소 `himnuszkorea.github.io/sanjaemap` 와 시도 slug 를 바꾸지 말 것**(공모전 A02·A03 원고) · 하단 비공식 문구(`app.js` `$("foot")`) 삭제 금지
- 확인 태그 삭제 금지: 산재맵 `google-site-verification`, 루트 `naver-site-verification`·`google-site-verification` · 루트에 자동 넘김 다시 넣지 말 것
- 「산재 처음이세요?」 문구를 고칠 때는 조문 원문을 다시 조회(기억 인용 금지)
- 화면 파일을 고치면 `?v=`(3곳)와 `VER` 를 함께 올린다(Pages 10분 캐시). 게시 직후 게시본 점검은 주소에 `?fresh=1` 을 붙인다 — 앞서 연 브라우저는 옛 index.html 을 캐시에서 보여 점검이 `#qForm` null 로 멈춘다(12-22)
- 목록 카드를 다시 그리는 코드를 넣으면 뒤에 `pick(picked)` 를 부른다(열린 상세창의 카드 강조가 사라진다) · 휴대폰에서 기관을 열기 전 `pendingFit` 을 비운다(미뤄 둔 전국 맞춤이 확대를 되돌린다) — `focus()` 에 반영됨
- `check.py` 는 옆 저장소 `himnuszkorea.github.io` 의 이 PC 사본도 읽는다 — 숫자 오류가 나면 그쪽 `git pull` 부터
- **푸시 전 `py -3 tools/check.py`(매번) · 화면을 고쳤으면 `tools/browser-check.js` 브라우저 점검(README 「게시 전 점검」)** — 11-19 신설
- **작업 전 `git pull`** — 노트북·사무실 PC 두 곳에서 푸시한다
- 공개 저장소 — 커밋 전 `.env.local`·키 미포함 확인(`DATA_GO_KR_KEY` 값으로 grep). `config.js` 브이월드 키만 의도된 공개
- 웹 확인·검색은 **ego-browser 먼저, 안 되면 Aside**(12-09 사용자 지시 · 이전엔 Aside 먼저) — 내장 브라우저는 localhost 미리보기만(루트 `.claude/launch.json` `sanjaemap`, 8765)
- 원본 CSV 는 CP949 · 광주·전남은 「전남광주」 정제 주소 · 지오코더는 수백 건마다 502·연결 끊김(재시도)
- 네이버 「웹 페이지 수집」은 전체 주소로 · 서치콘솔 URL 검사는 개요 화면 검색 아이콘으로
- 소속기관 주소 갱신 순서(12-02): 특진지도 `fetch_offices.py` → `build_data.py` → `clinics.json` 을 `_tmp\claude-code\...` 사본으로 복사 → 여기 `tools/build_data.py raw/hospitals_20251231.csv --no-geocode` → 캐시·sitemap 되돌림 → 판 4곳 → `check.py` → 커밋·푸시 → 본 저장소 커밋·푸시 → 특진지도 `deploy.ps1`
- `py` 가 없는 PC 에선 Python 3.12 를 전체 경로로 실행 + `PYTHONUTF8=1`. 미리보기는 루트 launch.json `산재맵-미리보기`(8782)
- 사무실 PC 빌드엔 `.env.local`(브이월드 키 + `DATA_GO_KR_KEY`)과 특진 데이터 사본이 필요
