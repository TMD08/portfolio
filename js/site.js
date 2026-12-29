/* ==========================================================================
   site.js — small replacements for the Framer runtime this site no longer loads.
   Each feature is a separate block so it can be changed on its own.
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- 1. Fit-text headlines ----------------------------------------
     Framer draws big headlines inside <svg viewBox><foreignObject>. The viewBox
     must match the text's natural size so it scales to the full width.
     We measure the text and set the viewBox, so any new text fits by itself. */
  function fitHeadlines() {
    document.querySelectorAll("svg > foreignObject.framer-fit-text").forEach(function (fo) {
      var svg = fo.parentNode;
      var text = fo.firstElementChild;
      if (!text) return;
      // measure at natural size, on one line
      text.style.whiteSpace = "nowrap";
      text.style.display = "inline-block";
      text.style.width = "max-content";
      var w = text.scrollWidth, h = text.scrollHeight;
      if (w && h) svg.setAttribute("viewBox", "0 0 " + Math.ceil(w) + " " + Math.ceil(h));
      text.style.display = "block";
    });
  }

  /* ---------- 2. Reveal on scroll ------------------------------------------
     Elements the template left hidden (opacity 0 + translateY) are faded in
     when they enter the screen. Elements handled by Framer's own inline
     appear-animation script (data-framer-appear-id) are skipped. */
  function setupReveal() {
    var hidden = Array.prototype.filter.call(
      document.querySelectorAll('[style*="opacity:0"]'),
      function (el) {
        if (el.hasAttribute("data-framer-appear-id")) return false;
        if (el.closest('[data-framer-name="Slide Item"]')) return false;   // work-index photos, shown on hover (§5)
        // Only elements waiting to slide in (they carry a translate). Things that
        // are hidden on purpose (button "Sizer" text, hover-only photos) stay hidden.
        if (!/translate/.test(el.style.transform)) return false;
        var o = parseFloat(el.style.opacity);
        return o < 0.01;
      }
    );
    if (!("IntersectionObserver" in window)) {
      hidden.forEach(show);
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    hidden.forEach(function (el) { io.observe(el); });

    function show(el) {
      /* section titles (Work experience, Selected projects, Let's talk ...) use the same timing as the
         Education / Beyond titles (.pf-rv in css/profile.css): 0.9s, same easing */
      var isTitle = !!(el.querySelector && el.querySelector("h2"));
      el.style.transition = isTitle
        ? "opacity .9s cubic-bezier(.22,1,.36,1), transform .9s cubic-bezier(.22,1,.36,1)"
        : "opacity .7s cubic-bezier(.12,.23,.27,1), transform .7s cubic-bezier(.12,.23,.27,1)";
      el.style.opacity = "1";
      el.style.transform = "none";
    }
  }

  /* ---------- 3. Scroll marquee ("04 Marquee" band) ------------------------
     The text drifts left on its own and speeds up while the page scrolls. */
  function setupMarquee() {
    document.querySelectorAll(".marquee-track").forEach(function (track) {
      var item = track.firstElementChild;
      if (!item) return;
      var x = 0, lastY = window.scrollY, boost = 0, last = performance.now();
      var BASE = 40; // px per second
      function tick(now) {
        var dt = Math.min(0.05, (now - last) / 1000); last = now;
        var y = window.scrollY; boost += Math.abs(y - lastY) * 0.6; lastY = y;
        boost *= 0.9;
        x -= (BASE + boost * 6) * dt;
        var w = item.getBoundingClientRect().width;
        if (w > 0 && -x >= w) x += w;
        track.style.transform = "translate3d(" + x.toFixed(2) + "px,0,0)";
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  /* ---------- 4. HERO FLUID BACKGROUND ----------
     A slow-moving orange "ink" behind the portrait (WebGL shader).
     The colours come from the PALETTE list below (0-1 RGB, darkest first);
     there is no black in it. Moving the pointer over the hero stirs the
     fluid; scrolling shifts the current a little. If WebGL is missing, the
     CSS gradient on .hero-portrait-frame (theme.css) is shown instead. */
  function setupHeroFluid() {
    var canvas = document.querySelector(".hero-fluid");
    if (!canvas) return;
    var frame = canvas.parentNode;
    var gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
    if (!gl) { canvas.style.display = "none"; return; }
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var PALETTE = [
      [0.56, 0.13, 0.02],   // rust (darkest tone)
      [0.82, 0.22, 0.00],   // brand accent #D23800
      [0.95, 0.45, 0.13],   // amber
      [1.00, 0.72, 0.48],   // apricot
      [1.00, 0.95, 0.90]    // cream highlight
    ];

    var vs = "attribute vec2 a;varying vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
    var fs = [
      "precision highp float;varying vec2 uv;",
      "uniform vec2 res;uniform float t,scroll,pstr;uniform vec2 ptr;uniform vec3 c0,c1,c2,c3,c4;",
      "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
      "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);",
      " return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}",
      "float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*n(p);p=m*p;a*=.5;}return v;}",
      "vec2 rot(vec2 d,float a){float s=sin(a),c=cos(a);return vec2(c*d.x-s*d.y,s*d.x+c*d.y);}",
      "vec2 eddy(vec2 p,vec2 c,float a){vec2 d=p-c;return c+rot(d,a*exp(-dot(d,d)*3.5));}",
      "void main(){",
      " float asp=res.x/res.y;vec2 p=(uv-.5)*vec2(asp,1.);",
      " vec2 pp=(ptr-.5)*vec2(asp,1.);p=eddy(p,pp,pstr*2.4);",
      " float sp=clamp(asp*.3,.22,.6);",
      " p=eddy(p,vec2(-sp,.1*sin(t*.31)),.7*sin(t*.23)+scroll*.6);",
      " p=eddy(p,vec2(sp,-.08+.12*cos(t*.27)),-.8*cos(t*.19)-scroll*.6);",
      " vec2 q=vec2(fbm(p*1.1+vec2(0.,t*.06)),fbm(p*1.1+vec2(5.2,1.3)-t*.045));",
      " vec2 r=vec2(fbm(p*1.0+1.6*q+vec2(1.7,9.2)+t*.04),fbm(p*1.0+1.6*q+vec2(8.3,2.8)-t*.035));",
      " float f=fbm(p*1.1+1.8*r);",
      " vec3 col=mix(c0,c1,smoothstep(.18,.5,f));",
      " col=mix(col,c2,smoothstep(.40,.72,f+.25*(q.x-.5)));",
      " col=mix(col,c3,smoothstep(.60,.90,f+.35*(r.y-.5))*.8);",
      " float rib=exp(-pow((f-.56+.06*sin(t*.2))*11.,2.));",           // thin silky streaks
      " float rib2=exp(-pow((r.x-.52)*14.,2.))*.5;",
      " col=mix(col,c4,clamp(rib*.45+rib2*.3,0.,.7));",
      " float glow=exp(-dot(p*vec2(1.1,.9),p*vec2(1.1,.9))*2.4);",      // warm light behind the portrait
      " col=mix(col,c3,glow*.38);",
      " float vig=smoothstep(.35,1.05,length((uv-.5)*vec2(1.,1.15)));",  // edges go rust, never black
      " col=mix(col,c0,vig*.55);",
      " gl_FragColor=vec4(col,1.);}"
    ].join("\n");

    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    var prog = gl.createProgram();
    try { gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); }
    catch (e) { console.warn(e); canvas.style.display = "none"; return; }
    gl.linkProgram(prog); gl.useProgram(prog);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ["res", "t", "scroll", "pstr", "ptr", "c0", "c1", "c2", "c3", "c4"].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    PALETTE.forEach(function (col, i) { gl.uniform3fv(U["c" + i], col); });

    var SCALE = 0.6;   // render below full resolution: the fluid is soft, and this keeps it light
    var W = 0, H = 0;
    function resize() {
      var r = canvas.getBoundingClientRect(), w = Math.max(1, Math.round(r.width * SCALE)), hh = Math.max(1, Math.round(r.height * SCALE));
      if (w === W && hh === H) return;
      W = w; H = hh; canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H);
    }

    // pointer stirring: position eases toward the pointer, strength follows its speed and fades out
    var ptr = [0.5, 0.5], target = [0.5, 0.5], last = null, pstr = 0, pkick = 0;
    frame.addEventListener("pointermove", function (e) {
      var r = frame.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
      if (last) pkick = Math.min(1.2, pkick + Math.hypot(x - last[0], y - last[1]) * 6);
      last = [x, y]; target = [x, y];
    });
    frame.addEventListener("pointerleave", function () { last = null; });

    var scrollK = 0, scrollT = 0;
    function readScroll() {
      var r = frame.getBoundingClientRect(), vh = window.innerHeight || 1;
      scrollT = Math.max(-1, Math.min(1, ((r.top + r.height / 2) - vh / 2) / vh));
    }
    window.addEventListener("scroll", readScroll, { passive: true });
    readScroll();

    var visible = true, running = true;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible && !running) { running = true; requestAnimationFrame(draw); } }).observe(frame);
    }

    var t0 = performance.now();
    function draw(now) {
      resize();
      var t = reduce ? 8 : ((now || performance.now()) - t0) / 1000 + 8;
      scrollK += (scrollT - scrollK) * 0.08;
      ptr[0] += (target[0] - ptr[0]) * 0.08; ptr[1] += (target[1] - ptr[1]) * 0.08;
      pstr += (pkick - pstr) * 0.06; pkick *= 0.95;
      frame.style.setProperty("--lx", (-scrollK * 1.2).toFixed(3));
      frame.style.setProperty("--ly", (0.6 + scrollK * 0.4).toFixed(3));
      gl.uniform2f(U.res, W, H); gl.uniform1f(U.t, t); gl.uniform1f(U.scroll, scrollK);
      gl.uniform1f(U.pstr, pstr); gl.uniform2f(U.ptr, ptr[0], ptr[1]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (visible && !reduce) requestAnimationFrame(draw); else running = false;
    }
    requestAnimationFrame(draw);
  }

  /* ---------- 5. WORK INDEX (work.html) ----------
     Hovering a project title shows its photo behind the list and
     highlights the title (the template did this with Framer's runtime). */
  function setupWorkIndex() {
    document.querySelectorAll('[data-framer-name="01 Index"]').forEach(function (sec) {
      var slides = sec.querySelectorAll('[data-framer-name="Slide Item"]');
      var titles = sec.querySelectorAll('[data-framer-name="Title Item"]');
      if (!slides.length || !titles.length) return;
      slides.forEach(function (s) {
        var v = s.querySelector('[data-framer-name="Active"], [data-framer-name="Inactive"]');
        if (v) v.style.opacity = "1";
        s.style.transition = "opacity .6s ease";
      });
      function activate(i) {
        slides.forEach(function (s, k) { s.style.opacity = k === i ? "1" : "0"; });
        slides[i] && slides[i].querySelectorAll('[data-framer-name="Info"] > *').forEach(function (el) {
          el.style.transition = "opacity .6s ease, transform .6s ease"; el.style.opacity = "1"; el.style.transform = "none";
        });
        titles.forEach(function (t, k) {
          t.querySelectorAll('[data-framer-name="Title"][data-framer-component-type], [data-framer-name="Year"]').forEach(function (el) {
            el.style.transition = "opacity .3s ease"; el.style.opacity = k === i ? "1" : "0.36";
          });
        });
      }
      titles.forEach(function (t, i) {
        t.addEventListener("mouseenter", function () { activate(i); });
        t.addEventListener("focus", function () { activate(i); });
      });
      activate(0);
    });
  }

  /* ---------- 6. PHONE MENU ----------
     The template's "Menu" button needed Framer's runtime. This opens a
     simple full-screen menu instead. Edit the links in MENU_LINKS. */
  var MENU_LINKS = [
    ["Home", "index.html"], ["About", "about.html"], ["Work", "journal.html"], ["Projects", "work.html"],
    ["Education", "education.html"], ["Beyond", "index.html#beyond"], ["Contact", "contact.html"]
  ];
  function setupPhoneMenu() {
    var toggles = document.querySelectorAll('[data-framer-name="Menu Toggle"][tabindex], [name="Menu Toggle"] > [tabindex]');
    if (!toggles.length) return;
    var panel = document.createElement("nav");
    panel.className = "phone-menu"; panel.setAttribute("aria-label", "Menu");
    var here = location.pathname.split("/").pop() || "index.html";
    panel.innerHTML = '<button type="button" class="phone-menu__close" aria-label="Close menu">Close</button><ul>' +
      MENU_LINKS.map(function (l) {
        return '<li><a href="' + l[1] + '"' + (l[1] === here || (l[0] === "Beyond" && /^(awards|certifications|activities|languages)\.html$/.test(here)) ? ' aria-current="page"' : "") + ">" + l[0] + "</a></li>";
      }).join("") + "</ul>";
    document.body.appendChild(panel);
    function set(open) {
      panel.classList.toggle("is-open", open); document.documentElement.style.overflow = open ? "hidden" : "";
      if (lenis) { if (open) lenis.stop(); else lenis.start(); }
    }
    toggles.forEach(function (t) {
      t.style.cursor = "pointer";
      t.addEventListener("click", function () { set(true); });
      t.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); set(true); } });
    });
    panel.querySelector(".phone-menu__close").addEventListener("click", function () { set(false); });
    panel.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { set(false); }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") set(false); });
  }

  /* ---------- 7. SMOOTH SCROLL ----------
     Soft, inertia scrolling like the original template (it used Lenis too).
     Library: js/vendor/lenis.min.js. Tune the feel with DURATION: higher is
     smoother and slower, lower is snappier. Turned off for people who ask
     their system for reduced motion. */
  var DURATION = 1.2;   /* seconds a wheel flick glides for (same feel as the original Framer smooth scroll) */
  var lenis = null;
  function setupSmoothScroll() {
    if (!window.Lenis) return;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    lenis = new window.Lenis({ duration: DURATION, easing: function (t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); }, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, autoRaf: true, anchors: true });
    window.siteLenis = lenis;
  }

  /* ---------- 8. HOVER EFFECTS ----------
     Framer's stylesheet already holds the "hover" look of its buttons
     (rolling labels, arrows, menu line, journal rows) under a .hover class,
     but needed its runtime to add that class. We add it here; the motion
     itself (timing, extra image and card effects) is in css/theme.css,
     section "HOVER EFFECTS". */
  function setupHover() {
    var roots = document.querySelectorAll('a[class*="framer-v-"], [class*="framer-v-"][data-highlight], [class*="framer-v-"][tabindex]');
    roots.forEach(function (el) {
      el.classList.add("fx-hov");
      el.addEventListener("mouseenter", function () { el.classList.add("hover"); });
      el.addEventListener("mouseleave", function () { el.classList.remove("hover"); });
      el.addEventListener("focus", function () { el.classList.add("hover"); });
      el.addEventListener("blur", function () { el.classList.remove("hover"); });
    });
  }

  /* ---------- 9. "VIEW ALL PROJECTS" FLASH ----------
     Hovering the band flashes through the cover photo of each project.
     FLASH_MS is the time each photo stays on screen. */
  var FLASH_MS = 260;
  function setupFlashBand() {
    document.querySelectorAll('[name="All Projects Band"]').forEach(function (band) {
      var box = band.querySelector('[data-framer-name="Images"]');
      var items = band.querySelectorAll('[data-flash-list] > *');
      if (!box || !items.length) return;
      items.forEach(function (it) {
        it.querySelectorAll('[data-framer-name="Flash Image"]').forEach(function (f, k) { if (k) f.style.display = "none"; });
      });
      var i = 0, timer = null;
      function showItem(n) {
        items.forEach(function (it, k) { it.style.setProperty("display", k === n ? "block" : "none", "important"); });
      }
      box.style.transition = "opacity .35s ease";
      band.addEventListener("mouseenter", function () {
        showItem(i); box.style.opacity = "1";
        timer = setInterval(function () { i = (i + 1) % items.length; showItem(i); }, FLASH_MS);
      });
      band.addEventListener("mouseleave", function () { clearInterval(timer); box.style.opacity = "0"; });
    });
  }

  /* ---------- 10. SCROLL PARALLAX ----------
     Large photos drift slightly slower than the page while scrolling.
     PARALLAX is how far they move (share of the photo's height). Add a
     photo by adding its selector to PARALLAX_SELECTORS. */
  var PARALLAX = 0.06;
  var PARALLAX_SELECTORS = [
    '[name="Project Card"] [data-framer-name="Media"] img',
    '[data-framer-name="Cover"] img',
    '[data-framer-name="Media Image"] img',
    '[name="Next Project"] img, [data-framer-name="04 Next"] img',
    '#about img'
  ];
  function setupParallax() {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var imgs = Array.prototype.slice.call(document.querySelectorAll(PARALLAX_SELECTORS.join(",")))
      .filter(function (img) { return !img.closest(".hero-portrait-frame") && !img.closest('[data-framer-name="Latest Item"]'); });
    if (!imgs.length) return;
    imgs.forEach(function (img) { img.classList.add("fx-par"); });
    var vh = window.innerHeight;
    window.addEventListener("resize", function () { vh = window.innerHeight; });
    function tick() {
      for (var k = 0; k < imgs.length; k++) {
        var img = imgs[k], box = img.parentElement.getBoundingClientRect();
        if (box.bottom < -50 || box.top > vh + 50 || !box.height) continue;
        var p = (box.top + box.height / 2 - vh / 2) / (vh / 2 + box.height / 2); // -1 … 1
        img.style.setProperty("--py", (p * PARALLAX * 100).toFixed(2) + "%");
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function start() {
    setupHeroFluid();
    fitHeadlines();
    setupReveal();
    setupMarquee();
    setupWorkIndex();
    setupPhoneMenu();
    setupSmoothScroll();
    setupHover();
    setupFlashBand();
    setupParallax();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHeadlines);
  window.addEventListener("load", fitHeadlines);
})();

/* ---------------------------------------------------------------------------
   "Let's talk" reveal: the black closing block rises in on a slant, the left
   corner first, then levels out as you scroll to the bottom of the page.
   Tweak START_L / START_R (how deep each corner starts) or RANGE (how much
   scrolling it takes). Turned off for people who prefer reduced motion.
--------------------------------------------------------------------------- */
(function () {
  var START_L = 0.22, START_R = 0.62;   // share of the viewport height
  var RANGE = 0.85;                     // scroll distance, in viewport heights
  function init() {
    var wrap = document.querySelector('[data-framer-name="07 Closing CTA"]');
    if (!wrap) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    wrap.classList.add("ft-reveal");
    var foots = wrap.querySelectorAll(":scope > .ssr-variant > *");
    var ticking = false, S = 0;
    var OVER = 0.17, FINAL_R = 0.13, EXTRA = 0.2;  /* EXTRA: more air above the big LET'S TALK text so the slanted edge never touches it */
       // black block ends up covering this share of the viewport height of the content above it (left corner); the right corner sits FINAL_R lower, so the slant stays at the bottom of the page like the original
    /* The black block should slide UP OVER the empty space (and a little of the page) above it, like the
       original. We measure that empty space and pull the block up by that amount (negative margin),
       adding the same amount as padding inside so the block's own text does not move. */
    function measure() {
      wrap.style.marginTop = "0px";
      for (var i = 0; i < foots.length; i++) foots[i].style.paddingTop = "0px";
      var prev = wrap.previousElementSibling; while (prev && !prev.offsetHeight) prev = prev.previousElementSibling;
      var wtop = wrap.getBoundingClientRect().top, maxB = -1e9;
      if (prev) {
        var leaves = prev.querySelectorAll("*");
        for (var k = 0; k < leaves.length; k++) {
          var el = leaves[k]; if (el.children.length) continue;
          var r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
          if (getComputedStyle(el).visibility === "hidden") continue;
          if (r.bottom > maxB) maxB = r.bottom;
        }
      }
      var gap = maxB > -1e8 ? wtop - maxB : 0;
      S = Math.max(0, Math.round(gap + Math.min(170, OVER * window.innerHeight)));
      wrap.style.marginTop = (-S) + "px"; wrap.style.setProperty("--ft-s", S + "px");
      for (var j = 0; j < foots.length; j++) foots[j].style.paddingTop = (S + Math.round(EXTRA * window.innerHeight)) + "px";
    }
    function update() {
      ticking = false;
      var vh = window.innerHeight, top = wrap.getBoundingClientRect().top + S;
      var p = (vh - top) / (vh * RANGE);
      p = p < 0 ? 0 : p > 1 ? 1 : p;
      var e = 1 - Math.pow(1 - p, 3);             // ease-out
      var l = (1 - e) * START_L * vh + S, r = (1 - e) * START_R * vh + S + FINAL_R * vh;
      var clip = "polygon(0 " + l.toFixed(1) + "px, 100% " + r.toFixed(1) + "px, 100% 100%, 0 100%)";
      for (var i = 0; i < foots.length; i++) foots[i].style.clipPath = clip;
    }
    function ask() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", function () { measure(); ask(); });
    window.addEventListener("load", function () { measure(); ask(); });
    if (window.siteLenis && window.siteLenis.on) window.siteLenis.on("scroll", ask);
    measure(); update();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(init, 0); });
  else setTimeout(init, 0);
})();

