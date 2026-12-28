// 브라우저 점검 — 페이지 안에서 도는 함수 하나(설치할 것 없음). README 「브라우저 점검」 절차대로
// playwright MCP 의 browser_evaluate 에 이 파일 내용을 통째로 function 으로 넘긴다.
// 화면 폭에 따라 PC(>760px) / 휴대폰(≤760px) 항목을 고른다. 주소에 ?id= 가 있으면 그 기관 팝업도 본다.
// 결과: { ok, width, results:[{name, ok, detail}] } — ok:false 가 하나라도 있으면 게시하지 않는다.
// 휴대폰 점검은 폭만 줄이지 말고 휴대폰 사용자 에이전트(UA 에 Mobile)로 열 것 — 지도 묶음이 UA 로 갈라져, 폭만 줄이면
// 「같은 건물 묶음의 상세창이 바로 닫힘」(2026-12-28)이 보이지 않는다.
// 페이지 상태를 바꾸므로(약국 켜기·탭 전환) 점검이 끝나면 새로 고침해서 쓴다.
async () => {
  const R = [], W = innerWidth, mobile = W <= 760;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = s => document.querySelector(s);
  const until = async (fn, ms = 10000) => { for (let t = 0; t < ms; t += 200) { const v = fn(); if (v) return v; await sleep(200); } return fn(); };
  const add = (name, ok, detail = "") => R.push({ name, ok: !!ok, detail: String(detail) });
  const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && r.left >= -1 && r.right <= W + 1; };
  const overflow = () => document.documentElement.scrollWidth - document.documentElement.clientWidth;
  const inView = el => { const r = el.getBoundingClientRect(); return { ok: r.left >= -1 && r.right <= W + 1, l: Math.round(r.left), r: Math.round(r.right) }; };

  // 1. 첫 화면이 뜨는가
  const marks = await until(() => document.querySelectorAll(".leaflet-marker-icon").length);
  add("지도 표식이 뜬다", marks > 0, `${marks}개`);
  const rows = await until(() => document.querySelectorAll("#list li").length);
  add("목록이 채워진다", rows > 0, `${rows}행`);
  // 조건이 없으면 지역 고르기가 먼저 나오고, 「이름순으로 보기」를 누르면 목록이 나온다
  add("첫 목록: 지역 고르기 17곳", document.querySelectorAll("#list .guide [data-s]").length === 17);
  // ?id= 로 열면 거리까지 확대돼 묶음이 없다
  if (!new URLSearchParams(location.search).get("id")) add("묶음 모서리에 특진 수", await until(() => $("#map .ring .rh")), $("#map .ring .rh")?.textContent);
  $("#list .g-all")?.click(); await sleep(200);
  const cards = document.querySelectorAll("#list .go").length;
  add("이름순으로 보기 → 카드 목록", cards >= 100, `${cards}장`);
  add("하단 비공식 문구", /비공식 참고용 지도/.test($("#foot")?.textContent || ""));
  add("재활인증 건수 표시", /\d/.test($("#rehabN")?.textContent || ""), $("#rehabN")?.textContent);
  add("가로 넘침 없음(첫 화면)", overflow() <= 0, `${overflow()}px`);

  // 2. 화면 배치 — 휴대폰은 탭마다, PC 는 한 번
  const quickItems = { "검색칸": () => vis($("#q")), "목적 버튼 3개": () => [...document.querySelectorAll("[data-purpose]")].filter(vis).length === 3,
    "내 위치 단추": () => vis($("#gps")), "재활인증 토글": () => vis($("#rehabOnly")?.closest("label")),
    "약국 토글": () => vis($("#pharmOn")?.closest("label")), "산재 처음이세요? 단추": () => vis($("#firstBtn")) };
  if (mobile) {
    $('#tabs [data-tab="map"]').click(); await sleep(400);
    for (const [k, f] of Object.entries(quickItems)) add(`[지도 탭] ${k} 보임`, f());
    const mh = $("#map").getBoundingClientRect().height;
    add("[지도 탭] 지도 높이 ≥ 250px", mh >= 250, `${Math.round(mh)}px`);
    add("[지도 탭] 가로 넘침 없음", overflow() <= 0, `${overflow()}px`);
    // 이름을 똑같이 넣고 엔터 → 그 기관이 열리고, 상세창이 지도 안에 들어온다
    $("#q").value = "전남대학교병원"; $("#qForm").requestSubmit();
    const hp = await until(() => { const p = $(".leaflet-popup"); return p && /전남대학교병원/.test(p.textContent) && p; });
    await sleep(600);
    const mr = $("#map").getBoundingClientRect(), pr = hp && hp.getBoundingClientRect();
    add("[지도 탭] 이름 검색 → 상세창", hp);
    if (hp) add("[지도 탭] 상세창이 지도 안", pr.top >= mr.top - 1 && pr.bottom <= mr.bottom + 1, `창 ${Math.round(pr.height)} / 지도 ${Math.round(mr.height)}`);
    $("#reset").click(); await sleep(600);
    $('#tabs [data-tab="list"]').click(); await sleep(400);
    add("[목록 탭] 목록 보임", vis($("#list")));
    add("[목록 탭] 지도 숨김", !vis($("#map")));
    add("[목록 탭] 가로 넘침 없음", overflow() <= 0, `${overflow()}px`);
    $('#tabs [data-tab="map"]').click(); await sleep(400);
  } else {
    for (const [k, f] of Object.entries(quickItems)) add(`[PC] ${k} 보임`, f());
    add("[PC] 지도·목록 함께 보임", vis($("#map")) && vis($("#side")));
    add("[PC] 휴대폰 탭 숨김", !vis($("#tabs")));
    const wrapped = [...document.querySelectorAll("#list .go")].filter(g => g.children.length && g.lastElementChild.offsetTop > g.firstElementChild.offsetTop + 4).length;
    add("[PC] 목록 카드 단추가 한 줄(내선번호 붙은 곳은 봐줌)", wrapped <= 2, `${wrapped}곳이 두 줄`);
  }

  // 3. 「산재 처음이세요?」 창이 화면 안에 들어오는가
  $("#firstBtn").click(); await sleep(300);
  const dlg = $("#first"), dr = dlg.getBoundingClientRect();
  add("「산재 처음이세요?」 창 열림", dlg.open);
  add("창이 화면 높이 안", dr.height <= innerHeight + 1 && dr.top >= -1, `높이 ${Math.round(dr.height)} / 화면 ${innerHeight}`);
  add("창이 화면 폭 안", inView(dlg).ok, JSON.stringify(inView(dlg)));
  dlg.close();

  // 4. ?id= 로 들어오면 그 기관 팝업이 열리는가
  if (new URLSearchParams(location.search).get("id")) {
    const pop = await until(() => $(".leaflet-popup"));
    add("?id= 팝업 열림", pop);
    if (pop) add("?id= 팝업이 화면 폭 안", inView(pop).ok, JSON.stringify(inView(pop)));
    if (pop) add("팝업에 기준일·방문 전 확인 안내", /기준 · 방문 전 확인/.test(pop.textContent));
    const on = document.querySelectorAll("#list li.on");
    add("고른 기관의 목록 카드 강조", on.length === 1, `${on.length}장`);
  }

  // 5. 같은 건물 묶음 · 결과 없음 · 담당 지사(2026-12-28)
  if (mobile) add("휴대폰 사용자 에이전트로 열었다", L.Browser.mobile, "아니면 상세창 닫힘을 못 잡는다");
  $("#reset").click(); await sleep(600);
  const groups = [...new Set(H.filter(c => c.gmarker).map(c => c.gmarker))], gfail = [];
  for (const m of groups.filter((_, i) => i % Math.ceil(groups.length / 8) === 0)) {
    map.closePopup(); map.setView([36.5, 127.8], 7, { animate: false }); await sleep(150);
    focus(m.items[0]); await sleep(900);
    if (!$(".leaflet-popup .grp-item.on")) gfail.push(m.items[0].name);
  }
  add("같은 건물 묶음: 목록에서 열면 상세창이 남아 있다", !gfail.length, gfail.join(", ") || `표본 ${Math.min(8, groups.length)}곳`);
  map.closePopup();
  const search = async q => { $("#q").value = q; $("#q").dispatchEvent(new Event("input")); await sleep(700); };
  await search("없는기관이름zz");
  add("결과 없음 안내와 초기화 단추", /찾은 곳이 없습니다/.test($("#list li.empty")?.textContent || "") && $("#list li.empty button"));
  $("#list li.empty button")?.click(); await sleep(500);
  add("초기화하면 지역 고르기로 돌아온다", $("#list .guide"));
  for (const [q, s] of [["전남광주 여수시 병원", "전남"], ["서해구 병원", "인천"]]) {
    await search(q); add(`새 행정구역 이름 검색: ${q}`, hits.length > 0 && hits.every(c => c.sido === s), `${hits.length}곳`);
  }
  $("#reset").click(); await sleep(300);
  $("#ofcOn").click();
  for (const [s, g, want] of [["경기", "부천시 원미구", "부천지사"], ["전남", "화순군", "광주지역본부"], ["대전", "유성구", "세종지사"], ["강원", "철원군", "의정부지사"]]) {
    $("#sido").value = s; $("#sido").dispatchEvent(new Event("change")); $("#sgg").value = g; $("#sgg").dispatchEvent(new Event("change"));
    add(`담당 지사: ${s} ${g}`, ohit.some(o => o.short === want), ohit.map(o => o.short).join(", "));
  }
  $("#reset").click(); await sleep(500);

  // 6. 약국 켜기 → 자료가 실리고, 약국 팝업이 화면 폭 안에 들어오는가
  $("#pharmOn").click();
  const pn = await until(() => /곳|못함/.test($("#pharmN").textContent) && $("#pharmN").textContent, 20000);
  add("약국 자료 실림", /곳/.test(pn || ""), pn);
  if (mobile) { $('#tabs [data-tab="list"]').click(); await sleep(300); }
  // 목록에 약국 행이 나올 때까지 「더 보기」를 누른다(지정기관 뒤에 붙는다)
  let ph = null;
  for (let i = 0; i < 40 && !(ph = [...document.querySelectorAll("#list li.ph")].find(li => !li.querySelector(".tag.w"))); i++) {
    const more = [...document.querySelectorAll("#side button, #list button")].find(b => /더 보기/.test(b.textContent));
    if (!more) break; more.click(); await sleep(150);
  }
  add("목록에 약국 행", ph);
  if (ph) {
    ph.click();
    const pop = await until(() => { const p = $(".leaflet-popup"); return p && /지정약국|약국/.test(p.textContent) && p; });
    add("약국 팝업 열림", pop);
    if (pop) { await sleep(500); add("약국 팝업이 화면 폭 안", inView(pop).ok, JSON.stringify(inView(pop))); }
  }
  if (PH) {
    if (mobile) $('#tabs [data-tab="map"]').click();
    map.closePopup();
    const pg = phit.find(p => p.gmarker && p.gmarker.items.length >= 5);
    focus(pg); await sleep(1500);
    const items = document.querySelectorAll(".leaflet-popup .grp-item").length;
    add("같은 건물 약국 묶음: 모두 보이고 고른 곳 표시", items === pg.gmarker.items.length && $(".leaflet-popup .grp-item.on"), `${items}/${pg.gmarker.items.length}곳`);
    map.closePopup();
    // 약국에만 있는 검색어로 켜면 그 자리로 옮긴다
    $("#pharmOn").click(); await search("일원로95"); map.setView([36.5, 127.8], 7, { animate: false });
    if (!hits.length) { $("#pharmOn").click(); await sleep(900); add("약국만 맞는 검색 → 지도 이동", map.getZoom() > 10, `확대 ${map.getZoom()}`); }
    else add("약국만 맞는 검색 → 지도 이동", false, "시험 검색어에 병원이 섞여 있음 — 검색어를 바꿀 것");
  }
  add("가로 넘침 없음(약국 켠 뒤)", overflow() <= 0, `${overflow()}px`);

  const bad = R.filter(r => !r.ok);
  return { ok: bad.length === 0, width: W, url: location.href, failed: bad, results: R };
}
