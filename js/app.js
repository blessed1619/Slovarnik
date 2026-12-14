/* Словарник — интерфейс и маршрутизация. */
(function () {
  "use strict";

  var S = null;
  var main = document.getElementById("main");
  var lastResult = null;
  var wordsQuery = "";
  var wordsLetter = "";
  var wordsStatus = "";
  var wordsReveal = true;
  var statsScope = "all";
  var swReg = null;
  var swReloading = false;
  var hadSWController = false;
  var installPrompt = null;
  var lastSWCheck = 0;
  var persisted = null;

  var LETTER_NAMES = {};

  function db() { return window.SLOVA_DB; }
  function esc(s) { return UI.esc(s); }
  function go(hash) {
    if (location.hash === hash) route();
    else location.hash = hash;
  }

  /* ---------- Инициализация ---------- */
  function init() {
    fillTabIcons();
    registerSW();
    setupInstall();
    Store.init();
    Store.ready.then(function (res) {
      S = Store.state;
      if (res && res.mode === "memory") {
        UI.toast("Браузер не разрешил сохранение. Сделайте резервную копию в настройках.", "err");
      }
      Store.persist().then(function (ok) {
        persisted = ok;
        if (currentRoute() === "settings") renderSettings();
      });
      window.addEventListener("hashchange", route);
      document.addEventListener("themechange", function () {
        if (currentRoute() === "settings") renderSettings();
      });
      window.addEventListener("pagehide", function () { Store.flush(); });
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "hidden") Store.flush();
        else if (swReg) checkForUpdate(swReg, false);
      });
      document.addEventListener("keydown", onKey);
      document.addEventListener("click", onClick);
      main.addEventListener("input", onInput);
      main.addEventListener("change", onChange);
      route();
    });
  }

  /* ---------- PWA: service worker и обновления ---------- */
  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return; /* на file:// service worker недоступен */

    hadSWController = !!navigator.serviceWorker.controller;

    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!hadSWController) {
        hadSWController = true;
        return; /* первая установка: страницу не перезагружаем */
      }
      if (swReloading) return;
      swReloading = true;
      window.location.reload();
    });

    try {
      navigator.serviceWorker.register("sw.js").then(function (reg) {
        swReg = reg;
        if (reg.waiting && navigator.serviceWorker.controller) {
          showUpdateBar(reg);
        }
        reg.addEventListener("updatefound", function () {
          var fresh = reg.installing;
          if (!fresh) return;
          fresh.addEventListener("statechange", function () {
            if (fresh.state === "installed" && navigator.serviceWorker.controller) {
              showUpdateBar(reg);
            }
          });
        });
        checkForUpdate(reg, true);
      }).catch(function () { /* офлайн-режим не критичен для работы */ });
    } catch (e) { /* игнорируем */ }
  }

  function checkForUpdate(reg, force) {
    if (!reg) return;
    var now = Date.now();
    if (!force && now - lastSWCheck < 3600000) return;
    lastSWCheck = now;
    try {
      reg.update().catch(function () {});
    } catch (e) { /* игнорируем */ }
  }

  function showUpdateBar(reg) {
    if (document.getElementById("update-bar")) return;
    var bar = document.createElement("div");
    bar.id = "update-bar";
    bar.className = "update-bar";
    bar.setAttribute("role", "status");
    bar.innerHTML =
      '<div class="update-text"><b>Доступна новая версия</b><span>Прогресс и настройки сохранятся.</span></div>' +
      '<button class="btn btn-primary btn-update" type="button" data-act="update-app">Обновить</button>' +
      '<button class="update-close" type="button" data-act="update-dismiss" aria-label="Напомнить позже">' + UI.icon("x") + "</button>";
    document.body.appendChild(bar);
  }

  function setupInstall() {
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      installPrompt = e;
      if (currentRoute() === "settings") renderSettings();
    });
    window.addEventListener("appinstalled", function () {
      installPrompt = null;
      UI.toast("Приложение установлено на главный экран", "ok");
      if (currentRoute() === "settings") renderSettings();
    });
  }

  function isStandalone() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true;
  }

  function isIOS() {
    var ua = navigator.userAgent || "";
    return /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function fillTabIcons() {
    var map = { home: "home", words: "book", stats: "chart", settings: "settings", mistakes: "alert", accents: "spark" };
    document.querySelectorAll(".tabbar a").forEach(function (a) {
      var k = a.getAttribute("data-nav");
      var ico = a.querySelector(".tab-ico");
      if (ico && map[k]) ico.innerHTML = UI.icon(map[k]);
    });
  }

  /* ---------- Маршрутизация ---------- */
  var ROUTES = {
    "": "home",
    "#/": "home",
    "#/quiz": "quiz",
    "#/result": "result",
    "#/stats": "stats",
    "#/words": "words",
    "#/mistakes": "mistakes",
    "#/settings": "settings",
    "#/accents": "accents",
    "#/accents/quiz": "accents-quiz",
    "#/accents/result": "accents-result",
    "#/accents/stats": "accents-stats",
    "#/accents/words": "accents-words",
    "#/accents/settings": "accents-settings",
    "#/accents/mistakes": "accents-mistakes"
  };

  function currentRoute() {
    return ROUTES[location.hash] || "home";
  }

  function route() {
    S = Store.state;
    var name = currentRoute();
    var accent = name.indexOf("accents") === 0;
    if (S.session && (!S.session.queue || !S.session.queue.length)) {
      S.session = null;
      Store.saveNow();
    }
    if (name === "quiz" && !(S.session && S.session.queue.length)) {
      location.hash = "#/";
      return;
    }
    if (name === "result" && !lastResult) {
      location.hash = "#/";
      return;
    }
    if (name === "accents-quiz" && !(S.accents && S.accents.session && S.accents.session.queue.length)) {
      location.hash = "#/accents";
      return;
    }
    if (name === "accents-result" && !AccentsUI.hasResult()) {
      location.hash = "#/accents";
      return;
    }
    document.body.classList.toggle("quiz-mode", name === "quiz" || name === "accents-quiz");
    var navName = accent ? "accents" : name;
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-nav") === navName);
    });

    if (accent) AccentsUI.render(name);
    else if (name === "home") renderHome();
    else if (name === "quiz") renderQuiz();
    else if (name === "result") renderResult();
    else if (name === "stats") renderStats();
    else if (name === "words") renderWords();
    else if (name === "mistakes") renderMistakes();
    else if (name === "settings") renderSettings();

    UI.scrollTop();
  }

  /* ---------- Общие данные ---------- */
  function allForms() { return Quiz.formsIndex(); }

  function formById(fid) {
    var arr = allForms();
    for (var i = 0; i < arr.length; i++) if (arr[i].fid === fid) return arr[i];
    return null;
  }

  function progressOf(fid) { return S.progress[fid] || null; }

  function overall() {
    var total = db().meta.form_count;
    var prog = S.progress;
    var mastered = 0, learning = 0, due = 0, tried = 0;
    Object.keys(prog).forEach(function (fid) {
      var r = prog[fid];
      if (!r.attempts) return;
      tried++;
      if (SRS.isMastered(r)) mastered++;
      else learning++;
      if (SRS.isDue(r)) due++;
    });
    return {
      total: total,
      mastered: mastered,
      learning: learning,
      fresh: total - tried,
      due: due,
      accuracy: S.totals.answers ? Math.round(100 * S.totals.correct / S.totals.answers) : 0
    };
  }

  function greeting() {
    var h = new Date().getHours();
    if (h >= 5 && h < 12) return "Доброе утро";
    if (h >= 12 && h < 18) return "Добрый день";
    if (h >= 18 && h < 23) return "Добрый вечер";
    return "Доброй ночи";
  }

  function ruDate(d) {
    try {
      return d.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });
    } catch (e) {
      return UI.fmtDate(d.getTime());
    }
  }

  function ringSVG(pct, cls) {
    var C = 2 * Math.PI * 70;
    var off = C * (1 - Math.max(0, Math.min(1, pct / 100)));
    return '<svg class="ring ' + (cls || "") + '" viewBox="0 0 168 168" aria-hidden="true">' +
      '<circle class="track" cx="84" cy="84" r="70" fill="none" stroke-width="11"/>' +
      '<circle class="fill" cx="84" cy="84" r="70" fill="none" stroke-width="11" ' +
      'stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg>';
  }

  function migrationDismissed() {
    try {
      return localStorage.getItem("slovarnik.migrate.hidden") === "1";
    } catch (e) {
      return false;
    }
  }

  function pickImportFile() {
    var input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.style.display = "none";
    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      if (file) readImport(file);
      input.remove();
    });
    document.body.appendChild(input);
    input.click();
  }

  /* ---------- Главная ---------- */
  function renderHome() {
    var st = overall();
    var pct = st.total ? Math.round(100 * st.mastered / st.total) : 0;
    var session = S.session;
    var hist = S.history.slice(-4).reverse();

    var resumeHtml = "";
    if (session && session.queue.length) {
      var pr = Quiz.progress();
      resumeHtml = '<div class="resume">' +
        '<div class="qi" style="width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent-strong)">' + UI.icon("play") + "</div>" +
        '<div style="flex:1"><b>Тренировка не закончена</b><div class="small muted">' + pr.done + " из " + pr.total + " слов · " + esc(session.config.letters || "") + "</div></div>" +
        '<button class="btn btn-soft" data-act="continue">Продолжить</button>' +
      "</div>";
    }

    var lastHtml = "";
    if (hist.length) {
      lastHtml = '<div class="section-head"><h2>Последние тренировки</h2><a class="small muted" href="#/stats">Вся статистика</a></div>' +
        '<div class="history">' + hist.map(histRow).join("") + "</div>";
    }

    var migrateHtml = "";
    var hasData = Object.keys(S.progress).length > 0 || S.history.length > 0 || S.totals.answers > 0;
    if (!hasData && !migrationDismissed()) {
      migrateHtml =
        '<div class="card migrate">' +
          '<div class="migrate-text"><b>Уже занимались в другой версии?</b>' +
            '<span>Перенесите прогресс из резервной копии — слова, статистика и настройки восстановятся.</span></div>' +
          '<div class="migrate-actions">' +
            '<button class="btn btn-soft" data-act="migrate-import" type="button">Загрузить копию</button>' +
            '<button class="btn btn-quiet" data-act="migrate-dismiss" type="button">Позже</button>' +
          "</div>" +
        "</div>";
    }

    var accentCount = (window.ACCENTS_DB && window.ACCENTS_DB.meta && typeof window.ACCENTS_DB.meta.form_count === "number")
      ? window.ACCENTS_DB.meta.form_count : 0;
    var accentPromo = '<section class="card accent-promo">' +
      '<div class="accent-promo-text">' +
        '<div class="eyebrow">Второй тренажёр</div>' +
        '<h2>Ударения — задание 4</h2>' +
        '<p class="lead">' + accentCount + ' слов и форм с нормативным ударением. Отдельная статистика, повторение ошибок и клик по гласной.</p>' +
      '</div>' +
      '<a class="btn btn-primary" href="#/accents">Перейти к ударениям</a>' +
    '</section>';

    main.innerHTML =
      '<div class="screen">' +
        '<div class="home-head">' +
          '<div class="date">' + esc(ruDate(new Date())) + "</div>" +
          "<h1>" + greeting() + "</h1>" +
          '<p class="lead">' + (st.mastered ? "Продолжим: " + st.mastered + " " + UI.plural(st.mastered, ["слово", "слова", "слов"]) + " уже освоено." : "Начнём с нескольких слов — по одной букве за раз.") + "</p>" +
        "</div>" +

        '<section class="card hero">' +
          "<div>" +
            '<div class="eyebrow">Прогресс обучения</div>' +
            '<h2 style="margin-top:8px">' + st.mastered + " из " + st.total + " " + UI.plural(st.total, ["слова", "слов", "слов"]) + " освоено</h2>" +
            '<p class="lead">' + (st.due ? "К повторению сейчас: " + st.due + ". " : "") + "Точность ответов — " + st.accuracy + "%." + "</p>" +
            '<div class="bar hero-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
            '<div class="hero-actions">' +
              '<button class="btn btn-primary" data-act="start">' + UI.icon("play") + "Начать тренировку</button>" +
              '<a class="btn btn-ghost" href="#/settings">Настроить</a>' +
            "</div>" +
          "</div>" +
          '<div class="ring-wrap">' + ringSVG(pct) +
            '<div class="ring-label"><div class="big">' + pct + '%</div><div class="cap">освоено</div></div>' +
          "</div>" +
        "</section>" +

        accentPromo +

        resumeHtml +

        migrateHtml +

        '<div class="tiles">' +
          '<div class="tile"><div class="k">' + st.total + '</div><div class="t">всего слов</div></div>' +
          '<div class="tile"><div class="k">' + st.due + '</div><div class="t">ждут повторения</div></div>' +
          '<div class="tile"><div class="k">' + st.accuracy + '%</div><div class="t">точность</div></div>' +
        "</div>" +

        '<div class="quick">' +
          '<a href="#/words">' + '<div class="qi">' + UI.icon("book") + "</div><b>Список слов</b><span class=\"muted\">" + st.total + " словоформ</span></a>" +
          '<a href="#/stats">' + '<div class="qi">' + UI.icon("chart") + "</div><b>Статистика</b><span class=\"muted\">по буквам и дням</span></a>" +
          '<a href="#/mistakes">' + '<div class="qi">' + UI.icon("alert") + "</div><b>Ошибки</b><span class=\"muted\">" + Object.keys(S.progress).filter(function (f) { return S.progress[f].wrong > 0; }).length + " слов</span></a>" +
          '<a href="#/settings">' + '<div class="qi">' + UI.icon("settings") + "</div><b>Настройки</b><span class=\"muted\">" + S.settings.count + " слов за раз</span></a>" +
        "</div>" +

        lastHtml +
      "</div>";
  }

  function histRow(h) {
    var pct = h.total ? Math.round(100 * h.correct / h.total) : 0;
    return '<div class="hist-row">' +
      '<div class="d">' + esc(UI.fmtDateTime(h.at)) + "</div>" +
      '<div class="res">' + h.correct + " / " + h.total + "</div>" +
      '<div class="pct">' + pct + "% · " + esc(h.letters || "") + "</div>" +
    "</div>";
  }

  /* ---------- Квиз ---------- */
  function wordMarkup(form, index, state) {
    var out = "";
    for (var i = 0; i < form.length; i++) {
      var ch = form.charAt(i);
      if (i === index) {
        if (state === "filled" || state === "bad") {
          out += '<span class="ch mark' + (state === "bad" ? " bad" : "") + '">' + esc(ch) + "</span>";
        } else {
          out += '<span class="gap">' + esc(ch) + "</span>";
        }
      } else if (ch === " ") {
        out += '<span class="ch">&nbsp;</span>';
      } else {
        out += '<span class="ch">' + esc(ch) + "</span>";
      }
    }
    return out;
  }

  function renderQuiz() {
    var session = S.session;
    var it = Quiz.current();
    if (!session || !it) { go("#/"); return; }
    var pr = Quiz.progress();
    var answered = !!session.answered;
    var last = answered ? session.answers[session.answers.length - 1] : null;
    var ok = last && last.ok;
    var entry = it.entryId ? db().entries.filter(function (e) { return e.id === it.entryId; })[0] : null;

    var context = "";
    if (entry && entry.meaning) {
      context = '<div class="quiz-context">' + esc(entry.meaning) + "</div>";
    } else {
      context = '<div class="quiz-context plain">словарное слово</div>';
    }

    var wordSize = it.form.length > 16 ? " xlong" : it.form.length > 12 ? " long" : "";
    var wordState = answered ? (ok ? "filled" : "bad") : "empty";
    var hint = answered ? "" : (S.settings.answerMode === "input" ? "Введите пропущенную букву" : "Выберите пропущенную букву");

    var body = "";
    if (!answered) {
      if (S.settings.answerMode === "input") {
        var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
        var im = coarse && S.settings.showKeyboard ? "none" : "text";
        body = '<div class="answer-input-row">' +
            '<input class="answer-input" id="answer" type="text" inputmode="' + im + '" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="1" aria-label="Пропущенная буква" value="">' +
            '<button class="btn btn-primary" data-act="submit-answer" type="button">Проверить</button>' +
          "</div>" +
          (S.settings.showKeyboard ? keyboardHTML() : "");
      } else {
        body = '<div class="options">' + it.options.map(function (l, i) {
          return '<button class="opt" data-act="choose" data-letter="' + esc(l) + '" type="button" aria-label="Буква ' + esc(l) + '">' +
            '<span class="key">' + (i + 1) + "</span>" + esc(l) + "</button>";
        }).join("") + "</div>";
      }
    } else if (S.settings.answerMode === "input") {
      body = "";
    } else {
      body = '<div class="options">' + it.options.map(function (l) {
        var cls = "opt";
        if (l === it.letter) cls += " correct";
        else if (last && l === last.given && !ok) cls += " wrong";
        else cls += " dim";
        return '<button class="' + cls + '" disabled type="button">' + esc(l) + "</button>";
      }).join("") + "</div>";
    }

    var dc = Ortho.doubles(it.form);
    var note = "";
    if (dc.length) note = " · удвоенная согласная: " + dc.join(", ");

    var feedback = "";
    if (answered) {
      feedback = '<div class="feedback ' + (ok ? "ok" : "bad") + '">' +
        '<div class="fico">' + UI.icon(ok ? "check" : "x") + "</div>" +
        "<div>" +
          "<b>" + (ok ? "Верно" : "Почти получилось") + "</b>" +
          '<p>' + (ok
            ? "Так и пишется." + (last && last.yo ? " Обратите внимание: здесь буква ё." : "")
            : "Правильная буква — «" + esc(it.letter) + "».") + "</p>" +
          '<div class="word-note">' + wordMarkup(it.form, it.gapIndex, "filled") +
            '<span class="pattern-chip">' + esc(it.pattern) + note + "</span></div>" +
        "</div>" +
      "</div>";
    }

    main.innerHTML =
      '<div class="screen quiz-shell">' +
        '<div class="quiz-top">' +
          '<button class="icon-btn" data-act="exit-quiz" type="button" aria-label="Выйти из тренировки">' + UI.icon("x") + "</button>" +
          '<div class="quiz-count">' + Math.min(pr.done + (answered ? 0 : 1), pr.total) + " / " + pr.total + "</div>" +
          '<div class="quiz-progress"><div class="bar"><i style="width:' + pr.pct + '%"></i></div></div>' +
          (it.repeat ? '<span class="badge accent">повтор</span>' : "") +
        "</div>" +

        '<div class="card quiz-card">' +
          context +
          '<div class="word' + wordSize + (answered ? " filled" : "") + '">' + wordMarkup(it.form, it.gapIndex, wordState) + "</div>" +
          '<p class="quiz-hint">' + esc(hint) + "</p>" +
          body +
          feedback +
          (answered ? '<div class="quiz-actions"><button class="btn btn-primary" data-act="next" type="button">Дальше' + UI.icon("arrow") + "</button></div>" : "") +
        "</div>" +
      "</div>";

    if (!answered && S.settings.answerMode === "input") {
      var inp = document.getElementById("answer");
      if (inp) {
        inp.focus();
        inp.addEventListener("keydown", function (e) {
          if (e.key === "Enter") {
            e.preventDefault();
            submitAnswer();
          }
        });
      }
    }
  }

  function keyboardHTML() {
    var layout = S && S.settings && S.settings.keyboardLayout === "ytsuken" ? "ytsuken" : "alphabet";
    var rows = window.Keyboard
      ? Keyboard.rows(layout)
      : [String(Quiz.ALPHABET || "").split("")];
    function key(l) {
      return '<button type="button" data-act="key" data-letter="' + l + '">' + l + "</button>";
    }
    if (layout === "ytsuken") {
      return '<div class="keyboard keyboard-ytsuken" role="group" aria-label="Экранная клавиатура">' +
        rows.map(function (row) {
          return '<div class="keyboard-row">' + row.map(key).join("") + "</div>";
        }).join("") + "</div>";
    }
    var flat = [];
    rows.forEach(function (row) { flat = flat.concat(row); });
    return '<div class="keyboard keyboard-alphabet" role="group" aria-label="Экранная клавиатура">' +
      flat.map(key).join("") + "</div>";
  }

  function submitAnswer() {
    var inp = document.getElementById("answer");
    if (!inp) return;
    var val = inp.value.trim();
    if (!val) {
      inp.classList.add("shake");
      setTimeout(function () { inp.classList.remove("shake"); }, 340);
      return;
    }
    doAnswer(val);
  }

  function doAnswer(given) {
    var res = Quiz.answer(given);
    if (!res) return;
    renderQuiz();
  }

  function nextQuestion() {
    var more = Quiz.next();
    if (more) {
      route();
      renderQuiz();
    } else {
      finishQuiz();
    }
  }

  function finishQuiz() {
    var session = S.session;
    var mistakes = Quiz.mistakesOfSession();
    var answers = session ? session.answers.slice() : [];
    var planned = session ? session.planned : 0;
    var hist = Quiz.finish();
    lastResult = { hist: hist, mistakes: mistakes, answers: answers, planned: planned };
    go("#/result");
  }

  /* ---------- Результат ---------- */
  function renderResult() {
    if (!lastResult) { go("#/"); return; }
    var h = lastResult.hist;
    var pct = h.total ? Math.round(100 * h.correct / h.total) : 0;
    var unique = {};
    var wrong = [];
    lastResult.answers.forEach(function (a) {
      if (a.repeat) return;
      if (!a.ok && !unique[a.fid]) {
        unique[a.fid] = true;
        wrong.push(a);
      }
    });

    var wrongHtml = "";
    if (wrong.length) {
      wrongHtml = '<div class="section-head" style="margin-top:26px"><h2>Слова, которые стоит повторить</h2><span class="small muted">' + wrong.length + "</span></div>" +
        '<div class="result-list">' + wrong.map(function (w) {
          var ent = formById(w.fid);
          return '<div class="result-row">' +
            '<span class="w">' + wordMarkup(w.form, typeof w.gapIndex === "number" ? w.gapIndex : w.form.indexOf(w.letter), "filled") + "</span>" +
            '<span class="badge warn" style="margin-left:auto">ошибка</span>' +
            "</div>";
        }).join("") + "</div>";
    }

    main.innerHTML =
      '<div class="screen quiz-shell">' +
        '<div class="card pad" style="margin-top:10px">' +
          '<div class="result-head">' +
            '<div class="score-wrap">' + ringSVG(pct, "score-ring") + '<div class="score-label">' + pct + "%</div></div>" +
            "<div>" +
              '<div class="eyebrow">Тренировка завершена</div>' +
              '<h1 style="margin-top:6px">' + h.correct + " из " + h.total + "</h1>" +
              '<p class="lead">' + (pct >= 90 ? "Отличный результат." : pct >= 70 ? "Хорошо. Ещё немного — и будет твёрдо." : "Ошибки — это нормально: они вернутся в повторение.") + "</p>" +
              '<div class="row wrap small muted" style="margin-top:10px">' +
                "<span>" + pct + "% точности</span><span>·</span><span>" + esc(UI.fmtDuration(h.seconds)) + "</span>" +
                (lastResult.answers.filter(function (a) { return a.repeat; }).length ? "<span>·</span><span>повторений: " + lastResult.answers.filter(function (a) { return a.repeat; }).length + "</span>" : "") +
              "</div>" +
              '<div class="result-actions">' +
                '<button class="btn btn-primary" data-act="new-session">Ещё тренировка</button>' +
                (wrong.length ? '<button class="btn btn-soft" data-act="retry-mistakes">Повторить ошибки</button>' : "") +
                '<button class="btn btn-ghost" data-act="home">На главную</button>' +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +
        wrongHtml +
      "</div>";
  }

  /* ---------- Статистика ---------- */
  function answerStatsHtml() {
    var scope = statsScope === "words" || statsScope === "accents" ? statsScope : "all";
    var v = Stats.view(S, scope);
    var barLabel = "Правильных ответов " + v.correctPct + "%, неправильных " + v.wrongPct + "%";
    var scopes = [
      { k: "all", t: "Всё приложение", s: "Всё" },
      { k: "words", t: "Словарные слова", s: "Слова" },
      { k: "accents", t: "Ударения", s: "Ударения" }
    ];
    return '<div class="section-head"><h2>Результаты ответов</h2><span class="small muted">все попытки</span></div>' +
      '<div class="card pad answer-card">' +
        '<div class="segmented stats-scope" role="tablist" aria-label="Раздел статистики">' +
          scopes.map(function (sc) {
            return '<button role="tab" aria-label="' + sc.t + '" aria-selected="' + (scope === sc.k ? "true" : "false") + '" data-act="stats-scope" data-scope="' + sc.k + '" class="' + (scope === sc.k ? "active" : "") + '">' +
              '<span class="scope-long">' + sc.t + '</span><span class="scope-short">' + sc.s + "</span></button>";
          }).join("") +
        "</div>" +
        '<div class="answer-head">' +
          '<div><div class="answer-total">' + v.answers + '</div><div class="small muted">всего ответов · ' + esc(Stats.label(scope)) + "</div></div>" +
          '<div class="answer-acc"><div class="answer-pct">' + v.correctPct + '%</div><div class="small muted">правильных</div></div>' +
        "</div>" +
        '<div class="answer-bar" role="img" aria-label="' + esc(barLabel) + '">' +
          (v.correct ? '<i class="ok" style="width:' + v.correctPct + '%"></i>' : "") +
          (v.wrong ? '<i class="bad" style="width:' + v.wrongPct + '%"></i>' : "") +
        "</div>" +
        '<div class="answer-legend">' +
          '<div class="item ok"><span class="dot"></span><span class="lbl">Правильные</span><b class="n">' + v.correct + '</b><span class="pct">' + v.correctPct + "%</span></div>" +
          '<div class="item bad"><span class="dot"></span><span class="lbl">Неправильные</span><b class="n">' + v.wrong + '</b><span class="pct">' + v.wrongPct + "%</span></div>" +
        "</div>" +
        '<div class="note">' + (v.answers ? "" : "Пока нет ответов. ") + "Считаются все отправленные ответы, включая повторы; открытие вопроса и повторное нажатие после ответа не учитываются.</div>" +
      "</div>";
  }

  function renderStats() {
    var st = overall();
    var letters = db().meta.letter_counts;
    var letterRows = Object.keys(letters).map(function (L) {
      var total = 0, mastered = 0;
      allForms().forEach(function (f) {
        if (f.initial !== L) return;
        total++;
        if (SRS.isMastered(S.progress[f.fid])) mastered++;
      });
      var pct = total ? Math.round(100 * mastered / total) : 0;
      return '<div class="letter-cell">' +
        '<div class="top"><span class="L">' + esc(L) + '</span><span class="n">' + mastered + "/" + total + "</span></div>" +
        '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
      "</div>";
    }).join("");

    var hist = S.history.slice().reverse();
    var histHtml = hist.length
      ? '<div class="history">' + hist.map(histRow).join("") + "</div>"
      : '<div class="empty">Пока нет завершённых тренировок.</div>';

    var mistakeCount = Object.keys(S.progress).filter(function (f) { return S.progress[f].wrong > 0; }).length;

    main.innerHTML =
      '<div class="screen">' +
        '<div class="home-head"><div class="date">Статистика</div><h1>Как идёт обучение</h1>' +
        '<p class="lead">Освоенное слово — это слово, которое вы уверенно повторили несколько раз с интервалом. Это не то же самое, что просто правильные ответы.</p></div>' +

        '<div class="kpis">' +
          '<div class="card kpi"><div class="k">' + st.total + '</div><div class="t">слов в базе</div><div class="sub">' + db().meta.entry_count + " словарных групп</div></div>" +
          '<div class="card kpi"><div class="k">' + st.mastered + '</div><div class="t">освоено</div><div class="sub">' + Math.round(100 * st.mastered / st.total) + "% от базы</div></div>" +
          '<div class="card kpi"><div class="k">' + (st.total - st.mastered) + '</div><div class="t">не освоено</div><div class="sub">' + st.learning + " уже начаты, " + st.fresh + " новых</div></div>" +
          '<div class="card kpi"><div class="k">' + st.accuracy + '%</div><div class="t">точность ответов</div><div class="sub">' + S.totals.correct + " из " + S.totals.answers + " ответов</div></div>" +
        "</div>" +

        '<div class="section-head"><h2>Освоение по буквам</h2><span class="small muted">освоено / всего</span></div>' +
        '<div class="card pad"><div class="letter-table">' + letterRows + "</div>" +
          '<div class="note">Слова с ошибками: ' + mistakeCount + ". Ожидают повторения: " + st.due + ".</div>" +
        "</div>" +

        answerStatsHtml() +

        '<div class="section-head"><h2>История тренировок</h2><span class="small muted">' + S.history.length + " " + UI.plural(S.history.length, ["запись", "записи", "записей"]) + "</span></div>" +
        histHtml +
      "</div>";
  }

  /* ---------- Список слов ---------- */
  function statusOfWord(fid) {
    var r = S.progress[fid];
    return SRS.statusOf(r);
  }

  function filteredWords() {
    var q = wordsQuery.trim().toLowerCase().replace(/ё/g, "е");
    return allForms().filter(function (f) {
      if (wordsLetter && f.initial !== wordsLetter) return false;
      if (wordsStatus && statusOfWord(f.fid) !== wordsStatus) return false;
      if (q) {
        var hay = (f.form + " " + f.entry.forms.join(" ") + " " + (f.entry.meaning || "")).toLowerCase().replace(/ё/g, "е");
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function renderWords() {
    var list = filteredWords();
    var letters = Object.keys(db().meta.letter_counts);
    var statuses = [
      { k: "", t: "Все" },
      { k: "new", t: "Новые" },
      { k: "learning", t: "Учатся" },
      { k: "review", t: "Повторение" },
      { k: "mastered", t: "Освоенные" }
    ];

    var rows = list.map(function (f) {
      var st = statusOfWord(f.fid);
      var r = S.progress[f.fid];
      var acc = r && r.attempts ? Math.round(100 * r.correct / r.attempts) : null;
      var shown = wordsReveal ? f.form : f.form.charAt(0) + "…";
      return '<button class="word-item" data-act="word-open" data-fid="' + esc(f.fid) + '" type="button">' +
        '<span class="dot ' + st + '"></span>' +
        '<span style="flex:1;min-width:0">' +
          '<span class="wform">' + esc(shown) + "</span>" +
          '<span class="wmeta"> · ' + esc(f.entry.forms.length > 1 ? f.entry.forms.filter(function (x) { return x !== f.form; }).slice(0, 2).join(", ") : (f.entry.meaning || "словарное слово")) + "</span>" +
        "</span>" +
        (acc !== null ? '<span class="small muted">' + acc + "%</span>" : '<span class="small muted">—</span>') +
      "</button>";
    }).join("");

    main.innerHTML =
      '<div class="screen">' +
        '<div class="home-head" style="margin-bottom:18px"><div class="date">Словарь</div><h1>Словарные слова</h1>' +
        '<p class="lead">' + db().meta.form_count + " словоформ из " + db().meta.entry_count + " групп. Источники: основной список ФИПИ и дополнительный список Цыбулько–Дощинского.</p></div>" +

        '<div class="filters">' +
          '<div class="search">' + UI.icon("search") +
            '<input id="word-search" type="search" placeholder="Найти слово или значение" value="' + esc(wordsQuery) + '" aria-label="Поиск по словарю">' +
          "</div>" +
          '<div class="chips">' + statuses.map(function (s) {
            return '<button class="chip' + (wordsStatus === s.k ? " active" : "") + '" data-act="filter-status" data-status="' + s.k + '">' + s.t + "</button>";
          }).join("") + "</div>" +
          '<div class="chips">' +
            '<button class="chip letter' + (wordsLetter === "" ? " active" : "") + '" data-act="filter-letter" data-letter="">Все</button>' +
            letters.map(function (L) {
              return '<button class="chip letter' + (wordsLetter === L ? " active" : "") + '" data-act="filter-letter" data-letter="' + esc(L) + '">' + esc(L.toUpperCase()) + "</button>";
            }).join("") +
          "</div>" +
        "</div>" +

        '<div class="row" style="margin-bottom:6px">' +
          '<span class="small muted">Найдено: ' + list.length + "</span>" +
          '<span class="spacer"></span>' +
          '<button class="btn btn-quiet small" data-act="toggle-reveal">' + (wordsReveal ? "Скрыть написание" : "Показать написание") + "</button>" +
        "</div>" +

        '<div class="card" style="padding:6px 18px"><div class="wordlist">' + (rows || '<div class="empty"><h3>Ничего не найдено</h3><p class="small">Измените запрос или фильтр по букве.</p></div>') + "</div></div>" +
      "</div>";
  }

  /* ---------- Ошибки ---------- */
  function mistakeList() {
    var res = [];
    Object.keys(S.progress).forEach(function (fid) {
      var r = S.progress[fid];
      if (!r.wrong) return;
      var f = formById(fid);
      if (!f) return;
      res.push({ fid: fid, form: f.form, entry: f.entry, rec: r });
    });
    res.sort(function (a, b) {
      if (b.rec.wrong !== a.rec.wrong) return b.rec.wrong - a.rec.wrong;
      return (a.rec.last || 0) - (b.rec.last || 0);
    });
    return res;
  }

  function renderMistakes() {
    var list = mistakeList();
    var due = list.filter(function (x) { return SRS.isDue(x.rec); }).length;

    var rows = list.map(function (x) {
      var st = SRS.statusOf(x.rec);
      return '<button class="word-item" data-act="word-open" data-fid="' + esc(x.fid) + '" type="button">' +
        '<span class="dot ' + st + '"></span>' +
        '<span style="flex:1;min-width:0"><span class="wform">' + esc(x.form) + "</span>" +
          '<span class="wmeta"> · ошибок ' + x.rec.wrong + " · " + esc(SRS.statusTitle[st]) + "</span></span>" +
        (SRS.isDue(x.rec) ? '<span class="badge accent">сейчас</span>' : '<span class="badge">' + esc(UI.fmtDue(x.rec.due)) + "</span>") +
      "</button>";
    }).join("");

    main.innerHTML =
      '<div class="screen">' +
        '<div class="home-head" style="margin-bottom:18px"><div class="date">Повторение</div><h1>Слова с ошибками</h1>' +
        '<p class="lead">' + (list.length ? "Эти слова возвращаются в тренировку, пока вы не ответите на них уверенно несколько раз. Сейчас к повторению готовы " + due + "." : "Здесь появятся слова, в которых были ошибки. Пока список пуст.") + "</p></div>" +

        (list.length ?
          '<div class="row wrap" style="margin-bottom:18px">' +
            '<button class="btn btn-primary" data-act="train-mistakes">' + UI.icon("play") + "Тренировать ошибки</button>" +
            '<span class="small muted">' + list.length + " " + UI.plural(list.length, ["слово", "слова", "слов"]) + "</span>" +
          "</div>" : "") +

        (list.length ? '<div class="card" style="padding:6px 18px"><div class="wordlist">' + rows + "</div></div>" :
          '<div class="card empty"><h3>Ошибок пока нет</h3><p class="small">После тренировки сюда попадут слова, требующие внимания.</p>' +
          '<div style="margin-top:16px"><button class="btn btn-soft" data-act="start">Начать тренировку</button></div></div>') +
      "</div>";
  }

  /* ---------- Настройки ---------- */
  function renderSettings() {
    var s = S.settings;
    var present = Object.keys(db().meta.letter_counts);
    var rangeLetters = String(Quiz.ALPHABET || "").split("");
    var poolSize = Quiz.pool().length;
    var modeNames = { single: "Одна", multi: "Несколько", range: "Диапазон", all: "Все" };
    var standalone = isStandalone();
    var swReady = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
    var themeNow = (window.Theme && Theme.current()) || "newyear";

    var installBlock;
    if (standalone) {
      installBlock = '<div class="note">Приложение открыто в отдельном окне. Новые версии подхватываются автоматически — при выходе обновления появится кнопка «Обновить».</div>';
    } else if (installPrompt) {
      installBlock = '<div class="data-actions"><button class="btn btn-soft" data-act="install" type="button">' + UI.icon("download") + "Установить приложение</button></div>";
    } else if (isIOS()) {
      installBlock = '<div class="note">iPhone и iPad: откройте сайт в Safari, нажмите «Поделиться» → «На экран „Домой“». Приложение запустится без адресной строки.</div>';
    } else {
      installBlock = '<div class="note">Откройте меню браузера и выберите «Установить приложение» (Chrome) или «Добавить на главный экран». После установки адресная строка исчезнет.</div>';
    }

    var picker = "";
    if (s.letters.mode === "single" || s.letters.mode === "multi") {
      picker = '<div class="letter-picker">' + present.map(function (L) {
        var on = s.letters.list.indexOf(L) !== -1;
        return '<button class="chip letter' + (on ? " active" : "") + '" data-act="pick-letter" data-letter="' + esc(L) + '">' + esc(L.toUpperCase()) + "</button>";
      }).join("") + "</div>" +
      '<div class="note">' + (s.letters.mode === "single" ? "Можно выбрать только одну букву — новая заменит предыдущую." : "Можно отметить несколько букв.") + "</div>";
    } else if (s.letters.mode === "range") {
      picker = '<div class="row wrap" style="margin-top:12px">' +
        '<label class="small muted">с</label>' +
        '<select class="select" data-act="range-from">' + rangeLetters.map(function (L) {
          return '<option value="' + esc(L) + '"' + (s.letters.from === L ? " selected" : "") + ">" + esc(L.toUpperCase()) + "</option>";
        }).join("") + "</select>" +
        '<label class="small muted">по</label>' +
        '<select class="select" data-act="range-to">' + rangeLetters.map(function (L) {
          return '<option value="' + esc(L) + '"' + (s.letters.to === L ? " selected" : "") + ">" + esc(L.toUpperCase()) + "</option>";
        }).join("") + "</select>" +
      "</div>";
    } else {
      picker = '<div class="note">Выбраны все слова базы: ' + poolSize + ".</div>";
    }

    var counts = [10, 20, 30, 50];

    main.innerHTML =
      '<div class="screen settings">' +
        '<div class="home-head" style="margin-bottom:6px"><div class="date">Настройки</div><h1>Под себя</h1>' +
        '<p class="lead">Изменения сохраняются сразу и остаются после закрытия приложения.</p></div>' +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Количество слов</h3><p>Сколько слов в одной тренировке.</p></div>' +
            '<span class="badge accent">' + poolSize + " доступно</span></div>" +
          '<div class="setting-body">' +
            '<div class="num-row">' +
              counts.map(function (n) {
                return '<button class="chip' + (s.count === n ? " active" : "") + '" data-act="set-count" data-count="' + n + '">' + n + "</button>";
              }).join("") +
              '<input class="num-input" id="count-input" type="number" min="4" max="409" step="1" value="' + s.count + '" aria-label="Своё количество слов">' +
              '<span class="small muted">или своё число</span>' +
            "</div>" +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Начальные буквы</h3><p>Слова отбираются по первой букве. По умолчанию — диапазон А–Г.</p></div></div>' +
          '<div class="setting-body">' +
            '<div class="segmented">' + ["single", "multi", "range", "all"].map(function (m) {
              return '<button data-act="letter-mode" data-mode="' + m + '" class="' + (s.letters.mode === m ? "active" : "") + '">' + modeNames[m] + "</button>";
            }).join("") + "</div>" +
            picker +
            '<div class="note">Подходящих слов: ' + poolSize + " из " + db().meta.form_count + ".</div>" +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Тренировка</h3><p>Формат ответа и порядок слов.</p></div></div>' +
          '<div class="setting-body">' +
            '<div class="switch-row"><div class="lbl"><b>Режим ответа</b><span>Выбор буквы или самостоятельный ввод</span></div>' +
              '<div class="segmented">' +
                '<button data-act="answer-mode" data-mode="choice" class="' + (s.answerMode === "choice" ? "active" : "") + '">Выбор</button>' +
                '<button data-act="answer-mode" data-mode="input" class="' + (s.answerMode === "input" ? "active" : "") + '">Ввод</button>' +
              "</div>" +
            "</div>" +
            '<div class="switch-row"><div class="lbl"><b>Перемешивать слова</b><span>Иначе — по алфавиту</span></div>' +
              '<button class="switch' + (s.shuffle ? " on" : "") + '" data-act="toggle" data-key="shuffle" aria-label="Перемешивать слова"></button></div>' +
            '<div class="switch-row"><div class="lbl"><b>Экранная клавиатура</b><span>Помогает при вводе на телефоне</span></div>' +
              '<button class="switch' + (s.showKeyboard ? " on" : "") + '" data-act="toggle" data-key="showKeyboard" aria-label="Экранная клавиатура"></button></div>' +
            '<div class="switch-row"><div class="lbl"><b>Раскладка клавиатуры</b><span>Влияет только на расположение клавиш</span></div>' +
              '<div class="segmented">' +
                '<button data-act="keyboard-layout" data-layout="alphabet" class="' + (s.keyboardLayout !== "ytsuken" ? "active" : "") + '">Алфавитная</button>' +
                '<button data-act="keyboard-layout" data-layout="ytsuken" class="' + (s.keyboardLayout === "ytsuken" ? "active" : "") + '">ЙЦУКЕН</button>' +
              "</div>" +
            "</div>" +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Оформление</h3><p>Тема всего приложения. На ответы, прогресс и статистику не влияет.</p></div></div>' +
          '<div class="setting-body">' +
            '<div class="switch-row"><div class="lbl"><b>Тема</b><span>Меняется сразу, без перезапуска</span></div>' +
              '<div class="segmented">' +
                '<button data-act="theme" data-choice="normal" class="' + (themeNow === "normal" ? "active" : "") + '">Обычная</button>' +
                '<button data-act="theme" data-choice="newyear" class="' + (themeNow === "newyear" ? "active" : "") + '">Новогодняя</button>' +
              "</div>" +
            "</div>" +
            '<div class="note">Новогодняя тема действует до 20 января 2027 включительно. С 21 января включается обычная; новогоднюю можно выбрать вручную.</div>' +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Повторение ошибок</h3><p>Ошибочное слово возвращается через несколько вопросов и позже — по интервалам.</p></div></div>' +
          '<div class="setting-body">' +
            '<div class="switch-row"><div class="lbl"><b>Включить повторение</b><span>Выключение не стирает накопленную статистику</span></div>' +
              '<button class="switch' + (s.srs ? " on" : "") + '" data-act="toggle" data-key="srs" aria-label="Повторение ошибок"></button></div>' +
            '<div class="switch-row"><div class="lbl"><b>Только ошибочные слова</b><span>В тренировку попадут слова, где уже были ошибки</span></div>' +
              '<button class="switch' + (s.onlyMistakes ? " on" : "") + '" data-act="toggle" data-key="onlyMistakes" aria-label="Только ошибочные слова"></button></div>' +
            '<div class="switch-row"><div class="lbl"><b>Только неосвоенные</b><span>Исключить слова со статусом «освоено»</span></div>' +
              '<button class="switch' + (s.onlyUnmastered ? " on" : "") + '" data-act="toggle" data-key="onlyUnmastered" aria-label="Только неосвоенные"></button></div>' +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Приложение</h3><p>Устанавливается на главный экран, открывается в отдельном окне и работает офлайн.</p></div>' +
            (standalone ? '<span class="badge ok">установлено</span>' : '<span class="badge">в браузере</span>') + "</div>" +
          '<div class="setting-body">' +
            installBlock +
            '<div class="data-actions" style="margin-top:12px">' +
              '<button class="btn btn-quiet" data-act="check-update" type="button">' + UI.icon("refresh") + "Проверить обновления</button>" +
            "</div>" +
            '<div class="note">Офлайн-режим: ' + (swReady ? "включён, приложение работает без сети" : "включится после первого открытия по сети") + ".</div>" +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Данные</h3><p>Статистика хранится только на этом устройстве. Резервная копия — единственный способ перенести её.</p></div>' +
            '<span class="badge">' + esc(Store.storageLabel()) + "</span></div>" +
          '<div class="setting-body">' +
            '<div class="data-actions">' +
              '<button class="btn btn-soft" data-act="export">' + UI.icon("download") + "Скачать копию</button>" +
              '<button class="btn btn-ghost" data-act="import">' + UI.icon("upload") + "Загрузить копию</button>" +
              '<button class="btn btn-quiet" data-act="reset" style="color:var(--err)">' + UI.icon("trash") + "Сбросить всё</button>" +
            "</div>" +
            '<input type="file" id="import-file" accept=".json,application/json" hidden>' +
            '<div class="note">Хранилище: ' + esc(Store.storageLabel()) + " · защита от вытеснения: " +
              (persisted === true ? "да" : persisted === false ? "нет" : "проверяется") +
              ". Слов в базе: " + db().meta.form_count + ", групп: " + db().meta.entry_count + ". Последнее сохранение: " + esc(UI.fmtDateTime(S.updatedAt)) + ".</div>" +
            '<div class="note">На iPhone, если файл не сохранился, откройте его через «Поделиться» и выберите «Сохранить в Файлы».</div>' +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>О приложении</h3><p>Словарник — локальный тренажёр словарных слов к заданию 9 ЕГЭ. Работает без интернета и без аккаунта.</p></div></div>' +
          '<div class="setting-body small muted">' +
            "Версия 1.2 · словарные слова: основной список ФИПИ (193 группы) и дополнительный список Цыбулько–Дощинского (64 группы). Ударения: 191 группа и 219 форм по орфоэпическому списку ФИПИ – 2026." +
            '<div class="note">Проверяемая буква подбирается автоматически по правилам русской орфографии; в карточке слова её можно изменить вручную.</div>' +
          "</div>" +
        "</section>" +
      "</div>";
  }

  /* ---------- Карточка слова ---------- */
  function openWord(fid) {
    var f = formById(fid);
    if (!f) return;
    var r = S.progress[fid];
    var st = SRS.statusOf(r);
    var gap = Ortho.makeGap(f.form, r ? r.attempts : 0, S.overrides[fid]);
    var acc = r && r.attempts ? Math.round(100 * r.correct / r.attempts) : 0;

    var letters = f.form.split("").filter(function (ch) { return /[а-яё]/.test(ch); });
    var uniq = [];
    letters.forEach(function (ch) { if (uniq.indexOf(ch) === -1) uniq.push(ch); });

    var src = f.entry.sources.map(function (s) { return s === "main" ? "основной список" : "дополнительный список"; }).join(", ");

    var body =
      '<div class="detail-word">' + wordMarkup(f.form, gap.index, "filled") + "</div>" +
      '<div class="row wrap"><span class="badge">' + esc(SRS.statusTitle[st]) + "</span>" +
        '<span class="badge">' + esc(gap.pattern) + "</span>" +
        (f.entry.meaning ? '<span class="badge accent">' + esc(f.entry.meaning) + "</span>" : "") +
      "</div>" +

      '<dl class="kv">' +
        "<dt>Группа</dt><dd>" + esc(f.entry.forms.join(", ")) + "</dd>" +
        "<dt>Источник</dt><dd>" + esc(src) + "</dd>" +
        "<dt>Попытки</dt><dd>" + (r ? r.attempts : 0) + " · правильно " + (r ? r.correct : 0) + " · ошибок " + (r ? r.wrong : 0) + "</dd>" +
        "<dt>Серия</dt><dd>" + (r ? r.streak : 0) + " " + UI.plural(r ? r.streak : 0, ["правильный ответ подряд", "правильных ответа подряд", "правильных ответов подряд"]) + "</dd>" +
        "<dt>Точность</dt><dd>" + (r && r.attempts ? acc + "%" : "—") + "</dd>" +
        "<dt>Последний раз</dt><dd>" + esc(UI.fmtRelative(r ? r.last : 0)) + "</dd>" +
        "<dt>Повторение</dt><dd>" + (r && r.box < 4 ? esc(UI.fmtDue(r.due)) : "не требуется") + "</dd>" +
        (f.entry.src_note ? "<dt>Примечание</dt><dd>" + esc(f.entry.src_note) + "</dd>" : "") +
      "</dl>" +

      '<div style="margin-top:18px"><div class="small muted" style="margin-bottom:6px">Проверяемая буква в тренировке</div>' +
        '<div class="chips">' + uniq.map(function (ch) {
          return '<button class="chip letter' + (ch === gap.letter ? " active" : "") + '" data-act="set-gap" data-fid="' + esc(fid) + '" data-letter="' + esc(ch) + '">' + esc(ch) + "</button>";
        }).join("") + "</div>" +
        '<div class="note">Можно выбрать другую букву, если автоматический выбор кажется спорным.</div>' +
      "</div>";

    var m = UI.modal({
      title: f.form,
      body: body,
      footer: '<button class="btn btn-ghost" data-close type="button">Закрыть</button>' +
              '<button class="btn btn-primary" data-train type="button">Тренировать слово</button>'
    });

    m.el.querySelector("[data-train]").addEventListener("click", function () {
      m.close();
      startSession({ fids: [fid] });
    });
  }

  /* ---------- Запуск тренировки ---------- */
  function startSession(opts) {
    opts = opts || {};
    var s = S.settings;

    /* 1. незаконченная тренировка */
    if (!opts.force && S.session && S.session.queue.length) {
      UI.confirm({
        title: "Начать новую тренировку?",
        text: "Незаконченная тренировка будет закрыта. Ответы из неё уже сохранены в статистике.",
        confirmLabel: "Начать новую",
        danger: false
      }).then(function (ok) {
        if (!ok) return;
        var copy = {};
        Object.keys(opts).forEach(function (k) { copy[k] = opts[k]; });
        copy.force = true;
        startSession(copy);
      });
      return;
    }

    /* 2. сколько слов доступно */
    var available = opts.fids ? opts.fids.length : Quiz.pool().length;
    if (available === 0) {
      UI.modal({
        title: "Нет подходящих слов",
        body: '<p class="lead" style="margin-top:0">С текущими фильтрами не осталось ни одного слова.</p>' +
              '<p class="small muted">Проверьте буквы, режим «только ошибочные» или «только неосвоенные».</p>',
        footer: '<button class="btn btn-ghost" data-close type="button">Закрыть</button>' +
                '<button class="btn btn-primary" data-go type="button">В настройки</button>'
      }).el.querySelector("[data-go]").addEventListener("click", function () {
        UI.closeModal();
        go("#/settings");
      });
      return;
    }

    var requested = opts.count || (opts.fids ? opts.fids.length : s.count);

    /* 3. слов меньше, чем просили */
    if (!opts.fids && available < requested && !opts.countConfirmed) {
      var m = UI.modal({
        title: "Слов меньше, чем задано",
        body: '<p class="lead" style="margin-top:0">Для выбранных букв доступно ' + available + " " + UI.plural(available, ["слово", "слова", "слов"]) + ", а в настройках указано " + requested + ".</p>" +
              '<p class="small muted">Можно начать тренировку с ' + available + " " + UI.plural(available, ["словом", "словами", "словами"]) + " или изменить настройки.</p>",
        footer: '<button class="btn btn-ghost" data-close type="button">Отмена</button>' +
                '<button class="btn btn-primary" data-go type="button">Начать с ' + available + "</button>"
      });
      m.el.querySelector("[data-go]").addEventListener("click", function () {
        UI.closeModal();
        var copy = {};
        Object.keys(opts).forEach(function (k) { copy[k] = opts[k]; });
        copy.count = available;
        copy.countConfirmed = true;
        copy.force = true;
        startSession(copy);
      });
      return;
    }

    var count = Math.min(requested, available);
    S.session = Quiz.create(count, opts);
    Store.saveNow();
    go("#/quiz");
  }

  function startMistakes() {
    var fids = mistakeList().map(function (x) { return x.fid; });
    if (!fids.length) { UI.toast("Ошибочных слов пока нет"); return; }
    startSession({ fids: fids, count: fids.length });
  }

  /* ---------- События ---------- */
  function onClick(e) {
    var t = e.target.closest("[data-act]");
    if (!t) return;
    var act = t.getAttribute("data-act");
    var s = S.settings;

    if (act === "start") { startSession(); }
    else if (act === "continue") { go("#/quiz"); }
    else if (act === "new-session") { lastResult = null; go("#/"); setTimeout(function () { startSession(); }, 60); }
    else if (act === "home") { lastResult = null; go("#/"); }
    else if (act === "exit-quiz") { askExit(); }
    else if (act === "next") { nextQuestion(); }
    else if (act === "choose") { doAnswer(t.getAttribute("data-letter")); }
    else if (act === "submit-answer") { submitAnswer(); }
    else if (act === "key") {
      var inp = document.getElementById("answer");
      if (inp) {
        inp.value = t.getAttribute("data-letter");
        inp.focus();
      }
    }
    else if (act === "toggle") {
      var key = t.getAttribute("data-key");
      if (key === "showKeyboard" || key === "shuffle" || key === "srs" || key === "onlyMistakes" || key === "onlyUnmastered") {
        s[key] = !s[key];
        t.classList.toggle("on", s[key]);
        Store.touch();
        if (key === "onlyMistakes" || key === "onlyUnmastered") renderSettings();
      }
    }
    else if (act === "answer-mode") {
      s.answerMode = t.getAttribute("data-mode");
      Store.touch();
      renderSettings();
    }
    else if (act === "keyboard-layout") {
      s.keyboardLayout = t.getAttribute("data-layout") === "ytsuken" ? "ytsuken" : "alphabet";
      Store.touch();
      renderSettings();
    }
    else if (act === "theme") {
      var choice = t.getAttribute("data-choice") === "newyear" ? "newyear" : "normal";
      if (window.Theme) Theme.set(choice);
      else renderSettings();
    }
    else if (act === "set-count") {
      s.count = parseInt(t.getAttribute("data-count"), 10) || 20;
      Store.touch();
      renderSettings();
    }
    else if (act === "letter-mode") {
      var mode = t.getAttribute("data-mode");
      s.letters.mode = mode;
      if (mode === "single") {
        s.letters.list = s.letters.list.length ? [s.letters.list[0]] : [s.letters.from || "а"];
      }
      if (mode === "multi" && !s.letters.list.length) {
        s.letters.list = [s.letters.from || "а"];
      }
      Store.touch();
      renderSettings();
    }
    else if (act === "pick-letter") {
      var L = t.getAttribute("data-letter");
      if (s.letters.mode === "single") s.letters.list = [L];
      else {
        var i = s.letters.list.indexOf(L);
        if (i === -1) s.letters.list.push(L);
        else s.letters.list.splice(i, 1);
      }
      Store.touch();
      renderSettings();
    }
    else if (act === "filter-status") { wordsStatus = t.getAttribute("data-status"); renderWords(); }
    else if (act === "stats-scope") {
      var scope = t.getAttribute("data-scope");
      statsScope = scope === "words" || scope === "accents" ? scope : "all";
      renderStats();
    }
    else if (act === "filter-letter") { wordsLetter = t.getAttribute("data-letter"); renderWords(); }
    else if (act === "toggle-reveal") { wordsReveal = !wordsReveal; renderWords(); }
    else if (act === "word-open") { openWord(t.getAttribute("data-fid")); }
    else if (act === "set-gap") {
      var fid = t.getAttribute("data-fid");
      S.overrides[fid] = t.getAttribute("data-letter");
      Store.touch();
      UI.closeModal();
      UI.toast("Проверяемая буква сохранена");
      if (currentRoute() === "words") renderWords();
    }
    else if (act === "train-mistakes") { startMistakes(); }
    else if (act === "retry-mistakes") {
      var fids = (lastResult ? lastResult.mistakes : Quiz.mistakesOfSession()).map(function (m) { return m.fid; });
      lastResult = null;
      startSession({ fids: fids, count: fids.length });
    }
    else if (act === "export") { exportData(); }
    else if (act === "import") {
      var inp = document.getElementById("import-file");
      if (inp) inp.click();
    }
    else if (act === "reset") { askReset(); }
    else if (act === "install") { promptInstall(); }
    else if (act === "check-update") { checkUpdatesManually(); }
    else if (act === "update-app") { applyUpdate(); }
    else if (act === "update-dismiss") {
      var bar = document.getElementById("update-bar");
      if (bar) bar.remove();
    }
    else if (act === "migrate-import") { pickImportFile(); }
    else if (act === "migrate-dismiss") {
      try { localStorage.setItem("slovarnik.migrate.hidden", "1"); } catch (err) {}
      renderHome();
    }
  }

  function promptInstall() {
    if (!installPrompt) {
      UI.toast("Установка недоступна: откройте меню браузера");
      return;
    }
    var prompt = installPrompt;
    installPrompt = null;
    prompt.prompt();
    prompt.userChoice.then(function (choice) {
      if (choice && choice.outcome === "accepted") {
        UI.toast("Приложение установлено", "ok");
      }
      if (currentRoute() === "settings") renderSettings();
    }).catch(function () {});
  }

  function applyUpdate() {
    var reg = swReg;
    if (reg && reg.waiting) {
      reg.waiting.postMessage({ type: "SKIP_WAITING" });
    } else {
      window.location.reload();
    }
  }

  function checkUpdatesManually() {
    if (!swReg) {
      UI.toast("Обновления доступны только при запуске с сервера");
      return;
    }
    UI.toast("Проверяем обновления…");
    swReg.update().then(function () {
      setTimeout(function () {
        if (!document.getElementById("update-bar")) {
          UI.toast("У вас последняя версия", "ok");
        }
      }, 800);
    }).catch(function () {
      UI.toast("Не удалось проверить обновления", "err");
    });
  }

  function onInput(e) {
    if (e.target.id === "count-input") {
      var v = parseInt(e.target.value, 10);
      if (v >= 4 && v <= 409) {
        S.settings.count = v;
        Store.touch();
      }
    }
    if (e.target.id === "word-search") {
      wordsQuery = e.target.value;
      var pos = e.target.selectionStart;
      renderWords();
      var again = document.getElementById("word-search");
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (err) {} }
    }
  }

  function onChange(e) {
    if (e.target.id === "count-input") {
      var v = parseInt(e.target.value, 10);
      S.settings.count = Math.max(4, Math.min(409, isFinite(v) ? v : 20));
      Store.touch();
      renderSettings();
    }
    if (e.target.getAttribute && e.target.getAttribute("data-act") === "range-from") {
      S.settings.letters.from = e.target.value;
      Store.touch();
      renderSettings();
    }
    if (e.target.getAttribute && e.target.getAttribute("data-act") === "range-to") {
      S.settings.letters.to = e.target.value;
      Store.touch();
      renderSettings();
    }
    if (e.target.id === "import-file") {
      var file = e.target.files && e.target.files[0];
      if (file) readImport(file);
      e.target.value = "";
    }
  }

  function onKey(e) {
    if (document.body.classList.contains("modal-open")) return;
    var name = currentRoute();
    if (name !== "quiz") return;
    var session = S.session;
    if (!session) return;
    var answered = session.answered;

    if (e.key === "Escape") { e.preventDefault(); askExit(); return; }
    if (answered && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      nextQuestion();
      return;
    }
    if (answered) return;
    if (S.settings.answerMode === "choice") {
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= 4) {
        var it = Quiz.current();
        if (it && it.options[n - 1]) { e.preventDefault(); doAnswer(it.options[n - 1]); }
      }
    }
  }

  function askExit() {
    UI.confirm({
      title: "Выйти из тренировки?",
      text: "Ответы уже сохранены в статистике. Незаконченную тренировку можно будет продолжить с главной.",
      confirmLabel: "Выйти",
      danger: false
    }).then(function (ok) {
      if (ok) {
        Store.flush();
        go("#/");
      }
    });
  }

  function askReset() {
    UI.confirm({
      title: "Сбросить всю статистику?",
      text: "Будут удалены прогресс, история тренировок, очередь повторения и настройки. Это действие нельзя отменить.",
      note: "Сначала можно скачать резервную копию в разделе «Данные».",
      confirmLabel: "Сбросить всё",
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      Store.reset();
      if (window.Theme) Theme.reset();
      S = Store.state;
      lastResult = null;
      UI.toast("Статистика сброшена", "ok");
      go("#/");
    });
  }

  function exportData() {
    try {
      var text = Store.exportText();
      var blob = new Blob([text], { type: "application/json" });
      var d = new Date();
      var name = "slovarnik-" + d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2) + ".json";
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 500);
      UI.toast("Копия сохранена: " + name, "ok");
    } catch (e) {
      UI.toast("Не удалось создать файл. Попробуйте другой браузер.", "err");
    }
  }

  function readImport(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var res = Store.parseImport(String(reader.result || ""));
      if (!res.ok) {
        UI.toast(res.error, "err");
        return;
      }
      UI.confirm({
        title: "Заменить данные?",
        text: "В файле " + res.words + " " + UI.plural(res.words, ["слово", "слова", "слов"]) + " с прогрессом" + (res.exportedAt ? " (копия от " + UI.fmtDateTime(new Date(res.exportedAt).getTime()) + ")" : "") + ".",
        note: "Текущая статистика на этом устройстве будет заменена.",
        confirmLabel: "Загрузить",
        danger: false
      }).then(function (ok) {
        if (!ok) return;
        Store.applyImport(res.state);
        S = Store.state;
        if (res.theme && window.Theme) Theme.importData(res.theme);
        lastResult = null;
        UI.toast("Данные восстановлены", "ok");
        go("#/");
      });
    };
    reader.onerror = function () { UI.toast("Не удалось прочитать файл", "err"); };
    reader.readAsText(file);
  }

  init();
})();