(function () {
  var photo = document.querySelector(".card-panel-photo");
  var img = document.querySelector('[data-role="preview-img"]');
  var input = document.getElementById("input-photo");
  var btnReset = document.getElementById("btn-reset");
  var btnDemo = document.getElementById("btn-demo-upload");
  var notice = document.getElementById("ai-condition-notice");
  var badge = document.getElementById("ai-suggest-badge");
  var loading = document.getElementById("cond-loading");
  var valuation = document.getElementById("valuation-status");
  var officialSrc = "https://assets.tcgdex.net/en/base/base1/4/high.webp";
  var objectUrl = null;
  var suggestTimer = null;
  if (!photo || !img) return;

  function selectCondition(code, fromAi) {
    document.querySelectorAll(".own-cond-row").forEach(function (b) {
      if (b.getAttribute("data-code") === code) {
        b.setAttribute("data-selected", "true");
      } else {
        b.removeAttribute("data-selected");
      }
    });
    if (badge) {
      if (fromAi) badge.removeAttribute("hidden");
      else badge.setAttribute("hidden", "");
    }
  }

  function showUploadNotice() {
    if (!notice) return;
    notice.removeAttribute("hidden");
  }

  function hideUploadNotice() {
    if (!notice) return;
    notice.setAttribute("hidden", "");
    if (badge) badge.setAttribute("hidden", "");
    if (loading) loading.setAttribute("hidden", "");
  }

  function runAiSuggestDemo() {
    if (suggestTimer) clearTimeout(suggestTimer);
    if (loading) loading.removeAttribute("hidden");
    if (badge) badge.setAttribute("hidden", "");
    if (valuation) {
      valuation.innerHTML =
        "<strong>正在甄别品相…</strong> 随后估算参考价值 · 非官方";
    }
    suggestTimer = setTimeout(function () {
      if (loading) loading.setAttribute("hidden", "");
      // Demo: suggest LP after “upload”
      selectCondition("lightly_played", true);
      if (valuation) {
        valuation.innerHTML =
          "<strong>参考估值约 USD 340.00</strong> · 基于你确认的品相 · 非官方估价";
      }
    }, 900);
  }

  function setOfficial() {
    if (suggestTimer) clearTimeout(suggestTimer);
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    photo.setAttribute("data-photo-state", "official");
    img.src = officialSrc;
    img.alt = "喷火龙官方图鉴";
    if (btnReset) btnReset.disabled = true;
    if (input) input.value = "";
    hideUploadNotice();
    document.querySelectorAll(".own-cond-row").forEach(function (b) {
      b.removeAttribute("data-selected");
    });
    if (valuation) {
      valuation.innerHTML = "<strong>选择品相后开始估算</strong> · 非官方估价";
    }
  }

  function setCustomFromFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    photo.setAttribute("data-photo-state", "custom");
    img.src = objectUrl;
    img.alt = "自定义卡片照片";
    if (btnReset) btnReset.disabled = false;
    showUploadNotice();
    runAiSuggestDemo();
  }

  function setCustomDemo() {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    photo.setAttribute("data-photo-state", "custom");
    // Solid placeholder so demo works offline
    img.src =
      "data:image/svg+xml," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="336" viewBox="0 0 240 336">' +
          '<rect width="240" height="336" rx="12" fill="#ffe8a3"/>' +
          '<rect x="16" y="16" width="208" height="304" rx="8" fill="#fff8e0" stroke="#003A70" stroke-width="3"/>' +
          '<text x="120" y="160" text-anchor="middle" font-family="system-ui,sans-serif" font-size="18" font-weight="700" fill="#003A70">我的卡片照片</text>' +
          '<text x="120" y="190" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" fill="#5a6b7d">演示上传 · 非官方图</text>' +
          "</svg>"
      );
    img.alt = "自定义卡片照片（演示）";
    if (btnReset) btnReset.disabled = false;
    showUploadNotice();
    runAiSuggestDemo();
  }

  if (input) {
    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      if (file) setCustomFromFile(file);
    });
  }
  if (btnReset) {
    btnReset.addEventListener("click", setOfficial);
  }
  if (btnDemo) {
    btnDemo.addEventListener("click", setCustomDemo);
  }

  document.querySelectorAll(".own-cond-row").forEach(function (btn) {
    btn.addEventListener("click", function () {
      selectCondition(btn.getAttribute("data-code"), false);
      if (valuation && photo.getAttribute("data-photo-state") === "custom") {
        valuation.innerHTML =
          "<strong>参考估值将按你修改后的品相更新</strong> · 非官方估价";
      }
    });
  });

  // Deep-link: 06-own-condition.html?demo=upload
  if (/[?&]demo=upload\b/.test(location.search)) {
    setCustomDemo();
  }
})();
