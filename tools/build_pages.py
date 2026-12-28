"""data/hospitals.json → 시도별 고정 목록 페이지 r/<slug>/index.html 17개 + sitemap.xml.

지도 앱은 화면 글이 거의 없어 「서울 산재 지정병원」 같은 검색에서 들어올 길이 없다(2026-10-21 인계 메모 3절).
스크립트 없이 읽히는 정적 목록을 만들어 검색엔진이 찾게 한다. Pages 는 빌드가 없으니 생성물도 커밋한다.

    py -3 tools/build_pages.py

숫자·기준일은 hospitals.json 에서 센다 — 페이지에 손으로 박지 않는다. slug 는 주소라 바꾸지 말 것.
"""
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import date
from html import escape
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "hospitals.json"
BASE = "https://himnuszkorea.github.io/sanjaemap/"
SRC_URL = "https://www.data.go.kr/data/3044320/fileData.do"

# (hospitals.json 의 sido, 주소 slug, 정식 이름) — slug 는 공개 주소라 바꾸지 않는다
SIDO = [
    ("서울", "seoul", "서울특별시"), ("부산", "busan", "부산광역시"), ("대구", "daegu", "대구광역시"),
    ("인천", "incheon", "인천광역시"), ("광주", "gwangju", "광주광역시"), ("대전", "daejeon", "대전광역시"),
    ("울산", "ulsan", "울산광역시"), ("세종", "sejong", "세종특별자치시"), ("경기", "gyeonggi", "경기도"),
    ("강원", "gangwon", "강원특별자치도"), ("충북", "chungbuk", "충청북도"), ("충남", "chungnam", "충청남도"),
    ("전북", "jeonbuk", "전북특별자치도"), ("전남", "jeonnam", "전라남도"), ("경북", "gyeongbuk", "경상북도"),
    ("경남", "gyeongnam", "경상남도"), ("제주", "jeju", "제주특별자치도"),
]
HSHORT = {"공단 소속병원": "공단병원", "상급종합병원": "상급종합", "종합병원": "종합", "청력검사전문의료기관": "청력검사 전문"}

CSS = """
:root{--bg:#f6f7f9;--panel:#fff;--ink:#1b2a4a;--muted:#5b6578;--line:#dfe3ea;--gold:#c8963e;--hear:#8a6420}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#11151c;--panel:#1a2029;--ink:#e7ebf2;--muted:#9aa4b5;--line:#2c3440;--gold:#d9a955;--hear:#e0b46a}}
:root[data-theme="dark"]{--bg:#11151c;--panel:#1a2029;--ink:#e7ebf2;--muted:#9aa4b5;--line:#2c3440;--gold:#d9a955;--hear:#e0b46a}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:"Pretendard Variable","Pretendard","Malgun Gothic","Apple SD Gothic Neo",sans-serif;font-size:14px;line-height:1.6}
main{max-width:1000px;margin:0 auto;padding:16px}
a{color:inherit}
header{border-top:4px solid var(--gold);background:var(--panel);padding:16px;border-radius:0 0 8px 8px}
header .brand{font-weight:700;text-decoration:none}
h1{font-size:22px;margin:6px 0 8px;line-height:1.35}
h2{font-size:17px;margin:28px 0 8px;scroll-margin-top:8px}
p.lead{margin:0;color:var(--muted)}
p.summary{margin:12px 0 0;padding:10px 12px;background:var(--panel);border-left:3px solid var(--gold);border-radius:6px;font-size:13.5px}
a.map{display:inline-flex;align-items:center;min-height:44px;margin-top:10px;padding:8px 16px;border-radius:6px;background:var(--ink);color:var(--panel);font-weight:700;text-decoration:none}
nav{margin:14px 0;font-size:13px}
nav a{white-space:nowrap}
.tbl{overflow-x:auto;background:var(--panel);border:1px solid var(--line);border-radius:6px}
table{border-collapse:collapse;width:100%;font-size:13px}
th,td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{background:var(--bg);white-space:nowrap}
td.tel,td.kind,td.hear{white-space:nowrap}
td.hear{color:var(--hear)}
td.tel a{color:inherit}
a.pin{font-size:12px;color:var(--muted);white-space:nowrap}
.out{color:var(--muted);font-size:12px}
footer{margin:32px 0 16px;font-size:12px;color:var(--muted)}
/* 휴대폰: 표를 카드로 — 640px 고정 표는 옆으로 밀어야 전화번호가 보였다(2026-12-28) */
@media (max-width:640px){
h1{font-size:19px}
thead{display:none}
table,tbody,td{display:block}
tr{display:flex;flex-wrap:wrap;align-items:center;gap:0 10px;padding:8px 10px;border-bottom:1px solid var(--line)}
tr:last-child{border-bottom:0}
td{padding:1px 0;border:0}
td:first-child{flex:1 1 100%;font-weight:600;font-size:14px}
td.tel{order:1;font-size:14px}
td.tel a{display:inline-flex;align-items:center;min-height:40px}
td.kind{order:2;color:var(--muted)}
td.hear{order:3}
td.addr{order:4;flex:1 1 100%;color:var(--muted)}
td:empty{display:none}
a.pin{display:inline-block;padding:8px 6px;font-weight:400}
}
"""


