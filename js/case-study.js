/* CASE STUDY helpers (project pages using css/case-study.css)
   1. Blocks fade/slide in as they scroll into view.
   2. Numbers with data-count count up once when visible.
      data-decimals="2" keeps decimals, data-sep="," adds thousands commas. */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function ready(fn) { if (document.readyState !== "loading") fn(); else document.addEventListener("DOMContentLoaded", fn); }

  ready(function () {
    if (!("IntersectionObserver" in window) || reduce) return;

    // 1. reveal
    var items = document.querySelectorAll(".cs-block > *, .cs-feature, .cs-stat, .cs-gallery figure");
    items.forEach(function (el) { el.classList.add("cs-hide"); });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.remove("cs-hide"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (el) { io.observe(el); });

    // 2. count-up
    function fmt(v, dec, sep) {
      var s = v.toFixed(dec);
      if (sep) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
      return s;
    }
    var nums = document.querySelectorAll("[data-count]");
    var co = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        co.unobserve(e.target);
        var el = e.target, to = parseFloat(el.getAttribute("data-count")),
            dec = parseInt(el.getAttribute("data-decimals") || "0", 10), sep = el.getAttribute("data-sep") || "",
            small = el.querySelector("small"), t0 = null, dur = 1400;
        function frame(t) {
          if (t0 === null) t0 = t;
          var p = Math.min(1, (t - t0) / dur), k = 1 - Math.pow(1 - p, 3);
          el.firstChild.nodeValue = fmt(to * k, dec, sep);
          if (p < 1) requestAnimationFrame(frame);
        }
        if (el.firstChild && el.firstChild.nodeType === 3) requestAnimationFrame(frame);
      });
    }, { threshold: 0.4 });
    nums.forEach(function (n) { co.observe(n); });
  });
})();
