#!/usr/bin/env node
/* verify.mjs — JavaScript를 실행하지 않고 '처음 받은 HTML'만으로 확인하는 점검.
   실행: node verify.mjs   (실패가 있으면 종료코드 1)
   확인: 필수 텍스트·링크·메타·JSON-LD·sitemap·noindex 유지·생성 결과 일치 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, "site-html.js"), "utf8"), ctx);
const SITE = vm.runInContext(fs.readFileSync(path.join(ROOT, "data.js"), "utf8") + "\n;SITE;", ctx);
const P = SITE.profile;
const BASE = P.siteUrl.replace(/\/$/, "");

let fail = 0, pass = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log("FAIL  " + msg); } };
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

/* HTML → 보이는 텍스트 (script/style 제거, 태그 제거) */
const textOf = (html) => html
  .replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ")
  .replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
  .replace(/\s+/g, " ");
const attr = (html, re) => (html.match(re) || [])[1];
const pageFor = (lang) => ({
  home: lang === "ko" ? "index.html" : "en/index.html",
  profile: (lang === "ko" ? "" : "en/") + "profile/index.html",
  projects: SITE.caseDetails.map((d) => (lang === "ko" ? "" : "en/") + `projects/${d.slug}/index.html`),
});

/* 1. 생성 결과가 원본과 일치 */
try { execFileSync("node", ["build.mjs", "--check"], { cwd: ROOT, stdio: "pipe" }); ok(true, ""); }
catch (e) { ok(false, "build.mjs --check: 생성 파일이 data.js와 다름"); }

