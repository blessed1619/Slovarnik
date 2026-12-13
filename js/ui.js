/* Мелкие UI-помощники: экранирование, иконки, тосты, модальные окна, форматирование. */
(function (global) {
  "use strict";

  var ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-9.5Z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5v-13Z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5A1.5 1.5 0 0 0 20 18.5v-13Z"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 15v-3M12 15V8M16 15v-5M20 15v-8"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 2.8 20h18.4L12 4Z"/><path d="M12 10v4M12 17.2v.1"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.2 4.2L19 7"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 6.1"/><path d="M20 5v6h-6"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19h14"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V5M7.5 9.5 12 5l4.5 4.5"/><path d="M5 19h14"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.8h6V7M6.5 7l.8 12.2h9.4L17.5 7"/><path d="M10 11v5M14 11v5"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.4"/><path d="m16 16 4.2 4.2"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="8.2"/><path d="M12 7.5V12l3 2"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M18.5 16.5 19 18l1.5.5L19 19l-.5 1.5L18 19l-1.5-.5L18 18l.5-1.5Z"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="m12 3 8.5 4.6L12 12.2 3.5 7.6 12 3Z"/><path d="m3.5 12 8.5 4.6 8.5-4.6"/><path d="m3.5 16.4 8.5 4.6 8.5-4.6"/></svg>'
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function icon(name, cls) {
    return '<span class="' + (cls || "ico") + '" aria-hidden="true">' + (ICONS[name] || "") + "</span>";
  }

  function plural(n, forms) {
    var a = Math.abs(n) % 100;
    var b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  }

  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  function fmtDate(ts) {
    if (!ts) return "—";
    var d = new Date(ts);
    return pad(d.getDate()) + "." + pad(d.getMonth() + 1) + "." + d.getFullYear();
  }

  function fmtDateTime(ts) {
    if (!ts) return "—";
    var d = new Date(ts);
    return fmtDate(ts) + ", " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function fmtRelative(ts) {
    if (!ts) return "не проверялось";
    var diff = Date.now() - ts;
    var min = Math.round(diff / 60000);
    if (min < 1) return "только что";
    if (min < 60) return min + " " + plural(min, ["минуту", "минуты", "минут"]) + " назад";
    var h = Math.round(min / 60);
    if (h < 24) return h + " " + plural(h, ["час", "часа", "часов"]) + " назад";
    var d = Math.round(h / 24);
    if (d < 30) return d + " " + plural(d, ["день", "дня", "дней"]) + " назад";
    return fmtDate(ts);
  }

  function fmtDue(ts) {
    if (!ts) return "—";
    var diff = ts - Date.now();
    if (diff <= 0) return "сейчас";
    var min = Math.round(diff / 60000);
    if (min < 60) return "через " + min + " " + plural(min, ["минуту", "минуты", "минут"]);
    var h = Math.round(min / 60);
    if (h < 24) return "через " + h + " " + plural(h, ["час", "часа", "часов"]);
    var d = Math.round(h / 24);
    return "через " + d + " " + plural(d, ["день", "дня", "дней"]);
  }

  function fmtDuration(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    if (m === 0) return s + " с";
    return m + " мин " + pad(s) + " с";
  }

  function toast(msg, type) {
    var wrap = document.getElementById("toast-wrap");
    if (!wrap) return;
    var el = document.createElement("div");
    el.className = "toast" + (type ? " " + type : "");
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.transition = "opacity .25s ease, transform .25s ease";
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      setTimeout(function () { el.remove(); }, 260);
    }, 3200);
  }

  var modalCleanup = null;

  function closeModal() {
    var root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
    document.body.style.overflow = "";
    document.body.classList.remove("modal-open");
    if (modalCleanup) { modalCleanup(); modalCleanup = null; }
  }

  function openModal(opts) {
    closeModal();
    var root = document.getElementById("modal-root");
    var back = document.createElement("div");
    back.className = "modal-backdrop";
    back.setAttribute("role", "dialog");
    back.setAttribute("aria-modal", "true");
    back.innerHTML =
      '<div class="modal" tabindex="-1">' +
        '<div class="modal-head"><h3>' + esc(opts.title || "") + "</h3>" +
          '<button class="icon-btn" data-close type="button" aria-label="Закрыть">' + ICONS.x + "</button>" +
        "</div>" +
        '<div class="modal-body">' + (opts.body || "") + "</div>" +
        (opts.footer ? '<div class="modal-foot">' + opts.footer + "</div>" : "") +
      "</div>";
    root.appendChild(back);

    var prevFocus = document.activeElement;
    var box = back.querySelector(".modal");
    setTimeout(function () { box.focus(); }, 10);

    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); close(); }
    }
    function onBackdrop(e) {
      if (e.target === back) close();
    }
    function close() {
      document.removeEventListener("keydown", onKey);
      closeModal();
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      if (opts.onClose) opts.onClose();
    }
    modalCleanup = function () {
      document.removeEventListener("keydown", onKey);
    };
    document.addEventListener("keydown", onKey);
    back.addEventListener("click", onBackdrop);
    back.querySelectorAll("[data-close]").forEach(function (b) {
      b.addEventListener("click", close);
    });
    document.body.style.overflow = "hidden";
    document.body.classList.add("modal-open");
    return { close: close, el: back };
  }

  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var m = openModal({
        title: opts.title || "Подтвердите",
        body: '<p class="lead" style="margin-top:0">' + esc(opts.text || "") + "</p>" +
              (opts.note ? '<p class="small muted">' + esc(opts.note) + "</p>" : ""),
        footer: '<button class="btn btn-ghost" data-no type="button">Отмена</button>' +
                '<button class="btn ' + (opts.danger ? "btn-danger" : "btn-primary") + '" data-yes type="button">' +
                esc(opts.confirmLabel || "Подтвердить") + "</button>",
        onClose: function () { resolve(false); }
      });
      m.el.querySelector("[data-yes]").addEventListener("click", function () {
        resolve(true);
        m.close();
      });
      m.el.querySelector("[data-no]").addEventListener("click", function () {
        resolve(false);
        m.close();
      });
    });
  }

  function scrollTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  global.UI = {
    esc: esc,
    icon: icon,
    plural: plural,
    fmtDate: fmtDate,
    fmtDateTime: fmtDateTime,
    fmtRelative: fmtRelative,
    fmtDue: fmtDue,
    fmtDuration: fmtDuration,
    toast: toast,
    modal: openModal,
    closeModal: closeModal,
    confirm: confirmDialog,
    scrollTop: scrollTop
  };
})(window);