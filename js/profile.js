/* PROFILE helpers (see css/profile.css)
   1. .pf-rv elements fade/slide in when they scroll into view.
   2. [data-count] numbers count up once (data-decimals="1" keeps decimals).
   3. Work timeline: the sticky photo + caption follow the job you are reading
      or hovering, the orange line fills as you scroll, the year index links jump.
   4. Certification filter buttons.
   5. Language rings fill to data-ring (0–100). */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function ready(fn) { if (document.readyState !== "loading") fn(); else document.addEventListener("DOMContentLoaded", fn); }
  function onView(els, fn, opts) {
    if (!("IntersectionObserver" in window)) { els.forEach(fn); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } });
    }, opts || { rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (el) { io.observe(el); });
  }
  function tween(dur, step) {
    if (reduce) { step(1); return; }
    var t0 = null;
    function f(t) { if (t0 === null) t0 = t; var p = Math.min(1, (t - t0) / dur); step(1 - Math.pow(1 - p, 3)); if (p < 1) requestAnimationFrame(f); }
    requestAnimationFrame(f);
  }

  ready(function () {
    var $ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

    // 1. reveal
    onView($(".pf-rv"), function (el) { el.classList.add("pf-in"); });

    // 2. count-up
    onView($("[data-count]"), function (el) {
      var to = parseFloat(el.getAttribute("data-count")), dec = parseInt(el.getAttribute("data-decimals") || "0", 10);
      var txt = el.firstChild; if (!txt || txt.nodeType !== 3) return;
      tween(1400, function (k) { txt.nodeValue = (to * k).toFixed(dec); });
    }, { threshold: 0.4 });

    // 3. timeline
    $(".tl").forEach(function (tl) {
      var items = $(".tl-item", tl), imgs = $(".tl-photo img", tl), idx = $(".tl-index a", tl);
      var cap = tl.querySelector(".tl-photo figcaption"), now = tl.querySelector(".tl-now");
      var list = tl.querySelector(".tl-list"), fill = tl.querySelector(".tl-fill"), current = -1;
      function show(i) {
        if (i === current || !items[i]) return; current = i;
        items.forEach(function (it, j) { it.classList.toggle("on", j === i); });
        imgs.forEach(function (im, j) { im.classList.toggle("on", j === i); });
        idx.forEach(function (a, j) { a.classList.toggle("on", j === i); });
        var d = items[i].dataset;
        if (cap) cap.innerHTML = "<span>" + d.co + "</span><span>" + d.period + "</span>";
        if (now) now.innerHTML = "<h4>" + d.role + "</h4><p>" + d.brief + "</p>";
      }
      show(0);
      items.forEach(function (it, i) { it.addEventListener("mouseenter", function () { show(i); }); });
      idx.forEach(function (a, i) {
        a.addEventListener("click", function (e) {
          e.preventDefault(); show(i);
          var y = items[i].getBoundingClientRect().top + window.scrollY - 140;
          if (window.siteLenis) window.siteLenis.scrollTo(y); else window.scrollTo({ top: y, behavior: "smooth" });
        });
      });
      function onScroll() {
        var mid = window.innerHeight * 0.45, best = 0;
        items.forEach(function (it, i) { if (it.getBoundingClientRect().top < mid) best = i; });
        show(best);
        if (fill && list) {
          var r = list.getBoundingClientRect(), h = Math.max(0, Math.min(r.height - 14, mid - r.top - 14));
          fill.style.height = h + "px";
        }
      }
      window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
    });

    // 4. certification filter
    $(".ce-filter").forEach(function (bar) {
      var cards = $(".ce-card", bar.parentNode);
      $("button", bar).forEach(function (b) {
        b.addEventListener("click", function () {
          $("button", bar).forEach(function (x) { x.classList.toggle("on", x === b); });
          var f = b.getAttribute("data-filter");
          cards.forEach(function (c) { c.classList.toggle("is-hidden", f !== "all" && (" " + c.getAttribute("data-cat") + " ").indexOf(" " + f + " ") < 0); });
        });
      });
    });

    // 5. language rings
    onView($("[data-ring]"), function (el) {
      var to = parseFloat(el.getAttribute("data-ring"));
      tween(1600, function (k) { el.style.setProperty("--shown", (to * k).toFixed(1)); });
    }, { threshold: 0.4 });

    // Certificate slider (several certificates inside one card): arrows, dots, swipe/scroll
    $("[data-slider]").forEach(function (sl) {
      var track = sl.querySelector(".ce-track"), slides = sl.querySelectorAll(".ce-slide"), dots = sl.querySelector(".ce-dots");
      slides.forEach(function () { dots.appendChild(document.createElement("i")); });
      var dot = dots.children;
      function idx() { return Math.round(track.scrollLeft / track.clientWidth); }
      function mark() { var n = idx(); for (var i = 0; i < dot.length; i++) dot[i].classList.toggle("on", i === n); }
      function go(n) { n = (n + slides.length) % slides.length; track.scrollTo({ left: n * track.clientWidth, behavior: "smooth" }); }
      sl.querySelector(".ce-prev").addEventListener("click", function (e) { e.stopPropagation(); go(idx() - 1); });
      sl.querySelector(".ce-next").addEventListener("click", function (e) { e.stopPropagation(); go(idx() + 1); });
      track.addEventListener("scroll", mark, { passive: true });
      track.setAttribute("data-lenis-prevent-wheel", "");  // let the trackpad swipe the slider without moving the page
      mark();
    });

    // Certificate lightbox: click a card image to see it large (Esc or click to close)
    var thumbs = $(".ce-thumb");
    if (thumbs.length) {
      var lb = document.createElement("div");
      lb.className = "ce-lightbox"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true");
      lb.innerHTML = '<button type="button">Close ✕</button><img alt="">';
      document.body.appendChild(lb);
      var big = lb.querySelector("img");
      function close() { lb.classList.remove("is-open"); if (window.siteLenis) window.siteLenis.start(); }
      thumbs.forEach(function (t) {
        t.addEventListener("click", function () {
          big.src = t.getAttribute("data-full");
          big.alt = t.getAttribute("aria-label") || "";
          lb.classList.add("is-open");
          if (window.siteLenis) window.siteLenis.stop();
        });
      });
      lb.addEventListener("click", close);
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    }

    // GPA bar
    onView($(".ed-gpa-bar"), function (el) { el.classList.add("pf-in"); });
  });
})();