def dial(t):
    """전화 걸기용 번호. 걸 수 없는 번호는 "". 화면의 app.js dial() 과 같은 규칙 — 고치면 둘 다 고친다."""
    p = [x for x in (re.sub(r"[^0-9]", "", s) for s in re.split(r"[~,/]", t)[0].split("-")) if x]
    rep = r"1[5689]\d\d"
    if len(p) > 1 and re.fullmatch(rep, p[1]):
        p = p[1:]
    if p and re.fullmatch(rep, p[0]):
        return p[0] + p[1] if len(p) > 1 and re.fullmatch(r"\d{4}", p[1]) else ""
    n = "".join(p[:3])
    ok = (re.fullmatch(r"02\d{7,8}|0[3-6][1-5]\d{7}|(070|01\d)\d{7,8}|050\d{8,9}", n)
          or (p and re.fullmatch(r"0[3-6][1-5]", p[0]) and re.fullmatch(r"\d{11}", n)))
    return n if ok else ""


def tel_link(t):
    """휴대폰에서 바로 걸리게. 걸 수 없는 번호는 링크 없이 그대로 보인다."""
    if not t:
        return ""
    return f'<a href="tel:{dial(t)}">{escape(t)}</a>' if dial(t) else f'{escape(t)} <span class="out">확인 필요</span>'


