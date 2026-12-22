# 산재맵 — 산재보험 지정의료기관 검색지도

근로복지공단 산재보험 지정의료기관(전국 6,742곳, 2025-12-31 기준)을 브이월드 지도 위에서
기관명·지역·종류로 찾고, 출발지에서 가까운 순으로 보고, 카카오·네이버 길찾기로 넘어가는 정적 웹페이지.

- 주소: https://himnuszkorea.github.io/sanjaemap/ (GitHub Pages)
- 자료: 공공데이터포털 「근로복지공단_산재보험 지정의료기관 현황정보」 https://www.data.go.kr/data/3044320/fileData.do
  (이용허락범위 제한 없음, 연 1회 갱신 — 차기 등록 예정 2027-06-30)
- 배경지도·주소 검색: 국토교통부 브이월드

## 구성

| 파일 | 내용 |
| --- | --- |
| `index.html` · `style.css` · `app.js` | 화면. 빌드 단계 없이 그대로 서빙된다 |
| `config.js` | 브이월드 키(`tools/write_config.py` 가 만든다) |
| `data/hospitals.json` | 생성물 — 행 배열(`meta.fields` 순서), 좌표 포함 |
| `raw/` | 내려받은 원본 CSV(CP949) |
| `tools/build_data.py` | CSV → `data/hospitals.json` (브이월드 지오코더, 캐시 `tools/geocode_cache.json`) |

## 자료의 한계(화면에도 적혀 있다)

- 원본 칸은 **의료기관기호·의료기관명·우편번호·주소·전화번호** 뿐이다. **종류는 기관명으로 추정**한다
  (`kind_of()` — 치과 → 한방 → 요양병원 → 대학병원·의료원 → 병원 → 의원 → 기타 순).
- 지정·해지는 수시로 바뀌는데 공개 파일은 연 1회 갱신된다. 화면에 「방문 전 전화 확인」을 둔다.
- 위치는 주소를 좌표로 바꾼 것이다. 못 찾은 곳은 목록에만 「위치 미확인」으로 나온다.

## 표식 세 가지

