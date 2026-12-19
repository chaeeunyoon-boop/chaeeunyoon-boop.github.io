#!/usr/bin/env node
/* =============================================================
   build.mjs — data.js 한 곳에서 정적 HTML을 만든다. (의존성 없음, Node 18+)

   실행:   node build.mjs          생성 파일을 쓴다
           node build.mjs --check  생성 결과가 저장소와 다르면 실패(종료코드 1)

   만드는 것
     index.html (GEN 표시 구간만)   홈의 초기 HTML: 프로필·성과·사례 카드·경력·기술·연락
     profile/  projects/<slug>/     한국어 프로필·사례 상세
     en/  en/profile/  en/projects/<slug>/   직접 열 수 있는 영문 페이지
     sitemap.xml  robots.txt

   원본은 data.js(SITE)와 site-html.js 입니다. 생성 파일을 손으로 고치지 마세요.
   ============================================================= */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CHECK = process.argv.includes("--check");

/* ---------- 원본 읽기 ---------- */
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, "site-html.js"), "utf8"), ctx);
const SITE = vm.runInContext(fs.readFileSync(path.join(ROOT, "data.js"), "utf8") + "\n;SITE;", ctx);
const H = ctx.SiteHTML;
const { esc, tx, arrow } = H;
const P = SITE.profile;
const BASE = P.siteUrl.replace(/\/$/, "");
const PAGE_LANGS = ["ko", "en"];
const LANG_ATTR = { ko: "ko", en: "en" };

const written = [];
const stale = [];
function writeFile(rel, content) {
  const file = path.join(ROOT, rel);
  const next = content.replace(/\r\n/g, "\n");
  const prev = fs.existsSync(file) ? fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n") : null;
  if (prev === next) return;
  if (CHECK) { stale.push(rel); return; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, next, "utf8");
  written.push(rel);
}

/* ---------- 공통 조각 ---------- */
const svgArrow = (cls) =>
  `<svg${cls ? ` class="${cls}"` : ""} viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>`;
const lab = (k, lang) => tx(P.labels[k], lang);
const ul = (items) => `<ul class="plain">${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;

const urls = {
  home: (lang) => `${BASE}/${lang === "en" ? "en/" : ""}`,
  profile: (lang) => `${BASE}/${lang === "en" ? "en/" : ""}profile/`,
  project: (lang, slug) => `${BASE}/${lang === "en" ? "en/" : ""}projects/${slug}/`,
};
const rootOf = (depth) => "../".repeat(depth);

/* ---------- JSON-LD (화면에 보이는 내용과 같은 사실만) ---------- */
function personNode(lang) {
  return {
    "@type": "Person",
    "@id": `${BASE}/#person`,
    name: tx(P.name, lang),
    alternateName: lang === "ko" ? P.name.en : P.name.ko,
    jobTitle: P.jobTitle,
    worksFor: { "@type": "Organization", name: P.employerName },
    url: `${BASE}/`,
    email: `mailto:${SITE.meta.email}`,
    sameAs: [SITE.meta.linkedin, SITE.meta.github],
    description: tx(P.summary, lang),
  };
}
function jsonLd(obj) {
  return `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...obj }).replace(/</g, "\\u003c")}</script>`;
}
function profileLd(lang, url) {
  return jsonLd({ "@type": "ProfilePage", url, inLanguage: LANG_ATTR[lang], dateModified: P.updated, mainEntity: personNode(lang) });
}
function projectLd(lang, d, url) {
  const work = {
    "@type": "CreativeWork",
    "@id": `${url}#case`,
    name: tx(d.title, lang),
    description: tx(d.desc, lang),
    abstract: d.answer ? tx(d.answer.a, lang) : undefined,
    url,
    inLanguage: LANG_ATTR[lang],
    dateModified: P.updated,
    author: { "@id": `${BASE}/#person`, "@type": "Person", name: tx(P.name, lang) },
    isPartOf: { "@type": "ProfilePage", url: urls.profile(lang) },
  };
  if (!d.faq || !d.faq.length) return jsonLd(work);
  /* FAQPage: 화면의 '자주 묻는 질문'과 같은 문장만 넣는다 */
  const faq = {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    url,
    inLanguage: LANG_ATTR[lang],
    about: { "@id": `${url}#case` },
    mainEntity: d.faq.map((f) => ({
      "@type": "Question",
      name: tx(f.q, lang),
      acceptedAnswer: { "@type": "Answer", text: tx(f.a, lang) },
    })),
  };
  return jsonLd({ "@graph": [work, faq] });
}

