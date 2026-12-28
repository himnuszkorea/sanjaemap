"""산재보험 지정의료기관 현황(공공데이터포털 CSV) → data/hospitals.json (브이월드 지오코더로 좌표 부여)

사용: py -3 tools/build_data.py raw/<현황.csv> [--no-geocode]
- --no-geocode: 캐시에 있는 좌표만 쓰고 브이월드를 부르지 않는다(키 없이 화면 시험용).
- 원본: 공공데이터포털 「근로복지공단_산재보험 지정의료기관 현황정보」(data.go.kr/data/3044320), CP949 CSV.
  칸은 의료기관기호·의료기관명·우편번호·주소·전화번호 뿐이다 — 종류는 이름으로 추정한다.
- 좌표는 tools/geocode_cache.json 에 주소별로 저장해 재실행 때 다시 부르지 않는다(중단해도 이어받는다).
- 키는 저장소 루트 .env.local 의 VWORLD_KEY. 화면에 출력하지 않는다.
- 지오코딩 규칙(clean·candidates·geocode·OVERRIDE·INCHEON)은
  claude-code/gj-hearing-clinic-map/build_data.py(청력 특진 지도)에서 옮겨 왔다. 고칠 일이 있으면 두 곳을 같이 본다.
"""
import csv, json, re, ssl, sys, threading, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "tools" / "geocode_cache.json"
OUT = ROOT / "data" / "hospitals.json"
# 청력 특진 의뢰기관 표시용(있으면 쓴다). 같은 작업 루트의 특진 지도 데이터.
HEARING = ROOT.parent / "claude-code" / "gj-hearing-clinic-map" / "data" / "clinics.json"
HEARING_CACHE = HEARING.parent.parent / "geocode_cache.json"

ctx = ssl.create_default_context()
ctx.verify_flags &= ~ssl.VERIFY_X509_STRICT
ctx.set_ciphers("DEFAULT:@SECLEVEL=0")  # 공단 망 TLS 인터셉트 CA 키가 짧다

SIDO = {"서울시": "서울특별시", "전남광주": "전남광주통합특별시",
        "대구시": "대구광역시", "인천시": "인천광역시", "울산시광역시": "울산광역시"}  # 원본 표기 → 지오코더가 아는 표기
OVERRIDE = {
    "서울 동작구 신대방2동 시립보라매병원": "서울특별시 동작구 보라매로5길 20",
    "울산 동구 방어진순환도로 877 (전하동)": "울산광역시 동구 대학병원로 25",
    "경기도 고양시 일산구대화동 2240번지": "경기도 고양시 일산서구 주화로 170",
    # 2026-10-22 위치 미확인 12곳 중 10곳 — 옛 행정구역·붙여 쓴 주소·없는 도로명. 브이월드 장소 검색(이름·동 일치)과 웹 검색으로 현행 주소 확인.
    # 교하하나의원·교하제일의원(파주 교하읍 동패리 3011-3·3012-3)은 현행 주소를 찾지 못해 그대로 둔다.
    "경기 파주시 문산읍 문산리 37-19번지": "경기도 파주시 문산읍 문산로40번길 22",      # 문산서울정형외과의원
    "경기 파주시 문산읍 문산1리 10-105": "경기도 파주시 문산읍 문산리 10-105",          # 현대정형외과
    "경남 마산시 회원구 내서읍 호계리 362 동서병원": "경상남도 창원시 마산회원구 내서읍 호원로 265",
    "부산 부산진구 진남로572번길 7-14 동의의료원 (양정동)": "부산광역시 부산진구 양정로 62",  # 동의대학교부속한방병원(동의의료원 안)
    "경기 광명시 광명로 932-1 (광명동)": "경기도 광명시 오리로 971",                    # 윤정형외과의원(광명)
    "대전 중구 계백로 1727 (오류동)": "대전광역시 중구 계룡로 858",                      # 드림치과의원
    "경기 용인시 처인구 유방동 산 139-3번지": "경기도 용인시 처인구 백옥대로1313번길 49",  # 용인서울요양병원
    "세종시 보듬3로104-19 (아름동, 세석빌딩 303호)": "세종특별자치시 보듬3로 104-19",     # 아름한의원
    "세종  나성동 2-4생활권 스타타워 701-707,801-807호": "세종특별자치시 나성로 125-16",   # 세종스타치과(원본은 세종 뒤 빈칸 2개)
    "경상북도 포항시북구 새천년대로 713 (대흥동)": "경상북도 포항시 북구 새천년대로 713",  # 다솜의원
}
# 인천 행정구역 개편(2026.7.1.) — 옛 구 이름이면 새 구 이름으로도 찾아본다
INCHEON = {"중구": ["제물포구", "영종구"], "동구": ["제물포구"], "서구": ["서해구", "검단구"]}

