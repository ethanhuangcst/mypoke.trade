(function () {
  var panel = document.querySelector("[data-print-translate]");
  if (!panel) return;

  var title = document.getElementById("print-title");
  var flavor = document.querySelector("[data-card-flavor]");
  var setEl = document.querySelector("[data-card-set]");

  var EN = {
    title: "Official card · Charizard",
    flavor:
      "Spits fire that is hot enough to melt boulders. Known to unintentionally cause forest fires.",
    set: "Base Set",
  };

  var ZH = {
    title: "官方卡片 · 喷火龙",
    flavor:
      "喷出的火焰足以熔化岩石。据说偶尔会不小心引发森林火灾。",
    set: "基础系列",
  };

  var JA = {
    title: "公式カード · リザードン",
    flavor:
      "岩を溶かすほど熱い炎を吐く。うっかり山火事を起こすこともあるという。",
    set: "基本セット",
  };

  var ui = {
    "zh-CN": {
      translating: "正在翻译…",
      kSet: "系列",
      kNo: "编号",
      kLang: "语言",
      kType: "类型",
      kPrice: "市价",
      kTrend: "趋势",
      kUpdated: "更新",
      owned: "已有",
      history: "有过",
      wish: "想要",
    },
    ja: {
      translating: "翻訳中…",
      kSet: "セット",
      kNo: "番号",
      kLang: "言語",
      kType: "タイプ",
      kPrice: "相場",
      kTrend: "推移",
      kUpdated: "更新",
      owned: "所持",
      history: "以前の所持",
      wish: "ほしい",
    },
    en: {
      translating: "Loading…",
      kSet: "Set",
      kNo: "No.",
      kLang: "Lang",
      kType: "Type",
      kPrice: "Market",
      kTrend: "Trend",
      kUpdated: "Updated",
      owned: "Owned",
      history: "Previously",
      wish: "Want",
    },
  };

  function packFor(locale) {
    if (locale === "ja") return JA;
    if (locale === "en") return EN;
    return ZH;
  }

  function applyLocale(locale) {
    var u = ui[locale] || ui["zh-CN"];
    var pack = packFor(locale);
    var needsTranslate = locale !== "en";

    document.querySelectorAll("[data-print-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-print-i18n");
      if (u[key] != null) el.textContent = u[key];
    });

    if (needsTranslate && flavor) {
      flavor.textContent = u.translating;
      flavor.style.opacity = "0.55";
      window.setTimeout(function () {
        if (title) title.textContent = pack.title;
        flavor.textContent = pack.flavor;
        flavor.style.opacity = "1";
        if (setEl) setEl.textContent = pack.set;
      }, 480);
    } else {
      if (title) title.textContent = pack.title;
      if (flavor) {
        flavor.textContent = pack.flavor;
        flavor.style.opacity = "1";
      }
      if (setEl) setEl.textContent = pack.set;
    }
  }

  document.addEventListener("mypoke:locale", function (e) {
    applyLocale(e.detail.locale);
  });

  applyLocale(localStorage.getItem("mypoke.mock.locale") || "zh-CN");
})();