/* Glue the last two words of short text blocks together (nbsp) so a single word
   such as "2026" never drops onto a line of its own. */
(function () {
  function glue() {
    var sel = 'h1,h2,h3,h4,h5,p,li,figcaption,dd,dt,a,span,div';
    document.querySelectorAll(sel).forEach(function (el) {
      if (el.children.length || el.dataset.typed || el.closest('[data-typed]')) return;
      if (el.closest('script,style,svg,nav,.hero-label,.tl-kpis,.sg-kpis,.wk-kpis')) return;
      var t = el.textContent;
      if (!t || t.length < 12 || t.length > 260) return;
      if (t.trim().split(/\s+/).length < 3) return;  /* two-word titles must stay breakable */
      var n = t.replace(/\s+$/, '').replace(/ ([^  ]{1,14})$/, ' $1');
      // also keep "Top 33" / "Top 10" style pairs together
      n = n.replace(/\b(Top|No\.|Grade|Band) (\d)/g, '$1 $2');
      if (n !== t.replace(/\s+$/, '')) el.textContent = n;
    });
  }
  glue();   /* now, not at DOMContentLoaded: this script sits at the end of the body, so the text is already there, and running it before the first paint stops lines re-wrapping after the page is shown */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', glue);
})();

/* Top menu: tint the section you are in, and "paint" an item orange when it is clicked.
   NAV_GROUPS says which pages belong to which menu item. */
