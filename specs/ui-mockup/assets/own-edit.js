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
  var valuationText = valuation
    ? valuation.querySelector(".card-panel-valuation-text")
    : null;
  var valuationProgress = document.getElementById("valuation-progress");
  var ledgerValue = document.getElementById("ledger-condition-value");
  var ownSave = document.getElementById("own-save");
  var officialSrc = "https://assets.tcgdex.net/en/base/base1/4/high.webp";
  var objectUrl = null;
  var suggestTimer = null;
  var valuateTimer = null;
  if (!photo || !img) return;

  function setSaveDisabled(disabled) {
    if (!ownSave) return;
    if (disabled) {
      ownSave.setAttribute("aria-disabled", "true");
      ownSave.classList.add("is-disabled");
    } else {
      ownSave.setAttribute("aria-disabled", "false");
      ownSave.classList.remove("is-disabled");
    }
  }

  function setStatusVisible(on) {
    if (!valuation) return;
    if (on) valuation.removeAttribute("hidden");
    else valuation.setAttribute("hidden", "");
  }

  function setValuationProgress(on) {
    if (!valuationProgress) return;
    if (on) {
      valuationProgress.removeAttribute("hidden");
      valuationProgress.setAttribute("aria-hidden", "false");
    } else {
      valuationProgress.setAttribute("hidden", "");
      valuationProgress.setAttribute("aria-hidden", "true");
    }
  }

  function setStatusHtml(html) {
    if (valuationText) valuationText.innerHTML = html;
  }

  function setLedgerEmpty() {
    if (!ledgerValue) return;
    ledgerValue.textContent = "—";
    ledgerValue.classList.add("is-empty");
  }

  function setLedgerAmount(text) {
    if (!ledgerValue) return;
    ledgerValue.classList.remove("is-empty");
    ledgerValue.innerHTML =
      '<span class="card-panel-price-amount">' +
      text +
      "</span>" +
      '<span class="price-ai-mark" title="非官方参考估价">AI</span>';
  }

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

  function runValuateDemo() {
    if (valuateTimer) clearTimeout(valuateTimer);
    setLedgerEmpty();
    setStatusVisible(true);
    setStatusHtml("<strong>正在估算参考价…</strong>");
    setValuationProgress(true);
    setSaveDisabled(true);
    valuateTimer = setTimeout(function () {
      setValuationProgress(false);
      setStatusVisible(false);
      setSaveDisabled(false);
      setLedgerAmount("USD 340.00");
    }, 1400);
  }

  function runAiSuggestDemo() {
    if (suggestTimer) clearTimeout(suggestTimer);
    if (loading) loading.removeAttribute("hidden");
    if (badge) badge.setAttribute("hidden", "");
    setLedgerEmpty();
    setStatusVisible(true);
    setStatusHtml("<strong>正在甄别品相…</strong>");
    setValuationProgress(true);
    setSaveDisabled(true);
    suggestTimer = setTimeout(function () {
      if (loading) loading.setAttribute("hidden", "");
      selectCondition("lightly_played", true);
      runValuateDemo();
    }, 900);
  }

  function setOfficial() {
    if (suggestTimer) clearTimeout(suggestTimer);
    if (valuateTimer) clearTimeout(valuateTimer);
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
    setValuationProgress(false);
    setStatusVisible(false);
    setLedgerEmpty();
    setSaveDisabled(true);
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
      runValuateDemo();
    });
  });

  if (ownSave) {
    ownSave.addEventListener("click", function (e) {
      if (ownSave.getAttribute("aria-disabled") === "true") {
        e.preventDefault();
      }
    });
  }

  setSaveDisabled(true);
  setStatusVisible(false);

  if (/[?&]demo=upload\b/.test(location.search)) {
    setCustomDemo();
  }
})();
