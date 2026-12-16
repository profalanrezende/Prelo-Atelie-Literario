/* Prelo — service worker (offline). Gerado por build/mksw.js */
const CACHE = 'prelo-mxpgae7z';
const ASSETS = [
 "./",
 "css/app.css",
 "fonts/atkinsonhyperlegible.js",
 "fonts/cormorantgaramond.js",
 "fonts/crimsonpro.js",
 "fonts/crimsontext.js",
 "fonts/ebgaramond.js",
 "fonts/librebaskerville.js",
 "fonts/literata.js",
 "fonts/lora.js",
 "fonts/nunito.js",
 "fonts/playfairdisplay.js",
 "fonts/sourceserif4.js",
 "fonts/spectral.js",
 "fonts/tinos.js",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon-maskable-512.png",
 "icons/icon.svg",
 "index.html",
 "js/app.js",
 "js/core/brand.js",
 "js/core/fonts.js",
 "js/core/formats.js",
 "js/core/goals.js",
 "js/core/images.js",
 "js/core/model.js",
 "js/core/store.js",
 "js/core/typeset.js",
 "js/export/docx.js",
 "js/export/epub.js",
 "js/export/icc.js",
 "js/export/pdf.js",
 "js/ui/editor.js",
 "js/ui/launcher.js",
 "js/ui/panels.js",
 "js/ui/preview.js",
 "js/ui/util.js",
 "js/vendor/vendor.js",
 "manifest.webmanifest"
];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith('lauda-') || k.startsWith('prelo-')) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => { if (r.ok && new URL(e.request.url).origin === location.origin) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match('./'))));
});
