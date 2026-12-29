/* Research pages: scroll progress, active chapter, bars/rings/number count-up when they scroll into view. */
(function () {
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function fmt(v, dec) { return v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
  function count(el) {
    var to = parseFloat(el.getAttribute("data-rs-count")), dec = parseInt(el.getAttribute("data-dec") || "0", 10);
    if (reduce) { el.textContent = fmt(to, dec); return; }
    var t0 = performance.now(), D = 1400;
    (function step(t) { var k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e, dec); if (k < 1) requestAnimationFrame(step); })(t0);
  }
  function init() {
    var seen = function (els, fn, th) {
      if (!("IntersectionObserver" in window)) { els.forEach(fn); return; }
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { fn(e.target); io.unobserve(e.target); } }); }, { threshold: th || 0.25 });
      els.forEach(function (el) { io.observe(el); });
    };
    seen([].slice.call(document.querySelectorAll("[data-rs-count]")), count, 0.4);
    seen([].slice.call(document.querySelectorAll(".rs-chart")), function (el) { el.classList.add("rs-in"); });
    seen([].slice.call(document.querySelectorAll(".rs-ring")), function (el) {
      var d = el.querySelector(".rs-disc"), to = parseFloat(el.style.getPropertyValue("--p")) || 0;
      if (reduce) { d.style.setProperty("--a", to); return; }
      var t0 = performance.now();
      (function step(t) { var k = Math.min(1, (t - t0) / 1400), e = 1 - Math.pow(1 - k, 3); d.style.setProperty("--a", (to * e).toFixed(2)); if (k < 1) requestAnimationFrame(step); })(t0);
      el.classList.add("rs-in");
    }, 0.4);
    var bar = document.querySelector(".rs-prog i"), links = [].slice.call(document.querySelectorAll(".rs-chap-in a")), secs = links.map(function (a) { return document.querySelector(a.getAttribute("href")); });
    function onScroll() {
      var h = document.documentElement, max = h.scrollHeight - innerHeight; if (bar) bar.style.width = (max > 0 ? Math.min(100, scrollY / max * 100) : 0) + "%";
      var cur = -1; secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top < innerHeight * 0.4) cur = i; });
      links.forEach(function (a, i) { a.classList.toggle("on", i === cur); });
      if (cur >= 0 && links[cur].scrollIntoView && links[cur].parentNode.scrollWidth > links[cur].parentNode.clientWidth) { var p = links[cur].parentNode; p.scrollLeft = links[cur].offsetLeft - 20; }
    }
    addEventListener("scroll", onScroll, { passive: true }); if (window.siteLenis && siteLenis.on) siteLenis.on("scroll", onScroll); onScroll();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