# 화면 필터용 시도 약칭
SIDO_SHORT = {
    "서울": "서울", "서울특별시": "서울", "부산": "부산", "부산광역시": "부산", "대구": "대구", "대구광역시": "대구",
    "인천": "인천", "인천광역시": "인천", "광주": "광주", "광주광역시": "광주", "대전": "대전", "대전광역시": "대전",
    "울산": "울산", "울산광역시": "울산", "세종": "세종", "세종시": "세종", "세종특별자치시": "세종",
    "경기": "경기", "경기도": "경기", "강원": "강원", "강원도": "강원", "강원특별자치도": "강원",
    "충북": "충북", "충청북도": "충북", "충남": "충남", "충청남도": "충남",
    "전북": "전북", "전라북도": "전북", "전북특별자치도": "전북", "전남": "전남", "전라남도": "전남",
    "경북": "경북", "경상북도": "경북", "경남": "경남", "경상남도": "경남",
    "제주": "제주", "제주도": "제주", "제주특별자치도": "제주",  # 「전남광주」는 region() 이 구 이름으로 가른다
}
# 특진 현황(2026-10-07)보다 뒤에 추가된 청력검사 전문 의료기관 — 특진 지도 데이터에 없어 여기서 더한다.
# 좌표는 같은 건물(드림프라자)의 지정기관 「공감 정신건강의학과」(1022933) 좌표. 기호는 모른다(빈칸 → 링크 공유 버튼 없음).
# 특진 현황을 새로 받아 이 기관이 들어 있으면 여기서 지운다.
EXTRA_HEARING = [
    {"code": "", "name": "전주삼성이비인후과", "addr": "전북 전주시 덕진구 혁신로 697 401호", "tel": "063-716-9505",
     "kind": "청력검사전문의료기관", "lat": 35.873979, "lng": 127.074268},  # 2026-11-23 사용자 제공
]
# 청력 특진 의뢰기관 종류(특진 지도 원자료의 의료기관종류 + 공단 소속병원)
HKINDS = ["공단 소속병원", "상급종합병원", "종합병원", "청력검사전문의료기관"]
# 마지막 칸: 이름이 '의료법인 ○○의료재단'뿐인 곳(30곳 중 27곳)과 연구소·국립재활원 등 — 종류를 알 수 없다는 뜻을 이름에 담는다
KINDS = ["대학병원·의료원", "병원", "요양병원", "의원", "치과", "한방", "기타(법인명 등)"]


def load_key():
    return re.search(r"^VWORLD_KEY=(\S+)", (ROOT / ".env.local").read_text(encoding="utf-8-sig"), re.M).group(1)


def clean(addr):
    a = re.sub(r"\s+", " ", str(addr)).strip()
    head, _, rest = a.partition(" ")
    a = f"{SIDO.get(head, head)} {rest}".strip()
    a = re.sub(r"((?:로|길)\d+번길)(\d)", r"\1 \2", a)  # '심곡로100번길25' → '심곡로100번길 25'
    a = re.sub(r"(로|길)(\d+(?:-\d+)?)(?=\s|,|\(|$)", r"\1 \2", a)  # '성남대로1237' → '성남대로 1237'(안 띄우면 1237번길로 찾는다)
    a = re.sub(r"(?<![\d-])0*(\d+)-0+(?=\s|,|\(|$)", r"\1", a)  # '수정로 341-0' → '341', '00644-00000' → '644'
    return a


def candidates(addr):
    a = clean(OVERRIDE.get(addr, addr))
    m = re.match(r"(인천(?:광역시)?) (중구|동구|서구) (.*)", a)
    if m:
        for gu in INCHEON[m.group(2)]:
            yield from candidates_one(f"인천광역시 {gu} {m.group(3)}")
    yield from candidates_one(a)


