/* 音训推导词典 离线缓存 v1
   首次联网打开时把页面和词库分片存进浏览器，之后断网也能打开查词。
   OCR 识图文件走运行时缓存：联网用过一次后离线也能用。 */
var CORE_CACHE = 'jpdict-core-v5';
var OCR_CACHE = 'jpdict-ocr-v1';
var CORE_FILES = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './assets/dict_full_0.json',
  './assets/dict_full_1.json',
  './assets/dict_full_2.json',
  './assets/dict_full_3.json',
  './assets/dict_full_4.json',
  './assets/dict_full_5.json'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CORE_CACHE).then(function (cache) {
      return cache.addAll(CORE_FILES);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CORE_CACHE && k !== OCR_CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;

  // OCR 资源：先用缓存，没有就联网取并顺手存下来
  if (url.pathname.indexOf('/assets/ppocr/') !== -1) {
    event.respondWith(
      caches.open(OCR_CACHE).then(function (cache) {
        return cache.match(event.request).then(function (hit) {
          if (hit) return hit;
          return fetch(event.request).then(function (resp) {
            if (resp && resp.ok) cache.put(event.request, resp.clone());
            return resp;
          });
        });
      })
    );
    return;
  }

  // 其余同源文件（页面、词库）：缓存优先，断网直接给缓存
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(event.request).then(function (resp) {
        if (resp && resp.ok && url.pathname.indexOf('/assets/') !== -1) {
          var copy = resp.clone();
          caches.open(CORE_CACHE).then(function (cache) { cache.put(event.request, copy); });
        }
        return resp;
      }).catch(function () {
        if (event.request.mode === 'navigate') return caches.match('./index.html');
        throw new Error('offline and not cached');
      });
    })
  );
});
