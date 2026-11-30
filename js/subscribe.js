/* Subscribe page: demo, plans, checkout, and the 5-minute safety pop-up */
(function () {
  "use strict";
  const CFG = window.II_CONFIG, II = window.II, UI = window.IIUI;
  const esc = UI.escapeHtml;
  const params = new URLSearchParams(location.search);

  function loginUrl(nextQuery) {
    return "login.html?next=" + encodeURIComponent("subscribe.html" + (nextQuery || ""));
  }

  /* ---------- status banner ---------- */
  function renderStatus() {
    const box = document.getElementById("account-status");
    const u = II.currentUser();
    const info = II.accessInfo(u);
    if (!u) {
      box.innerHTML = `<div class="gate">🔐 <span><b>Sign in first.</b> You need an account to start the free demo or buy a plan.</span>
        <span style="margin-left:auto;display:flex;gap:.5rem">
          <a class="btn btn-sm" href="${loginUrl()}">Sign in</a>
          <a class="btn btn-sm btn-amber" href="${loginUrl()}&mode=register">Create account</a></span></div>`;
    } else if (info.access) {
      box.innerHTML = `<div class="status-banner ok"><span>✅ <b>${esc(info.label)}.</b> You have full access, ${esc(u.name.split(" ")[0])}.</span>
        <a class="btn btn-sm btn-amber" href="launch.html">Open Inbox Investigator</a></div>`;
    } else if (info.kind === "past_due" || info.kind === "canceled" || info.kind === "demo_ended") {
      box.innerHTML = `<div class="status-banner bad"><span>⛔ <b>${esc(info.label)}.</b> Choose a plan below to get back in.</span>
        <a class="btn btn-sm btn-outline" href="account.html">View account</a></div>`;
    } else {
      box.innerHTML = `<div class="status-banner ok" style="background:#eef6ff;border-color:#c9ddf6"><span>👋 Signed in as <b>${esc(u.email)}</b>. Start your free week or choose a plan.</span></div>`;
    }
  }

  /* ---------- demo ---------- */
  function renderDemo() {
    const box = document.getElementById("demo-action");
    const u = II.currentUser();
    if (!u) { box.innerHTML = `<a class="btn btn-amber" href="${loginUrl("?action=demo")}">Sign in to start</a>`; return; }
    if (II.subActive(u)) { box.innerHTML = `<span class="pill pill-green">Included in your plan</span>`; return; }
    if (II.demoActive(u)) { box.innerHTML = `<div style="text-align:center"><span class="pill pill-green">Active until ${II.fmtDate(u.demo.end)}</span><br><a class="btn btn-sm btn-amber" style="margin-top:.5rem" href="launch.html">Open app</a></div>`; return; }
    if (u.demoUsed) { box.innerHTML = `<button class="btn" disabled>Demo already used</button>`; return; }
    box.innerHTML = `<button class="btn btn-amber" id="start-demo">Start my free week</button>`;
    document.getElementById("start-demo").addEventListener("click", confirmDemo);
  }

  function confirmDemo() {
    const end = II.now() + CFG.demoDays * II.DAY;
    const m = UI.modal(`<h3>Start your one-time demo?</h3>
      <p>You'll get full access to Inbox Investigator until <b>${II.fmtDateTime(end)}</b>. After that, access switches off automatically.</p>
      <p class="small muted">The demo can only be used once per account. No payment details are needed.</p>
      <button class="btn btn-amber btn-block" id="go-demo">Start demo &amp; open Inbox Investigator</button>`);
    m.el.querySelector("#go-demo").addEventListener("click", () => {
      try {
        II.startDemo();
        m.el.querySelector(".modal").innerHTML = `<h3>Your free week has started 🎉</h3><p>Taking you to Inbox Investigator…</p>`;
        setTimeout(() => { location.href = "launch.html"; }, 1500);
      } catch (e) { UI.toast(e.message, "bad"); m.close(); refresh(); }
    });
  }

  /* ---------- plans ---------- */
  function renderPlans() {
    const list = document.getElementById("plan-list");
    const u = II.currentUser();
    const active = II.subActive(u);
    list.innerHTML = CFG.plans.map(p => {
      const isMine = active && u.sub.plan === p.id;
      let action;
      if (!u) action = `<a class="btn btn-block ${p.featured ? "btn-amber" : ""}" href="${loginUrl("?plan=" + p.id)}">Sign in to subscribe</a>`;
      else if (isMine) action = `<a class="btn btn-block btn-outline" href="account.html">Your current plan</a>`;
      else if (active) action = `<button class="btn btn-block btn-outline" disabled>You already have a plan</button>`;
      else action = `<button class="btn btn-block ${p.featured ? "btn-amber" : ""}" data-plan="${p.id}">Subscribe — ${II.money(p.price)}</button>`;
      return `<div class="card plan ${p.featured ? "featured" : ""}">
        ${p.featured ? `<span class="ribbon">Most popular</span>` : ""}
        <h3>${p.name}</h3>
        <p class="small muted" style="margin:0">${p.tagline}</p>
        <div class="price">${II.money(p.price)}<small> / 30 days</small></div>
        <ul>${p.features.map(f => `<li>${f}</li>`).join("")}</ul>
        ${action}
      </div>`;
    }).join("");
    list.querySelectorAll("[data-plan]").forEach(b => b.addEventListener("click", () => openCheckout(b.dataset.plan)));
  }

  /* ---------- checkout ---------- */
  function openCheckout(planId) {
    const u = II.currentUser();
    if (!u) { location.href = loginUrl("?plan=" + planId); return; }
    const plan = II.planById(planId);
    if (!plan) return;
    let promo = null;
    const refName = u.ref && CFG.affiliates[u.ref];

    const m = UI.modal(`
      <h3>Subscribe to ${plan.name}</h3>
      <div class="summary" id="summary"></div>
      <form id="pay-form" novalidate autocomplete="off">
        <div class="field">
          <label for="promo">Promo code <span class="muted small">(optional)</span></label>
          <div style="display:flex;gap:.5rem"><input id="promo" type="text" placeholder="e.g. STUDENT20" style="text-transform:uppercase"><button type="button" class="btn btn-outline btn-sm" id="apply-promo">Apply</button></div>
        </div>
        <div class="testcard-hint">🧪 <b>Test mode — never enter a real card.</b> Use <code>4242 4242 4242 4242</code>, any future date (e.g. <code>12/30</code>) and any CVC. To test a failed renewal use <code>4000 0000 0000 0341</code>; to test a decline use <code>4000 0000 0000 0002</code>.</div>
        <div class="field"><label for="holder">Name on card</label><input id="holder" type="text" value="${esc(u.name)}"></div>
        <div class="field"><label for="cardno">Card number</label><input id="cardno" type="text" inputmode="numeric" placeholder="4242 4242 4242 4242" maxlength="19"></div>
        <div class="field-row">
          <div class="field"><label for="exp">Expiry (MM/YY)</label><input id="exp" type="text" inputmode="numeric" placeholder="12/30" maxlength="5"></div>
          <div class="field"><label for="cvc">CVC</label><input id="cvc" type="text" inputmode="numeric" placeholder="123" maxlength="4"></div>
        </div>
        <label class="check"><input type="checkbox" id="nl"> Email me the Red Flags checklist and scam alerts (optional)</label>
        <label class="check" style="margin-top:.5rem"><input type="checkbox" id="agree"> I understand this plan renews automatically every ${CFG.billingCycleDays} days until I cancel, and that canceling keeps my access until the end of the paid cycle.</label>
        <p class="form-error" id="pay-error" aria-live="polite"></p>
        <button class="btn btn-amber btn-block" type="submit" id="pay-btn">Pay</button>
        <p class="lock-note">🔒 Card numbers are never stored — only the card type and last 4 digits.</p>
      </form>`);
    const el = m.el;
    const $ = (s) => el.querySelector(s);

    function drawSummary() {
      const total = II.priceFor(plan.id, promo && promo.code);
      $("#summary").innerHTML = `
        <div class="summary-row"><span>${plan.name} plan (30 days)</span><span>${II.money(plan.price)}</span></div>
        ${promo ? `<div class="summary-row" style="color:var(--green)"><span>${esc(promo.label)}</span><span>−${II.money(plan.price - total)}</span></div>` : ""}
        ${refName ? `<div class="summary-row small muted"><span>Referred by</span><span>${esc(refName)}</span></div>` : ""}
        <div class="summary-row total"><span>Due today</span><span>${II.money(total)}</span></div>
        <div class="summary-row small muted"><span>Then every ${CFG.billingCycleDays} days</span><span>${II.money(total)}</span></div>
        <div class="summary-row small muted"><span>Next charge</span><span>${II.fmtDate(II.now() + CFG.billingCycleDays * II.DAY)}</span></div>`;
      $("#pay-btn").textContent = `Pay ${II.money(total)} & subscribe`;
    }
    drawSummary();

    $("#apply-promo").addEventListener("click", () => {
      const p = II.promoFor($("#promo").value);
      if (!$("#promo").value.trim()) { promo = null; drawSummary(); return; }
      if (!p) { $("#pay-error").textContent = "That promo code isn't valid."; promo = null; }
      else { $("#pay-error").textContent = ""; promo = p; UI.toast(p.label + " applied", "good"); }
      drawSummary();
    });
    // nice formatting while typing
    $("#cardno").addEventListener("input", (e) => {
      e.target.value = e.target.value.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
    });
    $("#exp").addEventListener("input", (e) => {
      let v = e.target.value.replace(/\D/g, "").slice(0, 4);
      if (v.length >= 3) v = v.slice(0, 2) + "/" + v.slice(2);
      e.target.value = v;
    });

    $("#pay-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const err = $("#pay-error");
      err.textContent = "";
      if (!$("#agree").checked) { err.textContent = "Please confirm you understand the automatic 30-day billing."; return; }
      const typed = $("#promo").value.trim();
      if (typed && (!promo || promo.code !== typed.toUpperCase())) {
        const p = II.promoFor(typed);
        if (!p) { err.textContent = "That promo code isn't valid. Clear it or try another."; return; }
        promo = p; drawSummary();
      }
      const btn = $("#pay-btn");
      btn.disabled = true; btn.textContent = "Processing payment…";
      setTimeout(() => {
        try {
          const user = II.subscribe({
            planId: plan.id, promoCode: promo && promo.code, newsletter: $("#nl").checked,
            card: { number: $("#cardno").value, exp: $("#exp").value, cvc: $("#cvc").value, holder: $("#holder").value }
          });
          if ($("#nl").checked) UI.sendForm({ _subject: "Inbox Investigators — newsletter sign-up (checkout)", email: user.email, message: "Opted in at checkout." });
          const inv = user.invoices[0];
          el.querySelector(".modal").innerHTML = `
            <h3>Payment successful ✅</h3>
            <p>Welcome to Inbox Investigator ${esc(plan.name)}! Receipt <b>${inv.id}</b> · ${II.money(inv.amount)} charged to ${esc(inv.card)}.</p>
            <p class="small muted">Next automatic payment: ${II.fmtDate(user.sub.currentPeriodEnd)}. Manage or cancel any time from your account page.</p>
            <p><b>Taking you to Inbox Investigator…</b></p>
            <a class="btn btn-amber btn-block" href="launch.html">Go now</a>`;
          setTimeout(() => { location.href = "launch.html"; }, 3000);
        } catch (ex) {
          err.textContent = ex.message;
          btn.disabled = false; drawSummary();
        }
      }, 900);
    });
  }

  /* ---------- 5-minute inactivity safety pop-up ---------- */
  function setupInactivityPopup() {
    const custom = Number(params.get("popupSeconds"));
    const delay = (custom > 0 ? custom : CFG.inactivityPopupMinutes * 60) * 1000;
    let timer = null, showing = false;

    function show() {
      if (showing) return;
      showing = true;
      const u = II.currentUser();
      const info = II.accessInfo(u);
      const cta = info.access
        ? `<a class="btn btn-amber btn-block" href="launch.html">Open Inbox Investigator</a>`
        : (u && !u.demoUsed
            ? `<a class="btn btn-amber btn-block" href="#demo" data-close>Start my free week</a>`
            : `<a class="btn btn-amber btn-block" href="#plans" data-close>Protect my inbox — from ${II.money(CFG.plans[0].price)}</a>`);
      const m = UI.modal(`
        <div class="safety-top">
          <span class="ad-tag">A message about your digital safety</span>
          <h3>It only takes one click.</h3>
          <p style="margin:0;color:#d7e0ee">Phishing emails are designed to rush you — a locked account, a missed package, a job offer that's too good. One click on the wrong link can hand over your password, your bank details or your school login.</p>
        </div>
        <div class="safety-body">
          <b>Before you click any link, ask:</b>
          <ul>
            <li>Was I expecting this email?</li>
            <li>Does the sender's address actually match the company?</li>
            <li>Is it pressuring me to act right now?</li>
          </ul>
          <p>Not sure? That's exactly what Inbox Investigator is for — a clear <b>phishing or legit</b> verdict with a confidence score, in under a minute.</p>
          ${cta}
          <p class="small muted" style="text-align:center;margin:.7rem 0 0">Students save 20% with code <b>STUDENT20</b> · <a href="#" data-close>Keep browsing</a></p>
        </div>`, { cls: "safety", onClose: () => { showing = false; reset(); } });
      m.el.querySelectorAll("[data-close]").forEach(a => a.addEventListener("click", (e) => {
        if (a.getAttribute("href") === "#") e.preventDefault();
        m.close();
      }));
    }
    function reset() {
      clearTimeout(timer);
      if (!showing) timer = setTimeout(show, delay);
    }
    ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "wheel"].forEach(ev =>
      window.addEventListener(ev, reset, { passive: true }));
    window.addEventListener("ii:show-safety-popup", show);
    reset();
  }

  function refresh() { renderStatus(); renderDemo(); renderPlans(); UI.renderHeader(); }

  /* ---------- boot ---------- */
  refresh();
  setupInactivityPopup();

  // Returning from sign-in: continue what the visitor started.
  const u = II.currentUser();
  if (u) {
    if (II.hasAccess(u) && params.get("from") === "login") { location.replace("launch.html"); return; }
    const plan = params.get("plan");
    if (plan && !II.subActive(u)) openCheckout(plan);
    if (params.get("action") === "demo" && !u.demoUsed && !II.subActive(u)) confirmDemo();
  }
})();