def candidates_one(a):
    no_paren = re.sub(r"\s*\(.*?\)\s*", " ", a).strip()
    # 도로명+건물번호까지만. 번호 뒤가 끊기는 곳에서만 자른다 — 「삼전로13길 22」를 「삼전로13」에서 자르면
    # 브이월드가 다른 집을 찾아 준다(2026-12-27 고침)
    m = re.match(r"(.+?(?:로|길)\s?(?:지하\s?)?\d+(?:-\d+)?)(?=\s|,|$)", no_paren)
    if m and m.group(1) != no_paren:
        yield m.group(1)
    # 지번: 「구로4동 735-26호」 → 「구로동 735-26」, 「254번지 337호」 → 「254-337」
    p = parcel_core(a)
    if p and not road_core(a):
        head = PARCEL.split(parcel_text(a))[0].strip()
        yield f"{head} {p[0]} {p[1]}{p[2]}"
    yield a
    yield no_paren
    yield re.sub(r"번지.*$", "", no_paren).strip()  # 지번: '번지' 제거


def loose_candidates(addr):
    """맞는 주소를 못 찾았을 때만 쓰는 후보 — 같은 길의 가까운 집이 나온다. 결과는 「위치 대략」이다."""
    for a in candidates(addr):
        m = re.match(r"(.+?(?:로|길)\s?\d+(?:-\d+)?)", re.sub(r"\s*\(.*?\)\s*", " ", a).strip())
        if m:
            yield m.group(1)


ROAD = re.compile(r"([가-힣A-Za-z\d.]*(?:로|길))\s?(지하\s?)?(\d+(?:-\d+)?)(?=\s|,|$|번지|호)")
PARCEL = re.compile(r"(?<!\S)([가-힣\d.,]+(?:동|리|가))\s?(산\s?)?(\d+(?:-\d+)?)(?=\s|,|$|번지|호)")


def road_core(a):
    """주소 → (도로명, 건물번호). 「…로 6번길 12」는 「…로6번길 12」와 같게 본다. 도로명 주소가 아니면 None."""
    a = re.sub(r"\s+", " ", re.sub(r"[·ㆍ]", "", re.sub(r"\s*\(.*?\)", " ", a)))
    a = re.sub(r"(?<=\d)\s+(?=(?:번|가)?길\s?\d)", "", a)
    a = re.sub(r"(?<=[로길])\s+(?=\d+(?:번|가)?길)", "", a)
    m = ROAD.search(a)
    return (m[1], m[3]) if m else None


def parcel_text(a):
    a = re.sub(r"(\S+동)\s?\((\S+동)\)(?=\s*\d)", r"\2", a)  # 「공릉2동(공릉동) 680번지」 → 법정동
    a = re.sub(r"\s*\(.*?\)", " ", a)
    a = re.sub(r"(\d+)번지\s?(\d+)호", r"\1-\2", a)
    return re.sub(r"\s+", " ", a)


def parcel_core(a):
    """주소 → (법정동·리, 산, 번지). 「구로4동」 같은 행정동은 숫자를 뺀다."""
    m = PARCEL.search(parcel_text(a))
    return (re.sub(r"제?[\d.,]+(?=동$)", "", m[1]), "산 " if m[2] else "", m[3]) if m else None


def same_area(addr, refined):
    """시도·시군구·읍면이 같은가. 한쪽에만 적힌 칸은 넘어가고, 둘 다 적혀 있는데 다르면 다른 곳이다."""
    addr = clean(addr)
    (s1, g1), (s2, g2) = region(addr), region(refined)
    if not s1 or (s1 != s2 and not g1 == g2 == "군위군"):  # 군위군은 2023.7. 경북 → 대구
        return False
    towns = lambda a: {t[:-1] for t in re.findall(r"(?<!\S)([가-힣\d]+[읍면])(?!\S)", re.sub(r"\(.*?\)", " ", a))}  # 면이 읍으로 바뀐 곳이 있어 끝 글자는 뺀다
    t1, t2 = towns(addr), towns(refined)
    if t1 and t2 and not t1 & t2:
        return False
    if s1 == "세종" or not re.search(r"[시군구]$", g1):  # 시·군이 빠진 주소(「전북 삼례읍 …」)는 시도까지만 본다
        return True
    if s1 == "인천":  # 2026.7. 구 개편 — 옛 이름과 새 이름을 같게 본다
        return g1 == g2 or g2 in INCHEON.get(g1, []) or g1 in INCHEON.get(g2, [])
    split = lambda g: re.fullmatch(r"(\S+?시)\s?(\S+구)?|(\S+)", g).groups()
    (c1, d1, o1), (c2, d2, o2) = split(g1), split(g2)
    return (c1, o1) == (c2, o2) and (not d1 or not d2 or d1 == d2)


