// jiudesign.shop Worker
// 1) 예전 주소 → jiudesign.shop 301 이동
// 2) 방문 카운터: 페이지가 열릴 때 /_v 로 기록 → Durable Object(SQLite)에 날짜·페이지별로 저장
// 3) 방문 통계 화면 /stats/ : GitHub 토큰(저장소 쓰기 권한)이 있는 대표님만 숫자를 볼 수 있음
import { DurableObject } from "cloudflare:workers";
import { STATS_HTML } from "./stats_page.js";

const MAIN_HOST = "jiudesign.shop";
const REDIRECT_HOSTS = ["jiudesign.gracia0304.workers.dev", "www.jiudesign.shop"];
const REPO = "jiudesign/jiudesign-site"; // 이 저장소에 쓰기 권한이 있는 토큰만 통계를 볼 수 있음
const BOT_RE = /bot|crawl|spider|slurp|preview|headless|lighthouse|python|curl|wget|httpclient|facebookexternalhit|yeti|daum/i;

// 한국 시간 기준 날짜 (YYYY-MM-DD)
function kstDay(offsetDays = 0) {
  return new Date(Date.now() + 9 * 3600e3 - offsetDays * 86400e3).toISOString().slice(0, 10);
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function counter(env) {
  return env.VISITS.get(env.VISITS.idFromName("main"));
}

// ---------- 방문 기록 ----------
async function recordVisit(request, env) {
  const ua = request.headers.get("user-agent") || "";
  if (!ua || BOT_RE.test(ua)) return new Response(null, { status: 204 });

  let body = {};
  try { body = JSON.parse(await request.text()); } catch (e) {}
  let path = typeof body.p === "string" ? body.p : "/";
  if (!path.startsWith("/") || path.length > 200 || path.startsWith("/stats") || path.startsWith("/admin")) {
    return new Response(null, { status: 204 });
  }

  // 유입 경로: 다른 사이트에서 왔을 때만 그 사이트 이름(호스트)을 기록
  let source = "";
  if (typeof body.r === "string" && body.r) {
    try {
      const host = new URL(body.r).hostname.replace(/^www\./, "");
      if (host && !host.endsWith(MAIN_HOST)) source = host.slice(0, 100);
    } catch (e) {}
  }

  const day = kstDay();
  const ip = request.headers.get("cf-connecting-ip") || "";
  // 같은 날 같은 사람(IP+브라우저)을 1명으로 세기 위한 값. 원래 IP는 저장하지 않음
  const visitor = (await sha256(`${day}|${ip}|${ua}`)).slice(0, 24);

  await counter(env).record(day, path, source, visitor);
  return new Response(null, { status: 204 });
}

// ---------- 대표님 확인 (GitHub 토큰) ----------
const verified = new Map(); // 토큰 해시 → 확인 만료 시각 (같은 Worker 인스턴스 안에서 10분)

async function isOwner(request) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  const key = await sha256(token);
  const until = verified.get(key);
  if (until && until > Date.now()) return true;

  const res = await fetch(`https://api.github.com/repos/${REPO}`, {
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "user-agent": "jiudesign-stats",
    },
  });
  if (!res.ok) return false;
  const repo = await res.json();
  const ok = !!(repo.permissions && (repo.permissions.push || repo.permissions.admin));
  if (ok) verified.set(key, Date.now() + 10 * 60e3);
  return ok;
}

async function statsApi(request, env) {
  if (!(await isOwner(request))) return json({ error: "unauthorized" }, 401);
  return json(await counter(env).summary(kstDay(), kstDay(1), kstDay(6), kstDay(29)));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (REDIRECT_HOSTS.includes(url.hostname)) {
      url.hostname = MAIN_HOST;
      url.protocol = "https:";
      url.port = "";
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === "/_v" && request.method === "POST") {
      try { return await recordVisit(request, env); }
      catch (e) { return new Response(null, { status: 204 }); } // 기록 실패가 사이트를 막지 않도록
    }
    if (url.pathname === "/stats/api") return statsApi(request, env);
    if (url.pathname === "/stats" || url.pathname === "/stats/") {
      return new Response(STATS_HTML, {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "x-robots-tag": "noindex, nofollow",
        },
      });
    }
    return env.ASSETS.fetch(request);
  },
};

// ---------- 저장소: Durable Object (SQLite, 무료 플랜 사용 가능) ----------
export class VisitCounter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS page_views (day TEXT, path TEXT, views INTEGER, PRIMARY KEY (day, path));
      CREATE TABLE IF NOT EXISTS day_visitors (day TEXT PRIMARY KEY, visitors INTEGER);
      CREATE TABLE IF NOT EXISTS seen (day TEXT, h TEXT, PRIMARY KEY (day, h));
      CREATE TABLE IF NOT EXISTS sources (day TEXT, source TEXT, n INTEGER, PRIMARY KEY (day, source));
    `);
  }

  record(day, path, source, visitor) {
    this.sql.exec(
      `INSERT INTO page_views VALUES (?, ?, 1) ON CONFLICT(day, path) DO UPDATE SET views = views + 1`,
      day, path);
    const isNew = this.sql.exec(
      `INSERT OR IGNORE INTO seen VALUES (?, ?) RETURNING h`, day, visitor).toArray().length > 0;
    if (isNew) {
      this.sql.exec(
        `INSERT INTO day_visitors VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET visitors = visitors + 1`, day);
      // 하루 지난 방문자 구분값은 지워서 저장 공간을 아낌 (숫자는 day_visitors 에 남음)
      this.sql.exec(`DELETE FROM seen WHERE day < ?`, day);
    }
    if (source) {
      this.sql.exec(
        `INSERT INTO sources VALUES (?, ?, 1) ON CONFLICT(day, source) DO UPDATE SET n = n + 1`,
        day, source);
    }
  }

  summary(today, yesterday, d7, d30) {
    const one = (q, ...a) => this.sql.exec(q, ...a).toArray()[0] || {};
    const views = (from, to) => one(
      `SELECT COALESCE(SUM(views),0) AS v FROM page_views WHERE day BETWEEN ? AND ?`, from, to).v;
    const people = (from, to) => one(
      `SELECT COALESCE(SUM(visitors),0) AS v FROM day_visitors WHERE day BETWEEN ? AND ?`, from, to).v;
    const block = (from, to) => ({ views: views(from, to), visitors: people(from, to) });

    return {
      today: block(today, today),
      yesterday: block(yesterday, yesterday),
      last7: block(d7, today),
      last30: block(d30, today),
      total: { views: one(`SELECT COALESCE(SUM(views),0) AS v FROM page_views`).v,
               visitors: one(`SELECT COALESCE(SUM(visitors),0) AS v FROM day_visitors`).v,
               since: one(`SELECT MIN(day) AS d FROM page_views`).d || null },
      daily: this.sql.exec(
        `SELECT p.day AS day, SUM(p.views) AS views, COALESCE(MAX(d.visitors),0) AS visitors
           FROM page_views p LEFT JOIN day_visitors d ON d.day = p.day
          WHERE p.day >= ? GROUP BY p.day ORDER BY p.day DESC`, d30).toArray(),
      pages: this.sql.exec(
        `SELECT path, SUM(views) AS views FROM page_views WHERE day >= ?
          GROUP BY path ORDER BY views DESC LIMIT 15`, d30).toArray(),
      sources: this.sql.exec(
        `SELECT source, SUM(n) AS n FROM sources WHERE day >= ?
          GROUP BY source ORDER BY n DESC LIMIT 10`, d30).toArray(),
      today_date: today,
    };
  }
}