/* ---------- <head> 메타 ---------- */
function headMeta({ lang, title, desc, canonical, alt, ld, ogType, md }) {
  const out = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    `<link rel="alternate" hreflang="ko" href="${esc(alt.ko)}" />`,
    `<link rel="alternate" hreflang="en" href="${esc(alt.en)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${esc(alt.ko)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    `<meta property="og:type" content="${ogType || "profile"}" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    `<meta property="og:site_name" content="${esc(tx(P.name, lang))} — Portfolio" />`,
    `<meta property="og:locale" content="${lang === "ko" ? "ko_KR" : "en_US"}" />`,
    md ? `<link rel="alternate" type="text/markdown" href="${esc(md)}" title="${lang === "ko" ? "텍스트 버전 (AI·스크립트용)" : "Text version (for AI and scripts)"}" />` : "",
    ld,
  ].filter(Boolean);
  return out.join("\n");
}

/* ---------- 홈(index.html)의 JS 전용 영역을 같은 마크업으로 미리 그린다 ---------- */
const home = {
  metrics(lang) {
    return SITE.metrics.map((m, i) =>
      `<li class="metric"><div class="metric__top"><span class="metric__label">${esc(tx(m.label, lang))}</span><span class="metric__idx">0${i + 1}</span></div>` +
      `<div class="metric__nums"><span class="metric__before">${esc(tx(m.before, lang))}</span>${svgArrow("metric__arrow")}<span class="metric__after">${esc(tx(m.after, lang))}</span></div></li>`
    ).join("");
  },
  rail(lang) {
    return SITE.cases.map((c, i) =>
      `<button type="button" class="railbtn${i === 0 ? " is-active" : ""}" role="tab" aria-selected="${i === 0}"><span class="railbtn__no">${esc(c.no)}</span><span class="railbtn__title">${esc(tx(c.title, lang))}</span></button>`
    ).join("");
  },
  panel(lang) {
    const c = SITE.cases[0];
    const labels = [SITE.ui.step1, SITE.ui.step2, SITE.ui.step3];
    let h = `<div class="case__meta"><span class="case__tag">${esc(tx(c.tag, lang))}</span><span class="case__org">${esc(tx(c.org, lang))}</span><span class="case__period">${esc(tx(c.period, lang))}</span><span class="case__role">${esc(tx(c.role, lang))}</span></div>`;
    h += `<h3 class="case__title">${esc(tx(c.title, lang))}</h3><p class="case__onliner">${esc(tx(c.oneLiner, lang))}</p>`;
    h += `<div class="steps" role="tablist">` + labels.map((l, i) =>
      `<button type="button" class="step${i === 0 ? " is-active" : ""}" role="tab" aria-selected="${i === 0}"><span class="step__no">0${i + 1}</span><span class="step__label">${esc(tx(l, lang).replace(/^\d+\s·\s/, ""))}</span></button>`
    ).join("") + `</div>`;
    h += `<div class="stepbody" role="tabpanel">` + (c.problem.lead ? `<p class="stepbody__lead">${esc(tx(c.problem.lead, lang))}</p>` : "") +
      `<ul class="bullets">${c.problem.bullets.map((b) => `<li>${esc(tx(b, lang))}</li>`).join("")}</ul></div>`;
    return h;
  },
  layers: (lang) => SITE.layers.map((l) =>
    `<article class="layer"><span class="layer__tag">${esc(l.tag)}</span><h3>${esc(tx(l.title, lang))}</h3><p>${esc(tx(l.desc, lang))}</p><p class="layer__ex">${esc(tx(l.example, lang))}</p></article>`).join(""),
  principles: (lang) => SITE.principles.map((p) =>
    `<article class="principle"><span class="principle__no">${esc(p.no)}</span><h3>${esc(tx(p.title, lang))}</h3><p>${esc(tx(p.body, lang))}</p></article>`).join(""),
  stack: (lang) => SITE.stack.map((row) =>
    `<div class="stackrow"><span class="stackrow__group">${esc(tx(row.group, lang))}</span><div class="stackrow__items">${row.items.map((it) => `<span>${esc(tx(it, lang))}</span>`).join("")}</div></div>`).join(""),
  domain: (lang) => SITE.domain.map((d) =>
    `<article class="domain__card"><span class="domain__tag mono">${esc(d.tag)}</span><h4 class="domain__title">${esc(tx(d.title, lang))}</h4><p class="domain__desc">${esc(tx(d.desc, lang))}</p></article>`).join(""),
  domainLink: (lang) => esc(tx(SITE.domainLink, lang)),
  timeline: (lang) => SITE.timeline.map((it) =>
    `<li class="tl"><div class="tl__head"><span class="tl__period">${esc(tx(it.period, lang))}</span><span class="tl__org">${esc(tx(it.org, lang))}</span><span class="tl__role">${esc(tx(it.role, lang))}</span></div><ul>${it.bullets.map((b) => `<li>${esc(tx(b, lang))}</li>`).join("")}</ul></li>`).join(""),
  contact: () => SITE.contact.map((c) => {
    const ext = c.href.indexOf("http") === 0;
    return `<a class="clink" href="${esc(c.href)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ""}><span><span class="clink__key">${esc(c.key)}</span><span class="clink__val">${esc(c.value)}</span></span>${svgArrow()}</a>`;
  }).join(""),
};