def same_address(addr, refined):
    """원본 주소와 지오코더가 돌려준 주소가 같은 곳인가(지역 + 길 이름·번호, 또는 동·번지)."""
    addr = clean(OVERRIDE.get(addr, addr))
    if not refined or not same_area(addr, refined):
        return False
    o = road_core(addr)
    if o:  # 「우암로 159」 → 「159-35」처럼 부번만 달라도 다른 건물이다(가까우니 「위치 대략」으로는 남는다)
        r = road_core(refined)
        return bool(r) and r == o
    p = parcel_core(addr)
    return bool(p) and not road_core(refined) and p == parcel_core(refined)


def near_enough(addr, refined):
    """주소는 다르지만 「위치 대략」으로 남겨도 되는가 — 시·군·구가 같고, 둘 다 동을 알면 동도 같아야 한다."""
    addr = OVERRIDE.get(addr, addr)
    if not refined or not same_area(addr, refined):
        return False
    dongs = lambda a: {re.sub(r"제?[\d.,]+(?=동$)", "", d) for d in re.findall(r"(?<![가-힣\d])[가-힣\d.]+(?:동|리)(?![가-힣\d])", a)}
    d1, d2 = dongs(addr), dongs(refined)
    return not d1 or not d2 or bool(d1 & d2)


def is_approx(addr, pt):
    """좌표가 「위치 대략」인가. 장소 검색(place)은 이름·지역을 이미 맞춰 본 것이라 그대로 믿는다."""
    return pt.get("type") != "place" and not same_address(addr, pt.get("refined"))


def needs_lookup(addr, cache):
    """새로 찾을 주소인가 — 캐시에 없거나, 주소가 안 맞는데 아직 다시 찾아보지 않은 것(approx 표시가 없다)."""
    pt = cache.get(addr)
    return not pt or ("approx" not in pt and is_approx(addr, pt))


_gate, _next = threading.Lock(), [0.0]


def pace(gap=0.2):
    """모든 갈래를 합쳐 초당 5건까지만 묻는다 — 몰아서 물으면 브이월드가 몇 분씩 전부 502·끊김으로 돌려준다(2026-12-27)."""
    with _gate:
        now = time.monotonic()
        wait = max(0.0, _next[0] - now)
        _next[0] = now + wait + gap
    time.sleep(wait)


def ask(cand, typ, key):
    q = {"service": "address", "request": "getcoord", "version": "2.0", "crs": "epsg:4326",
         "address": cand, "refine": "true", "simple": "false", "format": "json",
         "type": typ, "key": key}
    url = "https://api.vworld.kr/req/address?" + urllib.parse.urlencode(q)
    for attempt in range(6):  # 502·연결 끊김은 쉬었다 다시
        pace()
        try:
            with urllib.request.urlopen(url, timeout=20, context=ctx) as r:
                resp = json.loads(r.read().decode("utf-8"))["response"]
            break
        except (OSError, ValueError):
            if attempt == 5:
                raise
            time.sleep(2 ** attempt)
    if resp.get("status") == "ERROR":
        raise RuntimeError(resp.get("error"))
    if resp.get("status") != "OK":
        return None
    p = resp["result"]["point"]
    return {"lng": float(p["x"]), "lat": float(p["y"]), "q": cand, "type": typ,
            "refined": resp.get("refined", {}).get("text")}


def geocode(addr, key):
    """refine=true 라 브이월드는 비슷한 다른 주소도 돌려준다 — 원본과 같은 주소일 때만 그대로 쓰고,
    끝내 없으면 같은 동네의 것만 approx=True(「위치 대략」)로, 그것도 없으면 None(「위치 미확인」)."""
    near, tried = None, set()
    types = ("road",) if road_core(OVERRIDE.get(addr, addr)) else ("parcel", "road")
    for cands in (candidates(addr), loose_candidates(addr)):
        for cand in cands:
            if cand in tried:
                continue
            tried.add(cand)
            for typ in types:
                pt = ask(cand, typ, key)
                if not pt:
                    continue
                if same_address(addr, pt["refined"]):
                    return {**pt, "approx": False}
                if not near and near_enough(addr, pt["refined"]):
                    near = {**pt, "approx": True}
    return near