for (const lang of ["ko", "en"]) {
  const pg = pageFor(lang);
  const all = [pg.home, pg.profile, ...pg.projects];

  for (const rel of all) {
    const html = read(rel);
    const txt = textOf(html);
    const tag = `[${rel}]`;
    ok(/<title>[^<]{10,}<\/title>/.test(html), `${tag} title`);
    ok(/<meta name="description" content="[^"]{40,}"/.test(html), `${tag} description`);
    const canon = attr(html, /<link rel="canonical" href="([^"]+)"/);
    ok(canon && canon.startsWith(BASE + "/"), `${tag} canonical`);
    ok(!/name="robots"/.test(html), `${tag} noindex 없음(공개 페이지)`);
    ok(/hreflang="ko"/.test(html) && /hreflang="en"/.test(html), `${tag} hreflang`);
    ok(html.includes(`lang="${lang}"`), `${tag} html lang`);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    ok(ld.length === 1, `${tag} JSON-LD 1개`);
    try { JSON.parse(ld[0][1]); } catch { ok(false, `${tag} JSON-LD 파싱`); }
    ok(txt.includes(P.name[lang]), `${tag} 이름 본문`);
    /* JSON-LD 의 직함·이름·링크가 본문에 보이는지 */
    if (ld.length) {
      const root = JSON.parse(ld[0][1]);
      const nodes = root["@graph"] || [root];
      const j = nodes.find((n) => n.mainEntity && n["@type"] !== "FAQPage" || n.author) || nodes[0];
      const person = j.mainEntity || j.author;
      if (person) {
        ok(txt.includes(person.name), `${tag} JSON-LD name 이 본문에 보임`);
        if (j.mainEntity) ok(txt.includes(j.mainEntity.jobTitle), `${tag} JSON-LD jobTitle 이 본문에 보임`);
      }
    }
    /* 내부 링크 대상 존재 */
    for (const m of html.matchAll(/(?:href|src)="([^"#?]+)(?:[#?][^"]*)?"/g)) {
      const u = m[1];
      if (/^(https?:|mailto:|data:)/.test(u)) continue;
      const target = path.normalize(path.join(path.dirname(path.join(ROOT, rel)), u));
      const exists = fs.existsSync(target) && (fs.statSync(target).isFile() || fs.existsSync(path.join(target, "index.html")));
      ok(exists, `${tag} 내부 링크 깨짐: ${u}`);
    }
  }

  /* 2. 홈·프로필: 경력·기술·성과·연락 */
  for (const rel of [pg.home, pg.profile]) {
    const html = read(rel); const txt = textOf(html); const tag = `[${rel}]`;
    ok(txt.includes(P.jobTitle), `${tag} 실제 직함`);
    ok(txt.includes(P.employerName), `${tag} 소속`);
    for (const it of SITE.timeline) {
      ok(txt.includes(SITE_T(it.org, lang)) && txt.includes(SITE_T(it.period, lang)), `${tag} 경력 ${SITE_T(it.org, lang)}`);
    }
    for (const row of SITE.stack) for (const item of row.items) ok(txt.includes(SITE_T(item, lang)), `${tag} 기술 ${SITE_T(item, lang)}`);
    for (const m of SITE.metrics) ok(txt.includes(SITE_T(m.after, lang)), `${tag} 성과 ${SITE_T(m.after, lang)}`);
    ok(html.includes(`href="mailto:${SITE.meta.email}"`), `${tag} 이메일 링크`);
    ok(html.includes(`href="${SITE.meta.linkedin}"`), `${tag} LinkedIn 링크`);
    ok(html.includes(`href="${SITE.meta.github}"`), `${tag} GitHub 링크`);
    for (const r of P.interests) ok(txt.includes(SITE_T(r.name, lang)), `${tag} 관심 역할 ${r.id}`);
    /* 사례 3개: 제목·역할·결과·상세 링크 */
    for (const d of SITE.caseDetails) {
      const c = SITE.cases.find((x) => x.id === d.id);
      ok(txt.includes(SITE_T(d.title, lang)), `${tag} 사례 제목 ${d.id}`);
      ok(txt.includes(SITE_T(c.role, lang)), `${tag} 사례 역할 ${d.id}`);
      for (const m of c.impact.metrics) ok(txt.includes(SITE_T(m.after, lang)), `${tag} 사례 결과 ${d.id}/${SITE_T(m.after, lang)}`);
      ok(new RegExp(`href="[^"]*projects/${d.slug}/"`).test(html), `${tag} 사례 링크 ${d.slug}`);
    }
  }

  /* 3. 사례 상세: 문제·기여·기술·결과·측정 조건·근거 */
  pg.projects.forEach((rel, i) => {
    const d = SITE.caseDetails[i]; const c = SITE.cases.find((x) => x.id === d.id);
    const txt = textOf(read(rel)); const tag = `[${rel}]`;
    for (const b of c.problem.bullets) ok(txt.includes(SITE_T(b, lang)), `${tag} 문제`);
    for (const b of d.contribution) ok(txt.includes(SITE_T(b, lang)), `${tag} 기여`);
    for (const b of d.tech) ok(txt.includes(SITE_T(b, lang)), `${tag} 기술`);
    for (const b of d.limits) ok(txt.includes(SITE_T(b, lang)), `${tag} 한계`);
    ok(txt.includes(SITE_T(d.conditions, lang)), `${tag} 측정 조건`);
    ok(txt.includes(SITE_T(d.status, lang)), `${tag} 상태`);
    for (const m of c.impact.metrics) ok(txt.includes(SITE_T(m.before, lang)) && txt.includes(SITE_T(m.after, lang)), `${tag} 결과 전/후`);
    for (const l of d.links) ok(txt.includes(SITE_T(l.label, lang)), `${tag} 근거 링크 ${SITE_T(l.label, lang)}`);
    if (d.id === "work-agent") for (const s of SITE.demos.evidence.stats) ok(txt.includes(s.value), `${tag} 테스트 ${s.value}`);
    /* 짧은 답 · 자주 묻는 질문: 화면에 보이고, FAQPage 와 문장이 같은가 */
    ok(d.answer && txt.includes(SITE_T(d.answer.q, lang)) && txt.includes(SITE_T(d.answer.a, lang)), `${tag} 짧은 답`);
    ok(Array.isArray(d.faq) && d.faq.length >= 3, `${tag} FAQ 3개 이상`);
    const html = read(rel);
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"] || [];
    const faqLd = graph.find((n) => n["@type"] === "FAQPage");
    ok(faqLd && faqLd.mainEntity.length === (d.faq || []).length, `${tag} FAQPage 질문 수`);
    (d.faq || []).forEach((f, k) => {
      ok(txt.includes(SITE_T(f.q, lang)) && txt.includes(SITE_T(f.a, lang)), `${tag} FAQ ${k + 1} 본문`);
      ok(faqLd && faqLd.mainEntity[k].name === SITE_T(f.q, lang) && faqLd.mainEntity[k].acceptedAnswer.text === SITE_T(f.a, lang), `${tag} FAQ ${k + 1} = FAQPage`);
    });
  });
}
function SITE_T(v, lang) { return ctx.SiteHTML.tx(v, lang); }

