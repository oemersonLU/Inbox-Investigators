/* =========================================================
   Inbox Investigators — shared page parts
   Header, footer, side advertising, toasts, modals,
   newsletter/contact sending, and the Test Mode panel.
   ========================================================= */
(function () {
  "use strict";
  const CFG = window.II_CONFIG;
  const page = document.body.dataset.page || "";
  const root = document.body.dataset.root || "";

  const LOGO = `<svg class="logo-mark" viewBox="0 0 48 48" aria-hidden="true">
      <rect x="4" y="10" width="30" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="3"/>
      <path d="M5 12 L19 23 L33 12" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="32" cy="30" r="9" fill="var(--paper)" stroke="var(--amber)" stroke-width="3.5"/>
      <line x1="38.5" y1="36.5" x2="45" y2="43" stroke="var(--amber)" stroke-width="4" stroke-linecap="round"/>
    </svg>`;

  /* ---------------- header ---------------- */
  function renderHeader() {
    const el = document.getElementById("site-header");
    if (!el) return;
    const u = window.II.currentUser();
    const info = window.II.accessInfo(u);
    const link = (href, label, id) =>
      `<a href="${root}${href}" class="${page === id ? "active" : ""}">${label}</a>`;
    el.innerHTML = `
      <header class="topbar">
        <a class="brand" href="${root}index.html">${LOGO}<span>Inbox <b>Investigators</b></span></a>
        <button class="nav-toggle" aria-label="Menu" aria-expanded="false">☰</button>
        <nav class="mainnav">
          ${link("index.html", "Home", "home")}
          ${link("about.html", "About the Product", "about")}
          ${link("subscribe.html", "Subscribe", "subscribe")}
          ${link("blog.html", "Field Guide", "blog")}
          ${u
            ? `${info.access ? `<a class="btn btn-sm btn-amber" href="${root}launch.html">Open Inbox Investigator</a>` : ""}
               <a href="${root}account.html" class="${page === "account" ? "active" : ""} acct-link" title="${info.label}">
                 <span class="dot ${info.access ? "on" : "off"}"></span>${escapeHtml(u.name.split(" ")[0])}</a>`
            : `<a class="btn btn-sm btn-outline" href="${root}login.html">Sign in</a>`}
        </nav>
      </header>`;
    const t = el.querySelector(".nav-toggle");
    t.addEventListener("click", () => {
      const open = el.querySelector(".mainnav").classList.toggle("open");
      t.setAttribute("aria-expanded", open);
    });
  }

  /* ---------------- footer + newsletter ---------------- */
  function renderFooter() {
    const el = document.getElementById("site-footer");
    if (!el) return;
    el.innerHTML = `
      <footer class="footer">
        <div class="footer-grid">
          <div>
            <a class="brand brand-light" href="${root}index.html">${LOGO}<span>Inbox <b>Investigators</b></span></a>
            <p class="muted-light">Check before you click. A phishing email checker that gives you a clear verdict and a confidence score.</p>
          </div>
          <div>
            <h4>Get the free Phishing Red Flags checklist</h4>
            <p class="muted-light small">Join our email list for the one-page checklist, real scam breakdowns, and subscriber discounts. Unsubscribe any time.</p>
            <form class="newsletter" id="newsletter-form">
              <label class="sr-only" for="nl-email">Email</label>
              <input id="nl-email" type="email" name="email" placeholder="you@example.com" required>
              <input type="text" name="_honey" class="sr-only" tabindex="-1" autocomplete="off">
              <button class="btn btn-amber" type="submit">Send it</button>
            </form>
            <p class="small nl-msg" id="nl-msg" aria-live="polite"></p>
          </div>
          <div>
            <h4>Explore</h4>
            <ul class="footer-links">
              <li><a href="${root}subscribe.html">Plans &amp; pricing</a></li>
              <li><a href="${root}checklist.html">Red Flags checklist</a></li>
              <li><a href="${root}blog.html">How to spot a phishing email</a></li>
              <li><a href="${root}index.html#contact">Contact us</a></li>
              <li><a href="${root}account.html">My account</a></li>
            </ul>
          </div>
        </div>
        <p class="fineprint">© ${new Date().getFullYear()} Inbox Investigators · A student venture by Olivia Emerson &amp; Nolan Clark ·
          Test-mode store for coursework: no real payments are processed.</p>
      </footer>`;
    const f = document.getElementById("newsletter-form");
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = document.getElementById("nl-msg");
      if (f.elements["_honey"].value) return;
      const email = f.elements["email"].value.trim();
      msg.textContent = "Sending…";
      const ok = await sendForm({
        _subject: "Inbox Investigators — newsletter sign-up",
        email, message: "Please add me to the Inbox Investigators email list (Red Flags checklist)."
      });
      msg.innerHTML = (ok ? "You're on the list! " : "Saved on this device. ") +
        `<a href="${root}checklist.html">Open your checklist</a> · use code <b>REDFLAGS10</b> for 10% off.`;
      f.reset();
    });
  }

  /* Sends a form to the team inbox through FormSubmit.co (works on static sites). */
  async function sendForm(fields) {
    try {
      const res = await fetch("https://formsubmit.co/ajax/" + encodeURIComponent(CFG.contactEmail), {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(Object.assign({ _template: "table", _captcha: "false" }, fields))
      });
      const data = await res.json().catch(() => ({}));
      return res.ok && String(data.success) !== "false";
    } catch (e) { return false; }
  }

  /* ---------------- advertising (side rails) ---------------- */
  const ADS = [
    { tag: "Free download", title: "Phishing Red Flags checklist", body: "One page. Ten warning signs. Print it, tape it by your screen.", cta: "Get the checklist", href: "checklist.html", style: "ad-amber", icon: "🚩" },
    { tag: "Students", title: "Save 20% every month", body: "Use code STUDENT20 at checkout on any plan.", cta: "See plans", href: "subscribe.html", style: "ad-navy", icon: "🎓" },
    { tag: "Sponsored · sample ad", title: "LockNest Passwords", body: "One strong password per site. Stop reusing the same one everywhere.", cta: "Learn more", href: "blog.html#passwords", style: "ad-teal", icon: "🔐" },
    { tag: "Family plan", title: "Protect 5 inboxes for $9.99", body: "Mom's bank alerts. Grandpa's 'package delivery'. One plan covers everyone.", cta: "Protect my family", href: "subscribe.html#plans", style: "ad-paper", icon: "🏠" },
    { tag: "Try it free", title: "7 days of full access", body: "No card needed for the demo. Just create an account.", cta: "Start my demo", href: "subscribe.html#demo", style: "ad-green", icon: "🔍" },
    { tag: "Sponsored · sample ad", title: "Campus Cyber Week", body: "Free workshops on scams, passwords and safe browsing. Open to all students.", cta: "Details", href: "blog.html", style: "ad-red", icon: "🛡️" },
    { tag: "Advertise with us", title: "Your ad here", body: "Reach students and families who care about staying safe online.", cta: "Contact us", href: "index.html#contact", style: "ad-outline", icon: "📣" }
  ];

  function adHtml(ad) {
    return `<a class="ad ${ad.style}" href="${root}${ad.href}">
      <span class="ad-tag">${ad.tag}</span>
      <span class="ad-icon" aria-hidden="true">${ad.icon}</span>
      <strong>${ad.title}</strong>
      <span class="ad-body">${ad.body}</span>
      <span class="ad-cta">${ad.cta} →</span>
    </a>`;
  }

  function renderAds() {
    const rails = document.querySelectorAll(".ad-rail");
    if (!rails.length) return;
    let offset = Math.floor(Math.random() * ADS.length);
    const fill = () => {
      rails.forEach((rail, i) => {
        const a = ADS[(offset + i * 2) % ADS.length];
        const b = ADS[(offset + i * 2 + 1) % ADS.length];
        rail.innerHTML = `<div class="rail-label">Advertisement</div>${adHtml(a)}${adHtml(b)}`;
      });
      const inline = document.getElementById("ad-inline");
      if (inline) inline.innerHTML = `<div class="rail-label">Advertisement</div>${adHtml(ADS[(offset + 4) % ADS.length])}`;
    };
    // mobile: ads go below the main content
    const main = document.querySelector(".layout main");
    if (main && !document.getElementById("ad-inline")) {
      const d = document.createElement("div");
      d.id = "ad-inline"; d.className = "ad-inline";
      main.appendChild(d);
    }
    fill();
    setInterval(() => { offset = (offset + 1) % ADS.length; fill(); }, 15000);
  }

  /* ---------------- toast + modal ---------------- */
  function toast(text, kind) {
    let box = document.getElementById("toasts");
    if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.appendChild(box); }
    const t = document.createElement("div");
    t.className = "toast " + (kind || "");
    t.textContent = text;
    box.appendChild(t);
    setTimeout(() => t.classList.add("show"), 10);
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, 4200);
  }

  function modal(html, opts) {
    opts = opts || {};
    const wrap = document.createElement("div");
    wrap.className = "modal-backdrop";
    wrap.innerHTML = `<div class="modal ${opts.cls || ""}" role="dialog" aria-modal="true">
        <button class="modal-x" aria-label="Close">×</button>${html}</div>`;
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("show"));
    const close = () => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 200); if (opts.onClose) opts.onClose(); };
    wrap.querySelector(".modal-x").addEventListener("click", close);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
    document.addEventListener("keydown", function esc(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", esc); } });
    return { el: wrap, close };
  }

  /* ---------------- Test Mode panel (for graders) ---------------- */
  function renderTestPanel() {
    const btn = document.createElement("button");
    btn.className = "test-fab";
    btn.innerHTML = "🧪 Test mode";
    btn.title = "Simulate time passing to test billing";
    document.body.appendChild(btn);
    btn.addEventListener("click", openTestPanel);
  }

  function openTestPanel() {
    const II = window.II;
    const u = II.currentUser();
    const info = II.accessInfo(u);
    const days = Math.round(II.clockOffset() / II.DAY * 10) / 10;
    const m = modal(`
      <h3>🧪 Test mode controls</h3>
      <p class="small">This store runs in test mode so graders can check every billing rule without waiting 30 days.</p>
      <div class="test-stat"><span>Simulated date</span><b>${II.fmtDateTime(II.now())}</b></div>
      <div class="test-stat"><span>Clock offset</span><b>${days >= 0 ? "+" : ""}${days} days</b></div>
      <div class="test-stat"><span>Signed in as</span><b>${u ? escapeHtml(u.email) : "nobody"}</b></div>
      <div class="test-stat"><span>Access</span><b class="${info.access ? "ok" : "bad"}">${info.label}</b></div>
      <div class="test-row">
        <button class="btn btn-sm" data-adv="1">+1 day</button>
        <button class="btn btn-sm" data-adv="7">+7 days</button>
        <button class="btn btn-sm" data-adv="30">+30 days</button>
        <button class="btn btn-sm btn-outline" data-reset-clock>Back to today</button>
      </div>
      ${u && u.sub && u.sub.status === "active" ? `
      <label class="check"><input type="checkbox" id="tm-fail" ${u.forceNextRenewalFail ? "checked" : ""}>
        Make the next renewal payment fail</label>` : ""}
      <div class="test-row">
        ${page === "subscribe" ? `<button class="btn btn-sm btn-amber" data-popup>Show inactivity pop-up now</button>` : ""}
        <button class="btn btn-sm btn-danger" data-wipe>Erase all test accounts</button>
      </div>
      <details class="small"><summary>Test card numbers</summary>
        <ul>${Object.entries(II.TEST_CARDS).map(([n, c]) =>
          `<li><code>${n.replace(/(\d{4})/g, "$1 ").trim()}</code> — ${c.label}</li>`).join("")}</ul>
        Any future expiry (e.g. 12/30) and any 3-digit CVC.</details>`, { cls: "modal-test" });
    const el = m.el;
    el.querySelectorAll("[data-adv]").forEach(b => b.addEventListener("click", () => {
      II.advanceClock(Number(b.dataset.adv)); location.reload();
    }));
    el.querySelector("[data-reset-clock]").addEventListener("click", () => { II.resetClock(); location.reload(); });
    const fail = el.querySelector("#tm-fail");
    if (fail) fail.addEventListener("change", () => { II.setForceFail(fail.checked); toast(fail.checked ? "Next renewal will fail." : "Next renewal will succeed."); });
    const pop = el.querySelector("[data-popup]");
    if (pop) pop.addEventListener("click", () => { m.close(); window.dispatchEvent(new Event("ii:show-safety-popup")); });
    el.querySelector("[data-wipe]").addEventListener("click", () => {
      if (confirm("Erase every test account, the simulated clock and your sign-in on this browser?")) { II.resetAll(); location.href = root + "index.html"; }
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------------- boot ---------------- */
  renderHeader();
  renderFooter();
  renderAds();
  if (CFG.testMode !== false) renderTestPanel();

  window.IIUI = { toast, modal, sendForm, escapeHtml, root, renderHeader, openTestPanel };
})();
