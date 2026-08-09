/** Shared helpers for static mockup pages */
(function () {
  var params = new URLSearchParams(location.search);
  var flow = params.get("flow");
  var isPrevious = flow === "previous";
  var isWant = flow === "want";
  var returnTo = params.get("return") || "05-print-detail.html";

  function firework(container, extraColors) {
    if (!container) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var colors = ["#FFCB05", "#3D7DCA", "#EE1515", "#FFFFFF", "#3DDC84", "#FF6B9D"].concat(
      extraColors || []
    );
    for (var i = 0; i < 28; i++) {
      var el = document.createElement("span");
      el.className = "fw";
      var angle = (Math.PI * 2 * i) / 28;
      var dist = 80 + Math.random() * 120;
      el.style.setProperty("--dx", Math.cos(angle) * dist + "px");
      el.style.setProperty("--dy", Math.sin(angle) * dist + "px");
      el.style.left = "50%";
      el.style.top = "42%";
      el.style.background = colors[i % colors.length];
      el.style.animationDelay = Math.random() * 0.15 + "s";
      container.appendChild(el);
    }
  }

  var extras = [];
  if (isPrevious) extras = ["#8B7CFF", "#EBE6FF"];
  if (isWant) extras = ["#FF6B9D", "#FFE0EC"];

  document.querySelectorAll("[data-fireworks]").forEach(function (node) {
    firework(node, extras);
  });

  var card = document.getElementById("success-card");
  var owned = document.getElementById("success-owned");
  var previous = document.getElementById("success-previous");
  var want = document.getElementById("success-want");
  var returnOwned = document.getElementById("btn-return-owned");
  var returnPrevious = document.getElementById("btn-return-detail");
  var returnWant = document.getElementById("btn-return-want");

  if (!card || !owned) return;

  function show(block) {
    owned.hidden = block !== owned;
    if (previous) previous.hidden = block !== previous;
    if (want) want.hidden = block !== want;
  }

  if (isPrevious && previous) {
    show(previous);
    card.classList.add("success-msg--history");
    if (returnPrevious) returnPrevious.href = returnTo;
    return;
  }

  if (isWant && want) {
    show(want);
    card.classList.add("success-msg--wish");
    if (returnWant) returnWant.href = returnTo;
    return;
  }

  show(owned);
  if (returnOwned) returnOwned.href = returnTo;
})();
