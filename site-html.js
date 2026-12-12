/* =============================================================
   site-html.js — 홈 화면의 '프로필 요약'과 '사례 카드'를 HTML 문자열로 만든다.
   브라우저(app.js)와 정적 생성기(build.mjs)가 같은 파일을 쓰므로
   초기 HTML과 JS가 다시 그린 화면이 같은 원본·같은 마크업에서 나온다.
   원본 데이터는 data.js 의 SITE 입니다.
   ============================================================= */
(function (root) {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* 문자열이면 그대로, {ko,en,zh}면 해당 언어 값 (zh 는 en → ko 순으로 대신) */
  function tx(v, lang) {
    if (v == null) return "";
    if (typeof v === "string") return v;
    if (v[lang] != null) return v[lang];
    return v.en != null ? v.en : v.ko || "";
  }

  /* 정적 페이지는 ko / en 두 벌. zh 는 영문 페이지로 연결합니다. */
  function pageLang(lang) {
    return lang === "ko" ? "ko" : "en";
  }

  /* siteRoot: 지금 페이지에서 사이트 루트까지의 상대경로 ("" · "../" · "../../" …) */
  function caseUrl(detail, lang, siteRoot) {
    return siteRoot + (pageLang(lang) === "en" ? "en/" : "") + "projects/" + detail.slug + "/";
  }
  function profileUrl(lang, siteRoot) {
    return siteRoot + (pageLang(lang) === "en" ? "en/" : "") + "profile/";
  }

  function findCase(SITE, id) {
    for (var i = 0; i < SITE.cases.length; i++) if (SITE.cases[i].id === id) return SITE.cases[i];
    return null;
  }
  function findDetail(SITE, id) {
    for (var i = 0; i < SITE.caseDetails.length; i++) if (SITE.caseDetails[i].id === id) return SITE.caseDetails[i];
    return null;
  }

  function arrow() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  }

  /* ---------- 프로필 요약 (홈 · 영문 홈) ---------- */
  function profileBlock(SITE, lang, o) {
    o = o || {};
    var P = SITE.profile;
    var lab = function (k) { return tx(P.labels[k], lang); };
    var h = "";
    h += '<div class="pf">';
    h += '<div class="pf__main">';
    h += '<p class="pf__name">' + esc(tx(P.name, lang)) + ' <span>' + esc(lang === "ko" ? SITE_EN_NAME(P) : P.name.ko) + "</span></p>";
    h += '<p class="pf__headline">' + esc(tx(P.headline, lang)) + "</p>";
    h += '<p class="pf__summary">' + esc(tx(P.summary, lang)) + "</p>";
    h += '<p class="pf__rep">' + esc(tx(P.representative, lang)) + "</p>";
    h += "</div>";

    h += '<dl class="pf__facts">';
    h += "<div><dt>" + esc(lab("currentRole")) + "</dt><dd><strong>" + esc(P.jobTitle) + "</strong> · " +
      esc(tx(P.employer, lang)) + " · " + esc(lab("since")) + "</dd></div>";
    var tl = SITE.timeline || [];
    h += "<div><dt>" + esc(lab("careers")) + "</dt><dd>";
    h += tl.map(function (it) {
      return esc(tx(it.period, lang)) + " " + esc(tx(it.org, lang)) + " (" + esc(tx(it.role, lang)) + ")";
    }).join("<br>");
    h += "</dd></div>";
    h += "<div><dt>" + esc(lab("contact")) + "</dt><dd>" + SITE.contact.map(function (c) {
      return '<a href="' + esc(c.href) + '">' + esc(c.key) + ": " + esc(c.value) + "</a>";
    }).join(" · ") + "</dd></div>";
    h += "</dl>";

    h += '<p class="pf__note">' + esc(tx(P.roleNote, lang)) + "</p>";
    h += '<h3 class="pf__h">' + esc(lab("interests")) + "</h3>";
    h += '<ul class="pf__roles">';
    P.interests.forEach(function (r) {
      h += "<li><strong>" + esc(tx(r.name, lang)) + "</strong><span>" + esc(tx(r.why, lang)) + "</span><em>";
      h += r.cases.map(function (id) {
        var d = findDetail(SITE, id);
        var c = findCase(SITE, id);
        return '<a href="' + esc(caseUrl(d, lang, o.root || "")) + '">' + esc(c.no + " " + tx(d.title, lang).split(" — ")[0]) + "</a>";
      }).join(" · ");
      h += "</em></li>";
    });
    h += "</ul>";
    if (!o.noMore) {
      h += '<p class="pf__more"><a class="btn" href="' + esc(profileUrl(lang, o.root || "")) + '"><span>' +
        esc(lab("readProfile")) + "</span>" + arrow() + "</a></p>";
    }
    h += "</div>";
    return h;
  }

  function SITE_EN_NAME(P) { return P.name.en; }

  /* ---------- 사례 카드 3장 ---------- */
  function caseCards(SITE, lang, o) {
    o = o || {};
    var P = SITE.profile;
    var lab = function (k) { return tx(P.labels[k], lang); };
    var h = "";
    SITE.cases.forEach(function (c) {
      var d = findDetail(SITE, c.id);
      h += '<article class="ccard">';
      h += '<p class="ccard__top"><span class="ccard__no mono">' + esc(c.no) + "</span><span>" +
        esc(tx(c.tag, lang)) + "</span></p>";
      h += '<h3 class="ccard__title"><a href="' + esc(caseUrl(d, lang, o.root || "")) + '">' + esc(tx(d.title, lang)) + "</a></h3>";
      h += '<p class="ccard__meta">' + esc(tx(c.org, lang)) + " · " + esc(tx(c.period, lang)) + "</p>";
      h += '<p class="ccard__row"><b>' + esc(lab("role")) + "</b> " + esc(tx(c.role, lang)) + "</p>";
      h += '<p class="ccard__row"><b>' + esc(lab("solved")) + "</b> " + esc(tx(d.solved, lang)) + "</p>";
      h += '<div class="ccard__row"><b>' + esc(lab("result")) + "</b><ul>";
      c.impact.metrics.forEach(function (m) {
        h += "<li><span>" + esc(tx(m.label, lang)) + "</span> " + esc(tx(m.before, lang)) +
          " → <strong>" + esc(tx(m.after, lang)) + "</strong></li>";
      });
      h += "</ul></div>";
      h += '<p class="ccard__link"><a href="' + esc(caseUrl(d, lang, o.root || "")) + '">' + esc(lab("readCase")) + " →</a></p>";
      h += "</article>";
    });
    return h;
  }

  root.SiteHTML = {
    esc: esc, tx: tx, pageLang: pageLang, caseUrl: caseUrl, profileUrl: profileUrl,
    findCase: findCase, findDetail: findDetail, arrow: arrow,
    profileBlock: profileBlock, caseCards: caseCards,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