function fillMarkers(html, map) {
  for (const [name, body] of Object.entries(map)) {
    const re = new RegExp(`<!--GEN:${name}-->[\\s\\S]*?<!--/GEN:${name}-->`);
    if (!re.test(html)) throw new Error(`index.html에 GEN:${name} 표시가 없습니다`);
    html = html.replace(re, () => `<!--GEN:${name}-->${body}<!--/GEN:${name}-->`);
  }
  return html;
}

function buildIndex() {
  const lang = "ko";
  const rel = "index.html";
  const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const head = headMeta({
    lang,
    title: tx(SITE.ui.title, lang),
    desc: tx(SITE.ui.desc, lang),
    canonical: urls.home("ko"),
    alt: { ko: urls.home("ko"), en: urls.home("en") },
    ld: profileLd(lang, urls.home("ko")),
  });
  const out = fillMarkers(src, {
    head: "\n" + head + "\n",
    metrics: home.metrics(lang),
    profile: H.profileBlock(SITE, lang, { root: "" }),
    caseCards: H.caseCards(SITE, lang, { root: "" }),
    caseRail: home.rail(lang),
    casePanel: home.panel(lang),
    layers: home.layers(lang),
    principles: home.principles(lang),
    stack: home.stack(lang),
    domain: home.domain(lang),
    domainLink: home.domainLink(lang),
    timeline: home.timeline(lang),
    contact: home.contact(),
  });
  writeFile(rel, out);
}

/* ---------- 정적 하위 페이지 공통 틀 ---------- */
const FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230b0e14'/%3E%3Ctext x='32' y='43' font-family='monospace' font-size='30' fill='%233ddc97' text-anchor='middle'%3ECY%3C/text%3E%3C/svg%3E";

