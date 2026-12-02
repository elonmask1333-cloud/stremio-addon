const EP = "https://www.eporner.com";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15";
const PER = 30, E = encodeURIComponent;
const PHC = { Cookie: "accessAgeDisclaimerPH=1" };
const H = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
const json = (o) => new Response(JSON.stringify(o), { headers: H });
const clean = (s) => s.replace(/\\\//g, "/").replace(/\\u0026/g, "&").replace(/&amp;/g, "&");
const fix = (u) => clean(u).replace(/^\/\//, "https:");
const get = (u, h) => fetch(u, { headers: { "User-Agent": UA, ...(h || {}) }, cf: { cacheTtl: 300, cacheEverything: true } });
const txt = (u, h) => get(u, h).then((r) => r.text());
const meta = (id, name, poster) => ({ id, type: "movie", name, poster, background: poster });
const hints = (ref) => ({ notWebReady: true, proxyHeaders: { request: { Referer: ref, "User-Agent": UA } } });
const openS = (name, url) => ({ name, title: "Open in browser", externalUrl: url });
const ql = (u) => { const m = u.match(/(2160|1440|1080|720|480|360|240)/); return m ? m[1] + "p" : "Auto"; };
const MEDIA = /(?:https?:)?\/\/[^"'\s<>\\]+?\.(?:m3u8|mp4)[^"'\s<>\\]*/g;

/* ---------- site table (generic sites) ---------- */
const SITES = {
  rt: { name: "RedTube", base: "https://www.redtube.com", t: "aylo", cookie: PHC,
    list: (q, p) => q ? `/?search=${E(q)}&page=${p}` : `/newest?page=${p}`,
    href: /href="(\/\d{5,9})"/g },
  yp: { name: "YouPorn", base: "https://www.youporn.com", t: "aylo", cookie: PHC,
    list: (q, p) => q ? `/search/?query=${E(q)}&page=${p}` : `/browse/time/?page=${p}`,
    href: /href="(\/watch\/\d+\/[^"?]+)/g },
  t8: { name: "Tube8", base: "https://www.tube8.com", t: "aylo", cookie: PHC,
    list: (q, p) => q ? `/searches.html?q=${E(q)}&page=${p}` : `/latest.html?page=${p}`,
    href: /href="(?:https:\/\/www\.tube8\.com)?(\/[^"]+\/\d{5,}\/?)"/g },
  tz: { name: "Thumbzilla", base: "https://www.thumbzilla.com", t: "tz", cookie: PHC,
    list: (q, p) => q ? `/tags/${E(q)}?page=${p}` : `/newest?page=${p}`,
    href: /href="(\/video\/ph[a-z0-9]+\/[^"]*)"/g },
  hq: { name: "HQporner", base: "https://hqporner.com", iframe: true,
    list: (q, p) => q ? `/?q=${E(q)}&p=${p}` : `/hdporn/${p}`,
    href: /href="(\/hdporn\/\d+-[^"]+\.html)"/g },
  tn: { name: "Tnaflix", base: "https://www.tnaflix.com",
    list: (q, p) => q ? `/search.php?what=${E(q)}&page=${p}` : `/new/${p}`,
    href: /href="(\/[a-z0-9-]+\/[a-z0-9-]+\/video\d+)"/g },
  mo: { name: "Motherless", base: "https://motherless.com",
    list: (q, p) => q ? `/term/videos/${E(q)}?page=${p}` : `/videos/recent?page=${p}`,
    href: /href="(\/[A-Z0-9]{5,9})"/g },
  pt: { name: "Porntrex", base: "https://www.porntrex.com",
    list: (q, p) => q ? `/search/${E(q)}/` : `/latest-updates/${p}/`,
    href: /href="(?:https:\/\/www\.porntrex\.com)?(\/video\/\d+\/[^"]+)"/g },
  tx: { name: "Txxx", base: "https://txxx.com",
    list: (q, p) => q ? `/search/${E(q)}/` : `/latest-updates/${p}/`,
    href: /href="(?:https:\/\/txxx\.com)?(\/videos\/\d+\/[^"]+)"/g },
  hc: { name: "Hclips", base: "https://hclips.com",
    list: (q, p) => q ? `/search/${E(q)}/` : `/latest-updates/${p}/`,
    href: /href="(?:https:\/\/hclips\.com)?(\/videos\/\d+\/[^"]+)"/g },
  nv: { name: "Nuvid", base: "https://www.nuvid.com", cfg: true,
    list: (q, p) => `/search/videos/${E(q || "sex")}?page=${p}`,
    href: /href="(?:https:\/\/www\.nuvid\.com)?(\/video\/\d+\/[^"]+)"/g }
};

