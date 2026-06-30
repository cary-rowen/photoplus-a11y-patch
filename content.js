(function () {
  "use strict";
  const DATA = "data-photoplus-a11y";
  const OWNED_LABEL = "data-photoplus-a11y-label";
  const HIDDEN_TABSTOP = "data-photoplus-a11y-hidden-tabstop";
  const HIDDEN_TABINDEX = "data-photoplus-a11y-hidden-tabindex";
  const PHOTO_LIST_ID = "photoplus-a11y-photos";
  const LIVE_REGION_ID = "photoplus-a11y-live";
  const IMAGE_HINT_ID = "photoplus-a11y-image-hint";
  const MOBILE_HINT_ID = "photoplus-a11y-mobile-hint";
  const SKIP_LINK_ID = "photoplus-a11y-skip";
  const OWNED_DESCRIPTIONS = [IMAGE_HINT_ID, MOBILE_HINT_ID];
  const PHOTO_SELECTOR = ".photo-item";
  const HOT_SELECTOR = ".hot-item";
  const SORT_BUTTON_SELECTOR = ".sortBtn";
  const VENUE_BUTTON_SELECTOR = ".goGatherBtn";
  const DRAW_BUTTON_SELECTOR = ".buttons > .button.swiper-button";
  const EXTRA_DIALOG_CLOSE_SELECTOR = ".activityInfo-window .close, .dialog_draw .btn_cancel, .dialog_draw .btn_sure";
  const TAB_SELECTOR = ".el-tabs__item";
  const PREVIEW_CONTROL_SELECTOR = ".close, .origin-button, .button-title, .award-title, .button.swiper-button, .swiper-button-prev, .swiper-button-next";
  const PREVIEW_FOCUS_SELECTOR = `${PREVIEW_CONTROL_SELECTOR}, a[href]`;
  const OBSERVER_OPTIONS = { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "aria-hidden", "aria-label", "alt", "title"] };
  let lastFocusedPhoto = null;
  let lastPhotoCount = 0;
  let pendingReturnFocus = false;
  let pendingSortFocus = false;
  let pendingVenueFocus = false;
  let pendingVenueReturnFocus = false;
  let pendingDialogReturnFocus = false;
  let lastDialogTrigger = null;
  let pending = false;
  let observer = null;

  if (document.documentElement.dataset.photoplusA11yExtension) return;
  document.documentElement.dataset.photoplusA11yExtension = "0.2.23";

  function normalize(value) {
    return (value || "").replace(/\s+/g, " ").trim();
  }

  function setAttr(el, name, value) {
    if (el.getAttribute(name) !== String(value)) el.setAttribute(name, value);
  }

  function forceOwnedLabel(el, name) {
    const label = normalize(name);
    if (!el || !label) return;
    setAttr(el, "aria-label", label);
    setAttr(el, OWNED_LABEL, "true");
  }

  function visibleBox(el, viewport) {
    if (!el || !(el instanceof Element)) return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return style.display !== "none" &&
      style.visibility !== "hidden" &&
      Number(style.opacity) !== 0 &&
      rect.width > 0 &&
      rect.height > 0 &&
      (!viewport || (rect.bottom > 0 && rect.right > 0));
  }

  function visible(el) {
    return visibleBox(el, true);
  }

  function rendered(el) {
    return visibleBox(el, false);
  }

  function visibleText(el) {
    return normalize(el && el.textContent);
  }

  function text(el) {
    if (!el) return "";
    const img = el.querySelector && el.querySelector('img[alt]:not([alt=""])');
    const ariaLabel = normalize(el.getAttribute("aria-label"));
    if (ariaLabel && el.getAttribute(OWNED_LABEL) !== "true") return ariaLabel;
    return visibleText(el) ||
      ariaLabel ||
      normalize(el.alt) ||
      normalize(el.title) ||
      normalize(img && img.alt);
  }

  function clearInteractive(el, role) {
    if (!el || !el.getAttribute(DATA)) return;
    if (role && el.getAttribute(DATA) !== role) return;
    el.removeAttribute(DATA);
    el.removeAttribute("role");
    el.removeAttribute("tabindex");
    el.removeAttribute("aria-haspopup");
    el.removeAttribute("aria-controls");
    el.removeAttribute("aria-expanded");
    el.removeAttribute("aria-checked");
    el.removeAttribute("aria-keyshortcuts");
    if (OWNED_DESCRIPTIONS.includes(el.getAttribute("aria-describedby"))) {
      el.removeAttribute("aria-describedby");
    }
    if (el.getAttribute(OWNED_LABEL) === "true") {
      el.removeAttribute("aria-label");
      el.removeAttribute(OWNED_LABEL);
    }
  }

  function cleanupPatchedElements() {
    document.querySelectorAll(`[${DATA}]`).forEach((el) => {
      if (!rendered(el)) clearInteractive(el);
    });
  }

  function suppressHiddenTabStops() {
    const scoped = Array.from(document.querySelectorAll(".list-page, .ps-container, .photo-window, .gatherGrid, .activityInfo-window, .dialog_draw, .mu-popover"));
    const candidates = unique(Array.from(document.querySelectorAll(`[${HIDDEN_TABSTOP}]`))
      .concat(scoped.flatMap((root) => Array.from(root.querySelectorAll(`[tabindex="0"]:not([${DATA}]), iframe:not([tabindex="-1"])`)))));
    candidates.forEach((el) => {
      if (visible(el)) {
        if (el.getAttribute(HIDDEN_TABSTOP) === "true") {
          const tabindex = el.getAttribute(HIDDEN_TABINDEX);
          if (tabindex) {
            el.setAttribute("tabindex", tabindex);
          } else {
            el.removeAttribute("tabindex");
          }
          el.removeAttribute(HIDDEN_TABSTOP);
          el.removeAttribute(HIDDEN_TABINDEX);
        }
      } else if (el.getAttribute("tabindex") === "0" || el.matches("iframe")) {
        setAttr(el, HIDDEN_TABINDEX, el.getAttribute("tabindex") || "");
        el.tabIndex = -1;
        setAttr(el, HIDDEN_TABSTOP, "true");
      }
    });
  }

  function naturallyInteractive(el, role) {
    return (role === "link" && el.matches("a[href]")) ||
      (role === "button" && el.matches("button"));
  }

  function applyOwnedLabel(el, name) {
    const naturalName = visibleText(el) || normalize(el.alt) || normalize(el.title);
    if (naturalName && el.getAttribute(OWNED_LABEL) === "true") {
      el.removeAttribute("aria-label");
      el.removeAttribute(OWNED_LABEL);
      return;
    }
    if (name && !naturalName && (!el.getAttribute("aria-label") || el.getAttribute(OWNED_LABEL) === "true")) {
      setAttr(el, "aria-label", name);
      setAttr(el, OWNED_LABEL, "true");
    }
  }

  function setInteractive(el, role, label) {
    if (!el) return;
    if (!visible(el)) {
      if (el.getAttribute(DATA) === role) el.tabIndex = -1;
      return;
    }
    const name = normalize(label);
    if ((role === "button" || role === "link") && !name) {
      clearInteractive(el, role);
      return;
    }
    if (naturallyInteractive(el, role)) {
      clearInteractive(el, role);
      applyOwnedLabel(el, name);
      return true;
    }
    setAttr(el, DATA, role);
    setAttr(el, "role", role);
    el.tabIndex = 0;
    applyOwnedLabel(el, name);
    return true;
  }

  function activate(el) {
    if (!el) return;
    el.click();
  }

  function unique(elements) {
    return Array.from(new Set(elements.filter(Boolean)));
  }

  function controlTarget(el) {
    if (!el || !el.matches(".button-title, .award-title")) return el;
    return el.closest(".button-item, .award-button, .icon-button, .col-all-center, .row-all-center") ||
      el.parentElement ||
      el;
  }

  function selectedLike(el) {
    return /\b(active|current|selected|is-active)\b/.test(el.className || "") ||
      el.getAttribute("aria-selected") === "true";
  }

  function scrollableAncestor(el) {
    for (let node = el && el.parentElement; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (node.scrollHeight > node.clientHeight && /(auto|scroll)/.test(style.overflowY)) return node;
    }
    return document.scrollingElement;
  }

  function updateCurrentLink(el) {
    if (selectedLike(el)) {
      setAttr(el, "aria-current", "page");
    } else if (el.getAttribute("aria-current") === "page") {
      el.removeAttribute("aria-current");
    }
  }

  function cjkKey(value) {
    return (normalize(value).match(/[\u3400-\u9fff0-9]+/g) || []).join("");
  }

  function sameVenueName(a, b) {
    const left = cjkKey(a);
    const right = cjkKey(b);
    return left && right && (left.includes(right) || right.includes(left));
  }

  function currentVenueName() {
    return text(document.querySelector(".activity-info .titleWrap, .right-block .titleWrap, .titleWrap")) ||
      normalize(document.title);
  }

  function pageLanguage() {
    const sample = [
      text(document.querySelector(".nav-bottom__ul")),
      text(document.querySelector(".nav-float__ul")),
      text(document.querySelector(".info-look"))
    ].join(" ");
    return /\b(Hot|Mobile|View Activity|Draw|Carousel)\b/.test(sample) ? "en" : "zh-CN";
  }

  function phrase(zh, en) {
    return pageLanguage() === "en" ? en : zh;
  }

  function inferredButtonLabel(el, fallback) {
    const label = el.getAttribute(OWNED_LABEL) === "true" ?
      (visibleText(el) || normalize(el.alt) || normalize(el.title)) :
      text(el);
    if (label) return label;

    const classes = String(el.className || "").toLowerCase();
    if (classes.includes("prev") || classes.includes("left")) return "上一张图片";
    if (classes.includes("next") || classes.includes("right")) return "下一张图片";

    if (el.closest(".nav-float__ul")) {
      if (classes.includes("single") || el.querySelector(".icon-yingwen1")) return phrase("切换语言", "Switch language");
      if (classes.includes("mobile") || classes.includes("phone") || classes.includes("qr")) return phrase("手机版", "Mobile version");
    }

    return fallback;
  }

  function ensureLiveRegion() {
    let region = document.getElementById(LIVE_REGION_ID);
    if (region) return region;
    region = document.createElement("div");
    region.id = LIVE_REGION_ID;
    region.className = "photoplus-a11y-sr-only";
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-atomic", "true");
    document.body.append(region);
    return region;
  }

  function ensureActivationHint() {
    let hint = document.getElementById(IMAGE_HINT_ID);
    if (!hint) {
      hint = document.createElement("div");
      hint.id = IMAGE_HINT_ID;
      hint.className = "photoplus-a11y-sr-only";
      document.body.append(hint);
    }
    hint.textContent = phrase("方向键浏览图片", "Use arrow keys to browse photos");
    return hint;
  }

  function ensureMobileHint() {
    let hint = document.getElementById(MOBILE_HINT_ID);
    if (!hint) {
      hint = document.createElement("div");
      hint.id = MOBILE_HINT_ID;
      hint.className = "photoplus-a11y-sr-only";
      document.body.append(hint);
    }
    hint.textContent = phrase("聚焦时显示手机端二维码", "Shows the mobile QR code while focused");
    return hint;
  }

  function announce(message) {
    ensureLiveRegion().textContent = message;
  }

  function ensureSkipLink() {
    let link = document.getElementById(SKIP_LINK_ID);
    if (!link) {
      link = document.createElement("a");
      link.id = SKIP_LINK_ID;
      link.className = "photoplus-a11y-skip";
      link.href = `#${PHOTO_LIST_ID}`;
      document.body.prepend(link);
    }
    link.textContent = phrase("跳到图片列表", "Skip to photo list");
  }

  function patchPageMetadata() {
    const lang = pageLanguage();
    if (document.documentElement.lang !== lang) document.documentElement.lang = lang;
    document.documentElement.classList.add("photoplus-a11y-ready");

    const viewport = document.querySelector('meta[name="viewport"]');
    if (viewport) {
      const content = viewport.getAttribute("content") || "";
      const parts = content
        .split(",")
        .map((part) => part.trim())
        .filter((part) => part && !/^maximum-scale\s*=/.test(part) && !/^minimum-scale\s*=/.test(part) && !/^user-scalable\s*=/.test(part));
      setAttr(viewport, "content", parts.join(",") || "width=device-width,initial-scale=1");
    }
  }

  function patchLandmarksAndHeadings() {
    if (!document.querySelector('main,[role="main"]')) {
      const main = Array.from(document.querySelectorAll(".list-page, .ps-container, .live-block.floor1, .live-page, .pc-live"))
        .find(visible);
      if (main) {
        setAttr(main, "role", "main");
        if (!main.getAttribute("aria-label")) setAttr(main, "aria-label", document.title || "图片直播");
      }
    }

    const headings = Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6,[role='heading']")).filter(visible);
    if (!headings.some((h) => h.tagName === "H1" || h.getAttribute("aria-level") === "1")) {
      const first = headings.find((h) => text(h));
      if (first) {
        setAttr(first, "role", "heading");
        setAttr(first, "aria-level", "1");
      }
    }
  }

  function photoLabel(el, index) {
    return `图片 ${index + 1}`;
  }

  function imageTarget(item) {
    if (!item) return null;
    return item.getAttribute(DATA) === "image" ? item : item.querySelector(`[${DATA}="image"]`);
  }

  function rememberPhotoOrigin(target) {
    if (!(target instanceof Element)) return;
    const image = target.getAttribute(DATA) === "image" ?
      target :
      imageTarget(target.closest(`${PHOTO_SELECTOR}, ${HOT_SELECTOR}`));
    if (image) lastFocusedPhoto = image;
  }

  function isDrawButton(el) {
    return !!el && el.matches(DRAW_BUTTON_SELECTOR) && /^(抽奖|Draw)$/.test(text(el));
  }

  function applyRovingImages(targets) {
    const items = unique(targets);
    if (!items.length) return;
    const active = items.find((el) => el === document.activeElement || el.tabIndex === 0) || items[0];
    items.forEach((el) => { el.tabIndex = el === active ? 0 : -1; });
  }

  function patchPhotos() {
    const allPhotos = Array.from(document.querySelectorAll(PHOTO_SELECTOR));
    const photos = allPhotos.filter(visible);
    const visiblePhotos = new Set(photos);
    let hint = null;
    const imageTargets = [];

    if (photos.length) {
      hint = ensureActivationHint();
      const listRoot = photos[0].closest("ul,ol") || photos[0].parentElement;
      if (listRoot) {
        listRoot.id = PHOTO_LIST_ID;
        if (/^(UL|OL)$/.test(listRoot.tagName)) {
          if (listRoot.getAttribute("role") === "list") listRoot.removeAttribute("role");
        } else {
          setAttr(listRoot, "role", "list");
        }
        setAttr(listRoot, "aria-label", "图片");
        setAttr(listRoot, "aria-describedby", hint.id);
        listRoot.tabIndex = -1;
      }
      ensureSkipLink();
    } else {
      lastPhotoCount = 0;
    }

    allPhotos.forEach((el, index) => {
      if (!visiblePhotos.has(el)) return;
      const label = photoLabel(el, index);
      if (el.hasAttribute("aria-label")) el.removeAttribute("aria-label");
      if (el.hasAttribute("tabindex")) el.removeAttribute("tabindex");
      if (el.tagName === "LI") {
        if (el.getAttribute("role") === "listitem") el.removeAttribute("role");
      } else {
        setAttr(el, "role", "listitem");
      }

      const img = el.querySelector("img");
      if (rendered(img)) {
        img.removeAttribute("role");
        img.removeAttribute("aria-hidden");
        img.removeAttribute("aria-label");
        img.removeAttribute("title");
        if (img.alt !== label) img.alt = label;
        setAttr(img, DATA, "image");
        imageTargets.push(img);
      }
    });
    applyRovingImages(imageTargets);

    if (photos.length < lastPhotoCount) {
      lastPhotoCount = photos.length;
    } else if (photos.length > lastPhotoCount) {
      if (lastPhotoCount > 0) announce(`已加载 ${photos.length} 张图片`);
      lastPhotoCount = photos.length;
    }
  }

  function patchLinksAndButtons() {
    const venueRoot = venueDialogRoot();
    const infoRoot = activityInfoDialogRoot();
    const drawRoot = drawDialogRoot();
    const currentVenue = currentVenueName();

    document.querySelectorAll(".activity-list").forEach((el) => {
      if (!visible(el) || !el.querySelector(".activity-item")) return;
      setAttr(el, "role", "navigation");
      setAttr(el, "aria-label", "图片直播会场切换");
    });

    document.querySelectorAll(VENUE_BUTTON_SELECTOR).forEach((el) => {
      if (!setInteractive(el, "button", text(el) || "选择会场")) return;
      setAttr(el, "aria-haspopup", "dialog");
      if (currentVenue) {
        setAttr(el, "aria-label", `${phrase("选择会场，当前：", "Select venue, current: ")}${currentVenue}`);
        setAttr(el, OWNED_LABEL, "true");
      }
      if (venueRoot) {
        venueRoot.id = venueRoot.id || "photoplus-a11y-venue-dialog";
        setAttr(el, "aria-controls", venueRoot.id);
      } else {
        el.removeAttribute("aria-controls");
      }
    });

    if (venueRoot) {
      venueRoot.id = venueRoot.id || "photoplus-a11y-venue-dialog";
      setAttr(venueRoot, "role", "dialog");
      setAttr(venueRoot, "aria-modal", "true");
      setAttr(venueRoot, "aria-label", "会场选择");
      venueRoot.tabIndex = -1;
    }

    const venueNav = Array.from(document.querySelectorAll(".gatherGrid .navTabBox"))
      .find((el) => visible(el) && !el.parentElement.closest(".navTabBox"));
    document.querySelectorAll(".gatherGrid .navTabBox").forEach((el) => {
      if (el === venueNav) {
        setAttr(el, "role", "navigation");
        setAttr(el, "aria-label", "会场选择");
      } else if (el.getAttribute("aria-label") === "会场选择") {
        el.removeAttribute("role");
        el.removeAttribute("aria-label");
      }
    });

    document.querySelectorAll(".gatherGrid .navItem").forEach((el) => {
      if (setInteractive(el, "link", text(el) || "会场入口")) {
        if (sameVenueName(text(el), currentVenue)) {
          setAttr(el, "aria-current", "page");
        } else {
          updateCurrentLink(el);
        }
      }
    });

    document.querySelectorAll(".activity-item").forEach((el) => {
      if (setInteractive(el, "link", text(el) || "会场入口")) {
        updateCurrentLink(el);
      }
    });

    document.querySelectorAll("a.info-look").forEach((el) => {
      if (!setInteractive(el, "button", text(el) || phrase("查看活动介绍", "View activity introduction"))) return;
      setAttr(el, "aria-haspopup", "dialog");
      if (infoRoot) {
        infoRoot.id = infoRoot.id || "photoplus-a11y-activity-dialog";
        setAttr(el, "aria-controls", infoRoot.id);
      } else {
        el.removeAttribute("aria-controls");
      }
    });

    document.querySelectorAll('a[href*="/plus/immedpic/"]').forEach((el) => {
      if (!text(el)) setInteractive(el, "link", "查看原图");
    });

    document.querySelectorAll(".banner--img").forEach((el) => {
      setInteractive(el, "link", text(el) || "活动封面");
      const img = el.querySelector("img");
      if (img) {
        if (img.alt !== "") img.alt = "";
        setAttr(img, "aria-hidden", "true");
      }
    });

    const hotItems = Array.from(document.querySelectorAll(HOT_SELECTOR));
    const visibleHotItems = hotItems.filter(visible);
    const hotTargets = [];
    const hotHint = visibleHotItems.length ? ensureActivationHint() : null;
    if (hotHint) {
      unique(visibleHotItems.map((el) => el.parentElement).filter(Boolean)).forEach((hotRoot) => {
        if (!hotRoot.getAttribute("role")) setAttr(hotRoot, "role", "group");
        if (!hotRoot.getAttribute("aria-label")) setAttr(hotRoot, "aria-label", "热门图片");
        setAttr(hotRoot, "aria-describedby", hotHint.id);
      });
    }
    visibleHotItems.forEach((el, index) => {
      const img = el.querySelector("img");
      const label = `图片 ${index + 1}`;
      if (rendered(img)) {
        clearInteractive(el, "image");
        img.removeAttribute("aria-label");
        img.removeAttribute("title");
        if (img.alt !== label) img.alt = label;
        setAttr(img, DATA, "image");
        hotTargets.push(img);
      } else if (getComputedStyle(el).backgroundImage !== "none") {
        // ponytail: source renders these as CSS background images; use role=img until real <img> exists.
        setAttr(el, DATA, "image");
        setAttr(el, "role", "img");
        setAttr(el, "aria-label", label);
        setAttr(el, OWNED_LABEL, "true");
        hotTargets.push(el);
      }
    });
    applyRovingImages(hotTargets);

    [
      [".info-button", "活动信息"],
      [".origin-button", "查看原图"],
      [".nav-bottom__ul li", ""],
      [".nav-float__ul li", ""],
      [".button.swiper-button", ""],
      [".button-title", ""],
      [".award-title", ""]
    ].forEach(([selector, fallback]) => {
      document.querySelectorAll(selector).forEach((el) => {
        const target = controlTarget(el);
        const label = inferredButtonLabel(el, fallback) || inferredButtonLabel(target, fallback);
        if (el.matches(".button-title, .award-title")) {
          el.removeAttribute("role");
          el.removeAttribute("tabindex");
          el.removeAttribute("aria-label");
          el.removeAttribute(DATA);
        }
        setInteractive(target, "button", label);
      });
    });

    document.querySelectorAll(".nav-bottom__ul li").forEach((el) => {
      if (selectedLike(el)) {
        setAttr(el, "aria-current", "true");
      } else {
        el.removeAttribute("aria-current");
      }
    });

    document.querySelectorAll(".nav-float__ul li").forEach((el) => {
      if (!el.querySelector(".mobile-ewm")) return;
      forceOwnedLabel(el, phrase("手机版", "Mobile version"));
      setAttr(el, "aria-describedby", ensureMobileHint().id);
    });

    document.querySelectorAll(DRAW_BUTTON_SELECTOR).forEach((el) => {
      if (el.closest(".photo-window")) return;
      if (!setInteractive(el, "button", text(el) || phrase("操作", "Action"))) return;
      if (!isDrawButton(el)) {
        el.removeAttribute("aria-haspopup");
        el.removeAttribute("aria-controls");
        return;
      }
      setAttr(el, "aria-haspopup", "dialog");
      if (drawRoot) {
        drawRoot.id = drawRoot.id || "photoplus-a11y-draw-dialog";
        setAttr(el, "aria-controls", drawRoot.id);
      } else {
        el.removeAttribute("aria-controls");
      }
    });

    patchSortMenu();

    if (pendingVenueFocus && venueRoot) {
      pendingVenueFocus = false;
      const items = Array.from(document.querySelectorAll(".gatherGrid .navItem")).filter(visible);
      const target = items.find((el) => el.getAttribute("aria-current") === "page") || items[0] || venueRoot;
      target.focus({ preventScroll: true });
    }

    document.querySelectorAll(".close").forEach((el) => {
      if (visible(el)) {
        setInteractive(el, "button", "关闭");
      } else if (el.hasAttribute(DATA)) {
        el.tabIndex = -1;
      }
    });
  }

  function tabGroupFor(tab) {
    const group = tab.closest(".el-tabs__nav, .el-tabs__header, .nav-list, .nav, .tabs, .van-tabs__nav") || tab.parentElement;
    if (!group) return [];
    return Array.from(group.querySelectorAll(TAB_SELECTOR)).filter(visible);
  }

  function patchTabs() {
    const tabs = Array.from(document.querySelectorAll(TAB_SELECTOR)).filter(visible);
    const groups = new Set();

    tabs.forEach((tab) => {
      const group = tab.closest(".el-tabs__nav, .el-tabs__header, .nav-list, .nav, .tabs, .van-tabs__nav") || tab.parentElement;
      if (group) groups.add(group);
    });

    groups.forEach((group) => {
      const groupTabs = Array.from(group.querySelectorAll(TAB_SELECTOR)).filter(visible);
      if (groupTabs.length < 2) return;
      setAttr(group, "role", "tablist");
      if (!group.getAttribute("aria-label")) setAttr(group, "aria-label", "图片分类");

      const selected = groupTabs.find((tab) => /\b(active|is-active)\b/.test(tab.className)) || groupTabs[0];
      groupTabs.forEach((tab) => {
        setAttr(tab, DATA, "tab");
        setAttr(tab, "role", "tab");
        setAttr(tab, "aria-selected", tab === selected ? "true" : "false");
        tab.tabIndex = tab === selected ? 0 : -1;
        if (!tab.getAttribute("aria-label")) setAttr(tab, "aria-label", text(tab) || "分类");
      });
    });
  }

  function sortOptionElements(root) {
    return root ? Array.from(root.querySelectorAll(".mu-item-wrapper")).filter((el) => visible(el) && text(el)) : [];
  }

  function sortMenuRoot() {
    return Array.from(document.querySelectorAll(".mu-popover .mu-list"))
      .find((el) => visible(el) && sortOptionElements(el).some((option) => /^(正序|倒序)$/.test(text(option))));
  }

  function patchSortMenu() {
    const menu = sortMenuRoot();
    document.querySelectorAll(SORT_BUTTON_SELECTOR).forEach((el) => {
      if (!setInteractive(el, "button", text(el) || "展示排序")) return;
      forceOwnedLabel(el, phrase("展示排序", "Sort order"));
      setAttr(el, "aria-haspopup", "menu");
      setAttr(el, "aria-expanded", menu ? "true" : "false");
      if (menu) {
        menu.id = menu.id || "photoplus-a11y-sort-menu";
        setAttr(el, "aria-controls", menu.id);
      } else {
        el.removeAttribute("aria-controls");
      }
    });

    if (!menu) return;
    setAttr(menu, "role", "menu");
    setAttr(menu, "aria-label", "展示排序");
    const options = sortOptionElements(menu);
    const current = options.find((el) => el.querySelector(".sort-span-cur.on")) || options[0];
    options.forEach((el) => {
      setAttr(el, DATA, "menuitemradio");
      setAttr(el, "role", "menuitemradio");
      setAttr(el, "aria-checked", el === current ? "true" : "false");
      el.tabIndex = el === current ? 0 : -1;
    });
    if (pendingSortFocus || document.activeElement === document.body) {
      pendingSortFocus = false;
      (current || options[0] || menu).focus({ preventScroll: true });
    }
  }

  function previewControls(root) {
    const scope = root || document;
    const selector = root ? PREVIEW_FOCUS_SELECTOR : PREVIEW_CONTROL_SELECTOR;
    return unique(Array.from(scope.querySelectorAll(selector))
      .filter(visible)
      .map(controlTarget))
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.top >= 0 && rect.left >= 0;
      });
  }

  function previewRoot() {
    const pcRoot = Array.from(document.querySelectorAll(".photo-window .mu-dialog")).find(visible);
    if (pcRoot) return pcRoot;

    if (!document.body.classList.contains("van-overflow-hidden")) return null;
    const controls = previewControls();
    if (!controls.length) return null;
    return controls[0].closest(".van-popup, .photo-detail") || document.body;
  }

  function venueDialogRoot() {
    return Array.from(document.querySelectorAll(".gatherGrid .mu-dialog")).find(visible) ||
      Array.from(document.querySelectorAll(".gatherGrid")).find(visible);
  }

  function activityInfoDialogRoot() {
    return Array.from(document.querySelectorAll(".activityInfo-window .mu-dialog")).find(visible);
  }

  function drawDialogRoot() {
    return Array.from(document.querySelectorAll(".dialog_draw")).find(visible);
  }

  function extraDialogRoot() {
    return activityInfoDialogRoot() || drawDialogRoot();
  }

  function patchExtraDialogs() {
    const infoRoot = activityInfoDialogRoot();
    if (infoRoot) {
      infoRoot.id = infoRoot.id || "photoplus-a11y-activity-dialog";
      setAttr(infoRoot, "role", "dialog");
      setAttr(infoRoot, "aria-modal", "true");
      setAttr(infoRoot, "aria-label", text(infoRoot.querySelector(".title,h2,h3")) || phrase("活动信息", "Activity information"));
      infoRoot.tabIndex = -1;
      infoRoot.querySelectorAll(".close").forEach((el) => setInteractive(el, "button", phrase("关闭", "Close")));
      if (!infoRoot.dataset.photoplusA11yFocused) {
        infoRoot.dataset.photoplusA11yFocused = "1";
        infoRoot.focus({ preventScroll: true });
      }
    }

    const drawRoot = drawDialogRoot();
    if (!drawRoot) return;
    drawRoot.id = drawRoot.id || "photoplus-a11y-draw-dialog";
    setAttr(drawRoot, "role", "dialog");
    setAttr(drawRoot, "aria-modal", "true");
    setAttr(drawRoot, "aria-label", text(drawRoot.querySelector("h2,.title")) || phrase("选择抽奖专辑", "Select draw album"));
    drawRoot.tabIndex = -1;
    const list = drawRoot.querySelector(".album_list");
    if (list) {
      if (list.getAttribute("role") === "list") list.removeAttribute("role");
      Array.from(list.querySelectorAll("li")).forEach((el) => {
        setInteractive(el, "button", text(el) || phrase("相册", "Album"));
      });
    }
    drawRoot.querySelectorAll(".btn_cancel, .btn_sure").forEach((el) => {
      setInteractive(el, "button", text(el) || phrase("操作", "Action"));
    });
    if (!drawRoot.dataset.photoplusA11yFocused) {
      drawRoot.dataset.photoplusA11yFocused = "1";
      (focusableControls(drawRoot)[0] || drawRoot).focus({ preventScroll: true });
    }
  }

  function patchPreviewDialog() {
    const root = previewRoot();
    if (!root) return;

    setAttr(root, "role", "dialog");
    setAttr(root, "aria-modal", "true");
    setAttr(root, "aria-label", "图片预览");
    setAttr(root, "data-photoplus-a11y-dialog", "true");
    if (root !== document.body) root.tabIndex = -1;

    const controls = previewControls(root);
    controls.forEach((el) => {
      if (el.matches("a[href]")) {
        setInteractive(el, "link", text(el) || "查看原图");
      } else {
        setInteractive(el, "button", inferredButtonLabel(el, el.matches(".close") ? "关闭" : "操作"));
      }
    });

    if (!root.dataset.photoplusA11yFocused) {
      root.dataset.photoplusA11yFocused = "1";
      const first = controls.find((el) => el.matches(".close")) || controls[0] || root;
      first.focus({ preventScroll: true });
    }
  }

  function restoreFocusAfterPreview() {
    if (!pendingReturnFocus || previewRoot()) return;
    pendingReturnFocus = false;
    if (lastFocusedPhoto && document.contains(lastFocusedPhoto) && rendered(lastFocusedPhoto)) {
      imageGroup(lastFocusedPhoto).forEach((el) => { el.tabIndex = el === lastFocusedPhoto ? 0 : -1; });
      lastFocusedPhoto.focus({ preventScroll: true });
    }
  }

  function restoreFocusAfterVenue() {
    if (!pendingVenueReturnFocus || venueDialogRoot()) return;
    pendingVenueReturnFocus = false;
    const trigger = Array.from(document.querySelectorAll(VENUE_BUTTON_SELECTOR)).find(visible);
    if (trigger) trigger.focus({ preventScroll: true });
  }

  function restoreFocusAfterExtraDialog() {
    if (!pendingDialogReturnFocus || extraDialogRoot()) return;
    pendingDialogReturnFocus = false;
    if (lastDialogTrigger && document.contains(lastDialogTrigger) && rendered(lastDialogTrigger)) {
      lastDialogTrigger.focus({ preventScroll: true });
    }
  }

  function focusNextTab(current, delta) {
    const tabs = tabGroupFor(current);
    if (!tabs.length) return;
    const index = tabs.indexOf(current);
    const next = tabs[(index + delta + tabs.length) % tabs.length];
    tabs.forEach((tab) => { tab.tabIndex = tab === next ? 0 : -1; });
    next.focus();
  }

  function imageGroup(target) {
    const hot = target.closest && target.closest(HOT_SELECTOR);
    if (hot && hot.parentElement) {
      return Array.from(hot.parentElement.querySelectorAll(HOT_SELECTOR))
        .map(imageTarget)
        .filter(rendered);
    }

    const photo = target.closest && target.closest(PHOTO_SELECTOR);
    if (photo && photo.parentElement) {
      return Array.from(photo.parentElement.querySelectorAll(PHOTO_SELECTOR))
        .map(imageTarget)
        .filter(rendered);
    }

    return [target].filter(rendered);
  }

  function imageColumns(targets) {
    if (targets.length < 2) return 1;
    const top = targets[0].getBoundingClientRect().top;
    const count = targets.findIndex((el) => Math.abs(el.getBoundingClientRect().top - top) > 4);
    return count < 1 ? targets.length : count;
  }

  function focusImage(targets, index) {
    const next = targets[Math.max(0, Math.min(index, targets.length - 1))];
    if (!next) return;
    targets.forEach((el) => { el.tabIndex = el === next ? 0 : -1; });
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest", inline: "nearest" });
    lastFocusedPhoto = next;
  }

  function moveImageFocus(target, key) {
    const targets = imageGroup(target);
    const index = targets.indexOf(target);
    if (index < 0) return false;

    const columns = imageColumns(targets);
    const scroller = scrollableAncestor(target);
    const rowHeight = (target.closest(PHOTO_SELECTOR) || target.closest(HOT_SELECTOR) || target).getBoundingClientRect().height || 120;
    const rows = scroller ? Math.max(1, Math.floor(scroller.clientHeight / rowHeight)) : 4;
    const page = Math.max(columns, rows * columns);
    const moves = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: columns,
      ArrowUp: -columns,
      PageDown: page,
      PageUp: -page,
      Home: -index,
      End: targets.length - index - 1
    };
    if (!(key in moves)) return false;
    focusImage(targets, index + moves[key]);
    return true;
  }

  function trapDialogTab(event) {
    const root = previewRoot() || venueDialogRoot() || extraDialogRoot();
    if (!root) return false;
    const controls = (previewRoot() === root ? previewControls(root) : focusableControls(root)).filter((el) => el.tabIndex >= 0);
    if (!controls.length) return false;

    event.preventDefault();
    const index = controls.indexOf(document.activeElement);
    const nextIndex = event.shiftKey
      ? (index <= 0 ? controls.length - 1 : index - 1)
      : (index < 0 || index === controls.length - 1 ? 0 : index + 1);
    controls[nextIndex].focus({ preventScroll: true });
    return true;
  }

  function focusableControls(root) {
    return unique(Array.from(root.querySelectorAll(`[${DATA}], a[href], button, [tabindex]:not([tabindex="-1"])`))
      .filter(visible)
      .map(controlTarget));
  }

  function rememberDialogOrigin(target) {
    if (!(target instanceof Element)) return;
    const trigger = target.closest(`a.info-look, .info-button, ${DRAW_BUTTON_SELECTOR}`);
    if (trigger && !trigger.closest(".photo-window") && (isDrawButton(trigger) || trigger.matches("a.info-look, .info-button"))) {
      lastDialogTrigger = trigger;
    }
  }

  function closeExtraDialog(root) {
    const close = Array.from(root.querySelectorAll(".close, .btn_cancel")).find(visible);
    if (close) activate(close);
  }

  function moveMenuFocus(current, key) {
    const root = current.closest('[role="menu"]');
    const items = sortOptionElements(root);
    const index = items.indexOf(current);
    if (index < 0) return false;
    const moves = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Home: -index, End: items.length - index - 1 };
    if (!(key in moves)) return false;
    const next = items[(index + moves[key] + items.length) % items.length];
    items.forEach((el) => { el.tabIndex = el === next ? 0 : -1; });
    next.focus({ preventScroll: true });
    return true;
  }

  function installKeyHandler() {
    if (document.documentElement.dataset.photoplusA11yKeys) return;
    document.documentElement.dataset.photoplusA11yKeys = "1";

    document.addEventListener("focusin", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      rememberPhotoOrigin(target);
    }, true);

    document.addEventListener("pointerdown", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      rememberPhotoOrigin(target);
      rememberDialogOrigin(target);
      if (target.closest(EXTRA_DIALOG_CLOSE_SELECTOR)) {
        pendingDialogReturnFocus = true;
      }
      if (target.closest(SORT_BUTTON_SELECTOR)) pendingSortFocus = true;
      if (target.closest(VENUE_BUTTON_SELECTOR)) pendingVenueFocus = true;
    }, true);

    document.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const patched = target.closest(`.nav-float__ul li, .nav-bottom__ul li, ${SORT_BUTTON_SELECTOR}, ${VENUE_BUTTON_SELECTOR}, a.info-look, ${DRAW_BUTTON_SELECTOR}, .activityInfo-window .close, .dialog_draw`);
      if (patched && (!patched.matches(DRAW_BUTTON_SELECTOR) || isDrawButton(patched))) {
        schedulePatch();
      }
    });

    document.addEventListener("keydown", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;

      if (event.key === "Escape") {
        const root = previewRoot();
        if (root) {
          const close = previewControls(root).find((el) => el.matches(".close"));
          pendingReturnFocus = true;
          if (close) {
            event.preventDefault();
            activate(close);
          }
          schedulePatch();
          return;
        }

        const menu = sortMenuRoot();
        if (menu) {
          const button = Array.from(document.querySelectorAll(SORT_BUTTON_SELECTOR)).find(visible);
          event.preventDefault();
          if (button) {
            activate(button);
            button.focus({ preventScroll: true });
          }
          schedulePatch();
          return;
        }

        if (venueDialogRoot()) {
          pendingVenueReturnFocus = true;
          schedulePatch();
          return;
        }

        const extra = extraDialogRoot();
        if (extra) {
          event.preventDefault();
          pendingDialogReturnFocus = true;
          closeExtraDialog(extra);
          schedulePatch();
        }
        return;
      }

      if (event.key === "Tab" && trapDialogTab(event)) return;

      const role = target.getAttribute("role");
      if (role === "tab") {
        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          event.preventDefault();
          focusNextTab(target, 1);
          return;
        }
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          focusNextTab(target, -1);
          return;
        }
      }

      if (role === "menuitemradio" && moveMenuFocus(target, event.key)) {
        event.preventDefault();
        return;
      }

      if (target.getAttribute(DATA) === "image" && moveImageFocus(target, event.key)) {
        event.preventDefault();
        return;
      }

      if ((event.key === "Enter" || event.key === " ") && target.hasAttribute(DATA)) {
        const patchType = target.getAttribute(DATA);
        if (patchType === "image") {
          const imageItem = target.closest(`${PHOTO_SELECTOR}, ${HOT_SELECTOR}`);
          if (imageItem) {
            event.preventDefault();
            lastFocusedPhoto = target;
            activate(imageItem);
          }
          return;
        }

        rememberDialogOrigin(target);
        if (target.closest(EXTRA_DIALOG_CLOSE_SELECTOR)) {
          pendingDialogReturnFocus = true;
        }
        if (target.closest(SORT_BUTTON_SELECTOR)) pendingSortFocus = true;
        if (target.closest(VENUE_BUTTON_SELECTOR)) pendingVenueFocus = true;

        if (role === "link") {
          if (event.key !== "Enter") return;
          event.preventDefault();
          activate(target);
          return;
        }

        event.preventDefault();
        activate(target);
      }
    }, true);
  }

  function patch() {
    try {
      if (observer) observer.disconnect();
      cleanupPatchedElements();
      suppressHiddenTabStops();
      patchPageMetadata();
      patchLandmarksAndHeadings();
      patchTabs();
      patchLinksAndButtons();
      patchPhotos();
      patchPreviewDialog();
      patchExtraDialogs();
      restoreFocusAfterPreview();
      restoreFocusAfterVenue();
      restoreFocusAfterExtraDialog();
      installKeyHandler();
    } finally {
      if (observer) observer.observe(document.documentElement, OBSERVER_OPTIONS);
      pending = false;
    }
  }

  function schedulePatch() {
    if (pending) return;
    pending = true;
    queueMicrotask(patch);
  }

  function handleMutations(records) {
    if (records.some((record) => {
      const target = record.target instanceof Element ? record.target : null;
      return !(record.type === "attributes" &&
        record.attributeName === "class" &&
        target &&
        target.closest(".swiper-slide, .swiper-wrapper"));
    })) {
      schedulePatch();
    }
  }

  observer = new MutationObserver(handleMutations);
  observer.observe(document.documentElement, OBSERVER_OPTIONS);
  schedulePatch();
})();
