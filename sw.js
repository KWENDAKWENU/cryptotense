// ============================================
// SERVICE WORKER - CryptoTense PWA
// Version: 2.0 - Optimized Cache Strategy
// ============================================

const CACHE_NAME = 'cryptotense-v2.0.0';
const STATIC_CACHE = 'cryptotense-static-v2';
const DYNAMIC_CACHE = 'cryptotense-dynamic-v2';
const AUDIO_CACHE = 'cryptotense-audio-v2';

// Assets to cache immediately on install
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/offline.html',
    '/manifest.json',
    '/css/style.css',
    '/js/levels.js',
    '/js/game.js',
    '/js/audio-manager.js',
    '/js/pwa-handler.js',
    '/images/icon-72.png',
    '/images/icon-96.png',
    '/images/icon-128.png',
    '/images/icon-144.png',
    '/images/icon-152.png',
    '/images/icon-192.png',
    '/images/icon-384.png',
    '/images/icon-512.png',
    '/favicon.ico'
];

// Essential audio effects to cache
const ESSENTIAL_AUDIO = [
    '/audio/effects/splash.mp3',     // ✅ Splash screen
    '/audio/effects/click.mp3',      // ✅ Button clicks
    '/audio/effects/correct.mp3',    // ✅ Correct answer
    '/audio/effects/wrong.mp3',      // ✅ Wrong answer
    '/audio/effects/retry.mp3',      // ✅ Retry
    '/audio/effects/levelup.mp3',    // ✅ Level up
    '/audio/effects/gameover.mp3'    // ✅ Game over
];

// Install Service Worker
self.addEventListener('install', (event) => {
    console.log('[SW] Installing Service Worker v2.0...');
    
    event.waitUntil(
        Promise.all([
            // Cache static assets
            caches.open(STATIC_CACHE)
                .then((cache) => {
                    console.log('[SW] Caching static assets...');
                    return cache.addAll(STATIC_ASSETS);
                })
                .catch(error => {
                    console.warn('[SW] Failed to cache some static assets:', error);
                }),
            
            // Cache essential audio
            caches.open(AUDIO_CACHE)
                .then((cache) => {
                    console.log('[SW] Caching audio effects...');
                    return cache.addAll(ESSENTIAL_AUDIO);
                })
                .catch(error => {
                    console.warn('[SW] Failed to cache some audio files:', error);
                })
        ])
        .then(() => {
            console.log('[SW] Installation complete!');
            return self.skipWaiting();
        })
    );
});

// Activate Service Worker
self.addEventListener('activate', (event) => {
    console.log('[SW] Activating Service Worker v2.0...');
    
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        // Delete old version caches
                        if (cacheName.includes('cryptotense') && !cacheName.includes('v2')) {
                            console.log('[SW] Deleting old cache:', cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
            .then(() => {
                console.log('[SW] Activation complete!');
                return self.clients.claim();
            })
    );
});

// Fetch Strategy: Cache First, then Network
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    
    // Skip non-GET requests
    if (request.method !== 'GET') {
        return;
    }
    
    // Handle different resource types
    if (url.pathname.includes('/audio/effects/')) {
        // Sound effects: Cache first, network fallback
        event.respondWith(cacheFirstStrategy(request, AUDIO_CACHE));
    } else if (url.pathname.includes('/audio/explanations/')) {
        // Explanation audio: Network first, cache fallback
        event.respondWith(networkFirstStrategy(request, AUDIO_CACHE));
    } else if (url.pathname.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|json)$/)) {
        // Static resources: Cache first, network fallback
        event.respondWith(cacheFirstStrategy(request, STATIC_CACHE));
    } else if (url.pathname === '/' || url.pathname.endsWith('.html')) {
        // HTML pages: Network first, cache fallback with offline page
        event.respondWith(
            networkFirstStrategy(request, STATIC_CACHE)
                .catch(() => {
                    return caches.match('/offline.html');
                })
        );
    } else {
        // Other requests: Network first
        event.respondWith(networkFirstStrategy(request, DYNAMIC_CACHE));
    }
});

// Cache First Strategy
async function cacheFirstStrategy(request, cacheName) {
    const cachedResponse = await caches.match(request);
    
    if (cachedResponse) {
        // Return cached version immediately
        // Update cache in background
        updateCache(request, cacheName);
        return cachedResponse;
    }
    
    // No cache, try network
    try {
        const networkResponse = await fetch(request);
        
        // Cache the response for future
        if (networkResponse && networkResponse.ok) {
            const cache = await caches.open(cacheName);
            cache.put(request, networkResponse.clone());
        }
        
        return networkResponse;
    } catch (error) {
        // Network failed and no cache
        throw error;
    }
}

// Network First Strategy
async function networkFirstStrategy(request, cacheName) {
    try {
        // Try network first
        const networkResponse = await fetch(request, { cache: 'no-cache' });
        
        // Cache successful responses
        if (networkResponse && networkResponse.ok) {
            const cache = await caches.open(cacheName);
            cache.put(request, networkResponse.clone());
        }
        
        return networkResponse;
    } catch (error) {
        // Network failed, try cache
        const cachedResponse = await caches.match(request);
        
        if (cachedResponse) {
            return cachedResponse;
        }
        
        // If it's a page request and no cache, show offline page
        if (request.headers.get('accept')?.includes('text/html')) {
            return caches.match('/offline.html');
        }
        
        // No cache available
        throw error;
    }
}

// Background cache update (stale-while-revalidate)
async function updateCache(request, cacheName) {
    try {
        const networkResponse = await fetch(request, { cache: 'no-cache' });
        
        if (networkResponse && networkResponse.ok) {
            const cache = await caches.open(cacheName);
            cache.put(request, networkResponse);
        }
    } catch (error) {
        // Silent fail for background updates
        console.log('[SW] Background update failed:', error);
    }
}

// Handle messages from the app
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
    
    if (event.data && event.data.type === 'CACHE_AUDIO') {
        const audioUrl = event.data.url;
        if (audioUrl) {
            caches.open(AUDIO_CACHE)
                .then(cache => {
                    return cache.add(audioUrl);
                })
                .then(() => {
                    console.log('[SW] Audio cached:', audioUrl);
                })
                .catch(error => {
                    console.warn('[SW] Failed to cache audio:', audioUrl, error);
                });
        }
    }
    
    if (event.data && event.data.type === 'GET_CACHE_STATUS') {
        Promise.all([
            caches.open(STATIC_CACHE).then(cache => cache.keys()),
            caches.open(AUDIO_CACHE).then(cache => cache.keys()),
            caches.open(DYNAMIC_CACHE).then(cache => cache.keys())
        ]).then(([staticKeys, audioKeys, dynamicKeys]) => {
            event.ports[0].postMessage({
                static: staticKeys.length,
                audio: audioKeys.length,
                dynamic: dynamicKeys.length,
                total: staticKeys.length + audioKeys.length + dynamicKeys.length
            });
        });
    }
});

// Push notification support
self.addEventListener('push', (event) => {
    const options = {
        body: event.data ? event.data.text() : 'New update available! Ready to learn?',
        icon: '/images/icon-192.png',
        badge: '/images/icon-72.png',
        vibrate: [200, 100, 200],
        tag: 'cryptotense-notification',
        actions: [
            {
                action: 'play',
                title: '▶️ Play Now'
            },
            {
                action: 'close',
                title: '✕ Close'
            }
        ]
    };
    
    event.waitUntil(
        self.registration.showNotification('📚 CryptoTense', options)
    );
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    
    if (event.action === 'play') {
        clients.openWindow('/?action=play');
    } else {
        clients.openWindow('/');
    }
});