def kind_of(name):
    """의료기관 종류 — 원본에 칸이 없어 이름으로 추정한다(화면에 '이름 기준 추정'으로 표기).
    괄호('(의료법인)'·'(김포)')는 먼저 빼고 보고, 그래도 모르면 괄호 안('…의료재단(인창병원)')까지 본다."""
    k = _kind(re.sub(r"[(（].*?[)）]", "", name))
    return _kind(name) if k == KINDS[-1] else k


def _kind(n):
    if "치과" in n:
        return "치과"
    if re.search(r"한의원|한방", n):
        return "한방"
    if "요양병원" in n:
        return "요양병원"
    if re.search(r"대학교|대학병원|의료원|세브란스", n):
        return "대학병원·의료원"
    if "병원" in n:
        return "병원"
    if re.search(r"의원|과$|센터|클리닉|메디칼|메디컬", n):
        return "의원"
    return KINDS[-1]


def region(addr):
    """주소 → (시도 약칭, 시군구). '경기 수원시 장안구' → ('경기', '수원시 장안구')."""
    t = re.sub(r"\s*\(.*?\)", "", addr).split()
    if not t:
        return "", ""
    if t[0] in ("전남광주", "전남광주통합특별시"):  # 2026.7. 통합 — 구 이름이면 광주, 아니면 전남(app.js 소속기관과 같은 규칙)
        sido = "광주" if len(t) > 1 and re.fullmatch(r"동구|서구|남구|북구|광산구", t[1]) else "전남"
    else:
        sido = SIDO_SHORT.get(t[0], "")
    if not sido:
        return "", ""
    if sido == "세종":
        return sido, "세종시"
    rest = t[1:]
    if not rest:
        return sido, ""
    sgg = rest[0]
    if sgg.endswith("시") and len(rest) > 1 and re.fullmatch(r"\S+구", rest[1]):
        sgg += " " + rest[1]
    return sido, sgg


def place_key(r):
    return f'장소|{r["의료기관명"].strip()}|{r["주소"].strip()}'


def name_core(n):
    return re.sub(r"[(（][^)）]*[)）]|의료법인|재단법인|학교법인|\s", "", n)


def place_search(name, addr, key):
    """브이월드 검색 API(장소)로 '<시군구> <기관명>'을 찾는다. 결과 주소의 시도·시군구와 원본이 같고 이름이 겹칠 때만 쓴다."""
    sido, sgg = region(clean(addr))
    if not sido:
        return None
    core = name_core(name)
    # 원본에 도로명이 있으면 결과도 같은 도로여야 한다(같은 시의 동명 기관 — 예: 경동한의원 처인구↔기흥구 — 을 막는다)
    m = re.search(r"(\S+(?:로|길))\s?\d", re.sub(r"[·ㆍ]", "", clean(addr)))
    road_name = m.group(1) if m and not re.search(r"\d+(?:리|동)$", m.group(1)) else None
    q = {"service": "search", "request": "search", "version": "2.0", "size": "10", "type": "place",
         "query": f"{sgg.split()[0] if sgg else sido} {core}", "format": "json", "errorformat": "json", "key": key}
    url = "https://api.vworld.kr/req/search?" + urllib.parse.urlencode(q)
    with urllib.request.urlopen(url, timeout=20, context=ctx) as r:
        resp = json.loads(r.read().decode("utf-8"))["response"]
    time.sleep(0.05)
    for it in (resp.get("result") or {}).get("items", []):
        ad = it.get("address") or {}
        road = ad.get("road") or ad.get("parcel") or ""
        s2, g2 = region(road)
        title = name_core(it.get("title", "").split("/")[-1])
        if s2 != sido or (sgg and g2 != sgg):
            continue
        if road_name and road_name not in re.sub(r"[·ㆍ]", "", road):
            continue
        if len(core) >= 3 and (core in title or (len(title) >= 3 and title in core)):
            return {"lng": float(it["point"]["x"]), "lat": float(it["point"]["y"]), "q": q["query"], "type": "place",
                    "refined": road}
    return None


def in_korea(pt):
    return pt and 33.0 <= pt["lat"] <= 38.7 and 124.5 <= pt["lng"] <= 131.0