/* let the Student of 5 Merits text column scroll under smooth-scroll */
(function () {
  function mark() { document.querySelectorAll(".ed-cell:has(.ed-more) > .ed-body").forEach(function (b) { b.setAttribute("data-lenis-prevent", ""); }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mark); else mark();
})();

/* Work page editorial list: a photo follows the cursor over each row. */
(function () {
  function init() {
    var wrap = document.querySelector(".ew"), peek = wrap && wrap.querySelector(".ew-peek");
    if (!peek || !window.matchMedia("(hover: hover) and (min-width: 1024px)").matches) return;
    var img = peek.querySelector("img"), x = 0, y = 0, tx = 0, ty = 0, on = false;
    wrap.querySelectorAll(".ew-row").forEach(function (row) {
      row.addEventListener("mouseenter", function () { img.src = row.getAttribute("data-photo"); peek.classList.add("on"); on = true; });
      row.addEventListener("mouseleave", function () { peek.classList.remove("on"); on = false; });
    });
    window.addEventListener("pointermove", function (e) { tx = e.clientX; ty = e.clientY; });
    (function loop() {
      x += (tx - x) * .14; y += (ty - y) * .14;
      var rot = Math.max(-6, Math.min(6, (tx - x) * .08));
      peek.style.transform = "translate3d(" + (x + 28).toFixed(1) + "px," + (y - 90).toFixed(1) + "px,0) rotate(" + rot.toFixed(2) + "deg) scale(" + (on ? 1 : .85) + ")";
      requestAnimationFrame(loop);
    })();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* open education.html#card: scroll to the card below the menu bar, also with Lenis */
(function () {
  function go() {
    var h = location.hash && location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    if (!h || !h.classList.contains('ed-cell')) return;
    var y = h.getBoundingClientRect().top + window.pageYOffset - 110;
    if (window.siteLenis) window.siteLenis.scrollTo(y, { immediate: true }); else window.scrollTo(0, y);
    h.classList.add('pf-in');
  }
  window.addEventListener('load', function () { setTimeout(go, 250); setTimeout(go, 900); });
})();
