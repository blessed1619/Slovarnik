/* Словарник — service worker.
   Шаблон: tools/sw.template.js. Рабочий файл app/sw.js генерируется
   скриптом tools/build_sw.py (версия = хеш содержимого файлов).

   Принцип приватности: кэшируются только файлы приложения. Пользовательские
   данные (IndexedDB/localStorage) воркер не читает, не кэширует и никуда
   не отправляет; сетевые запросы ограничены своим origin. */
"use strict";

var VERSION = "v3-91c0cfbeb8";
var CACHE = "slovarnik-" + VERSION;
var SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./js/words.js",
  "./js/accents-words.js",
  "./js/ortho.js",
  "./js/srs.js",
  "./js/store.js",
  "./js/ui.js",
  "./js/theme.js",
  "./js/keyboard.js",
  "./js/quiz.js",
  "./js/stats.js",
  "./js/accents.js",
  "./js/accents-ui.js",
  "./js/app.js",
  "./js/snow.js",
  "./icons/ny2027-favicon.svg",
  "./icons/ny2027-icon-192.png",
  "./icons/ny2027-icon-512.png",
  "./icons/ny2027-icon-maskable-512.png",
  "./icons/ny2027-apple-touch-icon-180.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(SHELL);
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) {
          return key.indexOf("slovarnik-") === 0 && key !== CACHE;
        }).map(function (key) {
          return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  /* Сам service worker не кэшируем: его обновления обслуживает браузер. */
  if (url.pathname.slice(-6) === "/sw.js") {
    event.respondWith(fetch(request));
    return;
  }

  /* Навигация: сначала сеть, при отсутствии — сохранённая оболочка. */
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.status === 200) {
          var copy = response.clone();
          /* Храним только оболочку, без URL с параметрами. */
          caches.open(CACHE).then(function (cache) {
            cache.put("./index.html", copy);
          });
        }
        return response;
      }).catch(function () {
        return caches.match(request).then(function (hit) {
          return hit || caches.match("./index.html");
        });
      })
    );
    return;
  }

  /* Ресурсы: из кэша сразу, обновление — в фоне. */
  event.respondWith(
    caches.match(request).then(function (hit) {
      var network = fetch(request).then(function (response) {
        if (response && response.status === 200 && response.type === "basic") {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      }).catch(function () {
        return hit;
      });
      return hit || network;
    })
  );
});