/* 3-1. AI·스크립트용 텍스트: 사람용 페이지와 같은 사실 */
for (const lang of ["ko", "en"]) {
  for (const d of SITE.caseDetails) {
    const dir = (lang === "ko" ? "" : "en/") + `projects/${d.slug}/`;
    const tag = `[${dir}index.md]`;
    ok(fs.existsSync(path.join(ROOT, dir, "index.md")), `${tag} 있음`);
    if (!fs.existsSync(path.join(ROOT, dir, "index.md"))) continue;
    const md = read(dir + "index.md");
    const c = SITE.cases.find((x) => x.id === d.id);
    const html = read(dir + "index.html");
    ok(html.includes(`rel="alternate" type="text/markdown" href="${BASE}/${dir}index.md"`), `${tag} 페이지 head 의 markdown 링크`);
    ok(/<details><summary>/.test(html) && !/<dl class="faq">/.test(html), `${dir} FAQ 접기`);
    ok(md.includes(SITE_T(d.title, lang)) && md.includes(SITE_T(d.answer.a, lang)), `${tag} 제목·짧은 답`);
    for (const f of d.faq) ok(md.includes(SITE_T(f.q, lang)) && md.includes(SITE_T(f.a, lang)), `${tag} FAQ`);
    for (const b of [...c.problem.bullets, ...d.contribution, ...d.limits]) ok(md.includes(SITE_T(b, lang)), `${tag} 문제·기여·한계`);
    for (const m of c.impact.metrics) ok(md.includes(SITE_T(m.after, lang)), `${tag} 결과 ${SITE_T(m.after, lang)}`);
    ok(md.includes(SITE_T(d.conditions, lang)), `${tag} 측정 조건`);
  }
}
const llms = read("llms.txt");
ok(/^# .+\n\n> .+/.test(llms), "llms.txt 형식 (H1 + 요약)");
ok(llms.includes(P.jobTitle), "llms.txt 실제 직함");
for (const m of llms.matchAll(/\((https:\/\/chaeeunyun\.dev\/[^)]*)\)/g)) {
  const rel = m[1].replace(BASE + "/", "");
  const f = path.join(ROOT, rel.endsWith("/") || rel === "" ? rel + "index.html" : rel);
  ok(fs.existsSync(f), `llms.txt 링크 대상 없음: ${m[1]}`);
}
ok(!/(\d{2,3}-\d{3,4}-\d{4})/.test(llms), "llms.txt 전화번호 없음");

/* 4. sitemap */
const sm = read("sitemap.xml");
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
ok(locs.length === 10, `sitemap URL 10개 (실제 ${locs.length})`);
for (const loc of locs) {
  const rel = loc.replace(BASE + "/", "");
  const f = path.join(ROOT, rel, rel === "" || rel.endsWith("/") ? "index.html" : "");
  ok(fs.existsSync(f), `sitemap 대상 파일 없음: ${loc}`);
  const canon = attr(read(path.relative(ROOT, f)), /<link rel="canonical" href="([^"]+)"/);
  ok(canon === loc, `sitemap loc = canonical: ${loc}`);
}
ok(!/overview|intro|partner-ops-demo|geo-demo/.test(sm), "sitemap에 noindex 페이지 없음");
ok(/Sitemap: https:\/\/chaeeunyun\.dev\/sitemap\.xml/.test(read("robots.txt")), "robots.txt Sitemap");
ok(!/Disallow/.test(read("robots.txt")), "robots.txt Disallow 없음");

/* 5. 기존 noindex 유지 */
for (const rel of ["overview.html", "intro/index.html", "partner-ops-demo/index.html"]) {
  ok(/name="robots"[^>]*noindex/.test(read(rel)), `${rel} noindex 유지`);
}

/* 6. 홈 초기 HTML 의 JS 전용 컨테이너가 비어 있지 않은가 */
const idx = read("index.html");
for (const id of ["heroMetrics", "caseRail", "casePanel", "caseCards", "profileApp", "stack", "timeline", "contactLinks", "domain"]) {
  const m = idx.match(new RegExp(`id="${id}"[^>]*>(<!--GEN:[a-zA-Z]+-->)([\\s\\S]*?)<!--/GEN`));
  ok(m && m[2].trim().length > 20, `index.html #${id} 초기 HTML 채워짐`);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
