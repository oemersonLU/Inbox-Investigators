/* =========================================================
   Inbox Investigators — accounts, billing and access engine
   ---------------------------------------------------------
   This runs entirely in the visitor's browser (localStorage),
   so the site works on free GitHub Pages with no server.
   It is a TEST-MODE store: no real money moves and only
   published test card numbers are accepted.

   Rules enforced here:
   - Purchases and the demo require a signed-in account.
   - Subscriptions auto-bill every 30 days (billingCycleDays).
   - The 7-day demo can be used ONCE per account and cuts off
     access when its end date passes.
   - If a subscriber cancels, or a renewal payment fails,
     access ends at the end of the current cycle.
   - If the renewal payment succeeds, the subscription
     continues and the end date moves forward 30 days.
   ========================================================= */
(function () {
  "use strict";
  const CFG = window.II_CONFIG;
  const DB_KEY = "ii_db_v1";
  const SESSION_KEY = "ii_session_v1";
  const CLOCK_KEY = "ii_clock_offset_ms";
  const DAY = 24 * 60 * 60 * 1000;

  /* ---------- storage helpers (wrapped: storage can throw) ---------- */
  function lsGet(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  function lsSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function lsDel(key) { try { localStorage.removeItem(key); } catch (e) {} }

  /* ---------- simulated clock (lets graders "fast-forward") ---------- */
  function clockOffset() { return Number(lsGet(CLOCK_KEY, 0)) || 0; }
  function now() { return Date.now() + clockOffset(); }
  function advanceClock(days) { lsSet(CLOCK_KEY, clockOffset() + days * DAY); }
  function resetClock() { lsDel(CLOCK_KEY); }

  /* ---------- database ---------- */
  function load() { return lsGet(DB_KEY, { users: {} }); }
  function save(db) { lsSet(DB_KEY, db); }
  function key(email) { return String(email || "").trim().toLowerCase(); }

  function getUser(email) { return load().users[key(email)] || null; }
  function putUser(user) {
    const db = load();
    db.users[key(user.email)] = user;
    save(db);
  }

  /* ---------- password hashing ---------- */
  function randomHex(n) {
    const a = new Uint8Array(n);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.from(a, b => b.toString(16).padStart(2, "0")).join("");
  }
  async function hashPassword(password, salt) {
    const data = new TextEncoder().encode(salt + ":" + password);
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, "0")).join("");
    }
    // Fallback for very old browsers / file:// in some setups
    let h = 2166136261;
    for (const b of data) { h ^= b; h = Math.imul(h, 16777619); }
    return "fnv" + (h >>> 0).toString(16);
  }

  /* ---------- session ---------- */
  function currentUser() {
    const email = lsGet(SESSION_KEY, null);
    if (!email) return null;
    const u = getUser(email);
    if (!u) { lsDel(SESSION_KEY); return null; }
    return runBilling(u);
  }
  function isSignedIn() { return !!currentUser(); }

  async function register({ name, email, password, newsletter }) {
    email = key(email);
    if (!name || name.trim().length < 2) throw new Error("Please enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Please enter a valid email address.");
    if (!password || password.length < 8) throw new Error("Password must be at least 8 characters.");
    if (getUser(email)) throw new Error("An account with that email already exists. Try signing in.");
    const salt = randomHex(16);
    const user = {
      email, name: name.trim(), salt,
      hash: await hashPassword(password, salt),
      createdAt: now(),
      newsletter: !!newsletter,
      ref: lsGet("ii_ref", null),
      demoUsed: false, demo: null,
      sub: null, card: null, invoices: [],
      forceNextRenewalFail: false
    };
    putUser(user);
    lsSet(SESSION_KEY, email);
    return user;
  }

  async function signIn(email, password) {
    const u = getUser(email);
    if (!u) throw new Error("No account found for that email.");
    const h = await hashPassword(password, u.salt);
    if (h !== u.hash) throw new Error("Incorrect password.");
    lsSet(SESSION_KEY, u.email);
    return runBilling(u);
  }
  function signOut() { lsDel(SESSION_KEY); }

  /* ---------- money ---------- */
  function planById(id) { return CFG.plans.find(p => p.id === id) || null; }
  function promoFor(code) {
    if (!code) return null;
    const c = String(code).trim().toUpperCase();
    return CFG.promoCodes[c] ? Object.assign({ code: c }, CFG.promoCodes[c]) : null;
  }
  function priceFor(planId, promoCode) {
    const p = planById(planId);
    if (!p) return 0;
    const promo = promoFor(promoCode);
    const amt = promo ? p.price * (1 - promo.percent / 100) : p.price;
    return Math.round(amt * 100) / 100;
  }
  function money(n) { return "$" + Number(n).toFixed(2); }

  /* ---------- test cards (only these are accepted) ---------- */
  const TEST_CARDS = {
    "4242424242424242": { brand: "Visa", behavior: "ok", label: "Always succeeds" },
    "5555555555554444": { brand: "Mastercard", behavior: "ok", label: "Always succeeds" },
    "4000000000000341": { brand: "Visa", behavior: "fail_renewal", label: "First payment works, renewals fail" },
    "4000000000000002": { brand: "Visa", behavior: "decline", label: "Declined at checkout" }
  };

  function validateCard({ number, exp, cvc, holder }) {
    const digits = String(number || "").replace(/\D/g, "");
    if (!holder || holder.trim().length < 2) throw new Error("Enter the name on the card.");
    const card = TEST_CARDS[digits];
    if (!card) throw new Error("This is a test-mode store. Please use one of the test card numbers shown — never a real card.");
    const m = String(exp || "").match(/^\s*(\d{1,2})\s*\/\s*(\d{2})\s*$/);
    if (!m) throw new Error("Enter the expiry date as MM/YY.");
    const mm = Number(m[1]), yy = 2000 + Number(m[2]);
    if (mm < 1 || mm > 12) throw new Error("Expiry month must be 01–12.");
    const expEnd = new Date(yy, mm, 1).getTime(); // first day after expiry month
    if (expEnd <= now()) throw new Error("That card has expired.");
    if (!/^\d{3,4}$/.test(String(cvc || "").trim())) throw new Error("Enter a 3 or 4 digit security code.");
    if (card.behavior === "decline") throw new Error("Your card was declined. Try a different card.");
    // Store only safe details — never the full number or CVC.
    return { brand: card.brand, last4: digits.slice(-4), exp: String(exp).trim(), behavior: card.behavior, holder: holder.trim() };
  }

  /* ---------- billing engine ---------- */
  function addInvoice(u, { amount, status, description, at }) {
    u.invoices = u.invoices || [];
    u.invoices.unshift({
      id: "INV-" + randomHex(4).toUpperCase(),
      at: at || now(), amount, status, description,
      card: u.card ? u.card.brand + " •••• " + u.card.last4 : "—"
    });
  }

  /* Called every time a page loads: processes any renewals that
     have come due since the last visit. */
  function runBilling(u) {
    if (!u) return u;
    let changed = false;
    const t = now();
    const s = u.sub;
    if (s && s.status === "active") {
      let guard = 0;
      while (t >= s.currentPeriodEnd && guard++ < 120) {
        changed = true;
        if (s.cancelAtPeriodEnd) {
          s.status = "canceled";
          s.endedAt = s.currentPeriodEnd;
          s.endReason = "You canceled. Access ended at the end of the paid cycle.";
          break;
        }
        const amount = priceFor(s.plan, s.promo);
        const willFail = !u.card || u.card.behavior === "fail_renewal" || u.forceNextRenewalFail;
        if (willFail) {
          addInvoice(u, { amount, status: "failed", description: planById(s.plan).name + " renewal — payment failed", at: s.currentPeriodEnd });
          u.forceNextRenewalFail = false;
          s.status = "past_due";
          s.endedAt = s.currentPeriodEnd;
          s.endReason = "Your renewal payment failed. Access ended at the end of the cycle.";
          break;
        }
        addInvoice(u, { amount, status: "paid", description: planById(s.plan).name + " renewal (30 days)", at: s.currentPeriodEnd });
        s.currentPeriodStart = s.currentPeriodEnd;
        s.currentPeriodEnd = s.currentPeriodEnd + CFG.billingCycleDays * DAY;
        s.renewals = (s.renewals || 0) + 1;
      }
    }
    if (u.demo && !u.demo.ended && t >= u.demo.end) {
      u.demo.ended = true;
      changed = true;
    }
    if (changed) putUser(u);
    return u;
  }

  function subActive(u) { return !!(u && u.sub && u.sub.status === "active" && now() < u.sub.currentPeriodEnd); }
  function demoActive(u) { return !!(u && u.demo && now() < u.demo.end); }
  function hasAccess(u) { return subActive(u) || demoActive(u); }

  function accessInfo(u) {
    if (!u) return { access: false, kind: "none", label: "Not signed in" };
    if (subActive(u)) return { access: true, kind: "subscription", until: u.sub.currentPeriodEnd,
      label: u.sub.cancelAtPeriodEnd ? "Subscribed — ends " + fmtDate(u.sub.currentPeriodEnd) : "Subscribed — renews " + fmtDate(u.sub.currentPeriodEnd) };
    if (demoActive(u)) return { access: true, kind: "demo", until: u.demo.end, label: "Free demo — ends " + fmtDate(u.demo.end) };
    if (u.sub && u.sub.status === "past_due") return { access: false, kind: "past_due", label: "Payment failed — access ended" };
    if (u.sub && u.sub.status === "canceled") return { access: false, kind: "canceled", label: "Subscription ended" };
    if (u.demo) return { access: false, kind: "demo_ended", label: "Demo ended" };
    return { access: false, kind: "none", label: "No active plan" };
  }

  function startDemo() {
    const u = currentUser();
    if (!u) throw new Error("Please sign in or create an account first.");
    if (subActive(u)) throw new Error("You already have an active subscription.");
    if (u.demoUsed) throw new Error("The free 7-day demo can only be used once per account. Subscribe to keep using Inbox Investigator.");
    u.demoUsed = true;
    u.demo = { start: now(), end: now() + CFG.demoDays * DAY, ended: false };
    addInvoice(u, { amount: 0, status: "paid", description: "Free 7-day full-access demo" });
    putUser(u);
    return u;
  }

  function subscribe({ planId, promoCode, card, newsletter }) {
    const u = currentUser();
    if (!u) throw new Error("Please sign in or create an account first.");
    if (subActive(u)) throw new Error("You already have an active subscription.");
    const plan = planById(planId);
    if (!plan) throw new Error("Choose a plan.");
    const safeCard = validateCard(card); // throws on decline/invalid
    const promo = promoFor(promoCode);
    if (promoCode && !promo) throw new Error("That promo code isn't valid.");
    u.card = safeCard;
    if (newsletter) u.newsletter = true;
    const t = now();
    u.sub = {
      plan: plan.id, promo: promo ? promo.code : null,
      status: "active", startedAt: t,
      currentPeriodStart: t, currentPeriodEnd: t + CFG.billingCycleDays * DAY,
      cancelAtPeriodEnd: false, renewals: 0, ref: u.ref || null
    };
    // A demo in progress is replaced by the paid plan.
    if (u.demo && !u.demo.ended) { u.demo.end = t; u.demo.ended = true; }
    addInvoice(u, { amount: priceFor(plan.id, u.sub.promo), status: "paid", description: plan.name + " plan — first 30 days" + (promo ? " (" + promo.code + ")" : "") });
    putUser(u);
    return u;
  }

  function cancelSubscription() {
    const u = currentUser();
    if (!subActive(u)) throw new Error("No active subscription to cancel.");
    u.sub.cancelAtPeriodEnd = true;
    u.sub.canceledAt = now();
    putUser(u); return u;
  }
  function resumeSubscription() {
    const u = currentUser();
    if (!subActive(u)) throw new Error("No active subscription.");
    u.sub.cancelAtPeriodEnd = false;
    putUser(u); return u;
  }
  function updateCard(card) {
    const u = currentUser();
    if (!u) throw new Error("Please sign in.");
    u.card = validateCard(card);
    putUser(u); return u;
  }
  function setForceFail(flag) {
    const u = currentUser(); if (!u) return null;
    u.forceNextRenewalFail = !!flag; putUser(u); return u;
  }

  /* ---------- access pass for a separately hosted app ----------
     Creates a signed, short-lived pass: who the user is, what kind
     of access they have, and when it ends (in real-world time, so
     Test mode fast-forwarding still works on the app side). */
  function b64url(bytes) {
    let s = "";
    bytes.forEach(b => { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  async function makeAccessPass(u) {
    const info = accessInfo(u);
    if (!info.access) throw new Error("No active access.");
    const payload = {
      e: u.email, n: u.name, k: info.kind,
      u: Math.floor(info.until - clockOffset()),   // access end, real time (ms)
      i: Date.now(),                               // issued at, real time (ms)
      r: CFG.testMode ? 60 : 3600                  // app re-checks with the store after this many seconds
    };
    const body = b64url(new TextEncoder().encode(JSON.stringify(payload)));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(CFG.appHandoffSecret),
      { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
    return body + "." + b64url(sig);
  }

  function resetAll() { lsDel(DB_KEY); lsDel(SESSION_KEY); lsDel(CLOCK_KEY); lsDel("ii_ref"); }

  /* ---------- formatting ---------- */
  function fmtDate(ms) {
    return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }
  function fmtDateTime(ms) {
    return new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  }

  /* Remember affiliate referral codes like ?ref=TECHTIPS */
  try {
    const ref = new URLSearchParams(location.search).get("ref");
    if (ref && CFG.affiliates[ref.toUpperCase()]) lsSet("ii_ref", ref.toUpperCase());
  } catch (e) {}

  window.II = {
    DAY, now, advanceClock, resetClock, clockOffset,
    currentUser, isSignedIn, register, signIn, signOut,
    planById, priceFor, promoFor, money, TEST_CARDS,
    runBilling, hasAccess, subActive, demoActive, accessInfo,
    makeAccessPass, startDemo, subscribe, cancelSubscription, resumeSubscription, updateCard, setForceFail,
    resetAll, fmtDate, fmtDateTime
  };
})();