def main(src, no_geocode=False):
    with open(src, encoding="cp949", newline="") as f:
        rows = list(csv.DictReader(f))
    need = ["의료기관기호", "의료기관명", "우편번호", "주소", "전화번호"]
    if not rows or list(rows[0].keys())[:5] != need:
        sys.exit(f"칸 이름이 예상과 다르다: {list(rows[0].keys()) if rows else '빈 파일'}")

    if CACHE.exists():
        cache = json.loads(CACHE.read_text(encoding="utf-8"))
    elif HEARING_CACHE.exists():  # 처음엔 특진 지도의 좌표 캐시로 시작(같은 주소 재호출 없음)
        cache = json.loads(HEARING_CACHE.read_text(encoding="utf-8"))
    else:
        cache = {}

    todo = list(dict.fromkeys(r["주소"].strip() for r in rows if needs_lookup(r["주소"].strip(), cache)))
    if no_geocode:
        todo = []
    key = load_key() if todo else None
    print(f"{len(rows)}행, 좌표 캐시 있음 {len(rows) - sum(1 for r in rows if not cache.get(r['주소'].strip()))}행, 새로 찾을 주소 {len(todo)}개", flush=True)
    lock, done, errors = threading.Lock(), [0], []

    def work(addr):
        try:
            pt = geocode(addr, key)
        except Exception as e:  # 한 건이 끝내 안 되면 캐시에 넣지 않고 넘어간다(다음 실행 때 다시 찾는다)
            with lock:
                errors.append(f"{addr} ({e})")
            return
        with lock:
            cache[addr] = pt
            done[0] += 1
            if done[0] % 50 == 0:
                CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
                print(f"  {done[0]}/{len(todo)}", flush=True)

    try:
        with ThreadPoolExecutor(4) as ex:
            list(ex.map(work, todo))
    finally:
        if todo:
            CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
    if errors:
        print(f"호출 오류로 건너뜀 {len(errors)}건 — 다시 실행하면 이것만 다시 찾는다:")
        for e in errors[:20]:
            print("  오류:", e)

    # 주소로 못 찾은 곳은 기관명을 장소 검색으로 찾는다(주소가 옛 번지·오기인 경우가 많다). 지역·이름이 맞아야 쓴다.
    if not no_geocode:
        for r in rows:
            if cache.get(r["주소"].strip()):
                continue
            pk = place_key(r)
            if not cache.get(pk):
                key = key or load_key()
                try:
                    cache[pk] = place_search(r["의료기관명"], r["주소"], key)
                except Exception as e:
                    print("  장소 검색 오류:", r["의료기관명"], e)
        CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")

    # 청력 특진 의뢰기관(특진 지도와 같은 기준 — 비고 기재 기관 제외). 지정 목록과는 기호로, 기호가 없거나 다르면
    # 같은 시도 안의 이름으로 맞춘다(공단 소속병원은 기호가 비어 있고, 충주의료원은 특진 현황의 기호가 한 자리 다르다).
    hdata = json.loads(HEARING.read_text(encoding="utf-8")) if HEARING.exists() else {"clinics": [], "offices": [], "meta": {}}
    hclin = [c for c in hdata["clinics"] if not c.get("note")]
    # 특진 현황은 공공데이터가 아니다 — 기관명·주소·대표전화만 싣고, 휴대전화(010 등)는 뺀다(2026-12-27 사용자 결정)
    hclin = [{**c, "tel": "" if re.match(r"\s*01\d", c.get("tel", "")) else c.get("tel", "")} for c in hclin]
    hclin += [c for c in EXTRA_HEARING if not any(name_core(c["name"]) == name_core(h["name"]) for h in hclin)]
    by_code = {r["의료기관기호"].strip(): i for i, r in enumerate(rows)}
    by_name = {(region(r["주소"])[0], name_core(r["의료기관명"])): i for i, r in enumerate(rows)}
    hmatch, honly = {}, []
    for c in hclin:
        i = by_code.get(c["code"])
        if i is None:
            i = by_name.get((region(c["addr"])[0], name_core(c["name"])))
        if i is None:
            honly.append(c)
        else:
            hmatch[i] = c

    # 특진 현황의 연락처가 대표전화와 다르면 싣지 않는다 — 담당자 직통일 수 있다(공개는 대표전화까지, 2026-12-27 동성)
    out, failed, by_place = [], [], 0
    for i, r in enumerate(rows):
        addr = re.sub(r"\s+", " ", r["주소"]).strip()
        pt = cache.get(r["주소"].strip())
        if not pt and cache.get(place_key(r)):
            pt = cache[place_key(r)]
            by_place += 1
        ok = in_korea(pt)
        sido, sgg = region((pt or {}).get("refined") or addr)
        if not sido:
            sido, sgg = region(addr)
        zipc = r["우편번호"].strip()
        h = hmatch.get(i)
        approx = int(bool(ok) and is_approx(r["주소"].strip(), pt))
        if h and h.get("lat") and not ok:  # 지정 목록 주소로 못 찾았으면 특진 지도 좌표를 쓴다
            pt, ok = {"lat": h["lat"], "lng": h["lng"]}, True
        tel = r["전화번호"].strip()
        out.append([
            r["의료기관기호"].strip(), r["의료기관명"].strip(), zipc.zfill(5) if zipc.isdigit() else zipc,
            addr, tel, KINDS.index(kind_of(r["의료기관명"])), sido, sgg,
            round(pt["lat"], 6) if ok else None, round(pt["lng"], 6) if ok else None,
            HKINDS.index(h["kind"]) if h else -1, 1, approx,
        ])
        if not ok:
            failed.append(f'{r["의료기관명"]} | {addr}')
    for c in honly:  # 특진만 하는 곳(지정 목록에 없음) — 특진 지도의 주소·좌표를 그대로 쓴다
        sido, sgg = region(c.get("addr_std") or c["addr"])
        if not sido:  # 정제 주소가 '전남광주통합특별시'(2026.7. 통합)면 원본 표기로 광주·전남을 가른다
            sido, sgg = region(c["addr"])
        out.append([c["code"], c["name"], "", re.sub(r"\s+", " ", c["addr"]).strip(), c.get("tel", "").strip(),
                    KINDS.index(kind_of(c["name"])), sido, sgg, c.get("lat"), c.get("lng"),
                    HKINDS.index(c["kind"]), 0, 0])

    okeep = ("name", "short", "kind", "addr", "area", "url", "lat", "lng")
    offices = [{k: o.get(k, "") for k in okeep} for o in hdata.get("offices", []) if o.get("lat")]

    m = re.search(r"(\d{8})", Path(src).stem)
    asof = f"{m[1][:4]}-{m[1][4:6]}-{m[1][6:]}" if m else ""
    hm = re.search(r"\((\d{4})(\d{2})(\d{2})", hdata["meta"].get("source", ""))
    meta = {"title": "근로복지공단 산재보험 지정의료기관 현황정보", "asof": asof,
            "source": "공공데이터포털 data.go.kr/data/3044320 (근로복지공단)",
            "hearing_asof": f"{hm[1]}-{hm[2]}-{hm[3]}" if hm else "",
            "offices_fetched": hdata["meta"].get("offices_fetched", ""),
            "built": date.today().isoformat(), "count": len(rows), "geocoded": len(rows) - len(failed),
            "fields": ["code", "name", "zip", "addr", "tel", "kind", "sido", "sgg", "lat", "lng", "hk", "desig", "approx"],
            "kinds": KINDS, "hkinds": HKINDS}
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps({"meta": meta, "rows": out, "offices": offices}, ensure_ascii=False, separators=(",", ":")),
                   encoding="utf-8")
    print(f"{OUT.name} {OUT.stat().st_size // 1024}KB · 지정 {len(rows)}곳 · 좌표 {len(rows) - len(failed)}(장소 검색 {by_place}) · 위치 대략 {sum(r[-1] for r in out)} · 실패 {len(failed)}")
    print(f"청력 특진 {len(hclin)}곳 = 지정 목록과 같은 기관 {len(hmatch)} + 특진만 {len(honly)} · 공단 소속기관 {len(offices)}곳")
    from collections import Counter
    print("종류:", dict(Counter(KINDS[r[5]] for r in out[:len(rows)])))
    print("시도:", dict(Counter(r[6] or "?" for r in out)))
    for f in failed:
        print("  실패:", f)

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    sys.stdout.reconfigure(encoding="utf-8")
    main(sys.argv[1], "--no-geocode" in sys.argv[2:])