function shell({ lang, depth, headHtml, navActive, altPaths, body }) {
  const r = rootOf(depth);
  const en = lang === "en";
  const prefix = en ? r + "en/" : r;
  const nav = [
    ["home", prefix, lab("home", lang)],
    ["profile", prefix + "profile/", lab("profile", lang)],
    ["contact", prefix + "profile/#contact", lab("contact", lang)],
  ].map(([k, href, text]) => `<a href="${href}"${navActive === k ? ' aria-current="page"' : ""}>${esc(text)}</a>`).join("");
  const seg = PAGE_LANGS.map((l) =>
    `<a class="seg__btn${l === lang ? " is-active" : ""}" href="${altPaths[l]}" hreflang="${l}" lang="${l}" data-setlang="${l}"${l === lang ? ' aria-current="true"' : ""}>${l.toUpperCase()}</a>`
  ).join("");
  return `<!DOCTYPE html>
<html lang="${LANG_ATTR[lang]}" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
${headHtml}
<script>(function(){try{var t=localStorage.getItem("ax.theme");if(t!=="dark"&&t!=="light"){t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}document.documentElement.setAttribute("data-theme",t)}catch(e){}})();</script>
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
<link rel="stylesheet" href="${r}styles.css?v=15" />
<link rel="stylesheet" href="${r}pages.css?v=3" />
<link rel="icon" href="${FAVICON}" />
</head>
<body class="subpage">
<a class="skip" href="#main">${esc(lab("skip", lang))}</a>
<header class="topbar">
  <div class="wrap topbar__inner">
    <a class="brand" href="${prefix}">
      <span class="brand__mark">CY</span>
      <span class="brand__text"><strong>Chaeeun Yun</strong><em>${esc(tx(P.headline, lang))}</em></span>
    </a>
    <nav class="nav" aria-label="Pages">${nav}</nav>
    <div class="toggles">
      <div class="seg" role="group" aria-label="${esc(lab("lang", lang))}">${seg}</div>
      <button type="button" id="themeToggle" class="iconbtn" aria-label="${esc(lab("theme", lang))}" title="${esc(lab("theme", lang))}">
        <svg class="i-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>
        <svg class="i-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.4 8.4 0 1 0 10.2 10.2z"/></svg>
      </button>
    </div>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="footer">
  <div class="wrap footer__inner">
    <p class="mono">© <span id="year">2026</span> Chaeeun Yun · ${esc(lab("updated", lang))} ${esc(P.updated)}</p>
    <p class="mono footer__meta">${esc(lab("footer", lang))}</p>
  </div>
</footer>
<script src="${r}page.js?v=1"></script>
</body>
</html>
`;
}

const section = (cls, inner) => `<section class="section ${cls || ""}"><div class="wrap">${inner}</div></section>`;
const h2 = (id, text, eyebrow) =>
  `<header class="section__head"${id ? ` id="${id}"` : ""}>${eyebrow ? `<p class="eyebrow mono">${esc(eyebrow)}</p>` : ""}<h2>${esc(text)}</h2></header>`;

function stackBlock(lang) {
  return `<div class="stack">${home.stack(lang)}</div><p class="note">${esc(tx(P.skillsNote, lang))}</p>`;
}
function skillsBlock(lang, depth) {
  const r = rootOf(depth) + (lang === "en" ? "en/" : "");
  return `<ul class="skills">${P.skills.map((s) => {
    const links = s.cases.map((id) => {
      const d = H.findDetail(SITE, id);
      const c = H.findCase(SITE, id);
      return `<a href="${r}projects/${d.slug}/">${esc(c.no)} ${esc(tx(d.title, lang).split(" — ")[0])}</a>`;
    }).join(" · ");
    return `<li><strong>${esc(tx(s.area, lang))}</strong><span>${esc(tx(s.text, lang))}</span><em>${links}</em></li>`;
  }).join("")}</ul>`;
}
function metricsBlock(lang) {
  return `<ul class="metrics">${home.metrics(lang)}</ul>`;
}

/* ---------- 영문 홈 ---------- */
function buildHome(lang) {
  const depth = 1; // /en/
  const r = rootOf(depth);
  const title = tx(SITE.ui.title, lang);
  const desc = tx(SITE.ui.desc, lang);
  const headHtml = headMeta({
    lang, title, desc,
    canonical: urls.home(lang),
    alt: { ko: urls.home("ko"), en: urls.home("en") },
    ld: profileLd(lang, urls.home(lang)),
  });
  const body =
    `<section class="section subhero"><div class="wrap"><p class="eyebrow mono">PROFILE</p><h1>${esc(tx(P.name, lang))} <span>${esc(P.name.ko)}</span></h1>` +
    `<p class="subhero__sub">${esc(tx(P.headline, lang))}</p>` +
    `<p class="subhero__links"><a class="btn" href="${r}"><span>${esc(lab("fullSite", lang))}</span>${arrow()}</a></p></div></section>` +
    section("section--alt", `<div id="profile">${H.profileBlock(SITE, lang, { root: r })}</div>`) +
    section("", h2("metrics", lab("metrics", lang)) + metricsBlock(lang)) +
    section("section--alt", h2("cases", lab("cases", lang)) + `<div class="ccards">${H.caseCards(SITE, lang, { root: r })}</div>`) +
    section("", h2("stack", lab("stack", lang)) + stackBlock(lang) + skillsBlock(lang, depth)) +
    section("section--alt", h2("career", lab("careers", lang)) + `<ol class="timeline">${home.timeline(lang)}</ol>`) +
    section("section--contact", h2("contact", lab("contact", lang)) + `<div class="contact__links">${home.contact()}</div>`);
  writeFile("en/index.html", shell({
    lang, depth, headHtml, navActive: "home",
    altPaths: { ko: r, en: "./" },
    body,
  }));
}

