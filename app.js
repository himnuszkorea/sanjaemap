// 산재맵(산재보험 지정의료기관 검색지도) — data/hospitals.json(tools/build_data.py 생성)을 읽어 그린다.
// 표식(2026-12-22): 모양 = 찾는 곳(색 원 산재병원 · 갈색 테두리 원 청력 특진 · 보라 네모 공단 소속기관 · 청록 마름모 약국), 글자 = 종류의 첫 글자.
// 산재병원의 색은 언제나 종류만 뜻한다(파랑 병원급 · 초록 의원 · 자주 한방 · 청록빛 파랑 치과 · 회색 기타). 묶음은 종류 비율을 테두리 색으로, 그 안의 특진 기관 수를 모서리 「특 8」로 보인다.
// 특진 테두리가 점선이면 지정의료기관 목록에 없는 곳, 숫자는 여러 곳(숫자만 = 묶음, 「N곳」 = 같은 건물). 금색은 지도에서 고른 곳에만 쓴다.
// 출발지·거리·길찾기·브이월드 검색·소속기관 표시는 청력 특진 지도(gj-hearing-clinic-map/index.html)와 같은 방식이다.
"use strict";
const VWORLD_KEY = window.VWORLD_KEY || "";
const VER = "20261228a";  // index.html 의 ?v= 와 같이 올린다(Pages 캐시 10분)
const HEARING_MAP = "https://gj-hearing-clinic-map.vercel.app/";
const REPORT = "https://github.com/himnuszkorea/sanjaemap/issues/new";  // 오류 제보 창구
const SIDO_ORDER = ["서울","부산","대구","인천","광주","대전","울산","세종","경기","강원","충북","충남","전북","전남","경북","경남","제주"];
const LIST_STEP = 200;  // 목록은 200곳씩 그린다(6천여 곳을 한 번에 그리면 느리다)
const HSHORT = {"공단 소속병원": "공단 소속병원", "상급종합병원": "상급종합", "종합병원": "종합병원", "청력검사전문의료기관": "청력검사 전문"};

const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const $ = id => document.getElementById(id);
// 검색 비교용: 전각 괄호·전각 공백을 반각으로(NFKC), 빈칸은 뺀다 — '인제대학교상계백병원'으로도 '인제대학교 상계백병원'이 찾힌다
const norm = s => String(s ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const SIDO_SHORT = {"서울특별시":"서울","부산광역시":"부산","대구광역시":"대구","인천광역시":"인천","광주광역시":"광주","대전광역시":"대전",
  "울산광역시":"울산","세종특별자치시":"세종","경기도":"경기","강원특별자치도":"강원","충청북도":"충북","충청남도":"충남",
  "전북특별자치도":"전북","전라남도":"전남","경상북도":"경북","경상남도":"경남","제주특별자치도":"제주"};

// 검색어가 시도 이름이면 그 시도의 기관을 모두 찾는다 — 자료마다 「전남」·「전라남도」·「전남광주」로 표기가 다르다(2026-12-28)
const JNGJ = /^전남광주(통합특별시)?/;  // 2026.7. 통합. 자료에서는 구 이름으로 광주·전남을 가른다
const sidoWord = w => JNGJ.test(w) && w.replace(JNGJ, "") === "" ? ["광주", "전남"] : SIDO_SHORT[w] ? [SIDO_SHORT[w]] : SIDO_ORDER.includes(w) ? [w] : null;

// ── 지도 ───────────────────────────────────────────
const map = L.map("map", {minZoom: 6, maxZoom: 19, zoomSnap: 0.5, preferCanvas: true, zoomControl: false}).setView([36.3, 127.8], 7);
// 확대 단추는 오른쪽 아래 — 왼쪽 위에 두면 휴대폰에서 팝업의 기관명을 가린다(2026-12-22)
L.control.zoom({position: "bottomright", zoomInTitle: "확대", zoomOutTitle: "축소"}).addTo(map);
const vworld = L.tileLayer(`https://api.vworld.kr/req/wmts/1.0.0/${VWORLD_KEY}/Base/{z}/{y}/{x}.png`, {
  minZoom: 6, maxZoom: 19, attribution: "© 국토교통부 브이월드"
}).addTo(map);
// 브이월드 타일이 연달아 실패하거나(장애·키 문제) 답이 없으면(2026-12-22 몇 분간 무응답) 빈 화면 대신 OpenStreetMap 으로 바꾼다.
// 답이 없을 때는 tileerror 도 오지 않으므로, 타일을 기다리는 동안 TILE_WAIT 안에 한 장도 안 오면 장애로 본다.
const TILE_WAIT = 8000;
let tileOk = 0, tileErr = 0, tileTimer = 0;
let mapSrc = "배경지도 © 국토교통부 브이월드";  // 하단 출처 — 대체 지도로 바뀌면 함께 바꾼다
function useOsm(){
  clearTimeout(tileTimer);
  mapSrc = "배경지도 © OpenStreetMap contributors(브이월드 장애 대체)";
  if ($("mapSrc")) $("mapSrc").textContent = mapSrc;
  map.removeLayer(vworld); vworld.off();
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    minZoom: 6, maxZoom: 19, attribution: "© OpenStreetMap contributors (브이월드 장애 대체)"
  }).addTo(map);
}
function watchTiles(){
  clearTimeout(tileTimer);
  if (vworld.isLoading()) tileTimer = setTimeout(useOsm, TILE_WAIT);
}
vworld.on("loading", watchTiles);
vworld.on("load", () => clearTimeout(tileTimer));
vworld.on("tileload", () => { tileOk++; watchTiles(); });
vworld.on("tileerror", () => { if (++tileErr >= 4 && tileErr > tileOk) useOsm(); });
watchTiles();  // 첫 loading 은 위에서 지도에 얹을 때 이미 지나갔다
// 같은 좌표 기관을 묶은 표식(options.n)은 그 수만큼 센다 — 아니면 묶음 숫자가 실제 기관 수보다 작게 나온다
const childN = g => g.getAllChildMarkers().reduce((s, m) => s + (m.options.n || 1), 0);
let pendingFocus = null;  // ?id= 로 열 때: 묶음에 표식이 다 들어간 뒤 그 기관을 연다(chunkedLoading 은 나눠서 넣는다)
// 여러 곳 표식(알약 모양) — 글자 수에 맞춰 폭을 정한다
const pill = (cls, text) => { const w = Math.max(38, 20 + text.length * 8); return L.divIcon({className: "", html: `<div class="mk pill ${cls}">${text}</div>`, iconSize: [w, 28], iconAnchor: [w / 2, 14], popupAnchor: [0, -14]}); };
// 종류 색 계열: h 병원급(대학병원·병원·요양병원) c 의원 o 한방 d 치과 e 기타 — style.css 의 --g-* 색을 쓴다
const KGROUP = {"대": "h", "병": "h", "요": "h", "의": "c", "한": "o", "치": "d"};
const kg = kindName => KGROUP[kindName[0]] || "e";
// 여러 곳을 종류 비율 테두리로 보이는 표식. groups = 기관마다의 색 계열, hear = 그 안의 특진 기관 수(모서리 배지)
function ring(groups, text, hear = 0){
  const n = groups.length, w = Math.max(n < 10 ? 34 : n < 100 ? 40 : 46, 22 + text.length * 7);
  let a = 0;
  const seg = ["h", "c", "o", "d", "e"].map(k => {
    const c = groups.filter(g => g === k).length, from = a;
    a += c / n * 360;
    return c ? `var(--g-${k}) ${from.toFixed(1)}deg ${a.toFixed(1)}deg` : "";
  }).filter(Boolean);
  return L.divIcon({className: "", html: `<div class="ring" style="background:conic-gradient(${seg.join(",")})"><b>${text}</b>${hear ? `<i class="rh">특 ${hear}</i>` : ""}</div>`,
                    iconSize: [w, w], iconAnchor: [w / 2, w / 2], popupAnchor: [0, -w / 2]});
}
// 한 곳 표식 · 목록 배지: 종류 이름의 첫 글자를 넣는다
const pin = (cls, ch) => L.divIcon({className: "", html: `<div class="mk ${cls}"><span>${ch}</span></div>`, iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -13]});
const badge = (cls, ch) => `<span class="mk sm ${cls}" aria-hidden="true"><span>${ch}</span></span>`;
// markercluster 는 휴대폰(사용자 에이전트로 판단)에서만 화면 밖 표식을 여유 없이 지운다. 긴 상세창을 열면 지도가 밀려
// 표식이 화면 끝을 벗어나는데, 그 순간 표식이 지워지며 상세창도 닫혔다(같은 건물 묶음을 목록·?id= 로 열 때). PC 처럼 한 화면씩 여유를 둔다(2026-12-28)
const keepNear = g => { g._getExpandedVisibleBounds = function(){ return this._checkBoundsMaxLat(this._map.getBounds().pad(1)); }; return g; };
const hearCls = c => "mk-hear" + (c.desig ? "" : " out");
const cluster = L.markerClusterGroup({showCoverageOnHover: false, maxClusterRadius: 50, chunkedLoading: true,
  disableClusteringAtZoom: 17,
  iconCreateFunction: g => {
    const ms = g.getAllChildMarkers();
    return ring(ms.flatMap(m => m.options.groups), childN(g).toLocaleString(), ms.reduce((s, m) => s + m.items.filter(c => c.asHear).length, 0));
  },
  chunkProgress: (done, total) => {
    cluster.busy = done < total;
    // 바로 열지 않고 한 박자 미룬다 — 특진 묶음(hcluster)은 이 묶음 다음에 채워진다
    if (done === total && pendingFocus) { const c = pendingFocus; pendingFocus = null; setTimeout(() => focus(c)); }
  }});
