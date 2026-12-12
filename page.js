/* page.js — 정적 하위 페이지(/profile/, /projects/*, /en/*)용 최소 스크립트.
   테마 토글과 연도 표시만 합니다. 테마·언어 저장값은 홈(app.js)과 같은 키를 씁니다. */
(function () {
  "use strict";
  var btn = document.getElementById("themeToggle");
  if (btn) {
    btn.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("ax.theme", next); } catch (e) {}
    });
  }
  document.querySelectorAll("[data-setlang]").forEach(function (a) {
    a.addEventListener("click", function () {
      try { localStorage.setItem("ax.lang", a.getAttribute("data-setlang")); } catch (e) {}
    });
  });
  var y = document.getElementById("year");
  if (y) y.textContent = String(new Date().getFullYear());
})();
