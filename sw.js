/* تعلّم البرمجة من الصفر — service worker
   بيخلي التطبيق يفتح ويشتغل من غير إنترنت بعد أول زيارة.
   لما تغيّر أي ملف من ملفات التطبيق، غيّر رقم VERSION تحت (خليه v2، v3، ...)
   عشان المتصفح ينزّل النسخة الجديدة بدل القديمة. */

const VERSION = 'v1';
const CACHE = 'learn-programming-' + VERSION;

/* الملفات الأساسية اللي بتتخزن أول مرة */
const CORE = [
    './',
    './index.html',
    './app.js',
    './styles.css',
    './manifest.webmanifest',
    './icon-192.png',
    './icon-512.png',
    './apple-touch-icon.png',
    './screenshot.png',
    './screenshot-wide.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE)
            .then((cache) => Promise.all(CORE.map((url) => cache.add(url).catch(() => null))))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
            .then(() => self.clients.claim()),
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    /* فتح الصفحة: جرّب الشبكة الأول، ولو مفيش نت افتح من الكاش */
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put('./index.html', copy)).catch(() => null);
                    return response;
                })
                .catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./'))),
        );
        return;
    }

    /* باقي الملفات: من الكاش على طول، وفي نفس الوقت بنحدّثه في الخلفية */
    event.respondWith(
        caches.match(request).then((hit) => {
            const network = fetch(request)
                .then((response) => {
                    if (response && response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => null);
                    }
                    return response;
                })
                .catch(() => hit);
            return hit || network;
        }),
    );
});
