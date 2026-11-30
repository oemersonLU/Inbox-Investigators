/* Account page: plan status, cancel/resume, card update, billing history */
(function () {
  "use strict";
  const CFG = window.II_CONFIG, II = window.II, UI = window.IIUI;
  const esc = UI.escapeHtml;
  const main = document.getElementById("account-main");

  const u0 = II.currentUser();
  if (!u0) { location.replace("login.html?next=account.html"); return; }

  function statusPill(u) {
    const info = II.accessInfo(u);
    const map = { subscription: "pill-green", demo: "pill-green", past_due: "pill-red", canceled: "pill-grey", demo_ended: "pill-grey", none: "pill-grey" };
    return `<span class="pill ${map[info.kind] || "pill-grey"}">${esc(info.label)}</span>`;
  }

  function render() {
    const u = II.currentUser();
    const info = II.accessInfo(u);
    const s = u.sub;
    const plan = s ? II.planById(s.plan) : null;
    const params = new URLSearchParams(location.search);

    let banner = "";
    if (info.access) {
      banner = `<div class="status-banner ok"><span>✅ <b>You have full access.</b> ${esc(info.label)}.</span>
        <a class="btn btn-sm btn-amber" href="launch.html">Open Inbox Investigator</a></div>`;
    } else {
      const why = info.kind === "past_due" ? s.endReason
        : info.kind === "canceled" ? s.endReason
        : info.kind === "demo_ended" ? "Your free 7-day demo has ended. The demo can only be used once per account."
        : "You don't have an active plan yet.";
      banner = `<div class="status-banner bad"><span>⛔ <b>${params.get("expired") ? "Your access has ended. " : ""}</b>${esc(why)}</span>
        <a class="btn btn-sm btn-amber" href="subscribe.html#plans">${s || u.demo ? "Choose a plan" : "See plans & free demo"}</a></div>`;
    }

    let subBlock = `<p class="muted">No subscription yet. <a href="subscribe.html">Browse plans</a>.</p>`;
    if (s) {
      const amount = II.priceFor(s.plan, s.promo);
      const active = II.subActive(u);
      let dateRow;
      if (active && !s.cancelAtPeriodEnd) dateRow = `<dt>Next automatic payment</dt><dd>${II.fmtDateTime(s.currentPeriodEnd)} · ${II.money(amount)}</dd>`;
      else if (active && s.cancelAtPeriodEnd) dateRow = `<dt>Access ends</dt><dd>${II.fmtDateTime(s.currentPeriodEnd)} <span class="pill pill-amber">canceled — no more charges</span></dd>`;
      else dateRow = `<dt>Access ended</dt><dd>${II.fmtDateTime(s.endedAt)}</dd>`;
      subBlock = `
        <dl class="kv">
          <dt>Plan</dt><dd>${plan.name} — ${II.money(amount)} every ${CFG.billingCycleDays} days${s.promo ? ` <span class="pill pill-green">${esc(s.promo)}</span>` : ""}</dd>
          <dt>Status</dt><dd>${statusPill(u)}</dd>
          <dt>Subscribed since</dt><dd>${II.fmtDate(s.startedAt)}</dd>
          ${active ? `<dt>Current cycle</dt><dd>${II.fmtDate(s.currentPeriodStart)} → ${II.fmtDate(s.currentPeriodEnd)}</dd>` : ""}
          ${dateRow}
          <dt>Successful renewals</dt><dd>${s.renewals || 0}</dd>
          <dt>Payment method</dt><dd>${u.card ? `${esc(u.card.brand)} •••• ${esc(u.card.last4)} · exp ${esc(u.card.exp)}` : "—"}</dd>
          ${s.ref ? `<dt>Referred by</dt><dd>${esc(CFG.affiliates[s.ref] || s.ref)}</dd>` : ""}
        </dl>
        <div class="test-row" style="margin-top:1.2rem">
          ${active && !s.cancelAtPeriodEnd ? `<button class="btn btn-outline btn-sm" id="btn-card">Update card</button><button class="btn btn-danger btn-sm" id="btn-cancel">Cancel subscription</button>` : ""}
          ${active && s.cancelAtPeriodEnd ? `<button class="btn btn-amber btn-sm" id="btn-resume">Keep my subscription</button>` : ""}
          ${!active ? `<a class="btn btn-amber btn-sm" href="subscribe.html#plans">Re-subscribe</a>` : ""}
        </div>`;
    }

    let demoBlock;
    if (!u.demo) demoBlock = u.demoUsed ? "Used" : (II.subActive(u) ? "Not needed — you're subscribed" : `Available — <a href="subscribe.html#demo">start your free week</a>`);
    else if (II.demoActive(u)) demoBlock = `<span class="pill pill-green">Active</span> ends ${II.fmtDateTime(u.demo.end)}`;
    else demoBlock = `<span class="pill pill-grey">Ended</span> ${II.fmtDateTime(u.demo.end)} (one-time demo used)`;

    const rows = (u.invoices || []).map(i => `<tr>
        <td>${II.fmtDate(i.at)}</td><td>${esc(i.id)}</td><td>${esc(i.description)}</td>
        <td>${II.money(i.amount)}</td><td>${esc(i.card)}</td>
        <td><span class="pill ${i.status === "paid" ? "pill-green" : "pill-red"}">${i.status}</span></td></tr>`).join("");

    main.innerHTML = `
      <div class="eyebrow">My account</div>
      <h1>Hi, ${esc(u.name.split(" ")[0])}.</h1>
      ${banner}
      <div class="grid-2" style="align-items:start">
        <section class="card"><h3>Subscription</h3>${subBlock}</section>
        <section class="card">
          <h3>Profile</h3>
          <dl class="kv">
            <dt>Name</dt><dd>${esc(u.name)}</dd>
            <dt>Email</dt><dd>${esc(u.email)}</dd>
            <dt>Member since</dt><dd>${II.fmtDate(u.createdAt)}</dd>
            <dt>Free demo</dt><dd>${demoBlock}</dd>
            <dt>Email list</dt><dd>${u.newsletter ? "Subscribed" : "Not subscribed"}</dd>
          </dl>
          <div class="test-row" style="margin-top:1.2rem"><button class="btn btn-outline btn-sm" id="btn-signout">Sign out</button></div>
        </section>
      </div>
      <section class="card section">
        <h3>Billing history</h3>
        ${rows ? `<div class="table-scroll"><table class="invoices"><thead><tr><th>Date</th><th>Receipt</th><th>Description</th><th>Amount</th><th>Card</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>`
               : `<p class="muted">No payments yet.</p>`}
      </section>
      <p class="small muted">🧪 This is a test-mode store. Renewals are processed whenever you visit the site. Use the <b>Test mode</b> button (bottom left) to fast-forward the calendar and watch renewals, cancellations and failed payments happen.</p>`;

    wire();
  }

  function wire() {
    const on = (id, fn) => { const b = document.getElementById(id); if (b) b.addEventListener("click", fn); };
    on("btn-signout", () => { II.signOut(); location.href = "index.html"; });
    on("btn-cancel", () => {
      const u = II.currentUser();
      const m = UI.modal(`<h3>Cancel your subscription?</h3>
        <p>You won't be charged again. You'll keep full access until <b>${II.fmtDateTime(u.sub.currentPeriodEnd)}</b>, the end of the cycle you've already paid for. After that, access switches off.</p>
        <div class="test-row"><button class="btn btn-danger" id="yes-cancel">Yes, cancel</button><button class="btn btn-outline" id="no-cancel">Keep it</button></div>`);
      m.el.querySelector("#no-cancel").addEventListener("click", m.close);
      m.el.querySelector("#yes-cancel").addEventListener("click", () => {
        II.cancelSubscription(); m.close(); UI.toast("Subscription canceled. Access continues until the end of this cycle."); render(); UI.renderHeader();
      });
    });
    on("btn-resume", () => { II.resumeSubscription(); UI.toast("Your subscription will keep renewing.", "good"); render(); UI.renderHeader(); });
    on("btn-card", () => {
      const m = UI.modal(`<h3>Update payment method</h3>
        <div class="testcard-hint">🧪 Test mode — use <code>4242 4242 4242 4242</code> (works) or <code>4000 0000 0000 0341</code> (renewals fail).</div>
        <form id="card-form" novalidate>
          <div class="field"><label for="uc-holder">Name on card</label><input id="uc-holder" type="text"></div>
          <div class="field"><label for="uc-no">Card number</label><input id="uc-no" type="text" inputmode="numeric" maxlength="19"></div>
          <div class="field-row"><div class="field"><label for="uc-exp">Expiry (MM/YY)</label><input id="uc-exp" type="text" maxlength="5" placeholder="12/30"></div>
          <div class="field"><label for="uc-cvc">CVC</label><input id="uc-cvc" type="text" maxlength="4"></div></div>
          <p class="form-error" id="uc-err"></p>
          <button class="btn btn-amber btn-block" type="submit">Save card</button>
        </form>`);
      const f = m.el.querySelector("#card-form");
      f.querySelector("#uc-holder").value = II.currentUser().name;
      f.addEventListener("submit", (e) => {
        e.preventDefault();
        try {
          II.updateCard({ holder: f.querySelector("#uc-holder").value, number: f.querySelector("#uc-no").value, exp: f.querySelector("#uc-exp").value, cvc: f.querySelector("#uc-cvc").value });
          m.close(); UI.toast("Payment method updated.", "good"); render();
        } catch (ex) { f.querySelector("#uc-err").textContent = ex.message; }
      });
    });
  }

  render();
})();