| 표식 | 무엇 | 자료 |
| --- | --- | --- |
| 색 원(글자=종류 첫 글자: 대·병·요 파랑, 의 초록, 한 자주, 치 청록빛 파랑, 기 회색) · 묶음은 종류 비율 테두리 | 산재보험 지정의료기관 6,742곳 | 위 공공데이터 CSV |
| 갈색 테두리 연노랑 원(글자: 공 소속병원·상 상급종합·종 종합병원·청 청력검사 전문) | 소음성 난청 청력검사 특별진찰 의뢰기관 221곳 — 지정 목록과 같은 기관 128곳은 합치고, 목록에 없는 93곳(대부분 청력검사 전문 이비인후과)은 점선 테두리. 여러 곳 묶음에서는 병원 묶음에 합치고 모서리 「특 8」로 수를 보인다 | [특진 지도](https://gj-hearing-clinic-map.vercel.app/) 데이터 `claude-code/gj-hearing-clinic-map/data/clinics.json`(의뢰불가 등 비고 기관 제외) |
| 보라 네모(글자: 공·본·지·특·질) | 공단 소속기관 78곳(본부·지역본부·지사·특고센터·질판위) — 기본은 꺼짐, 검색어에는 걸린다, 출발지에 「광산지사」처럼 넣으면 그 기관이 출발지 | 같은 파일의 `offices` |

특진 기관과 지정 목록의 대조는 의료기관기호가 먼저, 기호가 없거나 다르면 같은 시도 안의 기관명이다(공단 소속병원은 특진 현황에 기호가 없고, 충주의료원은 기호가 한 자리 다르다).
특진 현황이 바뀌면 특진 지도 쪽 `build_data.py` 를 먼저 돌린 뒤 이 저장소의 `build_data.py` 를 다시 돌린다.

화면 파일을 고치면 `index.html` 의 `?v=` 와 `app.js` 의 `VER` 를 같이 올린다 — Pages 가 파일을 10분 캐시해 고친 화면이 늦게 보인다.

## 검색 최적화(10-18)

- `index.html` 머리: 제목·설명·키워드(산재맵 · 산재보험 의료기관 찾기 · 산재 특진 의료기관 지도 등), canonical, 공유 미리보기(Open Graph·Twitter, `og-image.png` 1200×630 — `tools/og_image.py` 로 만든다), 구조화 데이터(JSON-LD `WebApplication`), `favicon.svg`.
- `sitemap.xml` — 프로젝트 사이트라 `robots.txt` 는 도메인 루트(`himnuszkorea.github.io/robots.txt`, 없음 = 전부 허용)에만 둘 수 있어 두지 않았다. 사이트맵은 검색엔진 도구에서 직접 제출한다.
- 숫자(6,742곳·221곳)가 설명·공유 그림에 박혀 있다 — 자료를 갱신하면 같이 고친다. `tools/check.py` 가 루트 화면(`himnuszkorea.github.io/index.html`)까지 보고 두 숫자를 찾으므로, 자료를 갱신하면 루트 첫 화면도 같이 고친다.
- 시도 페이지 `r/<slug>/`(2026-12-18): 제목·설명 말고도 페이지마다 다른 숫자를 넣는다 — 설명은 그 지역의 지정기관 수·시·군·구 수·가장 많은 시·군·구·특진 의뢰기관 수로만 쓴다(17개가 같은 문장이 되지 않게). canonical, 공유 미리보기(Open Graph·Twitter, `og:locale`), JSON-LD `BreadcrumbList`(산재맵 → 이 지역)도 함께 넣는다. 모두 `tools/build_pages.py` 가 만들므로 손으로 고치지 말고 생성기를 고쳐 다시 돌린다.

## 갱신 절차

```bash
# 1) 새 CSV 를 raw/ 에 둔다(파일 이름에 기준일 YYYYMMDD 를 넣는다 — 화면 기준일이 여기서 나온다)
# 2) 좌표 생성(새 주소만 브이월드 호출, 중단돼도 다시 돌리면 이어받는다)
py -3 tools/build_data.py raw/hospitals_YYYYMMDD.csv
# 3) 시도별 목록 페이지 r/<slug>/ 17개 + sitemap.xml 재생성(끝에 건수 검산을 찍는다 — 「일치」 확인)
py -3 tools/build_pages.py
# 4) index.html 의 안내(#about)·설명 문구와 루트 첫 화면의 숫자(6,742·220·78)는 손으로 고친다
# 5) 게시 전 점검(아래 「게시 전 점검」) 후 커밋·푸시 → Pages 가 자동 반영
```

키는 저장소 루트 `.env.local`(커밋 안 함)에 `VWORLD_KEY=...` 한 줄. 화면용 `config.js` 는
`py -3 tools/write_config.py` 로 만든다 — 프런트엔드 키는 브라우저에 그대로 보이므로,
브이월드에서 이 키의 서비스 URL 을 `https://himnuszkorea.github.io` 로만 등록해 다른 곳에서 못 쓰게 한다.

키 없이 화면만 시험할 때: `py -3 tools/build_data.py raw/<csv> --no-geocode` (캐시에 있는 좌표만 쓴다),
로컬 서버 `py -3 -m http.server 8765` (브이월드 타일은 키 도메인 제한으로 로컬에서 안 뜰 수 있다).

## 게시 전 점검(11-19)

푸시하기 전에 두 겹으로 본다. 둘 다 설치할 것이 없다.

**① 정적 검사 — 매번**

```bash
py -3 tools/check.py
```

판 번호 4곳(`?v=` 3곳 + `VER`) 일치 · 자료 JSON 행·좌표 · 안내 글의 「N곳」과 자료 건수(index.html·루트 화면·시도 페이지 17)
· 시도 slug·sitemap · 확인 태그·하단 비공식 문구·루트 자동 넘김 금지 · `.env.local` 키가 올라갈 파일에 섞였는지 · `app.js` 문법.
하나라도 틀리면 종료코드 1 — 고친 뒤 다시 돌린다.

**② 브라우저 점검 — 화면 파일(index.html·app.js·style.css)을 고쳤을 때**

Claude 가 playwright MCP 로 로컬 미리보기를 띄워 `tools/browser-check.js` 를 돌린다(사람이 손으로 할 일 아님).

1. 미리보기 서버: 루트 `.claude/launch.json` 의 `sanjaemap`(8765, `py -3 -m http.server`)
2. playwright 로 세 번 연다 — 매번 새로 열고 아래 한 줄을 `browser_evaluate` 에 넘긴다
   - 375×812 · `http://127.0.0.1:8765/` (휴대폰: 지도/목록 탭마다 목적 버튼·토글·지도 높이·가로 넘침, 처음이세요? 창, 약국 팝업 폭)
   - 1280×800 · `http://127.0.0.1:8765/?id=1000001` (PC 배치 + `?id=` 팝업)
   - 콘솔 오류·경고 0건(`browser_console_messages`)

   ```js
   async () => { const s = await fetch('tools/browser-check.js?t=' + Date.now()).then(r => r.text()); return await (0, eval)(s.slice(s.indexOf('async () =>')))(); }
   ```
3. 결과 `ok:false` 가 하나라도 있으면 게시하지 않는다. playwright 스냅샷은 `.playwright-mcp/`(git 제외)에 쌓인다.

못 보는 것: 실제 휴대폰의 위치 권한 창·GPS 거리순·브이월드 타일(로컬은 키 도메인 제한) — 이건 게시 후 실기기로.
처음 만들 때(11-19) 11-18 의 「휴대폰 지도 탭에서 약국 토글이 안 보임」(c045c1b 로 고친 것)을 흉내 내 잡히는 것을 확인했다.