/* ---------- 프로필 ---------- */
function buildProfile(lang) {
  const depth = lang === "en" ? 2 : 1;
  const r = rootOf(depth);
  const title = lang === "ko"
    ? `${tx(P.name, lang)} 프로필 — ${P.jobTitle} · 크리에이터 마케팅 운영과 AI 워크플로우`
    : `${tx(P.name, lang)} — Profile: ${P.jobTitle}, creator marketing operations and AI workflows`;
  const desc = `${tx(P.summary, lang)} ${tx(P.representative, lang)}`;
  const headHtml = headMeta({
    lang, title, desc,
    canonical: urls.profile(lang),
    alt: { ko: urls.profile("ko"), en: urls.profile("en") },
    ld: profileLd(lang, urls.profile(lang)),
  });
  const body =
    `<section class="section subhero"><div class="wrap"><p class="eyebrow mono">PROFILE</p><h1>${esc(tx(P.name, lang))} <span>${esc(lang === "ko" ? P.name.en : P.name.ko)}</span></h1>` +
    `<p class="subhero__sub">${esc(P.jobTitle)} · ${esc(tx(P.employer, lang))}</p></div></section>` +
    section("section--alt", H.profileBlock(SITE, lang, { root: r, noMore: true })) +
    section("", h2("metrics", lab("metrics", lang)) + metricsBlock(lang)) +
    section("section--alt", h2("cases", lab("cases", lang)) + `<div class="ccards">${H.caseCards(SITE, lang, { root: r })}</div>`) +
    section("", h2("stack", lab("stack", lang)) + stackBlock(lang) + skillsBlock(lang, depth)) +
    section("section--alt", h2("career", lab("careers", lang)) + `<ol class="timeline">${home.timeline(lang)}</ol>` +
      `<div class="domain">${home.domain(lang)}</div><p class="domain__link">${home.domainLink(lang)}</p>`) +
    section("section--contact", h2("contact", lab("contact", lang)) + `<div class="contact__links">${home.contact()}</div>` +
      `<p class="note">${esc(lab("updated", lang))}: ${esc(P.updated)}</p>`);
  const rel = lang === "en" ? "en/profile/index.html" : "profile/index.html";
  writeFile(rel, shell({
    lang, depth, headHtml, navActive: "profile",
    altPaths: { ko: lang === "ko" ? "./" : r + "profile/", en: lang === "en" ? "./" : r + "en/profile/" },
    body,
  }));
}