def page(sido, slug, full, rows, meta, kinds, hkinds):
    asof, hasof = meta["asof"], meta.get("hearing_asof", "")
    n_des = sum(1 for r in rows if r["desig"])
    n_only = len(rows) - n_des
    n_hear = sum(1 for r in rows if r["hk"] >= 0)
    by_sgg = defaultdict(list)
    for r in rows:
        by_sgg[r["sgg"] or "(시·군·구 미상)"].append(r)
    sggs = sorted(by_sgg)
    # 시도 고유 요약 문단 — 모두 이 시도의 실제 행에서 센다(17개 페이지가 서로 다른 숫자·문장을 갖게)
    des_rows = [r for r in rows if r["desig"]]
    sgg_des = Counter(r["sgg"] or "(시·군·구 미상)" for r in des_rows)
    top_sgg = sorted(sgg_des.items(), key=lambda kv: (-kv[1], kv[0]))[:3]
    kc_des = Counter(r["kind"] for r in des_rows)
    top_kinds = sorted(kc_des.items(), key=lambda kv: (-kv[1], kv[0]))[:3]
    if len(top_sgg) == 1:
        sgg_summary = f"지정의료기관은 {escape(top_sgg[0][0])} 한 곳에 모여 있습니다"
    else:
        top_sgg_text = ", ".join(f"{escape(g)} {c:,}곳" for g, c in top_sgg)
        sgg_summary = (f"지정의료기관은 {len(sgg_des):,}개 시·군·구에 있으며 "
                       f"가장 많은 곳은 {top_sgg_text} 순입니다")
    kind_summary = ", ".join(
        f"{escape(kinds[i])} {c:,}곳({c * 100 / n_des:.1f}%)" for i, c in top_kinds) if n_des else ""
    if n_hear == 0:
        hear_summary = "이 지역에는 소음성 난청 특진 의뢰기관이 없습니다"
    elif n_only:
        hear_summary = f"소음성 난청 특진 의뢰기관은 {n_hear:,}곳(지정 목록 밖 {n_only:,}곳 포함)입니다"
    else:
        hear_summary = f"소음성 난청 특진 의뢰기관은 {n_hear:,}곳입니다"
    summary = (f'<p class="summary">{escape(full)}에는 산재보험 지정의료기관이 모두 {n_des:,}곳 있습니다. '
               f'{sgg_summary}. 종류(기관명 추정)로는 {kind_summary} 순이고, {hear_summary}.</p>')
    title = f"{sido} 산재병원·산재 지정의료기관 목록 {n_des:,}곳 | 산재맵(산재지도)"
    # 설명도 이 시도의 숫자로만 쓴다 — 17개 페이지가 같은 문장을 쓰지 않게(2026-12-18). 권장 길이(약 80~120자)에 맞춘다.
    sgg_phrase = f"{len(sgg_des):,}개 시·군·구" if len(sgg_des) > 1 else "시·군·구"
    hear_phrase = f"소음성 난청 특진 의뢰기관은 {n_hear:,}곳입니다" if n_hear else "소음성 난청 특진 의뢰기관은 없습니다"
    desc = (f"{full} 산재보험 지정의료기관 {n_des:,}곳을 {sgg_phrase}별로 정리했습니다. "
            f"가장 많은 곳은 {top_sgg[0][0]} {top_sgg[0][1]:,}곳이고, {hear_phrase}. "
            f"근로복지공단 자료({asof}) 기준.")
    url = f"{BASE}r/{slug}/"
    # BreadcrumbList — 화면의 「산재맵」 링크와 「다른 지역」 목록이 실제로 잇는 구조(홈 → 이 지역)
    bc = json.dumps({
        "@context": "https://schema.org", "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "산재맵", "item": BASE},
            {"@type": "ListItem", "position": 2, "name": f"{full} 산재 지정의료기관", "item": url},
        ],
    }, ensure_ascii=False, separators=(",", ":"))
    out = [f"""<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title>
<meta name="description" content="{escape(desc)}">
<meta name="robots" content="index,follow">
<link rel="canonical" href="{url}">
<link rel="icon" href="../../favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="산재맵">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{escape(title)}">
<meta name="twitter:description" content="{escape(desc)}">
<meta name="twitter:image" content="{BASE}og-image.png">
<script type="application/ld+json">
{bc}
</script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" media="print" onload="this.media='all'">
<style>{CSS}</style>
</head>
<body>
<main>
<header>
  <a class="brand" href="../../">산재맵</a>
  <h1>{escape(sido)} 산재보험 지정의료기관(산재병원) {n_des:,}곳</h1>
  <p class="lead">근로복지공단 「산재보험 지정의료기관 현황정보」(공공데이터포털, {asof} 기준)와 소음성 난청 특진 의뢰기관 현황({hasof})을
     시·군·구별로 정리한 목록입니다. 특진 의뢰기관은 {n_hear:,}곳{f"이고, 그중 {n_only:,}곳은 지정의료기관 목록에는 없어 따로 표시했습니다" if n_only else "입니다"}.
     지정·해지가 수시로 있으니 방문 전에 병원이나 근로복지공단(1588-0075)에 확인하세요.</p>
  <a class="map" href="../../?sido={escape(sido)}">산재맵 지도에서 {escape(sido)} 보기</a>
  {summary}
</header>
<nav aria-label="시·군·구">시·군·구: """ + " · ".join(
        f'<a href="#{escape(g)}">{escape(g)}({len(by_sgg[g])})</a>' for g in sggs) + "</nav>"]
    for g in sggs:
        lst = sorted(by_sgg[g], key=lambda r: (not r["desig"], r["name"]))
        out.append(f'<h2 id="{escape(g)}">{escape(sido)} {escape(g)} {len(lst):,}곳</h2>\n<div class="tbl"><table>\n'
                   "<thead><tr><th>기관명</th><th>종류(이름 추정)</th><th>주소</th><th>전화</th><th>소음성 난청 특진</th></tr></thead><tbody>")
        for r in lst:
            kind = escape(kinds[r["kind"]]) if r["desig"] else '<span class="out">지정 목록 밖</span>'
            hear = "특진(" + escape(HSHORT.get(hkinds[r["hk"]], hkinds[r["hk"]])) + ")" if r["hk"] >= 0 else ""
            tel = tel_link(r["tel"])
            # 기관별 「지도」 — 산재맵이 ?id=기호 로 그 기관 팝업을 연다(위치 미확인은 목록으로)
            # 기호가 없는 기관(build_data.py EXTRA_HEARING)은 ?q=이름 으로 연다
            pin = f'id={quote(r["code"])}' if r["code"] else f'q={quote(r["name"])}'
            name = (f'{escape(r["name"])} <a class="pin" href="../../?{pin}">지도</a>' if r["lat"] is not None
                    else f'{escape(r["name"])} <span class="out">위치 미확인</span>')
            if r["lat"] is not None and r["approx"]:
                name += ' <span class="out">위치 대략</span>'
            out.append(f'<tr><td>{name}</td><td class="kind">{kind}</td><td class="addr">{escape(r["addr"])}</td>'
                       f'<td class="tel">{tel}</td><td class="hear">{hear}</td></tr>')
        out.append("</tbody></table></div>")
    out.append('<nav aria-label="다른 지역">다른 지역: ' + " · ".join(
        (f"<strong>{k}</strong>" if s == slug else f'<a href="../{s}/">{k}</a>') for k, s, _ in SIDO) + "</nav>")
    out.append(f"""<footer>개인이 만든 참고용 목록이며 근로복지공단 공식 서비스가 아닙니다 ·
자료: 공공데이터포털 <a href="{SRC_URL}">근로복지공단 산재보험 지정의료기관 현황정보</a>({asof} 기준) ·
소음성 난청 특진 의뢰기관은 포털 공개 자료가 아닌 {hasof} 현황에서 기관명·주소·전화번호만 실었습니다 ·
종류는 원자료에 없어 기관명으로 추정했습니다 · <a href="../../">산재맵 지도</a></footer>
</main>
</body>
</html>
""")
    return "\n".join(out), n_des, n_only


