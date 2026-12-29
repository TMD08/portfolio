/* Opening intro (home, once per session, not for #links, not for reduced motion).
   The head script adds html.pt-intro / html.pt-nav-hold before the first paint. The motion itself is pure CSS
   (css/transition.css); this file only releases the menu on the beat and cleans up at the end. */
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function mark() { try { sessionStorage.setItem("pf-intro", "1"); } catch (e) {} }
  var intro = document.querySelector(".intro");
  var ring = intro && intro.querySelector(".intro-ring");
  if (!intro || !ring || reduce || !root.classList.contains("pt-intro")) {
    root.classList.remove("pt-intro", "pt-intro-out", "pt-nav-hold"); if (intro) intro.style.display = "none";
  } else {
    var done = false, started = false;
    var finish = function () {
      if (done) return; done = true; mark();
      root.classList.remove("pt-intro", "pt-intro-out", "pt-nav-hold");
      intro.style.display = "none";
      window.dispatchEvent(new Event("resize"));
    };
    var begin = function () {
      if (started) return; started = true;
      setTimeout(function () { root.classList.remove("pt-nav-hold"); }, 1100);   // menu fades in on the beat
      setTimeout(finish, 2500);
    };
    ring.addEventListener("animationstart", begin);
    ring.addEventListener("animationend", finish);
    setTimeout(begin, 400);       // in case animationstart was missed
    setTimeout(finish, 6000);     // safety
  }
})();

/* A link to the page you are already on (the logo on Home, the active menu item): scroll to the top instead of reloading,
   so nothing re-runs and nothing flashes. */
document.addEventListener("click", function (e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  var a = e.target.closest && e.target.closest("a[href]");
  if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
  var u; try { u = new URL(a.href, location.href); } catch (er) { return; }
  if (u.origin !== location.origin || u.search !== location.search || u.hash) return;
  function norm(p) { return p.replace(/\/index\.html?$/i, "/").replace(/\/+$/, "") || "/"; }
  if (norm(u.pathname) !== norm(location.pathname)) return;
  e.preventDefault();
  var L = window.siteLenis, far = window.scrollY > window.innerHeight * 1.2;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (far && !reduce) {     // far from the top: same diagonal wipe, no rush back through every section
    curtainJump(function () {
      window.scrollTo(0, 0); if (L && L.scrollTo) L.scrollTo(0, { immediate: true, force: true });
      window.dispatchEvent(new Event("scroll"));
    });
  } else if (L && L.scrollTo) L.scrollTo(0, { duration: 1.2, easing: function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; } });
  else window.scrollTo({ top: 0, behavior: "smooth" });
}, true);

/* Home <-> Beyond pages: the title travels. The clicked Beyond row title on Home and the big page title on the
   Awards / Certifications / Activities / Languages pages share one view-transition name ("bt"), so the browser
   morphs one into the other while the page wipe runs. The name is set only on the pair that is needed. */
(function () {
  var BEYOND = /(?:^|\/)(awards|certifications|activities|languages)\.html$/;
  function isHome(p) { return /(?:^|\/)(index\.html)?$/.test(p); }
  function settle(el) {            // show a .pf-rv element at once (no slide-in under the morph)
    if (!el) return;
    el.style.transition = "none"; el.classList.add("pf-in"); el.style.opacity = "1"; el.style.transform = "none";
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.style.transition = ""; }); });
  }
  addEventListener("pageswap", function (e) {
    try {
      if (!e.viewTransition || !e.activation || !e.activation.entry) return;
      var to = new URL(e.activation.entry.url), here = location.pathname, m = to.pathname.match(BEYOND);
      if (isHome(here) && m) {
        var t = document.querySelector('.beyond-list a[href="' + m[1] + '.html"] .t');
        if (t) t.style.viewTransitionName = "bt";
      } else if (BEYOND.test(here) && isHome(to.pathname) && to.hash === "#beyond") {
        var h = document.querySelector(".pf h1");
        if (h) h.style.viewTransitionName = "bt";
      }
    } catch (er) {}
  });
  addEventListener("pagereveal", function (e) {
    try {
      if (!e.viewTransition) return;
      var from = window.navigation && navigation.activation && navigation.activation.from && new URL(navigation.activation.from.url);
      var cur = location.pathname;
      if (isHome(cur) && location.hash === "#beyond") {
        var sec = document.getElementById("beyond");
        if (sec) {
          var y = Math.round(sec.getBoundingClientRect().top + window.scrollY);
          window.scrollTo(0, y);
          if (window.siteLenis && siteLenis.scrollTo) siteLenis.scrollTo(y, { immediate: true, force: true });
        }
        document.querySelectorAll("#beyond .pf-rv").forEach(settle);
        if (from && BEYOND.test(from.pathname)) {
          var t = document.querySelector('.beyond-list a[href="' + from.pathname.match(BEYOND)[1] + '.html"] .t');
          if (t) t.style.viewTransitionName = "bt";
        }
      } else if (BEYOND.test(cur) && from && isHome(from.pathname)) {
        var h = document.querySelector(".pf h1");
        if (h) { h.style.viewTransitionName = "bt"; settle(h); }
      }
    } catch (er) {}
  });
})();

/* In-page links with a #hash (the menu's "Beyond" on Home, etc.).
   Far targets: the same diagonal wipe as between pages, instead of rushing through every section (the rush made the
   page stutter while images and the live hero were being drawn). Near targets: one calm eased glide. */