const ROWS = [
  ["ep-latest", "Eporner Latest"], ["ep-top", "Eporner Top Weekly"], ["xh-latest", "xHamster Newest"],
  ["ph-latest", "Pornhub Newest"], ["xv-latest", "XVideos New"], ["xn-latest", "XNXX Selection"],
  ["rt-latest", "RedTube"], ["yp-latest", "YouPorn"], ["t8-latest", "Tube8"], ["tz-latest", "Thumbzilla"],
  ["hq-latest", "HQporner"], ["bg-latest", "Beeg"], ["tn-latest", "Tnaflix"], ["mo-latest", "Motherless"],
  ["pt-latest", "Porntrex"], ["tx-latest", "Txxx"], ["hc-latest", "Hclips"], ["nv-latest", "Nuvid"]
];

const manifest = {
  id: "community.multi.fast", version: "1.3.0", name: "Adult Mix",
  description: "18 catalogs from 17 sites",
  resources: ["catalog", "meta", "stream"], types: ["movie"],
  idPrefixes: ["ep:", "xh:", "ph:", "xv:", "xn:", "bg:", ...Object.keys(SITES).map((k) => k + ":")],
  catalogs: ROWS.map(([id, name]) => ({ type: "movie", id, name, extra: [{ name: "search" }, { name: "skip" }] }))
};

/* ---------- generic list + stream ---------- */
async function listG(S, q, p) {
  const html = await txt(S.base + S.list(q, p), S.cookie);
  const seen = new Set(), out = [];
  for (const m of html.matchAll(S.href)) {
    const path = m[1];
    if (seen.has(path)) continue;
    seen.add(path);
    const w = html.slice(Math.max(0, m.index - 200), m.index + 900);
    const t = w.match(/(?:title|alt)="([^"]{4,})"/);
    const th = w.match(/(?:data-src|data-original|data-thumb_url|data-mediumthumb|src)="((?:https?:)?\/\/[^"]+\.(?:jpe?g|webp|png)[^"]*)"/);
    const slug = path.split("/").filter(Boolean).pop().replace(/[-_]/g, " ");
    out.push(meta(Object.keys(SITES).find((k) => SITES[k] === S) + ":" + path.replace(/^\//, "").replace(/\//g, "~"),
      t ? clean(t[1]) : slug, th ? fix(th[1]) : undefined));
  }
  return out;
}

