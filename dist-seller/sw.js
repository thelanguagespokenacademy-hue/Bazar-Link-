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
    "revision": "fde381976f992a0e01de2a05d39381c1"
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
    "revision": "fde381976f992a0e01de2a05d39381c1"
  }, {
    "url": "favicon.svg",
    "revision": "0b9101330b6f832300ac83dc3de159e2"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "75443a8ed9ed0da897fce32601b0cde5"
  }, {
    "url": "tryon/tshirt.png",
    "revision": "24cc791e0c4c0eb13f6fd822b4a6141d"
  }, {
    "url": "tryon/kurta.png",
    "revision": "12fda2a64c1277557daf45e3a677a019"
  }, {
    "url": "tryon/jeans.png",
    "revision": "c28b4c32cc99b6bc241ebf7b4139d374"
  }, {
    "url": "tryon/jacket.png",
    "revision": "534b91775ecac896b7e4fd338cd33222"
  }, {
    "url": "tryon/hoodie.png",
    "revision": "02c21d0cf237abc9e97c46f2283b0251"
  }, {
    "url": "tryon/dress.png",
    "revision": "3dc6d331b5fa1fcf27b084a1c09cd947"
  }, {
    "url": "assets/seller-jcO7g9e0.css",
    "revision": null
  }, {
    "url": "assets/seller-B7evCQs_.js",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d998c781.png",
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
    "url": "assets/aistudio/image_ac8752f3.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6d8cc5fd.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6c5f1bbb.png",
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
    "revision": "4b4b07de9c6f2c111651d2c60b7e7c12"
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
