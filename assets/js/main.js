/* ==========================================================================
   Zabor-Vorota 161 — main.js
   Mobile navigation, dropdowns, modals, request forms, shared helpers.
   No dependencies. Loaded with `defer` on every page.
   ========================================================================== */
(function () {
  "use strict";

  var DESKTOP_MQ = "(min-width: 992px)";
  var PHONE_HREF = "tel:+79110743258";
  var MAX_URL = "https://max.ru/u/f9LHodD0cOK7oEsqHyUkn5okw9fewLmfVypkTKyVMCfaS4WWA32MJrAMAd4";
  var STORAGE_KEY = "zv161:estimates";

  var $ = function (sel, ctx) {
    return (ctx || document).querySelector(sel);
  };
  var $$ = function (sel, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
  };
  var isDesktop = function () {
    return window.matchMedia(DESKTOP_MQ).matches;
  };

  /* ------------------------------------------------------------------ *
   * 1. Money / text helpers
   * ------------------------------------------------------------------ */
  function formatMoney(value) {
    var rounded = Math.round(Number(value) || 0);
    return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0") + " \u20BD";
  }

  function plural(n, one, few, many) {
    var mod10 = n % 10;
    var mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
    return many;
  }

  /* ------------------------------------------------------------------ *
   * 2. Phone mask: +7 (999) 999-99-99
   * ------------------------------------------------------------------ */
  function formatPhone(digits) {
    var d = digits.replace(/\D/g, "");
    if (d.charAt(0) === "8") d = "7" + d.slice(1);
    if (d.charAt(0) !== "7") d = "7" + d;
    d = d.slice(0, 11);

    var out = "+7";
    if (d.length > 1) out += " (" + d.slice(1, 4);
    if (d.length >= 5) out += ") " + d.slice(4, 7);
    if (d.length >= 8) out += "-" + d.slice(7, 9);
    if (d.length >= 10) out += "-" + d.slice(9, 11);
    return out;
  }

  function isPhoneValid(value) {
    return value.replace(/\D/g, "").length === 11;
  }

  function bindPhoneMask(input) {
    input.addEventListener("input", function () {
      var digits = input.value.replace(/\D/g, "");
      if (!digits) {
        input.value = "";
        return;
      }
      input.value = formatPhone(digits);
    });
    input.addEventListener("focus", function () {
      if (!input.value) input.value = "+7 (";
    });
    input.addEventListener("blur", function () {
      if (input.value.replace(/\D/g, "").length <= 1) input.value = "";
    });
  }

  /* ------------------------------------------------------------------ *
   * 3. Mobile navigation (burger + dropdown accordion)
   * ------------------------------------------------------------------ */
  function initNavigation() {
    var burger = $(".burger");
    var nav = $("#mainNav");
    if (!burger || !nav) return;

    var dropdowns = $$(".has-dropdown", nav);

    function setOpen(open) {
      nav.classList.toggle("is-open", open);
      document.body.classList.toggle("is-nav-open", open);
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      burger.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    }

    function closeAll() {
      setOpen(false);
      dropdowns.forEach(function (item) {
        item.classList.remove("is-open");
      });
    }

    burger.addEventListener("click", function () {
      setOpen(!nav.classList.contains("is-open"));
    });

    // Dropdown: accordion on mobile, hover/focus CSS on desktop.
    dropdowns.forEach(function (item) {
      var trigger = $(".nav-link", item);
      if (!trigger) return;

      trigger.addEventListener("click", function (event) {
        if (isDesktop()) return;
        // First tap expands the list, second tap (or the list itself) navigates.
        if (!item.classList.contains("is-open")) {
          event.preventDefault();
          dropdowns.forEach(function (other) {
            if (other !== item) other.classList.remove("is-open");
          });
          item.classList.add("is-open");
        }
      });
    });

    // Close the panel after choosing a link.
    nav.addEventListener("click", function (event) {
      var link = event.target.closest("a");
      if (!link) return;
      if (link.parentElement.classList.contains("has-dropdown") && !isDesktop()) return;
      if (!isDesktop()) closeAll();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        closeAll();
        burger.focus();
      }
    });

    document.addEventListener("click", function (event) {
      if (!nav.classList.contains("is-open")) return;
      if (nav.contains(event.target) || burger.contains(event.target)) return;
      closeAll();
    });

    window.matchMedia(DESKTOP_MQ).addEventListener
      ? window.matchMedia(DESKTOP_MQ).addEventListener("change", closeAll)
      : window.matchMedia(DESKTOP_MQ).addListener(closeAll);
  }

  /* ------------------------------------------------------------------ *
   * 4. Header shadow on scroll
   * ------------------------------------------------------------------ */
  function initHeaderShadow() {
    var header = $(".site-header");
    if (!header) return;

    var onScroll = function () {
      header.style.boxShadow =
        window.scrollY > 8 ? "0 4px 18px rgba(28,36,33,.08)" : "none";
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ------------------------------------------------------------------ *
   * 5. Modal window (single reusable dialog)
   * ------------------------------------------------------------------ */
  var modal = null;
  var lastFocused = null;

  function ensureModal() {
    if (modal) return modal;

    var root = document.createElement("div");
    root.className = "modal";
    root.innerHTML =
      '<div class="modal__backdrop" data-close></div>' +
      '<div class="modal__dialog" role="dialog" aria-modal="true" aria-labelledby="zvModalTitle">' +
      '<div class="modal__head">' +
      "<div><h3 id=\"zvModalTitle\"></h3><p data-subtitle hidden></p></div>" +
      '<button class="modal__close" type="button" data-close aria-label="Закрыть окно">&times;</button>' +
      "</div>" +
      '<div class="modal__body"></div>' +
      "</div>";
    document.body.appendChild(root);

    root.addEventListener("click", function (event) {
      if (event.target.closest("[data-close]")) closeModal();
    });

    document.addEventListener("keydown", function (event) {
      if (!root.classList.contains("is-open")) return;
      if (event.key === "Escape") {
        closeModal();
        return;
      }
      if (event.key === "Tab") trapFocus(event, root);
    });

    modal = root;
    return modal;
  }

  function trapFocus(event, root) {
    var focusable = $$("a[href], button:not([disabled]), input, select, textarea", root).filter(
      function (el) {
        return el.offsetParent !== null;
      }
    );
    if (!focusable.length) return;

    var first = focusable[0];
    var last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /**
   * openModal({ title, subtitle, html, wide })
   * Returns the dialog element.
   */
  function openModal(options) {
    var root = ensureModal();
    var dialog = $(".modal__dialog", root);

    dialog.classList.toggle("modal__dialog--wide", !!options.wide);
    $("#zvModalTitle", root).textContent = options.title || "";

    var subtitle = $("[data-subtitle]", root);
    if (options.subtitle) {
      subtitle.textContent = options.subtitle;
      subtitle.hidden = false;
    } else {
      subtitle.hidden = true;
    }

    $(".modal__body", root).innerHTML = options.html || "";

    lastFocused = document.activeElement;
    root.classList.add("is-open");
    document.body.classList.add("is-locked");

    var focusFirst = $(
      ".modal__body input, .modal__body select, .modal__body textarea, .modal__body a, .modal__body button",
      root
    );
    (focusFirst || $(".modal__close", root)).focus();

    return dialog;
  }

  function closeModal() {
    if (!modal || !modal.classList.contains("is-open")) return;
    modal.classList.remove("is-open");
    document.body.classList.remove("is-locked");
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  /* ------------------------------------------------------------------ *
   * 6. Trust block (opens instead of a form: modal + inline on pages)
   * ------------------------------------------------------------------ */
  var TRUST_ICONS = {
    samples:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8 12 3 3 8l9 5 9-5z"></path><path d="M3 8v8l9 5 9-5V8"></path></svg>',
    price:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4 12 22l-9-9V4a1 1 0 0 1 1-1h8.6z"></path><circle cx="7.5" cy="7.5" r="1.4"></circle></svg>',
    gost:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 4 6v6c0 5 3.4 9.4 8 10 4.6-.6 8-5 8-10V6l-8-4z"></path><path d="m9 12 2 2 4-4"></path></svg>',
    calc:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"></rect><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"></path></svg>',
  };

  var TRUST_POINTS = [
    {
      icon: "samples",
      bold: "Никаких котов в мешке:",
      text: " привезём живые образцы металла и цвета RAL прямо на участок",
    },
    {
      icon: "price",
      bold: "Цена не вырастет в процессе:",
      text: " фиксируем смету без скрытых доплат за доборы и крепеж",
    },
    {
      icon: "gost",
      bold: "Честная толщина металла по ГОСТ:",
      text: " защита от выгорания и ветровых нагрузок ЮФО",
    },
    {
      icon: "calc",
      bold: "Без лишних переплат:",
      text: " точный инженерный расчёт секций и столбов строго по периметру",
    },
  ];

  /**
   * Блок доверия. prefill пока не показываем: заявки уходят в MAX или звонком.
   * Вторая кнопка — заглушка под сервис обратной связи (пока tel:-ссылка).
   */
  function trustBlockHtml(prefill) {
    var items = TRUST_POINTS.map(function (point) {
      return (
        '<li class="trust__item">' +
        '<span class="trust__icon" aria-hidden="true">' +
        TRUST_ICONS[point.icon] +
        "</span>" +
        "<span><b>" + point.bold + "</b>" + point.text + "</span>" +
        "</li>"
      );
    }).join("");

    return (
      '<div class="trust">' +
      '<p class="trust__eyebrow">Гарантии до подписания договора</p>' +
      '<h3 class="trust__title">Бесплатный замер + 3D-визуализация забора на фото вашего дома</h3>' +
      '<ul class="trust__list">' + items + "</ul>" +
      '<div class="trust__actions">' +
      '<a class="btn btn--cta btn--block" href="' + MAX_URL + '" target="_blank" rel="noopener">Получить 3D-визуализацию и замер в MAX</a>' +
      '<a class="trust__alt" href="' + MAX_URL + '" target="_blank" rel="noopener">Написать в MAX для бесплатного замера</a>' +
      "</div>" +
      '<p class="trust__note">Или позвоните: <a href="' + PHONE_HREF + '">8 (911) 074-32-58</a> — ежедневно 8:00–20:00, замер бесплатно.</p>' +
      "</div>"
    );
  }

  function openRequestModal(prefill) {
    var text = prefill ? String(prefill).replace(/</g, "&lt;").trim() : "";
    if (text) {
      // Смету из калькулятора сохраняем локально: менеджер сверит её на замере.
      saveEstimate({
        message: text,
        page: window.location.pathname,
        at: new Date().toISOString(),
      });
    }

    openModal({
      title: "Бесплатный замер + 3D-визуализация",
      subtitle: "Инженер приедет с образцами металла и цветов RAL",
      html: trustBlockHtml(text),
      wide: true,
    });
  }

  // Форм на сайте больше нет: хелпер оставлен для совместимости API
  // и корректно работает со списком узлов, если форма появится позже.
  function bindRequestForms(scope) {
    var forms = Array.prototype.slice.call(
      (scope || document).querySelectorAll("[data-request-form]")
    );
    forms.forEach(function (form) {
      var phoneInput = form.querySelector("input[name=phone]");
      if (phoneInput && phoneInput.dataset.masked !== "1") {
        phoneInput.dataset.masked = "1";
        bindPhoneMask(phoneInput);
      }
    });
  }


  /* ------------------------------------------------------------------ *
   * 7. Estimate storage (calculator.js writes, request modal reads)
   * ------------------------------------------------------------------ */
  function readEstimates() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveEstimate(data) {
    try {
      var list = readEstimates();
      list.push(data);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-20)));
    } catch (e) {
      /* private mode: ignore, the form still works */
    }
  }

  /* ------------------------------------------------------------------ *
   * 8. Delegated click handlers
   * ------------------------------------------------------------------ */
  function initDelegates() {
    document.addEventListener("click", function (event) {
      // "Оставить заявку" buttons: text goes into the comment field.
      var requestBtn = event.target.closest("[data-open-request]");
      if (requestBtn) {
        event.preventDefault();
        openRequestModal(requestBtn.getAttribute("data-open-request"));
        return;
      }

      // "Write to MAX" with a prefilled estimate description.
      var maxBtn = event.target.closest("[data-max-text]");
      if (maxBtn) {
        saveEstimate({
          message: maxBtn.getAttribute("data-max-text"),
          page: window.location.pathname,
          at: new Date().toISOString(),
        });
      }

      // Inline modal content declared anywhere in the page.
      var opener = event.target.closest("[data-modal-target]");
      if (opener) {
        event.preventDefault();
        var source = document.getElementById(opener.getAttribute("data-modal-target"));
        if (source) {
          openModal({
            title: opener.getAttribute("data-modal-title") || "",
            html: source.innerHTML,
          });
          bindRequestForms();
        }
      }

      var closer = event.target.closest("[data-close-modal]");
      if (closer) {
        event.preventDefault();
        closeModal();
      }
    });
  }

  /* ------------------------------------------------------------------ *
   * 9. Images: graceful placeholder if a photo has not been uploaded yet
   * ------------------------------------------------------------------ */
  function initImageFallback() {
    $$("img[data-fallback]").forEach(function (img) {
      var show = function () {
        var box = img.closest(".model-card__media, .portfolio-card__media, .media-frame, .article-card__media");
        if (box) box.classList.add("is-empty");
        img.alt = img.getAttribute("data-fallback") || img.alt;
      };
      if (img.complete && img.naturalWidth === 0) show();
      img.addEventListener("error", show);
    });
  }

  /* ------------------------------------------------------------------ *
   * 10. Current year in the footer
   * ------------------------------------------------------------------ */
  function initYear() {
    $("[data-year]").forEach(function (el) {
      el.textContent = new Date().getFullYear();
    });
  }

  /* ------------------------------------------------------------------ *
   * 11. Cookie notice (152-ФЗ)
   * ------------------------------------------------------------------ */
  var COOKIE_KEY = "zv161_cookie_ok";

  function initCookieNotice() {
    var accepted = false;
    try {
      accepted = window.localStorage.getItem(COOKIE_KEY) === "1";
    } catch (e) {
      accepted = false;
    }
    if (accepted) return;

    var note = document.createElement("div");
    note.className = "cookie-note";
    note.setAttribute("role", "region");
    note.setAttribute("aria-label", "Уведомление об использовании файлов cookie");
    note.innerHTML =
      '<p class="cookie-note__text">Мы используем файлы cookie и обрабатываем данные ' +
      "для корректной работы сайта в соответствии с 152-ФЗ.</p>" +
      '<button class="cookie-note__btn" type="button">Хорошо</button>';

    document.body.appendChild(note);

    // Плавное появление на следующем кадре (чтобы сработал transition).
    window.requestAnimationFrame(function () {
      note.classList.add("is-visible");
    });

    var hide = function () {
      note.classList.remove("is-visible");
      note.classList.add("is-hiding");
      window.setTimeout(function () {
        if (note.parentNode) note.parentNode.removeChild(note);
      }, 320);
    };

    $(".cookie-note__btn", note).addEventListener("click", function () {
      try {
        window.localStorage.setItem(COOKIE_KEY, "1");
      } catch (e) {
        /* private mode: просто скрываем до следующего визита */
      }
      hide();
    });
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */
  function boot() {
    initNavigation();
    initHeaderShadow();
    initDelegates();
    bindRequestForms();
    initImageFallback();
    initYear();
    initCookieNotice();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  // Public API used by calculator.js and catalog pages.
  window.ZV161 = {
    $: $,
    $$: $$,
    formatMoney: formatMoney,
    plural: plural,
    formatPhone: formatPhone,
    isPhoneValid: isPhoneValid,
    bindPhoneMask: bindPhoneMask,
    openModal: openModal,
    closeModal: closeModal,
    openRequestModal: openRequestModal,
    bindRequestForms: bindRequestForms,
    saveEstimate: saveEstimate,
    readEstimates: readEstimates,
    PHONE_HREF: PHONE_HREF,
    MAX_URL: MAX_URL,
  };
})();
