/* ==========================================================================
   Zabor-Vorota 161 — calculator.js
   Инженерный калькулятор: площадь, секции, столбы, стоимость + SVG-визуал.
   Зависит от catalog-data.js (window.ZV161_DATA) и, опционально, от main.js
   (window.ZV161 — модалки, форматирование). Без сторонних библиотек.
   ========================================================================== */
(function (global) {
  "use strict";

  var DATA = global.ZV161_DATA;
  if (!DATA) {
    // catalog-data.js не подключён — молча выходим, страница остаётся рабочей.
    return;
  }

  var ENGINE = DATA.ENGINE;
  var svgSeq = 0;

  /* ------------------------------------------------------------------ *
   * Утилиты
   * ------------------------------------------------------------------ */
  function fmtMoney(value) {
    if (global.ZV161 && typeof global.ZV161.formatMoney === "function") {
      return global.ZV161.formatMoney(value);
    }
    var rounded = Math.round(Number(value) || 0);
    return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0") + " \u20BD";
  }

  function fmtNum(value, digits) {
    var n = Number(value) || 0;
    var fixed = n.toFixed(digits == null ? 1 : digits);
    return fixed.replace(".", ",").replace(/,0+$/, "").replace(/(,\d)0$/, "$1");
  }

  function plural(n, one, few, many) {
    if (global.ZV161 && typeof global.ZV161.plural === "function") {
      return global.ZV161.plural(n, one, few, many);
    }
    var mod10 = n % 10;
    var mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
    return many;
  }

  function clamp(value, min, max) {
    var n = Number(value);
    if (!isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function esc(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ------------------------------------------------------------------ *
   * Инженерная математика
   * ------------------------------------------------------------------ */
  function calculate(state) {
    var model = DATA.getModel(state.modelId);
    var price = model ? model.price : 0;

    var length = clamp(state.length, ENGINE.minLength, ENGINE.maxLength);
    var height = clamp(state.height, ENGINE.minHeight, ENGINE.maxHeight);

    var area = length * height;
    var sections = Math.ceil(length / ENGINE.sectionWidth);
    var posts = sections + 1;

    var materials = area * price;

    var optionsCost = 0;
    var chosenOptions = [];
    DATA.OPTIONS.forEach(function (option) {
      if (state.options && state.options[option.id]) {
        optionsCost += option.price;
        chosenOptions.push(option);
      }
    });

    return {
      model: model,
      price: price,
      length: length,
      height: height,
      area: area,
      sections: sections,
      posts: posts,
      materials: materials,
      optionsCost: optionsCost,
      options: chosenOptions,
      total: materials + optionsCost,
      ral: DATA.getRal(state.ralId),
    };
  }

  /* ------------------------------------------------------------------ *
   * Рисунок секции по типу забора
   * ------------------------------------------------------------------ */
  function patternFor(categoryId, modelId) {
    var id = String(modelId || "");
    if (categoryId === "3d") return "grid";
    if (categoryId === "zhalyuzi") return "blinds";
    if (categoryId === "rancho") {
      if (/linear|printech|vertical/.test(id)) return "solid";
      if (/chess/.test(id)) return "chess";
      return "slats";
    }
    if (categoryId === "dpk") {
      if (/solid/.test(id)) return "solid";
      return "planks";
    }
    if (categoryId === "mpk") return "solid";
    return "solid";
  }

  function fenceSvg(result) {
    var uid = "zvf" + ++svgSeq;
    var W = 520;
    var H = 360;
    var groundY = 300;

    var postLeftX = 78;
    var postRightX = 424;
    var postW = 18;

    var spanX1 = postLeftX + postW;
    var spanX2 = postRightX;
    var spanW = spanX2 - spanX1;

    var hPx = Math.round(result.height * 62);
    hPx = Math.max(60, Math.min(hPx, 220));
    var topY = groundY - hPx;

    var color = result.ral.hex;
    var modelCategory = result.model ? result.model.categoryId : "";
    var modelId = result.model ? result.model.id : "";
    var pattern = patternFor(modelCategory, modelId);
    // Линеарные панели рисуем отдельным рисунком: стык в стык со светлой фаской.
    if (modelCategory === "rancho" && /linear|printech|vertical/.test(modelId)) {
      pattern = "linear";
    }

    var parts = [];
    var y;
    var x;

    /* --- наполнение пролёта --- */
    if (pattern === "solid") {
      parts.push('<rect x="' + spanX1 + '" y="' + topY + '" width="' + spanW + '" height="' + hPx + '" fill="' + color + '"/>');
      // тонкая вертикальная текстура панели
      for (x = spanX1 + 26; x < spanX2; x += 26) {
        parts.push('<line x1="' + x + '" y1="' + topY + '" x2="' + x + '" y2="' + groundY + '" stroke="#000" stroke-opacity="0.09" stroke-width="1"/>');
      }
    } else if (pattern === "grid") {
      for (x = spanX1; x <= spanX2; x += 15) {
        parts.push('<line x1="' + x + '" y1="' + topY + '" x2="' + x + '" y2="' + groundY + '" stroke="' + color + '" stroke-width="1.6"/>');
      }
      for (y = groundY; y >= topY; y -= 15) {
        parts.push('<line x1="' + spanX1 + '" y1="' + y + '" x2="' + spanX2 + '" y2="' + y + '" stroke="' + color + '" stroke-width="1.6"/>');
      }
    } else if (pattern === "blinds") {
      // Жалюзи: широкие наклонные ламели внахлёст, без просвета.
      // Каждая ламель = тело 14 px + светлый блик 2 px сверху + тёмная тень 5 px снизу.
      var lamH = 14;
      var lamSlant = 9;
      for (y = groundY - 7; y > topY - lamH; y -= lamH) {
        parts.push(
          '<line x1="' + spanX1 + '" y1="' + y + '" x2="' + spanX2 + '" y2="' + (y - lamSlant) +
          '" stroke="' + color + '" stroke-width="' + lamH + '" stroke-linecap="butt"/>' +
          '<line x1="' + spanX1 + '" y1="' + (y - 6) + '" x2="' + spanX2 + '" y2="' + (y - 6 - lamSlant) +
          '" stroke="#fff" stroke-opacity="0.25" stroke-width="2" stroke-linecap="butt"/>' +
          '<line x1="' + spanX1 + '" y1="' + (y + 4.5) + '" x2="' + spanX2 + '" y2="' + (y + 4.5 - lamSlant) +
          '" stroke="#0f1714" stroke-opacity="0.55" stroke-width="5" stroke-linecap="butt"/>'
        );
      }
      // П-образные направляющие внутри столбов: полка, блик по кромке и тёмный паз.
      var guideW = 9;
      parts.push(
        '<rect x="' + spanX1 + '" y="' + topY + '" width="' + guideW + '" height="' + hPx + '" fill="' + color + '"/>' +
        '<rect x="' + spanX1 + '" y="' + topY + '" width="2" height="' + hPx + '" fill="#fff" fill-opacity="0.25"/>' +
        '<rect x="' + (spanX1 + guideW - 3) + '" y="' + topY + '" width="3" height="' + hPx + '" fill="#0f1714" fill-opacity="0.5"/>' +
        '<rect x="' + (spanX2 - guideW) + '" y="' + topY + '" width="' + guideW + '" height="' + hPx + '" fill="' + color + '"/>' +
        '<rect x="' + (spanX2 - 2) + '" y="' + topY + '" width="2" height="' + hPx + '" fill="#fff" fill-opacity="0.25"/>' +
        '<rect x="' + (spanX2 - guideW) + '" y="' + topY + '" width="3" height="' + hPx + '" fill="#0f1714" fill-opacity="0.5"/>'
      );
    } else if (pattern === "linear") {
      // Линеарные панели: 24 px стык в стык, 1 px тёмный шов и светлая фаска сверху.
      var panelH = 24;
      for (y = groundY - panelH; y > topY - panelH; y -= panelH) {
        parts.push(
          '<rect x="' + spanX1 + '" y="' + y + '" width="' + spanW + '" height="' + panelH + '" fill="' + color + '"/>' +
          '<rect x="' + spanX1 + '" y="' + y + '" width="' + spanW + '" height="1" fill="#0f1714" fill-opacity="0.45"/>' +
          '<rect x="' + spanX1 + '" y="' + (y + 1) + '" width="' + spanW + '" height="2" fill="#fff" fill-opacity="0.18"/>'
        );
      }
    } else if (pattern === "slats") {
      // Ранчо: широкие доски 18 px, лёгкая тень снизу 3 px и сквозной просвет 10 px.
      var boardH = 18;
      var boardGap = 10;
      for (y = groundY - boardH; y > topY - boardH; y -= boardH + boardGap) {
        parts.push(
          '<rect x="' + spanX1 + '" y="' + y + '" width="' + spanW + '" height="' + boardH + '" fill="' + color + '"/>' +
          '<rect x="' + spanX1 + '" y="' + (y + boardH - 3) + '" width="' + spanW + '" height="3" fill="#0f1714" fill-opacity="0.28"/>'
        );
      }
    } else if (pattern === "chess") {
      // Ранчо Шахматка: те же доски 18 px и просвет 10 px, но в шахматном порядке.
      var chessH = 18;
      var chessGap = 10;
      var half = spanW / 2;
      var i = 0;
      for (y = groundY - chessH; y > topY - chessH; y -= chessH + chessGap) {
        parts.push(
          '<rect x="' + (i % 2 === 0 ? spanX1 : spanX1 + half) + '" y="' + y + '" width="' + half +
          '" height="' + chessH + '" fill="' + color + '"/>' +
          '<rect x="' + (i % 2 === 0 ? spanX1 : spanX1 + half) + '" y="' + (y + chessH - 3) +
          '" width="' + half + '" height="3" fill="#0f1714" fill-opacity="0.28"/>'
        );
        i++;
      }
    } else if (pattern === "planks") {
      // ДПК: горизонтальные доски 20 px с зазором 3 px, светлая кромка и тёмная тень.
      var plankH = 20;
      var plankGap = 3;
      for (y = groundY - plankH; y > topY - plankH; y -= plankH + plankGap) {
        parts.push(
          '<rect x="' + spanX1 + '" y="' + y + '" width="' + spanW + '" height="' + plankH + '" fill="' + color + '"/>' +
          '<rect x="' + spanX1 + '" y="' + y + '" width="' + spanW + '" height="2" fill="#fff" fill-opacity="0.22"/>' +
          '<rect x="' + spanX1 + '" y="' + (y + plankH - 3) + '" width="' + spanW + '" height="3" fill="#0f1714" fill-opacity="0.35"/>'
        );
      }
    }

    var fillMarkup = parts.join("");

    /* --- столбы: блик по левому краю и тень по правому для объёма --- */
    var postTop = topY - 8;
    var postH = hPx + 8 + 14; // небольшой запас в землю

    function postMarkup(postX) {
      return (
        '<rect x="' + postX + '" y="' + postTop + '" width="' + postW + '" height="' + postH +
        '" fill="' + color + '" stroke="#0b1410" stroke-opacity="0.35" stroke-width="1"/>' +
        '<rect x="' + (postX + 2) + '" y="' + (postTop + 6) + '" width="4" height="' + (postH - 14) +
        '" fill="#fff" fill-opacity="0.22"/>' +
        '<rect x="' + (postX + postW - 5) + '" y="' + (postTop + 6) + '" width="4" height="' + (postH - 14) +
        '" fill="#0f1714" fill-opacity="0.35"/>'
      );
    }

    var postsMarkup = postMarkup(postLeftX) + postMarkup(postRightX);

    /* --- земля --- */
    var groundMarkup =
      '<line x1="24" y1="' + groundY + '" x2="' + (W - 24) + '" y2="' + groundY +
      '" stroke="#c8d3cc" stroke-width="2" stroke-linecap="round"/>';

    /* --- размер: высота --- */
    var dimX = 48;
    var heightLabel = fmtNum(result.height, 2) + " м";
    var heightDim =
      '<line x1="' + dimX + '" y1="' + topY + '" x2="' + dimX + '" y2="' + groundY +
      '" stroke="#8fa39a" stroke-width="1.2" marker-start="url(#' + uid + '-arrow)" marker-end="url(#' + uid + '-arrow)"/>' +
      '<text x="' + (dimX - 8) + '" y="' + (topY + hPx / 2) + '" text-anchor="end" dominant-baseline="middle" fill="#5b6b63" font-size="13" font-weight="700">' +
      heightLabel + "</text>";

    /* --- размер: пролёт --- */
    var spanY = groundY + 30;
    var spanDim =
      '<line x1="' + spanX1 + '" y1="' + spanY + '" x2="' + spanX2 + '" y2="' + spanY +
      '" stroke="#8fa39a" stroke-width="1.2" marker-start="url(#' + uid + '-arrow)" marker-end="url(#' + uid + '-arrow)"/>' +
      '<line x1="' + spanX1 + '" y1="' + (groundY + 6) + '" x2="' + spanX1 + '" y2="' + (spanY + 4) +
      '" stroke="#c8d3cc" stroke-width="1"/>' +
      '<line x1="' + spanX2 + '" y1="' + (groundY + 6) + '" x2="' + spanX2 + '" y2="' + (spanY + 4) +
      '" stroke="#c8d3cc" stroke-width="1"/>' +
      '<text x="' + (spanX1 + spanW / 2) + '" y="' + (spanY + 20) + '" text-anchor="middle" fill="#5b6b63" font-size="13" font-weight="700">' +
      fmtNum(ENGINE.sectionWidth, 1) + " м</text>";

    var label =
      "Секция " + fmtNum(ENGINE.sectionWidth, 1) + " м, высота " + fmtNum(result.height, 2) +
      " м, " + result.ral.code + " " + result.ral.name;

    return (
      '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(label) + '">' +
      "<defs>" +
      '<marker id="' + uid + '-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">' +
      '<path d="M 0 0 L 10 5 L 0 10 z" fill="#8fa39a"/></marker>' +
      '<clipPath id="' + uid + '-clip"><rect x="' + spanX1 + '" y="' + topY + '" width="' + spanW + '" height="' + hPx + '"/></clipPath>' +
      "</defs>" +
      '<g clip-path="url(#' + uid + '-clip)">' + fillMarkup + "</g>" +
      postsMarkup +
      groundMarkup +
      heightDim +
      spanDim +
      "</svg>"
    );
  }

  /* ------------------------------------------------------------------ *
   * Разметка калькулятора
   * ------------------------------------------------------------------ */
  // Все 5 категорий рисуются всегда. data-category на контейнере задаёт
  // только активную вкладку при открытии страницы — переключение свободное.
  function categoryTabs(categories, activeId) {
    return categories
      .map(function (category) {
        var active = category.id === activeId;
        return (
          '<button type="button" class="calc-tab' + (active ? " is-active" : "") +
          '" data-category="' + category.id + '" role="tab" aria-selected="' + active +
          '" tabindex="' + (active ? "0" : "-1") + '">' +
          iconSvg(category.icon) +
          "<span>" + esc(category.name) + "</span></button>"
        );
      })
      .join("");
  }

  function iconSvg(name) {
    var paths = {
      grid:
        '<path d="M3 3h18v18H3z"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
      blinds:
        '<path d="M3 5h18M3 9h18M3 13h18M3 17h18M3 21h18"/>',
      slats:
        '<path d="M3 5h18M3 11h18M3 17h18"/>',
      planks:
        '<path d="M4 3v18M9 3v18M14 3v18M19 3v18"/>',
      panel:
        '<path d="M3 3h18v18H3z"/><path d="M3 9h18"/>',
    };
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (paths[name] || paths.panel) +
      "</svg>"
    );
  }

  function ralOptions(activeId, groupName) {
    return DATA.RAL.map(function (ral) {
      return (
        '<label class="ral">' +
        '<input type="radio" name="' + groupName + '" value="' + ral.id + '"' + (ral.id === activeId ? " checked" : "") + ">" +
        '<span class="ral__box">' +
        '<span class="ral__swatch" style="--swatch:' + ral.hex + '"></span>' +
        esc(ral.name) +
        "</span></label>"
      );
    }).join("");
  }

  function optionRows(state) {
    return DATA.OPTIONS.map(function (option) {
      var checked = state.options && state.options[option.id] ? " checked" : "";
      return (
        '<label class="option">' +
        '<input type="checkbox" name="option" value="' + option.id + '"' + checked + ">" +
        "<span>" + esc(option.name) + "</span>" +
        "<b>" + fmtMoney(option.price) + "</b>" +
        "</label>"
      );
    }).join("");
  }

  function renderShell(root, uid) {
    // Presets come from the mount node so the fields match the initial state
    // (category pages mount the calculator with data-length / data-height).
    var presetLength = Number(root.getAttribute("data-length")) || ENGINE.defaultLength;
    var presetHeight = Number(root.getAttribute("data-height")) || ENGINE.defaultHeight;

    root.innerHTML =
      '<div class="calc__head">' +
      "<div>" +
      "<h2>Калькулятор забора</h2>" +
      "<p>Площадь, секции, столбы и стоимость комплектующих — онлайн</p>" +
      "</div>" +
      '<span class="badge badge--white">Без монтажа</span>' +
      "</div>" +
      '<div class="calc__body">' +
      '<div class="calc__form">' +
      '<div class="calc-step">' +
      '<span class="calc-step__label"><b>1</b>Тип забора</span>' +
      '<div class="calc-tabs" data-tabs role="tablist" aria-label="Тип забора"></div>' +
      "</div>" +
      '<div class="calc-step">' +
      '<span class="calc-step__label"><b>2</b>Модель</span>' +
      '<label class="field"><span class="sr-only">Модель забора</span>' +
      '<select class="input" data-model-select></select></label>' +
      "</div>" +
      '<div class="calc-step">' +
      '<span class="calc-step__label"><b>3</b>Длина забора</span>' +
      '<div class="field">' +
      '<label for="' + uid + '-length" class="sr-only">Длина забора в метрах</label>' +
      '<input class="input" id="' + uid + '-length" type="number" inputmode="numeric" min="' + ENGINE.minLength +
      '" max="' + ENGINE.maxLength + '" step="1" value="' + presetLength + '" data-length-input>' +
      '<input class="range" type="range" min="' + ENGINE.minLength + '" max="' + ENGINE.maxLength +
      '" step="1" value="' + presetLength + '" data-length-range aria-label="Длина забора, ползунок">' +
      '<div class="range-scale"><span>' + ENGINE.minLength + " м</span><span>" + ENGINE.maxLength + " м</span></div>" +
      "</div>" +
      "</div>" +
      '<div class="calc-step">' +
      '<span class="calc-step__label"><b>4</b>Высота</span>' +
      '<div class="choice-row" data-height-choices>' +
      ENGINE.heightPresets
        .map(function (h) {
          return (
            '<button type="button" class="choice' + (h === presetHeight ? " is-active" : "") +
            '" data-height="' + h + '">' + fmtNum(h, 1) + " м</button>"
          );
        })
        .join("") +
      "</div>" +
      '<div class="field"><label for="' + uid + '-height" class="sr-only">Точная высота в метрах</label>' +
      '<input class="input" id="' + uid + '-height" type="number" inputmode="decimal" min="' + ENGINE.minHeight +
      '" max="' + ENGINE.maxHeight + '" step="0.1" value="' + fmtNum(presetHeight, 1) +
      '" data-height-input></div>' +
      "</div>" +
      '<div class="calc-step">' +
      '<span class="calc-step__label"><b>5</b>Цвет RAL</span>' +
      '<div class="ral-list" data-ral-list></div>' +
      "</div>" +
      '<div class="calc-step">' +
      '<span class="calc-step__label"><b>6</b>Добавить к расчёту</span>' +
      '<div class="option-list" data-option-list></div>' +
      "</div>" +
      '<div class="calc-result" data-result>' +
      '<div class="calc-result__rows" data-result-rows></div>' +
      '<div class="calc-result__total"><span>Итого</span><b data-result-total>0 ₽</b></div>' +
      '<p class="calc-result__note">' + esc(ENGINE.note) + ".</p>" +
      '<button class="btn btn--cta" type="button" data-submit>Отправить расчёт на бесплатный замер</button>' +
      "</div>" +
      "</div>" +
      '<div class="calc__visual">' +
      '<div class="calc-visual__title"><span>Секция забора</span><span data-visual-ral></span></div>' +
      '<div data-svg></div>' +
      '<p class="calc-visual__caption" data-caption></p>' +
      '<p class="calc-visual__caption">Схема условная: показывает тип секции, высоту и цвет. Точные размеры фиксирует инженер на замере.</p>' +
      "</div>" +
      "</div>";
  }

  /* ------------------------------------------------------------------ *
   * Инициализация одного калькулятора
   * ------------------------------------------------------------------ */
  function initOne(root) {
    if (root.dataset.ready === "1") return;

    var uid = "zvc" + ++svgSeq;

    // Deep links from catalog pages: calculator.html?model=dpk-solid or ?category=dpk.
    // Query parameters win over the data-* attributes of the mount node.
    var params = new URLSearchParams(window.location.search);
    var presetModel = DATA.getModel(params.get("model") || root.getAttribute("data-model") || "");
    var presetCategory =
      params.get("category") ||
      root.getAttribute("data-category") ||
      DATA.CATEGORIES[0].id;
    if (presetModel) presetCategory = presetModel.categoryId;
    if (!DATA.getCategory(presetCategory)) presetCategory = DATA.CATEGORIES[0].id;

    var state = {
      categoryId: presetCategory,
      modelId: presetModel ? presetModel.id : DATA.getModels(presetCategory)[0].id,
      length: Number(root.getAttribute("data-length")) || ENGINE.defaultLength,
      height: Number(root.getAttribute("data-height")) || ENGINE.defaultHeight,
      ralId: DATA.RAL[0].id,
      options: {},
    };

    renderShell(root, uid);

    var tabs = root.querySelector("[data-tabs]");
    var modelSelect = root.querySelector("[data-model-select]");
    var lengthInput = root.querySelector("[data-length-input]");
    var lengthRange = root.querySelector("[data-length-range]");
    var heightInput = root.querySelector("[data-height-input]");
    var heightChoices = root.querySelector("[data-height-choices]");
    var ralList = root.querySelector("[data-ral-list]");
    var optionList = root.querySelector("[data-option-list]");
    var svgBox = root.querySelector("[data-svg]");
    var caption = root.querySelector("[data-caption]");
    var ralLabel = root.querySelector("[data-visual-ral]");
    var resultRows = root.querySelector("[data-result-rows]");
    var resultTotal = root.querySelector("[data-result-total]");
    var submitBtn = root.querySelector("[data-submit]");

    function renderTabs() {
      tabs.innerHTML = categoryTabs(DATA.CATEGORIES, state.categoryId);
    }

    function renderModels() {
      var models = DATA.getModels(state.categoryId);
      modelSelect.innerHTML = models
        .map(function (model) {
          return (
            '<option value="' + model.id + '"' + (model.id === state.modelId ? " selected" : "") + ">" +
            esc(model.name) + " — " + fmtMoney(model.price) + "/м²</option>"
          );
        })
        .join("");
    }

    function renderRal() {
      ralList.innerHTML = ralOptions(state.ralId, uid + "-ral");
    }

    function renderOptions() {
      optionList.innerHTML = optionRows(state);
    }

    function summaryText(result) {
      var parts = [];
      parts.push(result.model ? result.model.name : "");
      parts.push("длина " + fmtNum(result.length, 0) + " м × высота " + fmtNum(result.height, 2) + " м");
      parts.push("площадь " + fmtNum(result.area, 1) + " м²");
      parts.push(result.sections + " " + plural(result.sections, "секция", "секции", "секций"));
      parts.push(result.posts + " " + plural(result.posts, "столб", "столба", "столбов"));
      parts.push(result.ral.code + " " + result.ral.name);
      if (result.options.length) {
        parts.push("опции: " + result.options.map(function (o) { return o.name; }).join(", "));
      }
      parts.push("итого " + fmtMoney(result.total) + " (комплектующие без монтажа)");
      return parts.join(", ") + ".";
    }

    function update() {
      var result = calculate(state);

      // Панель результата
      resultRows.innerHTML =
        '<div class="calc-result__row"><span>Площадь</span><b>' + fmtNum(result.area, 1) + " м²</b></div>" +
        '<div class="calc-result__row"><span>Секций</span><b>' + result.sections + "</b></div>" +
        '<div class="calc-result__row"><span>Столбов</span><b>' + result.posts + "</b></div>" +
        '<div class="calc-result__row"><span>Цена модели</span><b>' + fmtMoney(result.price) + "/м²</b></div>" +
        '<div class="calc-result__row"><span>Материалы</span><b>' + fmtMoney(result.materials) + "</b></div>" +
        '<div class="calc-result__row"><span>Опции</span><b>' + fmtMoney(result.optionsCost) + "</b></div>";

      resultTotal.textContent = fmtMoney(result.total);

      // Визуал
      svgBox.innerHTML = fenceSvg(result);
      ralLabel.textContent = result.ral.code;
      caption.textContent =
        result.model ? result.model.name : "";

      // Кнопка отправки: актуализируем текст сметы
      var text = summaryText(result);
      submitBtn.setAttribute("data-estimate", text);
      submitBtn.setAttribute("data-max-text", text);
    }

    /* --- обработчики --- */

    function selectCategory(id) {
      if (!DATA.getCategory(id) || id === state.categoryId) return;
      var hadFocus = tabs.contains(document.activeElement);
      state.categoryId = id;
      state.modelId = DATA.getModels(id)[0].id;
      renderTabs();
      renderModels();
      update();
      // renderTabs() rebuilds the buttons, so focus has to be restored.
      if (hadFocus) {
        var fresh = tabs.querySelector('[data-category="' + id + '"]');
        if (fresh) fresh.focus();
      }
    }

    tabs.addEventListener("click", function (event) {
      var button = event.target.closest("[data-category]");
      // Ignore clicks on the mount node itself: it also carries data-category
      // (the preset), but only the tab buttons switch the category.
      if (!button || !tabs.contains(button)) return;
      selectCategory(button.getAttribute("data-category"));
    });

    // Arrow-key navigation for the tablist (accessibility, same as native tabs).
    tabs.addEventListener("keydown", function (event) {
      var key = event.key;
      if (key !== "ArrowRight" && key !== "ArrowLeft" && key !== "Home" && key !== "End") return;
      var buttons = Array.prototype.slice.call(tabs.querySelectorAll("[data-category]"));
      if (!buttons.length) return;
      event.preventDefault();
      var index = buttons.indexOf(document.activeElement);
      if (key === "Home") index = 0;
      else if (key === "End") index = buttons.length - 1;
      else if (index < 0) index = 0;
      else index = (index + (key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
      var next = buttons[index];
      selectCategory(next.getAttribute("data-category"));
      var fresh = tabs.querySelector('[data-category="' + next.getAttribute("data-category") + '"]');
      if (fresh) fresh.focus();
    });

    modelSelect.addEventListener("change", function () {
      state.modelId = modelSelect.value;
      update();
    });

    lengthInput.addEventListener("input", function () {
      var value = clamp(lengthInput.value, ENGINE.minLength, ENGINE.maxLength);
      state.length = value;
      lengthRange.value = value;
      update();
    });

    lengthInput.addEventListener("blur", function () {
      lengthInput.value = state.length;
    });

    lengthRange.addEventListener("input", function () {
      state.length = clamp(lengthRange.value, ENGINE.minLength, ENGINE.maxLength);
      lengthInput.value = state.length;
      update();
    });

    heightChoices.addEventListener("click", function (event) {
      var button = event.target.closest("[data-height]");
      if (!button) return;
      state.height = Number(button.getAttribute("data-height"));
      heightInput.value = String(state.height);
      Array.prototype.forEach.call(heightChoices.querySelectorAll("[data-height]"), function (el) {
        el.classList.toggle("is-active", Number(el.getAttribute("data-height")) === state.height);
      });
      update();
    });

    heightInput.addEventListener("input", function () {
      var raw = heightInput.value.replace(",", ".").trim();
      if (raw === "") return;
      var parsed = Number(raw);
      if (!isFinite(parsed)) return;

      state.height = clamp(parsed, ENGINE.minHeight, ENGINE.maxHeight);
      Array.prototype.forEach.call(heightChoices.querySelectorAll("[data-height]"), function (el) {
        el.classList.toggle("is-active", Number(el.getAttribute("data-height")) === state.height);
      });
      update();
    });

    heightInput.addEventListener("blur", function () {
      // input[type=number] принимает только точку в качестве разделителя.
      heightInput.value = String(state.height);
    });

    ralList.addEventListener("change", function (event) {
      var input = event.target.closest("input[type=radio]");
      if (!input) return;
      state.ralId = input.value;
      update();
    });

    optionList.addEventListener("change", function (event) {
      var input = event.target.closest("input[name=option]");
      if (!input) return;
      state.options[input.value] = input.checked;
      update();
    });

    submitBtn.addEventListener("click", function () {
      var text = submitBtn.getAttribute("data-estimate") || "";
      // Смету сохраняем локально (менеджер сверит на замере) и сразу ведём в MAX.
      if (global.ZV161 && typeof global.ZV161.saveEstimate === "function") {
        global.ZV161.saveEstimate({
          message: "Расчёт из калькулятора: " + text,
          page: window.location.pathname,
          at: new Date().toISOString(),
        });
      }
      window.open(
        (global.ZV161 && global.ZV161.MAX_URL) ||
          "https://max.ru/u/f9LHodD0cOK7oEsqHyUkn5okw9fewLmfVypkTKyVMCfaS4WWA32MJrAMAd4",
        "_blank",
        "noopener"
      );
    });

    // Все 5 вкладок рисуем сразу: data-category задаёт только активную,
    // переключение свободное на любой странице.
    renderTabs();
    renderModels();
    renderRal();
    renderOptions();
    update();

    root.dataset.ready = "1";
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */
  function boot() {
    var nodes = document.querySelectorAll("[data-calculator]");
    Array.prototype.forEach.call(nodes, initOne);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  // Публичный API: пригодится, если калькулятор нужно отрисовать динамически.
  global.ZV161Calc = {
    init: initOne,
    initAll: boot,
    calculate: calculate,
  };
})(window);
