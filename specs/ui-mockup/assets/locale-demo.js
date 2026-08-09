(function () {
  var STORAGE_KEY = "mypoke.mock.locale";
  var menus = document.querySelectorAll("[data-locale-switch]");
  if (!menus.length) return;

  var catalogs = {
    "zh-CN": {
      navCatalog: "官方全集",
      navBinder: "我的卡册",
      navWant: "想要的卡",
      navAccount: "用户管理",
      hello: "你好，小明",
      logout: "退出",
      hero: "找卡、收卡，像翻自己的图鉴。",
      searchPh: "搜卡名、系列代码或卡号",
      search: "搜索",
      uploadFind: "上传照片找卡",
      filterAll: "全部系列",
      filterRarity: "稀有度",
      filterPrint: "印刷 · EN",
      owned: "已有",
      history: "有过",
      wish: "想要",
    },
    ja: {
      navCatalog: "公式図鑑",
      navBinder: "マイカード",
      navWant: "ほしいカード",
      navAccount: "アカウント",
      hello: "こんにちは、明さん",
      logout: "ログアウト",
      hero: "カードを探して、集めて。自分の図鑑みたいに。",
      searchPh: "名前・セット・番号で検索",
      search: "検索",
      uploadFind: "写真で探す",
      filterAll: "すべてのセット",
      filterRarity: "レアリティ",
      filterPrint: "印刷 · EN",
      owned: "所持",
      history: "以前の所持",
      wish: "ほしい",
    },
    en: {
      navCatalog: "Official catalog",
      navBinder: "My binder",
      navWant: "Want list",
      navAccount: "Account",
      hello: "Hello, Ming",
      logout: "Log out",
      hero: "Find cards, keep them — like your own Pokédex.",
      searchPh: "Search name, set code, or number",
      search: "Search",
      uploadFind: "Find by photo",
      filterAll: "All sets",
      filterRarity: "Rarity",
      filterPrint: "Print · EN",
      owned: "Owned",
      history: "Previously",
      wish: "Want",
    },
  };

  function currentLocale() {
    var saved = localStorage.getItem(STORAGE_KEY);
    if (saved && catalogs[saved]) return saved;
    return "zh-CN";
  }

  function syncMenu(locale) {
    menus.forEach(function (root) {
      root.setAttribute(
        "aria-label",
        locale === "ja"
          ? "言語"
          : locale === "en"
            ? "Language"
            : "界面语言"
      );
      root.querySelectorAll("button[data-locale]").forEach(function (btn) {
        btn.setAttribute(
          "aria-pressed",
          btn.getAttribute("data-locale") === locale ? "true" : "false"
        );
      });
    });
  }

  function applyChrome(locale) {
    var c = catalogs[locale] || catalogs["zh-CN"];
    document.documentElement.lang = locale === "zh-CN" ? "zh-CN" : locale;
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      if (c[key] != null) el.textContent = c[key];
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-placeholder");
      if (c[key] != null) el.setAttribute("placeholder", c[key]);
    });
    syncMenu(locale);
    document.dispatchEvent(
      new CustomEvent("mypoke:locale", { detail: { locale: locale } })
    );
  }

  menus.forEach(function (root) {
    root.querySelectorAll("button[data-locale]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var locale = btn.getAttribute("data-locale");
        localStorage.setItem(STORAGE_KEY, locale);
        applyChrome(locale);
      });
    });
  });

  applyChrome(currentLocale());
})();