async function ayloStream(S, path) {
  const page = S.base + path;
  const html = await txt(page, S.cookie);
  const s = [];
  const i = html.search(/"mediaDefinitions?":\s*\[/);
  if (i >= 0) {
    const a = html.indexOf("[", i);
    let d = 0, j = a;
    for (; j < html.length; j++) {
      if (html[j] === "[") d++;
      else if (html[j] === "]") { d--; if (!d) break; }
    }
    let defs = [];
    try { defs = JSON.parse(html.slice(a, j + 1)); } catch (e) {}
    for (const f of defs) {
      if (!f.videoUrl) continue;
      let u = clean(f.videoUrl);
      if (u[0] === "/") u = S.base + u;
      if (f.format === "hls") s.push({ name: S.name, title: (f.quality || "") + "p", url: u, behaviorHints: hints(S.base + "/") });
      else if (f.format === "mp4") {
        try {
          const l = await get(u, { Referer: page }).then((r) => r.json());
          (Array.isArray(l) ? l : []).forEach((v) => v.videoUrl &&
            s.push({ name: S.name, title: v.quality + "p mp4", url: clean(v.videoUrl), behaviorHints: hints(S.base + "/") }));
        } catch (e) {}
      }
    }
  }
  s.push(openS(S.name, page));
  return s;
}

async function genStream(S, path) {
  const page = S.base + path;
  let html = await txt(page, S.cookie);
  if (S.iframe) {
    const f = html.match(/<iframe[^>]+src=["']((?:https?:)?\/\/[^"']+)/);
    if (f) { try { html += await txt(fix(f[1]), { Referer: page }); } catch (e) {} }
  }
  html = clean(html);
  const s = [], seen = new Set();
  const add = (u, t) => {
    u = fix(u);
    if (seen.has(u) || /preview|thumb|trailer|sprite/i.test(u)) return;
    seen.add(u);
    s.push({ name: S.name, title: t || ql(u), url: u, behaviorHints: hints(S.base + "/") });
  };
  if (S.cfg) {
    try {
      const id = path.match(/video\/(\d+)/)[1];
      const j = await get(`${S.base}/player_config_json/?vid=${id}&aid=0&domain_id=0&embed=0&ref=null&check_speed=0`, { Referer: page }).then((r) => r.json());
      Object.entries(j.files || {}).forEach(([k, v]) => v && add(v, k.toUpperCase()));
    } catch (e) {}
  }
  for (const m of html.matchAll(/video_(?:alt_)?url\d*:\s*'([^']+)'/g)) add(m[1].replace(/^function\/\d+\//, ""));
  for (const m of html.matchAll(/__fileurl\s*=\s*'([^']+)'/g)) add(m[1]);
  for (const m of html.matchAll(MEDIA)) add(m[0]);
  s.push(openS(S.name, page));
  return s;
}

/* ---------- Beeg (JSON API, guessed field names) ---------- */
const BG = "https://store.externulls.com";
async function bgCat(q, p) {
  const off = (p - 1) * 48;
  const u = q ? `${BG}/facts/search?query=${E(q)}&limit=48&offset=${off}` : `${BG}/facts/tag?slug=index&limit=48&offset=${off}`;
  const d = await get(u).then((r) => r.json());
  const arr = Array.isArray(d) ? d : (d.items || d.facts || []);
  return arr.map((it) => {
    const f = it.file || (it.fc_facts && it.fc_facts[0]) || it;
    const id = f.id || f.fc_file_id || it.id;
    const name = (f.stuff && f.stuff.sf_name) || f.title || "Beeg " + id;
    return id && meta("bg:" + id, name, `https://thumbs.externulls.com/videos/${id}/0.webp`);
  }).filter(Boolean);
}
async function bgStream(id) {
  const d = await get(`${BG}/facts/file/${id}`).then((r) => r.json());
  const res = (d.file && d.file.hls_resources) || (d.fc_facts && d.fc_facts[0] && d.fc_facts[0].hls_resources) || {};
  const s = Object.entries(res).map(([k, v]) => {
    const h = (k.match(/(\d{3,4})$/) || [])[1];
    return { name: "Beeg", title: h ? h + "p" : k, url: v.startsWith("http") ? v : "https://video.beeg.com/" + v, behaviorHints: hints("https://beeg.com/") };
  });
  s.push(openS("Beeg", "https://beeg.com/" + id));
  return s;
}

/* ---------- Eporner ---------- */
async function epCat(id, q, page) {
  const u = new URL(EP + "/api/v2/video/search/");
  [["format","json"],["thumbsize","big"],["per_page",PER],["page",page],
   ["order", id === "ep-top" ? "top-weekly" : "latest"],["query", q || "all"]]
    .forEach(([k, v]) => u.searchParams.set(k, v));
  const d = await get(u).then((r) => r.json());
  return (d.videos || []).map((v) => meta("ep:" + v.id, v.title, v.default_thumb && v.default_thumb.src));
}
async function epStream(id) {
  const d = await get(`${EP}/api/v2/video/id/?id=${id}&format=json`).then((r) => r.json());
  const html = await txt(d.url);
  const seen = new Set(), s = [];
  for (const m of html.matchAll(/href="(\/dload\/[^"]*?-(\d{3,4})p[^"]*)"/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    s.push({ q: +m[2], name: "Eporner", title: m[2] + "p", url: EP + m[1], behaviorHints: hints(EP + "/") });
  }
  s.sort((a, b) => b.q - a.q);
  s.push(openS("Eporner", d.url));
  return s;
}

/* ---------- xHamster ---------- */
async function xhCat(q, page) {
  const url = q ? `https://xhamster.com/search/${E(q)}?page=${page}` : `https://xhamster.com/newest/${page}`;
  const html = await txt(url);
  const seen = new Set(), out = [];
  for (const c of html.split('href="https://xhamster.com/videos/').slice(1)) {
    const slug = c.split('"')[0];
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const th = c.match(/(?:src|data-src)="(https:\/\/[^"]+\.(?:jpg|webp)[^"]*)"/);
    out.push(meta("xh:" + slug, slug.replace(/-x[A-Za-z0-9]+$/, "").replace(/-/g, " "), th && th[1]));
  }
  return out;
}
async function xhStream(slug) {
  const page = "https://xhamster.com/videos/" + slug;
  const html = await txt(page);
  const urls = [...new Set([...html.matchAll(/"(https?:[^"]+?\.(?:m3u8|mp4)[^"]*)"/g)].map((m) => clean(m[1])))];
  const s = urls.map((u) => ({ name: "xHamster", title: ql(u), url: u, behaviorHints: hints("https://xhamster.com/") }));
  s.push(openS("xHamster", page));
  return s;
}

/* ---------- Pornhub ---------- */
async function phCat(q, page) {
  const url = q ? `https://www.pornhub.com/video/search?search=${E(q)}&page=${page}` : `https://www.pornhub.com/video?o=cm&page=${page}`;
  const html = await txt(url, PHC);
  const seen = new Set(), out = [];
  for (const c of html.split('data-video-vkey="').slice(1)) {
    const k = c.split('"')[0];
    if (!k || seen.has(k)) continue;
    seen.add(k);
    const t = c.match(/title="([^"]+)"/), th = c.match(/data-(?:mediumthumb|thumb_url)="([^"]+)"/);
    out.push(meta("ph:" + k, t ? t[1] : k, th && clean(th[1])));
  }
  return out;
}
async function phStream(key) {
  const page = "https://www.pornhub.com/view_video.php?viewkey=" + key;
  const html = await txt(page, PHC);
  const s = [];
  const md = html.match(/"mediaDefinitions":(\[.*?\]),"isVertical"/);
  if (md) {
    JSON.parse(md[1]).forEach((d) => {
      if (d.format === "hls" && d.videoUrl)
        s.push({ name: "Pornhub", title: d.quality + "p", url: clean(d.videoUrl), behaviorHints: hints("https://www.pornhub.com/") });
    });
  }
  s.push(openS("Pornhub", page));
  return s;
}

/* ---------- XVideos + XNXX ---------- */
async function tubeCat(prefix, listUrl) {
  const html = await txt(listUrl);
  const seen = new Set(), out = [];
  for (const c of html.split("thumb-block").slice(1)) {
    const l = c.match(/href="\/(video[.\-][^"]+)"/);
    if (!l || seen.has(l[1])) continue;
    seen.add(l[1]);
    const t = c.match(/title="([^"]+)"/), th = c.match(/data-src="(https:[^"]+)"/);
    out.push(meta(prefix + ":" + l[1].replace("/", "~"), t ? t[1] : l[1], th && clean(th[1])));
  }
  return out;
}
const xvCat = (q, p) => tubeCat("xv", q ? `https://www.xvideos.com/?k=${E(q)}&p=${p - 1}` : `https://www.xvideos.com/new/${p - 1}`);
const xnCat = (q, p) => tubeCat("xn", q ? `https://www.xnxx.com/search/${E(q)}/${p - 1}` : `https://www.xnxx.com/todays-selection/${p - 1}`);
async function tubeStream(host, label, id) {
  const page = `https://${host}/${id.replace("~", "/")}`;
  const html = await txt(page);
  const ref = `https://${host}/`, s = [];
  const hi = html.match(/setVideoUrlHigh\('([^']+)'/), lo = html.match(/setVideoUrlLow\('([^']+)'/), hls = html.match(/setVideoHLS\('([^']+)'/);
  if (hls) s.push({ name: label, title: "HLS (auto)", url: hls[1], behaviorHints: hints(ref) });
  if (hi) s.push({ name: label, title: "High", url: hi[1], behaviorHints: hints(ref) });
  if (lo) s.push({ name: label, title: "Low", url: lo[1], behaviorHints: hints(ref) });
  s.push(openS(label, page));
  return s;
}

/* ---------- router ---------- */
export default {
  async fetch(req) {
    if (req.method === "OPTIONS") return new Response(null, { headers: H });
    try {
      const p = new URL(req.url).pathname.replace(/\.json$/, "").split("/").filter(Boolean);
      if (p[0] === "manifest" || !p[0]) return json(manifest);

      if (p[0] === "catalog") {
        const id = p[2], k = id.slice(0, 2);
        const x = p[3] ? Object.fromEntries(new URLSearchParams(p[3])) : {};
        const page = Math.floor((+x.skip || 0) / PER) + 1;
        let metas = [];
        try {
          if (k === "ep") metas = await epCat(id, x.search, page);
          else if (k === "xh") metas = await xhCat(x.search, page);
          else if (k === "ph") metas = await phCat(x.search, page);
          else if (k === "xv") metas = await xvCat(x.search, page);
          else if (k === "xn") metas = await xnCat(x.search, page);
          else if (k === "bg") metas = await bgCat(x.search, page);
          else if (SITES[k]) metas = await listG(SITES[k], x.search, page);
        } catch (e) {}
        return json({ metas });
      }

      const full = decodeURIComponent(p[2] || "");
      const [site, ...rest] = full.split(":");
      const id = rest.join(":");

      if (p[0] === "meta") return json({ meta: { id: full, type: "movie", name: id.replace(/[~\-]/g, " ") } });

      if (p[0] === "stream") {
        let streams = [];
        try {
          if (site === "ep") streams = await epStream(id);
          else if (site === "xh") streams = await xhStream(id);
          else if (site === "ph") streams = await phStream(id);
          else if (site === "xv") streams = await tubeStream("www.xvideos.com", "XVideos", id);
          else if (site === "xn") streams = await tubeStream("www.xnxx.com", "XNXX", id);
          else if (site === "bg") streams = await bgStream(id);
          else if (SITES[site]) {
            const S = SITES[site], path = "/" + id.replace(/~/g, "/");
            if (S.t === "aylo") streams = await ayloStream(S, path);
            else if (S.t === "tz") {
              const m = path.match(/video\/(ph[a-z0-9]+)/);
              streams = m ? await phStream(m[1]) : [openS(S.name, S.base + path)];
            } else streams = await genStream(S, path);
          }
        } catch (e) {}
        return json({ streams });
      }
      return json({});
    } catch (e) {
      return json({ metas: [], streams: [] });
    }
  }
};
