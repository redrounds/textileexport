(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var nav = document.querySelector(".nav");
  if (nav && !nav.classList.contains("solid")) {
    var onScroll = function () { nav.classList.toggle("scrolled", window.scrollY > 40); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  var items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (el, i) { el.style.transitionDelay = (i % 4) * 70 + "ms"; io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("in"); });
  }

  if (!reduce && window.matchMedia("(hover: hover)").matches) {
    document.querySelectorAll(".tile, .guide").forEach(function (el) {
      var max = el.classList.contains("guide") ? 6 : 7;
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = "rotateY(" + x * max + "deg) rotateX(" + -y * max + "deg) translateY(-2px)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  var input = document.getElementById("find");
  if (!input) return;
  var tabs = document.querySelectorAll(".tab");
  var regions = document.querySelectorAll(".region");
  var none = document.getElementById("none");
  var active = "all";
  function apply() {
    var q = input.value.trim().toLowerCase(), total = 0;
    regions.forEach(function (r) {
      var ok = active === "all" || r.dataset.r === active, n = 0;
      r.querySelectorAll(".tile").forEach(function (t) {
        var vis = ok && (!q || t.dataset.k.indexOf(q) !== -1);
        t.hidden = !vis; if (vis) n++;
      });
      r.hidden = n === 0; total += n;
    });
    none.hidden = total !== 0;
  }
  tabs.forEach(function (t) {
    t.addEventListener("click", function () {
      tabs.forEach(function (x) { x.classList.remove("on"); x.setAttribute("aria-pressed", "false"); });
      t.classList.add("on"); t.setAttribute("aria-pressed", "true");
      active = t.dataset.r; apply();
    });
  });
  input.addEventListener("input", apply);
})();
