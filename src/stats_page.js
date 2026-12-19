// 방문 통계 화면 (/stats/) — 숫자는 GitHub 토큰을 확인한 뒤에만 서버가 내려줍니다.
export const STATS_HTML = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>방문 통계 | 지우디자인 스튜디오</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
  :root { --bg:#f6f7f9; --card:#fff; --ink:#16181d; --sub:#6b7280; --line:#e6e8ec; --accent:#2f5bea; --accent2:#a9bcf7; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--ink); font-family:"Pretendard Variable",Pretendard,system-ui,sans-serif; font-size:15px; line-height:1.5; }
  .wrap { max-width:960px; margin:0 auto; padding:32px 20px 64px; }
  header { display:flex; align-items:baseline; justify-content:space-between; gap:12px; margin-bottom:24px; flex-wrap:wrap; }
  h1 { font-size:22px; margin:0; letter-spacing:-0.02em; }
  .muted { color:var(--sub); font-size:13px; }
  .grid { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-bottom:16px; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:18px; }
  .k { font-size:13px; color:var(--sub); }
  .v { font-size:28px; font-weight:700; letter-spacing:-0.02em; margin-top:4px; font-variant-numeric:tabular-nums; }
  .v small { font-size:13px; font-weight:500; color:var(--sub); margin-left:6px; }
  h2 { font-size:15px; margin:0 0 12px; }
  .two { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:12px; }
  .chart { display:flex; align-items:flex-end; gap:3px; height:160px; padding-top:8px; }
  .bar { flex:1; display:flex; flex-direction:column; justify-content:flex-end; position:relative; height:100%; }
  .bar i { display:block; background:var(--accent2); border-radius:3px 3px 0 0; min-height:2px; }
  .bar b { display:block; background:var(--accent); border-radius:3px 3px 0 0; position:absolute; left:0; right:0; bottom:0; min-height:0; }
  .bar:hover i { background:#8ea7f4; }
  .axis { display:flex; justify-content:space-between; font-size:11px; color:var(--sub); margin-top:6px; }
  .legend { display:flex; gap:14px; font-size:12px; color:var(--sub); margin-bottom:4px; }
  .legend span::before { content:""; display:inline-block; width:10px; height:10px; border-radius:2px; margin-right:5px; vertical-align:-1px; background:var(--accent2); }
  .legend span.p::before { background:var(--accent); }
  table { width:100%; border-collapse:collapse; font-size:14px; }
  td { padding:7px 0; border-top:1px solid var(--line); }
  td:last-child { text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; padding-left:12px; }
  td.path { word-break:break-all; }
  td.path a { color:inherit; text-decoration:none; } td.path a:hover { text-decoration:underline; }
  tr:first-child td { border-top:0; }
  .empty { color:var(--sub); font-size:13px; padding:8px 0; }
  .login { max-width:460px; margin:10vh auto 0; }
  .login p { color:var(--sub); font-size:14px; }
  input { width:100%; padding:11px 12px; border:1px solid var(--line); border-radius:10px; font:inherit; background:#fff; }
  button { margin-top:10px; padding:10px 16px; border:0; border-radius:10px; background:var(--ink); color:#fff; font:inherit; cursor:pointer; }
  button.ghost { background:transparent; color:var(--sub); padding:0; margin:0; font-size:13px; text-decoration:underline; }
  .err { color:#c0362c; font-size:13px; margin-top:8px; }
  [hidden] { display:none !important; }
  @media (max-width:720px) { .grid { grid-template-columns:repeat(2,1fr); } .two { grid-template-columns:1fr; } .v { font-size:24px; } }
</style>
</head>
<body>
<div class="wrap">
  <section id="login" class="card login" hidden>
    <h1>방문 통계</h1>
    <p>대표님 전용 화면입니다. 일지 편집에 쓰는 GitHub 토큰(저장소 쓰기 권한)을 넣으면 숫자가 보입니다. 토큰은 이 브라우저에만 저장되고, 이 브라우저의 방문은 통계에서 빠집니다.</p>
    <input id="token" type="password" placeholder="GitHub 토큰" autocomplete="off">
    <button id="go">확인</button>
    <div id="err" class="err" hidden></div>
  </section>

  <section id="dash" hidden>
    <header>
      <h1>방문 통계 <span class="muted">jiudesign.shop</span></h1>
      <div class="muted"><span id="asof"></span> · <button class="ghost" id="logout">토큰 지우기 (일지 편집도 꺼짐)</button></div>
    </header>
    <div class="grid" id="kpis"></div>
    <div class="card">
      <h2>최근 30일</h2>
      <div class="legend"><span class="p">방문자</span><span>페이지 조회</span></div>
      <div class="chart" id="chart"></div>
      <div class="axis" id="axis"></div>
    </div>
    <div class="two">
      <div class="card"><h2>많이 본 페이지 (30일)</h2><table id="pages"></table></div>
      <div class="card"><h2>들어온 경로 (30일)</h2><table id="sources"></table></div>
    </div>
    <p class="muted" style="margin-top:16px">방문자는 같은 날 같은 기기·인터넷을 1명으로 셉니다. 검색로봇과 대표님 브라우저는 빠집니다. 날짜는 한국 시간 기준입니다.</p>
  </section>
</div>
<script>
(function () {
  var KEY = "jd-gh-token";
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return Number(n || 0).toLocaleString("ko-KR"); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  function getToken() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }

  function showLogin(msg) {
    $("dash").hidden = true; $("login").hidden = false;
    $("err").hidden = !msg; $("err").textContent = msg || "";
  }

  function load() {
    var t = getToken();
    if (!t) return showLogin();
    fetch("/stats/api", { headers: { authorization: "Bearer " + t }, cache: "no-store" })
      .then(function (r) {
        if (r.status === 401) { showLogin("토큰을 확인하지 못했습니다. 저장소 쓰기 권한이 있는 토큰인지 확인해 주세요."); return null; }
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(function (d) { if (d) render(d); })
      .catch(function () { showLogin("통계를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요."); });
  }

  function kpi(label, b) {
    return '<div class="card"><div class="k">' + label + '</div><div class="v">' + fmt(b.visitors) +
      '<small>명</small></div><div class="muted">조회 ' + fmt(b.views) + '회</div></div>';
  }

  function render(d) {
    try { localStorage.setItem("jd-no-count", "1"); } catch (e) {}
    $("login").hidden = true; $("dash").hidden = false;
    $("asof").textContent = d.today_date + " 기준" + (d.total.since ? " · 집계 시작 " + d.total.since : "");
    $("kpis").innerHTML = kpi("오늘", d.today) + kpi("어제", d.yesterday) + kpi("최근 7일", d.last7) + kpi("최근 30일", d.last30);

    // 30일 막대: 데이터가 없는 날도 0으로 채움
    var byDay = {}; d.daily.forEach(function (r) { byDay[r.day] = r; });
    var days = [], base = new Date(d.today_date + "T00:00:00Z");
    for (var i = 29; i >= 0; i--) days.push(new Date(base - i * 864e5).toISOString().slice(0, 10));
    var max = Math.max(1, Math.max.apply(null, days.map(function (k) { return (byDay[k] || {}).views || 0; })));
    $("chart").innerHTML = days.map(function (k) {
      var r = byDay[k] || { views: 0, visitors: 0 };
      return '<div class="bar" title="' + k + ' · 방문자 ' + fmt(r.visitors) + '명 · 조회 ' + fmt(r.views) + '회">' +
        '<i style="height:' + (r.views / max * 100) + '%"></i><b style="height:' + (r.visitors / max * 100) + '%"></b></div>';
    }).join("");
    $("axis").innerHTML = "<span>" + days[0].slice(5) + "</span><span>" + days[15].slice(5) + "</span><span>오늘</span>";

    $("pages").innerHTML = d.pages.length ? d.pages.map(function (r) {
      return '<tr><td class="path"><a href="' + esc(r.path) + '" target="_blank" rel="noopener">' + esc(r.path) + '</a></td><td>' + fmt(r.views) + '</td></tr>';
    }).join("") : '<tr><td class="empty">아직 기록이 없습니다</td></tr>';
    $("sources").innerHTML = d.sources.length ? d.sources.map(function (r) {
      return '<tr><td>' + esc(r.source) + '</td><td>' + fmt(r.n) + '</td></tr>';
    }).join("") : '<tr><td class="empty">아직 기록이 없습니다 (직접 입력·즐겨찾기 방문은 여기 안 나옵니다)</td></tr>';
  }

  $("go").addEventListener("click", function () {
    var t = $("token").value.trim();
    if (!t) return;
    try { localStorage.setItem(KEY, t); } catch (e) {}
    load();
  });
  $("token").addEventListener("keydown", function (e) { if (e.key === "Enter") $("go").click(); });
  $("logout").addEventListener("click", function () {
    try { localStorage.removeItem(KEY); } catch (e) {}
    showLogin();
  });
  load();
})();
</script>
</body>
</html>`;
