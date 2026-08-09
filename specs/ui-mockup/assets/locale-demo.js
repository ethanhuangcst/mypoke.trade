/**
 * Mock locale control: toggles 中 / 日 / EN pressed state only.
 * Page copy stays Simplified Chinese — no content rewrite in static mockups.
 */
(function () {
  var STORAGE_KEY = "mypoke.mock.locale";
  var menus = document.querySelectorAll("[data-locale-switch]");
  if (!menus.length) return;

  var allowed = { "zh-CN": true, ja: true, en: true };

  function currentLocale() {
    var saved = localStorage.getItem(STORAGE_KEY);
    if (saved && allowed[saved]) return saved;
    return "zh-CN";
  }

  function syncMenu(locale) {
    menus.forEach(function (root) {
      root.querySelectorAll("button[data-locale]").forEach(function (btn) {
        btn.setAttribute(
          "aria-pressed",
          btn.getAttribute("data-locale") === locale ? "true" : "false"
        );
      });
    });
  }

  menus.forEach(function (root) {
    root.querySelectorAll("button[data-locale]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var locale = btn.getAttribute("data-locale");
        if (!allowed[locale]) return;
        localStorage.setItem(STORAGE_KEY, locale);
        syncMenu(locale);
      });
    });
  });

  syncMenu(currentLocale());
})();