def main():
    d = json.loads(DATA.read_text(encoding="utf-8"))
    meta, F = d["meta"], d["meta"]["fields"]
    rows = [dict(zip(F, r)) for r in d["rows"]]
    known = {s for s, _, _ in SIDO}
    stray = Counter(r["sido"] for r in rows if r["sido"] not in known)
    if stray:
        sys.exit(f"시도 17곳 밖의 행이 있다 — SIDO 표를 고칠 것: {dict(stray)}")
    tot_des = tot_only = 0
    for sido, slug, full in SIDO:
        html, n_des, n_only = page(sido, slug, full, [r for r in rows if r["sido"] == sido],
                                   meta, meta["kinds"], meta["hkinds"])
        p = ROOT / "r" / slug / "index.html"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(html, encoding="utf-8", newline="\n")
        tot_des += n_des
        tot_only += n_only
        print(f"{sido:3} {slug:10} 지정 {n_des:5,} + 특진만 {n_only:3}")
    today = date.today().isoformat()
    urls = [(BASE, "1.0")] + [(f"{BASE}r/{s}/", "0.6") for _, s, _ in SIDO]
    (ROOT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>{u}</loc><lastmod>{today}</lastmod><changefreq>monthly</changefreq><priority>{pr}</priority></url>\n"
                  for u, pr in urls) + "</urlset>\n", encoding="utf-8", newline="\n")
    ok = tot_des + tot_only == len(rows) and tot_des == sum(r["desig"] for r in rows)
    print(f"합계 {tot_des + tot_only:,} = 지정 {tot_des:,} + 특진만 {tot_only} · 전체 행 {len(rows):,} → {'일치' if ok else '불일치!'}")
    if not ok:
        sys.exit(1)


if __name__ == "__main__":
    main()
