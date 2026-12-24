const SHELL_CACHE = "teego-shell-v2";
const VERSION_CACHE = "teego-data-version";
const DATA_CACHE_PREFIX = "teego-data-cache-";
const SHELL_ASSETS = [
    "./",
    "./index.html",
    "./industries.html",
    "./main.js",
    "./industries.js",
    "./styles.css",
    "./manifest.webmanifest",
    "./cactus.svg",
];

const appUrl = (path) => new URL(path, self.registration.scope);
const markerUrl = appUrl("data/LastUpdated.txt");
const isMarkerRequest = (url) => url.href === markerUrl.href;
const isDataRequest = (url) => url.href.startsWith(appUrl("data/").href);
const dataCacheName = (version) => `${DATA_CACHE_PREFIX}${encodeURIComponent(version)}`;

async function getStoredVersion() {
    const cache = await caches.open(VERSION_CACHE);
    const response = await cache.match(markerUrl.href);
    return response ? (await response.text()).trim() : "";
}

async function storeVersion(response) {
    const cache = await caches.open(VERSION_CACHE);
    await cache.put(markerUrl.href, response);
}

self.addEventListener("install", (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(SHELL_CACHE);
        await cache.addAll(SHELL_ASSETS.map((path) => appUrl(path)));
        await self.skipWaiting();
    })());
});

self.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names
            .filter((name) => name.startsWith("teego-shell-") && name !== SHELL_CACHE)
            .map((name) => caches.delete(name)));
        await self.clients.claim();
    })());
});

self.addEventListener("message", (event) => {
    if (event.data?.type !== "CHECK_FOR_DATA_UPDATE") return;

    event.waitUntil((async () => {
        let updated = false;
        try {
            const response = await fetch(markerUrl.href, { cache: "no-store" });
            if (!response.ok) throw new Error(`Marker request failed (${response.status}).`);

            const version = (await response.clone().text()).trim();
            if (!version) throw new Error("Data update marker is empty.");

            const previousVersion = await getStoredVersion();
            if (previousVersion && previousVersion !== version) {
                const names = await caches.keys();
                await Promise.all(names
                    .filter((name) => name.startsWith(DATA_CACHE_PREFIX))
                    .map((name) => caches.delete(name)));
                updated = true;
            }
            await storeVersion(response);
        } catch (error) {
            console.warn("Could not check the data update marker.", error);
        }

        event.ports[0]?.postMessage({ updated });
        if (updated) {
            const clients = await self.clients.matchAll({ type: "window" });
            clients
                .filter((client) => client.id !== event.source?.id)
                .forEach((client) => client.postMessage({ type: "DATA_UPDATED" }));
        }
    })());
});

self.addEventListener("fetch", (event) => {
    if (event.request.method !== "GET") return;

    const requestUrl = new URL(event.request.url);
    if (isMarkerRequest(requestUrl)) {
        event.respondWith((async () => {
            const versionCache = await caches.open(VERSION_CACHE);
            const cached = await versionCache.match(markerUrl.href);
            if (cached) return cached;

            const response = await fetch(event.request);
            if (response.ok) await storeVersion(response.clone());
            return response;
        })());
        return;
    }

    if (isDataRequest(requestUrl)) {
        event.respondWith((async () => {
            const version = await getStoredVersion();
            const cache = await caches.open(dataCacheName(version || "initial"));
            const cached = await cache.match(event.request);
            if (cached) return cached;

            const response = await fetch(event.request);
            if (response.ok) await cache.put(event.request, response.clone());
            return response;
        })());
        return;
    }

    event.respondWith((async () => {
        const cache = await caches.open(SHELL_CACHE);
        try {
            const response = await fetch(event.request);
            if (response.ok || response.type === "opaque") {
                await cache.put(event.request, response.clone());
            }
            return response;
        } catch (error) {
            const cached = await cache.match(event.request);
            if (cached) return cached;
            if (event.request.mode === "navigate") {
                const appShell = await cache.match(appUrl("./index.html"));
                if (appShell) return appShell;
            }
            throw error;
        }
    })());
});