// 「특진 기관만 보기」일 때 쓰는 묶음(갈색 테두리). 함께 볼 때는 병원 묶음(cluster)에 합친다 — 따로 묶으니 전국 화면에서
// 특진 묶음 22개 중 20개가 병원 묶음과 겹쳐 서로 가렸다(2026-12-22)
const hcluster = L.markerClusterGroup({showCoverageOnHover: false, maxClusterRadius: 40, disableClusteringAtZoom: 14,
  iconCreateFunction: g => pill("mk-hear", childN(g).toLocaleString())});
const ofcLayer = L.layerGroup();  // 78곳이라 묶지 않는다
// 산재 지정약국(2만 5천여 곳, 2026-11-18) — 「지정약국 함께 보기」를 켤 때만 data/pharm.json 을 읽고 따로 묶는다
const phLayer = L.markerClusterGroup({showCoverageOnHover: false, maxClusterRadius: 50, chunkedLoading: true, disableClusteringAtZoom: 17,
  chunkProgress: (done, total) => { phLayer.busy = done < total; },
  iconCreateFunction: g => pill("mk-ph", "◆ " + childN(g).toLocaleString())});
// 팝업이 열린 표식은 금색으로 바꿔 어느 곳을 골랐는지 보이게 한다
map.on("popupopen popupclose", e => {
  const el = e.popup._source?._icon;
  if (el) el.classList.toggle("sel", e.type === "popupopen");
  pick(e.type === "popupopen" ? e.popup._source?.items : null);
});
[phLayer, cluster, hcluster].forEach(keepNear);
map.addLayer(phLayer); map.addLayer(cluster); map.addLayer(hcluster); map.addLayer(ofcLayer);

