/* =========================================================
   Inbox Investigator — access guard
   Add these three lines to the <head> of every page of the
   Inbox Investigator program (adjust the paths):

     <script src="../js/config.js"></script>
     <script src="../js/store.js"></script>
     <script src="../js/guard.js" data-root="../"></script>

   data-root = path (or full https:// link) to the storefront.
   Works when the program is on the same GitHub Pages address
   (https://YOUR-USERNAME.github.io/...) as this storefront.

   Visitors who aren't signed in, or whose demo/subscription
   has ended, are sent away. It re-checks every 30 seconds,
   so access is cut off the moment an end date passes.
   ========================================================= */
(function () {
  "use strict";
  const me = document.currentScript;
  const root = (me && me.dataset.root) || "../";
  document.documentElement.style.visibility = "hidden";

  function check() {
    const u = window.II.currentUser();
    if (!u) { location.replace(root + "login.html?next=launch.html"); return false; }
    if (!window.II.hasAccess(u)) { location.replace(root + "account.html?expired=1"); return false; }
    return true;
  }

  if (check()) document.documentElement.style.visibility = "";
  setInterval(check, 30000);
  window.addEventListener("storage", check);       // e.g. signed out in another tab
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });

  // Small status bar so users can see their access and get back to their account
  window.addEventListener("DOMContentLoaded", function () {
    const u = window.II.currentUser();
    if (!u) return;
    const info = window.II.accessInfo(u);
    const bar = document.createElement("div");
    bar.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:9999;background:#0f1b2d;color:#fff;font:600 13px system-ui,sans-serif;padding:8px 12px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.25);border:2px solid #f2a516";
    bar.innerHTML = '🔍 ' + info.label + ' · <a href="' + root + 'account.html" style="color:#f2a516">My account</a>';
    document.body.appendChild(bar);
  });
})();
