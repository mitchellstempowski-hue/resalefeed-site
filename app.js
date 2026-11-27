/* ResaleFeed app.js — confetti, share, feed filtering, signup success, freshness.
   Vanilla JS only. Confetti is a small custom canvas implementation:
   lightweight, non-blocking (requestAnimationFrame, pointer-events:none),
   and fully skipped when the user prefers reduced motion. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ================= CONFETTI (custom, lightweight) ================= */
  var confettiCanvas = null, confettiCtx = null, confettiParts = [], confettiRunning = false;
  var CONFETTI_COLORS = ["#e8c476", "#4ade80", "#f2f4f7", "#7dd3fc", "#f9a8d4"];

  function ensureCanvas() {
    if (confettiCanvas) return;
    confettiCanvas = document.createElement("canvas");
    confettiCanvas.setAttribute("aria-hidden", "true");
    confettiCanvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999";
    document.body.appendChild(confettiCanvas);
    confettiCtx = confettiCanvas.getContext("2d");
    sizeCanvas();
    window.addEventListener("resize", sizeCanvas);
  }
  function sizeCanvas() {
    if (!confettiCanvas) return;
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }
  function burst(x, y, count, spread, power) {
    if (reduceMotion) return; /* respect prefers-reduced-motion */
    ensureCanvas();
    for (var i = 0; i < count; i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = (Math.random() * 0.6 + 0.4) * power;
      confettiParts.push({
        x: x, y: y,
        vx: Math.cos(angle) * speed * spread,
        vy: Math.sin(angle) * speed - power * 0.55,
        w: 5 + Math.random() * 5, h: 3 + Math.random() * 4,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        life: 1, decay: 0.008 + Math.random() * 0.008
      });
    }
    if (!confettiRunning) { confettiRunning = true; requestAnimationFrame(tickConfetti); }
  }
  function tickConfetti() {
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    confettiParts = confettiParts.filter(function (p) { return p.life > 0; });
    confettiParts.forEach(function (p) {
      p.vy += 0.16; p.vx *= 0.99; p.vy *= 0.99;
      p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= p.decay;
      confettiCtx.save();
      confettiCtx.globalAlpha = Math.max(p.life, 0);
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate(p.rot);
      confettiCtx.fillStyle = p.color;
      confettiCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      confettiCtx.restore();
    });
    if (confettiParts.length) requestAnimationFrame(tickConfetti);
    else { confettiRunning = false; confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height); }
  }
  function burstFromElement(el, big) {
    var r = el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, big ? 90 : 26, big ? 1 : 0.6, big ? 9 : 5);
  }
  /* Exposed for QA / debugging */
  window.ResaleFeedConfetti = burst;

  /* ================= FRESHNESS ================= */
  document.querySelectorAll("[data-checked]").forEach(function (el) {
    var checked = new Date(el.getAttribute("data-checked") + "T12:00:00");
    if (isNaN(checked)) return;
    var days = Math.floor((Date.now() - checked.getTime()) / 86400000);
    var label;
    if (days <= 0) label = "Checked today";
    else if (days === 1) label = "Checked yesterday";
    else label = "Checked " + days + " days ago";
    el.textContent = label + " · " + el.getAttribute("data-checked-label");
  });

  /* ================= FEED FILTERS ================= */
  var sizeFilter = document.getElementById("filter-size");
  var brandFilter = document.getElementById("filter-brand");
  var cards = Array.prototype.slice.call(document.querySelectorAll(".feed-grid .card"));
  var noResults = document.getElementById("no-results");
  function applyFilters() {
    if (!cards.length) return;
    var size = sizeFilter ? sizeFilter.value : "";
    var brand = brandFilter ? brandFilter.value : "";
    var visible = 0;
    cards.forEach(function (card) {
      var okSize = !size || (card.getAttribute("data-sizes") || "").split(" ").indexOf(size) !== -1;
      var okBrand = !brand || card.getAttribute("data-brand") === brand;
      var show = okSize && okBrand;
      card.style.display = show ? "" : "none";
      if (show) visible++;
    });
    if (noResults) noResults.classList.toggle("show", visible === 0);
  }
  if (sizeFilter) sizeFilter.addEventListener("change", applyFilters);
  if (brandFilter) brandFilter.addEventListener("change", applyFilters);

  /* ================= SHARE ================= */
  function shareText(btn) {
    return btn.getAttribute("data-share-text") || "A verified resale steal on ResaleFeed — the best resale deals, in your size, before they're gone.";
  }
  document.querySelectorAll(".share-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = shareText(btn);
      var url = "https://resalefeed.com/";
      if (navigator.share) {
        navigator.share({ title: "ResaleFeed deal", text: text, url: url }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text + " " + url).then(function () {
          var original = btn.textContent;
          btn.textContent = "Link copied";
          btn.classList.add("copied");
          setTimeout(function () { btn.textContent = original; btn.classList.remove("copied"); }, 2000);
        }).catch(function () {});
      }
    });
  });

  /* ============ DEAL CLICK-OUT MICRO-BURST (subtle, non-blocking) ============ */
  document.querySelectorAll("a.deal-out").forEach(function (link) {
    link.addEventListener("click", function () { burstFromElement(link, false); });
  });

  /* ================= SIGNUP FORMS ================= */
  document.querySelectorAll("form.signup").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var success = form.querySelector(".form-success");
      var btn = form.querySelector("button[type=submit]");
      if (btn) { btn.disabled = true; btn.textContent = "Joining…"; }
      function celebrate() {
        if (success) success.classList.add("show");
        if (btn) { btn.textContent = "You're on the list"; burstFromElement(btn, true); }
        form.querySelectorAll("input,select").forEach(function (f) { f.disabled = true; });
      }
      function fail() {
        if (btn) { btn.disabled = false; btn.textContent = "Try again"; }
        if (success) { success.textContent = "That didn't go through — check your email address and try again."; success.classList.add("show"); }
      }
      fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { "Accept": "application/json" }
      }).then(function (res) { if (res.ok) { celebrate(); } else { fail(); } }).catch(fail);
      /* Success state fires ONLY on a confirmed OK response from the live
         Formspree endpoint (fixed 2026-11-26 after production QA flagged the
         placeholder-era celebrate-on-failure behavior). */
    });
  });

  /* ============ PREMIUM CTA (placeholder Stripe link) ============ */
  document.querySelectorAll("[data-stripe-link-pending]").forEach(function (cta) {
    cta.addEventListener("click", function (e) {
      /* Only intercept while the link is still the "#" placeholder; once a real
         Stripe URL replaces it, the click proceeds to checkout normally. */
      if (cta.getAttribute("href") === "#") {
        e.preventDefault();
        burstFromElement(cta, true);
        var note = document.getElementById("premium-cta-note");
        if (note) { note.classList.add("show"); note.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" }); }
      }
    });
  });
})();
