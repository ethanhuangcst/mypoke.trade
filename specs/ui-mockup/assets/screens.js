/** Shared helpers for static mockup pages */
(function () {
  var params = new URLSearchParams(location.search);
  var flow = params.get("flow");
  var isPrevious = flow === "previous";

  function firework(container, extraColors) {
    if (!container) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const colors = ["#FFCB05", "#3D7DCA", "#EE1515", "#FFFFFF", "#3DDC84", "#FF6B9D"].concat(
      extraColors || []
    );
    for (let i = 0; i < 28; i++) {
      const el = document.createElement("span");
      el.className = "fw";
      const angle = (Math.PI * 2 * i) / 28;
      const dist = 80 + Math.random() * 120;
      el.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
      el.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
      el.style.left = "50%";
      el.style.top = "42%";
      el.style.background = colors[i % colors.length];
      el.style.animationDelay = `${Math.random() * 0.15}s`;
      container.appendChild(el);
    }
  }

  document.querySelectorAll("[data-fireworks]").forEach(function (node) {
    firework(node, isPrevious ? ["#8B7CFF", "#EBE6FF"] : []);
  });

  var card = document.getElementById("success-card");
  var owned = document.getElementById("success-owned");
  var previous = document.getElementById("success-previous");
  var labelTitle = document.getElementById("screen-label-title");
  var labelDesc = document.getElementById("screen-label-desc");
  var returnLink = document.getElementById("btn-return-detail");

  if (isPrevious && card && previous && owned) {
    owned.hidden = true;
    previous.hidden = false;
    card.classList.add("success-msg--history");

    if (labelTitle) labelTitle.textContent = "保存成功 · 有过的卡";
    if (labelDesc) labelDesc.textContent = "返回官方卡片详情 · 或去有过的卡 Tab";

    var returnTo = params.get("return") || "05-print-detail.html";
    if (returnLink) returnLink.href = returnTo;
  }
})();