document.addEventListener("click", function (e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  var a = e.target.closest && e.target.closest("a[href]");
  if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
  var u; try { u = new URL(a.href, location.href); } catch (er) { return; }
  if (u.origin !== location.origin || !u.hash || u.hash.length < 2) return;
  function norm(p) { return p.replace(/\/index\.html?$/i, "/").replace(/\/+$/, "") || "/"; }
  if (norm(u.pathname) !== norm(location.pathname)) return;
  var el; try { el = document.getElementById(decodeURIComponent(u.hash.slice(1))); } catch (er) { return; }
  if (!el || el.id === "pt-end") return;
  e.preventDefault(); e.stopImmediatePropagation();
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var L = window.siteLenis, y = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY));
  var far = Math.abs(y - window.scrollY) > window.innerHeight * 1.2;
  function setHash() { try { history.pushState(null, "", u.hash); } catch (er) {} }
  function jump() {
    window.scrollTo(0, y);
    if (L && L.scrollTo) L.scrollTo(y, { immediate: true, force: true });
    document.querySelectorAll('.pf-rv, [style*="opacity"]').forEach(function (n) {   // what is now on screen shows at once
      var r = n.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight && getComputedStyle(n).opacity === "0") {
        n.style.transition = "none"; n.classList.add("pf-in"); n.style.opacity = "1"; n.style.transform = "none";
        requestAnimationFrame(function () { requestAnimationFrame(function () { n.style.transition = ""; }); });
      }
    });
    window.dispatchEvent(new Event("scroll"));
  }
  setHash();
  if (far && !reduce) curtainJump(jump);
  else if (L && L.scrollTo) L.scrollTo(y, { duration: 1.3, easing: function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; } });
  else window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
}, true);

/* file:// fallback: opened straight from the folder (no http server) the browser has no cross-document view
   transitions, so the same wipe is drawn with a curtain (css/transition.css, "file:// fallback"). */
(function () {
  if (location.protocol !== "file:") return;
  var root = document.documentElement;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { root.classList.remove("fb-cover"); return; }
  root.classList.add("fb");
  if (root.classList.contains("fb-cover")) {
    var gone = false;
    var go = function () {
      if (gone) return; gone = true;
      requestAnimationFrame(function () { requestAnimationFrame(function () { setTimeout(function () {
        root.classList.add("fb-reveal");
        setTimeout(function () { root.classList.remove("fb-cover", "fb-reveal"); }, 900);
      }, 60); }); });
    };
    var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    ready.then(function () { if (document.readyState === "complete") go(); else addEventListener("load", go); });
    setTimeout(go, 1800);
  }
  var leaving = false;
  function norm(p) { return p.replace(/\/index\.html?$/i, "/").replace(/\/+$/, "") || "/"; }
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || leaving || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    var u; try { u = new URL(a.href, location.href); } catch (er) { return; }
    if (u.protocol !== "file:" || norm(u.pathname) === norm(location.pathname)) return;
    e.preventDefault(); e.stopImmediatePropagation(); leaving = true;
    if (a.classList.contains("nav-fill")) a.classList.add("nav-click");
    root.classList.add("fb-out");
    setTimeout(function () {
      try { sessionStorage.setItem("pf-fb", "1"); } catch (er) {}
      location.href = a.href;
    }, 540);
  }, true);
  addEventListener("pageshow", function (ev) { if (ev.persisted) { leaving = false; root.classList.remove("fb-out", "fb-cover", "fb-reveal"); } });
})();

/* While a view transition runs, the real page does not get mouseenter/mouseleave, so .hover classes (js/site.js)
   can stay stuck on whatever was under the pointer: the menu label then looked glued. After a transition, and on the
   next pointer move, drop every .hover that the pointer is no longer over. */
function syncHover() {
  document.querySelectorAll(".fx-hov.hover").forEach(function (el) {
    if (!el.matches(":hover") && el !== document.activeElement) el.classList.remove("hover");
  });
}
function afterVT(vt) {
  var done = function () { syncHover(); document.addEventListener("pointermove", function once() { document.removeEventListener("pointermove", once, true); syncHover(); }, true); };
  if (vt && vt.finished) vt.finished.then(done, done); else done();
}

/* The in-page wipe is a real-DOM curtain, not a view transition: during a view transition the page itself gets no
   pointer events, so the menu looked frozen (labels stuck) for the whole wipe. The curtain sweeps over the page,
   the page jumps while it is fully covered, then the curtain sweeps away. The menu bar sits above it and stays live. */
var curtainBusy = false;
function curtainJump(jump) {
  var root = document.documentElement, L = window.siteLenis;
  if (curtainBusy) { jump(); return; }
  curtainBusy = true; root.classList.add("fb");
  if (L && L.stop) L.stop();
  root.classList.remove("fb-cover", "fb-reveal"); root.classList.add("fb-out");
  setTimeout(function () {
    jump();
    root.classList.remove("fb-out"); root.classList.add("fb-cover");           // fully covered, no gap
    if (L && L.start) L.start();
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      root.classList.add("fb-reveal");
      setTimeout(function () { root.classList.remove("fb-cover", "fb-reveal"); curtainBusy = false; }, 850);
    }); });
  }, 560);
}
