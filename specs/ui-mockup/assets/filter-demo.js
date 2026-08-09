/**
 * Filter chip demo: opens option popover, updates chip label (维度：值),
 * optionally narrows [data-filter-grid] card tiles.
 */
(function () {
  var CONFIG = {
    set: {
      prefix: "系列",
      defaultValue: "all",
      defaultLabel: "全部",
      options: [
        { value: "all", label: "全部" },
        { value: "base-set", label: "Base Set" },
        { value: "celebrations", label: "Celebrations" },
        { value: "obsidian-flames", label: "Obsidian Flames" },
        { value: "xy-evolutions", label: "XY Evolutions" },
      ],
    },
    rarity: {
      prefix: "稀有度",
      defaultValue: "all",
      defaultLabel: "全部",
      options: [
        { value: "all", label: "全部" },
        { value: "holo-rare", label: "全息稀有" },
        { value: "rare", label: "稀有" },
        { value: "common", label: "普通" },
      ],
    },
    print: {
      prefix: "印刷语言",
      defaultValue: "en",
      defaultLabel: "英文版",
      options: [
        { value: "en", label: "英文版" },
        { value: "zh-tw", label: "繁体中文版" },
        { value: "ja", label: "日语版" },
        { value: "all", label: "全部" },
      ],
    },
  };

  var openPopover = null;

  function defaultsForBar(bar) {
    var state = {};
    bar.querySelectorAll("[data-filter]").forEach(function (chip) {
      var key = chip.getAttribute("data-filter");
      var cfg = CONFIG[key];
      if (!cfg) return;
      var override = chip.getAttribute("data-filter-default");
      state[key] = override || cfg.defaultValue;
    });
    return state;
  }

  function valueLabelFor(key, value) {
    var cfg = CONFIG[key];
    if (!cfg) return "";
    var opt = cfg.options.filter(function (o) {
      return o.value === value;
    })[0];
    return opt ? opt.label : cfg.defaultLabel;
  }

  function labelFor(key, value) {
    var cfg = CONFIG[key];
    if (!cfg) return "";
    return cfg.prefix + "：" + valueLabelFor(key, value);
  }

  function ensureChipStructure(chip) {
    if (chip.querySelector(".chip-dim")) return;
    var text = (chip.textContent || "").trim();
    var sepColon = text.indexOf("：");
    var sepDot = text.indexOf(" · ");
    var dim;
    var val;
    if (sepColon >= 0) {
      dim = text.slice(0, sepColon);
      val = text.slice(sepColon + 1);
    } else if (sepDot >= 0) {
      dim = text.slice(0, sepDot);
      val = text.slice(sepDot + 3);
    } else {
      dim = text;
      val = "";
    }
    chip.textContent = "";
    var dimEl = document.createElement("span");
    dimEl.className = "chip-dim";
    dimEl.textContent = dim;
    var valEl = document.createElement("span");
    valEl.className = "chip-val";
    valEl.textContent = val;
    chip.appendChild(dimEl);
    chip.appendChild(valEl);
  }

  function isActiveFilter(key, value) {
    var cfg = CONFIG[key];
    return value !== cfg.defaultValue;
  }

  function syncChip(bar, chip, state) {
    var key = chip.getAttribute("data-filter");
    var value = state[key];
    var cfg = CONFIG[key];
    ensureChipStructure(chip);
    var dimEl = chip.querySelector(".chip-dim");
    var valEl = chip.querySelector(".chip-val");
    if (cfg && dimEl && valEl) {
      dimEl.textContent = cfg.prefix;
      valEl.textContent = valueLabelFor(key, value);
    }
    chip.setAttribute("aria-label", labelFor(key, value));
    chip.setAttribute("aria-pressed", isActiveFilter(key, value) ? "true" : "false");
  }

  function syncBar(bar, state) {
    bar.querySelectorAll("[data-filter]").forEach(function (chip) {
      syncChip(bar, chip, state);
    });
  }

  function cardMatches(tile, state) {
    return Object.keys(state).every(function (key) {
      var value = state[key];
      var cfg = CONFIG[key];
      if (!cfg) return true;
      // "全部" = no restriction for that dimension
      if (value === "all") return true;
      var attr = tile.getAttribute("data-" + key);
      // Print language default is English pool — hide other printings until用户选全部/对应池
      if (key === "print") {
        return (attr || "en") === value;
      }
      if (value === cfg.defaultValue) return true;
      return attr === value;
    });
  }

  function applyGrid(bar, state) {
    var gridId = bar.getAttribute("data-filter-target");
    if (!gridId) return;
    var grid = document.getElementById(gridId);
    if (!grid) return;

    var visible = 0;
    grid.querySelectorAll("[data-filter-item]").forEach(function (tile) {
      var show = cardMatches(tile, state);
      tile.hidden = !show;
      if (show) visible += 1;
    });

    var countEl = document.querySelector("[data-filter-count]");
    if (countEl) {
      countEl.textContent = String(visible);
    }

    var emptyEl = document.querySelector("[data-filter-empty]");
    if (emptyEl) {
      emptyEl.hidden = visible > 0;
    }
  }

  function closePopover() {
    if (!openPopover) return;
    openPopover.panel.remove();
    openPopover.chip.setAttribute("aria-expanded", "false");
    openPopover = null;
  }

  function openMenu(bar, chip, state) {
    closePopover();
    var key = chip.getAttribute("data-filter");
    var cfg = CONFIG[key];
    if (!cfg) return;

    var panel = document.createElement("div");
    panel.className = "filter-popover";
    panel.setAttribute("role", "listbox");
    panel.setAttribute("aria-label", cfg.prefix);

    cfg.options.forEach(function (opt) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "filter-popover-option";
      btn.setAttribute("role", "option");
      btn.textContent = opt.label;
      btn.setAttribute("aria-selected", state[key] === opt.value ? "true" : "false");
      btn.addEventListener("click", function () {
        state[key] = opt.value;
        syncBar(bar, state);
        applyGrid(bar, state);
        closePopover();
      });
      panel.appendChild(btn);
    });

    chip.setAttribute("aria-expanded", "true");
    var rect = chip.getBoundingClientRect();
    panel.style.position = "fixed";
    panel.style.left = rect.left + "px";
    panel.style.top = rect.bottom + 6 + "px";
    document.body.appendChild(panel);
    openPopover = { panel: panel, chip: chip };

    var first = panel.querySelector("button");
    if (first) first.focus();
  }

  document.querySelectorAll("[data-filter-bar]").forEach(function (bar) {
    var state = defaultsForBar(bar);
    syncBar(bar, state);
    applyGrid(bar, state);

    bar.querySelectorAll("[data-filter]").forEach(function (chip) {
      chip.setAttribute("aria-haspopup", "listbox");
      chip.setAttribute("aria-expanded", "false");
      chip.addEventListener("click", function () {
        if (openPopover && openPopover.chip === chip) {
          closePopover();
          return;
        }
        openMenu(bar, chip, state);
      });
    });
  });

  document.addEventListener("click", function (e) {
    if (!openPopover) return;
    if (openPopover.panel.contains(e.target) || openPopover.chip.contains(e.target)) return;
    closePopover();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closePopover();
  });
})();