// ── 휴대폰: 지도/목록 탭(2026-11-18) ───────────────
// 전에는 지도 아래로 필터·목록이 길게 이어져 지도는 두 손가락으로만 움직였다. 이제 한 화면에 지도 또는 목록 하나만 보이므로
// 지도는 한 손가락으로 끈다. 숨은 지도에서는 fitBounds 가 크기 0으로 계산되므로 맞춤은 지도 탭으로 돌아올 때 한다(fitTo).
const mobile = matchMedia("(max-width:760px)");
let tab = "map", pendingFit = null;
const mapHidden = () => mobile.matches && tab !== "map";
function fitTo(b, opt){ if (mapHidden()) pendingFit = [b, opt]; else map.fitBounds(b, opt); }
function setTab(t){
  tab = t;
  document.documentElement.dataset.tab = t;
  document.querySelectorAll("#tabs [data-tab]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === t)));
  if (t === "map") {
    map.invalidateSize();
    if (pendingFit) { const [b, o] = pendingFit; pendingFit = null; map.fitBounds(b, o); }
  } else scrollTo(0, 0);
}
document.querySelectorAll("#tabs [data-tab]").forEach(b => b.onclick = () => setTab(b.dataset.tab));
// 빠른 찾기 막대: 휴대폰은 지도 위(탭 위), PC 는 왼쪽 패널 맨 위
function placeQuick(){
  if (mobile.matches) $("tabs").before($("quick")); else $("side").prepend($("quick"));
  $("orgQ").placeholder = mobile.matches ? "출발지 · 지도 길게 누르기" : "출발지 주소·장소";
  map.invalidateSize();
}
placeQuick(); setTab("map");
mobile.addEventListener("change", () => { placeQuick(); setTab(tab); });

// ── 출발지와 직선거리 ───────────────────────────────
let origin = null, sortBy = "name";
const rad = d => d * Math.PI / 180;
function kmFrom(c){
  if (!origin || c.lat == null) return null;
  const a = Math.sin(rad(c.lat - origin.lat) / 2) ** 2 +
            Math.cos(rad(origin.lat)) * Math.cos(rad(c.lat)) * Math.sin(rad(c.lng - origin.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}
const fmtKm = d => d < 1 ? `${Math.round(d * 1000)}m` : `${d < 10 ? d.toFixed(1) : Math.round(d)}km`;

// 길찾기 링크. 카카오는 WGS84 좌표를 그대로, 네이버 웹지도는 EPSG:3857(웹 메르카토르) 좌표를 받는다.
const label = s => String(s).replace(/[,/]/g, " ").trim();
const merc = (lat, lng) => [lng * 20037508.34 / 180,
  Math.log(Math.tan((90 + lat) * Math.PI / 360)) / (Math.PI / 180) * 20037508.34 / 180].map(v => v.toFixed(1));
function kakaoUrl(c){
  const to = `to/${encodeURIComponent(label(c.name))},${c.lat},${c.lng}`;
  return "https://map.kakao.com/link/" +
    (origin ? `from/${encodeURIComponent(label(origin.name))},${origin.lat},${origin.lng}/` : "") + to;
}
function naverUrl(c){
  const seg = (p, n) => `${merc(p.lat, p.lng).join(",")},${encodeURIComponent(label(n))},,`;
  return `https://map.naver.com/p/directions/${origin ? seg(origin, origin.name) : "-"}/${seg(c, c.name)}/-/car`;
}
// 전화 걸기용 번호. 원자료에 내선(-706)·범위(~5)·자리 모자란 번호가 섞여 있어, 걸 수 있는 것만 돌려주고 아니면 "" (2026-12-27)
// tools/build_pages.py 의 dial() 과 같은 규칙 — 고치면 둘 다 고친다(check.py 가 비교한다)
function dial(t){
  const p = String(t).split(/[~,/]/)[0].split("-").map(s => s.replace(/[^0-9]/g, "")).filter(Boolean);
  if (/^1[5689]\d\d$/.test(p[1] || "")) p.shift();  // 02-1588-6853 → 1588-6853
  if (/^1[5689]\d\d$/.test(p[0] || "")) return /^\d{4}$/.test(p[1] || "") ? p[0] + p[1] : "";
  // 하이픈 자리가 틀려도(032-5000-112) 숫자가 맞으면 건다. 국번이 네 자리면 지역번호가 따로 떨어져 있어야 한다(0432-224-2275 는 자리가 넘친 것)
  const n = p.slice(0, 3).join("");
  return /^(02\d{7,8}|0[3-6][1-5]\d{7}|(070|01\d)\d{7,8}|050\d{8,9})$/.test(n) || (/^0[3-6][1-5]$/.test(p[0] || "") && /^\d{11}$/.test(n)) ? n : "";
}
const telHref = t => "tel:" + dial(t);
const routeLinks = c => c.lat == null ? "" :
  `<a class="kakao" href="${esc(kakaoUrl(c))}" target="_blank" rel="noopener">카카오 길찾기</a>` +
  `<a class="naver" href="${esc(naverUrl(c))}" target="_blank" rel="noopener">네이버 길찾기</a>`;
const goLinks = c =>
  `<div class="go">${dial(c.tel) ? `<a class="tel" href="${esc(telHref(c.tel))}">전화 ${esc(c.tel)}</a>` : c.tel ? `<span class="tel-x">전화 확인 필요</span>` : ""}${routeLinks(c)}</div>`;

// 기관 링크(?id=기호) 공유 — 팝업 아래 작은 줄. 기관별 제보 링크는 두지 않는다(목록은 매년 갱신 때 일괄 정리, 10-22 사용자 결정)
const shareUrl = c => `${location.origin}${location.pathname}?id=${encodeURIComponent(c.code)}`;
const subLinks = c => !c.code ? "" : `<div class="pop-sub"><button type="button" class="share" data-code="${esc(c.code)}">링크 공유</button></div>`;
document.addEventListener("click", async e => {
  const b = e.target.closest("button.share");
  if (!b) return;
  const c = H.find(x => x.code === b.dataset.code), url = shareUrl(c);
  try {
    if (navigator.share && mobile.matches) await navigator.share({title: `${c.name} — 산재맵`, url});
    else { await navigator.clipboard.writeText(url); b.textContent = "주소 복사됨"; }
  } catch (err) {
    if (err.name !== "AbortError") prompt("이 주소를 복사하세요", url);
  }
});

// ── 자료 읽기 ──────────────────────────────────────
let PH = null, phLoad = null, RMETA = null, phit = [];  // 약국 · 재활인증 자료(build_extra.py)
let H = [], KINDS = [], HKINDS = [], META = {}, offices = [], sites = [], allBounds = null;
const OKINDS = [
  {k: "지역본부·지사", m: ["공단 본부", "지역본부", "지사"]},
  {k: "질병판정위원회", m: ["업무상질병판정위원회"]},
  {k: "특고센터", m: ["특수형태근로종사자센터"]}
];
const OLABEL = {"공단 본부": "본부", "지역본부": "지역본부", "지사": "지사", "특수형태근로종사자센터": "특고센터", "업무상질병판정위원회": "질병판정위"};
const OLETTER = {"공단 본부": "공", "지역본부": "본", "지사": "지", "특수형태근로종사자센터": "특", "업무상질병판정위원회": "질"};

const getJson = u => fetch(`${u}?v=${VER}`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
// 재활인증 목록은 작아서 함께 읽는다(없거나 실패해도 지도는 뜬다)
Promise.all([getJson("data/hospitals.json"), getJson("data/rehab.json").catch(() => null)]).then(([d, r]) => init(d, r))
  .catch(err => { $("sub").hidden = false; $("sub").textContent = `자료를 불러오지 못했습니다(${err.message}).`; });

// 지사의 담당 구역 글 → 「시도|시군구」 모음. 표기가 제각각이라(「(경기도) 의정부시 …(강원특별자치도) 철원군」·「화순, 곡성」·
// 세종지사의 「유성구, 논산시」) 앞에 나온 시도를 따르고, 그 시도에 없는 이름은 전국에 하나뿐일 때만 그곳으로 본다(2026-12-28).
// known: 시군구 첫 토막 → 그 이름이 있는 시도들. tools/check.py 가 모든 시군구에 담당 지사가 있는지 센다
function coverOf(area, sido, known){
  const out = new Set();
  const words = area.replace(/전남광주(통합특별시)?\s*\(광산구 제외\)/, "전남광주 동구 서구 남구 북구")
    .replace(/\([^)]*(제외|한함)[^)]*\)/g, " ").split(/[\s,·/()]+/).filter(Boolean);
  let at = [sido];
  words.forEach(w => {
    const s = sidoWord(w);
    if (s) {
      at = s;
      if (words.length === 1) known.forEach((v, g) => s.forEach(x => { if (v.has(x)) out.add(x + "|" + g); }));  // 「제주특별자치도」 전체
      return;
    }
    const g = [w, w + "군", w + "시"].find(x => known.has(x));
    if (!g) return;
    const v = known.get(g), hit = at.find(x => v.has(x)) || (v.size === 1 ? [...v][0] : "");
    if (hit) out.add(hit + "|" + g);
  });
  // 인천 구 개편(2026.7.1.) 전 이름으로 남은 기관
  if (out.has("인천|제물포구")) ["인천|중구", "인천|동구"].forEach(x => out.add(x));
  if (out.has("인천|서해구")) out.add("인천|서구");
  return out;
}

function init(d, rh){
  META = d.meta; KINDS = d.meta.kinds; HKINDS = d.meta.hkinds;
  const F = d.meta.fields;
  H = d.rows.map(r => Object.fromEntries(F.map((f, i) => [f, r[i]])));
  // 산재보험 재활인증 의료기관 — 지정의료기관 기호(hospitalNo)로 맞춰 표시만 붙인다(203곳 중 202곳 일치, 11-18)
  if (rh) {
    RMETA = rh.meta;
    const byCode = new Map(H.map(c => [c.code, c]));
    rh.rows.forEach(r => { const c = byCode.get(r[0]); if (c) c.rehab = r[2] || "재활인증"; });
    $("rehabN").textContent = `${H.filter(c => c.rehab).length}곳`;
  }
  H.forEach(c => {
    c.kindName = KINDS[c.kind];
    c.hkName = c.hk >= 0 ? HKINDS[c.hk] : "";
    c.sortName = c.name.replace(/^\s*([(（][^)）]*[)）]\s*)+/, "");  // '(의료법인)…' 같은 머리 괄호는 정렬에서 뺀다
    // c.sgg 는 새 구 이름(인천 서해구 등)이라 옛 주소로 실린 기관도 새 이름으로 찾힌다
    c.text = norm([c.name, c.addr, c.sgg, c.tel, c.tel.replace(/-/g, ""), c.code, c.hk >= 0 ? "특진 청력" : "", c.rehab ? "재활인증" : ""].join("|"));
    if (c.lat == null) return;
    // 팝업은 열 때마다 만든다(출발지에 따라 거리·링크가 바뀐다)
    if (c.desig) c.marker = L.marker([c.lat, c.lng], {groups: [kg(c.kindName)], icon: pin("mk-hosp g-" + kg(c.kindName), c.kindName[0]), alt: `${c.name} (${c.kindName})`})
      .bindPopup(() => popup(c), popOpt()).bindTooltip(c.name);
    if (c.hk >= 0) c.hmarker = L.marker([c.lat, c.lng], {groups: [kg(c.kindName)], icon: pin(hearCls(c), c.hkName[0]), alt: `${c.name} (청력 특진)`})
      .bindPopup(() => popup(c), popOpt()).bindTooltip("청력 특진 · " + c.name);
    [c.marker, c.hmarker].forEach(m => { if (m) m.items = [c]; });  // 표식 → 목록 카드(pick)
  });
  // 공단 소속기관 — 같은 건물에 있는 기관(예: 지역본부+특고센터)은 표식 하나로 묶는다
  offices = d.offices || [];
  const known = new Map();
  H.forEach(c => { const g = (c.sgg || "").split(" ")[0]; if (g) known.set(g, (known.get(g) || new Set()).add(c.sido)); });
  offices.forEach(o => {
    const [s0, s1] = o.addr.split(" ");
    // '전남광주통합특별시'(2026.7. 통합) 주소는 구 이름으로 광주·전남을 가른다(시도 선택은 원자료 표기 기준)
    o.sido = s0 === "전남광주통합특별시" ? (/^(동구|서구|남구|북구|광산구)$/.test(s1) ? "광주" : "전남") : (SIDO_SHORT[s0] || s0);
    // 담당 구역으로 찾는 것은 지역본부·지사만 — 질병판정위·특고센터는 시군구 단위로 나뉘지 않는다
    o.cover = /^(지역본부|지사)$/.test(o.kind) ? coverOf(o.area || "", o.sido, known) : new Set();
    let st = sites.find(x => x.lat === o.lat && x.lng === o.lng);
    if (!st) sites.push(st = {lat: o.lat, lng: o.lng, items: []});
    st.items.push(o); o.site = st;
  });
  sites.forEach(st => {
    st.marker = L.marker([st.lat, st.lng], {
      icon: pin("mk-ofc" + (st.items.length > 1 ? " multi" : ""), OLETTER[st.items[0].kind]),
      alt: "공단 " + st.items.map(o => o.short).join(" · "), zIndexOffset: 1000
    }).bindPopup(() => ofcPopup(st)).bindTooltip("공단 " + st.items.map(o => o.short).join(" · "));
    st.marker.items = st.items;
  });

  $("foot").innerHTML =
    `개인이 만든 비공식 참고용 지도(근로복지공단 공식 서비스 아님) · 자료: ` +
    `「근로복지공단 산재보험 지정의료기관 현황정보」(${esc(META.asof)} 기준, <a href="https://www.data.go.kr/data/3044320/fileData.do" target="_blank" rel="noopener">공공데이터포털</a>), ` +
    `재활인증·지정약국은 같은 포털 「근로복지공단_산재병원 의료 현황정보」${RMETA ? `(${esc(RMETA.fetched)} 받음)` : ""}, ` +
    `소음성 난청 특진 의뢰기관은 포털 공개 자료가 아닌 ${esc(META.hearing_asof)} 현황에서 기관명·주소·전화번호만 실었습니다 · ` +
    `거리는 출발지에서의 직선거리입니다 · <span id="mapSrc">${mapSrc}</span> · ` +
    `<a href="${REPORT}" target="_blank" rel="noopener">오류 제보</a>`;
  buildFilters();
  allBounds = L.latLngBounds(H.filter(c => c.lat != null).map(c => [c.lat, c.lng])).pad(.03);
  // 주소로 상태 열기: ?sido=서울(시도별 목록 페이지의 「지도에서 보기」) · &sgg=강남구 · &q=검색어 · ?id=기관 기호
  const P = new URLSearchParams(location.search);
  const has = (sel, v) => v && [...sel.options].some(o => o.value === v);
  if (has(sidoSel, P.get("sido"))) {
    sidoSel.value = P.get("sido"); fillSgg();
    if (has(sggSel, P.get("sgg"))) sggSel.value = P.get("sgg");
  }
  if (P.get("q")) $("q").value = P.get("q");
  const target = P.get("id") && H.find(c => c.code === P.get("id"));
  if (target && target.lat == null) $("q").value = target.code;  // 위치 미확인 기관은 목록으로 보여 준다
  else if (target) pendingFocus = target;
  // ?id= 로 열 때는 전국 맞춤을 하지 않는다 — 맞춤 애니메이션이 끝나며 기관으로 옮긴 화면을 되돌린다.
  // pendingFocus 로 가르면 안 된다: 표식이 한 번에 다 실리면 apply 안에서 이미 비워진다(휴대폰에서 링크가 안 열리던 원인, 2026-12-27)
  if ((sidoSel.value || $("q").value) && !pendingFocus) apply();
  else { apply(false); if (!target || target.lat == null) fitTo(allBounds); }
  // 세부 필터: 접어 둔다 — PC 첫 화면에 병원 목록이 바로 보이게(2026-12-22). 고른 조건은 접힌 줄에 표시된다.
  // 휴대폰은 주소로 지역을 받았으면 펼친다
  $("more").open = mobile.matches && !!sidoSel.value;
  if (target) history.replaceState(null, "", `?id=${encodeURIComponent(target.code)}`);  // apply 가 지운 id 를 되살린다
}

// ── 필터 ───────────────────────────────────────────
const sidoSel = $("sido"), sggSel = $("sgg"), kindBox = $("kinds"), hKindBox = $("hKinds");
const rehabOnly = $("rehabOnly"), pharmOn = $("pharmOn");
const hearOn = $("hearOn"), hearOnly = $("hearOnly"), ofcOn = $("ofcOn"), ofcKinds = $("ofcKinds");
function buildFilters(){
  const bySido = {};
  H.forEach(c => { (bySido[c.sido || "기타"] ||= []).push(c); });
  [...SIDO_ORDER, ...Object.keys(bySido).filter(s => !SIDO_ORDER.includes(s))].filter(s => bySido[s]).forEach(s =>
    sidoSel.insertAdjacentHTML("beforeend", `<option value="${esc(s)}">${esc(s)} (${bySido[s].length})</option>`));
  KINDS.forEach((k, i) => {
    const n = H.filter(c => c.desig && c.kind === i).length;
    if (n) kindBox.insertAdjacentHTML("beforeend",
      `<label><input type="checkbox" data-kind="${i}" checked>${badge("mk-hosp g-" + kg(k), k[0])}${esc(k)} ${n.toLocaleString()}</label>`);
  });
  HKINDS.forEach((k, i) => {
    const n = H.filter(c => c.hk === i).length;
    if (n) hKindBox.insertAdjacentHTML("beforeend",
      `<label><input type="checkbox" data-hk="${i}" checked>${badge("mk-hear", k[0])}${esc(HSHORT[k] || k)} ${n}</label>`);
  });
  $("hearN").textContent = `${H.filter(c => c.hk >= 0).length}곳`;
  $("ofcN").textContent = `${offices.length}곳`;
  OKINDS.forEach(({k, m}) => {
    const n = offices.filter(o => m.includes(o.kind)).length;
    ofcKinds.insertAdjacentHTML("beforeend", `<label><input type="checkbox" data-okind="${esc(k)}" checked>${esc(k)} ${n}</label>`);
  });
}
function fillSgg(){
  const s = sidoSel.value;
  sggSel.innerHTML = `<option value="">시·군·구 전체</option>`;
  sggSel.disabled = !s;
  if (!s) return;
  const cnt = {};
  H.filter(c => (c.sido || "기타") === s).forEach(c => { cnt[c.sgg || "(미상)"] = (cnt[c.sgg || "(미상)"] || 0) + 1; });
  Object.keys(cnt).sort((a, b) => a.localeCompare(b, "ko")).forEach(g =>
    sggSel.insertAdjacentHTML("beforeend", `<option value="${esc(g)}">${esc(g)} (${cnt[g]})</option>`));
}

// 지정·해지는 수시로 있어 방문 전 확인을 상세창에서도 알린다(2026-12-22)
const popNote = () => `<span class="pop-note">지정 자료 ${esc(META.asof)} 기준 · 방문 전 확인하세요</span>`;
const popup = c => `<div class="pop">${popBody(c)}<div class="pop-foot">${popNote()}${subLinks(c)}</div></div>`;
// 휴대폰은 지도가 낮아 긴 상세창이 지도 밖으로 나간다 — 지도 높이에 맞춰 안에서 스크롤한다
const popOpt = () => ({maxHeight: mobile.matches ? Math.max(200, map.getSize().y - 60) : 360});
// 같은 좌표(같은 건물)의 기관들 — 표식 하나에 모아 차례로 보인다
const grpPopup = cs => `<div class="pop"><div class="grp-head">● 같은 위치 ${cs.length}곳</div>` +
  cs.map(c => `<div class="grp-item" data-code="${esc(c.code)}">${popBody(c)}${subLinks(c)}</div>`).join("") + `<div class="pop-foot">${popNote()}</div></div>`;
// 원자료 주소를 지도에서 못 찾아 가까운 주소에 찍은 곳 — 길찾기가 어긋날 수 있다고 알린다(2026-12-27)
const approxRow = c => c.approx ? `<tr><td>위치</td><td>대략의 위치입니다 · 길찾기 전에 주소를 확인하세요</td></tr>` : "";
const geoTag = c => c.lat == null ? `<span class="tag w">위치 미확인</span>` : c.approx ? `<span class="tag w">위치 대략</span>` : "";
function popBody(c){
  const d = kmFrom(c);
  const hearHead = c.hk >= 0
    ? `<div class="hear-note">◎ 소음성 난청 청력검사 특별진찰 의뢰기관 · ${esc(c.hkName)} · <a href="${HEARING_MAP}" target="_blank" rel="noopener">특진 지도</a></div>` : "";
  return `<h3>${esc(c.name)}</h3>${hearHead}
  <table>
   <tr><td>산재 지정</td><td>${c.desig ? `지정의료기관 · ${esc(c.kindName)} <span style="color:#5b6578">(이름 기준 추정)</span>`
                                          : `<span style="color:#5b6578">지정의료기관 목록(${esc(META.asof)})에는 없음</span>`}</td></tr>
   <tr><td>주소</td><td>${c.zip ? `(${esc(c.zip)}) ` : ""}${esc(c.addr)}</td></tr>
   ${approxRow(c)}
   ${dial(c.tel) ? "" : `<tr><td>전화</td><td>${c.tel ? `원자료 번호(${esc(c.tel)})로는 걸 수 없어 확인이 필요합니다` : "자료 없음"}</td></tr>`}
   ${c.rehab ? `<tr><td>재활인증</td><td>산재보험 재활인증 의료기관 <span style="color:#5b6578">(${esc(c.rehab)})</span></td></tr>` : ""}
   ${c.code ? `<tr><td>기호</td><td>${esc(c.code)}</td></tr>` : ""}
   ${d != null ? `<tr><td>거리</td><td>출발지에서 직선 ${fmtKm(d)}</td></tr>` : ""}
  </table>${goLinks(c)}`;
}
// 같은 좌표 기관 묶음 표식. 표식이 겹치면 맨 위 하나만 눌려서(2026-10-22 확인: 329곳, 360개 가려짐) 하나로 합친다.
// 특진으로 보이는 기관이 끼어 있으면 갈색 테두리로 표시한다. 같은 구성은 표식을 다시 쓴다.
const grpCache = new Map();
function groupMarker(cs){
  cs.sort((a, b) => a.code.localeCompare(b.code));
  const key = cs.map(c => c.code + (c.asHear ? "h" : "")).join(",");
  let m = grpCache.get(key);
  if (!m) {
    const h = cs.find(c => c.asHear), groups = cs.map(c => kg(c.kindName)), text = `${cs.length}곳`;
    m = L.marker([cs[0].lat, cs[0].lng], {
      n: cs.length, groups, alt: cs.map(c => c.name).join(" · "),
      // 종류가 섞인 건물은 한 색으로 칠하면 틀리므로 비율 테두리로 보인다
      icon: h ? pill("mk-hear", text) : groups.every(g => g === groups[0]) ? pill("mk-hosp g-" + groups[0], text) : ring(groups, text)
    }).bindPopup(() => grpPopup(cs), popOpt())
      .bindTooltip(`같은 위치 ${cs.length}곳 · ` + cs.map(c => c.name).join(" · "));
    m.isHear = !!h; m.items = cs;
    grpCache.set(key, m);
  }
  cs.forEach(c => c.gmarker = m);
  return m;
}
function ofcPopup(st){
  const d = kmFrom(st);
  return `<div class="pop"><div class="ofc-head">■ 근로복지공단 소속기관 · 의료기관이 아닙니다</div>` +
    st.items.map(o => `<div class="ofc-item"><h3>${esc(o.name)}</h3><table>
     <tr><td>종류</td><td>${esc(o.kind)}</td></tr>
     <tr><td>주소</td><td>${esc(o.addr)}</td></tr>
     ${o.area ? `<tr><td>담당</td><td>${esc(o.area)}</td></tr>` : ""}
     <tr><td>전화</td><td><a href="tel:15880075">1588-0075</a> (대표) · <a href="${esc(o.url)}" target="_blank" rel="noopener">부서별 연락처</a></td></tr>
    </table></div>`).join("") +
    `${d != null ? `<table><tr><td>거리</td><td>출발지에서 직선 ${fmtKm(d)}</td></tr></table>` : ""}<div class="go">${routeLinks({name: st.items[0].name, lat: st.lat, lng: st.lng})}</div></div>`;
}

// ── 목록·지도 갱신 ──────────────────────────────────
const list = $("list");
let hits = [], ohit = [], shown = 0;
let merged = true;    // 특진 표식을 병원 묶음에 합쳤는가(「특진 기관만 보기」면 아니다)
let listAll = false;  // 첫 화면에서 「이름순으로 보기」를 눌렀는가
// 묶음은 표식을 나눠 싣는다(chunkedLoading). 다 실리기 전에는 표식이 없거나 묶음 경계가 계산되지 않아
// 목록을 누르면 오류가 나므로, 적재가 끝날 때까지(busy) 기다렸다 연다.
// 기다리는 사이 다른 곳을 누르면 앞의 것은 그만둔다.
let showSeq = 0;
function showWhenReady(layer, m, done, seq = ++showSeq, left = 100){
  if (seq !== showSeq) return;
  if (!layer.busy && layer.hasLayer(m)) return layer.zoomToShowLayer(m, done);
  if (left) setTimeout(() => showWhenReady(layer, m, done, seq, left - 1), 100);
}
// 지도에서 연 기관의 목록 카드를 금색 테두리로 보인다. 목록은 200곳씩만 그리므로, 아직 안 그린 곳이면
// 목록 맨 위에 「지도에서 고른 곳」으로 그 카드를 잠시 올린다(2026-12-22). 팝업을 닫으면 되돌린다.
let picked = null;
function pick(items){
  picked = items;
  list.querySelectorAll("li.pinned").forEach(li => li.remove());
  list.querySelectorAll("li.on").forEach(li => { li.classList.remove("on"); li.removeAttribute("aria-current"); });
  if (!items) return;
  const lis = items.map(c => c.li?.isConnected ? c.li : null);
  const off = items.filter((c, i) => !lis[i]);
  if (off.length) {
    const h = document.createElement("li");
    h.className = "sec pinned"; h.textContent = "지도에서 고른 곳";
    const cards = off.map(c => { const li = c.isPh ? phRow(c) : c.site ? ofcRow(c) : row(c); li.classList.add("pinned"); return li; });
    list.prepend(h, ...cards);
    lis.push(...cards);
  }
  const on = lis.filter(Boolean);
  on.forEach(li => { li.classList.add("on"); li.setAttribute("aria-current", "true"); });
  if (mobile.matches) return;  // 휴대폰은 지도 탭에서 목록이 숨어 있다
  // 패널 안에서만 움직인다. 이미 보이면 그대로 둔다
  const side = $("side"), s = side.getBoundingClientRect();
  const top = (off.length ? list.firstElementChild : on[0]).getBoundingClientRect().top;
  const bottom = (off.length ? list.children[1] : on[0]).getBoundingClientRect().bottom;
  if (top < s.top) side.scrollTop += top - s.top - 8;
  else if (bottom > s.bottom) side.scrollTop += Math.min(bottom - s.bottom + 8, top - s.top - 8);
}
function focus(c){
  showSeq++;
  if (mobile.matches) {
    if (c.lat != null) pendingFit = null;  // 미뤄 둔 맞춤이 살아 있으면 아래에서 옮긴 화면을 되돌린다
    setTab("map"); scrollTo(0, 0);
  }
  if (c.site) {  // 소속기관: 묶음이 없어 바로 연다
    map.setView([c.lat, c.lng], Math.max(map.getZoom(), 15), {animate: false});
    c.site.marker.openPopup();
    return pick([c]);
  }
  if (c.isPh) {
    if (c.lat == null) return;
    const m = c.gmarker || phMarker(c);
    return showWhenReady(phLayer, m, () => { map.setView([c.lat, c.lng], Math.max(map.getZoom(), 17), {animate: false}); openAt(m, c, "ph" + c.i); });
  }
  const m = c.gmarker || (c.asHear ? c.hmarker : c.marker);
  if (!m) return;
  showWhenReady(!merged && (c.gmarker ? m.isHear : c.asHear) ? hcluster : cluster, m, () => {
    map.setView([c.lat, c.lng], Math.max(map.getZoom(), 16), {animate: false});
    openAt(m, c, c.code);
  });
}
// 표식의 상세창을 열고 고른 한 곳을 보인다(code: 묶음 상세창 안에서 그 기관을 찾는 표시)
function openAt(m, c, code){
  m.openPopup();
  pick([c]);  // 같은 건물 묶음이어도 고른 한 곳만
  // 묶음 팝업이면 고른 기관을 표시하고 그 자리로 내린다
  const box = c.gmarker && m.getPopup().getElement()?.querySelector(".leaflet-popup-content");
  const it = box?.querySelector(`.grp-item[data-code="${CSS.escape(code)}"]`);
  if (it) { it.classList.add("on"); box.scrollTop += it.getBoundingClientRect().top - box.getBoundingClientRect().top - 4; }
  // 팝업 윗부분이 지도 밖으로 나가면 내려 준다(묶음 확대 직후에는 Leaflet 자동 이동이 안 될 때가 있다)
  const pe = m.getPopup().getElement();
  const over = pe ? pe.getBoundingClientRect().top - $("map").getBoundingClientRect().top - 10 : 0;
  if (over < 0) map.panBy([0, over], {animate: false});
}
function row(c){
  const li = document.createElement("li");
  li.tabIndex = 0;
  li.className = (c.asHear ? "hear" : "") + (c.lat == null ? " nogeo" : "");
  const mark = c.asHear ? badge(hearCls(c), c.hkName[0])
                        : badge("mk-hosp g-" + kg(c.kindName), c.kindName[0]);
  li.innerHTML = `<div class="nm">${mark}${esc(c.name)}` +
    (c.hk >= 0 ? `<span class="tag h">청력 특진 · ${esc(HSHORT[c.hkName] || c.hkName)}</span>` : "") +
    (c.rehab ? `<span class="tag r">재활인증</span>` : "") +
    (c.desig ? `<span class="tag">${esc(c.kindName)}</span>` : `<span class="tag">산재 지정 목록 외</span>`) +
    `${geoTag(c)}${c.km != null ? `<span class="km">${fmtKm(c.km)}</span>` : ""}</div>
    <div class="ad">${esc(c.addr)}</div>${goLinks(c)}`;
  li.onclick = e => { if (!e.target.closest("a")) focus(c); };
  li.onkeydown = e => { if (e.key === "Enter" && e.target === li) focus(c); };
  return li;
}
function ofcRow(o){
  const li = document.createElement("li");
  li.className = "ofc"; li.tabIndex = 0;
  li.innerHTML = `<div class="nm">${badge("mk-ofc", OLETTER[o.kind])}${esc(o.short)} <span class="tag o">${esc(OLABEL[o.kind])}</span>${o.km != null ? `<span class="km">${fmtKm(o.km)}</span>` : ""}</div>
    <div class="ad">${esc(o.addr)}</div>${o.area ? `<div class="ad">담당: ${esc(o.area)}</div>` : ""}<div class="go">${routeLinks(o)}</div>`;
  li.onclick = e => { if (!e.target.closest("a")) focus(o); };
  li.onkeydown = e => { if (e.key === "Enter" && e.target === li) focus(o); };
  return li;
}
const PH_LIST = 50;
function phRow(p){
  const li = document.createElement("li");
  li.className = "ph"; li.tabIndex = 0;
  li.innerHTML = `<div class="nm">${badge("mk-ph", "약")}${esc(p.name)} <span class="tag p">지정약국</span>` +
    `${geoTag(p)}${p.km != null ? `<span class="km">${fmtKm(p.km)}</span>` : ""}</div>
    <div class="ad">${esc(p.addr)}</div>${goLinks(p)}`;
  li.onclick = e => { if (!e.target.closest("a")) focus(p); };
  li.onkeydown = e => { if (e.key === "Enter" && e.target === li) focus(p); };
  return li;
}
const phBody = p => `<h3>${esc(p.name)}</h3><table>
   <tr><td>주소</td><td>${esc(p.addr)}</td></tr>
   ${approxRow(p)}
   <tr><td>전화</td><td>${p.tel ? esc(p.tel) : "자료 없음"}</td></tr>
   ${kmFrom(p) != null ? `<tr><td>거리</td><td>출발지에서 직선 ${fmtKm(kmFrom(p))}</td></tr>` : ""}
  </table>${goLinks(p)}`;
const phFoot = () => `<div class="pop-sub">근로복지공단 「산재지정 약국 찾기」(${esc(PH.meta.fetched)} 받음)</div>`;
const phPopup = p => `<div class="pop"><div class="ph-head">◆ 산재 지정약국</div>${phBody(p)}${phFoot()}</div>`;
// 같은 좌표(같은 건물)의 약국 묶음 — 병원 groupMarker 와 같은 방식. 전에는 겹친 표식 중 맨 위 하나만 눌렸다(2,139자리, 2026-12-28)
const phGrpCache = new Map();
function phGroup(ps){
  const key = ps.map(p => p.i).sort((a, b) => a - b).join(",");
  let m = phGrpCache.get(key);
  if (!m) {
    m = L.marker([ps[0].lat, ps[0].lng], {n: ps.length, icon: pill("mk-ph", `약 ${ps.length}곳`), alt: "약국 " + ps.map(p => p.name).join(" · ")})
      .bindPopup(() => `<div class="pop"><div class="ph-head">◆ 산재 지정약국 · 같은 위치 ${ps.length}곳</div>` +
        ps.map(p => `<div class="grp-item" data-code="ph${p.i}">${phBody(p)}</div>`).join("") + phFoot() + `</div>`, popOpt())
      .bindTooltip(`약국 ${ps.length}곳 · ` + ps.map(p => p.name).join(" · "));
    m.items = ps;
    phGrpCache.set(key, m);
  }
  ps.forEach(p => p.gmarker = m);
  return m;
}
function phMarker(p){
  if (p.marker) return p.marker;
  p.marker = L.marker([p.lat, p.lng], {
    icon: pin("mk-ph", "약"),
    alt: "약국 " + p.name
  }).bindPopup(() => phPopup(p)).bindTooltip("약국 · " + p.name);
  p.marker.items = [p];
  return p.marker;
}
// 아무 조건도 고르지 않았을 때는 전국 이름순 목록(「100세…」부터) 대신 지역부터 고르게 한다(2026-12-22)
const guideOn = () => !listAll && !origin && !$("q").value.trim() && !sidoSel.value && hearOn.checked && !hearOnly.checked &&
  !rehabOnly.checked && !ofcOn.checked && !pharmOn.checked && !document.querySelector("#kinds input:not(:checked), #hKinds input:not(:checked)");
function guide(){
  const li = document.createElement("li"), n = {};
  hits.forEach(c => { n[c.sido] = (n[c.sido] || 0) + 1; });
  li.className = "guide";
  li.innerHTML = `<b>어디에서 찾으세요?</b><button type="button" class="g-loc">내 위치에서 가까운 순으로 보기</button><div class="g-sido">` +
    [...sidoSel.options].filter(o => o.value).map(o => `<button type="button" data-s="${esc(o.value)}">${esc(o.value)}<small>${(n[o.value] || 0).toLocaleString()}</small></button>`).join("") +
    `</div><button type="button" class="g-all">전국 ${hits.length.toLocaleString()}곳을 이름순으로 보기</button>`;
  li.querySelector(".g-loc").onclick = locate;
  li.querySelector(".g-all").onclick = () => { listAll = true; list.innerHTML = ""; renderMore(); pick(picked); };  // 열린 상세창의 카드 강조는 남긴다
  li.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { setPurpose(null); sidoSel.value = b.dataset.s; fillSgg(); apply(); });
  return li;
}
// 찾은 곳이 없으면 빈 화면 대신 알리고, 조건을 푸는 단추를 둔다(2026-12-28)
function emptyRow(){
  const li = document.createElement("li");
  li.className = "empty";
  li.innerHTML = `<b>찾은 곳이 없습니다</b><span>검색어를 줄이거나 지역·종류 조건을 풀어 보세요.` +
    `${$("q").value.trim() && !pharmOn.checked ? " 약국은 「산재 지정약국 함께 보기」를 켜야 나옵니다." : ""}</span><button type="button" class="btn">필터 초기화</button>`;
  li.querySelector("button").onclick = () => $("reset").click();
  return li;
}
function renderMore(){
  list.querySelectorAll("li.more, li.sec, li.ofc, li.ph").forEach(li => { if (!li.classList.contains("pinned")) li.remove(); });
  const frag = document.createDocumentFragment();
  if (!shown && guideOn()) return list.appendChild(guide());
  if (!hits.length && !ohit.length && !phit.length) return list.appendChild(emptyRow());
  hits.slice(shown, shown + LIST_STEP).forEach(c => frag.appendChild(c.li = row(c)));
  shown = Math.min(hits.length, shown + LIST_STEP);
  if (ohit.length) {
    // 소속기관은 의료기관 뒤에 별도 구역으로(섞지 않는다). 「더 보기」 전이라도 보이게 그린 목록 바로 아래에 둔다.
    const h = document.createElement("li");
    h.className = "sec";
    h.textContent = `■ 공단 소속기관 ${ohit.length}곳 — 의료기관이 아닙니다 · 가까운 지사와 담당 지사는 다를 수 있으니 「담당」을 확인하세요`;
    frag.appendChild(h);
    ohit.forEach(o => frag.appendChild(o.li = ofcRow(o)));
  }
  if (phit.length) {  // 약국도 따로 — 목록에는 앞의 PH_LIST 곳만(지도에는 모두)
    const h = document.createElement("li");
    h.className = "sec ph-sec";
    h.textContent = `◆ 산재 지정약국 ${phit.length.toLocaleString()}곳` +
      (phit.length > PH_LIST ? ` — 목록은 ${sortBy === "dist" && origin ? "가까운" : "이름"} 순 ${PH_LIST}곳까지, 지도에는 모두` : "");
    frag.appendChild(h);
    phit.slice(0, PH_LIST).forEach(p => frag.appendChild(p.li = phRow(p)));
  }
  if (shown < hits.length) {
    const li = document.createElement("li");
    li.className = "more"; li.tabIndex = 0;
    li.textContent = `의료기관 목록 ${shown.toLocaleString()} / ${hits.length.toLocaleString()}곳 — 눌러서 ${Math.min(LIST_STEP, hits.length - shown)}곳 더 보기`;
    li.onclick = renderMore;
    li.onkeydown = e => { if (e.key === "Enter") renderMore(); };
    frag.appendChild(li);
  }
  list.appendChild(frag);
}
function apply(fit = true){
  const q = $("q").value.trim().split(/\s+/).map(norm).filter(Boolean).map(w => ({w, s: sidoWord(w)}));
  const found = (x, text) => q.every(k => text.includes(k.w) || k.s?.includes(x.sido));
  const sido = sidoSel.value, sgg = sggSel.value;
  const kinds = new Set([...kindBox.querySelectorAll("input:checked")].map(i => +i.dataset.kind));
  const hk = new Set([...hKindBox.querySelectorAll("input:checked")].map(i => +i.dataset.hk));
  hits = H.filter(c => {
    if ((sido && (c.sido || "기타") !== sido) || (sgg && (c.sgg || "(미상)") !== sgg) || !found(c, c.text)) return false;
    if (rehabOnly.checked && !c.rehab) return false;
    // 특진 기관은 특진 표시가 켜져 있으면 갈색 테두리 동그라미로, 꺼져 있으면 일반 지정의료기관 동그라미로 보인다
    c.asHear = c.hk >= 0 && hearOn.checked && hk.has(c.hk);
    return c.asHear || (!hearOnly.checked && c.desig && kinds.has(c.kind));
  });
  const okinds = new Set(OKINDS.filter(x => ofcKinds.querySelector(`[data-okind="${x.k}"]`).checked).flatMap(x => x.m));
  // 고른 지역에 있거나 그 지역을 담당하는 지사(부천시 원미구 → 부천지사). 전에는 지사 주소만 봐서 대부분의 시군구에서 0곳이었다
  const area = sido + "|" + sgg.split(" ")[0];
  const inArea = o => !sido || (sgg ? o.cover.has(area) || (o.sido === sido && o.addr.includes(sgg))
                                    : o.sido === sido || [...o.cover].some(x => x.startsWith(sido + "|")));
  // 소속기관은 꺼져 있어도 검색어가 있으면 찾아 보여 준다
  ohit = !ofcOn.checked && !q.length ? [] : offices.filter(o => okinds.has(o.kind) && inArea(o) &&
    found(o, norm([o.name, o.addr.replace(JNGJ, o.sido), o.area].join("|"))));
  phit = !pharmOn.checked || !PH ? [] : PH.rows.filter(p => (!sido || p.sido === sido) && (!sgg || p.sgg === sgg) && found(p, p.text));
  [...hits, ...ohit, ...phit].forEach(c => c.km = kmFrom(c));
  const order = sortBy === "dist" && origin
    ? (a, b) => (a.km ?? 1e9) - (b.km ?? 1e9)
    : (a, b) => (a.sortName || a.short || a.name).localeCompare(b.sortName || b.short || b.name, "ko");
  hits.sort(order); ohit.sort(order); phit.sort(order);
  cluster.clearLayers(); hcluster.clearLayers(); ofcLayer.clearLayers();
  const at = new Map(), mk = [], hmk = [];
  hits.forEach(c => {
    c.gmarker = null;
    if (c.asHear ? c.hmarker : c.marker) { const k = c.lat + "," + c.lng; at.has(k) ? at.get(k).push(c) : at.set(k, [c]); }
  });
  at.forEach(cs => {
    if (cs.length === 1) return (cs[0].asHear ? hmk : mk).push(cs[0].asHear ? cs[0].hmarker : cs[0].marker);
    const g = groupMarker(cs);
    (g.isHear ? hmk : mk).push(g);
  });
  merged = !hearOnly.checked;
  cluster.addLayers(merged ? mk.concat(hmk) : mk);
  if (!merged) hcluster.addLayers(hmk);
  new Set(ohit.map(o => o.site)).forEach(st => ofcLayer.addLayer(st.marker));
  phLayer.clearLayers();
  const pat = new Map();
  phit.forEach(p => {
    p.gmarker = null;
    if (p.lat != null) { const k = p.lat + "," + p.lng; pat.has(k) ? pat.get(k).push(p) : pat.set(k, [p]); }
  });
  phLayer.addLayers([...pat.values()].map(ps => ps.length === 1 ? phMarker(ps[0]) : phGroup(ps)));
  list.innerHTML = ""; shown = 0;
  renderMore();
  const nh = hits.filter(c => c.asHear).length;
  $("hearState").textContent = !hearOn.checked ? "· 숨김" : hearOnly.checked ? "· 특진만 보기" : "· 표시 중";
  $("count").innerHTML = `표시 ${hits.length.toLocaleString()}곳` + (nh ? `(특진 ${nh})` : "") + ` / 전체 ${H.length.toLocaleString()}곳` +
    (ohit.length ? ` · 소속기관 ${ohit.length}곳` : "") + (phit.length ? ` · 약국 ${phit.length.toLocaleString()}곳` : "") + ` <span class="asof">· 지정 자료 ${esc(META.asof)} 기준</span>`;
  if (!hits.length && ohit.length) $("count").innerHTML = `공단 소속기관 ${ohit.length}곳 <span class="asof">· 의료기관은 숨김(필터 초기화로 다시 보기)</span>`;
  $("tabN").textContent = (hits.length + ohit.length + phit.length).toLocaleString();
  const off = kindBox.querySelectorAll("input:not(:checked)").length;
  $("moreState").textContent = [sido && (sgg ? `${sido} ${sgg}` : sido), off && `종류 ${off}개 뺌`, hearOnly.checked ? "특진만" : !hearOn.checked && "특진 숨김",
    ofcOn.checked && "소속기관"].filter(Boolean).map(t => "· " + t).join(" ");
  syncUrl();
  let geo = [...hits.filter(c => c.lat != null), ...ohit];
  if (!geo.length) geo = phit.filter(p => p.lat != null);
  if (!fit || !geo.length) return;
  if (sortBy === "dist" && origin) {  // 출발지와 가까운 5곳이 한 화면에
    fitTo(L.latLngBounds([[origin.lat, origin.lng], ...geo.slice(0, 5).map(c => [c.lat, c.lng])]).pad(.2), {maxZoom: 15});
  } else if (q.length || sido || hearOnly.checked || !hits.length) {
    fitTo(L.latLngBounds(geo.map(c => [c.lat, c.lng])).pad(.1), {maxZoom: 16});
  }
}
// 검색어·시도·시군구를 주소에 담는다(그대로 복사해 보내면 같은 화면이 열린다). 기록은 쌓지 않는다.
function syncUrl(){
  const p = new URLSearchParams();
  if ($("q").value.trim()) p.set("q", $("q").value.trim());
  if (sidoSel.value) p.set("sido", sidoSel.value);
  if (sggSel.value) p.set("sgg", sggSel.value);
  const s = p.toString();
  history.replaceState(null, "", (s ? "?" + s : location.pathname) + location.hash);
}
// 필터 초기화 — 출발지는 필터가 아니라 그대로 둔다
$("reset").onclick = () => {
  $("q").value = ""; sidoSel.value = ""; fillSgg();
  document.querySelectorAll("#kinds input, #hKinds input, #ofcKinds input").forEach(i => i.checked = true);
  hearOn.checked = true; hearOnly.checked = false; ofcOn.checked = false; ofcKinds.hidden = true;
  rehabOnly.checked = false; pharmOn.checked = false;
  listAll = false;
  apply(false);
  setPurpose(null);
  if (allBounds) fitTo(allBounds);
};
let qTimer;
// 세부 필터를 손으로 바꾸면 목적 버튼 강조를 푼다(그 목적 그대로가 아니다)
document.querySelector(".filters").addEventListener("change", e => { if (e.isTrusted) setPurpose(null); });
$("q").addEventListener("input", () => { setPurpose(null); clearTimeout(qTimer); qTimer = setTimeout(apply, 200); });
// 엔터(휴대폰 자판의 검색 키): 이름이 똑같거나 한 곳뿐이면 바로 열고, 여러 곳이면 휴대폰은 목록 탭으로 보낸다
$("qForm").addEventListener("submit", e => {
  e.preventDefault();
  const k = norm($("q").value);
  if (!k || !H.length) return;
  clearTimeout(qTimer);
  if (mobile.matches) $("q").blur();  // 자판을 내린다
  apply();
  const all = [...hits, ...ohit, ...phit], same = all.filter(c => norm(c.name) === k || norm(c.short) === k);
  const one = same.length === 1 ? same[0] : all.length === 1 ? all[0] : null;
  if (one && one.lat != null) setTimeout(() => focus(one), 300);  // 지도 맞춤 움직임(0.25초)이 끝난 뒤 — 겹치면 화면이 되돌아간다
  else if (mobile.matches) setTab("list");
});
sidoSel.addEventListener("change", () => { fillSgg(); apply(); });
sggSel.addEventListener("change", () => apply());
kindBox.addEventListener("change", () => apply(false));
hKindBox.addEventListener("change", () => apply(false));
hearOn.addEventListener("change", () => { if (!hearOn.checked) hearOnly.checked = false; apply(false); });
hearOnly.addEventListener("change", () => { if (hearOnly.checked) hearOn.checked = true; apply(); });
ofcOn.addEventListener("change", () => { ofcKinds.hidden = !ofcOn.checked; apply(false); });
ofcKinds.addEventListener("change", () => apply(false));
rehabOnly.addEventListener("change", () => apply(rehabOnly.checked));
pharmOn.addEventListener("change", async () => {
  if (pharmOn.checked && !PH) {
    $("pharmN").textContent = "불러오는 중…";
    try {
      const raw = await (phLoad ||= getJson("data/pharm.json"));
      const PF = raw.meta.fields;
      const rows = raw.rows.map(r => Object.fromEntries(PF.map((f, i) => [f, r[i]])));
      rows.forEach((p, i) => { p.isPh = true; p.i = i; p.text = norm([p.name, p.addr.replace(JNGJ, p.sido), p.tel, p.tel.replace(/-/g, ""), "약국"].join("|")); });
      PH = {meta: raw.meta, rows};
      $("pharmN").textContent = `${rows.length.toLocaleString()}곳`;
    } catch (err) {
      phLoad = null; pharmOn.checked = false;
      $("pharmN").textContent = `불러오지 못함(${err.message})`;
      return;
    }
  }
  // 검색어가 있는데 약국에만 있으면 그 자리로 옮긴다. 병원·지사도 나온 화면은 그대로 둔다(보던 곳이 튀지 않게)
  apply(pharmOn.checked && !!$("q").value.trim() && !hits.length && !ohit.length);
});