/* ---------- 사례 상세 ---------- */
function buildProject(lang, d) {
  const c = H.findCase(SITE, d.id);
  const depth = lang === "en" ? 3 : 2;
  const r = rootOf(depth);
  const prefix = lang === "en" ? r + "en/" : r;
  const title = `${tx(d.title, lang)} | ${tx(P.name, lang)}`;
  const headHtml = headMeta({
    lang, title, desc: tx(d.desc, lang),
    canonical: urls.project(lang, d.slug),
    alt: { ko: urls.project("ko", d.slug), en: urls.project("en", d.slug) },
    ld: projectLd(lang, d, urls.project(lang, d.slug)),
    ogType: "article",
    md: urls.project(lang, d.slug) + "index.md",
  });
  const flow = `<ol class="flowlist">${c.rules.flow.map((f) =>
    `<li${f.gate ? ' class="is-gate"' : ""}><strong>${esc(tx(f.label, lang))}</strong> <span>${esc(tx(f.sub, lang))}</span>${f.gate ? ` <em>${lang === "ko" ? "사람 승인 지점" : "human approval point"}</em>` : ""}</li>`).join("")}</ol>` +
    `<p class="chips">${c.rules.notes.map((n) => `<span>${esc(tx(n, lang))}</span>`).join("")}</p>`;
  const results = `<table class="rtable"><thead><tr><th>${esc(lab("group", lang))}</th><th>${esc(lab("before", lang))}</th><th>${esc(lab("after", lang))}</th></tr></thead><tbody>` +
    c.impact.metrics.map((m) => `<tr><th scope="row">${esc(tx(m.label, lang))}</th><td>${esc(tx(m.before, lang))}</td><td><strong>${esc(tx(m.after, lang))}</strong></td></tr>`).join("") +
    `</tbody></table><p class="cond">${esc(tx(d.conditions, lang))}</p>` +
    (c.impact.note ? `<p class="note">${esc(tx(c.impact.note, lang))}</p>` : "");
  let tests = "";
  if (d.id === "work-agent") {
    const E = SITE.demos.evidence;
    tests = `<h3>${esc(lab("tests", lang))}</h3><p>${esc(tx(E.lead, lang))}</p>` +
      `<table class="rtable"><thead><tr><th>${esc(lab("result", lang))}</th><th>${esc(lab("group", lang))}</th></tr></thead><tbody>` +
      E.stats.map((s) => `<tr><th scope="row"><strong>${esc(s.value)}</strong> ${esc(tx(s.label, lang))}</th><td>${esc(tx(s.sub, lang))}</td></tr>`).join("") +
      `</tbody></table><p class="note">${esc(tx(E.note, lang))}</p>`;
  }
  const links = `<ul class="plain">${d.links.map((l) => {
    const href = l.href.indexOf("index.html") === 0 ? r + l.href.replace("index.html", "") : r + l.href;
    return `<li><a href="${esc(href)}">${esc(tx(l.label, lang))}</a></li>`;
  }).join("")}</ul>`;
  const roles = `<ul class="plain">${d.roles.map((id) => {
    const ro = P.interests.find((i) => i.id === id);
    return `<li>${esc(tx(ro.name, lang))}</li>`;
  }).join("")}</ul><p class="note">${esc(tx(P.roleNote, lang))}</p>`;
  const others = SITE.caseDetails.filter((x) => x.id !== d.id).map((x) => {
    const oc = H.findCase(SITE, x.id);
    return `<li><a href="${prefix}projects/${x.slug}/">${esc(oc.no)} ${esc(tx(x.title, lang))}</a></li>`;
  }).join("");

  const body =
    `<section class="section subhero"><div class="wrap">` +
    `<nav class="crumbs" aria-label="Breadcrumb"><a href="${prefix}">${esc(lab("home", lang))}</a> / <a href="${prefix}profile/">${esc(lab("profile", lang))}</a> / <span>${esc(lab("projects", lang))} ${esc(c.no)}</span></nav>` +
    `<p class="eyebrow mono">CASE ${esc(c.no)} · ${esc(tx(c.tag, lang))}</p><h1>${esc(tx(d.title, lang))}</h1>` +
    `<p class="subhero__sub">${esc(tx(c.oneLiner, lang))}</p>` +
    `<dl class="kv"><div><dt>${esc(lab("role", lang))}</dt><dd>${esc(tx(c.role, lang))}</dd></div>` +
    `<div><dt>${esc(tx({ ko: "소속 · 기간", en: "Employer · period" }, lang))}</dt><dd>${esc(tx(c.org, lang))} · ${esc(tx(c.period, lang))}</dd></div>` +
    `<div><dt>${esc(lab("status", lang))}</dt><dd>${esc(tx(d.status, lang))}</dd></div></dl>` +
    `</div></section>` +
    (d.answer ? section("section--answer", h2("answer", tx(d.answer.q, lang), lab("answerEyebrow", lang)) + `<p class="answer">${esc(tx(d.answer.a, lang))}</p>`) : "") +
    section("section--alt", h2("problem", lab("problem", lang)) + `<ul class="bullets">${c.problem.bullets.map((b) => `<li>${esc(tx(b, lang))}</li>`).join("")}</ul>`) +
    section("", h2("contribution", lab("contribution", lang)) + `<ul class="bullets">${d.contribution.map((b) => `<li>${esc(tx(b, lang))}</li>`).join("")}</ul>` +
      `<h3>${esc(lab("flow", lang))}</h3>${flow}`) +
    section("section--alt", h2("tech", lab("tech", lang)) + `<ul class="bullets">${d.tech.map((b) => `<li>${esc(tx(b, lang))}</li>`).join("")}</ul>`) +
    section("", h2("results", lab("results", lang)) + results + tests) +
    section("section--alt", h2("limits", lab("limits", lang)) + `<ul class="bullets">${d.limits.map((b) => `<li>${esc(tx(b, lang))}</li>`).join("")}</ul>`) +
    (d.faq ? section("", h2("faq", lab("faq", lang)) + `<div class="faq">${d.faq.map((f) => `<details><summary>${esc(tx(f.q, lang))}</summary><p>${esc(tx(f.a, lang))}</p></details>`).join("")}</div>`) : "") +
    section(d.faq ? "section--alt" : "", h2("evidence", lab("evidence", lang)) + links + `<h3>${esc(lab("related", lang))}</h3>${roles}`) +
    section(d.faq ? "section--contact" : "section--alt section--contact", `<h3>${esc(lab("otherCases", lang))}</h3><ul class="plain">${others}</ul>` +
      `<p class="subhero__links"><a class="btn" href="${prefix}profile/"><span>${esc(lab("readProfile", lang))}</span>${arrow()}</a></p>` +
      `<p class="note textver">${esc(lab("textVersion", lang))}: <a href="index.md">index.md</a> · <a href="${r}llms.txt">llms.txt</a></p>`);
  const rel = (lang === "en" ? "en/" : "") + `projects/${d.slug}/index.html`;
  writeFile(rel, shell({
    lang, depth, headHtml, navActive: "profile",
    altPaths: {
      ko: lang === "ko" ? "./" : `${r}projects/${d.slug}/`,
      en: lang === "en" ? "./" : `${r}en/projects/${d.slug}/`,
    },
    body,
  }));
}

