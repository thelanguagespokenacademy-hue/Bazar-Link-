/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "seller.html",
    "revision": "a3cd9723104de440fee25ab623c52a5d"
  }, {
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "adbcf9f4407c626caca4475fb8ca8a47"
  }, {
    "url": "pwa-512x512.png",
    "revision": "974dcb7d7ce106c1b84503db782e056e"
  }, {
    "url": "pwa-192x192.png",
    "revision": "669228ce24435bb0da9e88e5e54c54fe"
  }, {
    "url": "index.html",
    "revision": "a3cd9723104de440fee25ab623c52a5d"
  }, {
    "url": "favicon.svg",
    "revision": "0b9101330b6f832300ac83dc3de159e2"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "75443a8ed9ed0da897fce32601b0cde5"
  }, {
    "url": "tryon/tshirt.png",
    "revision": "b0a57578f991336a4bf17a72f58f2402"
  }, {
    "url": "tryon/kurta.png",
    "revision": "8f7e7e1dfa8dcaf12e75ee2250217fc4"
  }, {
    "url": "tryon/jeans.png",
    "revision": "0a43c4d785d8e2629a74c82e8c1d911d"
  }, {
    "url": "tryon/jacket.png",
    "revision": "3b819f69374ce6fe51927d2e712703ea"
  }, {
    "url": "tryon/hoodie.png",
    "revision": "8513389362c2fba010b685a7123f433f"
  }, {
    "url": "tryon/dress.png",
    "revision": "a6e07cab1535f8cd582a6356714f6a7d"
  }, {
    "url": "assets/seller-GJmF9OMJ.css",
    "revision": null
  }, {
    "url": "assets/seller-Bqh7xflT.js",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ca0e7555.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c4b92052.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_b703e1d5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5847b439.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "75443a8ed9ed0da897fce32601b0cde5"
  }, {
    "url": "bazaarlink-logo.jpg",
    "revision": "dfbee7111fe7f1188303aeb78f2813b8"
  }, {
    "url": "favicon.svg",
    "revision": "0b9101330b6f832300ac83dc3de159e2"
  }, {
    "url": "pwa-192x192.png",
    "revision": "669228ce24435bb0da9e88e5e54c54fe"
  }, {
    "url": "pwa-512x512.png",
    "revision": "974dcb7d7ce106c1b84503db782e056e"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "adbcf9f4407c626caca4475fb8ca8a47"
  }, {
    "url": "manifest.webmanifest",
    "revision": "a7a7e8191e7003e5dfc4f345a9597c6c"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