(function () {
  var NAV_GROUPS = {
    Work: /^(journal|journal-.+)\.html$/, Projects: /^(work|work-.+)\.html$/,
    About: /^about\.html$/, Education: /^(education|research-.+)\.html$/, Beyond: /^(awards|certifications|activities|languages)\.html$/, Contact: /^contact\.html$/
  };
  var here = location.pathname.split("/").pop() || "index.html", current = null;
  Object.keys(NAV_GROUPS).forEach(function (k) { if (NAV_GROUPS[k].test(here)) current = k; });
  function init() {
    document.querySelectorAll('[data-framer-name="Nav Links"] a[name]').forEach(function (a) {
      a.classList.add("nav-fill");
      if (a.getAttribute("name") === current) { a.classList.add("nav-on"); a.setAttribute("aria-current", "page"); }
      a.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        var href = a.getAttribute("href"); if (!href || a.classList.contains("nav-on")) return;
        e.preventDefault(); a.classList.add("nav-click");
        setTimeout(function () { location.href = href; }, 320);
      });
    });
    document.querySelectorAll(".phone-menu a").forEach(function (a) {
      var h = a.getAttribute("href") || "", nm = a.textContent.trim();
      if (nm === current) a.setAttribute("aria-current", "page");
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  window.addEventListener("load", init);

  /* Home: the menu item of the section you are looking at lights up (same orange fill as on the other pages). */
  if (here === "index.html") {
    var SPY = [["about", "About"], ["experience", "Work"], ['[data-framer-name="03 Selected Work"]', "Projects"], ["education", "Education"], ["beyond", "Beyond"], ['[data-framer-name="07 Closing CTA"]', "Contact"]];
    var last = null, ticking = false;
    var spy = function () {
      ticking = false;
      var line = window.innerHeight * 0.4, now = null;
      SPY.forEach(function (p) {
        var el = p[0].charAt(0) === "[" ? document.querySelector(p[0]) : document.getElementById(p[0]);
        if (!el) return;
        var r = el.getBoundingClientRect();
        if (r.top <= line && r.bottom > line) now = p[1];
      });
      if (now === last) return; last = now;
      document.querySelectorAll('[data-framer-name="Nav Links"] a[name]').forEach(function (a) {
        var on = a.getAttribute("name") === now;
        a.classList.toggle("nav-on", on);
        if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
    };
    var ask = function () { if (!ticking) { ticking = true; requestAnimationFrame(spy); } };
    window.addEventListener("scroll", ask, { passive: true }); window.addEventListener("resize", ask);
    window.addEventListener("load", ask); ask();
  }
})();

/* Lit text: splits [data-lit] text into letters and fades them in one after another.
   data-lit="scroll" follows the page scroll, data-lit="load" plays once when the page opens. */
(function () {
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var items = [], started = false;
  function prep(el) {
    var text = el.textContent, i = 0; el.setAttribute("aria-label", text); el.textContent = "";
    text.split(/(\s+)/).forEach(function (part) {
      if (!part) return;
      if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(" ")); i += 1; return; }
      var w = document.createElement("span"); w.className = "lw"; w.setAttribute("aria-hidden", "true");
      part.split("").forEach(function (ch) { var s = document.createElement("span"); s.className = "lc"; s.style.setProperty("--i", i++); s.textContent = ch; w.appendChild(s); });
      el.appendChild(w);
    });
    return i;
  }
  function init() {
    document.querySelectorAll("[data-lit]:not(.lit-ready)").forEach(function (el) {
      var n = prep(el); el.classList.add("lit-ready"); items.push({ el: el, n: n, mode: el.getAttribute("data-lit"), t0: 0 });
      el.style.setProperty("--lit-pos", reduce ? n + 30 : 0);
    });
    if (!items.length || reduce || started) return;
    started = true;
    var start = performance.now(), lastY = -1;
    function frame(now) {
      var vh = window.innerHeight, sy = window.scrollY, hasLoad = items.some(function (i) { return i.mode === "load" && now - start < 2000; });
      if (sy === lastY && !hasLoad) { requestAnimationFrame(frame); return; }
      lastY = sy;
      items.forEach(function (it) {
        var pos;
        if (it.mode === "load") pos = Math.min(1, Math.max(0, (now - start - 300) / 1400)) * (it.n + 22);
        else { var r = it.el.getBoundingClientRect(); var p = (vh * 0.9 - r.top) / (vh * 0.4 + r.height); pos = Math.min(1, Math.max(0, p)) * (it.n + 22); }
        if (Math.abs(pos - (it.last || -1)) > 0.05) { it.el.style.setProperty("--lit-pos", pos.toFixed(2)); it.last = pos; }
      });
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* About hero: the name drifts as you scroll (parallax). It lags behind the page, so it seems to float
   up out of the hero. Change SPEED to make it drift more (higher) or less (lower). */
(function () {
  var SPEED = 0.35;
  function init() {
    var hero = document.querySelector('header[data-framer-name="01 Hero"]');
    var el = hero && hero.querySelector('[data-framer-name="Bottom"]');
    if (!el || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    var last = -1;
    function frame() {
      var y = Math.max(0, Math.min(window.scrollY, hero.offsetHeight));
      if (y !== last) {
        last = y;
        el.style.transform = "translate3d(0," + (y * SPEED).toFixed(1) + "px,0)";
        el.style.opacity = String(Math.max(0, 1 - y / (hero.offsetHeight * 0.9)).toFixed(3));
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* Home hero: spotlight follows the cursor, and the statement drifts slightly against it (depth). */
(function () {
  function init() {
    var frame = document.querySelector(".hero-portrait-frame"), ov = frame && frame.querySelector(".hero-ov");
    if (!ov || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    var main = ov.querySelector(".hero-ov__main"), tx = 0, ty = 0, cx = 0, cy = 0;
    frame.addEventListener("pointermove", function (e) {
      var r = frame.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      ov.style.setProperty("--mx", x + "px"); ov.style.setProperty("--my", y + "px");
      tx = (x / r.width - .5) * -14; ty = (y / r.height - .5) * -10;
    });
    (function loop() { cx += (tx - cx) * .08; cy += (ty - cy) * .08; main.style.transform = "translate3d(" + cx.toFixed(2) + "px," + cy.toFixed(2) + "px,0)"; requestAnimationFrame(loop); })();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* Home hero v3: letters of the name light up and lift near the cursor; a soft spotlight follows it. */
(function () {
  function init() {
    var hero = document.querySelector(".hx"); if (!hero) return;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var letters = [].slice.call(hero.querySelectorAll(".hx-l > span")), mx = -9999, my = -9999, raf = 0, live = false;
    setTimeout(function () { letters.forEach(function (s) { s.classList.add("hx-live"); }); live = true; }, 2200);
    function tick() {
      raf = 0;
      letters.forEach(function (s) {
        var r = s.getBoundingClientRect(), d = Math.hypot(mx - (r.left + r.width / 2), my - (r.top + r.height / 2));
        var h = Math.max(0, 1 - d / (Math.max(window.innerWidth * .16, 160)));
        s.style.setProperty("--h", (h * h).toFixed(3));
      });
    }
    hero.addEventListener("pointermove", function (e) {
      var r = hero.getBoundingClientRect(); mx = e.clientX; my = e.clientY;
      hero.style.setProperty("--mx", (e.clientX - r.left) + "px"); hero.style.setProperty("--my", (e.clientY - r.top) + "px");
      if (live && !raf) raf = requestAnimationFrame(tick);
    });
    hero.addEventListener("pointerleave", function () { mx = my = -9999; if (!raf) raf = requestAnimationFrame(tick); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* Home hero: the name drifts like on the About page. SPEED = how much it lags behind the scroll. */
(function () {
  var SPEED = 0.35;
  function init() {
    var hero = document.querySelector(".hx"), el = hero && hero.querySelector(".hx-mid");
    if (!el || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    var last = -1;
    (function frame() {
      var y = Math.max(0, Math.min(window.scrollY, hero.offsetHeight));
      if (y !== last) {
        last = y;
        el.style.transform = "translate3d(0," + (y * SPEED).toFixed(1) + "px,0)";
        el.style.opacity = Math.max(0, 1 - y / (hero.offsetHeight * 0.85)).toFixed(3);
      }
      requestAnimationFrame(frame);
    })();
  }
  init();   /* run before the first paint (see the glue note above); the guard in init() makes a second call harmless */
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
})();
