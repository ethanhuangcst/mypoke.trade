/**
 * Card detail image lightbox (mockup).
 * Click .card-panel-photo (or [data-lightbox-trigger]) to open large image;
 * close via top-right button, backdrop click, or Escape.
 * Open on load with ?zoom=1 for demo.
 */
(function () {
  function ensureLightbox() {
    let root = document.getElementById("image-lightbox");
    if (root) return root;

    root = document.createElement("div");
    root.id = "image-lightbox";
    root.className = "image-lightbox";
    root.hidden = true;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "卡片大图");
    root.innerHTML =
      '<button type="button" class="image-lightbox__close" data-lightbox-close>关闭</button>' +
      '<figure class="image-lightbox__figure"><img alt="" data-lightbox-img /></figure>';
    document.body.appendChild(root);

    root.addEventListener("click", function (e) {
      if (e.target === root || e.target.closest("[data-lightbox-close]")) {
        closeLightbox();
      }
    });

    return root;
  }

  function openLightbox(src, alt) {
    const root = ensureLightbox();
    const img = root.querySelector("[data-lightbox-img]");
    img.src = src;
    img.alt = alt || "卡片大图";
    root.hidden = false;
    document.documentElement.style.overflow = "hidden";
    const closeBtn = root.querySelector("[data-lightbox-close]");
    if (closeBtn) closeBtn.focus();
  }

  function closeLightbox() {
    const root = document.getElementById("image-lightbox");
    if (!root || root.hidden) return;
    root.hidden = true;
    document.documentElement.style.overflow = "";
    const img = root.querySelector("[data-lightbox-img]");
    if (img) img.removeAttribute("src");
  }

  function bindTriggers() {
    document.querySelectorAll(".card-panel-photo, [data-lightbox-trigger]").forEach(function (el) {
      if (el.dataset.lightboxBound === "1") return;
      el.dataset.lightboxBound = "1";
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
      if (!el.hasAttribute("role")) el.setAttribute("role", "button");
      if (!el.hasAttribute("aria-label")) {
        el.setAttribute("aria-label", "查看大图");
      }

      function activate() {
        const img = el.querySelector("img") || (el.tagName === "IMG" ? el : null);
        if (!img || !img.src) return;
        openLightbox(img.currentSrc || img.src, img.alt);
      }

      el.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        activate();
      });
      el.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      });
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeLightbox();
  });

  function init() {
    ensureLightbox();
    bindTriggers();
    const params = new URLSearchParams(window.location.search);
    if (params.get("zoom") === "1") {
      const photo = document.querySelector(".card-panel-photo img");
      if (photo) openLightbox(photo.currentSrc || photo.src, photo.alt);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.MyPokeLightbox = { open: openLightbox, close: closeLightbox };
})();