/* ---------- AI·스크립트용 텍스트 (사람용 페이지와 같은 사실, 형식만 평문) ---------- */
const mdList = (items, lang) => items.map((b) => `- ${tx(b, lang)}`).join("\n");
function caseMd(lang, d) {
  const c = H.findCase(SITE, d.id);
  const ko = lang === "ko";
  const L = (k) => lab(k, lang);
  const out = [
    `# ${tx(d.title, lang)}`,
    "",
    `> ${tx(d.desc, lang)}`,
    "",
    `- ${ko ? "작성자" : "Author"}: ${tx(P.name, lang)} (${P.jobTitle}, ${tx(P.employer, lang)})`,
    `- ${L("role")}: ${tx(c.role, lang)}`,
    `- ${ko ? "기간" : "Period"}: ${tx(c.period, lang)}`,
    `- ${L("status")}: ${tx(d.status, lang)}`,
    `- ${ko ? "사람용 페이지" : "Human-readable page"}: ${urls.project(lang, d.slug)}`,
    `- ${L("updated")}: ${P.updated}`,
    "",
  ];
  if (d.answer) out.push(`## ${tx(d.answer.q, lang)}`, "", tx(d.answer.a, lang), "");
  out.push(`## ${L("problem")}`, "", mdList(c.problem.bullets, lang), "");
  out.push(`## ${L("contribution")}`, "", mdList(d.contribution, lang), "");
  out.push(`### ${L("flow")}`, "", c.rules.flow.map((f, i) =>
    `${i + 1}. ${tx(f.label, lang)}: ${tx(f.sub, lang)}${f.gate ? (ko ? " (사람 승인 지점)" : " (human approval point)") : ""}`).join("\n"), "");
  out.push(`## ${L("tech")}`, "", mdList(d.tech, lang), "");
  out.push(`## ${L("results")}`, "",
    `| ${L("group")} | ${L("before")} | ${L("after")} |`, "| --- | --- | --- |",
    ...c.impact.metrics.map((m) => `| ${tx(m.label, lang)} | ${tx(m.before, lang)} | ${tx(m.after, lang)} |`), "",
    tx(d.conditions, lang), "");
  if (c.impact.note) out.push(tx(c.impact.note, lang), "");
  if (d.id === "work-agent") {
    const E = SITE.demos.evidence;
    out.push(`### ${L("tests")}`, "", tx(E.lead, lang), "",
      ...E.stats.map((st) => `- ${st.value} ${tx(st.label, lang)} (${tx(st.sub, lang)})`), "", tx(E.note, lang), "");
  }
  out.push(`## ${L("limits")}`, "", mdList(d.limits, lang), "");
  if (d.faq) out.push(`## ${L("faq")}`, "", ...d.faq.flatMap((f) => [`### ${tx(f.q, lang)}`, "", tx(f.a, lang), ""]));
  out.push(`## ${L("evidence")}`, "", ...d.links.map((l) => `- ${tx(l.label, lang)}: ${BASE}/${l.href.replace("index.html", "")}`), "");
  out.push("---", "", tx(P.labels.footer, lang), "");
  return out.join("\n");
}
function llmsTxt() {
  const caseLine = (lang) => (d) => `- [${tx(d.title, lang)}](${urls.project(lang, d.slug)}index.md): ${tx(d.desc, lang)}`;
  const out = [
    `# ${P.name.en} (${P.name.ko}) — Portfolio`,
    "",
    `> ${tx(P.summary, "en")} ${tx(P.representative, "en")}`,
    "",
    `Employer: ${P.employerName}. ${tx(P.roleNote, "en")}`,
    "",
    `Facts on this site: ${tx(P.labels.footer, "en")}. The Markdown files below carry the same facts as the human-readable pages, in plain text.`,
    "",
    "## Cases (English)",
    "",
    ...SITE.caseDetails.map(caseLine("en")),
    "",
    "## 사례 (한국어)",
    "",
    ...SITE.caseDetails.map(caseLine("ko")),
    "",
    "## Profile",
    "",
    `- [Profile (English)](${urls.profile("en")}): career, stack, roles of interest and the cases behind them`,
    `- [프로필 (한국어)](${urls.profile("ko")}): 경력, 기술, 관심 역할과 근거 사례`,
    "",
    "## Contact",
    "",
    ...SITE.contact.map((c) => `- ${c.key}: ${c.href.replace(/^mailto:/, "")}`),
    "",
    "## Optional",
    "",
    `- [Home with live demos (fictional data)](${urls.home("ko")})`,
    `- [Sitemap](${BASE}/sitemap.xml)`,
    "",
  ];
  return out.join("\n");
}
function buildTextVersions() {
  for (const lang of PAGE_LANGS) SITE.caseDetails.forEach((d) =>
    writeFile((lang === "en" ? "en/" : "") + `projects/${d.slug}/index.md`, caseMd(lang, d)));
  writeFile("llms.txt", llmsTxt());
}