// ── 정렬 ───────────────────────────────────────────
const sortBtns = [...document.querySelectorAll(".sort button")];
function setSort(s, fit = true){
  sortBy = s;
  sortBtns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sort === s)));
  apply(fit);
}
sortBtns.forEach(b => b.onclick = () => { listAll = true; setSort(b.dataset.sort); });

// ── 출발지 ─────────────────────────────────────────
const orgNow = $("orgNow"), orgQ = $("orgQ");
const ORG_HINT = orgNow.innerHTML;
let orgMarker = null;
function setOrigin(o){
  origin = o;
  if (orgMarker) { map.removeLayer(orgMarker); orgMarker = null; }
  const distBtn = sortBtns.find(b => b.dataset.sort === "dist");
  distBtn.disabled = !o;
  distBtn.title = o ? "출발지에서 가까운 순" : "출발지를 먼저 정하세요";
  if (!o) { orgNow.innerHTML = ORG_HINT; setSort("name", false); return; }
  orgMarker = L.marker([o.lat, o.lng], {icon: L.divIcon({className: "", html: `<div class="org-ic">출발지</div>`, iconSize: [52, 24], iconAnchor: [26, 12]}),
    alt: "출발지", zIndexOffset: 2000}).bindTooltip(`출발지: ${esc(o.name)}`).addTo(map);
  orgMsg("");
  setSort("dist");
}
// 안내문(검색 중·실패)을 보여 주되, 이미 정한 출발지는 그 아래에 계속 보인다
function orgMsg(t){
  const o = origin;
  orgNow.innerHTML = (t ? `<span>${esc(t)}</span>` : "") + (o
    ? `<span>출발지 <b>${esc(o.name)}</b>${o.addr && o.addr !== o.name ? ` · ${esc(o.addr)}` : ""}</span><button type="button" id="orgClear">지우기</button>`
    : (t ? "" : ORG_HINT));
  orgNow.style.flexWrap = t && o ? "wrap" : "";
  const clr = $("orgClear");
  if (clr) clr.onclick = () => { orgQ.value = ""; setOrigin(null); };
}
// 브이월드 검색 API(JSONP). 도로명 → 지번 → 장소(건물·기관명) 순으로 찾고, 첫 결과를 쓴다.
function vwSearch(query, type, category){
  return new Promise((resolve, reject) => {
    const cb = "vw" + Date.now() + Math.floor(Math.random() * 1e6);
    const s = document.createElement("script");
    const done = v => { delete window[cb]; s.remove(); clearTimeout(t); v instanceof Error ? reject(v) : resolve(v); };
    const t = setTimeout(() => done(new Error("응답 없음")), 8000);
    window[cb] = r => done(r?.response?.status === "OK" ? r.response.result.items : []);
    const p = new URLSearchParams({service: "search", request: "search", version: "2.0", size: "5", query, type,
      format: "json", errorformat: "json", key: VWORLD_KEY, callback: cb});
    if (category) p.set("category", category);
    s.src = "https://api.vworld.kr/req/search?" + p;
    s.onerror = () => done(new Error("연결 실패"));
    document.head.appendChild(s);
  });
}
// 공단 소속기관 이름(예: '광산지사', '근로복지공단 서울강남지사')이면 브이월드에 묻지 않고 바로 쓴다
function findOffice(q){
  const k = q.replace(/\s+/g, "").replace(/^(근로복지)?공단/, "");
  if (!k) return null;
  const o = offices.find(o => o.short === k || o.name.replace(/\s+/g, "") === q.replace(/\s+/g, "")) ||
            (/(지사|본부|센터|위원회)$/.test(k) && offices.find(o => o.short.startsWith(k)));
  return o ? {name: o.short, addr: o.addr, lat: o.lat, lng: o.lng} : null;
}
async function findPlace(q){
  const ofc = findOffice(q);
  if (ofc) return ofc;
  const tries = [];
  if (/(로|길)\s*\d/.test(q)) tries.push(["address", "road"]);
  tries.push(["address", "parcel"], ["place"]);
  for (const [type, cat] of tries) {
    const items = await vwSearch(q, type, cat);
    if (items.length) {
      const it = items[0], ad = it.address || {};
      return {name: type === "place" ? it.title : q, addr: ad.road || ad.parcel || "", lat: +it.point.y, lng: +it.point.x};
    }
  }
  return null;
}
$("orgForm").addEventListener("submit", async e => {
  e.preventDefault();
  const q = orgQ.value.trim();
  if (!q) return;
  orgMsg("찾는 중…");
  try {
    const o = await findPlace(q);
    if (o) setOrigin(o);
    else orgMsg(`'${q}'을(를) 찾지 못했습니다. 시·군·구를 붙이거나 도로명 주소로 다시 입력해 보세요.`);
  } catch (err) {
    orgMsg(`주소 검색에 실패했습니다(${err.message}). ${pressMap()} 출발지를 정할 수 있습니다.`);
  }
});
// 지도에서 출발지를 정하는 법 — 휴대폰은 길게 누르기, PC 는 우클릭
const pressMap = () => mobile.matches ? "지도를 길게 눌러" : "지도를 우클릭해";
function locate(){
  if (!navigator.geolocation) return orgMsg("이 브라우저는 위치 확인을 지원하지 않습니다. 출발지 주소를 입력하세요.");
  orgMsg("현재 위치 확인 중…");
  const fail = t => { orgMsg(t); if (!mobile.matches) orgQ.focus(); };
  navigator.geolocation.getCurrentPosition(
    p => setOrigin({name: "내 위치", lat: p.coords.latitude, lng: p.coords.longitude}),
    err => fail(err.code === 1 ? `위치 권한이 꺼져 있습니다. 출발지 주소를 입력하거나 ${pressMap()} 정하세요.`
                               : `현재 위치를 확인하지 못했습니다. 출발지 주소를 입력하거나 ${pressMap()} 정하세요.`),
    {enableHighAccuracy: false, timeout: 10000, maximumAge: 60000});
}
$("gps").onclick = locate;

