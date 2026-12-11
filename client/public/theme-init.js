// Applies the saved theme before first paint, so dark-mode users never see a white flash.
// An external file rather than an inline <script>, so the production Content-Security-Policy
// (script-src 'self') doesn't block it.
(function () {
  try {
    var theme = localStorage.getItem('bookloop-theme');
    if (theme === 'light' || theme === 'dark') document.documentElement.setAttribute('data-theme', theme);
  } catch {
    /* storage unavailable (private mode): fall back to the system setting */
  }
})();