/* ---------- sitemap / robots ---------- */
function buildSitemap() {
  const pages = [];
  const add = (ko, en) => pages.push({ ko, en });
  add(urls.home("ko"), urls.home("en"));
  add(urls.profile("ko"), urls.profile("en"));
  SITE.caseDetails.forEach((d) => add(urls.project("ko", d.slug), urls.project("en", d.slug)));
  const entry = (loc, p) =>
    `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${P.updated}</lastmod>\n` +
    `    <xhtml:link rel="alternate" hreflang="ko" href="${p.ko}"/>\n` +
    `    <xhtml:link rel="alternate" hreflang="en" href="${p.en}"/>\n` +
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${p.ko}"/>\n  </url>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    pages.flatMap((p) => [entry(p.ko, p), entry(p.en, p)]).join("\n") + `\n</urlset>\n`;
  writeFile("sitemap.xml", xml);
  /* overview/intro/데모 폴더는 noindex 의도를 유지하기 위해 sitemap에 넣지 않고,
     robots.txt 에서 막지도 않는다(막으면 크롤러가 noindex 를 읽지 못한다). */
  writeFile("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
}

/* ---------- 실행 ---------- */
buildIndex();
for (const lang of PAGE_LANGS) {
  buildProfile(lang);
  SITE.caseDetails.forEach((d) => buildProject(lang, d));
}
buildHome("en");
buildTextVersions();
buildSitemap();

if (CHECK) {
  if (stale.length) {
    console.error("생성 결과가 저장소와 다릅니다. `node build.mjs` 를 실행하세요:\n  " + stale.join("\n  "));
    process.exit(1);
  }
  console.log("OK: 생성 파일이 data.js와 일치합니다.");
} else {
  console.log(written.length ? "생성/갱신:\n  " + written.join("\n  ") : "변경 없음");
}