// ── 빠른 찾기: 목적 버튼(2026-11-18) ────────────────
// 누르면 세부 필터를 그 목적에 맞춰 놓고, 출발지가 있으면 가까운 순, 없으면 내 위치를 묻는다(거부하면 주소 입력 안내).
const PURPOSE_NAME = {hosp: "산재 지정의료기관", hear: "소음성 난청 특진 의뢰기관", ofc: "근로복지공단 지역본부·지사"};
function setPurpose(p){
  document.querySelectorAll("[data-purpose]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.purpose === p)));
}
function presetFilters(p){
  $("q").value = ""; sidoSel.value = ""; fillSgg();
  kindBox.querySelectorAll("input").forEach(i => i.checked = p !== "ofc");
  hKindBox.querySelectorAll("input").forEach(i => i.checked = true);
  hearOn.checked = p !== "ofc"; hearOnly.checked = p === "hear";
  ofcOn.checked = p === "ofc"; ofcKinds.hidden = !ofcOn.checked;
  rehabOnly.checked = false; if (p === "ofc") pharmOn.checked = false;
  ofcKinds.querySelectorAll("input").forEach(i => i.checked = p !== "ofc" || i.dataset.okind === "지역본부·지사");
}
document.querySelectorAll("[data-purpose]").forEach(b => b.onclick = () => {
  if (!H.length) return;  // 자료를 아직 못 읽었다
  const p = b.dataset.purpose;
  presetFilters(p); setPurpose(p);
  if (mobile.matches) setTab("map");
  if (origin) { setSort("dist"); orgMsg(`${PURPOSE_NAME[p]} — 출발지에서 가까운 순`); }
  else { apply(p !== "hosp"); locate(); }
});
map.on("contextmenu", e => {
  orgQ.value = "";
  setOrigin({name: "지도에서 지정한 곳", lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6)});
});

// ── 「산재 처음이세요?」 3단계 창 ─────────────────────
$("firstBtn").onclick = () => $("first").showModal();
$("first").addEventListener("click", e => {  // 바깥(배경)을 누르면 닫힌다 — 창 안 여백 클릭은 그대로
  const r = $("first").getBoundingClientRect();
  if (e.target === $("first") && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) $("first").close();
});
$("firstGo").onclick = () => { $("first").close(); document.querySelector('[data-purpose="hosp"]').click(); };
